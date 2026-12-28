import { ALL_BGI_CONSTANTS } from '../bgi/constants';
import { RGB_COLOR_TAG, type BGIEngine } from '../bgi/engine';
import type { BGIImageBuffer } from '../bgi/types';
import type {
  BlockStmtNode,
  ExprNode,
  FunctionDeclNode,
  Loc,
  StmtNode,
  VarDeclStmtNode,
} from './ast';
import { parseCpp } from './parser';
import type { Diagnostic, ExecutionOptions, ExecutionResult } from './types';

type CppValue =
  | number
  | string
  | boolean
  | null
  | CppValue[]
  | CppRef
  | CppStruct
  | BGIImageBuffer;

interface CppRef {
  __ref: true;
  get: () => CppValue;
  set: (v: CppValue) => void;
}

interface CppStruct {
  __struct: true;
  typeName: string;
  fields: Record<string, CppValue>;
}

class ReturnSignal {
  constructor(public value: CppValue) {}
}
class BreakSignal {}
class ContinueSignal {}

class RuntimeError extends Error {
  constructor(
    message: string,
    public loc: Loc,
  ) {
    super(message);
  }
}

interface VarBinding {
  value: CppValue;
  typeName: string;
}

class Scope {
  private vars = new Map<string, VarBinding>();
  constructor(public parent: Scope | null = null) {}

  define(name: string, value: CppValue, typeName = 'int'): void {
    this.vars.set(name, { value, typeName });
  }

  getBinding(name: string): VarBinding | null {
    if (this.vars.has(name)) return this.vars.get(name)!;
    return this.parent ? this.parent.getBinding(name) : null;
  }

  set(name: string, value: CppValue): boolean {
    const b = this.getBinding(name);
    if (!b) return false;
    b.value = coerceForType(value, b.typeName);
    return true;
  }
}

function coerceForType(val: CppValue, typeName: string): CppValue {
  if (typeof val === 'number') {
    if (typeName === 'int' || typeName === 'long' || typeName === 'short' || typeName === 'unsigned int') {
      return Math.trunc(val);
    }
    if (typeName === 'bool') {
      return val !== 0 ? 1 : 0;
    }
  }
  return val;
}

function isRef(v: CppValue): v is CppRef {
  return typeof v === 'object' && v !== null && '__ref' in v;
}

function isStruct(v: CppValue): v is CppStruct {
  return typeof v === 'object' && v !== null && '__struct' in v;
}

function isImageBuffer(v: CppValue): v is BGIImageBuffer {
  return typeof v === 'object' && v !== null && 'pixels' in v && v.pixels instanceof Uint32Array;
}

function asNumber(v: CppValue): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string') return v.length > 0 ? v.charCodeAt(0) : 0;
  return 0;
}

function asString(v: CppValue): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  return '';
}

function isTruthy(v: CppValue): boolean {
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return v.length > 0;
  return v !== null;
}

const BGI_DRAWING_REQUIRES_INIT = new Set([
  'putpixel',
  'getpixel',
  'line',
  'moveto',
  'lineto',
  'rectangle',
  'bar',
  'bar3d',
  'circle',
  'arc',
  'ellipse',
  'fillellipse',
  'pieslice',
  'sector',
  'drawpoly',
  'fillpoly',
  'floodfill',
  'outtext',
  'outtextxy',
  'cleardevice',
  'clearviewport',
  'getimage',
  'putimage',
]);

export async function runCppProgram(
  source: string,
  engine: BGIEngine,
  options: ExecutionOptions = {},
  file = 'main.cpp',
): Promise<ExecutionResult> {
  const startTime = Date.now();
  const maxSteps = options.maxSteps ?? 5_000_000;
  const maxTimeMs = options.maxTimeMs ?? 60_000;
  const nonBlockingGetch = options.nonBlockingGetch ?? true;

  const parsed = parseCpp(source, file);
  const diagnostics: Diagnostic[] = [...parsed.diagnostics];

  if (diagnostics.some((d) => d.severity === 'error')) {
    return {
      success: false,
      exitCode: 1,
      stdout: '',
      stderr: diagnostics.map((d) => `${d.file}:${d.line}:${d.column}: error: ${d.message}`).join('\n'),
      diagnostics,
      stepsExecuted: 0,
      durationMs: Date.now() - startTime,
    };
  }

  let stdout = '';
  let stderr = '';
  let steps = 0;
  let stoppedByUser = false;
  let randSeed = 123456789;
  const stdinTokens = (options.stdin ?? '').trim().split(/\s+/).filter(Boolean);
  let stdinIdx = 0;

  const emitStdout = (text: string) => {
    stdout += text;
    options.onStdout?.(text);
  };

  const emitStderr = (text: string) => {
    stderr += text;
    options.onStderr?.(text);
  };

  const functions = new Map<string, FunctionDeclNode>();
  const structDefs = new Map<string, { name: string; typeName: string; arraySize?: number }[]>();
  const globalScope = new Scope(null);

  // Inject BGI and math constants
  for (const [k, v] of Object.entries(ALL_BGI_CONSTANTS)) {
    globalScope.define(k, v, 'int');
  }
  globalScope.define('M_PI', Math.PI, 'double');
  globalScope.define('PI', Math.PI, 'double');
  globalScope.define('endl', '\n', 'string');
  globalScope.define('cout', '__cout__', 'stream');
  globalScope.define('cin', '__cin__', 'stream');

  // Register top-level declarations
  for (const node of parsed.program.body) {
    if (node.kind === 'FunctionDecl') {
      if (node.body || !functions.has(node.name)) {
        functions.set(node.name, node);
      }
    } else if (node.kind === 'StructDecl') {
      structDefs.set(node.name, node.fields);
    }
  }

  const checkBudget = async (loc: Loc) => {
    steps++;
    if (options.signal?.aborted) {
      stoppedByUser = true;
      throw new RuntimeError('Execution stopped by user.', loc);
    }
    if (steps > maxSteps) {
      throw new RuntimeError(
        `Execution step limit (${maxSteps.toLocaleString()}) exceeded. Possible infinite loop detected.`,
        loc,
      );
    }
    if (steps % 20000 === 0) {
      if (Date.now() - startTime > maxTimeMs) {
        throw new RuntimeError(
          `Execution time limit (${(maxTimeMs / 1000).toFixed(1)}s) exceeded.`,
          loc,
        );
      }
      // Yield briefly to keep UI responsive
      await new Promise((r) => setTimeout(r, 0));
    }
  };

  const makeDefaultValue = (typeName: string): CppValue => {
    if (typeName === 'arccoordstype') {
      return { __struct: true, typeName, fields: { x: 0, y: 0, xstart: 0, ystart: 0, xend: 0, yend: 0 } };
    }
    if (typeName === 'fillsettingstype') {
      return { __struct: true, typeName, fields: { pattern: 1, color: 15 } };
    }
    if (typeName === 'linesettingstype') {
      return { __struct: true, typeName, fields: { linestyle: 0, upattern: 0xffff, thickness: 1 } };
    }
    if (typeName === 'textsettingstype') {
      return { __struct: true, typeName, fields: { font: 0, direction: 0, charsize: 1, horiz: 0, vert: 2 } };
    }
    if (typeName === 'palettetype') {
      return { __struct: true, typeName, fields: { size: 16, colors: Array.from({ length: 16 }, (_, i) => i) } };
    }
    if (structDefs.has(typeName)) {
      const fields: Record<string, CppValue> = {};
      for (const f of structDefs.get(typeName)!) {
        fields[f.name] = f.arraySize ? new Array(f.arraySize).fill(0) : 0;
      }
      return { __struct: true, typeName, fields };
    }
    if (typeName === 'string') return '';
    return 0;
  };

  const formatPrintf = (fmt: string, args: CppValue[]): string => {
    let ai = 0;
    return fmt.replace(/%(\d*(?:\.\d+)?)([dfsxcu%])/g, (_, spec: string, conv: string) => {
      if (conv === '%') return '%';
      const val = args[ai++];
      if (conv === 'd' || conv === 'u') return String(Math.trunc(asNumber(val)));
      if (conv === 'x') return Math.trunc(asNumber(val)).toString(16);
      if (conv === 'f') {
        const precMatch = spec.match(/\.(\d+)/);
        const prec = precMatch ? Number(precMatch[1]) : 6;
        return asNumber(val).toFixed(prec);
      }
      if (conv === 'c') return typeof val === 'string' ? val[0] ?? '' : String.fromCharCode(asNumber(val));
      if (conv === 's') return asString(val);
      return asString(val);
    });
  };

  const getLValue = async (
    expr: ExprNode,
    scope: Scope,
  ): Promise<{ get: () => CppValue; set: (v: CppValue) => void }> => {
    if (expr.kind === 'Ident') {
      const binding = scope.getBinding(expr.name);
      if (!binding) {
        throw new RuntimeError(`Undeclared identifier '${expr.name}'`, expr.loc);
      }
      return {
        get: () => binding.value,
        set: (v) => {
          binding.value = coerceForType(v, binding.typeName);
        },
      };
    }
    if (expr.kind === 'Index') {
      const arr = await evalExpr(expr.object, scope);
      const idx = Math.trunc(asNumber(await evalExpr(expr.index, scope)));
      if (!Array.isArray(arr)) {
        throw new RuntimeError('Subscripted value is not an array', expr.loc);
      }
      if (idx < 0 || idx > 1_000_000) {
        throw new RuntimeError(`Array index ${idx} out of bounds`, expr.loc);
      }
      return {
        get: () => arr[idx] ?? 0,
        set: (v) => {
          arr[idx] = v;
        },
      };
    }
    if (expr.kind === 'Member') {
      const obj = await evalExpr(expr.object, scope);
      const target = isRef(obj) ? obj.get() : obj;
      if (!isStruct(target)) {
        throw new RuntimeError(`Cannot access member '${expr.property}' on non-struct value`, expr.loc);
      }
      return {
        get: () => target.fields[expr.property] ?? 0,
        set: (v) => {
          target.fields[expr.property] = v;
        },
      };
    }
    if (expr.kind === 'Unary' && expr.op === '*') {
      const ptr = await evalExpr(expr.argument, scope);
      if (isRef(ptr)) {
        return { get: () => ptr.get(), set: (v) => ptr.set(v) };
      }
      throw new RuntimeError('Cannot dereference non-pointer value', expr.loc);
    }
    throw new RuntimeError('Expression is not assignable', expr.loc);
  };

  const callBuiltin = async (name: string, args: CppValue[], loc: Loc): Promise<CppValue | undefined> => {
    if (BGI_DRAWING_REQUIRES_INIT.has(name) && !engine.initialized) {
      throw new RuntimeError(
        `Graphics mode not initialized before calling '${name}()'. Call initgraph(&gd, &gm, "") first.`,
        loc,
      );
    }

    switch (name) {
      // ---- BGI Initialization ----
      case 'initgraph': {
        const gdRef = args[0];
        const gmRef = args[1];
        const gdVal = isRef(gdRef) ? asNumber(gdRef.get()) : asNumber(gdRef);
        const gmVal = isRef(gmRef) ? asNumber(gmRef.get()) : asNumber(gmRef);
        const res = engine.initgraph(gdVal, gmVal);
        if (isRef(gdRef)) gdRef.set(res.gd);
        if (isRef(gmRef)) gmRef.set(res.gm);
        options.onFrame?.();
        return 0;
      }
      case 'initwindow': {
        engine.initwindow(asNumber(args[0] ?? 640), asNumber(args[1] ?? 480));
        options.onFrame?.();
        return 0;
      }
      case 'closegraph':
        engine.closegraph();
        options.onFrame?.();
        return 0;
      case 'graphresult':
        return engine.graphresult();
      case 'grapherrormsg':
        return engine.grapherrormsg(asNumber(args[0] ?? 0));
      case 'getgraphmode':
        return engine.getgraphmode();
      case 'setgraphmode':
        engine.setgraphmode(asNumber(args[0] ?? 2));
        return 0;
      case 'restorecrtmode':
        engine.restorecrtmode();
        return 0;
      case 'getmaxx':
        return engine.getmaxx();
      case 'getmaxy':
        return engine.getmaxy();
      case 'getmaxcolor':
        return engine.getmaxcolor();
      case 'setviewport':
        engine.setviewport(
          asNumber(args[0]),
          asNumber(args[1]),
          asNumber(args[2]),
          asNumber(args[3]),
          asNumber(args[4] ?? 1),
        );
        return 0;

      // ---- BGI Drawing Primitives ----
      case 'putpixel':
        engine.putpixel(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]));
        return 0;
      case 'getpixel':
        return engine.getpixel(asNumber(args[0]), asNumber(args[1]));
      case 'line':
        engine.line(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]), asNumber(args[3]));
        return 0;
      case 'moveto':
        engine.moveto(asNumber(args[0]), asNumber(args[1]));
        return 0;
      case 'lineto':
        engine.lineto(asNumber(args[0]), asNumber(args[1]));
        return 0;
      case 'getx':
        return engine.getx();
      case 'gety':
        return engine.gety();
      case 'rectangle':
        engine.rectangle(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]), asNumber(args[3]));
        return 0;
      case 'bar':
        engine.bar(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]), asNumber(args[3]));
        return 0;
      case 'bar3d':
        engine.bar3d(
          asNumber(args[0]),
          asNumber(args[1]),
          asNumber(args[2]),
          asNumber(args[3]),
          asNumber(args[4]),
          asNumber(args[5]),
        );
        return 0;
      case 'circle':
        engine.circle(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]));
        return 0;
      case 'arc':
        engine.arc(
          asNumber(args[0]),
          asNumber(args[1]),
          asNumber(args[2]),
          asNumber(args[3]),
          asNumber(args[4]),
        );
        return 0;
      case 'ellipse':
        engine.ellipse(
          asNumber(args[0]),
          asNumber(args[1]),
          asNumber(args[2]),
          asNumber(args[3]),
          asNumber(args[4]),
          asNumber(args[5]),
        );
        return 0;
      case 'fillellipse':
        engine.fillellipse(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]), asNumber(args[3]));
        return 0;
      case 'pieslice':
        engine.pieslice(
          asNumber(args[0]),
          asNumber(args[1]),
          asNumber(args[2]),
          asNumber(args[3]),
          asNumber(args[4]),
        );
        return 0;
      case 'sector':
        engine.sector(
          asNumber(args[0]),
          asNumber(args[1]),
          asNumber(args[2]),
          asNumber(args[3]),
          asNumber(args[4]),
          asNumber(args[5]),
        );
        return 0;
      case 'drawpoly': {
        const n = asNumber(args[0]);
        const arr = Array.isArray(args[1]) ? args[1].map(asNumber) : [];
        engine.drawpoly(n, arr);
        return 0;
      }
      case 'fillpoly': {
        const n = asNumber(args[0]);
        const arr = Array.isArray(args[1]) ? args[1].map(asNumber) : [];
        engine.fillpoly(n, arr);
        return 0;
      }

      // ---- BGI Colors & Palette ----
      case 'setcolor':
        engine.setcolor(asNumber(args[0]));
        return 0;
      case 'getcolor':
        return engine.getcolor();
      case 'setbkcolor':
        engine.setbkcolor(asNumber(args[0]));
        return 0;
      case 'getbkcolor':
        return engine.getbkcolor();
      case 'setpalette':
        engine.setpalette(asNumber(args[0]), asNumber(args[1]));
        return 0;
      case 'getpalette': {
        const pal = engine.getpalette();
        const out = args[0];
        if (isRef(out)) {
          out.set({ __struct: true, typeName: 'palettetype', fields: { size: pal.size, colors: pal.colors } });
        }
        return 0;
      }
      case 'setrgbpalette':
        engine.setrgbpalette(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]), asNumber(args[3]));
        return 0;

      // ---- BGI Fill, Line, Text ----
      case 'setfillstyle':
        engine.setfillstyle(asNumber(args[0]), asNumber(args[1]));
        return 0;
      case 'getfillsettings': {
        const fs = engine.getfillsettings();
        if (isRef(args[0])) {
          args[0].set({ __struct: true, typeName: 'fillsettingstype', fields: { pattern: fs.pattern, color: fs.color } });
        }
        return 0;
      }
      case 'setlinestyle':
        engine.setlinestyle(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]));
        return 0;
      case 'getlinesettings': {
        const ls = engine.getlinesettings();
        if (isRef(args[0])) {
          args[0].set({
            __struct: true,
            typeName: 'linesettingstype',
            fields: { linestyle: ls.linestyle, upattern: ls.upattern, thickness: ls.thickness },
          });
        }
        return 0;
      }
      case 'setwritemode':
        engine.setwritemode(asNumber(args[0]));
        return 0;
      case 'settextstyle':
        engine.settextstyle(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]));
        return 0;
      case 'settextjustify':
        engine.settextjustify(asNumber(args[0]), asNumber(args[1]));
        return 0;
      case 'gettextsettings': {
        const ts = engine.gettextsettings();
        if (isRef(args[0])) {
          args[0].set({
            __struct: true,
            typeName: 'textsettingstype',
            fields: { font: ts.font, direction: ts.direction, charsize: ts.charsize, horiz: ts.horiz, vert: ts.vert },
          });
        }
        return 0;
      }
      case 'outtext':
        engine.outtext(asString(args[0]));
        return 0;
      case 'outtextxy':
        engine.outtextxy(asNumber(args[0]), asNumber(args[1]), asString(args[2]));
        return 0;

      // ---- BGI Utility ----
      case 'floodfill':
        engine.floodfill(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]));
        return 0;
      case 'cleardevice':
        engine.cleardevice();
        return 0;
      case 'clearviewport':
        engine.clearviewport();
        return 0;
      case 'imagesize':
        return engine.imagesize(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]), asNumber(args[3]));
      case 'getimage': {
        const img = engine.getimage(asNumber(args[0]), asNumber(args[1]), asNumber(args[2]), asNumber(args[3]));
        if (isRef(args[4])) {
          args[4].set(img);
        }
        return 0;
      }
      case 'putimage': {
        const raw = isRef(args[2]) ? args[2].get() : args[2];
        if (isImageBuffer(raw)) {
          engine.putimage(asNumber(args[0]), asNumber(args[1]), raw, asNumber(args[3] ?? 0));
        }
        return 0;
      }
      case 'getarccoords': {
        const ac = engine.getarccoords();
        if (isRef(args[0])) {
          args[0].set({
            __struct: true,
            typeName: 'arccoordstype',
            fields: { ...ac },
          });
        }
        return 0;
      }
      case 'setactivepage':
        engine.setactivepage(asNumber(args[0]));
        return 0;
      case 'setvisualpage':
        engine.setvisualpage(asNumber(args[0]));
        options.onFrame?.();
        return 0;

      // ---- Timing & Interactive Console ----
      case 'delay': {
        const ms = Math.max(0, Math.min(2000, asNumber(args[0])));
        engine.notifyRender();
        options.onFrame?.();
        if (ms > 0) {
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, ms);
            options.signal?.addEventListener(
              'abort',
              () => {
                clearTimeout(timer);
                resolve();
              },
              { once: true },
            );
          });
        }
        return 0;
      }
      case 'getch': {
        engine.notifyRender();
        options.onFrame?.();
        if (options.keyQueue) {
          const k = options.keyQueue();
          if (k !== null) return k.charCodeAt(0);
        }
        if (nonBlockingGetch) {
          return 13; // Enter key
        }
        return 13;
      }
      case 'kbhit':
        return options.hasKey?.() ? 1 : 0;
      case 'clrscr':
        return 0;

      // ---- SDL_bgi Compatibility ----
      case 'sdlbgifast':
        return 0;
      case 'sdlbgislow':
      case 'sdlbgiauto':
      case 'refresh':
      case 'swapbuffers':
        engine.notifyRender();
        options.onFrame?.();
        return 0;
      case 'COLOR':
      case 'RGB': {
        const r = Math.max(0, Math.min(255, Math.round(asNumber(args[0] ?? 0))));
        const g = Math.max(0, Math.min(255, Math.round(asNumber(args[1] ?? 0))));
        const b = Math.max(0, Math.min(255, Math.round(asNumber(args[2] ?? 0))));
        return (RGB_COLOR_TAG | (r << 16) | (g << 8) | b) >>> 0;
      }
      case 'RED_VALUE':
        return engine.getColorRGB(asNumber(args[0] ?? 0)).r;
      case 'GREEN_VALUE':
        return engine.getColorRGB(asNumber(args[0] ?? 0)).g;
      case 'BLUE_VALUE':
        return engine.getColorRGB(asNumber(args[0] ?? 0)).b;
      case 'ALPHA_VALUE':
        return 255;
      case 'COLOR32': {
        const argb = Math.trunc(asNumber(args[0] ?? 0));
        return (RGB_COLOR_TAG | (argb & 0xffffff)) >>> 0;
      }
      case 'colorRGB': {
        const r = Math.max(0, Math.min(255, Math.round(asNumber(args[0] ?? 0))));
        const g = Math.max(0, Math.min(255, Math.round(asNumber(args[1] ?? 0))));
        const b = Math.max(0, Math.min(255, Math.round(asNumber(args[2] ?? 0))));
        return (0xff000000 | (r << 16) | (g << 8) | b) >>> 0;
      }
      case 'IS_BGI_COLOR':
        return Math.trunc(asNumber(args[0] ?? 0)) < RGB_COLOR_TAG ? 1 : 0;
      case 'IS_RGB_COLOR':
        return Math.trunc(asNumber(args[0] ?? 0)) >= RGB_COLOR_TAG ? 1 : 0;
      case 'setrgbcolor':
        engine.setcolor(asNumber(args[0] ?? 15));
        return 0;
      case 'setbkrgbcolor':
        engine.setbkcolor(asNumber(args[0] ?? 0));
        return 0;
      case 'colorname':
        return engine.getcolorname(asNumber(args[0] ?? 0));
      case 'setalpha':
      case 'setblendmode':
      case 'setwinoptions':
      case 'setcurrentwindow':
      case 'closewindow':
        return 0;
      case 'getcurrentwindow':
        return 0;
      case 'getmaxwidth':
        return engine.width;
      case 'getmaxheight':
        return engine.height;
      case 'getscreensize':
        if (isRef(args[0])) args[0].set(engine.width);
        if (isRef(args[1])) args[1].set(engine.height);
        return 0;

      // ---- Additional Standard BGI Functions ----
      case 'moverel':
        engine.moverel(asNumber(args[0] ?? 0), asNumber(args[1] ?? 0));
        return 0;
      case 'linerel':
        engine.linerel(asNumber(args[0] ?? 0), asNumber(args[1] ?? 0));
        return 0;
      case 'detectgraph': {
        const d = engine.detectgraph();
        if (isRef(args[0])) args[0].set(d.gd);
        if (isRef(args[1])) args[1].set(d.gm);
        return 0;
      }
      case 'graphdefaults':
        engine.graphdefaults();
        return 0;
      case 'getdrivername':
        return engine.getdrivername();
      case 'getmodename':
        return engine.getmodename(asNumber(args[0] ?? 2));
      case 'getmoderange': {
        const mr = engine.getmoderange(asNumber(args[0] ?? 9));
        if (isRef(args[1])) args[1].set(mr.lo);
        if (isRef(args[2])) args[2].set(mr.hi);
        return 0;
      }
      case 'getmaxmode':
        return engine.getmaxmode();
      case 'getaspectratio': {
        const ar = engine.getaspectratio();
        if (isRef(args[0])) args[0].set(ar.xasp);
        if (isRef(args[1])) args[1].set(ar.yasp);
        return 0;
      }
      case 'setaspectratio':
        engine.setaspectratio(asNumber(args[0] ?? 10000), asNumber(args[1] ?? 10000));
        return 0;
      case 'getactivepage':
        return engine.getactivepage();
      case 'getvisualpage':
        return engine.getvisualpage();
      case 'getviewsettings': {
        const vp = engine.getviewport();
        if (isRef(args[0])) {
          args[0].set({
            __struct: true,
            typeName: 'viewporttype',
            fields: { left: vp.left, top: vp.top, right: vp.right, bottom: vp.bottom, clip: vp.clip ? 1 : 0 },
          });
        }
        return 0;
      }
      case 'getpalettesize':
        return engine.getpalettesize();
      case 'getdefaultpalette':
        return {
          __struct: true,
          typeName: 'palettetype',
          fields: { size: 16, colors: Array.from({ length: 16 }, (_, i) => i) },
        };
      case 'setallpalette': {
        const p = isRef(args[0]) ? args[0].get() : args[0];
        if (isStruct(p) && Array.isArray(p.fields.colors)) {
          engine.setallpalette(p.fields.colors.map(asNumber));
        }
        return 0;
      }
      case 'textwidth':
        return engine.textwidth(asString(args[0] ?? ''));
      case 'textheight':
        return engine.textheight(asString(args[0] ?? ''));
      case 'setusercharsize':
        engine.setusercharsize(
          asNumber(args[0] ?? 1),
          asNumber(args[1] ?? 1),
          asNumber(args[2] ?? 1),
          asNumber(args[3] ?? 1),
        );
        return 0;
      case 'setfillpattern':
        engine.setfillstyle(12, asNumber(args[1] ?? 15));
        return 0;
      case 'getfillpattern':
      case 'registerbgidriver':
      case 'registerbgifont':
      case 'installuserdriver':
      case 'installuserfont':
        return 0;
      case 'setgraphbufsize':
        return asNumber(args[0] ?? 4096);

      // ---- Console I/O ----
      case 'printf': {
        const text = formatPrintf(asString(args[0] ?? ''), args.slice(1));
        emitStdout(text);
        return text.length;
      }
      case 'sprintf': {
        const text = formatPrintf(asString(args[1] ?? ''), args.slice(2));
        if (isRef(args[0])) args[0].set(text);
        return text.length;
      }
      case 'puts': {
        const s = asString(args[0] ?? '') + '\n';
        emitStdout(s);
        return s.length;
      }
      case 'putchar': {
        const ch = String.fromCharCode(asNumber(args[0]));
        emitStdout(ch);
        return asNumber(args[0]);
      }
      case 'scanf': {
        let count = 0;
        for (let i = 1; i < args.length; i++) {
          const target = args[i];
          if (isRef(target) && stdinIdx < stdinTokens.length) {
            const raw = stdinTokens[stdinIdx++];
            const num = Number(raw);
            target.set(Number.isNaN(num) ? raw : num);
            count++;
          }
        }
        return count;
      }

      // ---- Math & Stdlib ----
      case 'sin':
        return Math.sin(asNumber(args[0]));
      case 'cos':
        return Math.cos(asNumber(args[0]));
      case 'tan':
        return Math.tan(asNumber(args[0]));
      case 'asin':
        return Math.asin(asNumber(args[0]));
      case 'acos':
        return Math.acos(asNumber(args[0]));
      case 'atan':
        return Math.atan(asNumber(args[0]));
      case 'atan2':
        return Math.atan2(asNumber(args[0]), asNumber(args[1]));
      case 'sqrt':
        return Math.sqrt(Math.max(0, asNumber(args[0])));
      case 'pow':
        return Math.pow(asNumber(args[0]), asNumber(args[1]));
      case 'abs':
      case 'fabs':
        return Math.abs(asNumber(args[0]));
      case 'floor':
        return Math.floor(asNumber(args[0]));
      case 'ceil':
        return Math.ceil(asNumber(args[0]));
      case 'round':
        return Math.round(asNumber(args[0]));
      case 'fmod':
        return asNumber(args[0]) % asNumber(args[1]);
      case 'log':
        return Math.log(asNumber(args[0]));
      case 'exp':
        return Math.exp(asNumber(args[0]));
      case 'min':
        return Math.min(asNumber(args[0]), asNumber(args[1]));
      case 'max':
        return Math.max(asNumber(args[0]), asNumber(args[1]));
      case 'rand': {
        randSeed = (1103515245 * randSeed + 12345) & 0x7fffffff;
        return randSeed % 32768;
      }
      case 'srand':
        randSeed = Math.trunc(asNumber(args[0])) || 1;
        return 0;
      case 'malloc':
        return null;
      case 'free':
        return 0;
      case 'strlen':
        return asString(args[0]).length;
      default:
        return undefined;
    }
  };

  const evalExpr = async (expr: ExprNode, scope: Scope): Promise<CppValue> => {
    await checkBudget(expr.loc);

    switch (expr.kind) {
      case 'NumberLiteral':
        return expr.value;
      case 'StringLiteral':
        return expr.value;
      case 'CharLiteral':
        return expr.code;
      case 'BoolLiteral':
        return expr.value ? 1 : 0;
      case 'NullLiteral':
        return null;
      case 'Ident': {
        const b = scope.getBinding(expr.name);
        if (!b) {
          throw new RuntimeError(`Undeclared identifier '${expr.name}'`, expr.loc);
        }
        return b.value;
      }
      case 'ArrayLiteral': {
        const out: CppValue[] = [];
        for (const el of expr.elements) {
          out.push(await evalExpr(el, scope));
        }
        return out;
      }
      case 'Cast': {
        const val = await evalExpr(expr.argument, scope);
        if (expr.targetType === 'int' || expr.targetType === 'long' || expr.targetType === 'short') {
          return Math.trunc(asNumber(val));
        }
        if (expr.targetType === 'float' || expr.targetType === 'double') {
          return asNumber(val);
        }
        if (expr.targetType === 'char') {
          return Math.trunc(asNumber(val)) & 0xff;
        }
        return val;
      }
      case 'Sizeof': {
        const target = expr.target.trim();
        const binding = scope.getBinding(target);
        if (binding && Array.isArray(binding.value)) {
          const countElements = (arr: CppValue[]): number =>
            arr.reduce<number>((sum, item) => sum + (Array.isArray(item) ? countElements(item) : 1), 0);
          const elemCount = countElements(binding.value);
          const isByte = /\b(char|bool)\b/.test(binding.typeName);
          const isDouble = /\bdouble\b/.test(binding.typeName);
          const elemSize = isByte ? 1 : isDouble ? 8 : 4;
          return elemCount * elemSize;
        }
        if (/\b(char|bool)\b/.test(target)) return 1;
        if (/\bdouble\b/.test(target)) return 8;
        return 4;
      }
      case 'Unary': {
        if (expr.op === '&') {
          const lv = await getLValue(expr.argument, scope);
          return { __ref: true, get: lv.get, set: lv.set };
        }
        if (expr.op === '*') {
          const val = await evalExpr(expr.argument, scope);
          if (isRef(val)) return val.get();
          return val;
        }
        const arg = await evalExpr(expr.argument, scope);
        if (expr.op === '-') return -asNumber(arg);
        if (expr.op === '+') return +asNumber(arg);
        if (expr.op === '!') return isTruthy(arg) ? 0 : 1;
        if (expr.op === '~') return ~Math.trunc(asNumber(arg));
        return arg;
      }
      case 'Update': {
        const lv = await getLValue(expr.argument, scope);
        const cur = asNumber(lv.get());
        const next = expr.op === '++' ? cur + 1 : cur - 1;
        lv.set(next);
        return expr.prefix ? next : cur;
      }
      case 'Assign': {
        const lv = await getLValue(expr.left, scope);
        const rhs = await evalExpr(expr.right, scope);
        if (expr.op === '=') {
          lv.set(rhs);
          return lv.get();
        }
        const lhs = asNumber(lv.get());
        const rnum = asNumber(rhs);
        let res = lhs;
        if (expr.op === '+=') res = lhs + rnum;
        else if (expr.op === '-=') res = lhs - rnum;
        else if (expr.op === '*=') res = lhs * rnum;
        else if (expr.op === '/=') {
          if (rnum === 0) throw new RuntimeError('Division by zero', expr.loc);
          res = lhs / rnum;
        } else if (expr.op === '%=') {
          if (rnum === 0) throw new RuntimeError('Modulo by zero', expr.loc);
          res = Math.trunc(lhs) % Math.trunc(rnum);
        }
        lv.set(res);
        return lv.get();
      }
      case 'Ternary': {
        const t = await evalExpr(expr.test, scope);
        return isTruthy(t) ? evalExpr(expr.consequent, scope) : evalExpr(expr.alternate, scope);
      }
      case 'Index': {
        const lv = await getLValue(expr, scope);
        return lv.get();
      }
      case 'Member': {
        const lv = await getLValue(expr, scope);
        return lv.get();
      }
      case 'Binary': {
        // Handle cout << ... and cin >> ...
        if (expr.op === '<<') {
          const leftVal = await evalExpr(expr.left, scope);
          if (leftVal === '__cout__') {
            const rightVal = await evalExpr(expr.right, scope);
            emitStdout(asString(rightVal));
            return '__cout__';
          }
          const rightVal = await evalExpr(expr.right, scope);
          return Math.trunc(asNumber(leftVal)) << Math.trunc(asNumber(rightVal));
        }
        if (expr.op === '>>') {
          const leftVal = await evalExpr(expr.left, scope);
          if (leftVal === '__cin__') {
            const lv = await getLValue(expr.right, scope);
            if (stdinIdx < stdinTokens.length) {
              const raw = stdinTokens[stdinIdx++];
              const num = Number(raw);
              lv.set(Number.isNaN(num) ? raw : num);
            }
            return '__cin__';
          }
          const rightVal = await evalExpr(expr.right, scope);
          return Math.trunc(asNumber(leftVal)) >> Math.trunc(asNumber(rightVal));
        }

        // Short-circuit logical ops
        if (expr.op === '&&') {
          const l = await evalExpr(expr.left, scope);
          if (!isTruthy(l)) return 0;
          return isTruthy(await evalExpr(expr.right, scope)) ? 1 : 0;
        }
        if (expr.op === '||') {
          const l = await evalExpr(expr.left, scope);
          if (isTruthy(l)) return 1;
          return isTruthy(await evalExpr(expr.right, scope)) ? 1 : 0;
        }

        const lVal = await evalExpr(expr.left, scope);
        const rVal = await evalExpr(expr.right, scope);
        if (expr.op === ',') return rVal;

        const l = asNumber(lVal);
        const r = asNumber(rVal);

        switch (expr.op) {
          case '+':
            return l + r;
          case '-':
            return l - r;
          case '*':
            return l * r;
          case '/':
            if (r === 0) throw new RuntimeError('Division by zero', expr.loc);
            // Match C++ integer division when both operands are integer literals/bindings
            return l / r;
          case '%':
            if (r === 0) throw new RuntimeError('Modulo by zero', expr.loc);
            return Math.trunc(l) % Math.trunc(r);
          case '==':
            return l === r ? 1 : 0;
          case '!=':
            return l !== r ? 1 : 0;
          case '<':
            return l < r ? 1 : 0;
          case '<=':
            return l <= r ? 1 : 0;
          case '>':
            return l > r ? 1 : 0;
          case '>=':
            return l >= r ? 1 : 0;
          case '&':
            return Math.trunc(l) & Math.trunc(r);
          case '|':
            return Math.trunc(l) | Math.trunc(r);
          case '^':
            return Math.trunc(l) ^ Math.trunc(r);
          default:
            throw new RuntimeError(`Unsupported operator '${expr.op}'`, expr.loc);
        }
      }
      case 'Call': {
        const evalArgs: CppValue[] = [];
        for (const a of expr.args) {
          evalArgs.push(await evalExpr(a, scope));
        }

        // 1. User-defined function
        const userFn = functions.get(expr.callee);
        if (userFn && userFn.body) {
          const fnScope = new Scope(globalScope);
          for (let i = 0; i < userFn.params.length; i++) {
            const p = userFn.params[i];
            const val = evalArgs[i] ?? 0;
            fnScope.define(p.name, val, p.typeName);
          }
          try {
            await execBlock(userFn.body, fnScope);
            return 0;
          } catch (sig) {
            if (sig instanceof ReturnSignal) {
              return sig.value;
            }
            throw sig;
          }
        }

        // 2. Built-in BGI / C++ runtime function
        const builtinResult = await callBuiltin(expr.callee, evalArgs, expr.loc);
        if (builtinResult !== undefined) {
          return builtinResult;
        }

        throw new RuntimeError(
          `Unsupported or undeclared function '${expr.callee}()'. Check the Graphics.h Compatibility Matrix in Documentation.`,
          expr.loc,
        );
      }
    }
  };

  const execVarDecl = async (stmt: VarDeclStmtNode, scope: Scope): Promise<void> => {
    for (const d of stmt.declarators) {
      let val: CppValue;
      if (d.init) {
        val = await evalExpr(d.init, scope);
      } else if (d.isArray) {
        const dim0 = d.arrayDims[0] ? Math.max(0, Math.trunc(asNumber(await evalExpr(d.arrayDims[0], scope)))) : 0;
        if (d.arrayDims.length === 2) {
          const dim1 = d.arrayDims[1] ? Math.max(0, Math.trunc(asNumber(await evalExpr(d.arrayDims[1], scope)))) : 0;
          val = Array.from({ length: dim0 }, () => new Array(dim1).fill(0));
        } else {
          val = new Array(dim0).fill(0);
        }
      } else {
        val = makeDefaultValue(stmt.typeName);
      }
      scope.define(d.name, coerceForType(val, stmt.typeName), stmt.typeName);
    }
  };

  const execBlock = async (block: BlockStmtNode, scope: Scope): Promise<void> => {
    const inner = new Scope(scope);
    for (const s of block.statements) {
      await execStmt(s, inner);
    }
  };

  const execStmt = async (stmt: StmtNode, scope: Scope): Promise<void> => {
    await checkBudget(stmt.loc);

    switch (stmt.kind) {
      case 'Empty':
        return;
      case 'Block':
        await execBlock(stmt, scope);
        return;
      case 'VarDecl':
        await execVarDecl(stmt, scope);
        return;
      case 'ExprStmt':
        await evalExpr(stmt.expr, scope);
        return;
      case 'If': {
        const cond = await evalExpr(stmt.test, scope);
        if (isTruthy(cond)) {
          await execStmt(stmt.consequent, scope);
        } else if (stmt.alternate) {
          await execStmt(stmt.alternate, scope);
        }
        return;
      }
      case 'For': {
        const loopScope = new Scope(scope);
        if (stmt.init) await execStmt(stmt.init, loopScope);
        while (true) {
          if (stmt.test) {
            const cond = await evalExpr(stmt.test, loopScope);
            if (!isTruthy(cond)) break;
          }
          try {
            await execStmt(stmt.body, loopScope);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) {
              // continue to update
            } else {
              throw sig;
            }
          }
          if (stmt.update) await evalExpr(stmt.update, loopScope);
        }
        return;
      }
      case 'While': {
        while (isTruthy(await evalExpr(stmt.test, scope))) {
          try {
            await execStmt(stmt.body, scope);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) continue;
            throw sig;
          }
        }
        return;
      }
      case 'DoWhile': {
        do {
          try {
            await execStmt(stmt.body, scope);
          } catch (sig) {
            if (sig instanceof BreakSignal) break;
            if (sig instanceof ContinueSignal) {
              // fall through to condition check
            } else {
              throw sig;
            }
          }
        } while (isTruthy(await evalExpr(stmt.test, scope)));
        return;
      }
      case 'Switch': {
        const disc = asNumber(await evalExpr(stmt.discriminant, scope));
        let matched = false;
        let defaultIdx = -1;
        for (let i = 0; i < stmt.cases.length; i++) {
          const c = stmt.cases[i];
          if (c.test === null) {
            defaultIdx = i;
          } else if (!matched && asNumber(await evalExpr(c.test, scope)) === disc) {
            matched = true;
            try {
              for (let j = i; j < stmt.cases.length; j++) {
                for (const s of stmt.cases[j].statements) {
                  await execStmt(s, scope);
                }
              }
            } catch (sig) {
              if (!(sig instanceof BreakSignal)) throw sig;
            }
            break;
          }
        }
        if (!matched && defaultIdx !== -1) {
          try {
            for (let j = defaultIdx; j < stmt.cases.length; j++) {
              for (const s of stmt.cases[j].statements) {
                await execStmt(s, scope);
              }
            }
          } catch (sig) {
            if (!(sig instanceof BreakSignal)) throw sig;
          }
        }
        return;
      }
      case 'Return': {
        const val = stmt.argument ? await evalExpr(stmt.argument, scope) : 0;
        throw new ReturnSignal(val);
      }
      case 'Break':
        throw new BreakSignal();
      case 'Continue':
        throw new ContinueSignal();
    }
  };

  try {
    // Evaluate top-level global variables
    for (const node of parsed.program.body) {
      if (node.kind === 'VarDecl') {
        await execVarDecl(node, globalScope);
      }
    }

    const mainFn = functions.get('main');
    if (!mainFn || !mainFn.body) {
      const diag: Diagnostic = {
        file,
        line: 1,
        column: 1,
        severity: 'error',
        message: "Entry point 'int main()' not found.",
      };
      diagnostics.push(diag);
      emitStderr(`${file}:1:1: error: ${diag.message}\n`);
      return {
        success: false,
        exitCode: 1,
        stdout,
        stderr,
        diagnostics,
        stepsExecuted: steps,
        durationMs: Date.now() - startTime,
      };
    }

    let exitCode = 0;
    try {
      await execBlock(mainFn.body, globalScope);
    } catch (sig) {
      if (sig instanceof ReturnSignal) {
        exitCode = Math.trunc(asNumber(sig.value));
      } else {
        throw sig;
      }
    }

    engine.notifyRender();
    options.onFrame?.();

    return {
      success: true,
      exitCode,
      stdout,
      stderr,
      diagnostics,
      stepsExecuted: steps,
      durationMs: Date.now() - startTime,
    };
  } catch (err) {
    if (err instanceof RuntimeError) {
      const diag: Diagnostic = {
        file,
        line: err.loc.line,
        column: err.loc.column,
        severity: stoppedByUser ? 'info' : 'error',
        message: err.message,
      };
      diagnostics.push(diag);
      emitStderr(`${file}:${err.loc.line}:${err.loc.column}: ${stoppedByUser ? 'info' : 'error'}: ${err.message}\n`);
      return {
        success: false,
        exitCode: stoppedByUser ? 130 : 1,
        stdout,
        stderr,
        diagnostics,
        stepsExecuted: steps,
        durationMs: Date.now() - startTime,
        stoppedByUser,
      };
    }
    const msg = err instanceof Error ? err.message : String(err);
    diagnostics.push({ file, line: 1, column: 1, severity: 'error', message: msg });
    emitStderr(`Runtime error: ${msg}\n`);
    return {
      success: false,
      exitCode: 1,
      stdout,
      stderr,
      diagnostics,
      stepsExecuted: steps,
      durationMs: Date.now() - startTime,
    };
  }
}

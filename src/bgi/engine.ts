import {
  BGI_COLORS,
  BGI_ERRORS,
  BGI_ERROR_MESSAGES,
  BGI_FILL_PATTERNS,
  BGI_LINE_STYLES,
  BGI_MODES,
  BGI_TEXT,
  BGI_WRITE_MODES,
  DEFAULT_BGI_PALETTE,
  FILL_PATTERN_BITMAPS,
} from './constants';
import { getGlyph } from './font';
import type {
  ArcCoords,
  BGIImageBuffer,
  DrawCommandRecord,
  FillSettings,
  LineSettings,
  PaletteState,
  RGBColor,
  TextSettings,
  ViewportSettings,
} from './types';

export const RGB_COLOR_TAG = 0x01000000;

export class BGIEngine {
  public width: number;
  public height: number;
  public initialized = false;

  private pages: Uint32Array[];
  private activePage = 0;
  private visualPage = 0;

  private palette: RGBColor[];
  private paletteIndices: number[];

  private currentColor: number = BGI_COLORS.WHITE;
  private bkColor: number = BGI_COLORS.BLACK;
  private cpX = 0;
  private cpY = 0;

  private viewport: ViewportSettings;
  private lineSettings: LineSettings = {
    linestyle: BGI_LINE_STYLES.SOLID_LINE,
    upattern: 0xffff,
    thickness: BGI_LINE_STYLES.NORM_WIDTH,
  };
  private fillSettings: FillSettings = {
    pattern: BGI_FILL_PATTERNS.SOLID_FILL,
    color: BGI_COLORS.WHITE,
  };
  private textSettings: TextSettings = {
    font: BGI_TEXT.DEFAULT_FONT,
    direction: BGI_TEXT.HORIZ_DIR,
    charsize: 1,
    horiz: BGI_TEXT.LEFT_TEXT,
    vert: BGI_TEXT.TOP_TEXT,
  };
  private writeMode: number = BGI_WRITE_MODES.COPY_PUT;
  private graphMode: number = BGI_MODES.VGAHI;
  private lastError: number = BGI_ERRORS.grOk;
  private lastArcCoords: ArcCoords = {
    x: 0,
    y: 0,
    xstart: 0,
    ystart: 0,
    xend: 0,
    yend: 0,
  };

  private commandHistory: DrawCommandRecord[] = [];
  private commandCounter = 0;
  private maxHistory = 600;
  private dirty = true;

  private onRenderCallback?: () => void;

  constructor(width = 640, height = 480) {
    this.width = width;
    this.height = height;
    this.pages = [new Uint32Array(width * height), new Uint32Array(width * height)];
    this.palette = DEFAULT_BGI_PALETTE.map((c) => ({ ...c }));
    this.paletteIndices = Array.from({ length: 16 }, (_, i) => i);
    this.viewport = {
      left: 0,
      top: 0,
      right: width - 1,
      bottom: height - 1,
      clip: true,
    };
  }

  public setOnRender(cb?: () => void): void {
    this.onRenderCallback = cb;
  }

  public notifyRender(): void {
    if (this.onRenderCallback) {
      this.onRenderCallback();
    }
  }

  public resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.pages = [new Uint32Array(width * height), new Uint32Array(width * height)];
    this.viewport = {
      left: 0,
      top: 0,
      right: width - 1,
      bottom: height - 1,
      clip: true,
    };
    this.cpX = 0;
    this.cpY = 0;
    this.dirty = true;
    this.notifyRender();
  }

  public reset(): void {
    this.initialized = false;
    this.activePage = 0;
    this.visualPage = 0;
    this.pages[0].fill(BGI_COLORS.BLACK);
    this.pages[1].fill(BGI_COLORS.BLACK);
    this.palette = DEFAULT_BGI_PALETTE.map((c) => ({ ...c }));
    this.paletteIndices = Array.from({ length: 16 }, (_, i) => i);
    this.currentColor = BGI_COLORS.WHITE;
    this.bkColor = BGI_COLORS.BLACK;
    this.cpX = 0;
    this.cpY = 0;
    this.viewport = {
      left: 0,
      top: 0,
      right: this.width - 1,
      bottom: this.height - 1,
      clip: true,
    };
    this.lineSettings = {
      linestyle: BGI_LINE_STYLES.SOLID_LINE,
      upattern: 0xffff,
      thickness: BGI_LINE_STYLES.NORM_WIDTH,
    };
    this.fillSettings = {
      pattern: BGI_FILL_PATTERNS.SOLID_FILL,
      color: BGI_COLORS.WHITE,
    };
    this.textSettings = {
      font: BGI_TEXT.DEFAULT_FONT,
      direction: BGI_TEXT.HORIZ_DIR,
      charsize: 1,
      horiz: BGI_TEXT.LEFT_TEXT,
      vert: BGI_TEXT.TOP_TEXT,
    };
    this.writeMode = BGI_WRITE_MODES.COPY_PUT;
    this.graphMode = BGI_MODES.VGAHI;
    this.lastError = BGI_ERRORS.grOk;
    this.lastArcCoords = { x: 0, y: 0, xstart: 0, ystart: 0, xend: 0, yend: 0 };
    this.commandHistory = [];
    this.commandCounter = 0;
    this.dirty = true;
  }

  private record(fn: string, args: string): void {
    this.commandCounter += 1;
    if (this.commandHistory.length >= this.maxHistory) {
      this.commandHistory.shift();
    }
    this.commandHistory.push({
      id: this.commandCounter,
      fn,
      args,
      color: this.currentColor,
      timestamp: Date.now(),
    });
  }

  public getCommandHistory(): DrawCommandRecord[] {
    return this.commandHistory;
  }

  public getTotalCommandCount(): number {
    return this.commandCounter;
  }

  // ---- A. Initialization & Configuration ----

  public initgraph(gd?: number, gm?: number): { gd: number; gm: number } {
    this.reset();
    this.initialized = true;
    const resolvedGd = gd && gd !== 0 ? gd : 9; // VGA
    const resolvedGm = gm !== undefined ? gm : BGI_MODES.VGAHI;
    this.graphMode = resolvedGm;
    this.lastError = BGI_ERRORS.grOk;
    this.record('initgraph', `gd=${resolvedGd}, gm=${resolvedGm}`);
    this.dirty = true;
    this.notifyRender();
    return { gd: resolvedGd, gm: resolvedGm };
  }

  public initwindow(width: number, height: number): void {
    const w = Math.max(64, Math.min(1920, Math.round(width)));
    const h = Math.max(64, Math.min(1080, Math.round(height)));
    this.resize(w, h);
    this.initialized = true;
    this.lastError = BGI_ERRORS.grOk;
    this.record('initwindow', `${w}, ${h}`);
    this.notifyRender();
  }

  public closegraph(): void {
    this.record('closegraph', '');
    // Preserve last rendered frame for inspection while marking session closed
    this.initialized = false;
    this.notifyRender();
  }

  public graphresult(): number {
    const err = this.lastError;
    this.lastError = BGI_ERRORS.grOk;
    return err;
  }

  public grapherrormsg(errorCode: number): string {
    return BGI_ERROR_MESSAGES[errorCode] ?? `Unknown graphics error (${errorCode})`;
  }

  public getgraphmode(): number {
    return this.graphMode;
  }

  public setgraphmode(mode: number): void {
    this.graphMode = mode;
    this.cleardevice();
    this.record('setgraphmode', `${mode}`);
  }

  public restorecrtmode(): void {
    this.record('restorecrtmode', '');
  }

  public getmaxx(): number {
    return this.width - 1;
  }

  public getmaxy(): number {
    return this.height - 1;
  }

  public getmaxcolor(): number {
    return 15;
  }

  public setviewport(left: number, top: number, right: number, bottom: number, clip: number | boolean): void {
    const l = Math.max(0, Math.min(this.width - 1, Math.round(left)));
    const t = Math.max(0, Math.min(this.height - 1, Math.round(top)));
    const r = Math.max(l, Math.min(this.width - 1, Math.round(right)));
    const b = Math.max(t, Math.min(this.height - 1, Math.round(bottom)));
    this.viewport = { left: l, top: t, right: r, bottom: b, clip: Boolean(clip) };
    this.cpX = 0;
    this.cpY = 0;
    this.record('setviewport', `${l}, ${t}, ${r}, ${b}, ${clip ? 1 : 0}`);
  }

  public getviewport(): ViewportSettings {
    return { ...this.viewport };
  }

  // ---- Internal Pixel Buffer Helpers ----

  private clampColor(color: number): number {
    const c = Math.trunc(color);
    if (c >= RGB_COLOR_TAG) {
      return (RGB_COLOR_TAG | (c & 0xffffff)) >>> 0;
    }
    return ((c % 16) + 16) % 16;
  }

  private writeRawPixel(absX: number, absY: number, colorIndex: number, mode: number = BGI_WRITE_MODES.COPY_PUT): void {
    const x = Math.round(absX);
    const y = Math.round(absY);
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return;
    if (this.viewport.clip) {
      if (x < this.viewport.left || x > this.viewport.right || y < this.viewport.top || y > this.viewport.bottom) {
        return;
      }
    }
    const buf = this.pages[this.activePage];
    const idx = y * this.width + x;
    const c = this.clampColor(colorIndex);
    const prev = buf[idx];
    const isRgb = c >= RGB_COLOR_TAG || prev >= RGB_COLOR_TAG;

    switch (mode) {
      case BGI_WRITE_MODES.XOR_PUT:
        buf[idx] = isRgb ? (RGB_COLOR_TAG | ((prev ^ c) & 0xffffff)) >>> 0 : (prev ^ c) & 0x0f;
        break;
      case BGI_WRITE_MODES.OR_PUT:
        buf[idx] = isRgb ? (RGB_COLOR_TAG | ((prev | c) & 0xffffff)) >>> 0 : (prev | c) & 0x0f;
        break;
      case BGI_WRITE_MODES.AND_PUT:
        buf[idx] = isRgb ? (RGB_COLOR_TAG | ((prev & c) & 0xffffff)) >>> 0 : (prev & c) & 0x0f;
        break;
      case BGI_WRITE_MODES.NOT_PUT:
        buf[idx] = isRgb ? (RGB_COLOR_TAG | (~c & 0xffffff)) >>> 0 : ~c & 0x0f;
        break;
      case BGI_WRITE_MODES.COPY_PUT:
      default:
        buf[idx] = c;
        break;
    }
    this.dirty = true;
  }

  private plotVp(x: number, y: number, colorIndex: number = this.currentColor, mode: number = this.writeMode): void {
    this.writeRawPixel(x + this.viewport.left, y + this.viewport.top, colorIndex, mode);
  }

  private plotFillPixel(x: number, y: number): void {
    const absX = Math.round(x) + this.viewport.left;
    const absY = Math.round(y) + this.viewport.top;
    if (absX < 0 || absX >= this.width || absY < 0 || absY >= this.height) return;
    if (
      this.viewport.clip &&
      (absX < this.viewport.left || absX > this.viewport.right || absY < this.viewport.top || absY > this.viewport.bottom)
    ) {
      return;
    }

    const pattern = this.fillSettings.pattern;
    if (pattern === BGI_FILL_PATTERNS.EMPTY_FILL) {
      this.writeRawPixel(absX, absY, this.bkColor, BGI_WRITE_MODES.COPY_PUT);
      return;
    }
    if (pattern === BGI_FILL_PATTERNS.SOLID_FILL) {
      this.writeRawPixel(absX, absY, this.fillSettings.color, BGI_WRITE_MODES.COPY_PUT);
      return;
    }
    const bitmap = FILL_PATTERN_BITMAPS[pattern] ?? FILL_PATTERN_BITMAPS[1];
    const row = bitmap[((absY % 8) + 8) % 8];
    const bit = 7 - (((absX % 8) + 8) % 8);
    if ((row >> bit) & 1) {
      this.writeRawPixel(absX, absY, this.fillSettings.color, BGI_WRITE_MODES.COPY_PUT);
    } else {
      this.writeRawPixel(absX, absY, this.bkColor, BGI_WRITE_MODES.COPY_PUT);
    }
  }

  private getLinePatternBits(): number {
    switch (this.lineSettings.linestyle) {
      case BGI_LINE_STYLES.DOTTED_LINE:
        return 0xcccc;
      case BGI_LINE_STYLES.CENTER_LINE:
        return 0xf878;
      case BGI_LINE_STYLES.DASHED_LINE:
        return 0xf0f0;
      case BGI_LINE_STYLES.USERBIT_LINE:
        return this.lineSettings.upattern & 0xffff;
      case BGI_LINE_STYLES.SOLID_LINE:
      default:
        return 0xffff;
    }
  }

  private drawThickPixel(x: number, y: number, color: number): void {
    const t = Math.max(1, this.lineSettings.thickness);
    if (t <= 1) {
      this.plotVp(x, y, color);
      return;
    }
    const half = Math.floor(t / 2);
    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        this.plotVp(x + dx, y + dy, color);
      }
    }
  }

  // ---- B. Drawing Primitives ----

  public putpixel(x: number, y: number, color: number): void {
    this.plotVp(Math.round(x), Math.round(y), color, BGI_WRITE_MODES.COPY_PUT);
  }

  public getpixel(x: number, y: number): number {
    const absX = Math.round(x) + this.viewport.left;
    const absY = Math.round(y) + this.viewport.top;
    if (absX < 0 || absX >= this.width || absY < 0 || absY >= this.height) {
      return 0;
    }
    return this.pages[this.activePage][absY * this.width + absX];
  }

  public getVisualPixel(absX: number, absY: number): number {
    if (absX < 0 || absX >= this.width || absY < 0 || absY >= this.height) {
      return 0;
    }
    return this.pages[this.visualPage][absY * this.width + absX];
  }

  public getColorRGB(colorIndex: number): RGBColor {
    const c = Math.trunc(colorIndex);
    if (c >= RGB_COLOR_TAG) {
      return {
        r: (c >>> 16) & 0xff,
        g: (c >>> 8) & 0xff,
        b: c & 0xff,
      };
    }
    const idx = ((c % 16) + 16) % 16;
    const mapped = this.paletteIndices[idx] ?? idx;
    return this.palette[mapped] ?? DEFAULT_BGI_PALETTE[idx];
  }

  public line(x1: number, y1: number, x2: number, y2: number, recordCmd = true): void {
    let ix1 = Math.round(x1);
    let iy1 = Math.round(y1);
    const ix2 = Math.round(x2);
    const iy2 = Math.round(y2);

    const dx = Math.abs(ix2 - ix1);
    const dy = Math.abs(iy2 - iy1);
    const sx = ix1 < ix2 ? 1 : -1;
    const sy = iy1 < iy2 ? 1 : -1;
    let err = dx - dy;

    const patternBits = this.getLinePatternBits();
    let step = 0;

    while (true) {
      const bitIndex = 15 - (step % 16);
      if ((patternBits >> bitIndex) & 1) {
        this.drawThickPixel(ix1, iy1, this.currentColor);
      }
      if (ix1 === ix2 && iy1 === iy2) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix1 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy1 += sy;
      }
      step++;
    }

    if (recordCmd) {
      this.record('line', `${Math.round(x1)}, ${Math.round(y1)}, ${ix2}, ${iy2}`);
    }
  }

  public moveto(x: number, y: number): void {
    this.cpX = Math.round(x);
    this.cpY = Math.round(y);
    this.record('moveto', `${this.cpX}, ${this.cpY}`);
  }

  public lineto(x: number, y: number): void {
    const nx = Math.round(x);
    const ny = Math.round(y);
    this.line(this.cpX, this.cpY, nx, ny, false);
    this.cpX = nx;
    this.cpY = ny;
    this.record('lineto', `${nx}, ${ny}`);
  }

  public getx(): number {
    return this.cpX;
  }

  public gety(): number {
    return this.cpY;
  }

  public rectangle(left: number, top: number, right: number, bottom: number): void {
    const l = Math.round(left);
    const t = Math.round(top);
    const r = Math.round(right);
    const b = Math.round(bottom);
    this.line(l, t, r, t, false);
    this.line(r, t, r, b, false);
    this.line(r, b, l, b, false);
    this.line(l, b, l, t, false);
    this.record('rectangle', `${l}, ${t}, ${r}, ${b}`);
  }

  public bar(left: number, top: number, right: number, bottom: number): void {
    const l = Math.min(Math.round(left), Math.round(right));
    const r = Math.max(Math.round(left), Math.round(right));
    const t = Math.min(Math.round(top), Math.round(bottom));
    const b = Math.max(Math.round(top), Math.round(bottom));
    for (let y = t; y <= b; y++) {
      for (let x = l; x <= r; x++) {
        this.plotFillPixel(x, y);
      }
    }
    this.record('bar', `${l}, ${t}, ${r}, ${b}`);
  }

  public bar3d(left: number, top: number, right: number, bottom: number, depth: number, topflag: number | boolean): void {
    const l = Math.round(left);
    const t = Math.round(top);
    const r = Math.round(right);
    const b = Math.round(bottom);
    const d = Math.round(depth);

    this.bar(l, t, r, b);
    this.rectangle(l, t, r, b);

    if (d > 0) {
      const dx = Math.round(d * 0.7);
      const dy = Math.round(d * 0.7);
      // Right 3D face
      this.line(r, t, r + dx, t - dy, false);
      this.line(r + dx, t - dy, r + dx, b - dy, false);
      this.line(r, b, r + dx, b - dy, false);
      if (topflag) {
        this.line(l, t, l + dx, t - dy, false);
        this.line(l + dx, t - dy, r + dx, t - dy, false);
      }
    }
    this.record('bar3d', `${l}, ${t}, ${r}, ${b}, ${d}, ${topflag ? 1 : 0}`);
  }

  public circle(xc: number, yc: number, radius: number): void {
    const cx = Math.round(xc);
    const cy = Math.round(yc);
    const r = Math.max(0, Math.round(radius));

    let x = 0;
    let y = r;
    let p = 1 - r;

    const plot8 = (px: number, py: number) => {
      this.drawThickPixel(cx + px, cy + py, this.currentColor);
      this.drawThickPixel(cx - px, cy + py, this.currentColor);
      this.drawThickPixel(cx + px, cy - py, this.currentColor);
      this.drawThickPixel(cx - px, cy - py, this.currentColor);
      this.drawThickPixel(cx + py, cy + px, this.currentColor);
      this.drawThickPixel(cx - py, cy + px, this.currentColor);
      this.drawThickPixel(cx + py, cy - px, this.currentColor);
      this.drawThickPixel(cx - py, cy - px, this.currentColor);
    };

    plot8(x, y);
    while (x < y) {
      x++;
      if (p < 0) {
        p += 2 * x + 1;
      } else {
        y--;
        p += 2 * (x - y) + 1;
      }
      plot8(x, y);
    }
    this.record('circle', `${cx}, ${cy}, ${r}`);
  }

  public arc(xc: number, yc: number, stangle: number, endangle: number, radius: number): void {
    const cx = Math.round(xc);
    const cy = Math.round(yc);
    const r = Math.max(0, Math.round(radius));
    let start = stangle;
    let end = endangle;
    while (end < start) end += 360;

    const startRad = (start * Math.PI) / 180;
    const endRad = (end * Math.PI) / 180;
    this.lastArcCoords = {
      x: cx,
      y: cy,
      xstart: Math.round(cx + r * Math.cos(startRad)),
      ystart: Math.round(cy - r * Math.sin(startRad)),
      xend: Math.round(cx + r * Math.cos(endRad)),
      yend: Math.round(cy - r * Math.sin(endRad)),
    };

    const steps = Math.max(24, Math.ceil(((end - start) / 360) * 2 * Math.PI * r * 2));
    for (let i = 0; i <= steps; i++) {
      const deg = start + ((end - start) * i) / steps;
      const rad = (deg * Math.PI) / 180;
      const px = Math.round(cx + r * Math.cos(rad));
      const py = Math.round(cy - r * Math.sin(rad));
      this.drawThickPixel(px, py, this.currentColor);
    }
    this.record('arc', `${cx}, ${cy}, ${stangle}, ${endangle}, ${r}`);
  }

  public ellipse(xc: number, yc: number, stangle: number, endangle: number, xradius: number, yradius: number): void {
    const cx = Math.round(xc);
    const cy = Math.round(yc);
    const rx = Math.max(0, Math.round(xradius));
    const ry = Math.max(0, Math.round(yradius));
    let start = stangle;
    let end = endangle;
    while (end < start) end += 360;

    const fullCircle = end - start >= 360;
    if (fullCircle && rx > 0 && ry > 0) {
      // Exact Midpoint Ellipse for full ellipse
      let x = 0;
      let y = ry;
      const rx2 = rx * rx;
      const ry2 = ry * ry;
      let dx = 2 * ry2 * x;
      let dy = 2 * rx2 * y;

      let p1 = ry2 - rx2 * ry + 0.25 * rx2;
      const plot4 = (px: number, py: number) => {
        this.drawThickPixel(cx + px, cy + py, this.currentColor);
        this.drawThickPixel(cx - px, cy + py, this.currentColor);
        this.drawThickPixel(cx + px, cy - py, this.currentColor);
        this.drawThickPixel(cx - px, cy - py, this.currentColor);
      };

      while (dx < dy) {
        plot4(x, y);
        x++;
        dx += 2 * ry2;
        if (p1 < 0) {
          p1 += dx + ry2;
        } else {
          y--;
          dy -= 2 * rx2;
          p1 += dx - dy + ry2;
        }
      }

      let p2 = ry2 * (x + 0.5) * (x + 0.5) + rx2 * (y - 1) * (y - 1) - rx2 * ry2;
      while (y >= 0) {
        plot4(x, y);
        y--;
        dy -= 2 * rx2;
        if (p2 > 0) {
          p2 += rx2 - dy;
        } else {
          x++;
          dx += 2 * ry2;
          p2 += dx - dy + rx2;
        }
      }
    } else {
      const steps = Math.max(32, Math.ceil(((end - start) / 360) * 2 * Math.PI * Math.max(rx, ry) * 2));
      for (let i = 0; i <= steps; i++) {
        const deg = start + ((end - start) * i) / steps;
        const rad = (deg * Math.PI) / 180;
        const px = Math.round(cx + rx * Math.cos(rad));
        const py = Math.round(cy - ry * Math.sin(rad));
        this.drawThickPixel(px, py, this.currentColor);
      }
    }
    this.record('ellipse', `${cx}, ${cy}, ${stangle}, ${endangle}, ${rx}, ${ry}`);
  }

  public fillellipse(xc: number, yc: number, xradius: number, yradius: number): void {
    const cx = Math.round(xc);
    const cy = Math.round(yc);
    const rx = Math.max(0, Math.round(xradius));
    const ry = Math.max(0, Math.round(yradius));

    if (rx > 0 && ry > 0) {
      for (let dy = -ry; dy <= ry; dy++) {
        const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
        for (let dx = -span; dx <= span; dx++) {
          this.plotFillPixel(cx + dx, cy + dy);
        }
      }
    }
    this.ellipse(cx, cy, 0, 360, rx, ry);
    this.record('fillellipse', `${cx}, ${cy}, ${rx}, ${ry}`);
  }

  public pieslice(xc: number, yc: number, stangle: number, endangle: number, radius: number): void {
    this.sector(xc, yc, stangle, endangle, radius, radius);
    this.record('pieslice', `${Math.round(xc)}, ${Math.round(yc)}, ${stangle}, ${endangle}, ${Math.round(radius)}`);
  }

  public sector(xc: number, yc: number, stangle: number, endangle: number, xradius: number, yradius: number): void {
    const cx = Math.round(xc);
    const cy = Math.round(yc);
    const rx = Math.max(1, Math.round(xradius));
    const ry = Math.max(1, Math.round(yradius));
    let start = stangle;
    let end = endangle;
    while (end < start) end += 360;

    const pts: number[] = [cx, cy];
    const steps = Math.max(24, Math.ceil((end - start) / 3));
    for (let i = 0; i <= steps; i++) {
      const deg = start + ((end - start) * i) / steps;
      const rad = (deg * Math.PI) / 180;
      pts.push(Math.round(cx + rx * Math.cos(rad)), Math.round(cy - ry * Math.sin(rad)));
    }
    pts.push(cx, cy);
    this.fillpoly(pts.length / 2, pts, false);
    this.record('sector', `${cx}, ${cy}, ${stangle}, ${endangle}, ${rx}, ${ry}`);
  }

  public drawpoly(numpoints: number, polypoints: number[]): void {
    const n = Math.min(numpoints, Math.floor(polypoints.length / 2));
    for (let i = 0; i < n - 1; i++) {
      this.line(polypoints[i * 2], polypoints[i * 2 + 1], polypoints[(i + 1) * 2], polypoints[(i + 1) * 2 + 1], false);
    }
    this.record('drawpoly', `n=${n}`);
  }

  public fillpoly(numpoints: number, polypoints: number[], recordCmd = true): void {
    const n = Math.min(numpoints, Math.floor(polypoints.length / 2));
    if (n < 3) return;

    const verts: { x: number; y: number }[] = [];
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < n; i++) {
      const vx = Math.round(polypoints[i * 2]);
      const vy = Math.round(polypoints[i * 2 + 1]);
      verts.push({ x: vx, y: vy });
      if (vy < minY) minY = vy;
      if (vy > maxY) maxY = vy;
    }

    minY = Math.max(-this.viewport.top, minY);
    maxY = Math.min(this.height - 1 - this.viewport.top, maxY);

    // Scanline polygon fill
    for (let y = minY; y <= maxY; y++) {
      const intersections: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = verts[i];
        const b = verts[(i + 1) % n];
        if (a.y === b.y) continue;
        const yMin = Math.min(a.y, b.y);
        const yMax = Math.max(a.y, b.y);
        if (y >= yMin && y < yMax) {
          const x = a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y);
          intersections.push(x);
        }
      }
      intersections.sort((a, b) => a - b);
      for (let i = 0; i + 1 < intersections.length; i += 2) {
        const xStart = Math.ceil(intersections[i]);
        const xEnd = Math.floor(intersections[i + 1]);
        for (let x = xStart; x <= xEnd; x++) {
          this.plotFillPixel(x, y);
        }
      }
    }

    // Draw polygon border in current color
    for (let i = 0; i < n; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % n];
      this.line(a.x, a.y, b.x, b.y, false);
    }

    if (recordCmd) {
      this.record('fillpoly', `n=${n}`);
    }
  }

  // ---- C. Color & Palette Functions ----

  public setcolor(color: number): void {
    this.currentColor = this.clampColor(color);
    this.record('setcolor', `${this.currentColor}`);
  }

  public getcolor(): number {
    return this.currentColor;
  }

  public setbkcolor(color: number): void {
    const newBk = this.clampColor(color);
    const oldBk = this.bkColor;
    this.bkColor = newBk;
    // In BGI, setbkcolor changes background pixels of active page
    const buf = this.pages[this.activePage];
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] === oldBk) {
        buf[i] = newBk;
      }
    }
    this.dirty = true;
    this.record('setbkcolor', `${newBk}`);
  }

  public getbkcolor(): number {
    return this.bkColor;
  }

  public setpalette(colornum: number, color: number): void {
    const idx = this.clampColor(colornum);
    this.paletteIndices[idx] = this.clampColor(color);
    this.dirty = true;
    this.record('setpalette', `${idx}, ${this.paletteIndices[idx]}`);
  }

  public getpalette(): PaletteState {
    return {
      size: 16,
      colors: [...this.paletteIndices],
    };
  }

  public setrgbpalette(colornum: number, red: number, green: number, blue: number): void {
    const idx = this.clampColor(colornum);
    // Traditional VGA 6-bit (0..63) scaled if <=63, or 0..255 if >63
    const scale = (v: number) => (v <= 63 ? Math.round((Math.max(0, v) / 63) * 255) : Math.min(255, Math.max(0, Math.round(v))));
    this.palette[idx] = { r: scale(red), g: scale(green), b: scale(blue) };
    this.dirty = true;
    this.record('setrgbpalette', `${idx}, ${red}, ${green}, ${blue}`);
  }

  // ---- D. Fill, Line, and Text Styles ----

  public setfillstyle(pattern: number, color: number): void {
    this.fillSettings = {
      pattern: Math.max(0, Math.min(12, Math.trunc(pattern))),
      color: this.clampColor(color),
    };
    this.record('setfillstyle', `${this.fillSettings.pattern}, ${this.fillSettings.color}`);
  }

  public getfillsettings(): FillSettings {
    return { ...this.fillSettings };
  }

  public setlinestyle(linestyle: number, upattern: number, thickness: number): void {
    this.lineSettings = {
      linestyle: Math.max(0, Math.min(4, Math.trunc(linestyle))),
      upattern: upattern & 0xffff,
      thickness: Math.max(1, Math.min(5, Math.trunc(thickness))),
    };
    this.record('setlinestyle', `${this.lineSettings.linestyle}, 0x${this.lineSettings.upattern.toString(16)}, ${this.lineSettings.thickness}`);
  }

  public getlinesettings(): LineSettings {
    return { ...this.lineSettings };
  }

  public setwritemode(mode: number): void {
    this.writeMode = Math.max(0, Math.min(4, Math.trunc(mode)));
    this.record('setwritemode', `${this.writeMode}`);
  }

  public settextstyle(font: number, direction: number, charsize: number): void {
    this.textSettings.font = Math.max(0, Math.trunc(font));
    this.textSettings.direction = direction === BGI_TEXT.VERT_DIR ? BGI_TEXT.VERT_DIR : BGI_TEXT.HORIZ_DIR;
    this.textSettings.charsize = Math.max(1, Math.min(10, Math.trunc(charsize || 1)));
    this.record('settextstyle', `${this.textSettings.font}, ${this.textSettings.direction}, ${this.textSettings.charsize}`);
  }

  public settextjustify(horiz: number, vert: number): void {
    this.textSettings.horiz = horiz;
    this.textSettings.vert = vert;
    this.record('settextjustify', `${horiz}, ${vert}`);
  }

  public gettextsettings(): TextSettings {
    return { ...this.textSettings };
  }

  public outtext(text: string): void {
    this.outtextxy(this.cpX, this.cpY, text);
    const scale = this.textSettings.charsize;
    if (this.textSettings.direction === BGI_TEXT.HORIZ_DIR) {
      this.cpX += text.length * 6 * scale;
    } else {
      this.cpY -= text.length * 6 * scale;
    }
  }

  public outtextxy(x: number, y: number, text: string): void {
    const scale = this.textSettings.charsize;
    const charW = 6 * scale;
    const charH = 8 * scale;
    const totalW = text.length * charW;

    let startX = Math.round(x);
    let startY = Math.round(y);

    if (this.textSettings.horiz === BGI_TEXT.CENTER_TEXT) {
      startX -= Math.floor(totalW / 2);
    } else if (this.textSettings.horiz === BGI_TEXT.RIGHT_TEXT) {
      startX -= totalW;
    }

    if (this.textSettings.vert === BGI_TEXT.CENTER_TEXT) {
      startY -= Math.floor(charH / 2);
    } else if (this.textSettings.vert === BGI_TEXT.BOTTOM_TEXT) {
      startY -= charH;
    }

    for (let ci = 0; ci < text.length; ci++) {
      const glyph = getGlyph(text[ci]);
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          if (glyph[row][col] === '1') {
            for (let sy = 0; sy < scale; sy++) {
              for (let sx = 0; sx < scale; sx++) {
                if (this.textSettings.direction === BGI_TEXT.HORIZ_DIR) {
                  this.plotVp(startX + ci * charW + col * scale + sx, startY + row * scale + sy, this.currentColor);
                } else {
                  this.plotVp(startX + row * scale + sy, startY - ci * charW - col * scale - sx, this.currentColor);
                }
              }
            }
          }
        }
      }
    }
    this.record('outtextxy', `${Math.round(x)}, ${Math.round(y)}, "${text}"`);
  }

  // ---- E. Utility & Buffer Functions ----

  public floodfill(x: number, y: number, border: number): void {
    const sx = Math.round(x) + this.viewport.left;
    const sy = Math.round(y) + this.viewport.top;
    const borderColor = this.clampColor(border);
    const fillColor = this.fillSettings.color;

    const minX = this.viewport.clip ? this.viewport.left : 0;
    const maxX = this.viewport.clip ? this.viewport.right : this.width - 1;
    const minY = this.viewport.clip ? this.viewport.top : 0;
    const maxY = this.viewport.clip ? this.viewport.bottom : this.height - 1;

    if (sx < minX || sx > maxX || sy < minY || sy > maxY) return;

    const buf = this.pages[this.activePage];
    const startColor = buf[sy * this.width + sx];
    if (startColor === borderColor) return;

    // Scanline-stack flood fill bounded by viewport and border color
    const visited = new Uint8Array(this.width * this.height);
    const stack: number[] = [sx, sy];

    while (stack.length > 0) {
      const cy = stack.pop()!;
      const cx = stack.pop()!;
      const idx = cy * this.width + cx;
      if (visited[idx]) continue;
      if (buf[idx] === borderColor) continue;

      let left = cx;
      while (left > minX && !visited[cy * this.width + (left - 1)] && buf[cy * this.width + (left - 1)] !== borderColor) {
        left--;
      }
      let right = cx;
      while (right < maxX && !visited[cy * this.width + (right + 1)] && buf[cy * this.width + (right + 1)] !== borderColor) {
        right++;
      }

      let spanAbove = false;
      let spanBelow = false;
      for (let px = left; px <= right; px++) {
        visited[cy * this.width + px] = 1;
        this.plotFillPixel(px - this.viewport.left, cy - this.viewport.top);

        if (cy > minY) {
          const upIdx = (cy - 1) * this.width + px;
          const fillable = !visited[upIdx] && buf[upIdx] !== borderColor;
          if (!spanAbove && fillable) {
            stack.push(px, cy - 1);
            spanAbove = true;
          } else if (spanAbove && !fillable) {
            spanAbove = false;
          }
        }
        if (cy < maxY) {
          const dnIdx = (cy + 1) * this.width + px;
          const fillable = !visited[dnIdx] && buf[dnIdx] !== borderColor;
          if (!spanBelow && fillable) {
            stack.push(px, cy + 1);
            spanBelow = true;
          } else if (spanBelow && !fillable) {
            spanBelow = false;
          }
        }
      }
    }

    this.record('floodfill', `${Math.round(x)}, ${Math.round(y)}, ${borderColor} (fill=${fillColor})`);
  }

  public cleardevice(): void {
    this.pages[this.activePage].fill(this.bkColor);
    this.cpX = 0;
    this.cpY = 0;
    this.dirty = true;
    this.record('cleardevice', '');
  }

  public clearviewport(): void {
    const buf = this.pages[this.activePage];
    for (let y = this.viewport.top; y <= this.viewport.bottom; y++) {
      for (let x = this.viewport.left; x <= this.viewport.right; x++) {
        buf[y * this.width + x] = this.bkColor;
      }
    }
    this.cpX = 0;
    this.cpY = 0;
    this.dirty = true;
    this.record('clearviewport', '');
  }

  public imagesize(left: number, top: number, right: number, bottom: number): number {
    const w = Math.abs(Math.round(right) - Math.round(left)) + 1;
    const h = Math.abs(Math.round(bottom) - Math.round(top)) + 1;
    return w * h + 8;
  }

  public getimage(left: number, top: number, right: number, bottom: number): BGIImageBuffer {
    const l = Math.min(Math.round(left), Math.round(right));
    const r = Math.max(Math.round(left), Math.round(right));
    const t = Math.min(Math.round(top), Math.round(bottom));
    const b = Math.max(Math.round(top), Math.round(bottom));
    const w = r - l + 1;
    const h = b - t + 1;
    const pixels = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        pixels[y * w + x] = this.getpixel(l + x, t + y);
      }
    }
    this.record('getimage', `${l}, ${t}, ${r}, ${b}`);
    return { width: w, height: h, pixels };
  }

  public putimage(left: number, top: number, bitmap: BGIImageBuffer, op: number = BGI_WRITE_MODES.COPY_PUT): void {
    const l = Math.round(left);
    const t = Math.round(top);
    for (let y = 0; y < bitmap.height; y++) {
      for (let x = 0; x < bitmap.width; x++) {
        this.plotVp(l + x, t + y, bitmap.pixels[y * bitmap.width + x], op);
      }
    }
    this.record('putimage', `${l}, ${t}, op=${op}`);
  }

  public getarccoords(): ArcCoords {
    return { ...this.lastArcCoords };
  }

  public setactivepage(page: number): void {
    this.activePage = page % 2 === 0 ? 0 : 1;
    this.record('setactivepage', `${this.activePage}`);
  }

  public setvisualpage(page: number): void {
    this.visualPage = page % 2 === 0 ? 0 : 1;
    this.dirty = true;
    this.notifyRender();
    this.record('setvisualpage', `${this.visualPage}`);
  }

  public getactivepage(): number {
    return this.activePage;
  }

  public getvisualpage(): number {
    return this.visualPage;
  }

  public moverel(dx: number, dy: number): void {
    this.moveto(this.cpX + Math.round(dx), this.cpY + Math.round(dy));
  }

  public linerel(dx: number, dy: number): void {
    this.lineto(this.cpX + Math.round(dx), this.cpY + Math.round(dy));
  }

  public detectgraph(): { gd: number; gm: number } {
    return { gd: 9, gm: BGI_MODES.VGAHI };
  }

  public graphdefaults(): void {
    this.palette = DEFAULT_BGI_PALETTE.map((c) => ({ ...c }));
    this.paletteIndices = Array.from({ length: 16 }, (_, i) => i);
    this.currentColor = BGI_COLORS.WHITE;
    this.bkColor = BGI_COLORS.BLACK;
    this.cpX = 0;
    this.cpY = 0;
    this.viewport = {
      left: 0,
      top: 0,
      right: this.width - 1,
      bottom: this.height - 1,
      clip: true,
    };
    this.lineSettings = {
      linestyle: BGI_LINE_STYLES.SOLID_LINE,
      upattern: 0xffff,
      thickness: BGI_LINE_STYLES.NORM_WIDTH,
    };
    this.fillSettings = {
      pattern: BGI_FILL_PATTERNS.SOLID_FILL,
      color: BGI_COLORS.WHITE,
    };
    this.textSettings = {
      font: BGI_TEXT.DEFAULT_FONT,
      direction: BGI_TEXT.HORIZ_DIR,
      charsize: 1,
      horiz: BGI_TEXT.LEFT_TEXT,
      vert: BGI_TEXT.TOP_TEXT,
    };
    this.writeMode = BGI_WRITE_MODES.COPY_PUT;
    this.dirty = true;
    this.record('graphdefaults', '');
  }

  public getdrivername(): string {
    return 'EGAVGA';
  }

  public getmodename(modeNumber: number): string {
    if (modeNumber === BGI_MODES.VGAMED) return 'VGAMED';
    if (modeNumber === BGI_MODES.SVGA600) return 'SVGA600';
    if (modeNumber === BGI_MODES.SVGA768) return 'SVGA768';
    return 'VGAHI';
  }

  public getmoderange(_graphdriver: number): { lo: number; hi: number } {
    return { lo: 0, hi: 2 };
  }

  public getmaxmode(): number {
    return 2;
  }

  public getaspectratio(): { xasp: number; yasp: number } {
    return { xasp: 10000, yasp: 10000 };
  }

  public setaspectratio(xasp: number, yasp: number): void {
    this.record('setaspectratio', `${Math.round(xasp)}, ${Math.round(yasp)}`);
  }

  public getpalettesize(): number {
    return 16;
  }

  public setallpalette(colors: number[]): void {
    for (let i = 0; i < Math.min(16, colors.length); i++) {
      if (colors[i] >= 0) {
        this.paletteIndices[i] = this.clampColor(colors[i]);
      }
    }
    this.dirty = true;
    this.record('setallpalette', `n=${colors.length}`);
  }

  public textwidth(text: string): number {
    return text.length * 6 * this.textSettings.charsize;
  }

  public textheight(_text: string): number {
    return 8 * this.textSettings.charsize;
  }

  public setusercharsize(multx: number, divx: number, multy: number, divy: number): void {
    const scale = Math.max(1, Math.min(10, Math.round(multy / Math.max(1, divy))));
    this.textSettings.charsize = scale;
    this.record('setusercharsize', `${multx}, ${divx}, ${multy}, ${divy}`);
  }

  public getcolorname(color: number): string {
    const names = [
      'BLACK', 'BLUE', 'GREEN', 'CYAN', 'RED', 'MAGENTA', 'BROWN', 'LIGHTGRAY',
      'DARKGRAY', 'LIGHTBLUE', 'LIGHTGREEN', 'LIGHTCYAN', 'LIGHTRED', 'LIGHTMAGENTA', 'YELLOW', 'WHITE',
    ];
    const c = Math.trunc(color);
    if (c >= RGB_COLOR_TAG) {
      return `#${(c & 0xffffff).toString(16).padStart(6, '0')}`;
    }
    return names[((c % 16) + 16) % 16] ?? 'WHITE';
  }

  // ---- Canvas Blit ----

  public toRGBAArray(): Uint8ClampedArray {
    const src = this.pages[this.visualPage];
    const rgba = new Uint8ClampedArray(this.width * this.height * 4);
    for (let i = 0; i < src.length; i++) {
      const rgb = this.getColorRGB(src[i]);
      const o = i * 4;
      rgba[o] = rgb.r;
      rgba[o + 1] = rgb.g;
      rgba[o + 2] = rgb.b;
      rgba[o + 3] = 255;
    }
    return rgba;
  }

  public renderToCanvas(canvas: HTMLCanvasElement): void {
    if (canvas.width !== this.width || canvas.height !== this.height) {
      canvas.width = this.width;
      canvas.height = this.height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const imgData = ctx.createImageData(this.width, this.height);
    imgData.data.set(this.toRGBAArray());
    ctx.putImageData(imgData, 0, 0);
    this.dirty = false;
  }

  public isDirty(): boolean {
    return this.dirty;
  }
}

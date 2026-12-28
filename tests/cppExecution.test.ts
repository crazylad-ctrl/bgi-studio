import { describe, expect, it } from 'vitest';
import { BGI_COLORS } from '../src/bgi/constants';
import { BGIEngine } from '../src/bgi/engine';
import { runCppProgram } from '../src/cpp/interpreter';
import { EXAMPLE_PROGRAMS } from '../src/data/examples';

describe('C++ Lexer, Parser & Execution Engine', () => {
  it('executes a valid Turbo C++ graphics.h program accurately', async () => {
    const engine = new BGIEngine(640, 480);
    const code = `
      #include <graphics.h>
      #include <stdio.h>
      #include <conio.h>
      int main() {
          int gd = DETECT, gm;
          initgraph(&gd, &gm, "");
          setcolor(RED);
          circle(250, 200, 50);
          setcolor(BLUE);
          rectangle(100, 100, 400, 300);
          printf("Rendered OK: %d\\n", getmaxx());
          getch();
          closegraph();
          return 0;
      }
    `;
    const res = await runCppProgram(code, engine);
    expect(res.success).toBe(true);
    expect(res.exitCode).toBe(0);
    expect(res.stdout).toContain('Rendered OK: 639');
    expect(engine.getVisualPixel(250, 150)).toBe(BGI_COLORS.RED);
    expect(engine.getVisualPixel(100, 100)).toBe(BGI_COLORS.BLUE);
  });

  it('reports syntax errors with line and column diagnostics', async () => {
    const engine = new BGIEngine(640, 480);
    const badCode = `
      int main() {
          int x = 10
          return 0;
      }
    `;
    const res = await runCppProgram(badCode, engine);
    expect(res.success).toBe(false);
    expect(res.diagnostics.length).toBeGreaterThan(0);
    expect(res.diagnostics[0].line).toBeGreaterThanOrEqual(3);
  });

  it('catches drawing before initgraph()', async () => {
    const engine = new BGIEngine(640, 480);
    const code = `
      #include <graphics.h>
      int main() {
          circle(100, 100, 30);
          return 0;
      }
    `;
    const res = await runCppProgram(code, engine);
    expect(res.success).toBe(false);
    expect(res.stderr).toContain('Graphics mode not initialized');
  });

  it('reports unsupported functions cleanly', async () => {
    const engine = new BGIEngine(640, 480);
    const code = `
      #include <graphics.h>
      int main() {
          int gd = DETECT, gm;
          initgraph(&gd, &gm, "");
          unknown_custom_fn(0);
          return 0;
      }
    `;
    const res = await runCppProgram(code, engine);
    expect(res.success).toBe(false);
    expect(res.stderr).toContain("Unsupported or undeclared function 'unknown_custom_fn()'");
  });

  it('protects against infinite loops via step budget', async () => {
    const engine = new BGIEngine(640, 480);
    const code = `
      int main() {
          while (1) {
              int x = 1;
          }
          return 0;
      }
    `;
    const res = await runCppProgram(code, engine, { maxSteps: 5000 });
    expect(res.success).toBe(false);
    expect(res.stderr).toContain('Possible infinite loop');
  });

  it('handles division by zero runtime error', async () => {
    const engine = new BGIEngine(640, 480);
    const code = `
      int main() {
          int a = 10 / 0;
          return a;
      }
    `;
    const res = await runCppProgram(code, engine);
    expect(res.success).toBe(false);
    expect(res.stderr).toContain('Division by zero');
  });

  it('runs every static example program in EXAMPLE_PROGRAMS cleanly', async () => {
    for (const ex of EXAMPLE_PROGRAMS) {
      if (ex.category === 'Animations') continue; // skip real-time delay loops in fast unit suite
      const engine = new BGIEngine(640, 480);
      const res = await runCppProgram(ex.code, engine);
      expect(res.success, `Example "${ex.title}" failed: ${res.stderr}`).toBe(true);
    }
  });

  it('supports sizeof() on arrays and true 24-bit RGB COLOR() for SDL_bgi RLE rendering', async () => {
    const engine = new BGIEngine(640, 480);
    const code = `
      #include <stdio.h>
      #include <graphics.h>
      #ifdef _WIN32
      #include <conio.h>
      #endif
      #define IMG_W 4
      #define IMG_H 2
      #define SCALE 2
      #define NCOLORS 2
      static const unsigned char PALETTE[NCOLORS][3] = {
          {249, 245, 232},
          {240, 86, 46}
      };
      static const unsigned char RLE_DATA[8] = {
          0, 2, 1, 2,
          1, 2, 0, 2
      };
      int main() {
          size_t total = sizeof(RLE_DATA);
          printf("total=%d\\n", total);
          initwindow(IMG_W * SCALE, IMG_H * SCALE);
          sdlbgifast();
          int x = 0, y = 0;
          for (size_t i = 0; i < total; i += 2) {
              int idx = RLE_DATA[i];
              int run = RLE_DATA[i + 1];
              int col = COLOR(PALETTE[idx][0], PALETTE[idx][1], PALETTE[idx][2]);
              setfillstyle(SOLID_FILL, col);
              bar(x * SCALE, y * SCALE, (x + run) * SCALE - 1, (y + 1) * SCALE - 1);
              x += run;
              if (x >= IMG_W) { x = 0; y++; }
          }
          refresh();
          getch();
          closegraph();
          return 0;
      }
    `;
    const res = await runCppProgram(code, engine);
    expect(res.success, res.stderr).toBe(true);
    expect(res.stdout).toContain('total=8');
    const c0 = engine.getColorRGB(engine.getVisualPixel(0, 0));
    expect(c0).toEqual({ r: 249, g: 245, b: 232 });
    const c1 = engine.getColorRGB(engine.getVisualPixel(4, 0));
    expect(c1).toEqual({ r: 240, g: 86, b: 46 });
  });

  it('supports extended standard BGI and SDL_bgi helper functions', async () => {
    const engine = new BGIEngine(640, 480);
    const code = `
      #include <graphics.h>
      #include <stdio.h>
      int main() {
          int gd = 0, gm = 0;
          detectgraph(&gd, &gm);
          initgraph(&gd, &gm, "");
          moveto(10, 10);
          moverel(5, 5);
          linerel(10, 0);
          int tw = textwidth("Hi");
          int th = textheight("Hi");
          int rgb = COLOR(10, 20, 30);
          printf("pos=%d,%d tw=%d th=%d isrgb=%d isbgi=%d drv=%s\\n",
            getx(), gety(), tw, th, IS_RGB_COLOR(rgb), IS_BGI_COLOR(RED), getdrivername());
          printf("max=%dx%d page=%d,%d name=%s\\n",
            getmaxwidth(), getmaxheight(), getactivepage(), getvisualpage(), colorname(RED));
          graphdefaults();
          registerbgidriver(0);
          closegraph();
          return 0;
      }
    `;
    const res = await runCppProgram(code, engine);
    expect(res.success, res.stderr).toBe(true);
    expect(res.stdout).toContain('pos=25,15 tw=12 th=8 isrgb=1 isbgi=1 drv=EGAVGA');
    expect(res.stdout).toContain('max=640x480 page=0,0 name=RED');
  });
});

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
          registerbgidriver(0);
          return 0;
      }
    `;
    const res = await runCppProgram(code, engine);
    expect(res.success).toBe(false);
    expect(res.stderr).toContain("Unsupported or undeclared function 'registerbgidriver()'");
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
});

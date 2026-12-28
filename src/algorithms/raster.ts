import type { AlgorithmTrace, PixelPlot, TraceStep } from './types';

function roundHalf(n: number): number {
  return Math.round(n);
}

// ============================================================================
// 1. DDA Line Drawing
// ============================================================================
export function runDDA(x1: number, y1: number, x2: number, y2: number): AlgorithmTrace {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const stepsCount = Math.max(Math.abs(dx), Math.abs(dy));
  const xInc = stepsCount === 0 ? 0 : dx / stepsCount;
  const yInc = stepsCount === 0 ? 0 : dy / stepsCount;

  const steps: TraceStep[] = [];
  let x = x1;
  let y = y1;

  for (let i = 0; i <= stepsCount; i++) {
    const px = roundHalf(x);
    const py = roundHalf(y);
    steps.push({
      step: i,
      values: {
        x: x.toFixed(2),
        y: y.toFixed(2),
        pixel: `(${px}, ${py})`,
      },
      pixels: [{ x: px, y: py }],
      reason:
        i === 0
          ? `Start at (${x1}, ${y1}). dx=${dx}, dy=${dy}, steps=max(|dx|,|dy|)=${stepsCount}, xInc=${xInc.toFixed(3)}, yInc=${yInc.toFixed(3)}.`
          : `Increment x by ${xInc.toFixed(3)} to ${x.toFixed(2)} and y by ${yInc.toFixed(3)} to ${y.toFixed(2)}; round to pixel (${px}, ${py}).`,
    });
    x += xInc;
    y += yInc;
  }

  const minX = Math.min(x1, x2) - 3;
  const maxX = Math.max(x1, x2) + 3;
  const minY = Math.min(y1, y2) - 3;
  const maxY = Math.max(y1, y2) + 3;

  return {
    algorithmId: 'dda',
    title: 'DDA Line Drawing',
    category: 'Line Drawing',
    columns: [
      { key: 'x', label: 'x (float)' },
      { key: 'y', label: 'y (float)' },
      { key: 'pixel', label: 'Plotted Pixel' },
    ],
    initialSummary: [
      { label: 'dx', value: String(dx) },
      { label: 'dy', value: String(dy) },
      { label: 'steps', value: String(stepsCount) },
      { label: 'xInc', value: xInc.toFixed(3) },
      { label: 'yInc', value: yInc.toFixed(3) },
    ],
    steps,
    gridBounds: { minX, maxX, minY, maxY },
    baseOverlays: [
      {
        kind: 'dashed-line',
        points: [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ],
        color: '#60a5fa',
        label: 'Ideal Line',
      },
    ],
    complexity: {
      time: 'O(max(|dx|, |dy|))',
      space: 'O(1)',
      notes: 'Uses floating-point additions and rounding at every step.',
    },
    explanation:
      'Digital Differential Analyzer (DDA) samples a line at unit intervals along the dominant axis (x when |dx| >= |dy|, otherwise y) and computes the corresponding coordinate along the other axis using the slope increment.',
    mathFoundation:
      'dx = x2 - x1, dy = y2 - y1, steps = max(|dx|, |dy|), x_inc = dx / steps, y_inc = dy / steps. At each iteration k: x_{k+1} = x_k + x_inc, y_{k+1} = y_k + y_inc.',
    pseudocode: `dx = x2 - x1; dy = y2 - y1
steps = max(|dx|, |dy|)
xInc = dx / steps; yInc = dy / steps
x = x1; y = y1
for k = 0 to steps:
    putpixel(round(x), round(y))
    x = x + xInc
    y = y + yInc`,
    cppCode: `#include <graphics.h>
#include <math.h>
#include <conio.h>

void drawDDA(int x1, int y1, int x2, int y2) {
    int dx = x2 - x1, dy = y2 - y1;
    int steps = abs(dx) > abs(dy) ? abs(dx) : abs(dy);
    float xInc = dx / (float)steps;
    float yInc = dy / (float)steps;
    float x = x1, y = y1;
    for (int i = 0; i <= steps; i++) {
        putpixel(round(x), round(y), LIGHTCYAN);
        x += xInc;
        y += yInc;
    }
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    drawDDA(100, 100, 480, 340);
    getch();
    closegraph();
    return 0;
}`,
  };
}

// ============================================================================
// 2. Bresenham Line Drawing (All 8 Octants)
// ============================================================================
export function runBresenhamLine(x1: number, y1: number, x2: number, y2: number): AlgorithmTrace {
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  const sx = x1 < x2 ? 1 : -1;
  const sy = y1 < y2 ? 1 : -1;
  const steep = dy > dx;

  const steps: TraceStep[] = [];
  let x = x1;
  let y = y1;

  if (!steep) {
    let p = 2 * dy - dx;
    const p0 = p;
    for (let i = 0; i <= dx; i++) {
      const prevP = p;
      let reason = '';
      if (i === 0) {
        reason = `Gentle slope (|dy|=${dy} <= |dx|=${dx}). Initial p0 = 2*dy - dx = ${p0}. Plot (${x}, ${y}).`;
      } else {
        reason = `Plotted (${x}, ${y}). Current decision parameter p = ${prevP}.`;
      }

      let nextStepMsg = '';
      if (i < dx) {
        if (prevP < 0) {
          nextStepMsg = ` Since p < 0, keep y unchanged and update p = p + 2*dy = ${prevP + 2 * dy}.`;
        } else {
          nextStepMsg = ` Since p >= 0, step y by ${sy > 0 ? '+1' : '-1'} and update p = p + 2*dy - 2*dx = ${prevP + 2 * dy - 2 * dx}.`;
        }
      }

      steps.push({
        step: i,
        values: { x, y, p: prevP, pixel: `(${x}, ${y})` },
        pixels: [{ x, y }],
        decisionParam: `p = ${prevP}`,
        reason: reason + nextStepMsg,
      });

      if (i < dx) {
        x += sx;
        if (p < 0) {
          p += 2 * dy;
        } else {
          y += sy;
          p += 2 * dy - 2 * dx;
        }
      }
    }
  } else {
    let p = 2 * dx - dy;
    const p0 = p;
    for (let i = 0; i <= dy; i++) {
      const prevP = p;
      let reason =
        i === 0
          ? `Steep slope (|dy|=${dy} > |dx|=${dx}). Swap roles of x and y: initial p0 = 2*dx - dy = ${p0}. Plot (${x}, ${y}).`
          : `Plotted (${x}, ${y}). Current decision parameter p = ${prevP}.`;

      if (i < dy) {
        if (prevP < 0) {
          reason += ` Since p < 0, keep x unchanged and update p = p + 2*dx = ${prevP + 2 * dx}.`;
        } else {
          reason += ` Since p >= 0, step x by ${sx > 0 ? '+1' : '-1'} and update p = p + 2*dx - 2*dy = ${prevP + 2 * dx - 2 * dy}.`;
        }
      }

      steps.push({
        step: i,
        values: { x, y, p: prevP, pixel: `(${x}, ${y})` },
        pixels: [{ x, y }],
        decisionParam: `p = ${prevP}`,
        reason,
      });

      if (i < dy) {
        y += sy;
        if (p < 0) {
          p += 2 * dx;
        } else {
          x += sx;
          p += 2 * dx - 2 * dy;
        }
      }
    }
  }

  return {
    algorithmId: 'bresenham-line',
    title: 'Bresenham Line Drawing',
    category: 'Line Drawing',
    columns: [
      { key: 'x', label: 'x' },
      { key: 'y', label: 'y' },
      { key: 'p', label: 'Decision (p)' },
      { key: 'pixel', label: 'Pixel' },
    ],
    initialSummary: [
      { label: '|dx|', value: String(dx) },
      { label: '|dy|', value: String(dy) },
      { label: 'Dominant Axis', value: steep ? 'Y (steep)' : 'X (gentle)' },
      { label: 'Initial p0', value: String(steep ? 2 * dx - dy : 2 * dy - dx) },
    ],
    steps,
    gridBounds: {
      minX: Math.min(x1, x2) - 3,
      maxX: Math.max(x1, x2) + 3,
      minY: Math.min(y1, y2) - 3,
      maxY: Math.max(y1, y2) + 3,
    },
    baseOverlays: [
      {
        kind: 'dashed-line',
        points: [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ],
        color: '#60a5fa',
        label: 'Ideal Line',
      },
    ],
    complexity: {
      time: 'O(max(|dx|, |dy|))',
      space: 'O(1)',
      notes: 'Pure integer arithmetic (additions and bit shifts only). Handles all 8 octants.',
    },
    explanation:
      'Bresenham line algorithm chooses the closest integer pixel at every step using an integer decision parameter p, eliminating floating-point arithmetic and rounding.',
    mathFoundation:
      'For |m| <= 1: p0 = 2*dy - dx. If p_k < 0: next pixel is (x+sx, y), p_{k+1} = p_k + 2*dy. If p_k >= 0: next pixel is (x+sx, y+sy), p_{k+1} = p_k + 2*dy - 2*dx. For |m| > 1, swap dx and dy.',
    pseudocode: `dx = |x2 - x1|; dy = |y2 - y1|
sx = sign(x2 - x1); sy = sign(y2 - y1)
if dy <= dx:
    p = 2*dy - dx
    repeat dx + 1 times:
        plot(x, y); x += sx
        if p < 0: p += 2*dy
        else: y += sy; p += 2*dy - 2*dx`,
    cppCode: `#include <graphics.h>
#include <stdlib.h>
#include <conio.h>

void bresenhamLine(int x1, int y1, int x2, int y2) {
    int dx = abs(x2 - x1), dy = abs(y2 - y1);
    int sx = (x1 < x2) ? 1 : -1;
    int sy = (y1 < y2) ? 1 : -1;
    int x = x1, y = y1;
    if (dy <= dx) {
        int p = 2 * dy - dx;
        for (int i = 0; i <= dx; i++) {
            putpixel(x, y, YELLOW);
            x += sx;
            if (p < 0) p += 2 * dy;
            else { y += sy; p += 2 * (dy - dx); }
        }
    } else {
        int p = 2 * dx - dy;
        for (int i = 0; i <= dy; i++) {
            putpixel(x, y, YELLOW);
            y += sy;
            if (p < 0) p += 2 * dx;
            else { x += sx; p += 2 * (dx - dy); }
        }
    }
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    bresenhamLine(80, 360, 520, 120);
    getch();
    closegraph();
    return 0;
}`,
  };
}

function circleSymmetryPixels(xc: number, yc: number, x: number, y: number): PixelPlot[] {
  const raw = [
    { x: xc + x, y: yc + y },
    { x: xc - x, y: yc + y },
    { x: xc + x, y: yc - y },
    { x: xc - x, y: yc - y },
    { x: xc + y, y: yc + x },
    { x: xc - y, y: yc + x },
    { x: xc + y, y: yc - x },
    { x: xc - y, y: yc - x },
  ];
  const seen = new Set<string>();
  return raw.filter((p) => {
    const k = `${p.x},${p.y}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ============================================================================
// 3. Midpoint Circle Algorithm
// ============================================================================
export function runMidpointCircle(xc: number, yc: number, r: number): AlgorithmTrace {
  const steps: TraceStep[] = [];
  let x = 0;
  let y = r;
  let p = 1 - r;
  let step = 0;

  while (x <= y) {
    const curP = p;
    const pixels = circleSymmetryPixels(xc, yc, x, y);
    const reason =
      step === 0
        ? `Start at (0, ${r}) with initial decision parameter p0 = 1 - r = ${1 - r}. Plot 8 symmetric points around (${xc}, ${yc}).`
        : curP < 0
          ? `p = ${curP} < 0: midpoint lies inside circle, so keep y=${y} and update p = p + 2x + 1.`
          : `p = ${curP} >= 0: midpoint lies on/outside circle, so decrement y to ${y - 1} and update p = p + 2(x - y) + 1.`;

    steps.push({
      step,
      values: {
        x,
        y,
        p: curP,
        pixel: `(${xc + x}, ${yc + y}) + 7 sym`,
      },
      pixels,
      decisionParam: `p = ${curP}`,
      reason,
    });

    x++;
    if (p < 0) {
      p = p + 2 * x + 1;
    } else {
      y--;
      p = p + 2 * (x - y) + 1;
    }
    step++;
  }

  return {
    algorithmId: 'midpoint-circle',
    title: 'Midpoint Circle Algorithm',
    category: 'Circle Drawing',
    columns: [
      { key: 'x', label: 'x' },
      { key: 'y', label: 'y' },
      { key: 'p', label: 'p_k' },
      { key: 'pixel', label: 'Octant 1 + Symmetry' },
    ],
    initialSummary: [
      { label: 'Center', value: `(${xc}, ${yc})` },
      { label: 'Radius r', value: String(r) },
      { label: 'Initial p0', value: String(1 - r) },
      { label: 'Symmetry', value: '8-way' },
    ],
    steps,
    gridBounds: { minX: xc - r - 3, maxX: xc + r + 3, minY: yc - r - 3, maxY: yc + r + 3 },
    complexity: {
      time: 'O(r)',
      space: 'O(1)',
      notes: 'Computes only 1/8th of the circle (x from 0 to r/sqrt(2)) using integer arithmetic.',
    },
    explanation:
      'Evaluates the circle function f(x, y) = x^2 + y^2 - r^2 at the midpoint (x_k + 1, y_k - 1/2) between the two candidate pixels E and SE, then mirrors each point across all 8 octants.',
    mathFoundation:
      'p0 = 1 - r (integer form of 5/4 - r). If p_k < 0: choose (x+1, y) and p_{k+1} = p_k + 2x_{k+1} + 1. If p_k >= 0: choose (x+1, y-1) and p_{k+1} = p_k + 2x_{k+1} - 2y_{k+1} + 1.',
    pseudocode: `x = 0; y = r; p = 1 - r
while x <= y:
    plot8Symmetry(xc, yc, x, y)
    x = x + 1
    if p < 0:
        p = p + 2*x + 1
    else:
        y = y - 1
        p = p + 2*(x - y) + 1`,
    cppCode: `#include <graphics.h>
#include <conio.h>

void plot8(int xc, int yc, int x, int y) {
    putpixel(xc+x, yc+y, LIGHTGREEN); putpixel(xc-x, yc+y, LIGHTGREEN);
    putpixel(xc+x, yc-y, LIGHTGREEN); putpixel(xc-x, yc-y, LIGHTGREEN);
    putpixel(xc+y, yc+x, LIGHTGREEN); putpixel(xc-y, yc+x, LIGHTGREEN);
    putpixel(xc+y, yc-x, LIGHTGREEN); putpixel(xc-y, yc-x, LIGHTGREEN);
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int xc = 320, yc = 240, r = 120;
    int x = 0, y = r, p = 1 - r;
    while (x <= y) {
        plot8(xc, yc, x, y);
        x++;
        if (p < 0) p += 2 * x + 1;
        else { y--; p += 2 * (x - y) + 1; }
    }
    getch();
    closegraph();
    return 0;
}`,
  };
}

// ============================================================================
// 4. Bresenham Circle Algorithm
// ============================================================================
export function runBresenhamCircle(xc: number, yc: number, r: number): AlgorithmTrace {
  const steps: TraceStep[] = [];
  let x = 0;
  let y = r;
  let d = 3 - 2 * r;
  let step = 0;

  while (x <= y) {
    const curD = d;
    steps.push({
      step,
      values: { x, y, d: curD, pixel: `(${xc + x}, ${yc + y})` },
      pixels: circleSymmetryPixels(xc, yc, x, y),
      decisionParam: `d = ${curD}`,
      reason:
        curD < 0
          ? `d = ${curD} < 0: choose east pixel (x+1, y); update d = d + 4x + 6 = ${curD + 4 * x + 6}.`
          : `d = ${curD} >= 0: choose southeast pixel (x+1, y-1); update d = d + 4(x - y) + 10 = ${curD + 4 * (x - y) + 10}.`,
    });
    if (d < 0) {
      d = d + 4 * x + 6;
    } else {
      d = d + 4 * (x - y) + 10;
      y--;
    }
    x++;
    step++;
  }

  return {
    algorithmId: 'bresenham-circle',
    title: 'Bresenham Circle Algorithm',
    category: 'Circle Drawing',
    columns: [
      { key: 'x', label: 'x' },
      { key: 'y', label: 'y' },
      { key: 'd', label: 'd_k' },
      { key: 'pixel', label: 'Octant 1 Pixel' },
    ],
    initialSummary: [
      { label: 'Center', value: `(${xc}, ${yc})` },
      { label: 'Radius r', value: String(r) },
      { label: 'Initial d0', value: String(3 - 2 * r) },
    ],
    steps,
    gridBounds: { minX: xc - r - 3, maxX: xc + r + 3, minY: yc - r - 3, maxY: yc + r + 3 },
    complexity: { time: 'O(r)', space: 'O(1)', notes: 'Avoids all floating point and square roots.' },
    explanation: 'Compares squared radial errors of candidate pixels (x+1, y) and (x+1, y-1) using integer parameter d = 3 - 2r.',
    mathFoundation: 'd0 = 3 - 2r. If d < 0: d = d + 4x + 6; else d = d + 4(x - y) + 10 and y = y - 1.',
    pseudocode: `x = 0; y = r; d = 3 - 2*r
while x <= y:
    plot8Symmetry(xc, yc, x, y)
    if d < 0: d = d + 4*x + 6
    else: d = d + 4*(x - y) + 10; y = y - 1
    x = x + 1`,
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int xc = 320, yc = 240, r = 100, x = 0, y = r, d = 3 - 2 * r;
    while (x <= y) {
        putpixel(xc+x, yc+y, CYAN); putpixel(xc-x, yc+y, CYAN);
        putpixel(xc+x, yc-y, CYAN); putpixel(xc-x, yc-y, CYAN);
        putpixel(xc+y, yc+x, CYAN); putpixel(xc-y, yc+x, CYAN);
        putpixel(xc+y, yc-x, CYAN); putpixel(xc-y, yc-x, CYAN);
        if (d < 0) d += 4 * x + 6;
        else { d += 4 * (x - y) + 10; y--; }
        x++;
    }
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 5. Direct Circle Drawing
// ============================================================================
export function runDirectCircle(xc: number, yc: number, r: number): AlgorithmTrace {
  const steps: TraceStep[] = [];
  const limit = Math.floor(r / Math.SQRT2);
  for (let x = 0; x <= limit; x++) {
    const yFloat = Math.sqrt(Math.max(0, r * r - x * x));
    const y = Math.round(yFloat);
    steps.push({
      step: x,
      values: { x, yFloat: yFloat.toFixed(2), y, pixel: `(${xc + x}, ${yc + y})` },
      pixels: circleSymmetryPixels(xc, yc, x, y),
      reason: `Evaluate y = sqrt(${r}^2 - ${x}^2) = ${yFloat.toFixed(2)}, round to ${y}, plot 8 symmetric points.`,
    });
  }
  return {
    algorithmId: 'direct-circle',
    title: 'Direct Circle Drawing',
    category: 'Circle Drawing',
    columns: [
      { key: 'x', label: 'x' },
      { key: 'yFloat', label: 'sqrt(r^2 - x^2)' },
      { key: 'y', label: 'y (rounded)' },
      { key: 'pixel', label: 'Octant 1' },
    ],
    initialSummary: [
      { label: 'Center', value: `(${xc}, ${yc})` },
      { label: 'Radius r', value: String(r) },
      { label: 'Range', value: `x in [0, ${limit}]` },
    ],
    steps,
    gridBounds: { minX: xc - r - 3, maxX: xc + r + 3, minY: yc - r - 3, maxY: yc + r + 3 },
    complexity: { time: 'O(r)', space: 'O(1)', notes: 'Expensive due to square root at every iteration.' },
    explanation: 'Directly computes y = sqrt(r^2 - x^2) for x from 0 to r/sqrt(2) and reflects across 8 octants.',
    mathFoundation: 'x^2 + y^2 = r^2  =>  y = round(sqrt(r^2 - x^2)).',
    pseudocode: `for x = 0 to floor(r / sqrt(2)):
    y = round(sqrt(r*r - x*x))
    plot8Symmetry(xc, yc, x, y)`,
    cppCode: `#include <graphics.h>
#include <math.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int xc = 320, yc = 240, r = 90;
    for (int x = 0; x <= r / 1.4142; x++) {
        int y = round(sqrt(r * r - x * x));
        putpixel(xc+x, yc+y, WHITE); putpixel(xc-x, yc+y, WHITE);
        putpixel(xc+x, yc-y, WHITE); putpixel(xc-x, yc-y, WHITE);
        putpixel(xc+y, yc+x, WHITE); putpixel(xc-y, yc+x, WHITE);
        putpixel(xc+y, yc-x, WHITE); putpixel(xc-y, yc-x, WHITE);
    }
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 6. Polar Circle Drawing
// ============================================================================
export function runPolarCircle(xc: number, yc: number, r: number): AlgorithmTrace {
  const steps: TraceStep[] = [];
  const dTheta = 1 / Math.max(1, r);
  const maxTheta = Math.PI / 4;
  let step = 0;
  for (let theta = 0; theta <= maxTheta + 1e-6; theta += dTheta) {
    const x = Math.round(r * Math.cos(theta));
    const y = Math.round(r * Math.sin(theta));
    steps.push({
      step,
      values: {
        theta: `${((theta * 180) / Math.PI).toFixed(1)} deg`,
        x,
        y,
        pixel: `(${xc + x}, ${yc + y})`,
      },
      pixels: circleSymmetryPixels(xc, yc, x, y),
      reason: `theta = ${((theta * 180) / Math.PI).toFixed(1)} deg: x = round(r*cos) = ${x}, y = round(r*sin) = ${y}.`,
    });
    step++;
  }
  return {
    algorithmId: 'polar-circle',
    title: 'Polar Circle Drawing',
    category: 'Circle Drawing',
    columns: [
      { key: 'theta', label: 'Angle' },
      { key: 'x', label: 'x' },
      { key: 'y', label: 'y' },
      { key: 'pixel', label: 'Octant 1' },
    ],
    initialSummary: [
      { label: 'Center', value: `(${xc}, ${yc})` },
      { label: 'Radius r', value: String(r) },
      { label: 'Step dTheta', value: `${(dTheta * 180 / Math.PI).toFixed(2)} deg` },
    ],
    steps,
    gridBounds: { minX: xc - r - 3, maxX: xc + r + 3, minY: yc - r - 3, maxY: yc + r + 3 },
    complexity: { time: 'O(r)', space: 'O(1)', notes: 'Uses sin/cos calls; uniform angular spacing.' },
    explanation: 'Parametric polar representation x = r cos(theta), y = r sin(theta) stepping by 1/r radians from 0 to 45 degrees.',
    mathFoundation: 'x = xc + round(r cos(theta)), y = yc + round(r sin(theta)), dTheta = 1/r.',
    pseudocode: `dTheta = 1 / r
for theta = 0 to pi/4 step dTheta:
    x = round(r * cos(theta))
    y = round(r * sin(theta))
    plot8Symmetry(xc, yc, x, y)`,
    cppCode: `#include <graphics.h>
#include <math.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int xc = 320, yc = 240, r = 100;
    for (float th = 0; th <= 0.7854; th += 1.0 / r) {
        int x = round(r * cos(th)), y = round(r * sin(th));
        putpixel(xc+x, yc+y, LIGHTMAGENTA); putpixel(xc-x, yc+y, LIGHTMAGENTA);
        putpixel(xc+x, yc-y, LIGHTMAGENTA); putpixel(xc-x, yc-y, LIGHTMAGENTA);
        putpixel(xc+y, yc+x, LIGHTMAGENTA); putpixel(xc-y, yc+x, LIGHTMAGENTA);
        putpixel(xc+y, yc-x, LIGHTMAGENTA); putpixel(xc-y, yc-x, LIGHTMAGENTA);
    }
    getch(); closegraph(); return 0;
}`,
  };
}

function ellipseSymmetryPixels(xc: number, yc: number, x: number, y: number): PixelPlot[] {
  const raw = [
    { x: xc + x, y: yc + y },
    { x: xc - x, y: yc + y },
    { x: xc + x, y: yc - y },
    { x: xc - x, y: yc - y },
  ];
  const seen = new Set<string>();
  return raw.filter((p) => {
    const k = `${p.x},${p.y}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ============================================================================
// 7. Direct Ellipse Drawing
// ============================================================================
export function runDirectEllipse(xc: number, yc: number, rx: number, ry: number): AlgorithmTrace {
  const steps: TraceStep[] = [];
  let step = 0;
  for (let x = 0; x <= rx; x++) {
    const yFloat = ry * Math.sqrt(Math.max(0, 1 - (x * x) / (rx * rx)));
    const y = Math.round(yFloat);
    steps.push({
      step: step++,
      values: { x, yFloat: yFloat.toFixed(2), y, pixel: `(${xc + x}, ${yc + y})` },
      pixels: ellipseSymmetryPixels(xc, yc, x, y),
      reason: `y = ${ry}*sqrt(1 - (${x}/${rx})^2) = ${yFloat.toFixed(2)} -> ${y}. Plot 4-way symmetric points.`,
    });
  }
  return {
    algorithmId: 'direct-ellipse',
    title: 'Direct Ellipse Drawing',
    category: 'Ellipse Drawing',
    columns: [
      { key: 'x', label: 'x' },
      { key: 'yFloat', label: 'y (exact)' },
      { key: 'y', label: 'y (rounded)' },
      { key: 'pixel', label: 'Q1 Pixel' },
    ],
    initialSummary: [
      { label: 'Center', value: `(${xc}, ${yc})` },
      { label: 'rx, ry', value: `${rx}, ${ry}` },
    ],
    steps,
    gridBounds: { minX: xc - rx - 3, maxX: xc + rx + 3, minY: yc - ry - 3, maxY: yc + ry + 3 },
    complexity: { time: 'O(rx)', space: 'O(1)', notes: 'Produces gaps where slope becomes steep near x = rx.' },
    explanation: 'Solves the standard ellipse equation directly for y as x goes from 0 to rx.',
    mathFoundation: '(x/rx)^2 + (y/ry)^2 = 1  =>  y = ry * sqrt(1 - x^2 / rx^2).',
    pseudocode: `for x = 0 to rx:
    y = round(ry * sqrt(1 - (x*x)/(rx*rx)))
    plot4Symmetry(xc, yc, x, y)`,
    cppCode: `#include <graphics.h>
#include <math.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int xc = 320, yc = 240, rx = 140, ry = 80;
    for (int x = 0; x <= rx; x++) {
        int y = round(ry * sqrt(1.0 - (x*x) / (float)(rx*rx)));
        putpixel(xc+x, yc+y, WHITE); putpixel(xc-x, yc+y, WHITE);
        putpixel(xc+x, yc-y, WHITE); putpixel(xc-x, yc-y, WHITE);
    }
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 8. Midpoint Ellipse Algorithm (Region 1 & Region 2)
// ============================================================================
export function runMidpointEllipse(xc: number, yc: number, rx: number, ry: number): AlgorithmTrace {
  const steps: TraceStep[] = [];
  const rx2 = rx * rx;
  const ry2 = ry * ry;
  const twoRx2 = 2 * rx2;
  const twoRy2 = 2 * ry2;

  let x = 0;
  let y = ry;
  let dx = 2 * ry2 * x;
  let dy = 2 * rx2 * y;

  // Region 1
  const p1Init = Math.round(ry2 - rx2 * ry + 0.25 * rx2);
  let p1 = p1Init;
  let step = 0;

  while (dx < dy) {
    const curP = p1;
    steps.push({
      step: step++,
      values: {
        region: 'R1',
        x,
        y,
        p: curP.toFixed(1),
        dx,
        dy,
        pixel: `(${xc + x}, ${yc + y})`,
      },
      pixels: ellipseSymmetryPixels(xc, yc, x, y),
      decisionParam: `p1 = ${curP.toFixed(1)} (dx=${dx} < dy=${dy})`,
      reason:
        curP < 0
          ? `Region 1 (|slope| < 1): p1 = ${curP.toFixed(1)} < 0, midpoint is inside ellipse -> step E to (${x + 1}, ${y}), p1 += dx + ry^2.`
          : `Region 1 (|slope| < 1): p1 = ${curP.toFixed(1)} >= 0, midpoint is outside -> step SE to (${x + 1}, ${y - 1}), p1 += dx - dy + ry^2.`,
    });

    x++;
    dx += twoRy2;
    if (p1 < 0) {
      p1 += dx + ry2;
    } else {
      y--;
      dy -= twoRx2;
      p1 += dx - dy + ry2;
    }
  }

  // Region 2
  const p2Init = ry2 * (x + 0.5) * (x + 0.5) + rx2 * (y - 1) * (y - 1) - rx2 * ry2;
  let p2 = p2Init;
  let firstR2 = true;

  while (y >= 0) {
    const curP = p2;
    steps.push({
      step: step++,
      values: {
        region: 'R2',
        x,
        y,
        p: curP.toFixed(1),
        dx,
        dy,
        pixel: `(${xc + x}, ${yc + y})`,
      },
      pixels: ellipseSymmetryPixels(xc, yc, x, y),
      decisionParam: `p2 = ${curP.toFixed(1)} (dx=${dx} >= dy=${dy})`,
      reason: firstR2
        ? `Transition to Region 2 (dx=${dx} >= dy=${dy}, slope <= -1). Initial p2_0 = ${p2Init.toFixed(1)}.`
        : curP > 0
          ? `Region 2 (|slope| >= 1): p2 = ${curP.toFixed(1)} > 0, midpoint outside -> step S to (${x}, ${y - 1}), p2 += rx^2 - dy.`
          : `Region 2 (|slope| >= 1): p2 = ${curP.toFixed(1)} <= 0, midpoint inside -> step SE to (${x + 1}, ${y - 1}), p2 += dx - dy + rx^2.`,
    });
    firstR2 = false;

    y--;
    dy -= twoRx2;
    if (p2 > 0) {
      p2 += rx2 - dy;
    } else {
      x++;
      dx += twoRy2;
      p2 += dx - dy + rx2;
    }
  }

  return {
    algorithmId: 'midpoint-ellipse',
    title: 'Midpoint Ellipse Algorithm',
    category: 'Ellipse Drawing',
    columns: [
      { key: 'region', label: 'Region' },
      { key: 'x', label: 'x' },
      { key: 'y', label: 'y' },
      { key: 'p', label: 'p_k' },
      { key: 'dx', label: '2*ry^2*x' },
      { key: 'dy', label: '2*rx^2*y' },
    ],
    initialSummary: [
      { label: 'Center', value: `(${xc}, ${yc})` },
      { label: 'rx, ry', value: `${rx}, ${ry}` },
      { label: 'p1_0 (R1)', value: String(p1Init) },
      { label: 'p2_0 (R2)', value: p2Init.toFixed(1) },
    ],
    steps,
    gridBounds: { minX: xc - rx - 3, maxX: xc + rx + 3, minY: yc - ry - 3, maxY: yc + ry + 3 },
    complexity: {
      time: 'O(rx + ry)',
      space: 'O(1)',
      notes: 'Splits Quadrant 1 at slope = -1 (2*ry^2*x == 2*rx^2*y) and uses 4-way symmetry.',
    },
    explanation:
      'Divides the first quadrant into Region 1 (where |dy/dx| < 1, stepping in x) and Region 2 (where |dy/dx| >= 1, stepping in y), mirroring every computed point across all 4 quadrants.',
    mathFoundation:
      'f(x,y) = ry^2*x^2 + rx^2*y^2 - rx^2*ry^2. R1 starts at (0, ry) with p1_0 = ry^2 - rx^2*ry + 0.25*rx^2 while 2*ry^2*x < 2*rx^2*y. R2 starts at the transition point with p2_0 = ry^2(x+0.5)^2 + rx^2(y-1)^2 - rx^2*ry^2.',
    pseudocode: `x = 0; y = ry
dx = 2*ry^2*x; dy = 2*rx^2*y
p1 = ry^2 - rx^2*ry + 0.25*rx^2
while dx < dy:
    plot4Symmetry(xc, yc, x, y)
    x++; dx += 2*ry^2
    if p1 < 0: p1 += dx + ry^2
    else: y--; dy -= 2*rx^2; p1 += dx - dy + ry^2
p2 = ry^2*(x+0.5)^2 + rx^2*(y-1)^2 - rx^2*ry^2
while y >= 0:
    plot4Symmetry(xc, yc, x, y)
    y--; dy -= 2*rx^2
    if p2 > 0: p2 += rx^2 - dy
    else: x++; dx += 2*ry^2; p2 += dx - dy + rx^2`,
    cppCode: `#include <graphics.h>
#include <conio.h>

void plot4(int xc, int yc, int x, int y) {
    putpixel(xc+x, yc+y, LIGHTCYAN); putpixel(xc-x, yc+y, LIGHTCYAN);
    putpixel(xc+x, yc-y, LIGHTCYAN); putpixel(xc-x, yc-y, LIGHTCYAN);
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int xc = 320, yc = 240, rx = 150, ry = 90;
    long rx2 = (long)rx * rx, ry2 = (long)ry * ry;
    long x = 0, y = ry, dx = 0, dy = 2 * rx2 * y;
    float p1 = ry2 - rx2 * ry + 0.25f * rx2;
    while (dx < dy) {
        plot4(xc, yc, x, y);
        x++; dx += 2 * ry2;
        if (p1 < 0) p1 += dx + ry2;
        else { y--; dy -= 2 * rx2; p1 += dx - dy + ry2; }
    }
    float p2 = ry2 * (x + 0.5f) * (x + 0.5f) + rx2 * (y - 1) * (y - 1) - rx2 * ry2;
    while (y >= 0) {
        plot4(xc, yc, x, y);
        y--; dy -= 2 * rx2;
        if (p2 > 0) p2 += rx2 - dy;
        else { x++; dx += 2 * ry2; p2 += dx - dy + rx2; }
    }
    getch(); closegraph(); return 0;
}`,
  };
}

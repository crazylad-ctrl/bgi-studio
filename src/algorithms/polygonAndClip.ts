import type { AlgorithmTrace, PixelPlot, TraceStep, VectorOverlay } from './types';

function rasterizeBorder(verts: { x: number; y: number }[]): Set<string> {
  const border = new Set<string>();
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    let x = a.x;
    let y = a.y;
    const dx = Math.abs(b.x - a.x);
    const dy = Math.abs(b.y - a.y);
    const sx = a.x < b.x ? 1 : -1;
    const sy = a.y < b.y ? 1 : -1;
    let err = dx - dy;
    while (true) {
      border.add(`${x},${y}`);
      if (x === b.x && y === b.y) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
  }
  return border;
}

// ============================================================================
// 9. Boundary Fill (4-Connected)
// ============================================================================
export function runBoundaryFill(seedX: number, seedY: number): AlgorithmTrace {
  const poly = [
    { x: 2, y: 2 },
    { x: 12, y: 2 },
    { x: 14, y: 8 },
    { x: 7, y: 12 },
    { x: 1, y: 8 },
  ];
  const borderSet = rasterizeBorder(poly);
  const visited = new Set<string>();
  const queue: { x: number; y: number; depth: number }[] = [{ x: seedX, y: seedY, depth: 0 }];
  const steps: TraceStep[] = [];
  let stepIdx = 0;

  while (queue.length > 0 && stepIdx < 200) {
    const cur = queue.shift()!;
    const key = `${cur.x},${cur.y}`;
    if (cur.x < 0 || cur.x > 16 || cur.y < 0 || cur.y > 14) continue;
    if (borderSet.has(key) || visited.has(key)) continue;
    visited.add(key);

    steps.push({
      step: stepIdx++,
      values: { x: cur.x, y: cur.y, depth: cur.depth, queueSize: queue.length },
      pixels: [{ x: cur.x, y: cur.y, color: '#38bdf8' }],
      reason: `Pixel (${cur.x}, ${cur.y}) is neither boundary nor filled. Fill it and enqueue 4-connected neighbors (E, W, N, S).`,
    });

    queue.push(
      { x: cur.x + 1, y: cur.y, depth: cur.depth + 1 },
      { x: cur.x - 1, y: cur.y, depth: cur.depth + 1 },
      { x: cur.x, y: cur.y + 1, depth: cur.depth + 1 },
      { x: cur.x, y: cur.y - 1, depth: cur.depth + 1 },
    );
  }

  return {
    algorithmId: 'boundary-fill',
    title: 'Boundary Fill (4-Connected)',
    category: 'Polygon Algorithms',
    columns: [
      { key: 'x', label: 'x' },
      { key: 'y', label: 'y' },
      { key: 'depth', label: 'Wave Depth' },
      { key: 'queueSize', label: 'Frontier' },
    ],
    initialSummary: [
      { label: 'Seed Point', value: `(${seedX}, ${seedY})` },
      { label: 'Connectivity', value: '4-connected' },
      { label: 'Filled Pixels', value: String(steps.length) },
    ],
    steps,
    gridBounds: { minX: 0, maxX: 16, minY: 0, maxY: 14 },
    baseOverlays: [{ kind: 'polygon', points: poly, color: '#f59e0b', label: 'Boundary' }],
    complexity: { time: 'O(N)', space: 'O(N)', notes: 'N = interior pixels. Requires a closed uniform-color boundary.' },
    explanation:
      'Starts from an interior seed pixel and expands to 4-connected neighbors until every branch hits the specified boundary color.',
    mathFoundation: 'Fill(x, y): if color(x, y) != boundaryColor and color(x, y) != fillColor, paint (x, y) and visit (x+-1, y), (x, y+-1).',
    pseudocode: `boundaryFill4(x, y, fill, boundary):
    c = getpixel(x, y)
    if c != boundary and c != fill:
        putpixel(x, y, fill)
        boundaryFill4(x+1, y, fill, boundary)
        boundaryFill4(x-1, y, fill, boundary)
        boundaryFill4(x, y+1, fill, boundary)
        boundaryFill4(x, y-1, fill, boundary)`,
    cppCode: `#include <graphics.h>
#include <conio.h>

void boundaryFill4(int x, int y, int fill, int border) {
    int c = getpixel(x, y);
    if (c != border && c != fill) {
        putpixel(x, y, fill);
        boundaryFill4(x + 1, y, fill, border);
        boundaryFill4(x - 1, y, fill, border);
        boundaryFill4(x, y + 1, fill, border);
        boundaryFill4(x, y - 1, fill, border);
    }
}

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(YELLOW);
    rectangle(200, 150, 260, 210);
    boundaryFill4(230, 180, LIGHTBLUE, YELLOW);
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 10. Flood Fill
// ============================================================================
export function runFloodFill(seedX: number, seedY: number): AlgorithmTrace {
  const poly = [
    { x: 2, y: 2 },
    { x: 13, y: 2 },
    { x: 13, y: 11 },
    { x: 2, y: 11 },
  ];
  const borderSet = rasterizeBorder(poly);
  const visited = new Set<string>();
  const stack: { x: number; y: number }[] = [{ x: seedX, y: seedY }];
  const steps: TraceStep[] = [];
  let stepIdx = 0;

  while (stack.length > 0 && stepIdx < 200) {
    const cur = stack.pop()!;
    const key = `${cur.x},${cur.y}`;
    if (cur.x < 0 || cur.x > 16 || cur.y < 0 || cur.y > 14) continue;
    if (borderSet.has(key) || visited.has(key)) continue;
    visited.add(key);

    steps.push({
      step: stepIdx++,
      values: { x: cur.x, y: cur.y, oldColor: 'BLACK', newColor: 'GREEN' },
      pixels: [{ x: cur.x, y: cur.y, color: '#22c55e' }],
      reason: `Color at (${cur.x}, ${cur.y}) matches target interior color (BLACK). Replace with GREEN and push neighbors.`,
    });

    stack.push(
      { x: cur.x + 1, y: cur.y },
      { x: cur.x - 1, y: cur.y },
      { x: cur.x, y: cur.y + 1 },
      { x: cur.x, y: cur.y - 1 },
    );
  }

  return {
    algorithmId: 'flood-fill',
    title: 'Flood Fill Algorithm',
    category: 'Polygon Algorithms',
    columns: [
      { key: 'x', label: 'x' },
      { key: 'y', label: 'y' },
      { key: 'oldColor', label: 'Matched' },
      { key: 'newColor', label: 'Painted' },
    ],
    initialSummary: [
      { label: 'Seed Point', value: `(${seedX}, ${seedY})` },
      { label: 'Target Color', value: 'BLACK (0)' },
      { label: 'Filled Pixels', value: String(steps.length) },
    ],
    steps,
    gridBounds: { minX: 0, maxX: 16, minY: 0, maxY: 14 },
    baseOverlays: [{ kind: 'polygon', points: poly, color: '#e11d48', label: 'Multi-color Boundary' }],
    complexity: { time: 'O(N)', space: 'O(N)', notes: 'Works even when the surrounding boundary has multiple different colors.' },
    explanation:
      'Flood fill replaces all connected pixels matching the original interior color at the seed point, rather than stopping at a single border color.',
    mathFoundation: 'FloodFill(x, y, oldColor, newColor): if color(x, y) == oldColor, paint newColor and recurse on neighbors.',
    pseudocode: `floodFill(x, y, oldCol, newCol):
    if getpixel(x, y) == oldCol:
        putpixel(x, y, newCol)
        floodFill(x+1, y, oldCol, newCol)
        floodFill(x-1, y, oldCol, newCol)
        floodFill(x, y+1, oldCol, newCol)
        floodFill(x, y-1, oldCol, newCol)`,
    cppCode: `#include <graphics.h>
#include <conio.h>

int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(WHITE);
    circle(320, 240, 100);
    setfillstyle(SOLID_FILL, LIGHTGREEN);
    floodfill(320, 240, WHITE);
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 11. Scanline Polygon Fill
// ============================================================================
export function runScanlineFill(): AlgorithmTrace {
  const poly = [
    { x: 2, y: 2 },
    { x: 14, y: 4 },
    { x: 11, y: 12 },
    { x: 7, y: 8 },
    { x: 3, y: 12 },
  ];

  const minY = Math.min(...poly.map((p) => p.y));
  const maxY = Math.max(...poly.map((p) => p.y));
  const steps: TraceStep[] = [];
  let step = 0;

  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if (a.y === b.y) continue;
      const yLo = Math.min(a.y, b.y);
      const yHi = Math.max(a.y, b.y);
      if (y >= yLo && y < yHi) {
        xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
      }
    }
    xs.sort((a, b) => a - b);

    const pixels: PixelPlot[] = [];
    const spans: string[] = [];
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x1 = Math.ceil(xs[i]);
      const x2 = Math.floor(xs[i + 1]);
      spans.push(`[${x1}..${x2}]`);
      for (let x = x1; x <= x2; x++) {
        pixels.push({ x, y, color: '#a78bfa' });
      }
    }

    steps.push({
      step: step++,
      values: {
        y,
        intersections: xs.map((v) => v.toFixed(1)).join(', ') || 'none',
        spans: spans.join(', ') || 'none',
        count: pixels.length,
      },
      pixels,
      overlays: [{ kind: 'dashed-line', points: [{ x: 0, y }, { x: 16, y }], color: '#f43f5e' }],
      reason:
        xs.length > 0
          ? `Scanline y=${y} intersects active edges at x = [${xs.map((v) => v.toFixed(2)).join(', ')}]. Fill odd-even span(s) ${spans.join(', ')}.`
          : `Scanline y=${y} has no active edge crossings (upper-vertex rule excludes top endpoints).`,
    });
  }

  return {
    algorithmId: 'scanline-fill',
    title: 'Scanline Polygon Fill',
    category: 'Polygon Algorithms',
    columns: [
      { key: 'y', label: 'Scanline y' },
      { key: 'intersections', label: 'Edge Crossings (x)' },
      { key: 'spans', label: 'Filled Spans' },
      { key: 'count', label: 'Pixels' },
    ],
    initialSummary: [
      { label: 'Vertices', value: String(poly.length) },
      { label: 'Y Range', value: `${minY} to ${maxY}` },
      { label: 'Shape', value: 'Concave Polygon' },
    ],
    steps,
    gridBounds: { minX: 0, maxX: 16, minY: 0, maxY: 14 },
    baseOverlays: [{ kind: 'polygon', points: poly, color: '#f59e0b', label: 'Polygon' }],
    complexity: { time: 'O(Y * E log E)', space: 'O(E)', notes: 'Fills concave and self-intersecting polygons row-by-row without recursion.' },
    explanation:
      'Sweeps horizontal scanlines from y_min to y_max, computes edge intersections, sorts them by x, and fills pixels between alternating pairs (parity rule).',
    mathFoundation: 'For edge (x1,y1)-(x2,y2) crossing scanline y: x = x1 + (y - y1) * (x2 - x1) / (y2 - y1). Sort x values and fill pairs [x_0, x_1], [x_2, x_3], ...',
    pseudocode: `for y = yMin to yMax:
    intersections = []
    for each non-horizontal edge (a, b):
        if y >= min(a.y, b.y) and y < max(a.y, b.y):
            intersections.push(a.x + (y - a.y)*(b.x - a.x)/(b.y - a.y))
    sort(intersections)
    for i = 0 to len-1 step 2:
        fillSpan(ceil(intersections[i]), floor(intersections[i+1]), y)`,
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int poly[] = {160, 120, 460, 160, 400, 380, 300, 260, 200, 380};
    setcolor(YELLOW);
    setfillstyle(SOLID_FILL, LIGHTBLUE);
    fillpoly(5, poly);
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 12. Inside-Outside Test (Even-Odd & Winding Number)
// ============================================================================
export function runInsideOutside(testX: number, testY: number): AlgorithmTrace {
  const poly = [
    { x: 2, y: 2 },
    { x: 14, y: 3 },
    { x: 12, y: 12 },
    { x: 8, y: 7 },
    { x: 3, y: 11 },
  ];
  const steps: TraceStep[] = [];
  let crossings = 0;
  let winding = 0;

  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    let hit = false;
    let xIntStr = 'none';

    const yLo = Math.min(a.y, b.y);
    const yHi = Math.max(a.y, b.y);
    if (a.y !== b.y && testY >= yLo && testY < yHi) {
      const xInt = a.x + ((testY - a.y) * (b.x - a.x)) / (b.y - a.y);
      xIntStr = xInt.toFixed(2);
      if (xInt > testX) {
        hit = true;
        crossings++;
        winding += b.y > a.y ? 1 : -1;
      }
    }

    steps.push({
      step: i,
      values: {
        edge: `E${i + 1} (${a.x},${a.y})->(${b.x},${b.y})`,
        xInt: xIntStr,
        hit: hit ? 'YES' : 'NO',
        crossings,
        winding,
      },
      pixels: [{ x: testX, y: testY, color: crossings % 2 === 1 ? '#22c55e' : '#ef4444' }],
      overlays: [
        { kind: 'line', points: [a, b], color: hit ? '#22c55e' : '#94a3b8' },
        { kind: 'dashed-line', points: [{ x: testX, y: testY }, { x: 16, y: testY }], color: '#38bdf8' },
      ],
      reason: hit
        ? `Ray from (${testX},${testY}) to +X crosses edge E${i + 1} at x=${xIntStr}. Crossings=${crossings}, Winding=${winding}.`
        : `Edge E${i + 1} does not cross the +X ray from (${testX},${testY}).`,
    });
  }

  const inside = crossings % 2 === 1;
  steps.push({
    step: poly.length,
    values: {
      edge: 'RESULT',
      xInt: inside ? 'INSIDE' : 'OUTSIDE',
      hit: `Parity=${crossings % 2}`,
      crossings,
      winding,
    },
    pixels: [{ x: testX, y: testY, color: inside ? '#22c55e' : '#ef4444' }],
    reason: `Total crossings = ${crossings} (${inside ? 'ODD -> INSIDE' : 'EVEN -> OUTSIDE'}); Winding number = ${winding} (${winding !== 0 ? 'NON-ZERO -> INSIDE' : 'ZERO -> OUTSIDE'}).`,
  });

  return {
    algorithmId: 'inside-outside',
    title: 'Inside-Outside Polygon Test',
    category: 'Polygon Algorithms',
    columns: [
      { key: 'edge', label: 'Edge' },
      { key: 'xInt', label: 'Ray x-Hit' },
      { key: 'hit', label: 'Crossed?' },
      { key: 'crossings', label: 'Odd-Even' },
      { key: 'winding', label: 'Winding' },
    ],
    initialSummary: [
      { label: 'Test Point', value: `(${testX}, ${testY})` },
      { label: 'Even-Odd', value: inside ? 'INSIDE' : 'OUTSIDE' },
      { label: 'Winding #', value: String(winding) },
    ],
    steps,
    gridBounds: { minX: 0, maxX: 16, minY: 0, maxY: 14 },
    baseOverlays: [{ kind: 'polygon', points: poly, color: '#f59e0b' }],
    complexity: { time: 'O(V)', space: 'O(1)', notes: 'Tests every polygon edge against a horizontal ray to +infinity.' },
    explanation: 'Determines whether a query point lies inside or outside a polygon using both the Even-Odd ray-casting rule and the Non-Zero Winding Number rule.',
    mathFoundation: 'Cast horizontal ray y = Py for x > Px. Count intersections (odd = inside) and sum edge direction signs (+1 upward, -1 downward).',
    pseudocode: `crossings = 0; winding = 0
for each edge (a, b):
    if Py in [min(a.y, b.y), max(a.y, b.y)):
        xInt = a.x + (Py - a.y)*(b.x - a.x)/(b.y - a.y)
        if xInt > Px:
            crossings++
            winding += (b.y > a.y) ? +1 : -1`,
    cppCode: `#include <graphics.h>
#include <stdio.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int poly[] = {100, 100, 420, 120, 380, 360, 260, 240, 140, 340, 100, 100};
    setcolor(YELLOW);
    drawpoly(6, poly);
    setcolor(LIGHTGREEN);
    circle(240, 180, 5);
    outtextxy(250, 175, "Test Point (INSIDE)");
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 13. Cohen-Sutherland Line Clipping
// ============================================================================
const CS_INSIDE = 0;
const CS_LEFT = 1;
const CS_RIGHT = 2;
const CS_BOTTOM = 4;
const CS_TOP = 8;

function computeOutcode(x: number, y: number, xmin: number, ymin: number, xmax: number, ymax: number): number {
  let code = CS_INSIDE;
  if (x < xmin) code |= CS_LEFT;
  else if (x > xmax) code |= CS_RIGHT;
  if (y < ymin) code |= CS_BOTTOM;
  else if (y > ymax) code |= CS_TOP;
  return code;
}

function fmtCode(code: number): string {
  return code.toString(2).padStart(4, '0');
}

export function runCohenSutherland(x1: number, y1: number, x2: number, y2: number): AlgorithmTrace {
  const xmin = 4;
  const ymin = 4;
  const xmax = 12;
  const ymax = 10;

  let ax = x1;
  let ay = y1;
  let bx = x2;
  let by = y2;
  let c1 = computeOutcode(ax, ay, xmin, ymin, xmax, ymax);
  let c2 = computeOutcode(bx, by, xmin, ymin, xmax, ymax);

  const steps: TraceStep[] = [];
  let step = 0;
  let accepted = false;

  while (step < 10) {
    if ((c1 | c2) === 0) {
      accepted = true;
      steps.push({
        step: step++,
        values: {
          p1: `(${ax.toFixed(1)}, ${ay.toFixed(1)})`,
          c1: fmtCode(c1),
          p2: `(${bx.toFixed(1)}, ${by.toFixed(1)})`,
          c2: fmtCode(c2),
          action: 'TRIVIAL ACCEPT',
        },
        pixels: [
          { x: Math.round(ax), y: Math.round(ay), color: '#22c55e' },
          { x: Math.round(bx), y: Math.round(by), color: '#22c55e' },
        ],
        overlays: [{ kind: 'line', points: [{ x: ax, y: ay }, { x: bx, y: by }], color: '#22c55e' }],
        decisionParam: 'c1 | c2 == 0000',
        reason: `Both endpoints have outcode 0000. Segment (${ax.toFixed(1)}, ${ay.toFixed(1)}) to (${bx.toFixed(1)}, ${by.toFixed(1)}) is accepted.`,
      });
      break;
    } else if ((c1 & c2) !== 0) {
      steps.push({
        step: step++,
        values: {
          p1: `(${ax.toFixed(1)}, ${ay.toFixed(1)})`,
          c1: fmtCode(c1),
          p2: `(${bx.toFixed(1)}, ${by.toFixed(1)})`,
          c2: fmtCode(c2),
          action: 'TRIVIAL REJECT',
        },
        pixels: [],
        decisionParam: `c1 & c2 == ${fmtCode(c1 & c2)} != 0`,
        reason: `Bitwise AND of outcodes is non-zero (${fmtCode(c1 & c2)}). Both points lie outside the same window edge -> reject segment.`,
      });
      break;
    } else {
      const out = c1 !== 0 ? c1 : c2;
      let nx = 0;
      let ny = 0;
      let edgeName = '';
      if (out & CS_TOP) {
        nx = ax + ((bx - ax) * (ymax - ay)) / (by - ay);
        ny = ymax;
        edgeName = 'TOP (y=ymax)';
      } else if (out & CS_BOTTOM) {
        nx = ax + ((bx - ax) * (ymin - ay)) / (by - ay);
        ny = ymin;
        edgeName = 'BOTTOM (y=ymin)';
      } else if (out & CS_RIGHT) {
        ny = ay + ((by - ay) * (xmax - ax)) / (bx - ax);
        nx = xmax;
        edgeName = 'RIGHT (x=xmax)';
      } else if (out & CS_LEFT) {
        ny = ay + ((by - ay) * (xmin - ax)) / (bx - ax);
        nx = xmin;
        edgeName = 'LEFT (x=xmin)';
      }

      steps.push({
        step: step++,
        values: {
          p1: `(${ax.toFixed(1)}, ${ay.toFixed(1)})`,
          c1: fmtCode(c1),
          p2: `(${bx.toFixed(1)}, ${by.toFixed(1)})`,
          c2: fmtCode(c2),
          action: `Clip ${edgeName} -> (${nx.toFixed(1)}, ${ny.toFixed(1)})`,
        },
        pixels: [{ x: Math.round(nx), y: Math.round(ny), color: '#f59e0b' }],
        overlays: [{ kind: 'line', points: [{ x: ax, y: ay }, { x: bx, y: by }], color: '#f59e0b' }],
        decisionParam: `Clip outcode ${fmtCode(out)}`,
        reason: `Neither trivial accept nor reject. Clip outside endpoint against ${edgeName} to get intersection (${nx.toFixed(2)}, ${ny.toFixed(2)}).`,
      });

      if (out === c1) {
        ax = nx;
        ay = ny;
        c1 = computeOutcode(ax, ay, xmin, ymin, xmax, ymax);
      } else {
        bx = nx;
        by = ny;
        c2 = computeOutcode(bx, by, xmin, ymin, xmax, ymax);
      }
    }
  }

  return {
    algorithmId: 'cohen-sutherland',
    title: 'Cohen-Sutherland Line Clipping',
    category: 'Clipping',
    columns: [
      { key: 'p1', label: 'P1' },
      { key: 'c1', label: 'Code 1 (TBRL)' },
      { key: 'p2', label: 'P2' },
      { key: 'c2', label: 'Code 2 (TBRL)' },
      { key: 'action', label: 'Decision' },
    ],
    initialSummary: [
      { label: 'Clip Window', value: `[${xmin},${ymin}] to [${xmax},${ymax}]` },
      { label: 'Input Line', value: `(${x1},${y1}) -> (${x2},${y2})` },
      { label: 'Result', value: accepted ? 'Accepted' : 'Rejected' },
    ],
    steps,
    gridBounds: { minX: 0, maxX: 16, minY: 0, maxY: 14 },
    baseOverlays: [
      {
        kind: 'rect',
        points: [
          { x: xmin, y: ymin },
          { x: xmax, y: ymax },
        ],
        color: '#38bdf8',
        label: 'Clip Window',
      },
      {
        kind: 'dashed-line',
        points: [
          { x: x1, y: y1 },
          { x: x2, y: y2 },
        ],
        color: '#ef4444',
        label: 'Original Line',
      },
    ],
    complexity: { time: 'O(1)', space: 'O(1)', notes: 'At most 4 clipping iterations per line segment.' },
    explanation: 'Assigns a 4-bit region outcode (Top, Bottom, Right, Left) to each endpoint, trivially accepts if (c1|c2)==0, trivially rejects if (c1&c2)!=0, and clips against window edges otherwise.',
    mathFoundation: 'Bitmask TBRL: T=(y>ymax), B=(y<ymin), R=(x>xmax), L=(x<xmin). Intersections use slope m = (y2-y1)/(x2-x1).',
    pseudocode: `while true:
    if (c1 | c2) == 0: accept; break
    if (c1 & c2) != 0: reject; break
    out = c1 != 0 ? c1 : c2
    compute intersection with corresponding window boundary
    replace outside endpoint and recompute outcode`,
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(LIGHTCYAN);
    rectangle(150, 120, 480, 360);
    setcolor(RED);
    line(80, 80, 540, 400);
    setcolor(LIGHTGREEN);
    line(150, 129, 480, 358);
    outtextxy(155, 100, "Cohen-Sutherland Clipped Segment");
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 14. Liang-Barsky Line Clipping
// ============================================================================
export function runLiangBarsky(x1: number, y1: number, x2: number, y2: number): AlgorithmTrace {
  const xmin = 4;
  const ymin = 4;
  const xmax = 12;
  const ymax = 10;
  const dx = x2 - x1;
  const dy = y2 - y1;

  const p = [-dx, dx, -dy, dy];
  const q = [x1 - xmin, xmax - x1, y1 - ymin, ymax - y1];
  const names = ['Left (x>=xmin)', 'Right (x<=xmax)', 'Bottom (y>=ymin)', 'Top (y<=ymax)'];

  let t1 = 0;
  let t2 = 1;
  let rejected = false;
  const steps: TraceStep[] = [];

  for (let i = 0; i < 4; i++) {
    let status = '';
    if (p[i] === 0) {
      if (q[i] < 0) {
        rejected = true;
        status = 'Parallel & Outside -> REJECT';
      } else {
        status = 'Parallel & Inside -> OK';
      }
    } else {
      const r = q[i] / p[i];
      if (p[i] < 0) {
        if (r > t2) {
          rejected = true;
          status = `r=${r.toFixed(2)} > t2 -> REJECT`;
        } else {
          if (r > t1) t1 = r;
          status = `Entry: t1 = max(t1, ${r.toFixed(2)}) = ${t1.toFixed(2)}`;
        }
      } else {
        if (r < t1) {
          rejected = true;
          status = `r=${r.toFixed(2)} < t1 -> REJECT`;
        } else {
          if (r < t2) t2 = r;
          status = `Exit: t2 = min(t2, ${r.toFixed(2)}) = ${t2.toFixed(2)}`;
        }
      }
    }

    steps.push({
      step: i,
      values: {
        edge: names[i],
        p: p[i],
        q: q[i],
        t1: t1.toFixed(3),
        t2: t2.toFixed(3),
      },
      pixels: [],
      decisionParam: status,
      reason: `Boundary ${names[i]}: p=${p[i]}, q=${q[i]}. ${status}.`,
    });
    if (rejected) break;
  }

  if (!rejected && t1 <= t2) {
    const cx1 = x1 + t1 * dx;
    const cy1 = y1 + t1 * dy;
    const cx2 = x1 + t2 * dx;
    const cy2 = y1 + t2 * dy;
    steps.push({
      step: steps.length,
      values: {
        edge: 'CLIPPED',
        p: '-',
        q: '-',
        t1: t1.toFixed(3),
        t2: t2.toFixed(3),
      },
      pixels: [
        { x: Math.round(cx1), y: Math.round(cy1), color: '#22c55e' },
        { x: Math.round(cx2), y: Math.round(cy2), color: '#22c55e' },
      ],
      overlays: [{ kind: 'line', points: [{ x: cx1, y: cy1 }, { x: cx2, y: cy2 }], color: '#22c55e' }],
      reason: `Clipped endpoints: P(t1)=(${cx1.toFixed(2)}, ${cy1.toFixed(2)}) to P(t2)=(${cx2.toFixed(2)}, ${cy2.toFixed(2)}).`,
    });
  }

  return {
    algorithmId: 'liang-barsky',
    title: 'Liang-Barsky Line Clipping',
    category: 'Clipping',
    columns: [
      { key: 'edge', label: 'Boundary' },
      { key: 'p', label: 'p_k' },
      { key: 'q', label: 'q_k' },
      { key: 't1', label: 't1' },
      { key: 't2', label: 't2' },
    ],
    initialSummary: [
      { label: 'dx, dy', value: `${dx}, ${dy}` },
      { label: 'Final [t1, t2]', value: rejected ? 'Rejected' : `[${t1.toFixed(2)}, ${t2.toFixed(2)}]` },
    ],
    steps,
    gridBounds: { minX: 0, maxX: 16, minY: 0, maxY: 14 },
    baseOverlays: [
      { kind: 'rect', points: [{ x: xmin, y: ymin }, { x: xmax, y: ymax }], color: '#38bdf8' },
      { kind: 'dashed-line', points: [{ x: x1, y: y1 }, { x: x2, y: y2 }], color: '#ef4444' },
    ],
    complexity: { time: 'O(1)', space: 'O(1)', notes: 'More efficient than Cohen-Sutherland by using parametric inequalities t in [0, 1].' },
    explanation: 'Represents the line parametrically as x(t) = x1 + t*dx, y(t) = y1 + t*dy and shrinks the valid parameter interval [t1, t2] across all 4 window edges.',
    mathFoundation: 'p_k * t <= q_k for k=1..4. If p_k < 0 update t1 = max(t1, q_k/p_k); if p_k > 0 update t2 = min(t2, q_k/p_k).',
    pseudocode: `t1 = 0; t2 = 1
for k = 1 to 4:
    if p[k] == 0 and q[k] < 0: reject
    r = q[k] / p[k]
    if p[k] < 0: t1 = max(t1, r)
    if p[k] > 0: t2 = min(t2, r)
if t1 <= t2: draw (x1+t1*dx, y1+t1*dy) to (x1+t2*dx, y1+t2*dy)`,
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(CYAN);
    rectangle(160, 120, 480, 360);
    setcolor(LIGHTRED);
    line(60, 300, 560, 100);
    setcolor(LIGHTGREEN);
    line(160, 260, 480, 132);
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 15. Sutherland-Hodgman Polygon Clipping
// ============================================================================
export function runSutherlandHodgman(): AlgorithmTrace {
  const xmin = 4;
  const ymin = 4;
  const xmax = 12;
  const ymax = 10;

  const subject = [
    { x: 2, y: 7 },
    { x: 8, y: 13 },
    { x: 14, y: 7 },
    { x: 8, y: 1 },
  ];

  type EdgeDef = {
    name: string;
    inside: (p: { x: number; y: number }) => boolean;
    intersect: (a: { x: number; y: number }, b: { x: number; y: number }) => { x: number; y: number };
  };

  const clipEdges: EdgeDef[] = [
    {
      name: 'LEFT (x >= 4)',
      inside: (p) => p.x >= xmin,
      intersect: (a, b) => ({ x: xmin, y: a.y + ((b.y - a.y) * (xmin - a.x)) / (b.x - a.x) }),
    },
    {
      name: 'RIGHT (x <= 12)',
      inside: (p) => p.x <= xmax,
      intersect: (a, b) => ({ x: xmax, y: a.y + ((b.y - a.y) * (xmax - a.x)) / (b.x - a.x) }),
    },
    {
      name: 'BOTTOM (y >= 4)',
      inside: (p) => p.y >= ymin,
      intersect: (a, b) => ({ x: a.x + ((b.x - a.x) * (ymin - a.y)) / (b.y - a.y), y: ymin }),
    },
    {
      name: 'TOP (y <= 10)',
      inside: (p) => p.y <= ymax,
      intersect: (a, b) => ({ x: a.x + ((b.x - a.x) * (ymax - a.y)) / (b.y - a.y), y: ymax }),
    },
  ];

  let current = subject;
  const steps: TraceStep[] = [];

  for (let e = 0; e < clipEdges.length; e++) {
    const edge = clipEdges[e];
    const output: { x: number; y: number }[] = [];
    for (let i = 0; i < current.length; i++) {
      const s = current[i];
      const p = current[(i + 1) % current.length];
      const sIn = edge.inside(s);
      const pIn = edge.inside(p);
      if (sIn && pIn) {
        output.push(p);
      } else if (sIn && !pIn) {
        output.push(edge.intersect(s, p));
      } else if (!sIn && pIn) {
        output.push(edge.intersect(s, p), p);
      }
    }
    current = output;
    steps.push({
      step: e,
      values: {
        stage: edge.name,
        vertices: current.length,
        coords: current.map((v) => `(${v.x.toFixed(1)},${v.y.toFixed(1)})`).join(' '),
      },
      pixels: current.map((v) => ({ x: Math.round(v.x), y: Math.round(v.y), color: '#22c55e' })),
      overlays: [{ kind: 'polygon', points: current, color: '#22c55e' }],
      reason: `Clipped polygon against ${edge.name}, producing ${current.length} vertices.`,
    });
  }

  return {
    algorithmId: 'sutherland-hodgman',
    title: 'Sutherland-Hodgman Polygon Clipping',
    category: 'Clipping',
    columns: [
      { key: 'stage', label: 'Clip Stage' },
      { key: 'vertices', label: 'Vertex Count' },
      { key: 'coords', label: 'Output Vertices' },
    ],
    initialSummary: [
      { label: 'Clip Window', value: `[${xmin},${ymin}] to [${xmax},${ymax}]` },
      { label: 'Input Vertices', value: String(subject.length) },
      { label: 'Final Vertices', value: String(current.length) },
    ],
    steps,
    gridBounds: { minX: 0, maxX: 16, minY: 0, maxY: 14 },
    baseOverlays: [
      { kind: 'rect', points: [{ x: xmin, y: ymin }, { x: xmax, y: ymax }], color: '#38bdf8' },
      { kind: 'polygon', points: subject, color: '#ef4444' },
    ],
    complexity: { time: 'O(V * 4)', space: 'O(V)', notes: 'Pipelined vertex clipper against Left, Right, Bottom, and Top boundaries.' },
    explanation: 'Clips a subject polygon sequentially against each of the four infinite clip-window edges using 4 in/out vertex rules.',
    mathFoundation: 'For each directed edge S->P: In->In emits P; In->Out emits I; Out->In emits I, P; Out->Out emits nothing.',
    pseudocode: `for each clipEdge in [LEFT, RIGHT, BOTTOM, TOP]:
    output = []
    for each edge (S, P) of polygon:
        if S inside and P inside: output.push(P)
        else if S inside and P outside: output.push(intersect(S, P))
        else if S outside and P inside: output.push(intersect(S, P), P)
    polygon = output`,
    cppCode: `#include <graphics.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    setcolor(LIGHTCYAN);
    rectangle(160, 120, 480, 360);
    int orig[] = {80, 240, 320, 40, 560, 240, 320, 440, 80, 240};
    setcolor(RED);
    drawpoly(5, orig);
    int clipped[] = {160, 173, 224, 120, 416, 120, 480, 173, 480, 307, 416, 360, 224, 360, 160, 307, 160, 173};
    setcolor(LIGHTGREEN);
    drawpoly(9, clipped);
    getch(); closegraph(); return 0;
}`,
  };
}

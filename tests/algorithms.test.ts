import { describe, expect, it } from 'vitest';
import { traceToCSV } from '../src/algorithms';
import {
  runBoundaryFill,
  runCohenSutherland,
  runFloodFill,
  runInsideOutside,
  runLiangBarsky,
  runScanlineFill,
  runSutherlandHodgman,
} from '../src/algorithms/polygonAndClip';
import {
  runBresenhamLine,
  runDDA,
  runMidpointCircle,
  runMidpointEllipse,
} from '../src/algorithms/raster';
import { runTransform2D, runTransform3D } from '../src/algorithms/transforms';

describe('Computer Graphics Algorithms', () => {
  it('DDA handles positive and negative slopes accurately', () => {
    const pos = runDDA(0, 0, 6, 3);
    expect(pos.steps.length).toBe(7);
    expect(pos.steps[0].pixels[0]).toEqual({ x: 0, y: 0 });
    expect(pos.steps[pos.steps.length - 1].pixels[0]).toEqual({ x: 6, y: 3 });

    const neg = runDDA(6, 3, 0, 0);
    expect(neg.steps[0].pixels[0]).toEqual({ x: 6, y: 3 });
    expect(neg.steps[neg.steps.length - 1].pixels[0]).toEqual({ x: 0, y: 0 });
  });

  it('Bresenham Line works across all 8 octants', () => {
    const octants: [number, number, number, number][] = [
      [0, 0, 10, 4],   // Octant 1
      [0, 0, 4, 10],   // Octant 2
      [0, 0, -4, 10],  // Octant 3
      [0, 0, -10, 4],  // Octant 4
      [0, 0, -10, -4], // Octant 5
      [0, 0, -4, -10], // Octant 6
      [0, 0, 4, -10],  // Octant 7
      [0, 0, 10, -4],  // Octant 8
    ];

    for (const [x1, y1, x2, y2] of octants) {
      const trace = runBresenhamLine(x1, y1, x2, y2);
      expect(trace.steps[0].pixels[0]).toEqual({ x: x1, y: y1 });
      expect(trace.steps[trace.steps.length - 1].pixels[0]).toEqual({ x: x2, y: y2 });
      expect(trace.steps.length).toBe(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) + 1);
    }
  });

  it('Midpoint Circle produces 8-way symmetric pixels', () => {
    const trace = runMidpointCircle(0, 0, 10);
    const allPixels = trace.steps.flatMap((s) => s.pixels);
    const has = (x: number, y: number) => allPixels.some((p) => p.x === x && p.y === y);
    expect(has(0, 10)).toBe(true);
    expect(has(0, -10)).toBe(true);
    expect(has(10, 0)).toBe(true);
    expect(has(-10, 0)).toBe(true);
    // Verify symmetry for every plotted point
    for (const p of allPixels) {
      expect(has(-p.x, p.y)).toBe(true);
      expect(has(p.x, -p.y)).toBe(true);
      expect(has(p.y, p.x)).toBe(true);
    }
  });

  it('Midpoint Ellipse covers both Region 1 and Region 2 with 4-way symmetry', () => {
    const trace = runMidpointEllipse(0, 0, 10, 6);
    const regions = new Set(trace.steps.map((s) => s.values.region));
    expect(regions.has('R1')).toBe(true);
    expect(regions.has('R2')).toBe(true);
    const allPixels = trace.steps.flatMap((s) => s.pixels);
    expect(allPixels.some((p) => p.x === 0 && p.y === 6)).toBe(true);
    expect(allPixels.some((p) => p.x === 10 && p.y === 0)).toBe(true);
    expect(allPixels.some((p) => p.x === -10 && p.y === 0)).toBe(true);
  });

  it('Polygon fill and inside-outside tests produce valid steps', () => {
    expect(runBoundaryFill(7, 6).steps.length).toBeGreaterThan(20);
    expect(runFloodFill(7, 6).steps.length).toBeGreaterThan(20);
    expect(runScanlineFill().steps.length).toBeGreaterThan(5);

    const inside = runInsideOutside(7, 6);
    expect(inside.initialSummary.find((s) => s.label === 'Even-Odd')?.value).toBe('INSIDE');
    const outside = runInsideOutside(1, 1);
    expect(outside.initialSummary.find((s) => s.label === 'Even-Odd')?.value).toBe('OUTSIDE');
  });

  it('Clipping algorithms accept, reject, and compute intersections', () => {
    const csAccept = runCohenSutherland(1, 2, 15, 12);
    expect(csAccept.initialSummary.find((s) => s.label === 'Result')?.value).toBe('Accepted');

    const csReject = runCohenSutherland(0, 0, 2, 2);
    expect(csReject.initialSummary.find((s) => s.label === 'Result')?.value).toBe('Rejected');

    const lb = runLiangBarsky(1, 11, 15, 2);
    expect(lb.steps.some((s) => s.values.edge === 'CLIPPED')).toBe(true);

    const sh = runSutherlandHodgman();
    expect(sh.steps.length).toBe(4);
    expect(Number(sh.steps[3].values.vertices)).toBe(8);
  });

  it('2D and 3D transformation matrices compute exact coordinates and export CSV', () => {
    const rot = runTransform2D('rotation', 0, 0, 90, 1, 1);
    expect(rot.matrixDisplay?.rows[0][0]).toBeCloseTo(0, 4);
    expect(rot.matrixDisplay?.rows[0][1]).toBeCloseTo(-1, 4);
    expect(rot.matrixDisplay?.rows[1][0]).toBeCloseTo(1, 4);

    const persp = runTransform3D('perspective', 25, 35, 1.2, 0);
    expect(persp.steps.length).toBe(8);

    const csv = traceToCSV(rot);
    expect(csv.split('\n').length).toBe(rot.steps.length + 1);
  });
});

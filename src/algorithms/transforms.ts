import type { AlgorithmTrace, TraceStep } from './types';

function mulMat3(a: number[][], b: number[][]): number[][] {
  const out = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r][c] = a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c];
    }
  }
  return out;
}

function applyMat3(m: number[][], p: { x: number; y: number }): { x: number; y: number } {
  return {
    x: m[0][0] * p.x + m[0][1] * p.y + m[0][2],
    y: m[1][0] * p.x + m[1][1] * p.y + m[1][2],
  };
}

// ============================================================================
// 16. 2D Transformations (Homogeneous Coordinates)
// ============================================================================
export function runTransform2D(
  mode: string,
  tx: number,
  ty: number,
  angleDeg: number,
  sx: number,
  sy: number,
): AlgorithmTrace {
  const original = [
    { x: 2, y: 2 },
    { x: 6, y: 2 },
    { x: 4, y: 6 },
  ];

  const rad = (angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);

  let mat: number[][] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  let modeLabel = 'Translation';

  if (mode === 'translation') {
    modeLabel = `Translation (tx=${tx}, ty=${ty})`;
    mat = [
      [1, 0, tx],
      [0, 1, ty],
      [0, 0, 1],
    ];
  } else if (mode === 'rotation') {
    modeLabel = `Rotation (${angleDeg} deg)`;
    mat = [
      [c, -s, 0],
      [s, c, 0],
      [0, 0, 1],
    ];
  } else if (mode === 'scaling') {
    modeLabel = `Scaling (sx=${sx}, sy=${sy})`;
    mat = [
      [sx, 0, 0],
      [0, sy, 0],
      [0, 0, 1],
    ];
  } else if (mode === 'reflection') {
    modeLabel = 'Reflection across X-axis';
    mat = [
      [1, 0, 0],
      [0, -1, 0],
      [0, 0, 1],
    ];
  } else if (mode === 'shearing') {
    modeLabel = `Shearing (shx=${tx * 0.25}, shy=${ty * 0.25})`;
    mat = [
      [1, tx * 0.25, 0],
      [ty * 0.25, 1, 0],
      [0, 0, 1],
    ];
  } else {
    modeLabel = `Composite: T(${tx},${ty}) * R(${angleDeg} deg) * S(${sx},${sy})`;
    const T = [
      [1, 0, tx],
      [0, 1, ty],
      [0, 0, 1],
    ];
    const R = [
      [c, -s, 0],
      [s, c, 0],
      [0, 0, 1],
    ];
    const S = [
      [sx, 0, 0],
      [0, sy, 0],
      [0, 0, 1],
    ];
    mat = mulMat3(T, mulMat3(R, S));
  }

  const transformed = original.map((p) => applyMat3(mat, p));
  const steps: TraceStep[] = original.map((p, idx) => {
    const tp = transformed[idx];
    return {
      step: idx,
      values: {
        vertex: `V${idx + 1}`,
        orig: `(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, 1)`,
        next: `(${tp.x.toFixed(2)}, ${tp.y.toFixed(2)}, 1)`,
      },
      pixels: [{ x: Math.round(tp.x), y: Math.round(tp.y), color: '#22c55e' }],
      overlays: [{ kind: 'polygon', points: transformed.slice(0, idx + 1), color: '#22c55e' }],
      reason: `Multiply 3x3 matrix M by homogeneous vector [${p.x}, ${p.y}, 1]^T to obtain V${idx + 1}' = (${tp.x.toFixed(2)}, ${tp.y.toFixed(2)}).`,
    };
  });

  steps.push({
    step: original.length,
    values: {
      vertex: 'COMPLETE',
      orig: 'Original Triangle',
      next: 'Transformed Triangle',
    },
    pixels: transformed.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), color: '#22c55e' })),
    overlays: [{ kind: 'polygon', points: transformed, color: '#22c55e' }],
    reason: `All vertices transformed via ${modeLabel}.`,
  });

  const allX = [...original.map((p) => p.x), ...transformed.map((p) => p.x), 0];
  const allY = [...original.map((p) => p.y), ...transformed.map((p) => p.y), 0];

  return {
    algorithmId: 'transform-2d',
    title: '2D Homogeneous Transformations',
    category: '2D Transformations',
    columns: [
      { key: 'vertex', label: 'Vertex' },
      { key: 'orig', label: 'Original [x, y, 1]' },
      { key: 'next', label: "Transformed [x', y', 1]" },
    ],
    initialSummary: [
      { label: 'Operation', value: modeLabel },
      { label: 'Vertices', value: String(original.length) },
    ],
    steps,
    gridBounds: {
      minX: Math.floor(Math.min(...allX)) - 3,
      maxX: Math.ceil(Math.max(...allX)) + 3,
      minY: Math.floor(Math.min(...allY)) - 3,
      maxY: Math.ceil(Math.max(...allY)) + 3,
    },
    baseOverlays: [{ kind: 'polygon', points: original, color: '#60a5fa', label: 'Original' }],
    matrixDisplay: { title: '3x3 Homogeneous Matrix M', rows: mat },
    complexity: { time: 'O(V)', space: 'O(1)', notes: 'Composing matrices multiplies 3x3 matrices once, then transforms V vertices.' },
    explanation:
      'Homogeneous coordinates represent 2D points as 3-vectors [x, y, 1]^T so translation, rotation, scaling, reflection, and shearing all unify into 3x3 matrix multiplication.',
    mathFoundation: "P' = M * P. Composite transformations multiply right-to-left: M = T * R * S.",
    pseudocode: `M = buildTransformMatrix(mode, tx, ty, theta, sx, sy)
for each vertex (x, y) in polygon:
    x' = M[0][0]*x + M[0][1]*y + M[0][2]
    y' = M[1][0]*x + M[1][1]*y + M[1][2]`,
    cppCode: `#include <graphics.h>
#include <math.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int ox = 320, oy = 240;
    float x[3] = {40, 140, 90}, y[3] = {20, 20, 110};
    float rad = 45.0 * 3.14159 / 180.0;
    setcolor(LIGHTCYAN);
    line(ox+x[0], oy-y[0], ox+x[1], oy-y[1]);
    line(ox+x[1], oy-y[1], ox+x[2], oy-y[2]);
    line(ox+x[2], oy-y[2], ox+x[0], oy-y[0]);
    float rx[3], ry[3];
    for (int i = 0; i < 3; i++) {
        rx[i] = x[i] * cos(rad) - y[i] * sin(rad);
        ry[i] = x[i] * sin(rad) + y[i] * cos(rad);
    }
    setcolor(LIGHTGREEN);
    line(ox+rx[0], oy-ry[0], ox+rx[1], oy-ry[1]);
    line(ox+rx[1], oy-ry[1], ox+rx[2], oy-ry[2]);
    line(ox+rx[2], oy-ry[2], ox+rx[0], oy-ry[0]);
    getch(); closegraph(); return 0;
}`,
  };
}

// ============================================================================
// 17. 3D Graphics & Projections (Wireframe Cube)
// ============================================================================
export function runTransform3D(
  projection: string,
  rotXDeg: number,
  rotYDeg: number,
  scale: number,
  tz: number,
): AlgorithmTrace {
  const cubeVerts = [
    { x: -2, y: -2, z: -2 },
    { x: 2, y: -2, z: -2 },
    { x: 2, y: 2, z: -2 },
    { x: -2, y: 2, z: -2 },
    { x: -2, y: -2, z: 2 },
    { x: 2, y: -2, z: 2 },
    { x: 2, y: 2, z: 2 },
    { x: -2, y: 2, z: 2 },
  ];
  const edges: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const rx = (rotXDeg * Math.PI) / 180;
  const ry = (rotYDeg * Math.PI) / 180;
  const d = 10; // camera distance for perspective projection

  const projected = cubeVerts.map((v) => {
    // Scale
    const sx = v.x * scale;
    const sy = v.y * scale;
    const sz = v.z * scale;
    // Rotate Y
    const x1 = sx * Math.cos(ry) + sz * Math.sin(ry);
    const z1 = -sx * Math.sin(ry) + sz * Math.cos(ry);
    // Rotate X
    const y2 = sy * Math.cos(rx) - z1 * Math.sin(rx);
    const z2 = sy * Math.sin(rx) + z1 * Math.cos(rx) + tz;

    if (projection === 'perspective') {
      const denom = Math.max(1.5, d - z2);
      const factor = d / denom;
      return { x: x1 * factor, y: y2 * factor, z: z2 };
    }
    // Parallel (Orthographic)
    return { x: x1, y: y2, z: z2 };
  });

  const wireOverlays = edges.map(([a, b]) => ({
    kind: 'line' as const,
    points: [
      { x: projected[a].x, y: projected[a].y },
      { x: projected[b].x, y: projected[b].y },
    ],
    color: a >= 4 && b >= 4 ? '#38bdf8' : '#22c55e',
  }));

  const steps: TraceStep[] = cubeVerts.map((v, idx) => {
    const p = projected[idx];
    return {
      step: idx,
      values: {
        vertex: `V${idx}`,
        world: `(${v.x}, ${v.y}, ${v.z})`,
        proj: `(${p.x.toFixed(2)}, ${p.y.toFixed(2)})`,
        depth: p.z.toFixed(2),
      },
      pixels: [{ x: Math.round(p.x), y: Math.round(p.y), color: '#f59e0b' }],
      overlays: wireOverlays,
      reason:
        projection === 'perspective'
          ? `Transform V${idx} (Rx=${rotXDeg}, Ry=${rotYDeg}, S=${scale}, tz=${tz}) and project with perspective factor d/(d-z) -> (${p.x.toFixed(2)}, ${p.y.toFixed(2)}).`
          : `Transform V${idx} (Rx=${rotXDeg}, Ry=${rotYDeg}, S=${scale}) and drop z for orthographic parallel projection -> (${p.x.toFixed(2)}, ${p.y.toFixed(2)}).`,
    };
  });

  return {
    algorithmId: 'transform-3d',
    title: '3D Transformations & Projections',
    category: '3D Graphics',
    columns: [
      { key: 'vertex', label: 'Vertex' },
      { key: 'world', label: '3D Object (x,y,z)' },
      { key: 'proj', label: '2D Projected (x,y)' },
      { key: 'depth', label: 'View z' },
    ],
    initialSummary: [
      { label: 'Projection', value: projection === 'perspective' ? 'Perspective (d=10)' : 'Parallel (Orthographic)' },
      { label: 'Rotation', value: `Rx=${rotXDeg} deg, Ry=${rotYDeg} deg` },
      { label: 'Scale / tz', value: `${scale}x / ${tz}` },
    ],
    steps,
    gridBounds: { minX: -8, maxX: 8, minY: -8, maxY: 8 },
    baseOverlays: wireOverlays,
    complexity: { time: 'O(V + E)', space: 'O(V)', notes: 'Wireframe pipeline: 3D Model -> View Rotation -> Projection -> 2D Screen.' },
    explanation:
      'Applies 3D scaling, X/Y Euler rotations, and translation along Z to a wireframe cube, then maps 3D coordinates to 2D using either Parallel (Orthographic) or Perspective projection.',
    mathFoundation:
      'Parallel: (x_p, y_p) = (x, y). Perspective (viewer at z=d): x_p = x * d / (d - z), y_p = y * d / (d - z).',
    pseudocode: `for each vertex (x, y, z) in cube:
    (x, y, z) = RotateX(RotateY(Scale(x, y, z))) + (0, 0, tz)
    if perspective:
        xp = x * d / (d - z); yp = y * d / (d - z)
    else:
        xp = x; yp = y
for each edge (u, v): line(proj[u], proj[v])`,
    cppCode: `#include <graphics.h>
#include <math.h>
#include <conio.h>
int main() {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "");
    int ox = 320, oy = 240;
    setcolor(LIGHTCYAN);
    rectangle(ox - 60, oy - 60, ox + 60, oy + 60);
    setcolor(LIGHTGREEN);
    rectangle(ox - 30, oy - 90, ox + 90, oy + 30);
    setcolor(YELLOW);
    line(ox - 60, oy - 60, ox - 30, oy - 90);
    line(ox + 60, oy - 60, ox + 90, oy - 90);
    line(ox + 60, oy + 60, ox + 90, oy + 30);
    line(ox - 60, oy + 60, ox - 30, oy + 30);
    outtextxy(220, 390, "3D Wireframe Projection");
    getch(); closegraph(); return 0;
}`,
  };
}

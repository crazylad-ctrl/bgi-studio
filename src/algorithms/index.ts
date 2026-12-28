import {
  runBoundaryFill,
  runCohenSutherland,
  runFloodFill,
  runInsideOutside,
  runLiangBarsky,
  runScanlineFill,
  runSutherlandHodgman,
} from './polygonAndClip';
import {
  runBresenhamCircle,
  runBresenhamLine,
  runDDA,
  runDirectCircle,
  runDirectEllipse,
  runMidpointCircle,
  runMidpointEllipse,
  runPolarCircle,
} from './raster';
import { runTransform2D, runTransform3D } from './transforms';
import type { AlgorithmId, AlgorithmMeta, AlgorithmTrace } from './types';

export const ALGORITHM_CATALOG: AlgorithmMeta[] = [
  {
    id: 'dda',
    title: 'DDA Line Drawing',
    category: 'Line Drawing',
    shortDesc: 'Incremental floating-point line rasterization along the dominant axis.',
    params: [
      { key: 'x1', label: 'x1', type: 'number', defaultValue: 2, min: -20, max: 30 },
      { key: 'y1', label: 'y1', type: 'number', defaultValue: 2, min: -20, max: 30 },
      { key: 'x2', label: 'x2', type: 'number', defaultValue: 14, min: -20, max: 30 },
      { key: 'y2', label: 'y2', type: 'number', defaultValue: 9, min: -20, max: 30 },
    ],
  },
  {
    id: 'bresenham-line',
    title: 'Bresenham Line Drawing',
    category: 'Line Drawing',
    shortDesc: 'Pure integer decision-parameter rasterizer supporting all 8 octants.',
    params: [
      { key: 'x1', label: 'x1', type: 'number', defaultValue: 2, min: -20, max: 30 },
      { key: 'y1', label: 'y1', type: 'number', defaultValue: 2, min: -20, max: 30 },
      { key: 'x2', label: 'x2', type: 'number', defaultValue: 14, min: -20, max: 30 },
      { key: 'y2', label: 'y2', type: 'number', defaultValue: 8, min: -20, max: 30 },
    ],
  },
  {
    id: 'midpoint-circle',
    title: 'Midpoint Circle',
    category: 'Circle Drawing',
    shortDesc: '8-way symmetry integer midpoint decision circle generator.',
    params: [
      { key: 'xc', label: 'Center xc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'yc', label: 'Center yc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'r', label: 'Radius r', type: 'number', defaultValue: 10, min: 2, max: 20 },
    ],
  },
  {
    id: 'bresenham-circle',
    title: 'Bresenham Circle',
    category: 'Circle Drawing',
    shortDesc: 'Classic d0 = 3 - 2r integer circle algorithm with 8-way symmetry.',
    params: [
      { key: 'xc', label: 'Center xc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'yc', label: 'Center yc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'r', label: 'Radius r', type: 'number', defaultValue: 10, min: 2, max: 20 },
    ],
  },
  {
    id: 'direct-circle',
    title: 'Direct Circle Method',
    category: 'Circle Drawing',
    shortDesc: 'Solves y = sqrt(r^2 - x^2) directly for Octant 1 and mirrors.',
    params: [
      { key: 'xc', label: 'Center xc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'yc', label: 'Center yc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'r', label: 'Radius r', type: 'number', defaultValue: 9, min: 2, max: 20 },
    ],
  },
  {
    id: 'polar-circle',
    title: 'Polar Circle Method',
    category: 'Circle Drawing',
    shortDesc: 'Parametric trigonometric (r cos theta, r sin theta) circle rasterizer.',
    params: [
      { key: 'xc', label: 'Center xc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'yc', label: 'Center yc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'r', label: 'Radius r', type: 'number', defaultValue: 9, min: 2, max: 20 },
    ],
  },
  {
    id: 'midpoint-ellipse',
    title: 'Midpoint Ellipse',
    category: 'Ellipse Drawing',
    shortDesc: 'Region 1 and Region 2 decision parameters with 4-way symmetry.',
    params: [
      { key: 'xc', label: 'Center xc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'yc', label: 'Center yc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'rx', label: 'Radius rx', type: 'number', defaultValue: 10, min: 2, max: 20 },
      { key: 'ry', label: 'Radius ry', type: 'number', defaultValue: 6, min: 2, max: 20 },
    ],
  },
  {
    id: 'direct-ellipse',
    title: 'Direct Ellipse Method',
    category: 'Ellipse Drawing',
    shortDesc: 'Direct radical evaluation y = ry * sqrt(1 - x^2 / rx^2).',
    params: [
      { key: 'xc', label: 'Center xc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'yc', label: 'Center yc', type: 'number', defaultValue: 0, min: -10, max: 10 },
      { key: 'rx', label: 'Radius rx', type: 'number', defaultValue: 10, min: 2, max: 20 },
      { key: 'ry', label: 'Radius ry', type: 'number', defaultValue: 6, min: 2, max: 20 },
    ],
  },
  {
    id: 'boundary-fill',
    title: 'Boundary Fill',
    category: 'Polygon Algorithms',
    shortDesc: '4-connected interior expansion stopping at a uniform boundary color.',
    params: [
      { key: 'seedX', label: 'Seed X', type: 'number', defaultValue: 7, min: 2, max: 12 },
      { key: 'seedY', label: 'Seed Y', type: 'number', defaultValue: 6, min: 3, max: 10 },
    ],
  },
  {
    id: 'flood-fill',
    title: 'Flood Fill',
    category: 'Polygon Algorithms',
    shortDesc: 'Replaces contiguous target interior pixels regardless of border colors.',
    params: [
      { key: 'seedX', label: 'Seed X', type: 'number', defaultValue: 7, min: 3, max: 12 },
      { key: 'seedY', label: 'Seed Y', type: 'number', defaultValue: 6, min: 3, max: 10 },
    ],
  },
  {
    id: 'scanline-fill',
    title: 'Scanline Polygon Fill',
    category: 'Polygon Algorithms',
    shortDesc: 'Active edge intersection sweep and odd-even horizontal span filling.',
    params: [],
  },
  {
    id: 'inside-outside',
    title: 'Inside-Outside Test',
    category: 'Polygon Algorithms',
    shortDesc: 'Even-Odd ray casting and Non-Zero Winding Number classification.',
    params: [
      { key: 'testX', label: 'Query X', type: 'number', defaultValue: 7, min: 0, max: 15 },
      { key: 'testY', label: 'Query Y', type: 'number', defaultValue: 6, min: 0, max: 13 },
    ],
  },
  {
    id: 'cohen-sutherland',
    title: 'Cohen-Sutherland Clipping',
    category: 'Clipping',
    shortDesc: '4-bit TBRL outcode region line clipping against a rectangular window.',
    params: [
      { key: 'x1', label: 'x1', type: 'number', defaultValue: 1, min: 0, max: 16 },
      { key: 'y1', label: 'y1', type: 'number', defaultValue: 2, min: 0, max: 14 },
      { key: 'x2', label: 'x2', type: 'number', defaultValue: 15, min: 0, max: 16 },
      { key: 'y2', label: 'y2', type: 'number', defaultValue: 12, min: 0, max: 14 },
    ],
  },
  {
    id: 'liang-barsky',
    title: 'Liang-Barsky Clipping',
    category: 'Clipping',
    shortDesc: 'Parametric [t1, t2] inequality clipping for line segments.',
    params: [
      { key: 'x1', label: 'x1', type: 'number', defaultValue: 1, min: 0, max: 16 },
      { key: 'y1', label: 'y1', type: 'number', defaultValue: 11, min: 0, max: 14 },
      { key: 'x2', label: 'x2', type: 'number', defaultValue: 15, min: 0, max: 16 },
      { key: 'y2', label: 'y2', type: 'number', defaultValue: 2, min: 0, max: 14 },
    ],
  },
  {
    id: 'sutherland-hodgman',
    title: 'Sutherland-Hodgman Clipping',
    category: 'Clipping',
    shortDesc: 'Sequential 4-edge polygon vertex clipping pipeline.',
    params: [],
  },
  {
    id: 'transform-2d',
    title: '2D Transformations',
    category: '2D Transformations',
    shortDesc: 'Translation, Rotation, Scaling, Reflection, Shearing, and Composite 3x3 matrices.',
    params: [
      {
        key: 'mode',
        label: 'Transform',
        type: 'select',
        defaultValue: 'composite',
        options: [
          { value: 'translation', label: 'Translation' },
          { value: 'rotation', label: 'Rotation' },
          { value: 'scaling', label: 'Scaling' },
          { value: 'reflection', label: 'Reflection (X-axis)' },
          { value: 'shearing', label: 'Shearing' },
          { value: 'composite', label: 'Composite (T * R * S)' },
        ],
      },
      { key: 'tx', label: 'tx', type: 'number', defaultValue: 2, min: -10, max: 10 },
      { key: 'ty', label: 'ty', type: 'number', defaultValue: 1, min: -10, max: 10 },
      { key: 'angle', label: 'Angle (deg)', type: 'number', defaultValue: 45, min: -180, max: 180 },
      { key: 'sx', label: 'sx', type: 'number', defaultValue: 1.2, min: 0.2, max: 3, step: 0.1 },
      { key: 'sy', label: 'sy', type: 'number', defaultValue: 1.2, min: 0.2, max: 3, step: 0.1 },
    ],
  },
  {
    id: 'transform-3d',
    title: '3D Transforms & Projection',
    category: '3D Graphics',
    shortDesc: '3D Rotation, Scaling, Translation, Parallel and Perspective Wireframe Projection.',
    params: [
      {
        key: 'projection',
        label: 'Projection',
        type: 'select',
        defaultValue: 'perspective',
        options: [
          { value: 'perspective', label: 'Perspective Projection' },
          { value: 'parallel', label: 'Parallel (Orthographic)' },
        ],
      },
      { key: 'rotX', label: 'Rotate X (deg)', type: 'number', defaultValue: 25, min: -180, max: 180 },
      { key: 'rotY', label: 'Rotate Y (deg)', type: 'number', defaultValue: 35, min: -180, max: 180 },
      { key: 'scale', label: 'Scale', type: 'number', defaultValue: 1.2, min: 0.4, max: 2.5, step: 0.1 },
      { key: 'tz', label: 'Translate Z', type: 'number', defaultValue: 0, min: -4, max: 4 },
    ],
  },
];

export function executeAlgorithm(id: AlgorithmId, params: Record<string, number | string>): AlgorithmTrace {
  const n = (k: string, def: number) => Number(params[k] ?? def);
  const s = (k: string, def: string) => String(params[k] ?? def);

  switch (id) {
    case 'dda':
      return runDDA(n('x1', 2), n('y1', 2), n('x2', 14), n('y2', 9));
    case 'bresenham-line':
      return runBresenhamLine(n('x1', 2), n('y1', 2), n('x2', 14), n('y2', 8));
    case 'midpoint-circle':
      return runMidpointCircle(n('xc', 0), n('yc', 0), n('r', 10));
    case 'bresenham-circle':
      return runBresenhamCircle(n('xc', 0), n('yc', 0), n('r', 10));
    case 'direct-circle':
      return runDirectCircle(n('xc', 0), n('yc', 0), n('r', 9));
    case 'polar-circle':
      return runPolarCircle(n('xc', 0), n('yc', 0), n('r', 9));
    case 'midpoint-ellipse':
      return runMidpointEllipse(n('xc', 0), n('yc', 0), n('rx', 10), n('ry', 6));
    case 'direct-ellipse':
      return runDirectEllipse(n('xc', 0), n('yc', 0), n('rx', 10), n('ry', 6));
    case 'boundary-fill':
      return runBoundaryFill(n('seedX', 7), n('seedY', 6));
    case 'flood-fill':
      return runFloodFill(n('seedX', 7), n('seedY', 6));
    case 'scanline-fill':
      return runScanlineFill();
    case 'inside-outside':
      return runInsideOutside(n('testX', 7), n('testY', 6));
    case 'cohen-sutherland':
      return runCohenSutherland(n('x1', 1), n('y1', 2), n('x2', 15), n('y2', 12));
    case 'liang-barsky':
      return runLiangBarsky(n('x1', 1), n('y1', 11), n('x2', 15), n('y2', 2));
    case 'sutherland-hodgman':
      return runSutherlandHodgman();
    case 'transform-2d':
      return runTransform2D(s('mode', 'composite'), n('tx', 2), n('ty', 1), n('angle', 45), n('sx', 1.2), n('sy', 1.2));
    case 'transform-3d':
      return runTransform3D(s('projection', 'perspective'), n('rotX', 25), n('rotY', 35), n('scale', 1.2), n('tz', 0));
  }
}

export function traceToCSV(trace: AlgorithmTrace): string {
  const headers = ['Step', ...trace.columns.map((c) => c.label), 'Reason'];
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const rows = trace.steps.map((st) => [
    st.step,
    ...trace.columns.map((c) => st.values[c.key] ?? ''),
    st.reason,
  ]);
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}

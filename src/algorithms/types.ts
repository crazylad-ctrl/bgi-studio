export type AlgorithmCategory =
  | 'Line Drawing'
  | 'Circle Drawing'
  | 'Ellipse Drawing'
  | 'Polygon Algorithms'
  | 'Clipping'
  | '2D Transformations'
  | '3D Graphics';

export type AlgorithmId =
  | 'dda'
  | 'bresenham-line'
  | 'direct-circle'
  | 'polar-circle'
  | 'bresenham-circle'
  | 'midpoint-circle'
  | 'direct-ellipse'
  | 'midpoint-ellipse'
  | 'boundary-fill'
  | 'flood-fill'
  | 'scanline-fill'
  | 'inside-outside'
  | 'cohen-sutherland'
  | 'liang-barsky'
  | 'sutherland-hodgman'
  | 'transform-2d'
  | 'transform-3d';

export interface PixelPlot {
  x: number;
  y: number;
  color?: string;
  label?: string;
}

export interface VectorOverlay {
  kind: 'line' | 'rect' | 'polygon' | 'point' | 'dashed-line';
  points: { x: number; y: number }[];
  color: string;
  label?: string;
}

export interface TraceStep {
  step: number;
  values: Record<string, string | number>;
  pixels: PixelPlot[];
  overlays?: VectorOverlay[];
  decisionParam?: string;
  reason: string;
}

export interface AlgorithmTrace {
  algorithmId: AlgorithmId;
  title: string;
  category: AlgorithmCategory;
  columns: { key: string; label: string }[];
  initialSummary: { label: string; value: string }[];
  steps: TraceStep[];
  gridBounds: { minX: number; maxX: number; minY: number; maxY: number };
  baseOverlays?: VectorOverlay[];
  matrixDisplay?: { title: string; rows: number[][] };
  complexity: { time: string; space: string; notes: string };
  explanation: string;
  mathFoundation: string;
  pseudocode: string;
  cppCode: string;
}

export interface ParamField {
  key: string;
  label: string;
  type: 'number' | 'select';
  defaultValue: number | string;
  min?: number;
  max?: number;
  step?: number;
  options?: { value: string; label: string }[];
}

export interface AlgorithmMeta {
  id: AlgorithmId;
  title: string;
  category: AlgorithmCategory;
  shortDesc: string;
  params: ParamField[];
}

export type BGIColorIndex = number;

export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface ViewportSettings {
  left: number;
  top: number;
  right: number;
  bottom: number;
  clip: boolean;
}

export interface LineSettings {
  linestyle: number;
  upattern: number;
  thickness: number;
}

export interface FillSettings {
  pattern: number;
  color: number;
}

export interface TextSettings {
  font: number;
  direction: number;
  charsize: number;
  horiz: number;
  vert: number;
}

export interface ArcCoords {
  x: number;
  y: number;
  xstart: number;
  ystart: number;
  xend: number;
  yend: number;
}

export interface PaletteState {
  size: number;
  colors: number[];
}

export interface BGIImageBuffer {
  width: number;
  height: number;
  pixels: Uint32Array;
}

export interface DrawCommandRecord {
  id: number;
  fn: string;
  args: string;
  color: number;
  timestamp: number;
}

export type CanvasResolution = '640x480' | '800x600' | '1024x768';

export type CompatibilityStatus = 'implemented' | 'partial' | 'not-implemented';

export interface BGIFunctionDoc {
  name: string;
  category:
    | 'Initialization'
    | 'Drawing Primitives'
    | 'Color & Palette'
    | 'Fill & Line Styles'
    | 'Text'
    | 'Utility & Buffer'
    | 'Console & Timing';
  syntax: string;
  parameters: { name: string; description: string }[];
  returnValue: string;
  description: string;
  example: string;
  expectedOutput: string;
  status: CompatibilityStatus;
  notes?: string;
  commonErrors: string[];
}

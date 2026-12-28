import type { RGBColor } from './types';

// Standard 16 EGA/VGA BGI color constants
export const BGI_COLORS = {
  BLACK: 0,
  BLUE: 1,
  GREEN: 2,
  CYAN: 3,
  RED: 4,
  MAGENTA: 5,
  BROWN: 6,
  LIGHTGRAY: 7,
  DARKGRAY: 8,
  LIGHTBLUE: 9,
  LIGHTGREEN: 10,
  LIGHTCYAN: 11,
  LIGHTRED: 12,
  LIGHTMAGENTA: 13,
  YELLOW: 14,
  WHITE: 15,
} as const;

export const BGI_COLOR_NAMES: Record<number, string> = {
  0: 'BLACK',
  1: 'BLUE',
  2: 'GREEN',
  3: 'CYAN',
  4: 'RED',
  5: 'MAGENTA',
  6: 'BROWN',
  7: 'LIGHTGRAY',
  8: 'DARKGRAY',
  9: 'LIGHTBLUE',
  10: 'LIGHTGREEN',
  11: 'LIGHTCYAN',
  12: 'LIGHTRED',
  13: 'LIGHTMAGENTA',
  14: 'YELLOW',
  15: 'WHITE',
};

// Classic DOS/EGA 16-color palette
export const DEFAULT_BGI_PALETTE: RGBColor[] = [
  { r: 0, g: 0, b: 0 },       // 0 BLACK
  { r: 0, g: 0, b: 170 },     // 1 BLUE
  { r: 0, g: 170, b: 0 },     // 2 GREEN
  { r: 0, g: 170, b: 170 },   // 3 CYAN
  { r: 170, g: 0, b: 0 },     // 4 RED
  { r: 170, g: 0, b: 170 },   // 5 MAGENTA
  { r: 170, g: 85, b: 0 },    // 6 BROWN
  { r: 170, g: 170, b: 170 }, // 7 LIGHTGRAY
  { r: 85, g: 85, b: 85 },    // 8 DARKGRAY
  { r: 85, g: 85, b: 255 },   // 9 LIGHTBLUE
  { r: 85, g: 255, b: 85 },   // 10 LIGHTGREEN
  { r: 85, g: 255, b: 255 },  // 11 LIGHTCYAN
  { r: 255, g: 85, b: 85 },   // 12 LIGHTRED
  { r: 255, g: 85, b: 255 },  // 13 LIGHTMAGENTA
  { r: 255, g: 255, b: 85 },  // 14 YELLOW
  { r: 255, g: 255, b: 255 }, // 15 WHITE
];

export const BGI_DRIVERS = {
  DETECT: 0,
  CGA: 1,
  MCGA: 2,
  EGA: 3,
  EGA64: 4,
  EGAMONO: 5,
  IBM8514: 6,
  HERCMONO: 7,
  ATT400: 8,
  VGA: 9,
  PC3270: 10,
} as const;

export const BGI_MODES = {
  VGAMED: 1,
  VGAHI: 2,
  SVGA600: 3,
  SVGA768: 4,
} as const;

export const BGI_ERRORS = {
  grOk: 0,
  grNoInitGraph: -1,
  grNotDetected: -2,
  grFileNotFound: -3,
  grInvalidDriver: -4,
  grNoLoadMem: -5,
  grNoScanMem: -6,
  grNoFloodMem: -7,
  grFontNotFound: -8,
  grNoFontMem: -9,
  grInvalidMode: -10,
  grError: -11,
  grIOerror: -12,
  grInvalidFont: -13,
  grInvalidFontNum: -14,
} as const;

export const BGI_ERROR_MESSAGES: Record<number, string> = {
  0: 'No error',
  [-1]: 'BGI graphics not installed (use initgraph)',
  [-2]: 'Graphics hardware not detected',
  [-3]: 'Device driver file not found',
  [-4]: 'Invalid device driver file',
  [-5]: 'Not enough memory to load driver',
  [-6]: 'Out of memory in scan fill',
  [-7]: 'Out of memory in flood fill',
  [-8]: 'Font file not found',
  [-9]: 'Not enough memory to load font',
  [-10]: 'Invalid graphics mode for selected driver',
  [-11]: 'Graphics error',
  [-12]: 'Graphics I/O error',
  [-13]: 'Invalid font file',
  [-14]: 'Invalid font number',
};

export const BGI_LINE_STYLES = {
  SOLID_LINE: 0,
  DOTTED_LINE: 1,
  CENTER_LINE: 2,
  DASHED_LINE: 3,
  USERBIT_LINE: 4,
  NORM_WIDTH: 1,
  THICK_WIDTH: 3,
} as const;

export const BGI_FILL_PATTERNS = {
  EMPTY_FILL: 0,
  SOLID_FILL: 1,
  LINE_FILL: 2,
  LTSLASH_FILL: 3,
  SLASH_FILL: 4,
  BKSLASH_FILL: 5,
  LTBKSLASH_FILL: 6,
  HATCH_FILL: 7,
  XHATCH_FILL: 8,
  INTERLEAVE_FILL: 9,
  WIDE_DOT_FILL: 10,
  CLOSE_DOT_FILL: 11,
  USER_FILL: 12,
} as const;

export const BGI_WRITE_MODES = {
  COPY_PUT: 0,
  XOR_PUT: 1,
  OR_PUT: 2,
  AND_PUT: 3,
  NOT_PUT: 4,
} as const;

export const BGI_TEXT = {
  DEFAULT_FONT: 0,
  TRIPLEX_FONT: 1,
  SMALL_FONT: 2,
  SANS_SERIF_FONT: 3,
  GOTHIC_FONT: 4,
  HORIZ_DIR: 0,
  VERT_DIR: 1,
  LEFT_TEXT: 0,
  CENTER_TEXT: 1,
  RIGHT_TEXT: 2,
  BOTTOM_TEXT: 0,
  TOP_TEXT: 2,
} as const;

export const ALL_BGI_CONSTANTS: Record<string, number> = {
  ...BGI_COLORS,
  ...BGI_DRIVERS,
  ...BGI_MODES,
  ...BGI_ERRORS,
  ...BGI_LINE_STYLES,
  ...BGI_FILL_PATTERNS,
  ...BGI_WRITE_MODES,
  ...BGI_TEXT,
  TRUE: 1,
  FALSE: 0,
};

// 8x8 bitmaps for standard BGI fill patterns
export const FILL_PATTERN_BITMAPS: Record<number, number[]> = {
  0: [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00], // EMPTY_FILL
  1: [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff], // SOLID_FILL
  2: [0xff, 0xff, 0x00, 0x00, 0xff, 0xff, 0x00, 0x00], // LINE_FILL
  3: [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80], // LTSLASH_FILL
  4: [0xe0, 0xc1, 0x83, 0x07, 0x0e, 0x1c, 0x38, 0x70], // SLASH_FILL
  5: [0xf0, 0x78, 0x3c, 0x1e, 0x0f, 0x87, 0xc3, 0xe1], // BKSLASH_FILL
  6: [0xa5, 0xd2, 0x69, 0xb4, 0x5a, 0x2d, 0x96, 0x4b], // LTBKSLASH_FILL
  7: [0xff, 0x88, 0x88, 0x88, 0xff, 0x88, 0x88, 0x88], // HATCH_FILL
  8: [0x81, 0x42, 0x24, 0x18, 0x18, 0x24, 0x42, 0x81], // XHATCH_FILL
  9: [0xcc, 0x33, 0xcc, 0x33, 0xcc, 0x33, 0xcc, 0x33], // INTERLEAVE_FILL
  10: [0x80, 0x00, 0x08, 0x00, 0x80, 0x00, 0x08, 0x00], // WIDE_DOT_FILL
  11: [0x88, 0x00, 0x22, 0x00, 0x88, 0x00, 0x22, 0x00], // CLOSE_DOT_FILL
  12: [0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff], // USER_FILL
};

export function rgbToHex(c: RGBColor): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`.toUpperCase();
}

export const RESOLUTION_MAP: Record<string, { width: number; height: number }> = {
  '640x480': { width: 640, height: 480 },
  '800x600': { width: 800, height: 600 },
  '1024x768': { width: 1024, height: 768 },
};

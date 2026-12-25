export type Face = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';
export type StickerColor = Face | 'X';

export const FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'] as const;

export const FACE_OFFSET: Record<Face, number> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
};

export const CENTER_INDICES: Record<Face, number> = {
  U: 4,
  R: 13,
  F: 22,
  D: 31,
  L: 40,
  B: 49,
};

export interface ColorMeta {
  code: StickerColor;
  nameVi: string;
  shortVi: string;
  hex: string;
  ringHex: string;
  textClass: string;
  faceLabel?: Face;
}

export const COLOR_META: Record<StickerColor, ColorMeta> = {
  U: {
    code: 'U',
    nameVi: 'Trắng',
    shortVi: 'Trắng (U)',
    hex: '#FFFFFF',
    ringHex: '#94A3B8',
    textClass: 'text-slate-800',
    faceLabel: 'U',
  },
  D: {
    code: 'D',
    nameVi: 'Vàng',
    shortVi: 'Vàng (D)',
    hex: '#FACC15',
    ringHex: '#CA8A04',
    textClass: 'text-slate-900',
    faceLabel: 'D',
  },
  F: {
    code: 'F',
    nameVi: 'Xanh lá',
    shortVi: 'Xanh lá (F)',
    hex: '#22C55E',
    ringHex: '#15803D',
    textClass: 'text-white',
    faceLabel: 'F',
  },
  B: {
    code: 'B',
    nameVi: 'Xanh dương',
    shortVi: 'Xanh dương (B)',
    hex: '#3B82F6',
    ringHex: '#1D4ED8',
    textClass: 'text-white',
    faceLabel: 'B',
  },
  R: {
    code: 'R',
    nameVi: 'Đỏ',
    shortVi: 'Đỏ (R)',
    hex: '#EF4444',
    ringHex: '#B91C1C',
    textClass: 'text-white',
    faceLabel: 'R',
  },
  L: {
    code: 'L',
    nameVi: 'Cam',
    shortVi: 'Cam (L)',
    hex: '#F97316',
    ringHex: '#C2410C',
    textClass: 'text-white',
    faceLabel: 'L',
  },
  X: {
    code: 'X',
    nameVi: 'Chưa tô',
    shortVi: 'Trống',
    hex: '#CBD5E1',
    ringHex: '#94A3B8',
    textClass: 'text-slate-600',
  },
};

export const PALETTE_ORDER: readonly Face[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

export function createSolvedFacelets(): StickerColor[] {
  const arr: StickerColor[] = new Array(54);
  for (const face of FACES) {
    const start = FACE_OFFSET[face];
    for (let i = 0; i < 9; i++) {
      arr[start + i] = face;
    }
  }
  return arr;
}

export function createEmptyFacelets(): StickerColor[] {
  const arr: StickerColor[] = new Array(54).fill('X');
  for (const face of FACES) {
    arr[CENTER_INDICES[face]] = face;
  }
  return arr;
}

export function faceletsToString(facelets: StickerColor[]): string {
  return facelets.join('');
}

export function stringToFacelets(str: string): StickerColor[] {
  if (str.length !== 54) {
    return createSolvedFacelets();
  }
  return str.split('') as StickerColor[];
}

export interface EdgePieceDef {
  id: number;
  name: string;
  /** [primaryIndex, secondaryIndex] */
  indices: [number, number];
  /** [primaryColor, secondaryColor] when solved */
  colors: [Face, Face];
  /** [primaryNotation, secondaryNotation] e.g. ['UR', 'RU'] */
  notations: [string, string];
  /** [primarySpeffz, secondarySpeffz] */
  speffz: [string, string];
}

export interface CornerPieceDef {
  id: number;
  name: string;
  /** [U/D sticker, CW sticker, CCW sticker] */
  indices: [number, number, number];
  /** [U/D color, CW color, CCW color] when solved */
  colors: [Face, Face, Face];
  /** [primaryNotation, cwNotation, ccwNotation] */
  notations: [string, string, string];
  /** [primarySpeffz, cwSpeffz, ccwSpeffz] */
  speffz: [string, string, string];
}

/**
 * 12 standard edges.
 * Primary sticker is on U/D for U/D edges, and F/B for E-slice edges.
 */
export const EDGES: readonly EdgePieceDef[] = [
  { id: 0, name: 'UB', indices: [1, 46], colors: ['U', 'B'], notations: ['UB', 'BU'], speffz: ['A', 'Q'] },
  { id: 1, name: 'UR', indices: [5, 10], colors: ['U', 'R'], notations: ['UR', 'RU'], speffz: ['B', 'M'] },
  { id: 2, name: 'UF', indices: [7, 19], colors: ['U', 'F'], notations: ['UF', 'FU'], speffz: ['C', 'I'] },
  { id: 3, name: 'UL', indices: [3, 37], colors: ['U', 'L'], notations: ['UL', 'LU'], speffz: ['D', 'E'] },
  { id: 4, name: 'FL', indices: [21, 41], colors: ['F', 'L'], notations: ['FL', 'LF'], speffz: ['L', 'F'] },
  { id: 5, name: 'FR', indices: [23, 12], colors: ['F', 'R'], notations: ['FR', 'RF'], speffz: ['J', 'P'] },
  { id: 6, name: 'BR', indices: [48, 14], colors: ['B', 'R'], notations: ['BR', 'RB'], speffz: ['T', 'N'] },
  { id: 7, name: 'BL', indices: [50, 39], colors: ['B', 'L'], notations: ['BL', 'LB'], speffz: ['R', 'H'] },
  { id: 8, name: 'DF', indices: [28, 25], colors: ['D', 'F'], notations: ['DF', 'FD'], speffz: ['U', 'K'] },
  { id: 9, name: 'DR', indices: [32, 16], colors: ['D', 'R'], notations: ['DR', 'RD'], speffz: ['V', 'O'] },
  { id: 10, name: 'DB', indices: [34, 52], colors: ['D', 'B'], notations: ['DB', 'BD'], speffz: ['W', 'S'] },
  { id: 11, name: 'DL', indices: [30, 43], colors: ['D', 'L'], notations: ['DL', 'LD'], speffz: ['X', 'G'] },
] as const;

/**
 * 8 standard corners.
 * Ordered [U/D sticker, CW around corner, CCW around corner] looking directly at the corner from outside.
 * Let's verify CW order for each corner:
 * - ULB: U0(0) -> L0(36) -> B2(47)  (Looking at ULB from outside: U is top, B is left, L is right -> CW: U -> L -> B? Wait:
 *   Hold cube: U on top, F front, L left, B back. Look at ULB corner from top-left-back:
 *   U is up, B is right, L is left! No! Look from outside at ULB:
 *   You are standing behind and to the left of the cube, looking down at ULB.
 *   U is at the top, L is to your right, B is to your left!
 *   So clockwise from U is: U -> L -> B!
 * - UBR: Look from top-right-back: U is top, B is right, R is left -> CW: U -> B -> R.
 * - URF: Look from top-right-front: U is top, R is right, F is left -> CW: U -> R -> F.
 * - UFL: Look from top-left-front: U is top, F is right, L is left -> CW: U -> F -> L.
 * - DFL: Look from bottom-left-front: D is bottom (or rotate head so D is top): L is right, F is left -> CW: D -> L -> F.
 * - DRF: Look from bottom-right-front: D is top, F is right, R is left -> CW: D -> F -> R.
 * - DBR: Look from bottom-right-back: D is top, R is right, B is left -> CW: D -> R -> B.
 * - DLB: Look from bottom-left-back: D is top, B is right, L is left -> CW: D -> B -> L.
 */
export const CORNERS: readonly CornerPieceDef[] = [
  { id: 0, name: 'ULB', indices: [0, 36, 47], colors: ['U', 'L', 'B'], notations: ['ULB', 'LBU', 'BUL'], speffz: ['A', 'E', 'R'] },
  { id: 1, name: 'UBR', indices: [2, 45, 11], colors: ['U', 'B', 'R'], notations: ['UBR', 'BRU', 'RUB'], speffz: ['B', 'Q', 'N'] },
  { id: 2, name: 'URF', indices: [8, 9, 20], colors: ['U', 'R', 'F'], notations: ['URF', 'RFU', 'FUR'], speffz: ['C', 'M', 'J'] },
  { id: 3, name: 'UFL', indices: [6, 18, 38], colors: ['U', 'F', 'L'], notations: ['UFL', 'FLU', 'LUF'], speffz: ['D', 'I', 'F'] },
  { id: 4, name: 'DFL', indices: [27, 44, 24], colors: ['D', 'L', 'F'], notations: ['DFL', 'LFD', 'FDL'], speffz: ['U', 'G', 'L'] },
  { id: 5, name: 'DRF', indices: [29, 26, 15], colors: ['D', 'F', 'R'], notations: ['DRF', 'FRD', 'RDF'], speffz: ['V', 'K', 'P'] },
  { id: 6, name: 'DBR', indices: [35, 17, 51], colors: ['D', 'R', 'B'], notations: ['DBR', 'RBD', 'BDR'], speffz: ['W', 'O', 'T'] },
  { id: 7, name: 'DLB', indices: [33, 53, 42], colors: ['D', 'B', 'L'], notations: ['DLB', 'BLD', 'LDB'], speffz: ['X', 'S', 'H'] },
] as const;

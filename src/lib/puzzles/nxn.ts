import { COLOR_META, FACES, Face, StickerColor } from '../cube/constants';

export function createSolvedNxN(n: number): StickerColor[] {
  const perFace = n * n;
  const arr: StickerColor[] = new Array(6 * perFace);
  FACES.forEach((face, fIdx) => {
    const start = fIdx * perFace;
    for (let i = 0; i < perFace; i++) {
      arr[start + i] = face;
    }
  });
  return arr;
}

export function createEmptyNxN(n: number): StickerColor[] {
  const perFace = n * n;
  const arr: StickerColor[] = new Array(6 * perFace).fill('X');
  // For odd cubes (3x3, 5x5), keep true center fixed
  if (n % 2 === 1) {
    const centerLocal = Math.floor(perFace / 2);
    FACES.forEach((face, fIdx) => {
      arr[fIdx * perFace + centerLocal] = face;
    });
  }
  return arr;
}

export function isSolvedNxN(state: StickerColor[], n: number): boolean {
  const perFace = n * n;
  for (let f = 0; f < 6; f++) {
    const base = f * perFace;
    const first = state[base];
    if (first === 'X') return false;
    for (let i = 1; i < perFace; i++) {
      if (state[base + i] !== first) return false;
    }
  }
  return true;
}

function getIdx(n: number, faceIdx: number, r: number, c: number): number {
  return faceIdx * n * n + r * n + c;
}

// Face indices: U=0, R=1, F=2, D=3, L=4, B=5
const F_U = 0;
const F_R = 1;
const F_F = 2;
const F_D = 3;
const F_L = 4;
const F_B = 5;

function rotateFaceCW(state: StickerColor[], next: StickerColor[], n: number, faceIdx: number) {
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      next[getIdx(n, faceIdx, c, n - 1 - r)] = state[getIdx(n, faceIdx, r, c)];
    }
  }
}

function rotateFaceCCW(state: StickerColor[], next: StickerColor[], n: number, faceIdx: number) {
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      next[getIdx(n, faceIdx, n - 1 - c, r)] = state[getIdx(n, faceIdx, r, c)];
    }
  }
}

/**
 * Applies a single 90° clockwise turn of slice `layer` (0 = outer face, 1 = inner slice...)
 * looking from `face`.
 */
function turnLayerCW(state: StickerColor[], n: number, face: Face, layer: number): StickerColor[] {
  const next = state.slice();
  const k = layer;
  const opp = n - 1 - k;

  if (k === 0) {
    const fIdx = FACES.indexOf(face);
    rotateFaceCW(state, next, n, fIdx);
  } else if (k === n - 1) {
    // Rotating the opposite outer face CCW
    const oppMap: Record<Face, number> = { U: F_D, D: F_U, R: F_L, L: F_R, F: F_B, B: F_F };
    rotateFaceCCW(state, next, n, oppMap[face]);
  }

  for (let i = 0; i < n; i++) {
    const ri = n - 1 - i;
    if (face === 'U') {
      // F row k -> L row k -> B row k -> R row k -> F row k
      next[getIdx(n, F_L, k, i)] = state[getIdx(n, F_F, k, i)];
      next[getIdx(n, F_B, k, i)] = state[getIdx(n, F_L, k, i)];
      next[getIdx(n, F_R, k, i)] = state[getIdx(n, F_B, k, i)];
      next[getIdx(n, F_F, k, i)] = state[getIdx(n, F_R, k, i)];
    } else if (face === 'D') {
      // F row opp -> R row opp -> B row opp -> L row opp -> F row opp
      next[getIdx(n, F_R, opp, i)] = state[getIdx(n, F_F, opp, i)];
      next[getIdx(n, F_B, opp, i)] = state[getIdx(n, F_R, opp, i)];
      next[getIdx(n, F_L, opp, i)] = state[getIdx(n, F_B, opp, i)];
      next[getIdx(n, F_F, opp, i)] = state[getIdx(n, F_L, opp, i)];
    } else if (face === 'R') {
      // F col opp -> U col opp -> B col k (reversed) -> D col opp -> F col opp
      next[getIdx(n, F_U, i, opp)] = state[getIdx(n, F_F, i, opp)];
      next[getIdx(n, F_B, ri, k)] = state[getIdx(n, F_U, i, opp)];
      next[getIdx(n, F_D, i, opp)] = state[getIdx(n, F_B, ri, k)];
      next[getIdx(n, F_F, i, opp)] = state[getIdx(n, F_D, i, opp)];
    } else if (face === 'L') {
      // U col k -> F col k -> D col k -> B col opp (reversed) -> U col k
      next[getIdx(n, F_F, i, k)] = state[getIdx(n, F_U, i, k)];
      next[getIdx(n, F_D, i, k)] = state[getIdx(n, F_F, i, k)];
      next[getIdx(n, F_B, ri, opp)] = state[getIdx(n, F_D, i, k)];
      next[getIdx(n, F_U, i, k)] = state[getIdx(n, F_B, ri, opp)];
    } else if (face === 'F') {
      // U row opp -> R col k -> D row k (reversed) -> L col opp (reversed) -> U row opp
      next[getIdx(n, F_R, i, k)] = state[getIdx(n, F_U, opp, i)];
      next[getIdx(n, F_D, k, ri)] = state[getIdx(n, F_R, i, k)];
      next[getIdx(n, F_L, ri, opp)] = state[getIdx(n, F_D, k, ri)];
      next[getIdx(n, F_U, opp, i)] = state[getIdx(n, F_L, ri, opp)];
    } else if (face === 'B') {
      // U row k (reversed) -> L col k -> D row opp -> R col opp (reversed) -> U row k (reversed)
      next[getIdx(n, F_L, i, k)] = state[getIdx(n, F_U, k, ri)];
      next[getIdx(n, F_D, opp, i)] = state[getIdx(n, F_L, i, k)];
      next[getIdx(n, F_R, ri, opp)] = state[getIdx(n, F_D, opp, i)];
      next[getIdx(n, F_U, k, ri)] = state[getIdx(n, F_R, ri, opp)];
    }
  }

  return next;
}

export interface ParsedNxNMove {
  face: Face;
  wide: boolean;
  /** Number of layers from outer face (1 = outer, 2 = Uw/Rw, etc.) */
  depth: number;
  turns: 1 | 2 | 3;
}

export function parseNxNMoveToken(token: string): ParsedNxNMove | null {
  const m = token.trim().match(/^([23])?([URFDLB])(w)?(['2])?$/);
  if (!m) return null;
  const prefix = m[1] ? Number(m[1]) : 0;
  const face = m[2] as Face;
  const wide = Boolean(m[3]);
  const suffix = m[4] ?? '';
  const depth = wide ? (prefix >= 2 ? prefix : 2) : 1;
  const turns: 1 | 2 | 3 = suffix === '2' ? 2 : suffix === "'" ? 3 : 1;
  return { face, wide, depth, turns };
}

export function parseNxNMoves(alg: string): string[] {
  return alg
    .trim()
    .split(/\s+/)
    .filter((t) => parseNxNMoveToken(t) !== null);
}

export function applyNxNMove(state: StickerColor[], n: number, move: string): StickerColor[] {
  const parsed = parseNxNMoveToken(move);
  if (!parsed) return state;

  let current = state;
  const maxLayer = Math.min(parsed.depth, n - 1);
  for (let t = 0; t < parsed.turns; t++) {
    for (let layer = 0; layer < maxLayer; layer++) {
      current = turnLayerCW(current, n, parsed.face, layer);
    }
  }
  return current;
}

export function applyNxNMoves(state: StickerColor[], n: number, alg: string): StickerColor[] {
  const moves = parseNxNMoves(alg);
  let curr = state;
  for (const m of moves) {
    curr = applyNxNMove(curr, n, m);
  }
  return curr;
}

export function invertNxNMove(move: string): string {
  if (move.endsWith("'")) return move.slice(0, -1);
  if (move.endsWith('2')) return move;
  return `${move}'`;
}

export function invertNxNMoves(alg: string): string {
  return parseNxNMoves(alg).reverse().map(invertNxNMove).join(' ');
}

export function generateNxNScramble(n: 2 | 3 | 4 | 5): string {
  const modifiers = ['', "'", '2'];
  const length = n === 2 ? 11 : n === 3 ? 20 : n === 4 ? 36 : 48;
  const baseFaces: Face[] = n === 2 ? ['U', 'R', 'F'] : ['U', 'D', 'R', 'L', 'F', 'B'];
  const wideFaces: Face[] = n >= 4 ? ['U', 'R', 'F'] : [];
  const wide5Faces: Face[] = n >= 5 ? ['D', 'L', 'B'] : [];

  const pool: { token: string; axis: number }[] = [];
  const axisMap: Record<Face, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
  for (const f of baseFaces) pool.push({ token: f, axis: axisMap[f] });
  for (const f of wideFaces) pool.push({ token: `${f}w`, axis: axisMap[f] });
  for (const f of wide5Faces) pool.push({ token: `${f}w`, axis: axisMap[f] });

  const out: string[] = [];
  let prevToken = '';
  let prevAxis = -1;

  for (let i = 0; i < length; i++) {
    const candidates = pool.filter((p) => p.token !== prevToken && p.axis !== prevAxis);
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    const mod = modifiers[Math.floor(Math.random() * modifiers.length)];
    out.push(`${pick.token}${mod}`);
    prevToken = pick.token;
    prevAxis = pick.axis;
  }
  return out.join(' ');
}

export function validateNxNColorCounts(
  state: StickerColor[],
  n: number
): { valid: boolean; errors: string[]; colorCounts: Record<Face, number>; missingCount: number } {
  const expected = n * n;
  const colorCounts: Record<Face, number> = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };
  let missingCount = 0;
  for (const c of state) {
    if (c === 'X' || !c) missingCount++;
    else colorCounts[c]++;
  }
  const errors: string[] = [];
  if (missingCount > 0) {
    errors.push(`Còn ${missingCount} ô chưa tô màu.`);
  }
  for (const f of FACES) {
    if (colorCounts[f] !== expected) {
      errors.push(`Màu ${COLOR_META[f].nameVi} (${f}) có ${colorCounts[f]}/${expected} ô.`);
    }
  }
  return { valid: errors.length === 0, errors, colorCounts, missingCount };
}

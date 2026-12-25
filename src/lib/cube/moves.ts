import { Face, StickerColor, FACE_OFFSET } from './constants';

const FACE_CW_CYCLES: readonly [number, number, number, number][] = [
  [0, 2, 8, 6],
  [1, 5, 7, 3],
];

const ADJACENT_CW_CYCLES: Record<Face, readonly [number, number, number, number][]> = {
  U: [
    [18, 36, 45, 9],
    [19, 37, 46, 10],
    [20, 38, 47, 11],
  ],
  D: [
    [24, 15, 51, 42],
    [25, 16, 52, 43],
    [26, 17, 53, 44],
  ],
  R: [
    [20, 2, 51, 29],
    [23, 5, 48, 32],
    [26, 8, 45, 35],
  ],
  L: [
    [0, 18, 27, 53],
    [3, 21, 30, 50],
    [6, 24, 33, 47],
  ],
  F: [
    [6, 9, 29, 44],
    [7, 12, 28, 41],
    [8, 15, 27, 38],
  ],
  B: [
    [2, 36, 33, 17],
    [1, 39, 34, 14],
    [0, 42, 35, 11],
  ],
};

function applyCycleCW(state: StickerColor[], a: number, b: number, c: number, d: number) {
  const temp = state[d];
  state[d] = state[c];
  state[c] = state[b];
  state[b] = state[a];
  state[a] = temp;
}

export function applySingleQuarterMove(state: StickerColor[], face: Face): StickerColor[] {
  const next = state.slice();
  const base = FACE_OFFSET[face];
  for (const [a, b, c, d] of FACE_CW_CYCLES) {
    applyCycleCW(next, base + a, base + b, base + c, base + d);
  }
  for (const [a, b, c, d] of ADJACENT_CW_CYCLES[face]) {
    applyCycleCW(next, a, b, c, d);
  }
  return next;
}

export function parseMoves(alg: string): string[] {
  return alg
    .trim()
    .split(/\s+/)
    .filter((m) => /^[URFDLB](['2])?$/.test(m));
}

export function applyMove(state: StickerColor[], move: string): StickerColor[] {
  const face = move[0] as Face;
  const suffix = move.slice(1);
  let turns = 1;
  if (suffix === '2') turns = 2;
  else if (suffix === "'") turns = 3;

  let current = state;
  for (let i = 0; i < turns; i++) {
    current = applySingleQuarterMove(current, face);
  }
  return current;
}

export function applyMoves(state: StickerColor[], alg: string): StickerColor[] {
  const moves = parseMoves(alg);
  let current = state;
  for (const m of moves) {
    current = applyMove(current, m);
  }
  return current;
}

export function invertMove(move: string): string {
  if (move.endsWith("'")) return move.slice(0, -1);
  if (move.endsWith('2')) return move;
  return `${move}'`;
}

export function invertMoves(alg: string): string {
  const moves = parseMoves(alg);
  return moves.reverse().map(invertMove).join(' ');
}

const AXIS_OF_FACE: Record<Face, number> = {
  U: 0,
  D: 0,
  R: 1,
  L: 1,
  F: 2,
  B: 2,
};

export function generateRandomScramble(length = 20): string {
  const faces: Face[] = ['U', 'D', 'R', 'L', 'F', 'B'];
  const modifiers = ['', "'", '2'];
  const result: string[] = [];
  let prevFace: Face | null = null;
  let prevPrevFace: Face | null = null;

  for (let i = 0; i < length; i++) {
    const candidates = faces.filter((f) => {
      if (f === prevFace) return false;
      if (prevFace && prevPrevFace && AXIS_OF_FACE[f] === AXIS_OF_FACE[prevFace] && f === prevPrevFace) {
        return false;
      }
      return true;
    });
    const face = candidates[Math.floor(Math.random() * candidates.length)];
    const mod = modifiers[Math.floor(Math.random() * modifiers.length)];
    result.push(`${face}${mod}`);
    prevPrevFace = prevFace;
    prevFace = face;
  }
  return result.join(' ');
}

export function describeMoveVi(move: string): string {
  const faceNames: Record<Face, string> = {
    U: 'Mặt Trên (Trắng)',
    D: 'Mặt Dưới (Vàng)',
    F: 'Mặt Trước (Xanh lá)',
    B: 'Mặt Sau (Xanh dương)',
    R: 'Mặt Phải (Đỏ)',
    L: 'Mặt Trái (Cam)',
  };
  const face = move[0] as Face;
  const suffix = move.slice(1);
  const name = faceNames[face] ?? face;
  if (suffix === '2') return `Xoay ${name} 180° (2 lần)`;
  if (suffix === "'") return `Xoay ${name} ngược chiều kim đồng hồ 90°`;
  return `Xoay ${name} theo chiều kim đồng hồ 90°`;
}

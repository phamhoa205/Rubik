import { COLOR_META, FACES, Face, StickerColor } from '../cube/constants';
import { applyNxNMove, createSolvedNxN, invertNxNMove } from './nxn';

// 2x2x2 facelet order: U(0..3), R(4..7), F(8..11), D(12..15), L(16..19), B(20..23)
interface Corner2Def {
  id: number;
  name: string;
  indices: [number, number, number]; // [U/D, CW, CCW]
  colors: [Face, Face, Face];
}

const CORNERS_2X2: readonly Corner2Def[] = [
  { id: 0, name: 'ULB', indices: [0, 16, 21], colors: ['U', 'L', 'B'] },
  { id: 1, name: 'UBR', indices: [1, 20, 5], colors: ['U', 'B', 'R'] },
  { id: 2, name: 'URF', indices: [3, 4, 9], colors: ['U', 'R', 'F'] },
  { id: 3, name: 'UFL', indices: [2, 8, 17], colors: ['U', 'F', 'L'] },
  { id: 4, name: 'DFL', indices: [12, 19, 10], colors: ['D', 'L', 'F'] },
  { id: 5, name: 'DRF', indices: [13, 11, 6], colors: ['D', 'F', 'R'] },
  { id: 6, name: 'DBR', indices: [15, 7, 22], colors: ['D', 'R', 'B'] },
  { id: 7, name: 'DLB', indices: [14, 23, 18], colors: ['D', 'B', 'L'] },
];

const OPPOSITE: Record<Face, Face> = {
  U: 'D',
  D: 'U',
  R: 'L',
  L: 'R',
  F: 'B',
  B: 'F',
};

export interface Validation2x2Result {
  valid: boolean;
  errors: string[];
  colorCounts: Record<Face, number>;
  missingCount: number;
}

export function validate2x2(facelets: StickerColor[]): Validation2x2Result {
  const colorCounts: Record<Face, number> = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };
  let missingCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < 24; i++) {
    const c = facelets[i];
    if (c === 'X' || !c) missingCount++;
    else colorCounts[c]++;
  }

  if (missingCount > 0) errors.push(`Còn ${missingCount} ô chưa tô màu.`);
  for (const f of FACES) {
    if (colorCounts[f] !== 4) {
      errors.push(`Màu ${COLOR_META[f].nameVi} (${f}) có ${colorCounts[f]}/4 ô.`);
    }
  }
  if (errors.length > 0) return { valid: false, errors, colorCounts, missingCount };

  const seen = new Set<number>();
  let oriSum = 0;

  for (const slot of CORNERS_2X2) {
    const [i0, i1, i2] = slot.indices;
    const c0 = facelets[i0] as Face;
    const c1 = facelets[i1] as Face;
    const c2 = facelets[i2] as Face;

    let matched = -1;
    let ori = 0;
    for (const def of CORNERS_2X2) {
      const [d0, d1, d2] = def.colors;
      if (c0 === d0 && c1 === d1 && c2 === d2) {
        matched = def.id;
        ori = 0;
        break;
      }
      if (c0 === d2 && c1 === d0 && c2 === d1) {
        matched = def.id;
        ori = 1;
        break;
      }
      if (c0 === d1 && c1 === d2 && c2 === d0) {
        matched = def.id;
        ori = 2;
        break;
      }
    }

    if (matched === -1) {
      errors.push(`Góc tại vị trí ${slot.name} có bộ 3 màu không hợp lệ.`);
    } else if (seen.has(matched)) {
      errors.push(`Viên góc ${CORNERS_2X2[matched].name} bị lặp lại.`);
    } else {
      seen.add(matched);
      oriSum += ori;
    }
  }

  if (errors.length === 0 && oriSum % 3 !== 0) {
    errors.push('Tổng góc xoay không chia hết cho 3 (Corner Twist Parity lỗi).');
  }

  return { valid: errors.length === 0, errors, colorCounts, missingCount };
}

/**
 * Normalizes a 2x2 facelet array by mapping whatever corner sits in DLB (slot 7)
 * to be the reference [D, B, L] colors, so {U, R, F} moves can solve it cleanly.
 */
function normalize2x2(facelets: StickerColor[]): StickerColor[] {
  const dColor = facelets[14] as Face;
  const bColor = facelets[23] as Face;
  const lColor = facelets[18] as Face;

  const map: Record<Face, Face> = {
    [dColor]: 'D',
    [OPPOSITE[dColor]]: 'U',
    [bColor]: 'B',
    [OPPOSITE[bColor]]: 'F',
    [lColor]: 'L',
    [OPPOSITE[lColor]]: 'R',
  } as Record<Face, Face>;

  return facelets.map((c) => (c === 'X' ? 'X' : map[c]));
}

const MOVES_2X2 = ['U', "U'", 'U2', 'R', "R'", 'R2', 'F', "F'", 'F2'] as const;

/**
 * Exact optimal 2x2x2 solver using Meet-in-the-Middle Bidirectional BFS over {U, R, F}.
 * Solves ANY valid 2x2 state in <= 11 moves HTM in ~10-40ms.
 */
export function solve2x2(facelets: StickerColor[]): string {
  const val = validate2x2(facelets);
  if (!val.valid) {
    throw new Error(val.errors[0] || 'Trạng thái 2×2 không hợp lệ.');
  }

  const start = normalize2x2(facelets);
  const goal = createSolvedNxN(2);
  const startKey = start.join('');
  const goalKey = goal.join('');

  if (startKey === goalKey) return '';

  // Forward frontier (depth <= 6) and Backward frontier (depth <= 5)
  const fwd = new Map<string, string>();
  const bwd = new Map<string, string>();
  fwd.set(startKey, '');
  bwd.set(goalKey, '');

  let fwdQueue: { state: StickerColor[]; key: string; path: string; lastFace: string }[] = [
    { state: start, key: startKey, path: '', lastFace: '' },
  ];
  let bwdQueue: { state: StickerColor[]; key: string; path: string; lastFace: string }[] = [
    { state: goal, key: goalKey, path: '', lastFace: '' },
  ];

  const combine = (fwdPath: string, bwdPath: string): string => {
    const fMoves = fwdPath ? fwdPath.split(' ') : [];
    const bMoves = bwdPath ? bwdPath.split(' ').reverse().map(invertNxNMove) : [];
    return [...fMoves, ...bMoves].join(' ');
  };

  for (let depth = 0; depth < 10; depth++) {
    // Expand smaller frontier first for maximum speed
    if (fwdQueue.length <= bwdQueue.length) {
      const nextQueue: typeof fwdQueue = [];
      for (const node of fwdQueue) {
        for (const m of MOVES_2X2) {
          if (m[0] === node.lastFace) continue;
          const nextState = applyNxNMove(node.state, 2, m);
          const nextKey = nextState.join('');
          if (fwd.has(nextKey)) continue;
          const nextPath = node.path ? `${node.path} ${m}` : m;
          if (bwd.has(nextKey)) {
            return combine(nextPath, bwd.get(nextKey)!);
          }
          fwd.set(nextKey, nextPath);
          nextQueue.push({ state: nextState, key: nextKey, path: nextPath, lastFace: m[0] });
        }
      }
      fwdQueue = nextQueue;
    } else {
      const nextQueue: typeof bwdQueue = [];
      for (const node of bwdQueue) {
        for (const m of MOVES_2X2) {
          if (m[0] === node.lastFace) continue;
          const nextState = applyNxNMove(node.state, 2, m);
          const nextKey = nextState.join('');
          if (bwd.has(nextKey)) continue;
          const nextPath = node.path ? `${node.path} ${m}` : m;
          if (fwd.has(nextKey)) {
            return combine(fwd.get(nextKey)!, nextPath);
          }
          bwd.set(nextKey, nextPath);
          nextQueue.push({ state: nextState, key: nextKey, path: nextPath, lastFace: m[0] });
        }
      }
      bwdQueue = nextQueue;
    }
  }

  // Final depth-6 expansion on whichever side hasn't reached depth 6
  const expandOne = (
    queue: typeof fwdQueue,
    ownMap: Map<string, string>,
    otherMap: Map<string, string>,
    isForward: boolean
  ): string | null => {
    for (const node of queue) {
      for (const m of MOVES_2X2) {
        if (m[0] === node.lastFace) continue;
        const nextState = applyNxNMove(node.state, 2, m);
        const nextKey = nextState.join('');
        if (ownMap.has(nextKey)) continue;
        const nextPath = node.path ? `${node.path} ${m}` : m;
        if (otherMap.has(nextKey)) {
          return isForward
            ? combine(nextPath, otherMap.get(nextKey)!)
            : combine(otherMap.get(nextKey)!, nextPath);
        }
      }
    }
    return null;
  };

  const found =
    expandOne(fwdQueue, fwd, bwd, true) ?? expandOne(bwdQueue, bwd, fwd, false);
  if (found !== null) return found;

  throw new Error('Không tìm thấy lời giải cho trạng thái 2×2 này.');
}

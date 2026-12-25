export interface SkewbState {
  /** 6 centers: 0:U, 1:R, 2:F, 3:D, 4:L, 5:B */
  centers: [number, number, number, number, number, number];
  /** 4 axis corners (tetrahedron A: UBL, DRB, DLF, URF) */
  axisOri: [number, number, number, number];
  /** 4 free corners (tetrahedron B: UFL, UBR, DRF, DBL) */
  freePerm: [number, number, number, number];
  freeOri: [number, number, number, number];
}

export function createSolvedSkewb(): SkewbState {
  return {
    centers: [0, 1, 2, 3, 4, 5],
    axisOri: [0, 0, 0, 0],
    freePerm: [0, 1, 2, 3],
    freeOri: [0, 0, 0, 0],
  };
}

export function isSolvedSkewb(s: SkewbState): boolean {
  return (
    s.centers.every((v, i) => v === i) &&
    s.axisOri.every((v) => v === 0) &&
    s.freePerm.every((v, i) => v === i) &&
    s.freeOri.every((v) => v === 0)
  );
}

// WCA Skewb FCN 4 axes: U (UBL), R (DRB), L (DLF), B (URF)
const SKEWB_DEFS: Record<
  'U' | 'R' | 'L' | 'B',
  {
    axisIdx: number;
    centerCycle: [number, number, number];
    cornerCycle: [number, number, number];
    cornerTwist: [number, number, number];
  }
> = {
  U: { axisIdx: 0, centerCycle: [0, 5, 4], cornerCycle: [0, 1, 3], cornerTwist: [1, 2, 0] },
  R: { axisIdx: 1, centerCycle: [3, 1, 5], cornerCycle: [1, 2, 3], cornerTwist: [2, 1, 0] },
  L: { axisIdx: 2, centerCycle: [3, 4, 2], cornerCycle: [0, 3, 2], cornerTwist: [1, 0, 2] },
  B: { axisIdx: 3, centerCycle: [0, 2, 1], cornerCycle: [0, 2, 1], cornerTwist: [0, 1, 2] },
};

function applySkewbCW(s: SkewbState, face: 'U' | 'R' | 'L' | 'B'): SkewbState {
  const def = SKEWB_DEFS[face];
  const centers = [...s.centers] as SkewbState['centers'];
  const axisOri = [...s.axisOri] as SkewbState['axisOri'];
  const freePerm = [...s.freePerm] as SkewbState['freePerm'];
  const freeOri = [...s.freeOri] as SkewbState['freeOri'];

  axisOri[def.axisIdx] = (axisOri[def.axisIdx] + 1) % 3;

  const [ca, cb, cc] = def.centerCycle;
  centers[cb] = s.centers[ca];
  centers[cc] = s.centers[cb];
  centers[ca] = s.centers[cc];

  const [ka, kb, kc] = def.cornerCycle;
  const [ta, tb, tc] = def.cornerTwist;
  freePerm[kb] = s.freePerm[ka];
  freeOri[kb] = (s.freeOri[ka] + ta) % 3;
  freePerm[kc] = s.freePerm[kb];
  freeOri[kc] = (s.freeOri[kb] + tb) % 3;
  freePerm[ka] = s.freePerm[kc];
  freeOri[ka] = (s.freeOri[kc] + tc) % 3;

  return { centers, axisOri, freePerm, freeOri };
}

export function applySkewbMove(s: SkewbState, move: string): SkewbState {
  const m = move.trim();
  const base = m[0];
  if (base !== 'U' && base !== 'R' && base !== 'L' && base !== 'B') return s;
  const turns = m.endsWith("'") ? 2 : 1;
  let curr = s;
  for (let t = 0; t < turns; t++) curr = applySkewbCW(curr, base);
  return curr;
}

export function parseSkewbMoves(alg: string): string[] {
  return alg
    .trim()
    .split(/\s+/)
    .filter((t) => /^[URLB]'?$/.test(t));
}

export function applySkewbMoves(s: SkewbState, alg: string): SkewbState {
  let curr = s;
  for (const m of parseSkewbMoves(alg)) curr = applySkewbMove(curr, m);
  return curr;
}

export function invertSkewbMove(m: string): string {
  return m.endsWith("'") ? m.slice(0, -1) : `${m}'`;
}

export function invertSkewbMoves(alg: string): string {
  return parseSkewbMoves(alg).reverse().map(invertSkewbMove).join(' ');
}

export function generateSkewbScramble(): string {
  const axes = ['U', 'R', 'L', 'B'] as const;
  const out: string[] = [];
  let prev = '';
  for (let i = 0; i < 11; i++) {
    const cands = axes.filter((a) => a !== prev);
    const a = cands[Math.floor(Math.random() * cands.length)];
    out.push(Math.random() < 0.5 ? a : `${a}'`);
    prev = a;
  }
  return out.join(' ');
}

const SKEWB_TOKENS = ['U', "U'", 'R', "R'", 'L', "L'", 'B', "B'"] as const;

function skewbKey(s: SkewbState): string {
  return `${s.centers.join('')}|${s.axisOri.join('')}|${s.freePerm.join('')}|${s.freeOri.join('')}`;
}

/**
 * Exact optimal Skewb solver (Bidirectional BFS, <= 11 moves).
 */
export function solveSkewb(state: SkewbState): string {
  const goal = createSolvedSkewb();
  const startKey = skewbKey(state);
  const goalKey = skewbKey(goal);
  if (startKey === goalKey) return '';

  const fwd = new Map<string, string>([[startKey, '']]);
  const bwd = new Map<string, string>([[goalKey, '']]);
  let fwdQ: { s: SkewbState; path: string; last: string }[] = [{ s: state, path: '', last: '' }];
  let bwdQ: { s: SkewbState; path: string; last: string }[] = [{ s: goal, path: '', last: '' }];

  const combine = (fp: string, bp: string) => {
    const fm = fp ? fp.split(' ') : [];
    const bm = bp ? bp.split(' ').reverse().map(invertSkewbMove) : [];
    return [...fm, ...bm].join(' ');
  };

  for (let d = 0; d < 11; d++) {
    if (fwdQ.length <= bwdQ.length) {
      const nextQ: typeof fwdQ = [];
      for (const node of fwdQ) {
        for (const m of SKEWB_TOKENS) {
          if (m[0] === node.last) continue;
          const ns = applySkewbMove(node.s, m);
          const nk = skewbKey(ns);
          if (fwd.has(nk)) continue;
          const np = node.path ? `${node.path} ${m}` : m;
          if (bwd.has(nk)) return combine(np, bwd.get(nk)!);
          fwd.set(nk, np);
          nextQ.push({ s: ns, path: np, last: m[0] });
        }
      }
      fwdQ = nextQ;
    } else {
      const nextQ: typeof bwdQ = [];
      for (const node of bwdQ) {
        for (const m of SKEWB_TOKENS) {
          if (m[0] === node.last) continue;
          const ns = applySkewbMove(node.s, m);
          const nk = skewbKey(ns);
          if (bwd.has(nk)) continue;
          const np = node.path ? `${node.path} ${m}` : m;
          if (fwd.has(nk)) return combine(fwd.get(nk)!, np);
          bwd.set(nk, np);
          nextQ.push({ s: ns, path: np, last: m[0] });
        }
      }
      bwdQ = nextQ;
    }
  }

  throw new Error('Không tìm thấy lời giải Skewb.');
}

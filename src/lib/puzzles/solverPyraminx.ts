export interface PyraminxState {
  /** 4 tips: [U, L, R, B] each in {0, 1, 2} */
  tips: [number, number, number, number];
  /** 4 axial centers: [U, L, R, B] each in {0, 1, 2} */
  centers: [number, number, number, number];
  /** 6 edges: 0:UL, 1:UR, 2:UB, 3:LR, 4:RB, 5:BL */
  edgePerm: [number, number, number, number, number, number];
  edgeOri: [number, number, number, number, number, number];
}

export function createSolvedPyraminx(): PyraminxState {
  return {
    tips: [0, 0, 0, 0],
    centers: [0, 0, 0, 0],
    edgePerm: [0, 1, 2, 3, 4, 5],
    edgeOri: [0, 0, 0, 0, 0, 0],
  };
}

export function isSolvedPyraminx(s: PyraminxState): boolean {
  return (
    s.tips.every((v) => v === 0) &&
    s.centers.every((v) => v === 0) &&
    s.edgePerm.every((v, i) => v === i) &&
    s.edgeOri.every((v) => v === 0)
  );
}

const LAYER_MOVES: Record<
  'U' | 'L' | 'R' | 'B',
  { axis: number; cycle: [number, number, number]; flips: [number, number, number] }
> = {
  U: { axis: 0, cycle: [0, 2, 1], flips: [0, 0, 0] },
  L: { axis: 1, cycle: [0, 3, 5], flips: [1, 0, 1] },
  R: { axis: 2, cycle: [1, 4, 3], flips: [1, 0, 1] },
  B: { axis: 3, cycle: [2, 5, 4], flips: [1, 0, 1] },
};

const TIP_INDEX: Record<'u' | 'l' | 'r' | 'b', number> = {
  u: 0,
  l: 1,
  r: 2,
  b: 3,
};

function applySingleLayerCW(s: PyraminxState, face: 'U' | 'L' | 'R' | 'B'): PyraminxState {
  const def = LAYER_MOVES[face];
  const tips = [...s.tips] as PyraminxState['tips'];
  const centers = [...s.centers] as PyraminxState['centers'];
  const edgePerm = [...s.edgePerm] as PyraminxState['edgePerm'];
  const edgeOri = [...s.edgeOri] as PyraminxState['edgeOri'];

  // Turning a layer also rotates its tip
  tips[def.axis] = (tips[def.axis] + 1) % 3;
  centers[def.axis] = (centers[def.axis] + 1) % 3;

  const [a, b, c] = def.cycle;
  const [fa, fb, fc] = def.flips;
  // a -> b -> c -> a
  const pA = s.edgePerm[a];
  const pB = s.edgePerm[b];
  const pC = s.edgePerm[c];
  const oA = s.edgeOri[a];
  const oB = s.edgeOri[b];
  const oC = s.edgeOri[c];

  edgePerm[b] = pA;
  edgeOri[b] = (oA ^ fa) as number;
  edgePerm[c] = pB;
  edgeOri[c] = (oB ^ fb) as number;
  edgePerm[a] = pC;
  edgeOri[a] = (oC ^ fc) as number;

  return { tips, centers, edgePerm, edgeOri };
}

export function applyPyraminxMove(s: PyraminxState, move: string): PyraminxState {
  const m = move.trim();
  if (!m) return s;
  const base = m[0];
  const turns = m.endsWith("'") ? 2 : 1;

  if (base === 'u' || base === 'l' || base === 'r' || base === 'b') {
    const tips = [...s.tips] as PyraminxState['tips'];
    const idx = TIP_INDEX[base];
    tips[idx] = (tips[idx] + turns) % 3;
    return { ...s, tips };
  }

  if (base === 'U' || base === 'L' || base === 'R' || base === 'B') {
    let curr = s;
    for (let t = 0; t < turns; t++) {
      curr = applySingleLayerCW(curr, base);
    }
    return curr;
  }

  return s;
}

export function parsePyraminxMoves(alg: string): string[] {
  return alg
    .trim()
    .split(/\s+/)
    .filter((t) => /^[ULRBulrb]'?$/.test(t));
}

export function applyPyraminxMoves(s: PyraminxState, alg: string): PyraminxState {
  let curr = s;
  for (const m of parsePyraminxMoves(alg)) {
    curr = applyPyraminxMove(curr, m);
  }
  return curr;
}

export function invertPyraminxMove(m: string): string {
  return m.endsWith("'") ? m.slice(0, -1) : `${m}'`;
}

export function invertPyraminxMoves(alg: string): string {
  return parsePyraminxMoves(alg).reverse().map(invertPyraminxMove).join(' ');
}

export function generatePyraminxScramble(): string {
  const faces = ['U', 'L', 'R', 'B'] as const;
  const tips = ['u', 'l', 'r', 'b'] as const;
  const out: string[] = [];
  let prev = '';
  for (let i = 0; i < 11; i++) {
    const cands = faces.filter((f) => f !== prev);
    const f = cands[Math.floor(Math.random() * cands.length)];
    out.push(Math.random() < 0.5 ? f : `${f}'`);
    prev = f;
  }
  for (const t of tips) {
    const r = Math.floor(Math.random() * 3);
    if (r === 1) out.push(t);
    else if (r === 2) out.push(`${t}'`);
  }
  return out.join(' ');
}

function coreKey(s: PyraminxState): string {
  return `${s.centers.join('')}|${s.edgePerm.join('')}|${s.edgeOri.join('')}`;
}

const PYRA_LAYER_TOKENS = ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'"] as const;

/**
 * Exact optimal Pyraminx solver (Bidirectional BFS on centers + edges, then independent tips).
 */
export function solvePyraminx(state: PyraminxState): string {
  const goal = createSolvedPyraminx();
  const startKey = coreKey(state);
  const goalKey = coreKey(goal);

  let coreMoves: string[] = [];

  if (startKey !== goalKey) {
    const fwd = new Map<string, string>();
    const bwd = new Map<string, string>();
    fwd.set(startKey, '');
    bwd.set(goalKey, '');

    let fwdQ: { s: PyraminxState; path: string; last: string }[] = [{ s: state, path: '', last: '' }];
    let bwdQ: { s: PyraminxState; path: string; last: string }[] = [{ s: goal, path: '', last: '' }];

    const combine = (fp: string, bp: string) => {
      const fm = fp ? fp.split(' ') : [];
      const bm = bp ? bp.split(' ').reverse().map(invertPyraminxMove) : [];
      return [...fm, ...bm];
    };

    let solvedCore: string[] | null = null;
    for (let d = 0; d < 11 && !solvedCore; d++) {
      if (fwdQ.length <= bwdQ.length) {
        const nextQ: typeof fwdQ = [];
        for (const node of fwdQ) {
          for (const m of PYRA_LAYER_TOKENS) {
            if (m[0] === node.last) continue;
            const ns = applyPyraminxMove(node.s, m);
            const nk = coreKey(ns);
            if (fwd.has(nk)) continue;
            const np = node.path ? `${node.path} ${m}` : m;
            if (bwd.has(nk)) {
              solvedCore = combine(np, bwd.get(nk)!);
              break;
            }
            fwd.set(nk, np);
            nextQ.push({ s: ns, path: np, last: m[0] });
          }
          if (solvedCore) break;
        }
        fwdQ = nextQ;
      } else {
        const nextQ: typeof bwdQ = [];
        for (const node of bwdQ) {
          for (const m of PYRA_LAYER_TOKENS) {
            if (m[0] === node.last) continue;
            const ns = applyPyraminxMove(node.s, m);
            const nk = coreKey(ns);
            if (bwd.has(nk)) continue;
            const np = node.path ? `${node.path} ${m}` : m;
            if (fwd.has(nk)) {
              solvedCore = combine(fwd.get(nk)!, np);
              break;
            }
            bwd.set(nk, np);
            nextQ.push({ s: ns, path: np, last: m[0] });
          }
          if (solvedCore) break;
        }
        bwdQ = nextQ;
      }
    }

    if (!solvedCore) {
      throw new Error('Không tìm thấy lời giải Pyraminx.');
    }
    coreMoves = solvedCore;
  }

  // Apply coreMoves to see remaining tip twists
  const afterCore = applyPyraminxMoves(state, coreMoves.join(' '));
  const tipLetters = ['u', 'l', 'r', 'b'] as const;
  const tipMoves: string[] = [];
  for (let i = 0; i < 4; i++) {
    if (afterCore.tips[i] === 1) tipMoves.push(`${tipLetters[i]}'`);
    else if (afterCore.tips[i] === 2) tipMoves.push(tipLetters[i]);
  }

  return [...coreMoves, ...tipMoves].join(' ');
}

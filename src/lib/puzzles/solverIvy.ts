export interface IvyState {
  /** 6 center petals: 0:U, 1:R, 2:F, 3:D, 4:L, 5:B */
  centers: [number, number, number, number, number, number];
  /** 4 rotating corners: 0:R(URF), 1:U(UBL), 2:L(DFL), 3:B(DBR) */
  corners: [number, number, number, number];
}

export function createSolvedIvy(): IvyState {
  return {
    centers: [0, 1, 2, 3, 4, 5],
    corners: [0, 0, 0, 0],
  };
}

export function isSolvedIvy(s: IvyState): boolean {
  return (
    s.centers.every((v, i) => v === i) &&
    s.corners.every((v) => v === 0)
  );
}

const IVY_MOVE_DEFS: Record<'R' | 'U' | 'L' | 'B', { corner: number; cycle: [number, number, number] }> = {
  R: { corner: 0, cycle: [0, 1, 2] }, // U -> R -> F -> U
  U: { corner: 1, cycle: [0, 4, 5] }, // U -> L -> B -> U
  L: { corner: 2, cycle: [3, 4, 2] }, // D -> L -> F -> D
  B: { corner: 3, cycle: [3, 5, 1] }, // D -> B -> R -> D
};

function applyIvyCW(s: IvyState, face: 'R' | 'U' | 'L' | 'B'): IvyState {
  const def = IVY_MOVE_DEFS[face];
  const centers = [...s.centers] as IvyState['centers'];
  const corners = [...s.corners] as IvyState['corners'];
  corners[def.corner] = (corners[def.corner] + 1) % 3;
  const [a, b, c] = def.cycle;
  centers[b] = s.centers[a];
  centers[c] = s.centers[b];
  centers[a] = s.centers[c];
  return { centers, corners };
}

export function applyIvyMove(s: IvyState, move: string): IvyState {
  const m = move.trim();
  const base = m[0];
  if (base !== 'R' && base !== 'U' && base !== 'L' && base !== 'B') return s;
  const turns = m.endsWith("'") ? 2 : 1;
  let curr = s;
  for (let t = 0; t < turns; t++) curr = applyIvyCW(curr, base);
  return curr;
}

export function parseIvyMoves(alg: string): string[] {
  return alg
    .trim()
    .split(/\s+/)
    .filter((t) => /^[RULB]'?$/.test(t));
}

export function applyIvyMoves(s: IvyState, alg: string): IvyState {
  let curr = s;
  for (const m of parseIvyMoves(alg)) curr = applyIvyMove(curr, m);
  return curr;
}

export function invertIvyMove(m: string): string {
  return m.endsWith("'") ? m.slice(0, -1) : `${m}'`;
}

export function invertIvyMoves(alg: string): string {
  return parseIvyMoves(alg).reverse().map(invertIvyMove).join(' ');
}

export function generateIvyScramble(): string {
  const axes = ['R', 'U', 'L', 'B'] as const;
  const out: string[] = [];
  let prev = '';
  for (let i = 0; i < 9; i++) {
    const cands = axes.filter((a) => a !== prev);
    const a = cands[Math.floor(Math.random() * cands.length)];
    out.push(Math.random() < 0.5 ? a : `${a}'`);
    prev = a;
  }
  return out.join(' ');
}

const IVY_TOKENS = ['R', "R'", 'U', "U'", 'L', "L'", 'B', "B'"] as const;

function ivyKey(s: IvyState): string {
  return `${s.centers.join('')}|${s.corners.join('')}`;
}

/**
 * Exact optimal Ivy Cube solver (<= 8 moves, solves in < 2ms).
 */
export function solveIvy(state: IvyState): string {
  const goal = createSolvedIvy();
  const startKey = ivyKey(state);
  const goalKey = ivyKey(goal);
  if (startKey === goalKey) return '';

  const fwd = new Map<string, string>([[startKey, '']]);
  const bwd = new Map<string, string>([[goalKey, '']]);
  let fwdQ: { s: IvyState; path: string; last: string }[] = [{ s: state, path: '', last: '' }];
  let bwdQ: { s: IvyState; path: string; last: string }[] = [{ s: goal, path: '', last: '' }];

  const combine = (fp: string, bp: string) => {
    const fm = fp ? fp.split(' ') : [];
    const bm = bp ? bp.split(' ').reverse().map(invertIvyMove) : [];
    return [...fm, ...bm].join(' ');
  };

  for (let d = 0; d < 9; d++) {
    if (fwdQ.length <= bwdQ.length) {
      const nextQ: typeof fwdQ = [];
      for (const node of fwdQ) {
        for (const m of IVY_TOKENS) {
          if (m[0] === node.last) continue;
          const ns = applyIvyMove(node.s, m);
          const nk = ivyKey(ns);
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
        for (const m of IVY_TOKENS) {
          if (m[0] === node.last) continue;
          const ns = applyIvyMove(node.s, m);
          const nk = ivyKey(ns);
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

  throw new Error('Không tìm thấy lời giải Ivy Cube.');
}

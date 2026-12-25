import { CORNERS, EDGES, StickerColor } from './constants';
import { validateCube } from './validator';

export interface BldTarget {
  pieceId: number;
  ori: number;
  notation: string;
  speffz: string;
  isCycleBreak: boolean;
  isCycleClose: boolean;
  cycleIndex: number;
}

export interface FlippedEdgeInfo {
  pieceId: number;
  name: string;
  notations: [string, string];
  speffz: [string, string];
}

export interface TwistedCornerInfo {
  pieceId: number;
  name: string;
  /** 1 = CW (+1), 2 = CCW (+2) */
  direction: 'CW' | 'CCW';
  /** Two OP shoots to fix this corner in place */
  opShootsNotation: [string, string];
  opShootsSpeffz: [string, string];
}

export interface BldEdgeTrace {
  bufferId: number;
  bufferNotation: string;
  bufferSpeffz: string;
  targets: BldTarget[];
  solvedEdges: string[];
  flippedEdges: FlippedEdgeInfo[];
  targetCount: number;
  isOdd: boolean;
}

export interface BldCornerTrace {
  bufferId: number;
  bufferNotation: string;
  bufferSpeffz: string;
  targets: BldTarget[];
  solvedCorners: string[];
  twistedCorners: TwistedCornerInfo[];
  targetCount: number;
  isOdd: boolean;
}

export interface BldAnalysis {
  valid: boolean;
  errors: string[];
  edges: BldEdgeTrace | null;
  corners: BldCornerTrace | null;
  hasParity: boolean;
}

export const DEFAULT_EDGE_BUFFER_ID = 1; // UR (White-Red), Speffz B
export const DEFAULT_CORNER_BUFFER_ID = 0; // ULB (White-Orange-Blue), Speffz A

export const PARITY_ALGS = [
  {
    name: 'PLL Ra (Chuẩn Old Pochmann)',
    alg: "L U2 L' U2 L F' L' U' L U L F L2",
    note: 'Thực hiện sau khi xong toàn bộ cạnh và trước khi xoay góc (với buffer cạnh UR, buffer góc ULB).',
  },
  {
    name: 'PLL Ra (Biến thể tay phải)',
    alg: "R U' R' U' R U R D R' U' R D' R' U2 R' U'",
    note: 'Biến thể thuận tay phải (RUD), cùng tác dụng xử lý Parity.',
  },
];

export function traceEdges(
  edgePerm: number[],
  edgeOri: number[],
  bufferId = DEFAULT_EDGE_BUFFER_ID
): BldEdgeTrace {
  const solvedEdges: string[] = [];
  const flippedEdges: FlippedEdgeInfo[] = [];
  const visited = new Array(12).fill(false);

  visited[bufferId] = true;

  for (let i = 0; i < 12; i++) {
    if (i === bufferId) continue;
    if (edgePerm[i] === i) {
      if (edgeOri[i] === 0) {
        solvedEdges.push(EDGES[i].name);
      } else {
        flippedEdges.push({
          pieceId: i,
          name: EDGES[i].name,
          notations: EDGES[i].notations,
          speffz: EDGES[i].speffz,
        });
      }
      visited[i] = true;
    }
  }

  const targets: BldTarget[] = [];
  let cycleIndex = 0;

  // 1. Trace starting from buffer if buffer does not hold buffer piece
  if (edgePerm[bufferId] !== bufferId) {
    let currSlot = bufferId;
    let currOri = 0;

    while (true) {
      const nextPiece = edgePerm[currSlot];
      const nextOri = (currOri + edgeOri[currSlot]) % 2;

      if (nextPiece === bufferId) {
        break;
      }

      targets.push({
        pieceId: nextPiece,
        ori: nextOri,
        notation: EDGES[nextPiece].notations[nextOri],
        speffz: EDGES[nextPiece].speffz[nextOri],
        isCycleBreak: false,
        isCycleClose: false,
        cycleIndex,
      });

      visited[nextPiece] = true;
      currSlot = nextPiece;
      currOri = nextOri;
    }
    cycleIndex++;
  }

  // 2. Cycle breaks for remaining unvisited unsolved edges
  for (let startSlot = 0; startSlot < 12; startSlot++) {
    if (visited[startSlot]) continue;

    // Shoot to primary sticker of startSlot to break into this cycle
    targets.push({
      pieceId: startSlot,
      ori: 0,
      notation: EDGES[startSlot].notations[0],
      speffz: EDGES[startSlot].speffz[0],
      isCycleBreak: true,
      isCycleClose: false,
      cycleIndex,
    });
    visited[startSlot] = true;

    let currSlot = startSlot;
    let currOri = 0;

    while (true) {
      const nextPiece = edgePerm[currSlot];
      const nextOri = (currOri + edgeOri[currSlot]) % 2;

      const isClose = nextPiece === startSlot;
      targets.push({
        pieceId: nextPiece,
        ori: nextOri,
        notation: EDGES[nextPiece].notations[nextOri],
        speffz: EDGES[nextPiece].speffz[nextOri],
        isCycleBreak: false,
        isCycleClose: isClose,
        cycleIndex,
      });

      visited[nextPiece] = true;
      if (isClose) {
        break;
      }
      currSlot = nextPiece;
      currOri = nextOri;
    }
    cycleIndex++;
  }

  return {
    bufferId,
    bufferNotation: EDGES[bufferId].notations[0],
    bufferSpeffz: EDGES[bufferId].speffz[0],
    targets,
    solvedEdges,
    flippedEdges,
    targetCount: targets.length,
    isOdd: targets.length % 2 === 1,
  };
}

export function traceCorners(
  cornerPerm: number[],
  cornerOri: number[],
  bufferId = DEFAULT_CORNER_BUFFER_ID
): BldCornerTrace {
  const solvedCorners: string[] = [];
  const twistedCorners: TwistedCornerInfo[] = [];
  const visited = new Array(8).fill(false);

  visited[bufferId] = true;

  for (let i = 0; i < 8; i++) {
    if (i === bufferId) continue;
    if (cornerPerm[i] === i) {
      if (cornerOri[i] === 0) {
        solvedCorners.push(CORNERS[i].name);
      } else {
        // ori = 1 (CW twist): sticker 0 has d2 (belongs at 2), so shooting 0 -> 2 fixes it
        // ori = 2 (CCW twist): sticker 0 has d1 (belongs at 1), so shooting 0 -> 1 fixes it
        const secondOri = cornerOri[i] === 1 ? 2 : 1;
        twistedCorners.push({
          pieceId: i,
          name: CORNERS[i].name,
          direction: cornerOri[i] === 1 ? 'CW' : 'CCW',
          opShootsNotation: [CORNERS[i].notations[0], CORNERS[i].notations[secondOri]],
          opShootsSpeffz: [CORNERS[i].speffz[0], CORNERS[i].speffz[secondOri]],
        });
      }
      visited[i] = true;
    }
  }

  const targets: BldTarget[] = [];
  let cycleIndex = 0;

  // 1. Trace starting from buffer
  if (cornerPerm[bufferId] !== bufferId) {
    let currSlot = bufferId;
    let currOri = 0;

    while (true) {
      const nextPiece = cornerPerm[currSlot];
      const nextOri = (currOri - cornerOri[currSlot] + 3) % 3;

      if (nextPiece === bufferId) {
        break;
      }

      targets.push({
        pieceId: nextPiece,
        ori: nextOri,
        notation: CORNERS[nextPiece].notations[nextOri],
        speffz: CORNERS[nextPiece].speffz[nextOri],
        isCycleBreak: false,
        isCycleClose: false,
        cycleIndex,
      });

      visited[nextPiece] = true;
      currSlot = nextPiece;
      currOri = nextOri;
    }
    cycleIndex++;
  }

  // 2. Cycle breaks for remaining unvisited unsolved corners
  for (let startSlot = 0; startSlot < 8; startSlot++) {
    if (visited[startSlot]) continue;

    targets.push({
      pieceId: startSlot,
      ori: 0,
      notation: CORNERS[startSlot].notations[0],
      speffz: CORNERS[startSlot].speffz[0],
      isCycleBreak: true,
      isCycleClose: false,
      cycleIndex,
    });
    visited[startSlot] = true;

    let currSlot = startSlot;
    let currOri = 0;

    while (true) {
      const nextPiece = cornerPerm[currSlot];
      const nextOri = (currOri - cornerOri[currSlot] + 3) % 3;

      const isClose = nextPiece === startSlot;
      targets.push({
        pieceId: nextPiece,
        ori: nextOri,
        notation: CORNERS[nextPiece].notations[nextOri],
        speffz: CORNERS[nextPiece].speffz[nextOri],
        isCycleBreak: false,
        isCycleClose: isClose,
        cycleIndex,
      });

      visited[nextPiece] = true;
      if (isClose) {
        break;
      }
      currSlot = nextPiece;
      currOri = nextOri;
    }
    cycleIndex++;
  }

  return {
    bufferId,
    bufferNotation: CORNERS[bufferId].notations[0],
    bufferSpeffz: CORNERS[bufferId].speffz[0],
    targets,
    solvedCorners,
    twistedCorners,
    targetCount: targets.length,
    isOdd: targets.length % 2 === 1,
  };
}

export function analyze3BLD(
  facelets: StickerColor[],
  edgeBufferId = DEFAULT_EDGE_BUFFER_ID,
  cornerBufferId = DEFAULT_CORNER_BUFFER_ID
): BldAnalysis {
  const validation = validateCube(facelets);
  if (!validation.valid || !validation.edgePerm || !validation.edgeOri || !validation.cornerPerm || !validation.cornerOri) {
    return {
      valid: false,
      errors: validation.errors,
      edges: null,
      corners: null,
      hasParity: false,
    };
  }

  const edges = traceEdges(validation.edgePerm, validation.edgeOri, edgeBufferId);
  const corners = traceCorners(validation.cornerPerm, validation.cornerOri, cornerBufferId);

  return {
    valid: true,
    errors: [],
    edges,
    corners,
    hasParity: edges.isOdd || corners.isOdd,
  };
}

export interface PracticeCheckResult {
  status: 'exact' | 'valid_alternative' | 'mismatch';
  summary: string;
  parsedTokens: { raw: string; notation: string; speffz: string; valid: boolean }[];
  details: string[];
}

function resolveEdgeToken(token: string): { pieceId: number; ori: number; notation: string; speffz: string } | null {
  const clean = token.toUpperCase();
  for (const e of EDGES) {
    for (let ori = 0; ori < 2; ori++) {
      if (e.notations[ori] === clean || e.speffz[ori] === clean) {
        return { pieceId: e.id, ori, notation: e.notations[ori], speffz: e.speffz[ori] };
      }
    }
  }
  return null;
}

function resolveCornerToken(token: string): { pieceId: number; ori: number; notation: string; speffz: string } | null {
  const clean = token.toUpperCase();
  for (const c of CORNERS) {
    for (let ori = 0; ori < 3; ori++) {
      if (c.notations[ori] === clean || c.speffz[ori] === clean) {
        return { pieceId: c.id, ori, notation: c.notations[ori], speffz: c.speffz[ori] };
      }
    }
  }
  return null;
}

function tokenizePracticeInput(raw: string, mode: 'edges' | 'corners', format: 'auto' | 'notation' | 'speffz'): string[] {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return [];

  // Split by spaces, commas, hyphens, arrows, slashes
  const parts = trimmed.split(/[\s,\-→>/|]+/).filter(Boolean);

  // If user typed continuous Speffz letters like "XTUAF" or pairs like "XT UA", split into single letters
  const tokens: string[] = [];
  for (const part of parts) {
    if (format === 'speffz') {
      for (const ch of part) tokens.push(ch);
      continue;
    }
    if (format === 'notation') {
      tokens.push(part);
      continue;
    }
    // Auto-detect
    if (mode === 'edges') {
      if (part.length === 2 && resolveEdgeToken(part)) {
        tokens.push(part);
      } else if (/^[A-X]+$/.test(part)) {
        for (const ch of part) tokens.push(ch);
      } else {
        tokens.push(part);
      }
    } else {
      if (part.length === 3 && resolveCornerToken(part)) {
        tokens.push(part);
      } else if (/^[A-X]+$/.test(part)) {
        for (const ch of part) tokens.push(ch);
      } else {
        tokens.push(part);
      }
    }
  }
  return tokens;
}

/**
 * Simulates Old Pochmann swaps on edges or corners to check if an alternative cycle break is still valid.
 */
function simulateEdgeSwaps(
  edgePerm: number[],
  edgeOri: number[],
  bufferId: number,
  swaps: { pieceId: number; ori: number }[]
): { solvedAllNonFlipped: boolean; remainingUnsolved: string[] } {
  const perm = edgePerm.slice();
  const ori = edgeOri.slice();

  for (const { pieceId: targetSlot, ori: targetOri } of swaps) {
    if (targetSlot === bufferId) continue;
    // Swap piece at bufferId (ori 0) with piece at targetSlot (ori targetOri)
    const bufP = perm[bufferId];
    const bufO = ori[bufferId];
    const tgtP = perm[targetSlot];
    const tgtO = ori[targetSlot];

    perm[targetSlot] = bufP;
    ori[targetSlot] = (bufO + targetOri) % 2;

    perm[bufferId] = tgtP;
    ori[bufferId] = (tgtO + targetOri) % 2;
  }

  const remainingUnsolved: string[] = [];
  for (let i = 0; i < 12; i++) {
    if (i === bufferId) continue;
    if (perm[i] !== i || ori[i] !== 0) {
      remainingUnsolved.push(EDGES[i].name);
    }
  }

  return {
    solvedAllNonFlipped: remainingUnsolved.length === 0,
    remainingUnsolved,
  };
}

function simulateCornerSwaps(
  cornerPerm: number[],
  cornerOri: number[],
  bufferId: number,
  swaps: { pieceId: number; ori: number }[]
): { solvedAllNonTwisted: boolean; remainingUnsolved: string[] } {
  const perm = cornerPerm.slice();
  const ori = cornerOri.slice();

  for (const { pieceId: targetSlot, ori: targetOri } of swaps) {
    if (targetSlot === bufferId) continue;
    const bufP = perm[bufferId];
    const bufO = ori[bufferId];
    const tgtP = perm[targetSlot];
    const tgtO = ori[targetSlot];

    // Sticker 0 of buffer goes to sticker targetOri of targetSlot:
    // After swap, at targetSlot, sticker targetOri has what was at buffer's sticker 0 (which is d_(-bufO)).
    // So new ori[targetSlot] satisfies (targetOri - newOri) = -bufO => newOri = (targetOri + bufO) % 3
    perm[targetSlot] = bufP;
    ori[targetSlot] = (bufO + targetOri) % 3;

    // Sticker targetOri of targetSlot goes to sticker 0 of buffer:
    // At targetSlot, sticker targetOri has d_(targetOri - tgtO).
    // At buffer, sticker 0 has d_(-newBufO) => -newBufO = targetOri - tgtO => newBufO = (tgtO - targetOri + 3) % 3
    perm[bufferId] = tgtP;
    ori[bufferId] = (tgtO - targetOri + 3) % 3;
  }

  const remainingUnsolved: string[] = [];
  for (let i = 0; i < 8; i++) {
    if (i === bufferId) continue;
    if (perm[i] !== i || ori[i] !== 0) {
      remainingUnsolved.push(CORNERS[i].name);
    }
  }

  return {
    solvedAllNonTwisted: remainingUnsolved.length === 0,
    remainingUnsolved,
  };
}

export function checkPracticeMemo(
  facelets: StickerColor[],
  mode: 'edges' | 'corners',
  userInput: string,
  edgeBufferId = DEFAULT_EDGE_BUFFER_ID,
  cornerBufferId = DEFAULT_CORNER_BUFFER_ID
): PracticeCheckResult {
  const validation = validateCube(facelets);
  if (!validation.valid || !validation.edgePerm || !validation.edgeOri || !validation.cornerPerm || !validation.cornerOri) {
    return {
      status: 'mismatch',
      summary: 'Trạng thái Rubik hiện tại chưa hợp lệ.',
      parsedTokens: [],
      details: validation.errors,
    };
  }

  const rawTokens = tokenizePracticeInput(userInput, mode, 'auto');
  const parsedTokens: { raw: string; notation: string; speffz: string; valid: boolean }[] = [];
  const swaps: { pieceId: number; ori: number }[] = [];
  const invalidTokens: string[] = [];

  for (const raw of rawTokens) {
    const resolved = mode === 'edges' ? resolveEdgeToken(raw) : resolveCornerToken(raw);
    if (!resolved) {
      parsedTokens.push({ raw, notation: '?', speffz: '?', valid: false });
      invalidTokens.push(raw);
    } else {
      parsedTokens.push({
        raw,
        notation: resolved.notation,
        speffz: resolved.speffz,
        valid: true,
      });
      swaps.push({ pieceId: resolved.pieceId, ori: resolved.ori });
    }
  }

  if (invalidTokens.length > 0) {
    return {
      status: 'mismatch',
      summary: `Có ký hiệu không hợp lệ: ${invalidTokens.join(', ')}`,
      parsedTokens,
      details: [
        mode === 'edges'
          ? 'Với cạnh, hãy nhập vị trí 2 chữ cái (ví dụ: DL BR DF) hoặc chữ cái Speffz (A–X).'
          : 'Với góc, hãy nhập vị trí 3 chữ cái (ví dụ: RDF UFL DBR) hoặc chữ cái Speffz (A–X).',
      ],
    };
  }

  const trace =
    mode === 'edges'
      ? traceEdges(validation.edgePerm, validation.edgeOri, edgeBufferId)
      : traceCorners(validation.cornerPerm, validation.cornerOri, cornerBufferId);

  const canonical = trace.targets;

  // Check exact match with canonical trace
  const exactMatch =
    swaps.length === canonical.length &&
    swaps.every((s, idx) => s.pieceId === canonical[idx].pieceId && s.ori === canonical[idx].ori);

  if (exactMatch) {
    return {
      status: 'exact',
      summary: `Chính xác 100%! Chuỗi ${swaps.length} target khớp hoàn toàn với đường chuẩn.`,
      parsedTokens,
      details: [],
    };
  }

  // Simulate swaps to see if user chose a different (valid) cycle break or also included flipped/twisted pieces!
  if (mode === 'edges') {
    const sim = simulateEdgeSwaps(validation.edgePerm, validation.edgeOri, edgeBufferId, swaps);
    const flippedNames = new Set(
      (trace as BldEdgeTrace).flippedEdges.map((f) => f.name)
    );
    const nonFlippedRemaining = sim.remainingUnsolved.filter((name) => !flippedNames.has(name));

    if (sim.solvedAllNonFlipped) {
      return {
        status: 'valid_alternative',
        summary: `Chuỗi của bạn HỢP LỆ (giải được toàn bộ cạnh, bao gồm cả cạnh lật nếu có)!`,
        parsedTokens,
        details: [
          `Bạn đã chọn điểm phá vòng lặp (Cycle Break) khác với mặc định, nhưng chuỗi ${swaps.length} bước này vẫn đưa tất cả cạnh về đúng vị trí và đúng hướng.`,
        ],
      };
    }

    if (nonFlippedRemaining.length === 0 && sim.remainingUnsolved.length > 0) {
      return {
        status: 'valid_alternative',
        summary: `Chuỗi của bạn HỢP LỆ cho các vòng hoán vị!`,
        parsedTokens,
        details: [
          `Các cạnh còn lại (${sim.remainingUnsolved.join(', ')}) là cạnh bị lật tại chỗ (flipped edges) — bạn có thể xử lý riêng hoặc thêm 2 bước đổi cho mỗi cạnh lật.`,
        ],
      };
    }

    const details: string[] = [];
    if (nonFlippedRemaining.length > 0) {
      details.push(`Các viên cạnh chưa về đúng vị trí/hướng sau chuỗi của bạn: ${nonFlippedRemaining.join(', ')}.`);
    }
    const firstDiffIdx = canonical.findIndex(
      (t, i) => !swaps[i] || swaps[i].pieceId !== t.pieceId || swaps[i].ori !== t.ori
    );
    if (firstDiffIdx !== -1) {
      const expected = canonical[firstDiffIdx];
      const got = parsedTokens[firstDiffIdx];
      details.push(
        got
          ? `Khác biệt đầu tiên ở bước #${firstDiffIdx + 1}: bạn nhập ${got.notation} (${got.speffz}), đường chuẩn là ${expected.notation} (${expected.speffz}).`
          : `Bạn đang thiếu bước #${firstDiffIdx + 1}: đường chuẩn cần tiếp tục với ${expected.notation} (${expected.speffz}).`
      );
    }
    return {
      status: 'mismatch',
      summary: `Chưa đúng — còn ${nonFlippedRemaining.length} cạnh chưa được giải đúng.`,
      parsedTokens,
      details,
    };
  } else {
    const sim = simulateCornerSwaps(validation.cornerPerm, validation.cornerOri, cornerBufferId, swaps);
    const twistedNames = new Set(
      (trace as BldCornerTrace).twistedCorners.map((t) => t.name)
    );
    const nonTwistedRemaining = sim.remainingUnsolved.filter((name) => !twistedNames.has(name));

    if (sim.solvedAllNonTwisted) {
      return {
        status: 'valid_alternative',
        summary: `Chuỗi của bạn HỢP LỆ (giải được toàn bộ góc, bao gồm cả góc xoay tại chỗ nếu có)!`,
        parsedTokens,
        details: [
          `Bạn đã chọn điểm phá vòng lặp khác mặc định, nhưng chuỗi ${swaps.length} bước này vẫn đưa toàn bộ góc về đúng vị trí và hướng.`,
        ],
      };
    }

    if (nonTwistedRemaining.length === 0 && sim.remainingUnsolved.length > 0) {
      return {
        status: 'valid_alternative',
        summary: `Chuỗi của bạn HỢP LỆ cho các vòng hoán vị góc!`,
        parsedTokens,
        details: [
          `Các góc còn lại (${sim.remainingUnsolved.join(', ')}) là góc bị xoay tại chỗ (twisted corners) — có thể xử lý riêng hoặc thêm 2 bước đổi cho mỗi góc.`,
        ],
      };
    }

    const details: string[] = [];
    if (nonTwistedRemaining.length > 0) {
      details.push(`Các viên góc chưa về đúng vị trí/hướng sau chuỗi của bạn: ${nonTwistedRemaining.join(', ')}.`);
    }
    const firstDiffIdx = canonical.findIndex(
      (t, i) => !swaps[i] || swaps[i].pieceId !== t.pieceId || swaps[i].ori !== t.ori
    );
    if (firstDiffIdx !== -1) {
      const expected = canonical[firstDiffIdx];
      const got = parsedTokens[firstDiffIdx];
      details.push(
        got
          ? `Khác biệt đầu tiên ở bước #${firstDiffIdx + 1}: bạn nhập ${got.notation} (${got.speffz}), đường chuẩn là ${expected.notation} (${expected.speffz}).`
          : `Bạn đang thiếu bước #${firstDiffIdx + 1}: đường chuẩn cần tiếp tục với ${expected.notation} (${expected.speffz}).`
      );
    }
    return {
      status: 'mismatch',
      summary: `Chưa đúng — còn ${nonTwistedRemaining.length} góc chưa được giải đúng.`,
      parsedTokens,
      details,
    };
  }
}

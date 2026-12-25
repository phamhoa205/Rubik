import {
  CENTER_INDICES,
  COLOR_META,
  CORNERS,
  EDGES,
  FACES,
  Face,
  StickerColor,
} from './constants';

export interface CubeValidationResult {
  valid: boolean;
  errors: string[];
  colorCounts: Record<Face, number>;
  missingCount: number;
  edgePerm?: number[];
  edgeOri?: number[];
  cornerPerm?: number[];
  cornerOri?: number[];
}

function permutationParity(perm: number[]): number {
  const visited = new Array(perm.length).fill(false);
  let parity = 0;
  for (let i = 0; i < perm.length; i++) {
    if (!visited[i]) {
      let cycleLen = 0;
      let curr = i;
      while (!visited[curr]) {
        visited[curr] = true;
        curr = perm[curr];
        cycleLen++;
      }
      if (cycleLen > 1) {
        parity ^= (cycleLen - 1) % 2;
      }
    }
  }
  return parity;
}

export function validateCube(facelets: StickerColor[]): CubeValidationResult {
  const colorCounts: Record<Face, number> = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };
  let missingCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < 54; i++) {
    const c = facelets[i];
    if (c === 'X' || !c) {
      missingCount++;
    } else {
      colorCounts[c]++;
    }
  }

  if (missingCount > 0) {
    errors.push(`Còn ${missingCount} ô chưa được tô màu. Hãy tô đủ toàn bộ 54 ô.`);
  }

  for (const f of FACES) {
    if (facelets[CENTER_INDICES[f]] !== f) {
      errors.push(`Ô tâm mặt ${f} phải là màu ${COLOR_META[f].nameVi}.`);
    }
  }

  for (const f of FACES) {
    const count = colorCounts[f];
    if (count !== 9) {
      errors.push(`Màu ${COLOR_META[f].nameVi} (${f}) đang có ${count} ô, cần đúng 9 ô.`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, colorCounts, missingCount };
  }

  // Decode 12 edges
  const edgePerm: number[] = new Array(12).fill(-1);
  const edgeOri: number[] = new Array(12).fill(0);
  const seenEdges = new Set<number>();

  for (let slot = 0; slot < 12; slot++) {
    const [i0, i1] = EDGES[slot].indices;
    const c0 = facelets[i0] as Face;
    const c1 = facelets[i1] as Face;

    let matchedId = -1;
    let matchedOri = 0;
    for (const def of EDGES) {
      if (def.colors[0] === c0 && def.colors[1] === c1) {
        matchedId = def.id;
        matchedOri = 0;
        break;
      }
      if (def.colors[0] === c1 && def.colors[1] === c0) {
        matchedId = def.id;
        matchedOri = 1;
        break;
      }
    }

    if (matchedId === -1) {
      errors.push(
        `Viên cạnh tại vị trí ${EDGES[slot].name} có cặp màu không tồn tại (${COLOR_META[c0].nameVi}–${COLOR_META[c1].nameVi}).`
      );
    } else if (seenEdges.has(matchedId)) {
      errors.push(
        `Viên cạnh ${EDGES[matchedId].name} (${COLOR_META[EDGES[matchedId].colors[0]].nameVi}–${COLOR_META[EDGES[matchedId].colors[1]].nameVi}) bị lặp lại hơn 1 lần.`
      );
    } else {
      seenEdges.add(matchedId);
      edgePerm[slot] = matchedId;
      edgeOri[slot] = matchedOri;
    }
  }

  // Decode 8 corners
  const cornerPerm: number[] = new Array(8).fill(-1);
  const cornerOri: number[] = new Array(8).fill(0);
  const seenCorners = new Set<number>();

  for (let slot = 0; slot < 8; slot++) {
    const [i0, i1, i2] = CORNERS[slot].indices;
    const c0 = facelets[i0] as Face;
    const c1 = facelets[i1] as Face;
    const c2 = facelets[i2] as Face;

    let matchedId = -1;
    let matchedOri = 0;
    let mirroredPiece: string | null = null;

    for (const def of CORNERS) {
      const [d0, d1, d2] = def.colors;
      if (c0 === d0 && c1 === d1 && c2 === d2) {
        matchedId = def.id;
        matchedOri = 0;
        break;
      }
      if (c0 === d2 && c1 === d0 && c2 === d1) {
        // Primary U/D color is at index 1 (CW) -> piece is twisted CW (+1)
        matchedId = def.id;
        matchedOri = 1;
        break;
      }
      if (c0 === d1 && c1 === d2 && c2 === d0) {
        // Primary U/D color is at index 2 (CCW) -> piece is twisted CCW (+2)
        matchedId = def.id;
        matchedOri = 2;
        break;
      }
      // Check mirrored chirality
      const setA = new Set([c0, c1, c2]);
      const setB = new Set([d0, d1, d2]);
      if (setA.size === 3 && [...setA].every((x) => setB.has(x))) {
        mirroredPiece = def.name;
      }
    }

    if (matchedId === -1) {
      if (mirroredPiece) {
        errors.push(
          `Viên góc tại vị trí ${CORNERS[slot].name} có thứ tự màu bị đảo ngược (sai chiều màu của góc ${mirroredPiece}).`
        );
      } else {
        errors.push(
          `Viên góc tại vị trí ${CORNERS[slot].name} có bộ 3 màu không tồn tại (${COLOR_META[c0].nameVi}–${COLOR_META[c1].nameVi}–${COLOR_META[c2].nameVi}).`
        );
      }
    } else if (seenCorners.has(matchedId)) {
      errors.push(`Viên góc ${CORNERS[matchedId].name} bị lặp lại hơn 1 lần.`);
    } else {
      seenCorners.add(matchedId);
      cornerPerm[slot] = matchedId;
      cornerOri[slot] = matchedOri;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, colorCounts, missingCount };
  }

  // Parity checks
  const edgeOriSum = edgeOri.reduce((a, b) => a + b, 0);
  if (edgeOriSum % 2 !== 0) {
    errors.push(
      'Có viên cạnh bị lật sai (Edge Flip Parity lỗi — không thể giải nếu không lật lại 1 viên cạnh).'
    );
  }

  const cornerOriSum = cornerOri.reduce((a, b) => a + b, 0);
  if (cornerOriSum % 3 !== 0) {
    errors.push(
      'Có viên góc bị vặn không hợp lệ (Corner Twist Parity lỗi — tổng góc xoay các góc không chia hết cho 3).'
    );
  }

  const eParity = permutationParity(edgePerm);
  const cParity = permutationParity(cornerPerm);
  if (eParity !== cParity) {
    errors.push(
      'Trạng thái hoán vị không hợp lệ (Permutation Parity lỗi — có 2 viên bị tráo chỗ bất hợp lệ).'
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    colorCounts,
    missingCount,
    edgePerm,
    edgeOri,
    cornerPerm,
    cornerOri,
  };
}

import { FACE_OFFSET, FACES, Face, StickerColor } from './constants';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface LAB {
  l: number;
  a: number;
  b: number;
}

export const SCAN_ORDER: readonly Face[] = ['F', 'R', 'B', 'L', 'U', 'D'] as const;

export const SCAN_INSTRUCTIONS: Record<
  Face,
  { title: string; subtitle: string; colorName: string; badgeHex: string }
> = {
  F: {
    title: 'Mặt Trước (F · Xanh lá)',
    subtitle: 'Giữ mặt Trắng (U) ở trên, hướng mặt Xanh lá (F) thẳng vào camera.',
    colorName: 'Xanh lá',
    badgeHex: '#16c758',
  },
  R: {
    title: 'Mặt Phải (R · Đỏ)',
    subtitle: 'Từ mặt Xanh lá, xoay khối sang trái 90° (Trắng vẫn ở trên) để quay mặt Đỏ.',
    colorName: 'Đỏ',
    badgeHex: '#f42c38',
  },
  B: {
    title: 'Mặt Sau (B · Xanh dương)',
    subtitle: 'Xoay tiếp sang trái 90° (Trắng vẫn ở trên) để quay mặt Xanh dương.',
    colorName: 'Xanh dương',
    badgeHex: '#2574ff',
  },
  L: {
    title: 'Mặt Trái (L · Cam)',
    subtitle: 'Xoay tiếp sang trái 90° (Trắng vẫn ở trên) để quay mặt Cam.',
    colorName: 'Cam',
    badgeHex: '#ff7b14',
  },
  U: {
    title: 'Mặt Trên (U · Trắng)',
    subtitle: 'Đưa mặt Xanh lá về trước, rồi ngả khối xuống 90° (Xanh lá xuống dưới) để quay mặt Trắng.',
    colorName: 'Trắng',
    badgeHex: '#ffffff',
  },
  D: {
    title: 'Mặt Dưới (D · Vàng)',
    subtitle: 'Đưa mặt Xanh lá về trước, rồi ngẩng khối lên 90° (Xanh lá lên trên) để quay mặt Vàng.',
    colorName: 'Vàng',
    badgeHex: '#ffdf00',
  },
};

// Default reference RGBs for live preview before all 6 centers are captured
const DEFAULT_REF_RGB: Record<Face, RGB> = {
  U: { r: 235, g: 235, b: 235 },
  D: { r: 235, g: 210, b: 35 },
  F: { r: 30, g: 165, b: 75 },
  B: { r: 30, g: 90, b: 210 },
  R: { r: 205, g: 38, b: 45 },
  L: { r: 235, g: 118, b: 30 },
};

export function rgbToLab({ r, g, b }: RGB): LAB {
  let sr = r / 255;
  let sg = g / 255;
  let sb = b / 255;

  sr = sr > 0.04045 ? Math.pow((sr + 0.055) / 1.055, 2.4) : sr / 12.92;
  sg = sg > 0.04045 ? Math.pow((sg + 0.055) / 1.055, 2.4) : sg / 12.92;
  sb = sb > 0.04045 ? Math.pow((sb + 0.055) / 1.055, 2.4) : sb / 12.92;

  const x = (sr * 0.4124 + sg * 0.3576 + sb * 0.1805) / 0.95047;
  const y = (sr * 0.2126 + sg * 0.7152 + sb * 0.0722) / 1.0;
  const z = (sr * 0.0193 + sg * 0.1192 + sb * 0.9505) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

const DEFAULT_REF_LAB: Record<Face, LAB> = {
  U: rgbToLab(DEFAULT_REF_RGB.U),
  D: rgbToLab(DEFAULT_REF_RGB.D),
  F: rgbToLab(DEFAULT_REF_RGB.F),
  B: rgbToLab(DEFAULT_REF_RGB.B),
  R: rgbToLab(DEFAULT_REF_RGB.R),
  L: rgbToLab(DEFAULT_REF_RGB.L),
};

/**
 * Perceptual color distance in CIELAB with slightly lower weight on luminance (L*)
 * so shadows and angle-based brightness shifts don't confuse colors.
 */
export function labDistance(c1: LAB, c2: LAB): number {
  const dl = (c1.l - c2.l) * 0.65;
  const da = c1.a - c2.a;
  const db = c1.b - c2.b;
  return Math.sqrt(dl * dl + da * da + db * db);
}

/**
 * Classify a single RGB sample for live preview, using captured center refs if available
 * and falling back to default reference colors.
 */
export function classifyLiveRgb(rgb: RGB, capturedCenters?: Partial<Record<Face, RGB>>): Face {
  const lab = rgbToLab(rgb);
  let bestFace: Face = 'U';
  let bestDist = Infinity;

  for (const face of FACES) {
    const refLab = capturedCenters?.[face]
      ? rgbToLab(capturedCenters[face]!)
      : DEFAULT_REF_LAB[face];
    const d = labDistance(lab, refLab);
    if (d < bestDist) {
      bestDist = d;
      bestFace = face;
    }
  }
  return bestFace;
}

/**
 * Samples the 3x3 sticker grid from the center square ROI of a video frame.
 * Uses trimmed-median filtering (discarding top 15% glare and bottom 15% shadow pixels)
 * for robust color extraction under indoor lighting.
 */
export function sampleGridFromCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  roiFraction = 0.62
): RGB[] {
  const boxSize = Math.floor(Math.min(width, height) * roiFraction);
  const startX = Math.floor((width - boxSize) / 2);
  const startY = Math.floor((height - boxSize) / 2);
  const cellSize = boxSize / 3;

  const results: RGB[] = [];

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      // Sample inner 36% of each cell to avoid seams, Florian holes, and edges
      const patchSize = Math.max(4, Math.floor(cellSize * 0.36));
      const cx = Math.floor(startX + (col + 0.5) * cellSize - patchSize / 2);
      const cy = Math.floor(startY + (row + 0.5) * cellSize - patchSize / 2);

      const img = ctx.getImageData(cx, cy, patchSize, patchSize).data;
      const pixels: { r: number; g: number; b: number; lum: number }[] = [];

      for (let i = 0; i < img.length; i += 4) {
        const r = img[i];
        const g = img[i + 1];
        const b = img[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        pixels.push({ r, g, b, lum });
      }

      // Sort by luminance and keep middle 70% to reject glare & dark shadows
      pixels.sort((a, b) => a.lum - b.lum);
      const trim = Math.floor(pixels.length * 0.15);
      const kept = pixels.slice(trim, Math.max(trim + 1, pixels.length - trim));

      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      for (const p of kept) {
        sumR += p.r;
        sumG += p.g;
        sumB += p.b;
      }

      results.push({
        r: Math.round(sumR / kept.length),
        g: Math.round(sumG / kept.length),
        b: Math.round(sumB / kept.length),
      });
    }
  }

  return results;
}

/**
 * Auto-calibrates all 54 stickers using the 6 captured face centers as ground-truth
 * references in CIELAB space, with balanced 8-non-center-per-color refinement
 * to resolve borderline Red/Orange or White/Yellow ambiguities.
 */
export function calibrateScannedCube(
  capturedFaces: Record<Face, RGB[]>
): StickerColor[] {
  const centerLabs: Record<Face, LAB> = {
    U: rgbToLab(capturedFaces.U[4]),
    R: rgbToLab(capturedFaces.R[4]),
    F: rgbToLab(capturedFaces.F[4]),
    D: rgbToLab(capturedFaces.D[4]),
    L: rgbToLab(capturedFaces.L[4]),
    B: rgbToLab(capturedFaces.B[4]),
  };

  // Build distance matrix for the 48 non-center stickers
  interface StickerCandidate {
    globalIdx: number;
    dists: Record<Face, number>;
    assigned: Face;
  }

  const facelets: StickerColor[] = new Array(54).fill('X');
  const candidates: StickerCandidate[] = [];

  for (const face of FACES) {
    const base = FACE_OFFSET[face];
    const rgbs = capturedFaces[face];
    facelets[base + 4] = face; // fixed center

    for (let localIdx = 0; localIdx < 9; localIdx++) {
      if (localIdx === 4) continue;
      const lab = rgbToLab(rgbs[localIdx]);
      const dists = {} as Record<Face, number>;
      let bestFace: Face = 'U';
      let bestDist = Infinity;

      for (const f of FACES) {
        const d = labDistance(lab, centerLabs[f]);
        dists[f] = d;
        if (d < bestDist) {
          bestDist = d;
          bestFace = f;
        }
      }

      candidates.push({
        globalIdx: base + localIdx,
        dists,
        assigned: bestFace,
      });
    }
  }

  // Balanced refinement: each color must appear exactly 8 times among the 48 non-center stickers.
  // Iteratively move the lowest-penalty sticker from an over-represented color to an under-represented one.
  const counts: Record<Face, number> = { U: 0, R: 0, F: 0, D: 0, L: 0, B: 0 };
  for (const c of candidates) counts[c.assigned]++;

  for (let iter = 0; iter < 60; iter++) {
    const overFaces = FACES.filter((f) => counts[f] > 8);
    const underFaces = FACES.filter((f) => counts[f] < 8);
    if (overFaces.length === 0 || underFaces.length === 0) break;

    let bestMove: { cand: StickerCandidate; from: Face; to: Face; penalty: number } | null = null;

    for (const cand of candidates) {
      if (counts[cand.assigned] <= 8) continue;
      for (const to of underFaces) {
        const penalty = cand.dists[to] - cand.dists[cand.assigned];
        if (!bestMove || penalty < bestMove.penalty) {
          bestMove = { cand, from: cand.assigned, to, penalty };
        }
      }
    }

    if (!bestMove) break;
    counts[bestMove.from]--;
    counts[bestMove.to]++;
    bestMove.cand.assigned = bestMove.to;
  }

  for (const c of candidates) {
    facelets[c.globalIdx] = c.assigned;
  }

  return facelets;
}

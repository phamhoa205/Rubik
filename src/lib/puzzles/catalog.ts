export type PuzzleId =
  | '3x3'
  | '4x4'
  | '5x5'
  | '2x2'
  | 'pyraminx'
  | 'skewb'
  | 'ivy'
  | 'mirror'
  | 'fisher'
  | 'void';

export interface PuzzleAlgorithm {
  name: string;
  alg: string;
  note: string;
}

export interface PuzzleMeta {
  id: PuzzleId;
  name: string;
  shortName: string;
  category: 'nxn' | 'variant';
  categoryLabel: string;
  tagline: string;
  solverLabel: string;
  nxnSize?: 2 | 3 | 4 | 5;
  cubeStyle?: 'standard' | 'mirror' | 'fisher' | 'void';
  supports3BLD?: boolean;
  supportsCamera?: boolean;
  keyAlgorithms: PuzzleAlgorithm[];
}

export const PUZZLE_CATALOG: readonly PuzzleMeta[] = [
  {
    id: '3x3',
    name: 'Rubik 3×3×3',
    shortName: '3×3',
    category: 'nxn',
    categoryLabel: 'Khối NxN',
    tagline: 'Kociemba tối ưu · Quét Camera · 3BLD Old Pochmann',
    solverLabel: 'Kociemba (~20 bước)',
    nxnSize: 3,
    cubeStyle: 'standard',
    supports3BLD: true,
    supportsCamera: true,
    keyAlgorithms: [
      { name: 'T-Perm (OP Cạnh)', alg: "R U R' U' R' F R2 U' R' U' R U R' F'", note: 'Đổi cạnh UR–UL và góc URF–URB' },
      { name: 'Y-Perm (OP Góc)', alg: "R U' R' U' R U R' F' R U R' U' R' F R", note: 'Đổi góc ULB–RDF (Old Pochmann)' },
      { name: 'Ra-Perm (Parity 3BLD)', alg: "L U2 L' U2 L F' L' U' L U L F L2", note: 'Xử lý Parity khi số target lẻ' },
    ],
  },
  {
    id: '4x4',
    name: 'Rubik 4×4×4',
    shortName: '4×4',
    category: 'nxn',
    categoryLabel: 'Khối NxN',
    tagline: 'Rubik Revenge · Hỗ trợ xoay tầng rộng Uw/Rw/Fw & Parity',
    solverLabel: 'Scramble / Reduction',
    nxnSize: 4,
    cubeStyle: 'standard',
    keyAlgorithms: [
      {
        name: 'OLL Parity (Lật 1 cặp cạnh)',
        alg: "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'",
        note: 'Lật 1 cặp cạnh mặt trước trên (UF) bị ngược màu',
      },
      {
        name: 'PLL Parity (Đổi 2 cặp cạnh đối)',
        alg: '2R2 U2 2R2 Uw2 2R2 Uw2',
        note: 'Hoán đổi 2 cặp cạnh đối diện UF ↔ UB',
      },
      {
        name: 'Ghép cạnh cuối (Edge Flip)',
        alg: "R U R' F R' F' R",
        note: 'Lật cạnh tại chỗ trước khi đóng Uw\' khi ghép cặp cạnh',
      },
    ],
  },
  {
    id: '5x5',
    name: 'Rubik 5×5×5',
    shortName: '5×5',
    category: 'nxn',
    categoryLabel: 'Khối NxN',
    tagline: 'Professor Cube · Tâm 3×3, ghép cạnh 3 viên & Edge Parity',
    solverLabel: 'Scramble / Reduction',
    nxnSize: 5,
    cubeStyle: 'standard',
    keyAlgorithms: [
      {
        name: '5×5 Edge Parity (Lật 2 cánh cạnh)',
        alg: "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'",
        note: 'Đảo 2 viên cánh ngoài của 1 bộ 3 cạnh cuối cùng',
      },
      {
        name: 'Ghép 2 viên tâm cuối',
        alg: "Rw U Rw' U Rw U2 Rw'",
        note: 'Đưa viên tâm cạnh cuối lên mặt U mà không phá tâm đã làm',
      },
    ],
  },
  {
    id: '2x2',
    name: 'Rubik 2×2×2',
    shortName: '2×2',
    category: 'variant',
    categoryLabel: 'Biến thể phổ biến',
    tagline: 'Pocket Cube · Giải tối ưu ngắn nhất (≤11 bước)',
    solverLabel: 'Tối ưu BFS (≤11 bước)',
    nxnSize: 2,
    cubeStyle: 'standard',
    keyAlgorithms: [
      { name: 'Ortega PBL (2 cạnh kề)', alg: "R2 U' B2 U2 R2 U' R2", note: 'Hoán đổi 2 góc kề nhau ở cả 2 tầng' },
      { name: 'Ortega PBL (1 thanh trên)', alg: "R U' R F2 R' U R'", note: 'Khi mặt D đã giải và mặt U còn 1 cặp kề' },
      { name: 'Sune (OLL)', alg: "R U R' U R U2 R'", note: 'Lật 3 góc mặt trên cùng lúc' },
    ],
  },
  {
    id: 'pyraminx',
    name: 'Pyraminx',
    shortName: 'Pyraminx',
    category: 'variant',
    categoryLabel: 'Biến thể phổ biến',
    tagline: 'Tứ diện 4 mặt · Giải tối ưu ngắn nhất (≤11 bước)',
    solverLabel: 'Tối ưu BFS (≤11 bước)',
    keyAlgorithms: [
      { name: 'Sledgehammer', alg: "R' L R L'", note: 'Đưa cạnh vào tầng dưới và lật 2 cạnh tầng trên' },
      { name: 'Đổi 3 cạnh thuận chiều', alg: "R U R' U R U R'", note: 'Hoán vị 3 cạnh tầng trên theo chiều kim đồng hồ' },
      { name: 'Lật 2 cạnh tại chỗ', alg: "R' L R L' U L' U' L", note: 'Lật đồng thời 2 cạnh ở tầng trên' },
    ],
  },
  {
    id: 'skewb',
    name: 'Skewb',
    shortName: 'Skewb',
    category: 'variant',
    categoryLabel: 'Biến thể phổ biến',
    tagline: 'Khối xoay góc · Giải tối ưu chuẩn WCA (FCN)',
    solverLabel: 'Tối ưu BFS (WCA)',
    keyAlgorithms: [
      { name: 'Sledgehammer (Skewb)', alg: "R' L R L'", note: 'Thuật toán nền tảng đổi 2 tâm + xoay góc' },
      { name: 'Hedge Slammer', alg: "L R' L' R", note: 'Nghịch đảo của Sledgehammer' },
      { name: 'U-Perm 3 tâm', alg: "R' L R L' U2 R' L R L'", note: 'Hoán vị 3 mặt tâm giữ nguyên góc' },
    ],
  },
  {
    id: 'ivy',
    name: 'Ivy Cube',
    shortName: 'Ivy Cube',
    category: 'variant',
    categoryLabel: 'Biến thể phổ biến',
    tagline: 'Khối lá 4 trục xoay · Giải tối ưu tức thì (≤8 bước)',
    solverLabel: 'Tối ưu BFS (≤8 bước)',
    keyAlgorithms: [
      { name: 'Đưa tâm lên mặt trên', alg: "R' L R L'", note: 'Chèn 1 mảnh lá tâm vào đúng mặt' },
      { name: 'Hoán vị 3 tâm cuối', alg: "R' L R L' B' R' B R", note: 'Hoán đổi 3 mảnh tâm còn lại' },
    ],
  },
  {
    id: 'mirror',
    name: 'Mirror Cube 3×3',
    shortName: 'Mirror 3×3',
    category: 'variant',
    categoryLabel: 'Biến thể phổ biến',
    tagline: 'Khối gương lệch kích thước · Giải bằng Kociemba 3×3',
    solverLabel: 'Kociemba 3×3',
    nxnSize: 3,
    cubeStyle: 'mirror',
    keyAlgorithms: [
      { name: 'Quy tắc nhận mặt', alg: 'Tâm mỏng nhất = U · Dày nhất = D', note: 'Xác định 6 tâm theo độ dày viên thay vì màu sắc' },
      { name: 'Xoay tâm 90° (nếu cần)', alg: "(R U R' U) × 5", note: 'Xoay tâm mặt trên 180° khi giải khối gương có vân' },
    ],
  },
  {
    id: 'fisher',
    name: 'Fisher Cube 3×3',
    shortName: 'Fisher 3×3',
    category: 'variant',
    categoryLabel: 'Biến thể phổ biến',
    tagline: 'Biến thể hình dạng xoay 45° · Giải bằng Kociemba 3×3',
    solverLabel: 'Kociemba 3×3',
    nxnSize: 3,
    cubeStyle: 'fisher',
    keyAlgorithms: [
      { name: 'Fisher Parity (1 cạnh ngược)', alg: "R U R' U' F' U F U2 R U' R'", note: 'Xử lý trường hợp 1 cạnh tầng trên bị lật do tâm tầng giữa' },
    ],
  },
  {
    id: 'void',
    name: 'Void Cube 3×3',
    shortName: 'Void 3×3',
    category: 'variant',
    categoryLabel: 'Biến thể phổ biến',
    tagline: 'Rubik rỗng 6 tâm · Kociemba 3×3 + Xử lý Void Parity',
    solverLabel: 'Kociemba + Parity',
    nxnSize: 3,
    cubeStyle: 'void',
    keyAlgorithms: [
      { name: 'Void Cube Parity', alg: "M' U M' U' M' U' M' U2 M' U' M' U' M'", note: 'Sửa lỗi hoán vị lẻ đặc trưng do không có 6 ô tâm cố định' },
    ],
  },
] as const;

export function getPuzzleMeta(id: PuzzleId): PuzzleMeta {
  return PUZZLE_CATALOG.find((p) => p.id === id) ?? PUZZLE_CATALOG[0];
}

# Rubik 3x3 Solver & 3BLD Old Pochmann Studio

Ứng dụng web (React + TypeScript + Vite + Tailwind CSS + Three.js) hỗ trợ:

- **Khối Rubik 3D tương tác chuẩn GAN Stickerless (nhám mịn):** Xoay 360° bằng chuột/cảm ứng, chạm trực tiếp lên từng ô để tô màu, có 8 nút xoay nhanh góc nhìn (`3D Trước`, `3D Sau`, `U, F, R, B, L, D`) và hoạt ảnh xoay từng tầng mượt mà khi mô phỏng lời giải.
- **Kiểm tra tính hợp lệ toán học theo thời gian thực:** Đếm màu 9/9, kiểm tra Edge Flip Parity, Corner Twist Parity và Permutation Parity.
- **Bộ giải Kociemba (`cubejs` chạy nền Web Worker) & Tạo lại Scramble:** Tự động đảo ngược lời giải để tạo chuỗi Scramble đưa cục đã giải về đúng trạng thái đã nhập, kèm mô phỏng từng bước (Step-by-step) với Play/Pause/Tốc độ.
- **Dò đường xoay bịt mắt 3BLD (Old Pochmann):**
  - Buffer mặc định: Cạnh `UR (B)`, Góc `ULB (A)` (hỗ trợ tùy chọn đổi buffer).
  - Hiển thị linh hoạt theo **Vị trí**, **Speffz (A–X)**, hoặc **Cả hai**, bật/tắt chữ Speffz trực tiếp trên khối 3D.
  - Đánh dấu nổi bật **Cycle Break (`CB`)**, **Flipped edges**, **Twisted corners**, cảnh báo **Parity** kèm thuật toán PLL Ra.
  - **Hướng dẫn Phá vòng lặp (Cycle Break Guide)** đồng bộ theo trạng thái thực tế của khối Rubik.
  - **Chế độ tập dò đường (Practice Mode)** kiểm tra cả chuỗi chuẩn lẫn các lựa chọn phá vòng lặp thay thế hợp lệ.
- **Lưu lịch sử & trạng thái bằng `localStorage`**, tương thích tốt trên cả máy tính và điện thoại.

## Chạy ở máy cá nhân (Local)

```bash
npm install
npm run dev
```

## Build Production

```bash
npm run build
```

## Deploy lên Vercel

1. Push repository lên GitHub (`https://github.com/phamhoa205/rubik-3bld-studio`).
2. Truy cập [vercel.com](https://vercel.com) → **Add New Project** → chọn repo `rubik-3bld-studio`.
3. Giữ cấu hình mặc định (Vite, `npm run build`, output `dist`) → bấm **Deploy**.

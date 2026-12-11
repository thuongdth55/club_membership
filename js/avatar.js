// Xử lý ảnh đại diện: đọc ảnh, cắt vuông và nén thành JPEG ~80KB trước khi gửi lên máy chủ
export const loadBitmap = file =>
  createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file)); // tự xoay đúng chiều ảnh chụp

// Cắt hình vuông (sx, sy, cạnh side) từ ảnh gốc rồi nén xuống ~80KB
export function encodeSquare(bmp, sx, sy, side) {
  const c = document.createElement('canvas');
  let size = Math.min(480, Math.round(side)), q = 0.85;
  for (;;) {
    c.width = c.height = size;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, size, size);
    x.drawImage(bmp, sx, sy, side, side, 0, 0, size, size);
    const d = c.toDataURL('image/jpeg', q);
    if (d.length * 0.75 < 80000) return d;
    if (q > 0.5) q -= 0.1; else { size = Math.round(size * 0.8); q = 0.8; if (size < 160) return d; }
  }
}

// Cắt tự động ở giữa ảnh (không cho người dùng căn chỉnh) — dự phòng
export async function compress(file) {
  const b = await loadBitmap(file), s = Math.min(b.width, b.height);
  return encodeSquare(b, (b.width - s) / 2, (b.height - s) / 2, s);
}

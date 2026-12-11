// Tiện ích dùng chung: chọn phần tử, thoát HTML, định dạng tiền, kiểm tra dữ liệu nhập
export const $ = (s, r = document) => r.querySelector(s);
export const app = $('#app');
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const clean = s => String(s || '').trim().toLowerCase();
export const money = p => new Intl.NumberFormat('vi-VN').format(Math.round(p * 1000)) + 'đ'; // 10 điểm -> 10.000đ

// ---------- Validate (chỉ ở frontend; kiểm tra trùng do API trả về khi bấm nút) ----------
export const vPhone = v => /^0\d{9}$/.test(v) ? '' : 'SĐT phải đủ 10 số';
export const vUser = v => /^[a-z0-9_.@-]{3,30}$/.test(v) && /[a-z]/.test(v) ? '' : 'Tên đăng nhập viết liền không dấu, tối thiểu 3 ký tự, có ít nhất 1 chữ cái, vd alex_2k hoặc luna.102';
export const vLogin = v => !v ? 'Vui lòng nhập SĐT hoặc tên đăng nhập' : /^\d+$/.test(v) ? vPhone(v) : vUser(v);
export const vPw = p => /^\d{3,10}$/.test(p) ? '' : 'Mật khẩu gồm 3-10 chữ số';

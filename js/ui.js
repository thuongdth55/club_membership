// Thành phần form dùng chung: ô nhập, ô mật khẩu, kiểm tra khi nhập, nút chạy tác vụ
import { $, app } from './utils.js';

export async function run(btn, fn, msgSel = '#msg') { // msgSel: ô hiện lỗi (mặc định ở cuối trang)
  const msg = $(msgSel), t = btn.textContent; msg.className = 'msg'; msg.textContent = ''; btn.disabled = true; btn.textContent = 'Đang xử lý…';
  try { await fn(); } catch (e) { msg.textContent = e.message; } finally { btn.disabled = false; btn.textContent = t; }
}

// ---------- Ô nhập ----------
export const field = (id, label, hint, extra = '') => `<label>${label}<input id="${id}" ${extra}>${hint ? `<small class="hint">${hint}</small>` : ''}<small class="err" id="${id}-e" role="alert"></small></label>`;
export const pwField = (id, label, ac, hint = '') => `<label>${label}<span class="pw"><input id="${id}" type="password" inputmode="numeric" maxlength="10" autocomplete="${ac}"><button type="button" class="eye" data-eye="${id}">Hiện</button></span>${hint ? `<small class="hint">${hint}</small>` : ''}<small class="err" id="${id}-e" role="alert"></small></label>`;
app.addEventListener('click', e => {
  const id = e.target.dataset?.eye; if (!id) return;
  const i = $('#' + id); i.type = i.type === 'password' ? 'text' : 'password'; e.target.textContent = i.type === 'password' ? 'Hiện' : 'Ẩn';
});
// Báo lỗi ngay khi nhập xong ô (change/blur). Trả về hàm kiểm tra để gọi lại khi bấm nút.
export function check(id, fn) {
  const i = $('#' + id), e = $('#' + id + '-e');
  const go = () => { const m = fn(i.value); e.textContent = m; i.setAttribute('aria-invalid', !!m); return !m; };
  i.addEventListener('change', go); return go;
}

// Điểm khởi động của ứng dụng
import { S, api, setSession, clearSession } from './api.js';
import { authView, editor } from './views.js';
import { initTheme } from './theme.js';

initTheme(); // nút chọn giao diện Sáng/Tối

(async function boot() {
  if (S.token) { try { setSession(await api('getProfile')); return editor(); } catch (e) { clearSession(); } }
  authView(false);
})();

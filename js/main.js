// Điểm khởi động của ứng dụng
import { S, api, setSession, clearSession, loadClub } from './api.js';
import { authView, editor } from './views.js';
import { initTheme } from './theme.js';

initTheme(); // nút chọn giao diện Sáng/Tối

(async function boot() {
  if (S.token) { try { const [d] = await Promise.all([api('getProfile'), loadClub()]); setSession(d); return editor(); } catch (e) { clearSession(); } }
  authView(false);
})();

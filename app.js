/* Điểm vào của web — index.html vẫn chỉ cần <script src="app.js"></script> như cũ.
   Toàn bộ mã nằm trong thư mục js/ (ES modules); xem js/main.js để biết luồng khởi động. */
try { // áp giao diện Sáng/Tối đã lưu càng sớm càng tốt để đỡ chớp
  var t = localStorage.getItem('ttv_theme');
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
} catch (e) { /* bỏ qua */ }
import('./js/main.js').catch(function (e) {
  console.error(e);
  var a = document.getElementById('app');
  if (a) a.textContent = 'Không tải được ứng dụng, vui lòng tải lại trang.';
});
// PWA: đăng ký service worker (chỉ chạy trên HTTPS hoặc localhost)
if ('serviceWorker' in navigator) {
  addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* bỏ qua */ }); });
}

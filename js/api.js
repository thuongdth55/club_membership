// Gọi máy chủ (Cloud Functions / GAS) + lưu phiên đăng nhập
export const LS = 'ttv_token';
export const S = { token: localStorage.getItem(LS), user: null };

export async function api(action, data = {}) {
  let r;
  try { // text/plain => không bị preflight CORS
    r = await fetch(CONFIG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...data, action, token: S.token }) });
  } catch (e) { throw Error('Không kết nối được máy chủ, vui lòng thử lại'); }
  const j = await r.json();
  if (!j.ok) throw Error(j.error);
  return j.data;
}
export function setSession(d) { S.user = d.user; if (d.token) { S.token = d.token; localStorage.setItem(LS, d.token); } }
export function clearSession() { localStorage.removeItem(LS); S.token = null; S.user = null; }

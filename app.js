const $ = (s, r = document) => r.querySelector(s), app = $('#app'), LS = 'ttv_token';
const S = { token: localStorage.getItem(LS), user: null };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const noDiac = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
const clean = s => String(s || '').trim().toLowerCase();

async function api(action, data = {}) {
  let r;
  try {
    // text/plain => không bị preflight CORS với GAS
    r = await fetch(CONFIG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...data, action, token: S.token }) });
  } catch (e) { throw Error('Không kết nối được máy chủ, vui lòng thử lại'); }
  const j = await r.json();
  if (!j.ok) throw Error(j.error);
  return j.data;
}
function setSession(d) { S.user = d.user; if (d.token) { S.token = d.token; localStorage.setItem(LS, d.token); } }
function logout() { localStorage.removeItem(LS); S.token = null; S.user = null; authView('login'); }
async function run(btn, fn) {
  const msg = $('#msg'), t = btn.textContent; msg.className = 'msg'; msg.textContent = ''; btn.disabled = true; btn.textContent = 'Đang xử lý…';
  try { await fn(); } catch (e) { msg.textContent = e.message; } finally { btn.disabled = false; btn.textContent = t; }
}
const pwField = (id, label, ac) => `<label>${label}<span class="pw"><input id="${id}" type="password" inputmode="numeric" maxlength="10" autocomplete="${ac}" placeholder="3–10 chữ số"><button type="button" class="eye" data-eye="${id}">Hiện</button></span></label>`;
app.addEventListener('click', e => {
  const id = e.target.dataset?.eye; if (!id) return;
  const i = $('#' + id); i.type = i.type === 'password' ? 'text' : 'password'; e.target.textContent = i.type === 'password' ? 'Hiện' : 'Ẩn';
});
const checkPw = p => { if (!/^\d{3,10}$/.test(p)) throw Error('Mật khẩu gồm 3-10 chữ số'); };

// ---------- Đăng nhập / Tạo tài khoản ----------
function authView(mode) {
  const reg = mode === 'register';
  app.innerHTML = `<h1>Thẻ thành viên</h1>
  <div class="tabs"><button data-m="login" class="${reg ? '' : 'on'}">Đăng nhập</button><button data-m="register" class="${reg ? 'on' : ''}">Tạo tài khoản</button></div>
  <form id="f" novalidate>
    ${reg ? `<label>Tên của bạn<input id="name" autocomplete="name" placeholder="Nguyễn Ngọc Minh"></label>
    <div class="radios"><label><input type="radio" name="pf" value="Mr." checked>Mr.</label><label><input type="radio" name="pf" value="Ms.">Ms.</label></div>` : ''}
    <label>SĐT hoặc tên đăng nhập<input id="login" autocomplete="username" autocapitalize="none" placeholder="${reg ? '0812345678 hoặc minh_2k11' : 'SĐT hoặc tên đăng nhập'}"></label>
    ${reg ? '<p class="hint">Nhập SĐT 10 số hoặc tên đăng nhập viết liền không dấu.</p>' : ''}
    ${pwField('pw', 'Mật khẩu', reg ? 'new-password' : 'current-password')}
    <p class="msg" id="msg" role="alert"></p>
    <button class="btn" id="go">${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
  </form>`;
  app.querySelectorAll('.tabs button').forEach(b => b.onclick = () => authView(b.dataset.m));
  const login = $('#login');
  if (reg) { // gợi ý username từ tên nếu khách chưa tự gõ
    let auto = '';
    $('#name').oninput = e => { if (login.value === auto) login.value = auto = noDiac(e.target.value); };
  }
  $('#f').onsubmit = ev => {
    ev.preventDefault();
    run($('#go'), async () => {
      const loginInput = clean(login.value), password = $('#pw').value;
      if (!loginInput) throw Error('Vui lòng nhập SĐT hoặc tên đăng nhập');
      if (reg) {
        const displayName = $('#name').value.trim().replace(/\s+/g, ' ');
        if (!displayName) throw Error('Vui lòng nhập tên của bạn');
        if (/^\d+$/.test(loginInput) ? !/^0[35789]\d{8}$/.test(loginInput) : !(/^[a-z0-9_]{3,30}$/.test(loginInput) && /[a-z]/.test(loginInput)))
          throw Error('SĐT cần đủ 10 số (đầu 03/05/07/08/09), hoặc tên đăng nhập viết liền không dấu có ít nhất 1 chữ cái');
        checkPw(password);
        setSession(await api('register', { displayName, namePrefix: $('input[name=pf]:checked').value, loginInput, password }));
      } else {
        setSession(await api('login', { loginInput, password }));
      }
      editor();
    });
  };
}

// ---------- Thẻ + chỉnh sửa ----------
const cardHtml = u => {
  const t = CONFIG.TEMPLATES.find(x => x.id === u.card_template_id) || CONFIG.TEMPLATES[0];
  const ini = (u.displayName || '?').trim().split(' ').pop()[0];
  return `<div class="card" style="background:${t.bg};color:${t.fg}">
    <div class="top"><div class="av">${u.avatar_url ? `<img src="${esc(u.avatar_url)}" alt="Ảnh thẻ">` : esc(ini)}</div>
    <div class="who"><small>${esc(u.namePrefix)}</small><strong>${esc(u.displayName)}</strong></div></div>
    <div class="bot"><div class="pts"><span>${u.points}</span> điểm</div><small class="code">${esc(u.uid)}</small></div></div>`;
};

async function compress(file) { // vuông, ~80KB
  const bmp = await createImageBitmap(file), s = Math.min(bmp.width, bmp.height), c = document.createElement('canvas');
  let size = Math.min(480, s), q = 0.85;
  for (;;) {
    c.width = c.height = size;
    c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, size, size);
    const d = c.toDataURL('image/jpeg', q);
    if (d.length * 0.75 < 80000) return d;
    if (q > 0.5) q -= 0.1; else { size = Math.round(size * 0.8); q = 0.8; if (size < 160) return d; }
  }
}

function editor() {
  const u = S.user, draft = { namePrefix: u.namePrefix, card_template_id: u.card_template_id, avatar_url: u.avatar_url }; let newAvatar = null;
  const view = () => ({ ...u, ...draft });
  app.innerHTML = `<h1>Thẻ của bạn</h1>
  <div id="preview">${cardHtml(view())}</div>
  <div class="box"><h2>Danh xưng</h2><div class="radios">
    <label><input type="radio" name="pf" value="Mr." ${u.namePrefix !== 'Ms.' ? 'checked' : ''}>Mr.</label>
    <label><input type="radio" name="pf" value="Ms." ${u.namePrefix === 'Ms.' ? 'checked' : ''}>Ms.</label></div></div>
  <div class="box"><h2>Ảnh thẻ</h2><div class="row">
    <label class="btn ghost sm" style="margin:0">Chọn ảnh<input type="file" id="pick" accept="image/*" hidden></label>
    <label class="btn ghost sm" style="margin:0">Chụp selfie<input type="file" id="cam" accept="image/*" capture="user" hidden></label></div></div>
  <div class="box"><h2>Mẫu thẻ</h2><div class="tpls">${CONFIG.TEMPLATES.map(t =>
    `<button type="button" class="tpl" data-t="${t.id}" style="background:${t.bg}" aria-label="Mẫu ${t.id}" aria-pressed="${t.id === draft.card_template_id}"></button>`).join('')}</div></div>
  <details><summary>Tài khoản & bảo mật</summary>
    <label>Tên đăng nhập<input id="un" value="${esc(u.username)}" autocapitalize="none" placeholder="chưa có"></label>
    <label>Số điện thoại<input id="ph" value="${esc(u.phone)}" inputmode="numeric" maxlength="10" placeholder="chưa có"></label>
    ${pwField('np', 'Mật khẩu mới (bỏ trống nếu không đổi)', 'new-password')}
    ${pwField('cp', 'Mật khẩu hiện tại (cần khi đổi 3 mục trên)', 'current-password')}
  </details>
  <p class="msg" id="msg" role="alert"></p>
  <button class="btn" id="save">Lưu thay đổi</button>
  <button class="btn ghost" id="out">Đăng xuất</button>`;
  const redraw = () => $('#preview').innerHTML = cardHtml(view());
  app.querySelectorAll('input[name=pf]').forEach(r => r.onchange = () => { draft.namePrefix = r.value; redraw(); });
  app.querySelectorAll('.tpl').forEach(b => b.onclick = () => {
    draft.card_template_id = +b.dataset.t; redraw();
    app.querySelectorAll('.tpl').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  [$('#pick'), $('#cam')].forEach(i => i.onchange = async () => {
    if (!i.files[0]) return;
    try { newAvatar = await compress(i.files[0]); draft.avatar_url = newAvatar; redraw(); } catch (e) { $('#msg').textContent = 'Không đọc được ảnh này'; }
  });
  $('#out').onclick = logout;
  $('#save').onclick = e => run(e.target, async () => {
    const p = { namePrefix: draft.namePrefix, card_template_id: draft.card_template_id };
    const un = clean($('#un').value), ph = clean($('#ph').value), np = $('#np').value, cp = $('#cp').value;
    if (un !== u.username) p.username = un;
    if (ph !== u.phone) p.phone = ph;
    if (np) { checkPw(np); p.newPassword = np; }
    if ((p.username !== undefined || p.phone !== undefined || p.newPassword) && !cp) throw Error('Nhập mật khẩu hiện tại để đổi thông tin đăng nhập');
    if (cp) p.currentPassword = cp;
    const d = await api('updateProfile', p);
    if (newAvatar) { const a = await api('uploadAvatar', { image: newAvatar }); d.user.avatar_url = a.avatar_url; newAvatar = null; }
    setSession(d); editor();
    const m = $('#msg'); m.className = 'msg ok'; m.textContent = 'Đã lưu thay đổi';
  });
}

(async function boot() {
  if (S.token) { try { setSession(await api('getProfile')); return editor(); } catch (e) { localStorage.removeItem(LS); S.token = null; } }
  authView('login');
})();

const $ = (s, r = document) => r.querySelector(s), app = $('#app'), LS = 'ttv_token';
const S = { token: localStorage.getItem(LS), user: null };
const FONTS = ['Be Vietnam Pro', 'Roboto', 'Montserrat', 'Lora', 'Playfair Display', 'Dancing Script'];
const SIZES = [{ v: 14, l: 'Nhỏ' }, { v: 16, l: 'Vừa' }, { v: 19, l: 'Lớn' }];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = s => String(s || '').trim().toLowerCase();
const money = p => new Intl.NumberFormat('vi-VN').format(Math.round(p * 1000)) + 'đ'; // 10 điểm -> 10.000đ

// ---------- Validate (chỉ ở frontend; kiểm tra trùng do API trả về khi bấm nút) ----------
const vPhone = v => /^0\d{9}$/.test(v) ? '' : 'SĐT phải đủ 10 số';
const vUser = v => /^[a-z0-9_.@-]{3,30}$/.test(v) && /[a-z]/.test(v) ? '' : 'Tên đăng nhập viết liền không dấu, tối thiểu 3 ký tự, có ít nhất 1 chữ cái, vd alex_2k hoặc luna.102';
const vLogin = v => !v ? 'Vui lòng nhập SĐT hoặc tên đăng nhập' : /^\d+$/.test(v) ? vPhone(v) : vUser(v);
const vPw = p => /^\d{3,10}$/.test(p) ? '' : 'Mật khẩu gồm 3-10 chữ số';

async function api(action, data = {}) {
  let r;
  try { // text/plain => không bị preflight CORS
    r = await fetch(CONFIG.GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...data, action, token: S.token }) });
  } catch (e) { throw Error('Không kết nối được máy chủ, vui lòng thử lại'); }
  const j = await r.json();
  if (!j.ok) throw Error(j.error);
  return j.data;
}
function setSession(d) { S.user = d.user; if (d.token) { S.token = d.token; localStorage.setItem(LS, d.token); } }
function logout() { localStorage.removeItem(LS); S.token = null; S.user = null; authView(false); }
async function run(btn, fn) {
  const msg = $('#msg'), t = btn.textContent; msg.className = 'msg'; msg.textContent = ''; btn.disabled = true; btn.textContent = 'Đang xử lý…';
  try { await fn(); } catch (e) { msg.textContent = e.message; } finally { btn.disabled = false; btn.textContent = t; }
}

// ---------- Ô nhập ----------
const field = (id, label, hint, extra = '') => `<label>${label}<input id="${id}" ${extra}>${hint ? `<small class="hint">${hint}</small>` : ''}<small class="err" id="${id}-e" role="alert"></small></label>`;
const pwField = (id, label, ac, hint = '') => `<label>${label}<span class="pw"><input id="${id}" type="password" inputmode="numeric" maxlength="10" autocomplete="${ac}"><button type="button" class="eye" data-eye="${id}">Hiện</button></span>${hint ? `<small class="hint">${hint}</small>` : ''}<small class="err" id="${id}-e" role="alert"></small></label>`;
app.addEventListener('click', e => {
  const id = e.target.dataset?.eye; if (!id) return;
  const i = $('#' + id); i.type = i.type === 'password' ? 'text' : 'password'; e.target.textContent = i.type === 'password' ? 'Hiện' : 'Ẩn';
});
// Báo lỗi ngay khi nhập xong ô (change/blur). Trả về hàm kiểm tra để gọi lại khi bấm nút.
function check(id, fn) {
  const i = $('#' + id), e = $('#' + id + '-e');
  const go = () => { const m = fn(i.value); e.textContent = m; i.setAttribute('aria-invalid', !!m); return !m; };
  i.addEventListener('change', go); return go;
}

// ---------- Đăng nhập / Tạo tài khoản ----------
function authView(reg) {
  app.innerHTML = `<h1>Thẻ thành viên</h1>
  <form id="f" novalidate>
    ${field('login', 'SĐT hoặc tên đăng nhập', reg ? 'Nhập SĐT hoặc tên đăng nhập viết liền không dấu vd alex_2k' : '', 'autocomplete="username" autocapitalize="none"')}
    ${pwField('pw', 'Mật khẩu (gồm 3 - 10 chữ số)', reg ? 'new-password' : 'current-password', reg ? '3-10 chữ số' : '')}
    ${reg ? field('name', 'Tên của bạn', 'Dùng để hiển thị trên thẻ thành viên', 'autocomplete="name"') +
      `<div class="radios"><label><input type="radio" name="pf" value="Mr." checked>Mr.</label><label><input type="radio" name="pf" value="Ms.">Ms.</label></div>` : ''}
    <p class="msg" id="msg" role="alert"></p>
    <button class="btn" id="go">${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
  </form>
  <p class="switch">${reg ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} <button type="button" class="link" id="sw">${reg ? 'Đăng nhập' : 'Tạo tài khoản'}</button></p>`;
  $('#sw').onclick = () => authView(!reg);
  const checks = reg ? [check('login', v => vLogin(clean(v))), check('pw', vPw), check('name', v => v.trim() ? '' : 'Vui lòng nhập tên của bạn')] : [];
  $('#f').onsubmit = ev => {
    ev.preventDefault();
    run($('#go'), async () => {
      const loginInput = clean($('#login').value), password = $('#pw').value;
      if (!reg) {
        if (!loginInput || !password) throw Error('Vui lòng nhập SĐT/tên đăng nhập và mật khẩu');
        setSession(await api('login', { loginInput, password }));
      } else {
        if (checks.map(f => f()).includes(false)) { $('[aria-invalid=true]')?.focus(); throw Error('Vui lòng sửa các mục báo lỗi'); }
        setSession(await api('register', { loginInput, password, displayName: $('#name').value.trim().replace(/\s+/g, ' '), namePrefix: $('input[name=pf]:checked').value }));
      }
      editor();
    });
  };
}

// ---------- Thẻ ----------
function qrHtml(text) { // QR tự vẽ từ ma trận; thư viện lỗi/offline thì bỏ qua QR
  if (!text || typeof qrcode !== 'function') return '';
  try {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
    return `<div class="qr" role="img" aria-label="Mã QR ${esc(text)}"><svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}"/></svg></div>`;
  } catch (e) { return ''; }
}
const cardHtml = u => {
  const t = CONFIG.TEMPLATES.find(x => x.id === u.card_template_id) || CONFIG.TEMPLATES[0];
  const font = FONTS.includes(u.card_font) ? u.card_font : FONTS[0], size = +u.card_font_size || 16;
  const ini = (u.displayName || '?').trim().split(' ').pop()[0];
  return `<div class="card" style="background:${t.bg};color:${t.fg};font-family:'${font}',sans-serif;font-size:${size}px">
    <div class="top"><div class="av">${u.avatar_url ? `<img src="${esc(u.avatar_url)}" alt="Ảnh thẻ">` : esc(ini)}</div>
    <div class="who"><small>${esc(u.namePrefix)}</small><strong>${esc(u.displayName)}</strong></div></div>
    <div class="bot"><div class="pts"><small>Điểm tích lũy</small><span>${money(u.points)}</span></div>${qrHtml(u.phone || u.username)}</div></div>`;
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

// ---------- Lịch sử điểm ----------
const k = n => (Math.round(n * 100) / 100).toString().replace('.', ',') + 'k'; // 30 -> 30k, 1.5 -> 1,5k
const histInfo = h => {
  const t = h.tableAmountOriginal;
  if (h.type === 'earn' && h.earnRate != null && t != null)
    return `Tích điểm ${h.earnRate}% từ bill ${k(t)} tiền bàn`;
  if (h.type === 'redeem' && t != null) {
    const d = Math.abs(h.amount);
    return t > d ? `Giảm ${k(d)} • Tiền bàn còn ${k(t - d)}` : `Miễn phí tiền bàn (Giảm ${k(d)})`;
  }
  return h.note || ''; // dữ liệu cũ không có trường mới thì hiện note
};
const histRow = h => { const info = histInfo(h); return `<li><div><strong>${h.type === 'redeem' ? 'Đổi điểm' : 'Tích điểm'}</strong>
  <small>${new Date(h.createdAt).toLocaleString('vi-VN')}</small>${info ? `<small>${esc(info)}</small>` : ''}</div>
  <div class="amt ${h.amount < 0 ? 'neg' : 'pos'}">${h.amount > 0 ? '+' : ''}${money(h.amount)}<small>Còn ${money(h.pointAfter)}</small></div></li>`; };

// ---------- Chỉnh sửa ----------
function editor() {
  const u = S.user, draft = { namePrefix: u.namePrefix, card_template_id: u.card_template_id, card_font: u.card_font, card_font_size: u.card_font_size, avatar_url: u.avatar_url };
  let newAvatar = null;
  const view = () => ({ ...u, ...draft });
  app.innerHTML = `<h1>Thẻ của bạn</h1>
  <div id="preview">${cardHtml(view())}</div>
  <button type="button" class="btn ghost" id="hist">Lịch sử tích điểm & đổi điểm</button>
  <div class="box"><h2>Danh xưng</h2><div class="radios">
    <label><input type="radio" name="pf" value="Mr." ${u.namePrefix !== 'Ms.' ? 'checked' : ''}>Mr.</label>
    <label><input type="radio" name="pf" value="Ms." ${u.namePrefix === 'Ms.' ? 'checked' : ''}>Ms.</label></div></div>
  <div class="box"><h2>Ảnh thẻ</h2><div class="row">
    <label class="btn ghost sm" style="margin:0">Chọn ảnh<input type="file" id="pick" accept="image/*" hidden></label>
    <label class="btn ghost sm" style="margin:0">Chụp selfie<input type="file" id="cam" accept="image/*" capture="user" hidden></label></div></div>
  <div class="box"><h2>Mẫu thẻ</h2><div class="tpls">${CONFIG.TEMPLATES.map(t =>
    `<button type="button" class="tpl" data-t="${t.id}" style="background:${t.bg}" aria-label="Mẫu ${t.id}" aria-pressed="${t.id === draft.card_template_id}"></button>`).join('')}</div></div>
  <div class="box"><h2>Font chữ</h2><div class="opts">${FONTS.map(f =>
    `<button type="button" class="fbtn" data-f="${f}" style="font-family:'${f}'" aria-pressed="${f === draft.card_font}">${f}</button>`).join('')}</div></div>
  <div class="box"><h2>Cỡ chữ</h2><div class="opts sizes">${SIZES.map(s =>
    `<button type="button" class="sbtn" data-s="${s.v}" style="font-size:${s.v}px" aria-pressed="${s.v === draft.card_font_size}">${s.l}</button>`).join('')}</div></div>
  <details><summary>Tài khoản & bảo mật</summary>
    ${field('un', 'Tên đăng nhập', '', `value="${esc(u.username)}" autocapitalize="none" placeholder="chưa có"`)}
    ${field('ph', 'Số điện thoại', '', `value="${esc(u.phone)}" inputmode="numeric" maxlength="10" placeholder="chưa có"`)}
    ${pwField('np', 'Mật khẩu mới (bỏ trống nếu không đổi)', 'new-password', '3-10 chữ số')}
    <div id="cpWrap" hidden>${pwField('cp', 'Mật khẩu hiện tại', 'current-password', 'Nhập để xác nhận thay đổi')}</div>
  </details>
  <p class="msg" id="msg" role="alert"></p>
  <button class="btn" id="save">Lưu thay đổi</button>
  <button class="btn ghost" id="out">Đăng xuất</button>
  <dialog id="dlg"></dialog>`;
  const redraw = () => $('#preview').innerHTML = cardHtml(view());
  app.querySelectorAll('input[name=pf]').forEach(r => r.onchange = () => { draft.namePrefix = r.value; redraw(); });
  const pick = (sel, attr, key, conv) => app.querySelectorAll(sel).forEach(b => b.onclick = () => {
    draft[key] = conv(b.dataset[attr]); redraw();
    app.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  pick('.tpl', 't', 'card_template_id', Number); pick('.fbtn', 'f', 'card_font', String); pick('.sbtn', 's', 'card_font_size', Number);
  [$('#pick'), $('#cam')].forEach(i => i.onchange = async () => {
    if (!i.files[0]) return;
    try { newAvatar = await compress(i.files[0]); draft.avatar_url = newAvatar; redraw(); } catch (e) { $('#msg').textContent = 'Không đọc được ảnh này'; }
  });

  // Tài khoản & bảo mật: báo lỗi ngay khi nhập xong; chỉ hiện ô mật khẩu hiện tại khi có thay đổi
  const chkUn = check('un', v => (v = clean(v)) ? vUser(v) : ''), chkPh = check('ph', v => (v = clean(v)) ? vPhone(v) : ''),
    chkNp = check('np', v => v ? vPw(v) : '');
  const needCp = () => clean($('#un').value) !== u.username || clean($('#ph').value) !== u.phone || !!$('#np').value;
  ['un', 'ph', 'np'].forEach(id => $('#' + id).addEventListener('input', () => { $('#cpWrap').hidden = !needCp(); }));

  $('#hist').onclick = async () => {
    const dlg = $('#dlg'); dlg.innerHTML = '<h2>Lịch sử điểm</h2><p>Đang tải…</p>'; dlg.showModal();
    let body;
    try {
      const { items } = await api('getHistory');
      body = items.length ? `<ul class="hist">${items.map(histRow).join('')}</ul>` : '<p>Chưa có giao dịch nào.</p>';
    } catch (e) { body = `<p class="msg">${esc(e.message)}</p>`; }
    dlg.innerHTML = `<h2>Lịch sử điểm</h2>${body}<button type="button" class="btn" data-close>Đóng</button>`;
  };
  $('#dlg').onclick = e => { if (e.target.hasAttribute('data-close') || e.target === $('#dlg')) $('#dlg').close(); };
  $('#out').onclick = logout;
  $('#save').onclick = e => run(e.target, async () => {
    if ([chkUn(), chkPh(), chkNp()].includes(false)) throw Error('Vui lòng sửa các mục báo lỗi');
    const un = clean($('#un').value), ph = clean($('#ph').value), np = $('#np').value;
    if (!un && !ph) throw Error('Cần giữ lại ít nhất SĐT hoặc tên đăng nhập');
    const p = { namePrefix: draft.namePrefix, card_template_id: draft.card_template_id, card_font: draft.card_font, card_font_size: draft.card_font_size };
    if (un !== u.username) p.username = un;
    if (ph !== u.phone) p.phone = ph;
    if (np) p.newPassword = np;
    if (needCp()) { p.currentPassword = $('#cp').value; if (!p.currentPassword) throw Error('Nhập mật khẩu hiện tại để xác nhận thay đổi'); }
    const d = await api('updateProfile', p); // tại đây API mới kiểm tra trùng SĐT/tên đăng nhập
    if (newAvatar) { const a = await api('uploadAvatar', { image: newAvatar }); d.user.avatar_url = a.avatar_url; newAvatar = null; }
    setSession(d); editor();
    const m = $('#msg'); m.className = 'msg ok'; m.textContent = 'Đã lưu thay đổi';
  });
}

(async function boot() {
  if (S.token) { try { setSession(await api('getProfile')); return editor(); } catch (e) { localStorage.removeItem(LS); S.token = null; } }
  authView(false);
})();

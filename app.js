const $ = (s, r = document) => r.querySelector(s), app = $('#app'), LS = 'ttv_token';
const S = { token: localStorage.getItem(LS), user: null };
const FONTS = ['Be Vietnam Pro', 'Roboto', 'Montserrat', 'Lora', 'Playfair Display', 'Dancing Script'];
const SIZES = [{ v: 14, l: 'Nhỏ' }, { v: 16, l: 'Vừa' }, { v: 19, l: 'Lớn' }];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clean = s => String(s || '').trim().toLowerCase();
const money = p => new Intl.NumberFormat('vi-VN').format(Math.round(p * 1000)) + 'đ'; // 10 điểm -> 10.000đ

// 6 mẫu thẻ (id 1-6 khớp với backend). c = 3 màu nền chéo, fg = màu chữ, ac = màu nhấn
const TPLS = [
  { id: 1, c: ['#08080c', '#1a1710', '#33290f'], fg: '#f6e7c1', ac: '#e2bb5a' }, // Obsidian Gold
  { id: 2, c: ['#03231c', '#0a4d3d', '#14866b'], fg: '#eafff7', ac: '#8cf0cb' }, // Emerald
  { id: 3, c: ['#170c33', '#4a2bb0', '#e0489f'], fg: '#ffffff', ac: '#ffd3f1' }, // Aurora
  { id: 4, c: ['#2a1019', '#8c3d58', '#f0a58f'], fg: '#fff6f1', ac: '#ffe1cf' }, // Rosé
  { id: 5, c: ['#040f2b', '#0a3a9c', '#1fb6e6'], fg: '#ffffff', ac: '#a5f1ff' }, // Ocean
  { id: 6, c: ['#faf6ec', '#efe6d2', '#d8c8a4'], fg: '#2b2314', ac: '#8f6f22' }  // Pearl
].map(t => ({ ...t, bg: `linear-gradient(135deg,${t.c[0]} 0%,${t.c[1]} 55%,${t.c[2]} 100%)` }));
const tplOf = id => TPLS.find(x => x.id === id) || TPLS[0];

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
  <p class="sub">${reg ? 'Tạo thẻ của riêng bạn chỉ trong 30 giây' : 'Đăng nhập để xem điểm và thẻ của bạn'}</p>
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
const qrText = u => u.phone || u.username;
function qrHtml(text) { // QR tự vẽ từ ma trận; thư viện lỗi/offline thì bỏ qua QR
  if (!text || typeof qrcode !== 'function') return '';
  try {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
    return `<div class="qr" role="img" aria-label="Mã QR ${esc(text)}"><svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}"/></svg></div>`;
  } catch (e) { return ''; }
}
const ptsK = m => m.length > 11 ? .7 : m.length > 9 ? .83 : m.length > 7 ? .93 : 1; // số điểm dài thì chữ nhỏ lại
const initialOf = u => (((u.displayName || '?').trim().split(' ').pop() || '?')[0] || '?').toUpperCase();
const cardHtml = (u, enter) => {
  const t = tplOf(u.card_template_id);
  const font = FONTS.includes(u.card_font) ? u.card_font : FONTS[0], size = +u.card_font_size || 16;
  return `<div class="card${enter ? ' enter' : ''}" style="--c1:${t.c[0]};--c2:${t.c[1]};--c3:${t.c[2]};--fg:${t.fg};--ac:${t.ac};font-family:'${font}',sans-serif;--s:${size / 16}">
    <i class="orb o1"></i><i class="orb o2"></i><i class="glare"></i>
    <div class="c-top"><span class="brand">Thẻ thành viên</span><span class="chip" aria-hidden="true"></span></div>
    <div class="c-mid"><div class="av">${u.avatar_url ? `<img src="${esc(u.avatar_url)}" alt="Ảnh thẻ">` : `<b class="ini">${esc(initialOf(u))}</b>`}</div>
    <div class="who"><small>${esc(u.namePrefix)}</small><strong>${esc(u.displayName)}</strong></div></div>
    <div class="c-bot"><div class="pts"><small>Điểm tích lũy</small><span data-pts="${+u.points || 0}" style="--k:${ptsK(money(u.points || 0))}">${money(u.points || 0)}</span></div>${qrHtml(qrText(u))}</div></div>`;
};
function countUp(el) { // điểm chạy từ 0 lên khi mở thẻ
  if (!el) return;
  const to = +el.dataset.pts || 0;
  if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now();
  const step = t => { const p = Math.min(1, (t - t0) / 900); el.textContent = money(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// ---------- Tải thẻ thành ảnh (tự vẽ bằng canvas, không cần thư viện ngoài) ----------
const CW = 1000, CH = 630;
const hexA = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
function rrPath(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function fitText(c, text, maxW) {
  if (c.measureText(text).width <= maxW) return text;
  while (text.length > 1 && c.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}
const loadImg = src => new Promise((ok, no) => {
  const i = new Image();
  if (!src.startsWith('data:')) { i.crossOrigin = 'anonymous'; src += (src.includes('?') ? '&' : '?') + 'cors=1'; } // tránh dùng bản ảnh cache không có CORS
  i.onload = () => ok(i); i.onerror = no; i.src = src;
});
function wrapLines(c, str, maxW, maxLines) { // ngắt dòng giống trình duyệt: theo từ, từ quá dài thì cắt theo ký tự
  const out = []; let cur = '';
  for (const word of str.split(/\s+/).filter(Boolean)) {
    let w = word;
    const t = cur ? cur + ' ' + w : w;
    if (c.measureText(t).width <= maxW) { cur = t; continue; }
    if (cur) { out.push(cur); cur = ''; }
    while (c.measureText(w).width > maxW && w.length > 1) {
      let n = w.length; while (n > 1 && c.measureText(w.slice(0, n)).width > maxW) n--;
      out.push(w.slice(0, n)); w = w.slice(n);
    }
    cur = w;
  }
  if (cur) out.push(cur);
  if (out.length > maxLines) { const rest = out.slice(maxLines - 1).join(' '); out.length = maxLines - 1; out.push(fitText(c, rest, maxW)); }
  return out.length ? out : [''];
}
// Vẽ ảnh dựa trên chính thẻ đang hiển thị: lấy vị trí/kích thước/font của từng phần tử trong DOM rồi nhân tỉ lệ => bố cục luôn giống màn hình
async function renderCard(u) {
  const card = $('#tilt .card');
  if (!card) throw Error('Không tìm thấy thẻ để xuất ảnh');
  const t = tplOf(u.card_template_id), fam = FONTS.includes(u.card_font) ? u.card_font : FONTS[0];
  const SC = 2000 / card.offsetWidth, W = Math.round(card.offsetWidth * SC), H = Math.round(card.offsetHeight * SC);
  await Promise.all([400, 600, 700].map(w => document.fonts.load(`${w} 40px "${fam}"`).catch(() => {})));
  let img = null, avatarFailed = false;
  if (u.avatar_url) { try { img = await loadImg(u.avatar_url); } catch (e) { avatarFailed = true; } }

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), native = 'letterSpacing' in c;
  const px = v => (parseFloat(v) || 0) * SC;
  const rel = el => { let x = 0, y = 0, e = el; while (e && e !== card) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x * SC, y: y * SC, w: el.offsetWidth * SC, h: el.offsetHeight * SC }; };
  const text = (el, str, o = {}) => {
    const s = getComputedStyle(el), r = rel(el), size = px(s.fontSize), ls = px(s.letterSpacing);
    if (s.textTransform === 'uppercase') str = str.toUpperCase();
    c.save(); c.globalAlpha = +s.opacity; c.fillStyle = s.color; c.font = `${s.fontWeight} ${size}px "${fam}", sans-serif`;
    c.textBaseline = 'middle'; c.textAlign = o.center ? 'center' : 'left';
    if (native) c.letterSpacing = ls + 'px';
    const x = o.center ? r.x + r.w / 2 : r.x;
    const draw = (line, y) => {
      if (ls && !native) { let cx = x; for (const ch of line) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + ls; } } else c.fillText(line, x, y);
    };
    if (o.wrap) { const lh = px(s.lineHeight) || size * 1.2; wrapLines(c, str, r.w, o.wrap).forEach((ln, i) => draw(ln, r.y + lh * (i + .5))); }
    else draw(o.fit ? fitText(c, str, r.w) : str, r.y + r.h / 2);
    c.restore();
  };

  // nền + hiệu ứng (cắt theo bo góc)
  const R = px(getComputedStyle(card).borderTopLeftRadius);
  c.save(); rrPath(c, 0, 0, W, H, R); c.clip();
  const o = (W + H) * 0.25, g = c.createLinearGradient(W / 2 - o, H / 2 - o, W / 2 + o, H / 2 + o); // 135deg như CSS
  g.addColorStop(0, t.c[0]); g.addColorStop(.55, t.c[1]); g.addColorStop(1, t.c[2]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(255,255,255,.05)'; c.lineWidth = W * .001;
  for (let r = W * .014; r < W * 1.2; r += W * .015) { c.beginPath(); c.arc(W, 0, r, 0, Math.PI * 2); c.stroke(); }
  card.querySelectorAll('.orb').forEach(el => {
    const r = rel(el), cx = r.x + r.w / 2, cy = r.y + r.h / 2, rad = r.w * 0.707 * 0.65, rg = c.createRadialGradient(cx, cy, 0, cx, cy, rad);
    rg.addColorStop(0, hexA(t.ac, .3)); rg.addColorStop(1, hexA(t.ac, 0)); c.fillStyle = rg; c.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  });
  const sg = c.createLinearGradient(0, 0, W, H * .65);
  sg.addColorStop(.35, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.1)'); sg.addColorStop(.65, 'rgba(255,255,255,0)');
  c.fillStyle = sg; c.fillRect(0, 0, W, H);
  c.restore();
  rrPath(c, SC / 2, SC / 2, W - SC, H - SC, R); c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = SC; c.stroke();

  // thương hiệu
  text(card.querySelector('.brand'), 'Thẻ thành viên');

  // chip
  const chip = card.querySelector('.chip'), cr = rel(chip);
  c.save(); rrPath(c, cr.x, cr.y, cr.w, cr.h, px(getComputedStyle(chip).borderTopLeftRadius)); c.clip();
  const cg = c.createLinearGradient(cr.x, cr.y, cr.x + cr.w, cr.y + cr.h);
  cg.addColorStop(0, '#f6e3a1'); cg.addColorStop(.5, '#c9a24a'); cg.addColorStop(1, '#f1d98f');
  c.fillStyle = cg; c.fillRect(cr.x, cr.y, cr.w, cr.h);
  c.fillStyle = 'rgba(0,0,0,.25)';
  c.fillRect(cr.x + cr.w * .32, cr.y, cr.w * .02, cr.h); c.fillRect(cr.x + cr.w * .66, cr.y, cr.w * .02, cr.h);
  c.fillRect(cr.x, cr.y + cr.h * .46, cr.w, cr.h * .08);
  c.restore();

  // ảnh đại diện
  const av = card.querySelector('.av'), ar = rel(av), ax = ar.x + ar.w / 2, ay = ar.y + ar.h / 2, rad = ar.w / 2;
  c.beginPath(); c.arc(ax, ay, rad, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
  if (img) {
    c.save(); c.beginPath(); c.arc(ax, ay, rad, 0, Math.PI * 2); c.clip();
    const m = Math.min(img.width, img.height);
    c.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, ar.x, ar.y, ar.w, ar.h); c.restore();
  } else {
    const ini = av.querySelector('.ini'); if (ini) text(ini, initialOf(u), { center: true });
  }
  { const lw = W * .0025; c.beginPath(); c.arc(ax, ay, rad + lw / 2, 0, Math.PI * 2); c.strokeStyle = t.ac; c.lineWidth = lw; c.stroke(); }

  // danh xưng, tên, điểm
  text(card.querySelector('.who small'), String(u.namePrefix || ''));
  text(card.querySelector('.who strong'), String(u.displayName || ''), { wrap: 2 });
  text(card.querySelector('.pts small'), 'Điểm tích lũy');
  text(card.querySelector('.pts span'), money(u.points || 0));

  // QR
  const qe = card.querySelector('.qr'), qt = qrText(u);
  if (qe && qt && typeof qrcode === 'function') {
    try {
      const r = rel(qe), pad = px(getComputedStyle(qe).paddingLeft);
      rrPath(c, r.x, r.y, r.w, r.h, px(getComputedStyle(qe).borderTopLeftRadius)); c.fillStyle = '#fff'; c.fill();
      const q = qrcode(0, 'M'); q.addData(qt); q.make();
      const n = q.getModuleCount(), m = (r.w - 2 * pad) / n; c.fillStyle = '#000';
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (q.isDark(a, b)) {
        const x0 = Math.floor(r.x + pad + b * m), y0 = Math.floor(r.y + pad + a * m);
        c.fillRect(x0, y0, Math.ceil(r.x + pad + (b + 1) * m) - x0, Math.ceil(r.y + pad + (a + 1) * m) - y0);
      }
    } catch (e) { /* bỏ qua QR */ }
  }
  return { canvas: cv, avatarFailed };
}
const slug = s => String(s || 'the').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'the';
async function downloadCard(u) {
  const { canvas, avatarFailed } = await renderCard(u);
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  if (!blob) throw Error('Không tạo được ảnh thẻ, vui lòng thử lại');
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = 'the-thanh-vien-' + slug(u.displayName) + '.png';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  return avatarFailed;
}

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
  <div id="preview" class="stage"><div id="tilt" class="tilt">${cardHtml(view(), true)}</div></div>
  <div class="actions">
    <button type="button" class="btn" id="dl">⬇ Tải ảnh thẻ</button>
    <button type="button" class="btn ghost" id="hist">Lịch sử điểm</button>
  </div>
  <div class="box"><h2>Danh xưng</h2><div class="radios">
    <label><input type="radio" name="pf" value="Mr." ${u.namePrefix !== 'Ms.' ? 'checked' : ''}>Mr.</label>
    <label><input type="radio" name="pf" value="Ms." ${u.namePrefix === 'Ms.' ? 'checked' : ''}>Ms.</label></div></div>
  <div class="box"><h2>Ảnh thẻ</h2><div class="row">
    <label class="btn ghost sm" style="margin:0">Chọn ảnh<input type="file" id="pick" accept="image/*" hidden></label>
    <label class="btn ghost sm" style="margin:0">Chụp selfie<input type="file" id="cam" accept="image/*" capture="user" hidden></label></div></div>
  <div class="box"><h2>Mẫu thẻ</h2><div class="tpls">${TPLS.map(t =>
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
  const redraw = () => { $('#tilt').innerHTML = cardHtml(view()); };
  countUp($('#tilt .pts span'));

  // Thẻ nghiêng 3D theo con trỏ/ngón tay + ánh sáng phản chiếu
  const st = $('#preview'), tl = $('#tilt');
  st.addEventListener('pointermove', ev => {
    const r = st.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    tl.style.transition = 'transform .08s'; tl.style.transform = `rotateY(${(x - .5) * 16}deg) rotateX(${(.5 - y) * 12}deg)`;
    tl.style.setProperty('--mx', x * 100 + '%'); tl.style.setProperty('--my', y * 100 + '%'); tl.classList.add('hot');
  });
  st.addEventListener('pointerleave', () => { tl.style.transition = ''; tl.style.transform = ''; tl.classList.remove('hot'); });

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

  // Tải ảnh thẻ đúng như đang xem trên màn hình (kể cả phần chưa lưu)
  $('#dl').onclick = e => run(e.currentTarget, async () => {
    const noAvatar = await downloadCard(view());
    const m = $('#msg'); m.className = 'msg ok';
    m.textContent = noAvatar ? 'Đã tải thẻ (chưa kèm ảnh đại diện do máy chủ ảnh chưa cho phép)' : 'Đã tải ảnh thẻ về máy';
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

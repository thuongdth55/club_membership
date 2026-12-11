/**
 * THẺ THÀNH VIÊN - GAS backend (proxy duy nhất tới Firebase RTDB + Cloud Storage)
 * Cài đặt: chạy setup() 1 lần, rồi vào Project Settings > Script properties thêm:
 *   FIREBASE_URL = https://<project>-default-rtdb.<region>.firebasedatabase.app
 *   BUCKET       = <project>.firebasestorage.app   (hoặc <project>.appspot.com)
 * Tài khoản Google chủ script phải là Owner/Editor của project Firebase.
 * KHÔNG đổi PEPPER sau khi đã có user (sẽ làm hỏng mật khẩu cũ).
 */
const P = PropertiesService.getScriptProperties();
const CFG = { TEMPLATES: 6, MAX_FAIL: 5, SESSION_DAYS: 30,
  FONTS: ['Be Vietnam Pro', 'Roboto', 'Montserrat', 'Lora', 'Playfair Display', 'Dancing Script'], SIZES: [14, 16, 19] };
const BAD = 'Tên đăng nhập/SĐT không đúng';
const LOCK = 'Liên hệ chủ quán để đổi mật khẩu';

const E = m => { const e = new Error(m); e.user = true; return e; };

// ---------- Firebase REST (link & quyền chỉ nằm ở Script Properties) ----------
function fb_(method, path, body, query) {
  const auth = P.getProperty('FIREBASE_SECRET')
    ? 'auth=' + P.getProperty('FIREBASE_SECRET')
    : 'access_token=' + ScriptApp.getOAuthToken();
  const opt = { method: method, muteHttpExceptions: true };
  if (body !== undefined) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(body); }
  const url = P.getProperty('FIREBASE_URL').replace(/\/$/, '') + '/loyalty_cards' + (path ? '/' + path : '') + '.json?' + auth + (query || '');
  const r = UrlFetchApp.fetch(url, opt);
  if (r.getResponseCode() >= 300) throw new Error('DB ' + r.getResponseCode() + ' ' + r.getContentText());
  return JSON.parse(r.getContentText());
}

// ---------- Băm & token ----------
function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}
const pwHash_ = (uid, pw) => sha_(P.getProperty('PEPPER') + ':' + uid + ':' + pw);
const sign_ = s => Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, P.getProperty('TOKEN_SECRET')));

// Token gắn với passwordHash => đổi mật khẩu sẽ vô hiệu token cũ
function mkToken_(uid, u) {
  const b = uid + '|' + (Date.now() + CFG.SESSION_DAYS * 864e5);
  return b + '|' + sign_(b + '|' + u.passwordHash.slice(0, 16));
}
function auth_(token) {
  const [uid, exp, sig] = String(token || '').split('|');
  const bad = E('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  if (!/^uid_\d+$/.test(uid || '') || Date.now() > +exp) throw bad;
  const u = fb_('GET', 'users/' + uid);
  if (!u || sign_(uid + '|' + exp + '|' + u.passwordHash.slice(0, 16)) !== sig) throw bad;
  return { uid: uid, u: u };
}

// ---------- Validate ----------
// Không kiểm tra định dạng username/SĐT (frontend đã kiểm tra). Chỉ chuẩn hóa và mã hóa thành key an toàn.
const norm_ = raw => String(raw || '').trim().toLowerCase();
// a-z, 0-9, _, - giữ nguyên (khớp dữ liệu cũ); ký tự khác -> ~<mã hex>~ để không phá đường dẫn/khóa Firebase
const key_ = s => s.replace(/[^a-z0-9_\-]/g, c => '~' + c.codePointAt(0).toString(16) + '~');
function checkPw_(p) { if (!/^\d{3,10}$/.test(String(p || ''))) throw E('Mật khẩu gồm 3-10 chữ số'); }
const prefix_ = p => (p === 'Ms.' ? 'Ms.' : 'Mr.');
const pub_ = (uid, u) => ({
  uid: uid, username: u.username || '', phone: u.phone || '', displayName: u.displayName,
  namePrefix: u.namePrefix, card_template_id: u.card_template_id || 1,
  avatar_url: u.avatar_url || '', points: u.points || 0,
  card_font: u.card_font || CFG.FONTS[0], card_font_size: u.card_font_size || 16
}); // không bao giờ trả passwordHash / failedLogins

// ---------- Actions ----------
const ACTIONS = {
  register: d => {
    const name = String(d.displayName || '').trim().replace(/\s+/g, ' ');
    if (!name || name.length > 60) throw E('Vui lòng nhập tên của bạn (tối đa 60 ký tự)');
    const login = norm_(d.loginInput), isPhone = /^\d+$/.test(login), K = key_(login);
    if (!login) throw E('Vui lòng nhập SĐT hoặc tên đăng nhập');
    checkPw_(d.password);
    if (fb_('GET', 'login_ids/' + K) !== null)
      throw E(isPhone ? 'SĐT này đã có tài khoản' : 'Tên đăng nhập này đã được dùng');
    const n = (fb_('GET', 'meta/uidCounter') || 100) + 1, uid = 'uid_' + n;
    const u = {
      username: isPhone ? '' : login, phone: isPhone ? login : '',
      displayName: name, namePrefix: prefix_(d.namePrefix), card_template_id: 1,
      passwordHash: pwHash_(uid, d.password), avatar_url: '', points: 0, failedLogins: 0, createdAt: Date.now()
    };
    fb_('PATCH', '', { ['login_ids/' + K]: uid, ['users/' + uid]: u, 'meta/uidCounter': n }); // atomic
    return { token: mkToken_(uid, u), user: pub_(uid, u) };
  },

  login: d => {
    const login = norm_(d.loginInput), pw = String(d.password || '');
    // Điều kiện duy nhất: quá 30 ký tự hoặc mật khẩu có ký tự không phải số => báo sai luôn, không đọc DB
    if (!login || login.length > 30) throw E(BAD);
    if (/\D/.test(pw)) throw E('Mật khẩu không đúng');
    const uid = fb_('GET', 'login_ids/' + key_(login));
    if (!uid) throw E(BAD);
    const u = fb_('GET', 'users/' + uid);
    if (!u) throw E(BAD);
    const fails = u.failedLogins || 0;
    if (fails >= CFG.MAX_FAIL) throw E(LOCK);
    if (pwHash_(uid, pw) !== u.passwordHash) {
      fb_('PUT', 'users/' + uid + '/failedLogins', fails + 1);
      throw E(fails + 1 >= CFG.MAX_FAIL ? LOCK : 'Mật khẩu không đúng. Bạn còn ' + (CFG.MAX_FAIL - fails - 1) + ' lần thử');
    }
    if (fails) fb_('PUT', 'users/' + uid + '/failedLogins', 0);
    return { token: mkToken_(uid, u), user: pub_(uid, u) };
  },

  getProfile: d => { const a = auth_(d.token); return { user: pub_(a.uid, a.u) }; },

  getHistory: d => {
    const a = auth_(d.token);
    const h = fb_('GET', 'point_history/' + a.uid, undefined, '&orderBy=%22%24key%22&limitToLast=50') || {};
    const items = Object.keys(h).map(k => h[k]).sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0))
      .map(x => ({ billId: x.billId || '', type: x.type, amount: x.amount, pointAfter: x.pointAfter, note: x.note || '', createdAt: x.createdAt }));
    return { items: items };
  },

  updateProfile: d => {
    const a = auth_(d.token), uid = a.uid, u = a.u, up = {};
    if (d.namePrefix) up['users/' + uid + '/namePrefix'] = prefix_(d.namePrefix);
    if (d.card_template_id != null) {
      const t = +d.card_template_id;
      if (!Number.isInteger(t) || t < 1 || t > CFG.TEMPLATES) throw E('Mẫu thẻ không hợp lệ');
      up['users/' + uid + '/card_template_id'] = t;
    }
    if (d.card_font != null) {
      if (CFG.FONTS.indexOf(d.card_font) < 0) throw E('Font chữ không hợp lệ');
      up['users/' + uid + '/card_font'] = d.card_font;
    }
    if (d.card_font_size != null) {
      if (CFG.SIZES.indexOf(+d.card_font_size) < 0) throw E('Cỡ chữ không hợp lệ');
      up['users/' + uid + '/card_font_size'] = +d.card_font_size;
    }
    const sensitive = d.newPassword || d.username !== undefined || d.phone !== undefined;
    if (sensitive && pwHash_(uid, String(d.currentPassword || '')) !== u.passwordHash) throw E('Mật khẩu hiện tại không đúng');
    let newHash = null;
    if (d.newPassword) { checkPw_(d.newPassword); newHash = pwHash_(uid, d.newPassword); up['users/' + uid + '/passwordHash'] = newHash; }
    const fin = { username: u.username || '', phone: u.phone || '' };
    ['username', 'phone'].forEach(f => {
      if (d[f] === undefined) return;
      const v = norm_(d[f]);
      if (v === fin[f]) return;
      if (v) {
        if (fb_('GET', 'login_ids/' + key_(v)) !== null) throw E((f === 'phone' ? 'SĐT' : 'Tên đăng nhập') + ' này đã có người dùng');
        up['login_ids/' + key_(v)] = uid;
      }
      if (fin[f]) up['login_ids/' + key_(fin[f])] = null;
      up['users/' + uid + '/' + f] = v; fin[f] = v;
    });
    if (!fin.username && !fin.phone) throw E('Cần giữ lại ít nhất SĐT hoặc tên đăng nhập');
    if (Object.keys(up).length) fb_('PATCH', '', up);
    const nu = fb_('GET', 'users/' + uid);
    return { user: pub_(uid, nu), token: newHash ? mkToken_(uid, nu) : undefined };
  },

  uploadAvatar: d => {
    const a = auth_(d.token);
    const bytes = Utilities.base64Decode(String(d.image || '').replace(/^data:image\/\w+;base64,/, ''));
    if (bytes.length > 300000) throw E('Ảnh quá lớn');
    if (bytes[0] !== -1 || bytes[1] !== -40) throw E('Chỉ nhận ảnh JPEG');
    const bucket = P.getProperty('BUCKET'), name = 'members/' + a.uid + '.jpg';
    const r = UrlFetchApp.fetch('https://storage.googleapis.com/upload/storage/v1/b/' + bucket + '/o?uploadType=media&name=' + encodeURIComponent(name), {
      method: 'post', contentType: 'image/jpeg', payload: bytes,
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true
    });
    if (r.getResponseCode() >= 300) throw new Error('GCS ' + r.getContentText());
    const url = 'https://storage.googleapis.com/' + bucket + '/' + name + '?v=' + Date.now();
    fb_('PUT', 'users/' + a.uid + '/avatar_url', url);
    return { avatar_url: url };
  }
};

// ---------- Web app entry ----------
function doGet() { return ContentService.createTextOutput('OK'); }
function doPost(e) {
  const lock = LockService.getScriptLock();
  let out;
  try {
    const d = JSON.parse(e.postData.contents), fn = ACTIONS[d.action];
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, d.action)) throw E('Yêu cầu không hợp lệ');
    lock.waitLock(20000);
    out = { ok: true, data: fn(d) };
  } catch (err) {
    if (!err.user) console.error(err);
    out = { ok: false, error: err.user ? err.message : 'Lỗi hệ thống, vui lòng thử lại sau' };
  } finally { try { lock.releaseLock(); } catch (_) {} }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- Chạy tay trong editor ----------
function setup() {
  if (!P.getProperty('PEPPER')) P.setProperty('PEPPER', Utilities.getUuid());
  if (!P.getProperty('TOKEN_SECRET')) P.setProperty('TOKEN_SECRET', Utilities.getUuid() + Utilities.getUuid());
  Logger.log('Xong. Hãy thêm FIREBASE_URL và BUCKET vào Script properties.');
}
// Chủ quán đặt lại mật khẩu + mở khóa: sửa 2 hằng số rồi bấm Run
function adminResetPassword() {
  const LOGIN = '0812345678', NEW_PW = '123';
  const uid = fb_('GET', 'login_ids/' + key_(norm_(LOGIN)));
  if (!uid) throw new Error('Không tìm thấy tài khoản');
  checkPw_(NEW_PW);
  fb_('PATCH', 'users/' + uid, { passwordHash: pwHash_(uid, NEW_PW), failedLogins: 0 });
  Logger.log('Đã đặt lại mật khẩu cho ' + uid);
}
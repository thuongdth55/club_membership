// Hằng số giao diện: font, cỡ chữ, 6 mẫu thẻ
export const FONTS = ['Be Vietnam Pro', 'Roboto', 'Montserrat', 'Lora', 'Playfair Display', 'Dancing Script'];
export const SIZES = [{ v: 14, l: 'Nhỏ' }, { v: 16, l: 'Vừa' }, { v: 19, l: 'Lớn' }];

// 6 mẫu thẻ (id 1-6 khớp với backend). c = 3 màu nền chéo, fg = màu chữ, ac = màu nhấn
export const TPLS = [
  { id: 1, c: ['#08080c', '#1a1710', '#33290f'], fg: '#f6e7c1', ac: '#e2bb5a' }, // Obsidian Gold
  { id: 2, c: ['#03231c', '#0a4d3d', '#14866b'], fg: '#eafff7', ac: '#8cf0cb' }, // Emerald
  { id: 3, c: ['#170c33', '#4a2bb0', '#e0489f'], fg: '#ffffff', ac: '#ffd3f1' }, // Aurora
  { id: 4, c: ['#2a1019', '#8c3d58', '#f0a58f'], fg: '#fff6f1', ac: '#ffe1cf' }, // Rosé
  { id: 5, c: ['#040f2b', '#0a3a9c', '#1fb6e6'], fg: '#ffffff', ac: '#a5f1ff' }, // Ocean
  { id: 6, c: ['#faf6ec', '#efe6d2', '#d8c8a4'], fg: '#2b2314', ac: '#8f6f22' }  // Pearl
].map(t => ({ ...t, bg: `linear-gradient(135deg,${t.c[0]} 0%,${t.c[1]} 55%,${t.c[2]} 100%)` }));
export const tplOf = id => TPLS.find(x => x.id === id) || TPLS[0];

// Mỗi font có độ lớn thị giác khác nhau (Montserrat to, Dancing Script nhỏ) => nhân hệ số để chữ trên thẻ trông đều nhau
export const FONT_SCALE = { 'Be Vietnam Pro': 1, 'Roboto': 1.05, 'Montserrat': 0.9, 'Lora': 1.03, 'Playfair Display': 0.96, 'Dancing Script': 1.3 };
export const fontScale = f => FONT_SCALE[f] || 1;

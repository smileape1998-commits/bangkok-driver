/* หน้าตาเมือง: วางชิ้นส่วนจาก art/city.blend ลงบนตึกที่ city.js จัดผังไว้แล้ว
   ผนัง พื้นร้าน และเสาไฟอยู่ในก้อนที่เห็นตลอด ส่วนรายละเอียดอยู่ในช่องใกล้ตัว (Cell) สุ่มด้วยเลขชุดของตัวเอง ผังเมืองจึงไม่ขยับ */
import { rgb, seeded } from './core.js';
import { into } from './dress.js';
import { scene, stall, wall as block } from './routine.js';
const G = 3.4, BAND = 1, F0 = G + BAND, FL = 3, IN = 1.4, CREAM = '#f3ead8';
/* สีหลังร้านที่เห็นจากไกล และเรืองตอนกลางคืน */
const BACK = { gold: '#d24a34', noodle: '#ffe0aa', glass: '#eaf4ff', market: '#ffdc96', general: '#fff0cc', cafe: '#f5bf86', mall: '#fff4e6', lobby: '#ffe2b4', gate: '#e8c79a', half: '#ffe6b8' };
const STYLE = {
  yaowarat: { bays: ['gold', 'noodle', 'market', 'general', 'shut', 'gold', 'half', 'noodle', 'general'], awn: ['aw_scallop', 'aw_scallop', 'aw_tin'], tint: ['#d8433c', '#2f8f7a', '#f0a030', '#3f6fc0', '#c8503c'] },
  siam: { bays: ['glass', 'cafe', 'glass', 'general', 'noodle', 'half'], awn: ['aw_scallop', 'aw_slab'], tint: ['#3f7fd6', '#f06a8a', '#2fa088', '#ffb83d', '#6a5fd0'] },
  sukhumvit: { bays: ['cafe', 'glass', 'general', 'noodle', 'glass', 'shut'], awn: ['aw_slab', 'aw_scallop', 'aw_tin'], tint: ['#2f9a78', '#f07a4a', '#3f7fd6', '#ffb83d', '#d8545c'] }
};
const SOI = ['gate', 'shut', 'gate', 'half', 'general', 'noodle', 'gate', 'market'], SHUT = ['#8fa3b8', '#6fa58f', '#b7bcc6', '#c9a46a', '#7f93c0', '#b8705c'], LEAVES = ['#5f9e4a', '#4a8f52', '#7bb04e', '#6aa844'];
export function makeBlocks({ P, near, glow, signs, PAL }) {
  const shade = (c, k) => rgb(c).map(v => Math.min(1, v * k)); let r = seeded(1); const pick = a => a[Math.floor(r() * a.length)];
  const local = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (a, b) => [x + a * c + b * s, z - a * s + b * c]; };
  /* แผ่นผนังในพิกัดตึก: หน้า f หลัง b ซ้าย l ขวา r บน t */
  const wall = (K, at, yaw, x0, x1, y0, y1, z0, z1, col, faces, { k = 0, v = 0, roof = col, rk = 0 } = {}) => {
    if (typeof col === 'string') col = rgb(col); if (typeof roof === 'string') roof = rgb(roof); const c = Math.cos(yaw), s = Math.sin(yaw), p = (a, b, y) => { const [X, Z] = at(a, b); return [X, y, Z]; }, uv = L => { const n = Math.max(1, Math.round(L / 2.6)) * 2.6; return [[0, y0 - v], [n, y0 - v], [n, y1 - v], [0, y1 - v]]; }, W = uv(x1 - x0), D = uv(z1 - z0);
    for (const f of faces) f === 'f' ? K.quad(p(x0, z1, y0), p(x1, z1, y0), p(x1, z1, y1), p(x0, z1, y1), [s, 0, c], col, k, W) : f === 'b' ? K.quad(p(x1, z0, y0), p(x0, z0, y0), p(x0, z0, y1), p(x1, z0, y1), [-s, 0, -c], col, k, W) : f === 'r' ? K.quad(p(x1, z1, y0), p(x1, z0, y0), p(x1, z0, y1), p(x1, z1, y1), [c, 0, -s], col, k, D) : f === 'l' ? K.quad(p(x0, z0, y0), p(x0, z1, y0), p(x0, z1, y1), p(x0, z0, y1), [-c, 0, s], col, k, D) : f === 't' ? K.quad(p(x0, z1, y1), p(x1, z1, y1), p(x1, z0, y1), p(x0, z0, y1), [0, 1, 0], roof, rk) : K.quad(p(x0, z0, y0), p(x1, z0, y0), p(x1, z1, y0), p(x0, z1, y0), [0, -1, 0], roof, rk);
  };
  /* ดาดฟ้า: ขอบกันตก และของที่คนกรุงเทพฯ เอาขึ้นไปไว้ */
  const roof = (K, N, at, yaw, x, z, w, d, H, col, zone, front, low) => {
    const p = .7, t = .22, X = w / 2, Z = d / 2, rim = shade(CREAM, .93), deck = pick(['#b9b2a6', '#a8a49c', '#c4b49c', '#9fa9a4', '#b58a72']); wall(K, at, yaw, -X, X, H, H + p, -Z, Z, col, 'flrb'); wall(K, at, yaw, -X, X, H, H, -Z, Z, deck, 't');
    for (const [a0, a1, b0, b1, f] of [[-X, X, Z - t, Z, 'b'], [-X, X, -Z, t - Z, 'f'], [-X, t - X, t - Z, Z - t, 'r'], [X - t, X, t - Z, Z - t, 'l']]) wall(K, at, yaw, a0, a1, H, H + p, b0, b1, rim, f + 't');
    const put = (part, a, b, o = {}) => { const [px, pz] = at(a, b); N.add(part, px, H, pz, { ...o, yaw: yaw + (o.yaw || 0) }); }, q = r(), side = r() < .5 ? -1 : 1, big = w > 8 && d > 7; if (low) { if (q < .5) put('roof_ac', side * .6, 0); return; }
    if (big && r() < .6) put('stair', side * (X - 2), -Z + 2, { tint: col }); if (r() < .55) put(r() < .6 ? 'tank' : 'tank2', -side * (X - 1.3), -Z + 1.3, { tint: pick(['#4f86c8', '#e0a83c', '#8fa3b8']) });
    if (q < .2) put('roof_wash', 0, .6, { yaw: r() < .5 ? 0 : 1.57 }); else if (q < .38) { put('roof_green', 0, Z - 1.1); if (big) put('roof_green', 0, Z - 2.9, { tint: '#ffffff' }); } else if (q < .58) put('roof_ac', side * .6, 0); else if (q < .76 && w > 5.4) put('roof_tin', side * (X - 2.5), .3, { tint: pick(['#7f9fae', '#5f9a86', '#c0694c', '#a8b4bc']), sx: .95 }); if (r() < .4) put('antenna', side * (X - .8), Z - 1);
    /* ป้ายบนดาดฟ้า */
    if (front && w > 7.6 && zone !== 'yaowarat' && r() < .2) { const [px, pz] = at(0, Z - 1.1), [sx, sz] = at(0, Z - 1.02); into(K, 'billboard', px, H, pz, { yaw }); signs.push([[sx, H + 1.5, sz], yaw, 7, 1.86, Math.floor(r() * 16)]); }
  };
  const house = (x, z, w, d, h0, yaw, zone, front, soi, low = false) => {
    r = seeded(Math.floor(Math.abs(x * 131.7 + z * 717.3) * 10) % 2147480000 + 11); for (let i = 0; i < 4; i++) r(); const pal = PAL[zone], S = STYLE[zone], K = P(x, z), at = local(x, z, yaw), X = w / 2, Z = d / 2, col = shade(pick(pal.wall), .95 + r() * .1), [fx, fz] = at(0, Z), N = near(fx, fz);
    if (!front) {   /* ตึกด้านในบล็อก: ผนังเต็ม ตึกสูงมีพื้นระเบียงคาดทุกชั้น */
      const n = low ? 1 + (r() < .4) : Math.max(1, Math.round(h0 / FL)), H = n * FL; wall(K, at, yaw, -X, X, 0, H, -Z, Z, col, 'flrb', { k: 1 }); if (n > 4) { const all = r() < .5, trim = shade(zone === 'siam' ? '#f1f3f8' : CREAM, .97); for (let i = 1; i <= n; i += all ? 1 : 2) wall(K, at, yaw, -X - .45, X + .45, i * FL - .1, i * FL + (all ? .12 : .3), -Z - .45, Z + .45, trim, 'flrbtu'); if (!all) for (const [a, b] of [[-X, Z], [X, Z], [-X, -Z], [X, -Z]]) wall(K, at, yaw, a - .3, a + .3, 0, H, b - .3, b + .3, trim, 'flrb'); }
      if (zone === 'siam' && H > 14 && r() < .6) { const [a, b] = at(0, Z), c = pick(['#f25c7a', '#48b8e8', '#ffc94a', '#8a6cf0']); into(K, 'screen', a, H * .45, b, { yaw, sx: w * .1, sy: H * .1, sz: 1.6, tint: c }); const [sx, sz] = at(0, Z + .46); signs.push([[sx, H * .45 + H * .015, sz], yaw, w * .57, H * .1 * 1.2, Math.floor(r() * 16)]); }
      roof(K, N, at, yaw, x, z, w, d, H, col, zone, false, low); return;
    }
    const n = low ? 0 : soi ? 1 + (r() < .4) : zone === 'yaowarat' ? 1 + (r() < .75) + (r() < .25) : zone === 'siam' ? 1 + (r() < .8) + (r() < .3) : 1 + (r() < .65) + (r() < .35), H = F0 + n * FL, mall = !low && !soi && zone === 'siam' && r() < .5, condo = !low && !soi && zone === 'sukhumvit' && r() < .4, old = zone === 'yaowarat', bays = Math.max(1, Math.round((w - .3) / 3.05)), bw = w / bays;
    /* ตัวตึก */
    wall(K, at, yaw, -X, X, 0, F0, -Z, Z, col, 'lrb'); wall(K, at, yaw, -X, X, G, F0, -Z, Z, old ? shade(CREAM, .96) : col, 'f'); wall(K, at, yaw, -X, X, F0, H, -Z, Z, col, 'flrb', { k: 1, v: F0 }); roof(K, N, at, yaw, x, z, w, d, H, col, zone, !soi, low);
    /* ห้องแถวชั้นล่าง: ลึกเข้าไปจริง แต่ละช่องเป็นคนละร้าน */
    const pill = shade(old ? CREAM : zone === 'siam' ? '#e8ebf2' : '#e6e2d6', .94), uni = mall ? 'mall' : condo && r() < .5 ? 'lobby' : null, awn = mall ? 'aw_glass' : condo ? 'aw_slab' : null, tone = pick(S.tint), inner = shade(mall ? '#e4e4e8' : '#dcc7a0', .86); let prev = '', sold = false;
    wall(K, at, yaw, -X, X, G, G, Z - IN, Z, '#d8d0c0', 'u', { roof: '#d2c4a8', rk: 4 }); wall(K, at, yaw, -X, X, .1, .1, Z - IN, Z + .25, '#cfc6b6', 't', { roof: zone === 'yaowarat' ? '#c9a58c' : '#c9c8c4' }); wall(K, at, yaw, -X, X, 0, .1, Z, Z + .25, '#b0a898', 'f');
    for (let i = 0; i <= bays; i++) { const a = Math.max(-X + .11, Math.min(X - .11, -X + i * bw)); wall(K, at, yaw, a - .11, a + .11, 0, G, Z - .1, Z + .06, pill, 'flr'); wall(K, at, yaw, a - .11, a + .11, 0, G, Z - IN, Z - .1, inner, i === 0 ? 'r' : i === bays ? 'l' : 'lr', { k: 4 }); }
    for (let i = 0; i < bays; i++) {
      const a = -X + (i + .5) * bw, sx = (bw - .2) / 3; let b = uni === 'mall' ? 'mall' : uni === 'lobby' && i === bays >> 1 ? 'lobby' : pick(soi ? SOI : S.bays); if (b === prev && !uni) b = pick(soi ? SOI : S.bays); prev = b; const [px, pz] = at(a, Z), t = uni ? tone : pick(b === 'shut' || b === 'half' || b === 'gate' ? SHUT : S.tint);
      if (b === 'shut') wall(K, at, yaw, a - bw / 2 + .1, a + bw / 2 - .1, .1, G, Z - .3, Z - .22, shade(t, .85), 'f'); else { wall(K, at, yaw, a - bw / 2 + .1, a + bw / 2 - .1, .1, G, Z - IN - .1, Z - IN, shade(BACK[b], .9), 'f', { k: 4 }); glow.flat(...((q) => [q[0], .24, q[1]])(at(a, Z + 2)), bw * 1.25, 6, b === 'gold' ? '#ff9a6a' : b === 'glass' || b === 'mall' ? '#e2ecff' : '#ffcf90', { yaw }); }
      N.add('bay_' + b, px, .1, pz, { yaw, sx, sy: .98, sz: 1, tint: t });
      /* กันสาด */
      const part = awn || (b === 'gate' ? r() < .5 && 'aw_tin' : b === 'shut' ? r() < .5 && pick(S.awn) : soi && r() < .4 ? 'aw_tin' : pick(S.awn)), ty = part === 'aw_glass' ? 3.42 : 3.44; if (part) { const c = awn ? tone : part === 'aw_tin' ? pick(['#8fa3ae', '#5f9a86', '#c0694c', '#7f93b8']) : b === 'gold' ? '#d8433c' : t[0] === '#' && !SHUT.includes(t) ? t : pick(S.tint); N.add(part, px, ty, pz, { yaw, sx: bw / 3, sz: soi ? .8 : 1, tint: c }); }
      /* ป้ายร้านเต็มช่อง อยู่บนแถบเหนือกันสาด */
      if (!uni && b !== 'gate' && r() < (old ? .85 : .7)) { sold = true; const sw = bw * .92, sh = Math.min(1.02, sw * .33), [gx, gz] = at(a, Z + .16); wall(K, at, yaw, a - sw / 2 - .07, a + sw / 2 + .07, 3.46, 3.6 + sh, Z, Z + .13, old && b === 'gold' ? '#e0a92e' : '#3a3d4a', 'flrt'); signs.push([[gx, 3.53, gz], yaw, sw, sh, Math.floor(r() * 16)]); }
      /* โต๊ะเก้าอี้ ของวางหน้าร้าน */
      const out = (part, u, v, o = {}) => { const [ox, oz] = at(a + u, Z + v); N.add(part, ox, .1, oz, { ...o, yaw: yaw + (o.yaw || 0) }); }; if (b === 'noodle') { const c = pick(['#d8433c', '#3f7fd6', '#f06a8a', '#2f9a70']); for (const [u, v] of [[.35, -.2], [1.1, -.25], [.75, .3]]) out('stool', u, v, { tint: c }); } else if (b === 'cafe' && r() < .7) out('aboard', -bw * .3, .5, { yaw: .3 }); else if (b === 'gate' && r() < .8) { out('pot', bw * .36, .3); if (r() < .5) out('pot', bw * .22, .25, { s: .75 }); } else if (b === 'general' && r() < .6) out('cooler', -.1, .3, { tint: pick(['#d8433c', '#3f7fd6']) }); else if ((b === 'shut' || b === 'market') && r() < .5) out('crates', b === 'shut' ? -.5 : bw * .33, .4);
    }
    if (uni && !sold) { const sw = Math.min(w * .7, 6.4), sh = Math.min(1.25, sw * .24), [gx, gz] = at(0, Z + .2); wall(K, at, yaw, -sw / 2 - .08, sw / 2 + .08, 3.44, 3.6 + sh, Z, Z + .17, '#3a3d4a', 'flrt'); signs.push([[gx, 3.52, gz], yaw, sw, sh, Math.floor(r() * 16)]); }
    /* ชั้นบน: แต่ละช่องหน้าต่างมีของของตัวเอง ตึกเดียวกันใช้แบบหลักแบบเดียว */
    const nc = Math.max(1, Math.round(w / 2.6)), cw = w / nc, trim = pick(old ? ['#4f8f7a', '#8a5a3c', '#3f7f9a', '#a8503c'] : zone === 'siam' ? ['#f4f6fb', '#c4d2e8', '#e4e8f2'] : ['#e8eaf0', '#8fa3b8', '#d8b878']), main = mall ? 'win_curtain' : condo ? 'balc_glass' : old ? pick(['win_shut', 'win_arch', 'win_shut', 'balc']) : zone === 'siam' ? pick(['win_hood', 'win_fin', 'balc', 'win_hood']) : pick(['balc', 'win_hood', 'balc_glass', 'win_grille']);
    for (let f = 0; f < n; f++) for (let i = 0; i < nc; i++) { const a = -X + (i + .5) * cw, y = F0 + f * FL, [px, pz] = at(a, Z), o = { yaw, sx: cw / 2.6, tint: trim }, q = r(), m = !mall && !condo && q < .16 ? 'win_grille' : (main === 'balc' || main === 'balc_glass') && !condo && (i + f) % 2 ? 'win_hood' : main; if (f === 0 && m.startsWith('balc') && sold) { N.add('win_hood', px, y, pz, o); continue; } N.add(m, px, y, pz, o); if (m === 'balc' && r() < .55) N.add('laundry', px, y, pz, o); if (!mall && m !== 'win_grille' && r() < (condo ? .25 : .34)) { const bal = m.startsWith('balc'), [ax, az] = at(a + (r() < .5 ? -.6 : .55), Z + (bal ? .1 : 0)); N.add('ac', ax, y + (bal ? .1 : f ? -.12 : .1), az, { yaw }); } }
    if (old) { for (let f = 0; f < n; f++) for (const a of [-X + .18, X - .18]) { const [px, pz] = at(a, Z); N.add('pilaster', px, F0 + f * FL, pz, { yaw, tint: col }); } }
    if (old || !mall && r() < .4) for (let i = 0; i < nc; i++) { const [px, pz] = at(-X + (i + .5) * cw, Z); N.add('cornice', px, H + .1, pz, { yaw, sx: cw / 2.6 }); }
    if (old && !low && r() < .5) { const [px, pz] = at(0, Z - .16); into(K, 'gable_cn', px, H + .68, pz, { yaw, sx: Math.min(1.5, w / 5), sy: 1.1, tint: col }); }
    /* ป้ายไฟแนวตั้งยื่นเหนือทางเท้า */
    if (!low && (!soi && r() < (old ? .72 : zone === 'siam' ? .3 : .22) || soi && old && r() < .3)) { const s = r() < .5 ? -1 : 1, a = s * (X - .5), vh = Math.min(H - 4.6, 3.6 + r() * 1.4), vw = Math.max(.72, vh * .19), b = Z + .35 + vw / 2, y = 4.75, c = pick(['#ff5a48', '#ffb52e', '#ff6f9c', '#4fd0b0']), id = 17 + Math.floor(r() * 8); wall(K, at, yaw, a - .11, a + .11, y - .08, y + vh + .08, b - vw / 2 - .07, b + vw / 2 + .07, c, 'flrbtu', { k: 2 }); for (const e of [.25, vh - .25]) wall(K, at, yaw, a - .03, a + .03, y + e, y + e + .07, Z, b - vw / 2, '#4a4e5c', 'lrtu'); for (const e of [-1, 1]) { const [sx, sz] = at(a + e * .125, b); signs.push([[sx, y, sz], yaw + e * Math.PI / 2, vw, vh, id]); } const [lx, lz] = at(a, Z + 2); glow.flat(lx, .26, lz, 8, 8, c); }
    if (mall && H > 9 && w > 9 && r() < .6) { const [a, b] = at(0, Z + .3); into(K, 'screen', a, F0 + .5, b, { yaw, sx: Math.min(1.25, w * .1), sy: (H - F0 - .8) / 3.6 * .95, tint: pick(['#48b8e8', '#f25c7a', '#8a6cf0', '#3fc09a']) }); const [u, v] = at(0, Z + .6), ks = Math.min(1.25, w * .1), ky = (H - F0 - .8) / 3.6 * .95; signs.push([[u, F0 + .5 + ky * .15, v], yaw, 5.9 * ks, 1.25 * ky, Math.floor(r() * 16)]); }
    return { x, z, w, d, yaw, H, n, col, zone, soi, trim, no: Math.floor(Math.abs(x * 57.3 + z * 211.9) * 10) };
  };
  /* ผนังข้างที่เปิดโล่ง (หัวมุม ข้างลาน ข้างสวน) s = 1 ขวา -1 ซ้าย: ทาสีสองชั้น คาดคานชั้นสอง แล้วเลือกป้ายใหญ่ หน้าต่าง หรือใบปิด */
  const side = ({ x, z, w, d, yaw, n, col, zone, soi, trim, no }, s, thin) => {
    r = seeded(no + (s > 0 ? 71 : 29)); for (let i = 0; i < 3; i++) r(); const K = P(x, z), at = local(x, z, yaw), X = w / 2, Z = d / 2, [mx, mz] = at(s * X, 0), N = near(mx, mz), turn = yaw + s * Math.PI / 2, f = s > 0 ? 'r' : 'l', nc = Math.max(1, Math.round(d / 2.6)), cw = d / nc;
    const skin = (b0, b1, y0, y1, out, c, faces = f) => wall(K, at, yaw, s > 0 ? X : -X - out, s > 0 ? X + out : -X, y0, y1, b0, b1, c, faces), spot = (b, out = 0) => at(s * (X + out), b), win = (part, b, y, k = 1) => { const [a, c] = spot(b); N.add(part, a, y, c, { yaw: turn, sx: cw / 2.6 * k, tint: trim }); }, ac = (b, y) => { const [a, c] = spot(b); N.add('ac', a, y, c, { yaw: turn }); };
    skin(-Z, Z, 0, 1.15, .02, col.map(v => v * .72)); skin(-Z, Z, F0 - .2, F0 + .04, .09, shade(CREAM, .95), f + 'tuf'); const q = r(), wide = Math.min(d * .74, 6.2), top = F0 + n * FL;
    const bills = (b, m) => { const c = ['#f0b43c', '#d8545c', '#3f8fc8', '#f4f1e6', '#3aa58f', '#ef7a9a'], k = Math.floor(r() * 6); for (let i = 0; i < m && b < Z - .8; i++, b += .86) { const y = 1.35 + r() * .16; skin(b, b + .74, y, y + 1.04, .035, c[(k + i) % 6]); skin(b + .1, b + .64, y + .16, y + .44, .05, i % 2 ? '#3a3d4a' : '#f4f1e6'); } }, pipe = b => { const [a, c] = spot(b, .1); N.do(k => { k.box(a, .1, c, .13, top, .13, '#8f959c', { yaw }); }); };
    if (thin) { const b = Z - 1.55; if (q < .6) bills(b - .5, 2); else win('win_grille', b, .75, .8); for (let k = 0; k < n; k++) { const u = r(); if (u < .5) win('win_hood', b, F0 + k * FL, .9); else if (u < .8) ac(b, F0 + k * FL + .9); } pipe(Z - .3); return; }
    if (wide > 4 && q < (soi ? .3 : .55)) { const h = wide * .27, y = 1.62, b = (r() - .5) * (d - wide) * .5, [a, c] = spot(b, .1); skin(b - wide / 2 - .09, b + wide / 2 + .09, y - .09, y + h + .09, .07, '#3a3d4a', f + 'tufb'); signs.push([[a, y, c], turn, wide, h, Math.floor(r() * 16)]); }
    else if (q < .82) { for (let i = 0; i < nc; i++) if (r() < .72) win('win_grille', -Z + (i + .5) * cw, .75, .92); if (r() < .6) ac(-Z + cw * (.9 + Math.floor(r() * nc) * .5), 2.5); }
    else { bills(-Z * .55 + r(), 5); win('win_grille', Z - cw * .5, .75, .9); }
    for (let k = 0; k < n; k++) for (let i = 0; i < nc; i++) { const b = -Z + (i + .5) * cw, y = F0 + k * FL, u = r(); if (u < .62) win(u < .2 ? 'win_grille' : 'win_hood', b, y); else if (u < .8) ac(b + .3, y + .9); }
    pipe((r() < .5 ? -1 : 1) * (Z - .35));
  };
  /* ต้นไม้: พุ่มง่ายเห็นได้ไกล ทับด้วยต้นละเอียดเมื่ออยู่ใกล้ */
  const tree = (x, z, s) => { r = seeded(Math.floor(Math.abs(x * 97.3 + z * 331.9) * 10) + 7); r(); r(); const leaf = pick(LEAVES), yaw = r() * 6.28, wide = r() < .4; into(P(x, z), 'tree_far', x, 0, z, { s: s * .98, sy: s * (wide ? .84 : 1), leaf }); near(x, z).add(wide ? 'tree2' : 'tree1', x, 0, z, { s: s * 1.02, yaw, leaf }); if (r() < .3) near(x, z).add('bush', x + 1.1, 0, z + .6, { s: .7, yaw, leaf: pick(LEAVES) }); };
  const palm = (x, z) => { r = seeded(Math.floor(Math.abs(x * 97.3 + z * 331.9) * 10) + 7); r(); const s = .92 + r() * .25, yaw = r() * 6.28; into(P(x, z), 'palm_far', x, 0, z, { s: s * .97, yaw, leaf: '#5fa048' }); near(x, z).add('palm', x, 0, z, { s, yaw, leaf: '#66a84a' }); };
  /* สายไฟตกท้องช้างระหว่างเสา [ระยะข้าง, สูง, หย่อน, หนา] */
  const cables = (K, a, b, L, ox, oz) => { const c = [.11, .115, .15], n = [0, 1, 0], N = 5; for (const [o, y, sag, w] of L) { const p = i => { const u = i / N; return [a.x + (b.x - a.x) * u + ox * o, y - sag * 4 * u * (1 - u), a.z + (b.z - a.z) * u + oz * o]; }; for (let i = 0; i < N; i++) { const s = p(i), t = p(i + 1), S = [s[0], s[1] + w, s[2]], T = [t[0], t[1] + w, t[2]]; K.quad(s, t, T, S, n, c); K.quad(t, s, S, T, n, c); } } };
  /* ของบนทางเท้า: ริมถนนเตี้ยๆ ชิดตึกมีโต๊ะกับกระถาง list = เส้นถนนใหญ่ ok(x, z) = วางได้ who = ตารางของที่วางไปแล้ว {has, add} */
  const street = (list, roads, who, ok) => {
    r = seeded(90210); const free = (x, z) => !who.has(x, z) && ok(x, z);
    for (const c of list) for (const side of [-1, 1]) for (let s = 9 + r() * 5, L = c.line; s < L.len - 9; s += 5.5 + r() * 6) {
      const m = L.at(s), zone = roads.zone(m.x), q = r(), yaw = Math.atan2(side * m.dz, -side * m.dx), curb = q < .55, o = side * (c.w + (curb ? .95 : 2.7)), a = L.at(s, o); if (!free(a.x, a.z)) continue; const N = near(a.x, a.z), put = (part, ds, off, op) => { const p = L.at(s + ds, o + side * off); if (free(p.x, p.z)) { N.add(part, p.x, .1, p.z, { yaw, ...op }); who.add(p.x, p.z); block(p.x, p.z, .36); } };
      if (q < .2) for (const i of [-1.3, 0, 1.3]) put('bollard', i, 0); else if (q < .34) put('bin', 0, 0, { tint: pick(['#3f8f6a', '#e0a83c', '#3f7fd6']) }); else if (q < .55) { put('planter', 0, .1); if (zone === 'sukhumvit') put('planter', 1.5, .1); }
      else if (zone === 'siam' ? q < .62 : q < .82) { const col = pick(['#d8433c', '#3f7fd6', '#f06a8a']); put('table', 0, 0, { s: 1.1, yaw: yaw + r() }); const sit = []; for (const [u, v] of [[.85, .1], [-.85, -.1]]) { const t = L.at(s + u, o + side * v); if (!ok(t.x, t.z)) continue; N.add('stool', t.x, .1, t.z, { tint: col, s: 1.1 }); sit.push(['diner', -side * v, u, u > 0 ? Math.PI : 0, { seat: .617 }]); } scene({ x: a.x, y: 0, z: a.z, yaw: Math.atan2(m.dx, m.dz) }, sit, { zone }); for (const i of [-.85, 0, .85]) { const t = L.at(s + i, o); block(t.x, t.z, .4); } who.add(a.x, a.z); } else put(pick(['pot', 'aboard', 'cooler', 'pot', 'crates']), 0, .1, { tint: pick(['#d8433c', '#3f7fd6']) });
    }
  };
  /* เสาไฟถนน: q = โคนเสา m = จุดบนถนนที่แขนชี้ไป */
  const lamp = (q, m, soi) => { block(q.x, q.z, .2); const l = Math.hypot(m.x - q.x, m.z - q.z), k = soi ? 1 : 2.8, a = soi ? 13 : 22; into(P(q.x, q.z), soi ? 'lamp_soi' : 'lamp', q.x, 0, q.z, { yaw: Math.atan2(m.x - q.x, m.z - q.z) }); glow.flat(q.x + (m.x - q.x) / l * k, .25, q.z + (m.z - q.z) / l * k, a, a, soi ? '#ffd9a0' : '#ffc98a'); };
  /* เสาไฟฟ้า ขดสาย หม้อแปลง และสายระหว่างเสา */
  const pole = (q, yaw, box) => { block(q.x, q.z, .24); into(P(q.x, q.z), 'pole', q.x, 0, q.z, { yaw }); const N = near(q.x, q.z); N.add('tangle', q.x, 0, q.z, { yaw: yaw + Math.PI }); if (box) N.add('trafo', q.x, 0, q.z, { yaw }); };
  const wires = (a, b, soi) => cables(P(b.x, b.z), a, b, soi ? [[0, 5.9, .3, .05], [.22, 5.6, .5, .08], [-.2, 5.5, .75, .06]] : [[-.9, 8.2, .35, .04], [-.3, 8.2, .3, .04], [.3, 8.2, .4, .04], [.9, 7.2, .4, .04], [-.1, 5.6, .65, .13], [.14, 5.35, .95, .1], [.05, 5.2, 1.2, .07]], -b.dz, b.dx);
  /* รถเข็น: big = จุดรับส่งของกิน */
  const cart = (x, z, yaw, c, grill, big = false, id = null, zone = 'siam') => { stall(x, z, yaw, { grill, big, id, zone }); const N = near(x, z), s = big ? 1.18 : 1, w = (a, b) => [x + a * Math.cos(yaw) + b * Math.sin(yaw), z - a * Math.sin(yaw) + b * Math.cos(yaw)]; N.add(grill ? 'cart_grill' : 'cart_glass', x, .1, z, { yaw, s, tint: c }); N.add('umbrella', x, .1, z - (big ? .01 : 0), { yaw, s: big ? 1.2 : 1, tint: c }); for (const [a, b] of big ? [[-1.9, .3], [-2.4, -.3]] : [[1.6, 0]]) { const [u, v] = w(a, b); N.add('stool', u, .1, v, { tint: big || !grill ? '#d8433c' : '#3f7fd6', s: 1.12 }); } };
  const rest = (x, z, yaw) => into(P(x, z), 'rest', x, .02, z, { yaw, tint: '#2f9a80' });
  return { house, side, street, tree, palm, lamp, pole, wires, cart, rest };
}

/* คนในเมือง: ประกอบเสื้อผ้าหน้าผมจาก folk.glb (art/build_folk.py) ขยับด้วยโครงกระดูกและท่าจาก Blender วาดทุกคนในคำสั่งเดียว
   makeFolk() คืนเวทีหนึ่งเวที  stage.add({ who, ... }) คืนนักแสดงหนึ่งคน ตั้ง x y z yaw on look held over ได้ทุกเฟรม และ play(ท่า) เปลี่ยนท่า
   dressed(who, seed) สุ่มชุดกับสีผิวให้คนหนึ่ง (seed เดิม = คนเดิม) แล้วเรียก stage.cast(นักแสดง, ชุด)
   ใครไปยืนที่ไหนทำอะไร อยู่ใน routine.js */
import { THREE, GL, U, cam, mat, rgb, sight, near, some, seeded, clamp } from './core.js';
import { has, raw, named } from './kit3d.js';
const MOVE = 19, BONES = 24, WIDE = BONES * 3 + 6, SLOTS = 4, HS = 1.36, SLOT = { skin: 1, hair: 2, top: 3, low: 4, acc: 5, shoe: 6 };
/* ---- อ่านไฟล์ (คู่กับ art/pack_folk.py) ---- */
let PIECE = null;
function surfaces({ step, mats, parts, at }, bin) {
  const [idx, , lo, hi, nor, ton, jnt, wgt] = at.map(([o, n]) => new Uint8Array(bin, o, n)), wide = new Uint16Array(bin, at[1][0], at[1][1] / 2), V = lo.length / 3; let ii = 0, wi = 0, v0 = 0; PIECE = {};
  for (const name in parts) PIECE[name] = parts[name].map(([m, nv, nt]) => {
    const G = new Int32Array(nv * 3), I = new Uint16Array(nt * 3), N = new Float32Array(nv * 3), C = new Uint8Array(nv * 3), J = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4); let top = 0;
    for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { let c = idx[ii++]; if (c === 255) c = wide[wi++]; const i = I[t * 3 + k] = top - c; if (c) continue; const a = I[t * 3], b = I[t * 3 + 1]; let o = -1; if (k === 2 && t) { const [x, y, z] = [I[t * 3 - 3], I[t * 3 - 2], I[t * 3 - 1]], has = q => q === x || q === y || q === z; if (has(a) && has(b)) o = x !== a && x !== b ? x : y !== a && y !== b ? y : z; }
      for (let d = 0; d < 3; d++) { const u = lo[v0 + top + d * V] | hi[v0 + top + d * V] << 8, e = u & 1 ? -(u + 1) / 2 : u / 2; G[i * 3 + d] = e + (k === 2 ? o < 0 ? Math.floor((G[a * 3 + d] + G[b * 3 + d]) / 2) : G[a * 3 + d] + G[b * 3 + d] - G[o * 3 + d] : k === 1 ? G[a * 3 + d] : top ? G[(top - 1) * 3 + d] : 0); } top++; }
    let nx = 0, ny = 0; const c = [0, 0, 0]; for (let i = 0; i < nv; i++) { const v = v0 + i; nx = nx + nor[v] & 127; ny = ny + nor[v + V] & 127; let x = nx / 63 - 1, y = ny / 63 - 1, z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const e = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = e; } const l = 1 / Math.hypot(x, y, z); N[i * 3] = x * l; N[i * 3 + 1] = y * l; N[i * 3 + 2] = z * l; for (let d = 0; d < 3; d++) { c[d] = c[d] + ton[v + d * V] & 31; C[i * 3 + d] = c[d] * 8; } for (let d = 0; d < 4; d++) { J[i * 4 + d] = jnt[v + d * V]; W[i * 4 + d] = wgt[v + d * V] * 17; } }
    v0 += nv; return { m: mats[m], P: Float32Array.from(G, x => x / step), N, C, J, W, I };
  });
}
/* ---- ท่า ---- */
let CLIP = null, BONE = null; const IX = {};
function motions({ bones, clips, at }, bin) {
  const lo = new Uint8Array(bin, ...at[8]), hi = new Uint8Array(bin, ...at[9]), anim = Int16Array.from(lo, (v, i) => { v |= hi[i] << 8; return v & 1 ? -(v + 1) / 2 : v / 2; });
  BONE = bones.map(([n, p, x, y, z], i) => { IX[n] = i; return { p, x, y, z, dx: p < 0 ? x : x - bones[p][2], dy: p < 0 ? y : y - bones[p][3], dz: p < 0 ? z : z - bones[p][4] }; }); CLIP = {};
  for (const c of clips) { const n = c.n, Q = new Float32Array(n * MOVE * 4), H = new Float32Array(n * 3), k = 1 / 2047; let p = c.at; const w = (i, x, y, z) => { Q[i] = x; Q[i + 1] = y; Q[i + 2] = z; Q[i + 3] = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)); };
    for (let b = 0; b < MOVE; b++) if (!c.dyn.includes(b)) { for (let f = 0; f < n; f++) w((f * MOVE + b) * 4, anim[p] * k, anim[p + 1] * k, anim[p + 2] * k); p += 3; }
    const track = () => { const o = new Float32Array(n); let v = 0; for (let f = 0; f < n; f++) o[f] = v += anim[p++]; return o; }; for (const b of c.dyn) { const x = track(), y = track(), z = track(); for (let f = 0; f < n; f++) w((f * MOVE + b) * 4, x[f] * k, y[f] * k, z[f] * k); } for (let a = 0; a < 3; a++) { const x = track(); for (let f = 0; f < n; f++) H[f * 3 + a] = x[f] / 4000; }
    CLIP[c.name] = { ...c, Q, H, on: c.mask && only(c.mask) }; }
}
/* ข้อที่ท่าซ้อนมีผล: R L = แขน D = คอกับหัว C = อก */
const only = m => { const o = new Float32Array(MOVE), A = { R: ['claR', 'armR', 'forR', 'hanR'], L: ['claL', 'armL', 'forL', 'hanL'], D: ['neck', 'head'], C: ['chest'] }; for (const k of m) for (const n of A[k]) o[IX[n]] = 1; return o; };
export const clipOf = n => CLIP?.[n], speedOf = n => CLIP[n].stride / CLIP[n].T * HS;   // ความเร็วเดินของท่าที่ rate 1 (หน่วยเกมต่อวินาที)
/* อ่านท่า ณ เวลา t ลง Q (19 ข้อ x 4) กับ H (สะโพก) k = น้ำหนักที่ผสมทับของเดิม mask = เฉพาะข้อ >= นั้นที่เลือก */
function sample(c, t, Q, H, k, mask) {
  const n = c.n, u = c.loop ? (t / c.T % 1 + 1) % 1 * n : clamp(t / c.T, 0, 1) * (n - 1), f = Math.min(n - 1, Math.floor(u)), g = c.loop ? (f + 1) % n : Math.min(n - 1, f + 1), m = u - f, A = f * MOVE * 4, B = g * MOVE * 4, S = c.Q;
  for (let b = 0; b < MOVE; b++) { const w = mask ? mask[b] * k : k; if (w <= 0) continue; const i = b * 4, a = A + i, e = B + i; let s = S[a] * S[e] + S[a + 1] * S[e + 1] + S[a + 2] * S[e + 2] + S[a + 3] * S[e + 3] < 0 ? -m : m, x = S[a] * (1 - m) + S[e] * s, y = S[a + 1] * (1 - m) + S[e + 1] * s, z = S[a + 2] * (1 - m) + S[e + 2] * s, q = S[a + 3] * (1 - m) + S[e + 3] * s;
    if (w < 1) { s = Q[i] * x + Q[i + 1] * y + Q[i + 2] * z + Q[i + 3] * q < 0 ? -w : w; const v = 1 - w; x = Q[i] * v + x * s; y = Q[i + 1] * v + y * s; z = Q[i + 2] * v + z * s; q = Q[i + 3] * v + q * s; }
    s = 1 / Math.sqrt(x * x + y * y + z * z + q * q); Q[i] = x * s; Q[i + 1] = y * s; Q[i + 2] = z * s; Q[i + 3] = q * s; }
  if (!mask) for (let a = 0; a < 3; a++) { const v = c.H[f * 3 + a] * (1 - m) + c.H[g * 3 + a] * m; H[a] += (v - H[a]) * k; }
}
/* หมุนข้อ b ใน Q ไปหามุม (หัน, ก้ม) ตามน้ำหนัก k */
function aim(Q, b, yaw, pitch, k) { const a = Math.cos(yaw / 2), c = Math.sin(yaw / 2), d = Math.cos(pitch / 2), e = Math.sin(pitch / 2), X = a * e, Y = c * d, Z = -c * e, W = a * d, i = b * 4, s = Q[i] * X + Q[i + 1] * Y + Q[i + 2] * Z + Q[i + 3] * W < 0 ? -k : k; let x = Q[i] * (1 - k) + X * s, y = Q[i + 1] * (1 - k) + Y * s, z = Q[i + 2] * (1 - k) + Z * s, w = Q[i + 3] * (1 - k) + W * s; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); Q[i] = x * l; Q[i + 1] = y * l; Q[i + 2] = z * l; Q[i + 3] = w * l; }
/* ---- ประกอบร่าง ---- */
const LV = ['', '_1', '_2'];
function build(parts, lv) {
  const L = PIECE, P = [], N = [], C = [], K = [], T = [], J = [], W = [], I = []; let o = 0;
  for (const e of parts) { const [p, own = {}] = Array.isArray(e) ? e : [e]; for (const { m, P: a, N: n, C: c, J: j, W: w, I: q } of L[p + LV[lv]] || []) {
    const [base, dim = 1] = m.split('*'), slot = SLOT[base], [col, kk] = slot ? [own[base] || '#ffffff', base === 'skin' ? 12 : base === 'hair' ? 13 : 0] : named(m), t = slot && !own[base] ? slot : 0, [r, g, b] = rgb(col).map(v => Math.min(1, v * +dim));
    /* ใส่หมวกกันน็อก: ผมที่อยู่เหนือขอบหมวกหุบเข้าไปข้างใน */
    const tuck = base === 'hair' && !p.endsWith('tail') && parts.includes('p_helmet'); for (let i = 0; i < a.length; i += 3) { const z = a[i + 2] + .01, k = tuck ? 1 - .12 * clamp((a[i + 1] - 1.553 + .5 * clamp(-z, 0, .13)) / .03, 0, 1) : 1; P.push(a[i] * k, a[i + 1], z * k - .01); } for (const v of n) N.push(Math.round(v * 32767)); for (let i = 0; i < c.length; i += 3) C.push(Math.min(255, c[i] * r), Math.min(255, c[i + 1] * g), Math.min(255, c[i + 2] * b)); for (let i = 0; i < a.length / 3; i++) { K.push(kk); T.push(t); } for (const v of j) J.push(v); for (const v of w) W.push(v); for (const v of q) I.push(o + v); o += a.length / 3;
  } }
  const g = new THREE.BufferGeometry(), set = (k, A, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(A, s, norm)); set('position', new Float32Array(P), 3); set('normal', new Int16Array(N), 3, true); set('aC', new Uint8Array(C), 3, true); set('aK', new Uint8Array(K), 1); set('aT', new Uint8Array(T), 1); set('aJ', new Uint8Array(J), 4); set('aW', new Uint8Array(W), 4, true); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); return g;
}
/* ---- ตัวละคร: ชิ้นส่วน + ชุดสีที่สุ่มได้ (set = เสื้อกับกระโปรงสีเดียวกัน) ---- */
const P = (parts, tint) => ({ parts: parts.split(' '), tint }), WHITE = '#e3e6ee', DARK = '#1d1c22';
export const CAST = {
  office_f: P('head_f hair_long top_office low_pencil shoe_flat x_lanyard', { top: ['#f4f5f8', '#f3d3da', '#cfe0f2', '#f1e6cf'], low: ['#3a3f55', '#4a3d4c', '#2f4a52'], acc: ['#3f7fd6', '#e8455c'], shoe: ['#2b2126', '#b98a6a'] }),
  office_f2: P('head_f2 hair_pony hair_tail top_blouse low_slacks shoe_flat x_sling', { top: ['#f7c9d4', '#bfe0d4', '#f4dca4', '#d8cdf0'], low: ['#2f3142', '#5a4a42', '#3d4a5c'], acc: ['#b9804a', '#7a4a30', '#c8433c'], shoe: ['#c98a6a', '#2b2126'] }),
  student: P('head_f hair_bob top_blouse low_pleat shoe_flat x_pack', { top: ['#f3f5fa'], low: ['#23263a'], acc: ['#f07a9a', '#7fb0e8', '#f0c23c', '#8fc98a'], shoe: [DARK] }),
  dress: P('head_f2 hair_bob top_dress low_aline shoe_flat x_sling', { set: ['#f0a53c', '#e8705c', '#5a9fd0', '#c884c0', '#4fa88a'], acc: ['#7a4a30', '#f1ead8'], shoe: ['#e8e2d6', '#7a4a30'] }),
  casual_f: P('head_f hair_pony hair_tail top_stripe low_jeans shoe_sneaker', { top: ['#f3efe6', '#f0b84a', '#9fd0e8', '#f0a0a8'], low: ['#5f86b8', '#39466a', '#c9b48c'], acc: ['#e8455c', '#3f7fd6', '#3aa58f'], shoe: [WHITE, '#e8b0b8'] }),
  masked: P('head_f2 hair_long top_hoodie low_jeans shoe_sneaker face_mask', { top: ['#a9b7e8', '#c8c4cc', '#f0b8a0', '#86b89a'], low: ['#2f3448', '#5f7796'], acc: ['#5a5e6c'], shoe: [WHITE] }),
  office_m: P('head_m2 hair_short top_shirt low_slacks shoe_leather face_glasses x_lanyard', { top: ['#a8c8ee', '#f1f3f8', '#d8c8e8', '#c8e0c8'], low: ['#2b2f42', '#4a4640', '#5a5f6e'], acc: ['#e8455c', '#3f7fd6', '#2f8f7a'], shoe: ['#3a2620', DARK] }),
  student_m: P('head_m hair_fringe top_shirt low_slacks shoe_sneaker x_pack', { top: ['#f3f5fa'], low: ['#23263a'], acc: ['#2f8f7a', '#c8433c', '#3f5fa8', '#3a3d4a'], shoe: ['#2a2b33'] }),
  teen: P('head_m hair_fringe top_hoodie low_jeans shoe_sneaker face_phones', { top: ['#f0c23c', '#e8623c', '#5a7ae0', '#4fa87a', '#4a4e60'], low: ['#3a4258', '#5f7796', '#2a2b33'], acc: ['#e8455c', '#e9ebf0', '#2a2b33'], shoe: ['#e8455c', WHITE, '#3f7fd6'] }),
  casual_m: P('head_m hair_short top_tee low_jeans shoe_sneaker', { top: ['#3aa58f', '#e2dccd', '#c8554a', '#4a6fb0', '#e0a83c'], low: ['#4a5f86', '#3a3f4a', '#a08c6a'], shoe: [WHITE, '#4a3a30'] }),
  sport: P('head_m2 hair_crop top_stripe low_track shoe_sneaker', { top: ['#e8455c', '#3f6fd6', '#3aa58f'], low: ['#23263a'], acc: ['#f3f5fa', '#ffd23f'], shoe: ['#3f7fd6', '#f07a3c'] }),
  capman: P('head_m hair_under hat_cap top_tee low_shorts shoe_sneaker x_sling', { top: ['#6a7de0', '#e0703c', '#4f9a78', '#d8d0c0'], low: ['#b8a07a', '#5f6a58', '#3a4258'], acc: ['#e0762c', '#3f6fb0', '#c8433c'], shoe: [WHITE, '#3a3d4a'] }),
  uncle: P('head_u hair_old face_stache top_tank low_shorts shoe_sandal x_cloth', { top: ['#f1efe8'], low: ['#4a5a48', '#5a4a6a', '#3f5f86'], acc: ['#c8433c', '#3f6fb0', '#3a8a5a'], shoe: ['#3f6fb0', '#3a8a5a'], hair: ['#8d8a90', '#a9a6ac'] }),
  uncle2: P('head_u hair_crop top_polo low_slacks shoe_sandal', { top: ['#7aa86a', '#c87a4a', '#5a86b8', '#d8c08a'], low: ['#5a4a3e', '#3d4250'], acc: ['#e9efe0'], shoe: ['#5a4030'], hair: ['#5a565c', '#8d8a90'] }),
  auntie: P('head_a hair_perm top_apron low_sarong shoe_sandal', { top: ['#e87a5c', '#f0b84a', '#7ab0d8', '#d87aa8'], low: ['#6a3f8a', '#2f6f6a', '#8a3f3f'], acc: ['#3f9fd8', '#3aa06a', '#e8623c'], shoe: ['#3a8a5a', '#c8433c'], hair: ['#2a2024', '#4a3830'] }),
  auntie2: P('head_a hair_perm top_granny low_baggy shoe_sandal', { top: ['#f4b8c8', '#cfe0a8', '#f0d08a', '#b8c8f0'], low: ['#3f6f8a', '#8a4a6a', '#4a6f4a'], acc: ['#e8455c', '#e0762c', '#3f7fd6'], shoe: ['#c8433c', '#3f6fb0'], hair: ['#4a3830', '#2f2528'] }),
  granny: P('head_g hair_bun top_granny low_sarong shoe_sandal', { top: ['#cfe3d0', '#f0dcc8', '#d8d0ec'], low: ['#7a3f52', '#3f5a7a', '#5a6a3a'], acc: ['#e0a83c', '#c8433c'], shoe: ['#6a4a3a'], hair: ['#d5d3d8', '#bdbac2'] }),
  cook: P('head_m2 hair_crop hat_wrap top_apron low_shorts shoe_sandal', { top: ['#f1f3f8', '#4a4e60'], low: ['#3a3f4a'], acc: ['#c8433c', '#2f5fa8', '#2f7a5a'], shoe: ['#2a2b33'] }),
  farmer: P('head_a hair_bun hat_ngob top_apron low_baggy shoe_sandal', { top: ['#4a6fb0', '#b85a4a', '#5a7a4a'], low: ['#4a4038'], acc: ['#5a9a5a', '#e0a83c'], shoe: ['#3f6fb0'] }),
  tourist_m: P('head_m hair_under hat_bucket face_shades top_tee low_baggy shoe_sandal x_pack', { top: ['#7fd0e8', '#f08a5c', '#f1ede0', '#8fc96a'], low: ['#c8733c', '#5a86b8', '#8a5aa8'], acc: ['#4a6a3a', '#3a4a6a', '#c8433c'], shoe: ['#7a5a3a'], skin: ['#f0c4a4', '#f3cdb0', '#8f5f3f'], hair: ['#b0823c', '#6a4a30', '#2a2024'] }),
  tourist_f: P('head_f2 hair_low hat_bucket top_dress low_aline shoe_sandal x_sling', { set: ['#7ac8b0', '#f0b0a0', '#f0d890', '#a8b8f0'], acc: ['#e8c48a', '#f1ead8'], shoe: ['#a9743c'], skin: ['#f2c8a8', '#f3cfb4', '#9a6844'], hair: ['#c08a48', '#7a4a2c', '#d8b070'] }),
  win: P('head_m2 hair_crop top_vest low_jeans shoe_sneaker', { top: ['#4a5a78', '#4a4e60', '#5a6a4a'], low: ['#3a4258', '#2a2b33'], acc: ['#f07a2c'], shoe: ['#2a2b33'] }),
  officer: P('head_m2 hair_under hat_cap top_vest low_slacks shoe_leather', { top: ['#8a7f5c'], low: ['#4a4636'], acc: ['#cfe83c'], shoe: [DARK] }),
  mech: P('head_m hair_under hat_cap top_polo low_jeans shoe_sneaker', { top: ['#f07a3c'], low: ['#2f3448'], acc: ['#2f3448'], shoe: ['#4a3a30'] }),
  ball: P('p_ball', {})
}; CAST.officer.parts[2] = ['hat_cap', { acc: '#33352a' }];
/* คนที่ขี่หรือซ้อนมอไซค์ได้ มีอีกร่างที่ใส่หมวกกันน็อก (ชื่อลงท้าย +) ผมทรงฟูเปลี่ยนเป็นทรงที่อยู่ใต้หมวกได้ */
const UNDER = { hair_long: 'hair_low', hair_bob: 'hair_low', hair_pony: 'hair_under', hair_perm: 'hair_under', hair_bun: 'hair_under', hair_fringe: 'hair_under', hair_short: 'hair_under', hair_crop: 'hair_under', hair_old: 'hair_under' };
for (const k of Object.keys(CAST)) if (!['officer', 'mech', 'cook', 'farmer', 'ball'].includes(k)) CAST[k + '+'] = { ...CAST[k], parts: [...CAST[k].parts.filter(p => !/^hat_|face_phones/.test(p)).map(p => UNDER[p] || p), 'p_helmet'] };
export const PROP = Object.fromEntries('phone cup bag umbrella broom ladle spat tongs knife bowl chop fan wand camera rag wrench sticks guitar paper mic'.split(' ').map(k => [k, { parts: ['p_' + k] }]));
const TINT = { skin: ['#e8b48c', '#d9a078', '#d9a078', '#c98a60', '#b5764e'], hair: ['#2a2024', '#231d22', '#3a2a24'], top: ['#5aa9e8'], low: ['#39405c'], acc: ['#ffc94a', '#3f7fd6', '#e8455c', '#3aa58f'], shoe: [WHITE] };
const SKIRT = new Set(Object.keys(CAST).filter(k => /low_(pleat|pencil|aline|sarong)/.test(CAST[k].parts.join(' '))));
export function dressed(who, seed, over = {}) {
  const r = seeded(seed * 2 + 977), t = CAST[who].tint, tint = {}; r(); r(); const any = a => a[Math.floor(r() * a.length)]; for (const k in TINT) tint[k] = any(t[k] || TINT[k]); if (t.set) tint.top = tint.low = any(t.set); const old = who.startsWith('granny') || who.startsWith('auntie'), h = (/_f|dress|student$|masked|granny|auntie/.test(who.replace('+', '')) ? .955 : 1.01) + (r() - .5) * .07 - (old ? .02 : 0); return { who, tint: { ...tint, ...over }, h, w: .97 + r() * .08 };
}
/* ---- เวที ---- */
let KIT = null;   // ร่างทั้งหมด สร้างครั้งเดียวใช้ทุกกะ
const kits = () => { if (KIT) return KIT; const F = raw('folk'); motions(F.$, F.bin); surfaces(F.$, F.bin); KIT = { geo: {}, v: 0, i: 0 }; for (const [k, c] of [...Object.entries(CAST), ...Object.entries(PROP)]) KIT.geo[k] = LV.map((_, lv) => { const g = build(c.parts, lv); if (!g.index.count) return null; KIT.v += g.attributes.position.count; KIT.i += g.index.count; return g; }); return KIT; };
class Actor {
  constructor(id, o) { this.id = id; Object.assign(this, { on: true, x: 0, y: 0, z: 0, yaw: 0, h: 1, w: 1, look: null, lw: 0, ly: 0, lp: 0, talk: 0, blink: 1 + id * .37 % 3, clip: 'idle', t: id * 1.7 % 9, rate: 1, was: null, wt: 0, mix: 1, fade: .3, over: null, ot: 0, ow: 0, oto: 0, held: [], turn: 0, tail: 0 }, o); this.tint = this.tint || {}; }
  play(name, { fade = .35, rate = 1, t = null } = {}) { if (this.clip === name) { this.rate = rate; return this; } this.was = this.clip; this.wt = this.t; this.wr = this.rate; this.mix = 0; this.fade = fade; this.clip = name; this.rate = rate; this.t = t ?? (CLIP?.[name]?.loop ? this.id * 1.7 % CLIP[name].T : 0); return this; }
}
export const ready = () => has('folk'); export { HS };
export function makeFolk(max = 64) {
  const G = kits(), data = new Float32Array(WIDE * 4 * max), tex = new THREE.DataTexture(data, WIDE, max, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
  const m = mat(GL.folkV.replace('FOLK_SLOTS', SLOTS).replace('FOLK_TINT', BONES * 3 - 1), GL.cityF, { uBody: { value: tex } }, { defines: { FOLK: 1 } }), mesh = new THREE.BatchedMesh(max * SLOTS, G.v, G.i, m); mesh.frustumCulled = false; mesh.perObjectFrustumCulled = false; mesh.sortObjects = false;
  const ID = {}; for (const [k, L] of Object.entries(G.geo)) { const v = L.map(g => g && mesh.addGeometry(g)); ID[k] = v.map((x, i) => x ?? null); } const any = Object.values(ID)[0][0]; for (let i = 0; i < max * SLOTS; i++) mesh.setVisibleAt(mesh.addInstance(any), false); const shown = new Int32Array(max * SLOTS).fill(-1), show = (i, g) => { if (shown[i] === g) return; if (g < 0) mesh.setVisibleAt(i, false); else { mesh.setGeometryIdAt(i, g); if (shown[i] < 0) mesh.setVisibleAt(i, true); } shown[i] = g; };
  const list = [], group = new THREE.Group(); group.add(mesh); const Q = new Float32Array(MOVE * 4), H = new Float32Array(3), R = new Float32Array(BONES * 9), J = new Float32Array(BONES * 3);
  /* เงานุ่มใต้เท้า เอนไปตามแดด */
  const sg = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), uv = sg.attributes.position, au = new Float32Array(8), ac = new Float32Array(12).fill(.06); for (let i = 0; i < 4; i++) { au[i * 2] = uv.getX(i); au[i * 2 + 1] = uv.getZ(i); } sg.setAttribute('aU', new THREE.BufferAttribute(au, 2)); sg.setAttribute('aC', new THREE.BufferAttribute(ac, 3)); const sm = mat(GL.glowV, GL.glowF, { uAmt: { value: .5 } }, { transparent: true, depthWrite: false }), shade = new THREE.InstancedMesh(sg, sm, max), M = new THREE.Matrix4(); shade.frustumCulled = false; shade.renderOrder = 1; group.add(shade);
  function pose(a, dt, lod, row) {
    const c = CLIP[a.clip] || CLIP.idle; a.t += dt * a.rate; H.fill(0); if (a.mix < 1 && a.was && CLIP[a.was]) { a.mix = Math.min(1, a.mix + dt / a.fade); a.wt += dt * (a.wr || 1); sample(CLIP[a.was], a.wt, Q, H, 1); const k = a.mix * a.mix * (3 - 2 * a.mix); sample(c, a.t, Q, H, k); } else sample(c, a.t, Q, H, 1);
    if (a.over && CLIP[a.over]) { a.ow += clamp(a.oto - a.ow, -dt * 3.5, dt * 3.5); a.ot += dt; if (a.ow > 0) sample(CLIP[a.over], a.ot, Q, H, a.ow, CLIP[a.over].on); }
    /* หันหน้าตามสิ่งที่สนใจ */
    let want = 0; if (a.look) { const dx = a.look.x - a.x, dz = a.look.z - a.z, d = Math.hypot(dx, dz), rel = Math.atan2(Math.sin(Math.atan2(dx, dz) - a.yaw), Math.cos(Math.atan2(dx, dz) - a.yaw)); if (Math.abs(rel) < 1.9) { want = 1; a.gy = clamp(rel, -1.25, 1.25); a.gp = clamp(-Math.atan2((a.look.y || 0) + (a.look.hi ?? 2.1) - a.y - 2.1 * a.h, d), -.5, .5); } } a.lw += clamp(want - a.lw, -dt * 2.2, dt * 2.2); if (a.lw > 0) { const k = a.lw * a.lw * (3 - 2 * a.lw), e = 1 - Math.exp(-7 * dt); a.ly += (a.gy - a.ly) * e; a.lp += (a.gp - a.lp) * e; aim(Q, IX.neck, a.ly * .36, a.lp * .3, k); aim(Q, IX.head, a.ly * .58, a.lp * .7, k); }
    /* นุ่งกระโปรงนั่งหนีบเข่า */
    const knee = SKIRT.has(a.who) && a.clip.startsWith('sit') ? 1 : 0; a.kn = a.kn === undefined ? knee : clamp(a.kn + (knee ? dt : -dt) * 2.2, 0, 1); if (a.kn) for (const [b, s] of [[IX.thiL, -.21], [IX.thiR, .21]]) { const i = b * 4, n = Math.sin(s * a.kn / 2), c = Math.cos(s * a.kn / 2), x = Q[i], y = Q[i + 1], z = Q[i + 2], w = Q[i + 3]; Q[i] = c * x + n * z; Q[i + 1] = c * y + n * w; Q[i + 2] = c * z - n * x; Q[i + 3] = c * w - n * y; }
    /* ไล่จากสะโพกออกไป */
    for (let b = 0; b < MOVE; b++) { const B = BONE[b], i = b * 4, x = Q[i], y = Q[i + 1], z = Q[i + 2], w = Q[i + 3], r = b * 9, a0 = 1 - 2 * (y * y + z * z), a1 = 2 * (x * y - w * z), a2 = 2 * (x * z + w * y), b0 = 2 * (x * y + w * z), b1 = 1 - 2 * (x * x + z * z), b2 = 2 * (y * z - w * x), c0 = 2 * (x * z - w * y), c1 = 2 * (y * z + w * x), c2 = 1 - 2 * (x * x + y * y);
      if (B.p < 0) { R[r] = a0; R[r + 1] = a1; R[r + 2] = a2; R[r + 3] = b0; R[r + 4] = b1; R[r + 5] = b2; R[r + 6] = c0; R[r + 7] = c1; R[r + 8] = c2; J[0] = B.x + H[0]; J[1] = B.y + H[1]; J[2] = B.z + H[2]; continue; }
      const p = B.p * 9, q = B.p * 3; for (let v = 0; v < 3; v++) { const e = R[p + v * 3], f = R[p + v * 3 + 1], g = R[p + v * 3 + 2]; R[r + v * 3] = e * a0 + f * b0 + g * c0; R[r + v * 3 + 1] = e * a1 + f * b1 + g * c1; R[r + v * 3 + 2] = e * a2 + f * b2 + g * c2; J[b * 3 + v] = J[q + v] + e * B.dx + f * B.dy + g * B.dz; } }
    /* กะพริบตา พูด ผมแกว่ง */
    if ((a.blink -= dt) < -.16) a.blink = 1.6 + (a.id * 7.3 + a.t * 3.1) % 3.4; const lid = a.blink < 0 ? .12 + .88 * Math.abs(1 + a.blink / .08) : 1, say = a.talk ? 1 + Math.max(0, Math.sin(a.t * 17 + a.id) * .9 + Math.sin(a.t * 11.3) * .8) * 1.9 * a.talk : 1, h = IX.head * 9, hj = IX.head * 3, sw = Math.sin(a.t * 2.1 + a.id) * .05 + (a.sway || 0);
    for (const [n, sy] of [[IX.lids, lid], [IX.mouth, say], [IX.tail, 1]]) { const B = BONE[n], r = n * 9, cs = n === IX.tail ? Math.cos(sw) : 1, sn = n === IX.tail ? Math.sin(sw) : 0; for (let v = 0; v < 3; v++) { const e = R[h + v * 3], f = R[h + v * 3 + 1], g = R[h + v * 3 + 2]; R[r + v * 3] = e; R[r + v * 3 + 1] = (f * cs + g * sn) * sy; R[r + v * 3 + 2] = -f * sn + g * cs; J[n * 3 + v] = J[hj + v] + e * B.dx + f * B.dy + g * B.dz; } }
    /* กระโปรงตามต้นขา ยกขานั่งเมื่อไรก็แฟบลงแนบขา ชายหน้าเลื่อนไปคลุมเข่า */
    for (const [n, q] of [[IX.skiL, IX.thiL], [IX.skiR, IX.thiR]]) { const r = n * 9, t = q * 9, u = clamp((.78 - R[t + 4]) / .5, 0, 1), k = u * u * (3 - 2 * u); for (let v = 0; v < 3; v++) { R[r + v * 3] = R[t + v * 3]; R[r + v * 3 + 1] = R[t + v * 3 + 1]; R[r + v * 3 + 2] = R[t + v * 3 + 2] * (1 - .5 * k) - R[t + v * 3 + 1] * .5 * k; J[n * 3 + v] = J[q * 3 + v]; } }
    if (a.frame) return tilted(a.frame.elements, a, row);
    const cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), sh = HS * a.h, sw2 = sh * a.w; let o = row * WIDE * 4;
    for (let b = 0; b < BONES; b++) { const B = BONE[b], r = b * 9, tx = J[b * 3] - (R[r] * B.x + R[r + 1] * B.y + R[r + 2] * B.z), ty = J[b * 3 + 1] - (R[r + 3] * B.x + R[r + 4] * B.y + R[r + 5] * B.z), tz = J[b * 3 + 2] - (R[r + 6] * B.x + R[r + 7] * B.y + R[r + 8] * B.z), C = cy * sw2, S = sy * sw2;
      data[o++] = C * R[r] + S * R[r + 6]; data[o++] = C * R[r + 1] + S * R[r + 7]; data[o++] = C * R[r + 2] + S * R[r + 8]; data[o++] = C * tx + S * tz + a.x; data[o++] = sh * R[r + 3]; data[o++] = sh * R[r + 4]; data[o++] = sh * R[r + 5]; data[o++] = sh * ty + a.y; data[o++] = C * R[r + 6] - S * R[r]; data[o++] = C * R[r + 7] - S * R[r + 1]; data[o++] = C * R[r + 8] - S * R[r + 2]; data[o++] = C * tz - S * tx + a.z; }
  }
  /* นั่งไปกับของที่เอียงได้ เช่นเบาะมอไซค์: E = matrixWorld ของที่นั่ง */
  function tilted(E, a, row) { let o = row * WIDE * 4; for (let b = 0; b < BONES; b++) { const B = BONE[b], r = b * 9, h = a.h, tx = J[b * 3] - (R[r] * B.x + R[r + 1] * B.y + R[r + 2] * B.z), ty = J[b * 3 + 1] - (R[r + 3] * B.x + R[r + 4] * B.y + R[r + 5] * B.z), tz = J[b * 3 + 2] - (R[r + 6] * B.x + R[r + 7] * B.y + R[r + 8] * B.z); for (let i = 0; i < 3; i++) { const p = E[i] * h, q = E[4 + i] * h, s = E[8 + i] * h; for (let c = 0; c < 3; c++) data[o++] = p * R[r + c] + q * R[r + 3 + c] + s * R[r + 6 + c]; data[o++] = p * tx + q * ty + s * tz + E[12 + i]; } } }
  const paint = a => { let o = (a.id * WIDE + BONES * 3) * 4; for (const k in TINT) { const c = rgb(a.tint[k] || TINT[k][0]); data[o++] = c[0]; data[o++] = c[1]; data[o++] = c[2]; data[o++] = 1; } };
  return { group, mesh, list, clips: CLIP,
    add(o) { const a = new Actor(list.length, o); if (a.id >= max) return a; list.push(a); paint(a); return a; },
    cast(a, look) { Object.assign(a, look); paint(a); return a; },
    /* เริ่มกะใหม่: ทุกคนกลับหลังเวที */
    clear() { for (const a of list) Object.assign(a, { on: false, held: [], over: null, ow: 0, oto: 0, look: null, lw: 0, talk: 0, frame: null, mix: 1, was: null, kn: undefined }); },
    tick(dt, time = 0) {
      const see = sight(), k = near.k, px = cam.position.x, pz = cam.position.z, D = U.uDir.value, night = U.uNight.value, lean = .9 * (1 - night); let ns = 0; sm.uniforms.uAmt.value = .5 - .16 * night;
      for (const a of list) { const i = a.id * SLOTS, d = Math.hypot(a.x - px, a.z - pz); if (!a.on || !see(a.x, a.z, 1.4)) { for (let s = 0; s < SLOTS; s++) show(i + s, -1); a.t += dt * a.rate; a.ow = a.oto; a.mix = 1; a.kn = undefined; continue; }
        const lod = a.lod ?? (d < 6.5 * k ? 0 : d < 22 * k ? 1 : 2), G = ID[a.who]; a.skip = (a.skip || 0) + dt; if (lod < 2 || (a.id + (a.beat = (a.beat || 0) + 1)) % 2 === 0) { pose(a, a.skip, lod, a.id); a.skip = 0; } show(i, G[lod] ?? G[1] ?? G[0]); for (let s = 1; s < SLOTS; s++) { const p = a.held[s - 1], g = p && ID[p]; show(i + s, g ? g[lod] ?? -1 : -1); }
        if (d < 60 && a.shade !== 0) { const s = .52 * a.h, e = .16 * lean, c = Math.hypot(D.x, D.z) || 1, ux = -D.x / c, uz = -D.z / c; M.set(uz * s, 0, ux * s * (1 + e * 2), a.x + ux * e, 0, 1, 0, a.y + .035, -ux * s, 0, uz * s * (1 + e * 2), a.z + uz * e, 0, 0, 0, 1); shade.setMatrixAt(ns++, M); } }
      some(shade, ns); tex.needsUpdate = true;
    } };
}

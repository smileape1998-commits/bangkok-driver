/* โมเดลรถในถนน คน และต้นไม้ แบบเบา: รถหันหน้าไปทาง -z พื้นล้อที่ y = 0 คนหันหน้าไปทาง +z
   สีขาวที่ k = 5 หรือ 9 คือส่วนที่ย้อมตามคัน */
import { Clay, ring } from './clay.js';
import { rgb } from './core.js';
import { kit, into } from './dress.js';
import { has, stamp } from './kit3d.js';
const W = '#ffffff', DK = '#1d1f28', TY = '#1a1b21', MET = '#c3c9d6', GL = '#26313f', SKIN = '#c98d64', HS = 1.36;

/* ล้อรถยนต์: ซุ้มล้อ ยาง และล้อแม็กห้าก้าน */
function tyre(k, x, z, r, w = .2) {
  const s = Math.sign(x), o = [x + s * .012, r, z], disc = (d, q, c, kk, n) => k.path([[o[0] - s * .02, r, z], [o[0] + s * d, r, z]], q, c, { n, k: kk });
  k.path([[x - s * .02, r + .03, z], [x + s * .004, r + .03, z]], r + .075, '#14151b', { n: 14 }); k.path([[x - s * w, r, z], [x - s * .01, r, z], [x + s * .03, r, z]], [r, r, r * .9], TY, { n: 14 }); disc(.036, r * .68, MET, 11, 12); disc(.04, r * .56, '#33363f', 0, 10);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, c = Math.cos(a), n = Math.sin(a), t = r * .09, X = o[0] + s * .046; k.quad([X, r + n * r * .62 + c * t, z + c * r * .62 - n * t], [X, r + n * r * .62 - c * t, z + c * r * .62 + n * t], [X, r - c * t * 1.3, z + n * t * 1.3], [X, r + c * t * 1.3, z - n * t * 1.3], [s, 0, 0], rgb(MET), 11); }
}
const R = (z, y, w, h, e = 3.6, n = 12) => ring(0, y, z, w, h, { n, e }), H = (y, z, w, d, e = 4, n = 12) => ring(0, y, z, w, d, { n, e, plane: 'y' });
/* หน้าท้าย: ไฟหน้า กระจังหน้า ไฟท้าย ป้าย กันชน กระจกข้าง */
function face(k, w, f, b, y, { mir = [0, 0], tail = .3, grille = true } = {}) {
  for (const s of [-1, 1]) { k.blob(s * w * .34, y, f + .05, w * .2, .16, .16, '#fdf6e2', { n: 8, m: 4, e: 3, k: 2, yaw: s * .28 }); k.blob(s * w * .37, y + .03, b - .05, w * .17, tail * .62, .14, '#c81d22', { n: 8, m: 4, e: 3.4, k: 6, yaw: -s * .25 }); if (mir[1]) k.blob(s * (w / 2 + .1), mir[0], mir[1], .2, .15, .1, W, { n: 8, m: 4, e: 3, k: 9 }); }
  if (grille) k.blob(0, y - .02, f - .01, w * .4, .14, .08, DK, { n: 8, m: 4, e: 4, k: 8 }); k.blob(0, y - .29, f + .02, w * .62, .16, .1, DK, { n: 8, m: 4, e: 4 }); for (const z of [f - .035, b + .03]) k.blob(0, y - .24, z, .42, .15, .02, '#f4f5f8', { n: 8, m: 3, e: 9 });
}
const sedan = k => {
  k.loft([R(-2.44, .64, 1.56, .34), R(-2.32, .66, 1.88, .54), R(-1.75, .7, 2.04, .67), R(-.9, .74, 2.1, .75), R(.9, .75, 2.1, .76), R(1.8, .76, 2.04, .72), R(2.32, .75, 1.86, .56), R(2.44, .72, 1.5, .34)], W, { k: 9 });
  k.loft([H(1.02, .3, 1.86, 3.1), H(1.3, .32, 1.66, 2.35), H(1.54, .34, 1.4, 1.62)], GL, { k: 10 }); k.loft([H(1.52, .34, 1.46, 1.74), H(1.6, .34, 1.4, 1.62), H(1.64, .34, 1.02, 1.16)], W, { k: 9 });
  for (const s of [-1, 1]) { k.path([[s * .77, 1.06, -.98], [s * .62, 1.55, -.3]], .045, W, { n: 4, k: 9 }); k.path([[s * .77, 1.06, 1.54], [s * .62, 1.55, .98]], .075, W, { n: 4, k: 9 }); k.path([[s * .93, 1.07, .36], [s * .72, 1.55, .36]], .04, DK, { n: 4, k: 8 }); for (const z of [-.18, .92]) k.blob(s * 1.05, .92, z, .04, .05, .22, MET, { n: 6, m: 3, k: 11 }); k.blob(s * 1.0, .4, 0, .12, .16, 2.1, DK, { n: 8, m: 3, e: 4 }); for (const z of [-1.5, 1.5]) tyre(k, s * 1.02, z, .37); }
  face(k, 1.92, -2.44, 2.46, .72, { mir: [1.1, -.86] });
};
/* แท็กซี่: สองสี มีป้ายไฟบนหลังคา */
const taxi = k => { sedan(k); k.blob(0, 1.76, .12, .72, .24, .24, '#ffe9a0', { n: 10, m: 4, e: 5, k: 4 }); k.blob(0, 1.64, .12, .8, .05, .28, DK, { n: 8, m: 3, e: 5 }); for (const s of [-1, 1]) k.blob(s * 1.045, .74, .2, .03, .13, 2.2, '#ffe27a', { n: 6, m: 3, e: 6, k: 8 }); };
const pickup = k => {
  k.loft([R(-2.82, .72, 1.6, .36), R(-2.7, .74, 2, .6), R(-2.1, .8, 2.18, .74), R(-1.3, .84, 2.2, .82), R(.4, .84, 2.2, .82)], W, { k: 9 }); k.loft([R(.38, .66, 2.14, .46), R(2.7, .66, 2.14, .46), R(2.82, .66, 2, .36)], W, { k: 9 });
  k.loft([H(1.2, -.55, 1.94, 2.5), H(1.5, -.5, 1.74, 1.96), H(1.76, -.44, 1.52, 1.5)], GL, { k: 10 }); k.loft([H(1.74, -.44, 1.58, 1.6), H(1.82, -.44, 1.5, 1.5), H(1.86, -.44, 1.1, 1.1)], W, { k: 9 });
  for (const s of [-1, 1]) { k.path([[s * .81, 1.22, -1.56], [s * .68, 1.76, -1.02]], .05, W, { n: 4, k: 9 }); k.path([[s * .81, 1.22, .5], [s * .68, 1.76, .14]], .075, W, { n: 4, k: 9 }); k.path([[s * .97, 1.22, -.46], [s * .78, 1.76, -.46]], .045, DK, { n: 4, k: 8 }); k.blob(s * 1.02, 1.04, 1.62, .13, .62, 2.36, W, { n: 8, m: 4, e: 6, k: 9 }); k.blob(s * 1.08, 1.02, -.9, .04, .05, .24, MET, { n: 6, m: 3, k: 11 }); for (const z of [-1.8, 1.8]) tyre(k, s * 1.07, z, .43); }
  k.blob(0, 1.04, 2.76, 2.0, .6, .12, W, { n: 8, m: 4, e: 6, k: 9 }); k.blob(0, .9, 1.6, 1.86, .12, 2.2, '#3a3d48', { n: 8, m: 3, e: 6 }); for (const [x, z, h, c] of [[-.45, 1, .6, '#c9a56a'], [.42, .95, .5, '#b98a5a'], [-.35, 1.95, .46, '#d8b878'], [.5, 1.9, .66, '#5f8f7a']]) k.blob(x, .94 + h / 2, z, .8, h, .78, c, { n: 8, m: 5, e: 5 }); face(k, 2.04, -2.84, 2.84, .84, { mir: [1.3, -1.36] });
};
const tuktuk = k => {
  k.loft([R(-.66, .5, 1.3, .4), R(-.5, .56, 1.5, .62), R(.9, .6, 1.56, .66), R(1.6, .62, 1.5, .6), R(1.74, .62, 1.2, .4)], W, { k: 9 }); k.loft([R(-1.74, .62, .3, .4), R(-1.62, .66, .56, .74), R(-1.2, .68, .84, .8), R(-.6, .56, 1.1, .5)], W, { k: 9 }); k.fender(0, .3, -1.3, .4, .34, .4, 3, W, { k: 9, n: 8 });
  k.loft([H(2.0, .1, 1.7, 3.0, 5), H(2.1, .12, 1.72, 3.0, 5), H(2.22, .16, 1.3, 2.3, 4)], '#ffc94a', { k: 8 }); k.path([[-.82, 2.02, -1.36], [.82, 2.02, -1.36]], .035, MET, { n: 5, k: 11 });
  for (const s of [-1, 1]) { k.path([[s * .4, .95, -1.42], [s * .7, 2.05, -1.18]], .028, MET, { n: 5, k: 11 }); k.path([[s * .74, .84, -.5], [s * .76, 2.05, -.46]], .026, MET, { n: 5, k: 11 }); k.path([[s * .72, .86, 1.52], [s * .74, 2.05, 1.42]], .03, MET, { n: 5, k: 11 }); k.path([[s * .75, 1.16, -.45], [s * .75, 1.2, 1.46]], .022, MET, { n: 5, k: 11 }); k.blob(s * .54, .72, 1.72, .2, .14, .08, '#c81d22', { n: 8, m: 4, k: 6 }); tyre(k, s * .8, 1.05, .3); }
  k.loft([H(1.0, -1.34, .84, .16), H(1.6, -1.26, 1.24, .1)], '#4a5d70', { k: 10 }); k.blob(0, 1.0, 1.2, 1.36, .22, .66, '#c8343c', { n: 10, m: 5, e: 4, k: 8 }); k.blob(0, 1.36, 1.5, 1.36, .56, .18, '#c8343c', { n: 10, m: 5, e: 4, k: 8 }); k.path([[-.05, .3, -1.3], [.05, .3, -1.3]], .3, TY, { n: 14 }); k.blob(0, .86, -1.76, .28, .28, .14, '#fdf6e2', { n: 10, m: 5, k: 2 }); k.blob(0, .5, 1.76, .4, .14, .02, '#f4f5f8', { n: 8, m: 3, e: 9 });
  k.put({ y: .12, z: -.42, yaw: Math.PI, s: 1.24 }, k => human(k, { shirt: '#8fb7e0', sit: true, grip: true, lod: true }));
};
const bus = k => {
  k.loft([R(-4.94, 1.5, 2.2, 1.9, 6), R(-4.8, 1.55, 2.62, 2.32, 7), R(-4.5, 1.6, 2.74, 2.5, 8), R(4.6, 1.6, 2.74, 2.5, 8), R(4.86, 1.58, 2.62, 2.36, 7), R(4.94, 1.55, 2.3, 2, 6)], p => p[1] > 2.45 ? '#f1f2f5' : p[1] < .75 ? '#e9dcb8' : W, { k: 9 });
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) k.blob(s * 1.35, 1.98, -3.2 + i * 1.34, .07, .82, 1.16, GL, { n: 8, m: 4, e: 7, k: 10 }); k.blob(s * 1.372, 1.38, .2, .03, .1, 8.4, '#ffe9a0', { n: 6, m: 3, e: 6, k: 8 }); for (const z of [-3, 3]) tyre(k, s * 1.36, z, .5, .3); k.path([[s * 1.26, 2.3, -4.76], [s * 1.5, 2.26, -4.98]], .025, DK, { n: 4 }); k.blob(s * 1.5, 2.02, -4.98, .2, .42, .1, DK, { n: 8, m: 4, e: 3, k: 8 }); }
  k.blob(-1.36, 1.5, -4.05, .06, 1.9, .86, '#3b4655', { n: 8, m: 4, e: 8, k: 10 }); k.blob(0, 1.95, -4.86, 2.36, 1.1, .28, GL, { n: 12, m: 5, e: 6, k: 10 }); k.blob(0, 2.68, -4.84, 1.5, .24, .2, '#ffb53a', { n: 8, m: 4, e: 6, k: 2 }); k.blob(0, 2.06, 4.9, 2.1, .84, .14, GL, { n: 10, m: 4, e: 6, k: 10 }); for (const z of [-1.6, 2]) k.blob(0, 2.94, z, 1.6, .26, 1.9, '#d5d8e0', { n: 10, m: 4, e: 5 }); face(k, 2.5, -4.96, 4.96, .92, { tail: .4 });
};
/* มอเตอร์ไซค์พร้อมคนขับ ย้อมสีเสื้อและแฟริ่ง */
function moped(k, tint = W, kk = 9, lod = false) {
  const n = lod ? 9 : 14; for (const z of [-.64, .6]) { if (lod) k.path([[-.045, .295, z], [.045, .295, z]], .295, TY, { n }); else { k.torus(0, .295, z, .25, .045, TY, { n, m: 5 }); k.path([[-.03, .295, z], [.03, .295, z]], .2, '#868c9a', { n: 9, k: 11 }); } }
  k.loft([R(-.1, .55, .12, .14, 3, 8), R(.1, .6, .2, .22, 3, 8), R(.5, .71, .21, .16, 3, 8), R(.84, .78, .09, .07, 3, 8)], tint, { k: kk }); k.loft([H(.36, -.32, .3, .07, 3, 8), H(.62, -.37, .42, .08, 3, 8), H(.92, -.43, .24, .06, 3, 8)], tint, { k: kk }); k.path([[0, .84, -.38], [0, .58, -.12], [0, .6, .1]], .075, tint, { n: 6, k: kk }); k.blob(0, .985, -.5, .28, .15, .22, tint, { n: 8, m: 4, k: kk }); k.blob(0, .96, -.6, .18, .09, .08, '#fdf6e2', { n: 8, m: 4, k: 2 });
  k.blob(0, .33, -.02, .2, .2, .36, '#555a68', { n: 8, m: 4, e: 3, k: 8 }); k.path([[.12, .24, -.15], [.15, .27, .3], [.17, .34, .78]], [.02, .035, .045], MET, { n: 5, k: 11 }); k.blob(0, .8, .32, .25, .09, .8, '#23242c', { n: 8, m: 4, e: 3 }); k.fender(0, .295, -.64, .34, .12, .8, 2.9, tint, { k: kk, n: 6, drop: .02 }); k.fender(0, .295, .6, .35, .13, -.3, 1.6, DK, { n: 5, drop: .02 }); k.blob(0, .73, .86, .16, .07, .06, '#c81d22', { n: 6, m: 4, k: 6 }); k.blob(0, .5, .92, .19, .14, .02, '#f4f5f8', { n: 8, m: 3, e: 9 });
  for (const s of [-1, 1]) { k.path([[s * .07, .295, -.64], [s * .06, .8, -.46]], .024, MET, { n: 5, k: 11 }); k.path([[s * .03, 1, -.46], [s * .2, 1.02, -.45], [s * .36, 1.02, -.37]], .016, DK, { n: 4 }); if (!lod) { k.path([[s * .24, 1.02, -.44], [s * .3, 1.2, -.45]], .008, DK, { n: 3 }); k.blob(s * .31, 1.23, -.45, .12, .08, .03, DK, { n: 7, m: 3, k: 8 }); } }
}
const moto = k => k.put({ s: 1.34 }, k => {
  moped(k, '#d9434a', 8); k.loft([H(.82, .2, .3, .25, 2.7, 9), H(1.0, .17, .32, .24, 2.7, 9), H(1.26, .1, .38, .24, 2.7, 9), H(1.36, .07, .2, .15, 2.7, 9)], W, { k: 5 }); const o = (c, kk = 0) => ({ n: 6, k: kk });
  for (const s of [-1, 1]) { k.path([[s * .09, .88, .13], [s * .17, .79, -.2], [s * .16, .38, -.02]], [.082, .066, .045], '#36415f', { n: 6 }); k.blob(s * .16, .31, -.06, .09, .09, .24, '#d8dae2', { n: 7, m: 4 }); k.path([[s * .18, 1.27, .08], [s * .3, 1.08, -.1], [s * .32, 1.05, -.28]], [.066, .05, .038], W, o(0, 5)); k.blob(s * .32, 1.04, -.36, .06, .06, .1, SKIN, { n: 6, m: 4 }); }
  k.limb([0, 1.34, .06], [0, 1.46, .05], .05, .05, SKIN, { n: 6 }); k.blob(0, 1.55, .03, .28, .3, .32, '#eceef4', { n: 12, m: 7, k: 8 }); k.blob(0, 1.555, -.005, .272, .125, .3, GL, { n: 12, m: 4, k: 10 });
});
/* รุ่นจาก Blender (art/build_cars.py) โค้ดปั้นข้างบนเป็นตัวสำรองตอนโหลด GLB ไม่ได้ แท็กซี่ = เก๋งที่ครึ่งล่างทาสีที่สอง + ป้าย */
const CREAM = '#ffdc62', two = m => m === '#fefefe/9' ? [CREAM, 8] : null;
const GLB = { taxi: k => { stamp(k, 'cars', 'sedan', two); stamp(k, 'cars', 'taxi'); }, moto: k => k.put({ s: 1.34 }, k => stamp(k, 'cars', 'moto')),
  tuktuk: k => { stamp(k, 'cars', 'tuktuk'); k.put({ y: .2, z: -.42, yaw: Math.PI, s: 1.24 }, k => human(k, { shirt: '#8fb7e0', sit: true, grip: true, lod: true })); } };
const car = (kind, old) => k => has('cars') ? (GLB[kind] || (k => stamp(k, 'cars', kind)))(k) : old(k);
export const CARS = Object.fromEntries(Object.entries({ sedan, taxi, pickup, tuktuk, bus, moto }).map(([n, f]) => [n, car(n, f)]));
/* ตำแหน่งไฟ: x ข้าง, y สูง, b ท้าย, f หน้า */
export const LAMPS = { sedan: [.71, .75, 2.43, -2.42], taxi: [.71, .75, 2.43, -2.42], pickup: [.755, .87, 2.81, -2.82], tuktuk: [.54, .72, 1.76, -1.5], bus: [.925, .95, 4.93, -4.98], moto: [.1, .98, 1.18, -.8] };
export const parked = (k, x, y, z, yaw, col) => k.put({ x, y, z, yaw, s: 1.34 }, k => has('cars') ? stamp(k, 'cars', 'parked', m => m === '#ffffff/9' ? [col, 8] : null) : moped(k, col, 8, true));

/* คนจาก Blender: เลือกทรงผมกับเสื้อจากสีที่ส่งมา สีเดิมได้คนเดิมเสมอ หรือสั่งตรงด้วย who (0 ชาย, 1 ผมบ๊อบ, 2 มวยผม, 3 หางม้า) */
const seedOf = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), vivid = c => { const q = rgb(c); return Math.max(...q) - Math.min(...q) > .3; }, dye = (c, f) => rgb(c).map(v => v * f);
function people(k, { shirt = W, pants = '#39405c', hat = '#2d2228', skin = SKIN, sit = false, grip = false, lod = false, kk = 0, legs = true, cap = false, apron = '', who } = {}) {
  const T = lod ? '_lod' : '', y = sit ? -.42 : 0, w = cap || vivid(hat) ? 0 : who ?? [0, 1, 0, 2, 0, 3][seedOf(shirt + pants + hat) % 6], hd = cap || vivid(hat) ? 'cap' : ['short', 'bob', 'bun', lod ? 'bun' : 'tail'][w], m = { shirt: [shirt, kk], trim: [dye(shirt, .74), kk], pants: [pants, 0], shoe: [w ? '#8d5a4a' : '#e4e6ee', 0], sole: ['#7d8496', 0], skin: [skin, 0], hair: [hd === 'cap' ? '#2d2228' : hat, 0], hat: [hat, 8] }, p = n => m[n] || null;
  k.put({ y }, k => { stamp(k, 'people', (w && !(lod && (sit || grip)) ? 'w_' : 'm_') + (grip ? 'grip' : sit ? 'sit' : 'stand') + T, p); stamp(k, 'people', 'head_' + hd + T, p); if (apron) k.blob(0, 1.04, .1, .3, .5, .06, apron, { n: 8, m: 4, e: 5 }); });
  if (legs && sit) stamp(k, 'people', 'legs_sit' + T, p); else if (legs) for (const s of [-1, 1]) k.put({ x: s * .085, y: .88 }, k => limbLeg(k, pants, lod)); return k;
}
/* คน สูงราว 1.7 เมตร คูณ HS ให้เข้ากับสัดส่วนเมือง part: all = ทั้งตัว, body = ไม่มีขา (ใช้กับคนเดินที่ขาแกว่ง), leg = ขาเดียว */
export function human(k, { shirt = W, pants = '#39405c', hat = '#2d2228', skin = SKIN, sit = false, grip = false, lod = false, kk = 0, legs = true, cap = false, apron = '', who } = {}) {
  if (has('people')) return people(k, { shirt, pants, hat, skin, sit, grip, lod, kk, legs, cap, apron, who });
  const n = lod ? 6 : 9, y = sit ? -.42 : 0, z0 = 0, T = (Y, z, w, d) => ring(0, Y + y, z, w, d, { n, e: 2.6, plane: 'y' });
  k.loft([T(.84, z0, .3, .2), T(.95, z0, .31, .21), T(1.12, z0, .3, .2), T(1.34, z0 - .01, .39, .22), T(1.43, z0 - .02, .32, .17), T(1.48, z0 - .02, .13, .12)], shirt, { k: kk }); if (apron) k.blob(0, 1.04 + y, .1, .3, .5, .06, apron, { n: 8, m: 4, e: 5 });
  for (const s of [-1, 1]) { const el = grip ? [s * .27, 1.12 + y, .14] : [s * .245, 1.12 + y, -.01], h = grip ? [s * .24, 1.1 + y, .4] : sit ? [s * .14, .96 + y, .24] : [s * .235, .88 + y, .07]; k.path([[s * .185, 1.37 + y, -.015], [(s * .2 + el[0]) / 2, 1.26 + y, -.015], el], [.055, .054, .046], shirt, { n: lod ? 5 : 7, k: kk, round: !lod }); k.path([el, h], [.036, .028], skin, { n: 5 }); k.blob(h[0], h[1] - .03, h[2] + .01, .055, .09, .06, skin, { n: 6, m: 4 });
    if (!legs) continue; if (sit) { k.path([[s * .085, .47, 0], [s * .11, .47, .4], [s * .11, .1, .44]], [.085, .068, .045], pants, { n: lod ? 5 : 8 }); k.blob(s * .11, .045, .5, .09, .09, .25, '#e4e6ee', { n: 7, m: 4 }); } else k.put({ x: s * .085, y: .88 }, k => limbLeg(k, pants, lod)); }
  k.limb([0, 1.44 + y, -.02], [0, 1.54 + y, 0], .048, .046, skin, { n: 6, round: false }); k.blob(0, 1.615 + y, .01, .185, .235, .205, skin, { n: lod ? 8 : 12, m: lod ? 5 : 8 }); if (!lod) { k.blob(0, 1.605 + y, .115, .03, .04, .03, skin, { n: 6, m: 4 }); for (const s of [-1, 1]) k.blob(s * .04, 1.635 + y, .103, .02, .018, .012, '#20222b', { n: 6, m: 3 }); }
  k.blob(0, 1.665 + y, -.025, .215, .19, .215, hat, { n: lod ? 8 : 12, m: 5, pitch: .22, k: cap ? 8 : 0 }); if (cap) k.blob(0, 1.68 + y, .13, .18, .02, .13, hat, { n: 8, m: 3, k: 8 }); return k;
}
/* ขาหนึ่งข้าง จุดหมุนอยู่ที่สะโพก */
export function limbLeg(k, pants = '#39405c', lod = false, kk = 0) { if (has('people')) return stamp(k, 'people', lod ? 'leg_lod' : 'leg', n => n === 'pants' ? [pants, kk] : n === 'shoe' ? ['#e4e6ee', 0] : ['#7d8496', 0]); k.path([[0, .03, 0], [0, -.4, .015], [0, -.8, -.01]], [.085, .064, .046], pants, { n: lod ? 5 : 8, round: !lod, k: kk }); k.blob(0, -.835, .045, .09, .09, .25, '#e4e6ee', { n: lod ? 6 : 8, m: 4 }); return k; }
export const man = (k, x, y, z, yaw, o) => k.put({ x, y, z, yaw, s: HS }, k => human(k, o)); export { HS };

/* ต้นไม้: พุ่มมนหลายก้อน ด้านล่างเข้มกว่า */
const tone = (c, y0, y1) => { const [r, g, b] = rgb(c), h = q => Math.max(0, Math.min(255, Math.round(q * 255))).toString(16).padStart(2, '0'); return p => { const u = Math.round(Math.max(0, Math.min(1, (p[1] - y0) / (y1 - y0))) * 5) / 5, m = .68 + u * .46; return '#' + h(r * m + u * .05) + h(g * m + u * .04) + h(b * m * .96); }; };
export function tree(k, x, z, s, c, r) {
  if (kit()) { const yaw = r() * 6; for (let i = 0; i < 6; i++) r(); return into(k, 'tree1', x, 0, z, { s, yaw, leaf: c }); }   /* สุ่มครบเท่าต้นที่ปั้นในโค้ด ผังเมืองจึงไม่ขยับ */
  k.path([[x, 0, z], [x + .1 * s, 1.3 * s, z], [x, 2.7 * s, z + .1 * s]], [.3 * s, .2 * s, .13 * s], '#6d5444', { n: 5 }); const f = tone(c, 1.9 * s, 5.4 * s), a0 = r() * 6; for (let i = 0; i < 4; i++) { const a = a0 + i * 2.1, R = i ? 1.05 * s : 0, q = (i ? 2.3 + r() * .5 : 3) * s; k.blob(x + Math.cos(a) * R, i ? 2.9 * s + r() * .6 * s : 4.1 * s, z + Math.sin(a) * R, q, q * .84, q, f, { n: 7, m: 4, e: 2, soft: true }); }
}
export function palm(k, x, z, r) {
  if (kit()) { const s = .92 + r() * .2, yaw = r() * 6; r(); return into(k, 'palm', x, 0, z, { s, yaw, leaf: '#5f9e5a' }); }
  const h = 6.2 + r(), b = r() * .8 - .4; k.path([[x, 0, z], [x + b * .4, h * .5, z], [x + b, h, z + b * .4]], [.26, .17, .14], '#8c7458', { n: 6 }); const X = x + b, Z = z + b * .4, f = tone('#5f9e5a', h - 1.6, h + .7), a0 = r() * 6;
  for (let i = 0; i < 8; i++) { const a = a0 + i * .785, c = Math.cos(a), s = Math.sin(a), L = 2.5 + (i % 2) * .5, P = (u, w) => [X + c * u * L - s * w, h + Math.sin(u * 2.5) * .75 - u * u * 1.5 + .1, Z + s * u * L + c * w], g = [0, .35, .7, 1].map(u => { const w = Math.sin(.35 + u * 2.6) * .36; return [P(u, -w).map((v, j) => j === 1 ? v - .14 : v), P(u, 0), P(u, w).map((v, j) => j === 1 ? v - .14 : v)]; }); k.surf(g, f, { wrap: false, soft: true }); k.surf(g.map(q => q.map(p => [p[0], p[1] - .02, p[2]])), f, { wrap: false, inside: true, soft: true }); }
}
export const bush = (k, x, y, z, s, c = '#5f9e5a') => { if (kit()) return into(k, 'bush', x, y, z, { s, yaw: x * 7 + z * 3, leaf: c }); const f = tone(c, y, y + 1.4 * s); k.blob(x, y + .55 * s, z, 1.3 * s, 1.1 * s, 1.3 * s, f, { n: 7, m: 4, e: 2, soft: true }); k.blob(x + .3 * s, y + .95 * s, z + .15 * s, .85 * s, .8 * s, .85 * s, f, { n: 7, m: 4, e: 2, soft: true }); };

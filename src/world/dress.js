/* ของแต่งเมืองจาก art/city.blend: วางชิ้นส่วนแบบยืด หมุน ย้อมสี และรวมเป็นก้อนเดียวต่อช่อง สร้างเฉพาะช่องใกล้ผู้เล่น */
import { THREE, rgb } from './core.js';
import { Clay } from './clay.js';
import { has, piece } from './kit3d.js';
export const kit = () => has('city');
const T = {}, LEAF = {}, col = c => typeof c === 'string' ? rgb(c) : c, WHITE = [1, 1, 1];
/* ก้อนต้นแบบ: คลายจำนวนเต็มจาก art/pack.py (ไฟล์ที่ไม่ได้ย่อก็ใช้ได้) ของในร้านเรืองเล็กน้อย เพื่อให้เห็นสินค้าตอนกลางคืน */
function base(part) {
  return T[part] ||= (() => { const k = piece('city', part), q = k.N.some(v => v > 1.1), P = Float32Array.from(k.P, q ? v => (v - 16384) / 2000 : v => v), N = Float32Array.from(k.N, q ? v => (v - 127) / 127 : v => v), K = Uint8Array.from(k.K); if (part.startsWith('bay_')) for (let i = 0; i < K.length; i++) if (!K[i] && P[i * 3 + 2] < -.17) K[i] = 2; return { P, N, C: Float32Array.from(k.C), K, I: Uint32Array.from(k.I), n: K.length }; })();
}
/* ใบไม้: ล่างเข้ม บนสว่าง */
function leafy(part, c) {
  return LEAF[part + c] ||= (() => { const b = base(part), C = b.C.slice(), [r, g, h] = rgb(c); let lo = 1e9, hi = -1e9; for (let i = 0; i < b.n; i++) if (b.K[i] === 5) { const y = b.P[i * 3 + 1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } for (let i = 0; i < b.n; i++) if (b.K[i] === 5) { const u = (b.P[i * 3 + 1] - lo) / (hi - lo), m = .62 + u * .56; C[i * 3] = Math.min(1, r * m + u * .06); C[i * 3 + 1] = Math.min(1, g * m + u * .04); C[i * 3 + 2] = Math.min(1, h * m * .94); } return { ...b, C }; })();
}
/* o: yaw, s = ย่อขยาย, sx sy sz = ยืดตามแกน, tint = สีของผิว 5 และ 9 หรือ [สีผิว 5, สีผิว 9], leaf = สีใบ */
const spec = (part, x, y, z, { yaw = 0, s = 1, sx = s, sy = s, sz = s, tint = null, leaf = null } = {}) => ({ b: leaf ? leafy(part, leaf) : base(part), x, y, z, yaw, sx, sy, sz, a: tint ? col(Array.isArray(tint) && typeof tint[0] !== 'number' ? tint[0] : tint) : WHITE, c: tint ? col(Array.isArray(tint) && typeof tint[0] !== 'number' ? tint[1] : tint) : WHITE });
function write({ b, x, y, z, yaw, sx, sy, sz, a, c }, put) {
  const cy = Math.cos(yaw), sy_ = Math.sin(yaw), even = sx === sy && sy === sz; for (let i = 0, j = 0; i < b.n; i++, j += 3) { const X = b.P[j] * sx, Z = b.P[j + 2] * sz; let nx = b.N[j], ny = b.N[j + 1], nz = b.N[j + 2]; if (!even) { nx /= sx; ny /= sy; nz /= sz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; } const k = b.K[i], t = k === 5 ? a : k === 9 ? c : WHITE; put(X * cy + Z * sy_ + x, b.P[j + 1] * sy + y, -X * sy_ + Z * cy + z, nx * cy + nz * sy_, ny, -nx * sy_ + nz * cy, b.C[j] * t[0], b.C[j + 1] * t[1], b.C[j + 2] * t[2], k); }
}
/* วางลง Clay ที่มีอยู่ */
export function into(k, part, x, y, z, o) { if (k.nul) return k; const p = spec(part, x, y, z, o), at = k.K.length; write(p, (a, b, c, d, e, f, g, h, i, q) => { k.P.push(a, b, c); k.N.push(d, e, f); k.C.push(g, h, i); k.K.push(q); k.U.push(0, 0); }); for (const i of p.b.I) k.I.push(at + i); return k; }
/* ของชิ้นเล็กหรือถูกขอบตึกบัง ไกลแล้วมองไม่เห็น ต้นไม้ไกลใช้พุ่มง่ายในก้อนที่เห็นตลอดแทน */
const SMALL = new Set('ac stool table pot planter bin bollard aboard cooler crates laundry antenna roof_ac roof_wash roof_green tangle trafo bush bench lily cart_grill cart_glass umbrella yard_wall tree1 tree2 palm'.split(' '));
/* ช่องหนึ่งของเมือง (มุมบนซ้าย x, z กว้าง w): จำแค่รายการว่าวางอะไรที่ไหน แล้วปั้นเมื่อผู้เล่นเข้าใกล้ ทิ้งเมื่อไปไกล
   สองระดับ: a = หน้าร้าน กันสาด หน้าต่าง, b = คน รถจอด และของชิ้นเล็ก (undefined = ยังไม่ปั้น null = ไม่มีของ) */
export class Cell {
  constructor(x, z, w) { this.x = x; this.z = z; this.w = w; this.big = []; this.small = []; this.F = []; this.job = {}; }
  add(part, x, y, z, o) { this[SMALL.has(part) ? 'small' : 'big'].push(spec(part, x, y, z, o)); return this; }
  do(f) { this.F.push(f); return this; }
  far(x, z) { return Math.hypot(Math.max(this.x - x, 0, x - this.x - this.w), Math.max(this.z - z, 0, z - this.z - this.w)); }
  /* ปั้นช่อง k (a หรือ b) ต่อจากที่ค้างไว้ จนเสร็จหรือถึงเวลา until: คืน mesh, null = ไม่มีของ, undefined = ยังไม่เสร็จ เรียกใหม่เฟรมหน้า */
  mesh(mat, k, until = Infinity) { const g = this.job[k] ||= this.build(mat, k === 'b'); for (;;) { const r = g.next(); if (r.done) { this.job[k] = null; return r.value; } if (performance.now() > until) return; } }
  /* yield = จุดที่พักได้ ทุกคน ทุกคัน ทุกชิ้น */
  *build(mat, small) {
    const L = small ? this.small : this.big, F = small ? this.F : []; if (!L.length && !F.length) return null;
    const k = new Clay(); for (const f of F) { f(k); yield; } let n = k.K.length, m = k.I.length; for (const s of L) { n += s.b.n; m += s.b.I.length; }
    const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), K = new Uint8Array(n), I = new (n > 65535 ? Uint32Array : Uint16Array)(m); let v = 0, q = 0;
    const put = (a, b, c, d, e, f, g, h, i, u) => { const j = v * 3, w = v * 4; P[j] = a; P[j + 1] = b; P[j + 2] = c; N[w] = d * 127; N[w + 1] = e * 127; N[w + 2] = f * 127; C[w] = g * 255 + .5; C[w + 1] = h * 255 + .5; C[w + 2] = i * 255 + .5; K[v++] = u; };
    for (let i = 0; i < k.K.length; i++) { const j = i * 3; put(k.P[j], k.P[j + 1], k.P[j + 2], k.N[j], k.N[j + 1], k.N[j + 2], Math.min(1, k.C[j]), Math.min(1, k.C[j + 1]), Math.min(1, k.C[j + 2]), k.K[i]); } for (const i of k.I) I[q++] = i; yield;
    for (const s of L) { const o = v; write(s, put); for (const i of s.b.I) I[q++] = o + i; yield; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return new THREE.Mesh(g, mat);
  }
}

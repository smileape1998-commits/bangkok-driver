/* ปั้นผิวโค้ง: ต่อจาก Kit แต่คำนวณ normal ให้เนียน ใช้กับมอไซค์ รถ คน และต้นไม้ */
import { Kit, rgb } from './core.js';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mid = L => L.reduce((s, p) => [s[0] + p[0] / L.length, s[1] + p[1] / L.length, s[2] + p[2] / L.length], [0, 0, 0]), pw = (v, e) => Math.sign(v) * Math.abs(v) ** (2 / e);
/* วงหน้าตัด: e = 2 วงรี ยิ่งมากยิ่งเหลี่ยมมน, plane 'z' ตั้งฉากแกนยาว หรือ 'y' วางนอน, bend = ปีกงอไปข้างหลัง */
export function ring(x, y, z, w, h, { n = 12, e = 2.6, plane = 'z', bend = 0, tilt = 0 } = {}) { return Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 6.28319, X = pw(Math.cos(a), e) * w / 2, Y = pw(Math.sin(a), e) * h / 2, b = bend * (2 * X / w) ** 2; return plane === 'z' ? [x + X, y + Y, z + b + Y * tilt] : [x + X, y + Y * tilt, z + Y + b]; }); }
export class Clay extends Kit {
  v(p, n, c, k) { this.I.push(this.K.length); this.set(p, n, c, k); } set(p, n, c, k) { this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(c[0], c[1], c[2]); this.K.push(k); this.U.push(0, 0); }
  /* ตารางจุด g[i][j], สีเป็นฟังก์ชันของตำแหน่งได้ (ใช้ทำลาย) */
  surf(g, col, { k = 0, wrap = true, inside = false, soft = false } = {}) {
    const R = g.length, C = g[0].length, cen = g.map(mid), f = typeof col === 'function' ? col : null, base = f ? null : typeof col === 'string' ? rgb(col) : col, memo = {};
    const N = g.map((row, i) => row.map((p, j) => { const a = g[Math.max(0, i - 1)][j], b = g[Math.min(R - 1, i + 1)][j], c = row[wrap ? (j - 1 + C) % C : Math.max(0, j - 1)], d = row[wrap ? (j + 1) % C : Math.min(C - 1, j + 1)]; let n = cross(sub(b, a), sub(d, c)); if (len(n) < 1e-9) n = sub(cen[i], cen[i ? i - 1 : 1]); return unit(n); }));
    let s = 0; if (wrap) g.forEach((row, i) => row.forEach((p, j) => { s += dot(N[i][j], sub(p, cen[i])); })); else s = 1; const flip = s < 0 !== inside; if (flip) N.forEach(r => r.forEach(n => { n[0] *= -1; n[1] *= -1; n[2] *= -1; })); g.forEach((row, i) => { if ((i === 0 || i === R - 1) && len(sub(row[0], row[C >> 1])) < 1e-6) N[i] = row.map(() => unit(sub(cen[i], cen[i ? i - 1 : 1]))); });
    /* สีเดียวหรือไล่สี: ใช้จุดร่วมกัน เบากว่าราวสี่เท่า */
    if (!f || soft) { const o = this.K.length; g.forEach((row, i) => row.forEach((p, j) => this.set(p, N[i][j], f ? rgb(f(p)) : base, k))); for (let i = 0; i < R - 1; i++) for (let j = 0; j < (wrap ? C : C - 1); j++) { const q = (j + 1) % C, a = o + i * C + j, b = o + i * C + q, c = b + C, d = a + C; flip ? this.I.push(a, b, c, a, c, d) : this.I.push(a, c, b, a, d, c); } return this; }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < (wrap ? C : C - 1); j++) { const q = (j + 1) % C, P = [g[i][j], g[i][q], g[i + 1][q], g[i + 1][j]], M = [N[i][j], N[i][q], N[i + 1][q], N[i + 1][j]]; let c = base; if (f) { const h = f(mid(P)); c = memo[h] ||= rgb(h); }
      for (const t of [[0, 1, 2], [0, 2, 3]]) { const w = cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]])); if (len(w) < 1e-10) continue; const o = flip ? t : [t[0], t[2], t[1]]; for (const u of o) this.v(P[u], M[u], c, k); } } return this;
  }
  loft(rings, col, { k = 0, cap = 3 } = {}) { this.surf(rings, col, { k }); const L = rings.length; for (const [b, i, j] of [[1, 0, 1], [2, L - 1, L - 2]]) if (cap & b) { const r = rings[i], m = mid(r), n = unit(sub(m, mid(rings[j]))), c = rgb(typeof col === 'function' ? col(m) : col); for (let q = 0; q < r.length; q++) { const a = r[q], d = r[(q + 1) % r.length], t = dot(cross(sub(a, m), sub(d, m)), n) > 0 ? [m, a, d] : [m, d, a]; for (const p of t) this.v(p, n, c, k); } } return this; }
  /* ท่อนแขนขาหรือก้านกลม จาก a ถึง b หัวท้ายมน */
  limb(a, b, ra, rb, col, { n = 8, k = 0, round = true } = {}) { return this.path([a, b], [ra, rb], col, { n, k, round }); }
  /* ท่อโค้งตามจุด */
  path(pts, r, col, { n = 6, k = 0, round = false, flat = 1 } = {}) {
    const L = pts.length, rr = i => Array.isArray(r) ? r[i] : r, rows = [], add = (p, t, q) => { const u = unit(Math.abs(t[1]) > .95 ? cross(t, [0, 0, 1]) : cross(t, [0, 1, 0])), v = cross(u, t); rows.push(Array.from({ length: n }, (_, i) => { const a = i / n * 6.28319, c = Math.cos(a) * q * flat, s = Math.sin(a) * q; return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s]; })); };
    pts.forEach((p, i) => { const t = unit(sub(pts[Math.min(L - 1, i + 1)], pts[Math.max(0, i - 1)])), q = rr(i), off = d => [p[0] + t[0] * d, p[1] + t[1] * d, p[2] + t[2] * d]; if (round && !i) { add(off(-q * .95), t, q * .25); add(off(-q * .6), t, q * .78); } add(p, t, q); if (round && i === L - 1) { add(off(q * .6), t, q * .78); add(off(q * .95), t, q * .25); } }); return this.loft(rows, col, { k });
  }
  /* ก้อนมน: e มากขึ้นเหลี่ยมขึ้น */
  blob(x, y, z, w, h, d, col, { n = 12, m = 7, e = 2.4, k = 0, yaw = 0, pitch = 0, soft = false } = {}) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), g = []; for (let i = 0; i <= m; i++) { const f = (i / m - .5) * Math.PI, R = pw(Math.cos(f), e), Y = i === 0 ? -h / 2 : i === m ? h / 2 : pw(Math.sin(f), e) * h / 2; g.push(Array.from({ length: n }, (_, j) => { const a = (j + .5) / n * 6.28319, X = i % m ? R * pw(Math.cos(a), e) * w / 2 : 0, Z = i % m ? R * pw(Math.sin(a), e) * d / 2 : 0, yy = Y * cp - Z * sp, zz = Y * sp + Z * cp; return [x + X * cy + zz * sy, y + yy, z - X * sy + zz * cy]; })); } return this.surf(g, col, { k, soft });
  }
  /* ยางหรือห่วง แกน x */
  torus(x, y, z, R, r, col, { n = 20, m = 7, w = r, k = 0, a0 = 0, a1 = 6.28319 } = {}) { const full = a1 - a0 > 6.28, g = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, c = Math.cos(a), s = Math.sin(a); g.push(Array.from({ length: m }, (_, j) => { const b = j / m * 6.28319, q = R + Math.cos(b) * r; return [x + Math.sin(b) * w, y + s * q, z + c * q]; })); } return full ? this.surf(g, col, { k }) : this.loft(g, col, { k }); }
  /* บังโคลน: เปลือกโค้งครอบล้อ มุมวัดจากท้ายล้อขึ้นไปทางหน้า */
  fender(x, y, z, R, w, a0, a1, col, { n = 12, k = 0, drop = .05, t = .02 } = {}) { const g = []; for (let i = 0; i <= n; i++) { const u = i / n, a = a0 + (a1 - a0) * u, W = w * (.72 + .28 * Math.sin(Math.PI * Math.min(1, u * 1.15 + .05))); g.push(ring(0, 0, 0, W, t, { n: 10, e: 3 }).map(([X, Y]) => { const q = R + Y - drop * (2 * X / W) ** 2; return [x + X, y + Math.sin(a) * q, z + Math.cos(a) * q]; })); } return this.loft(g, col, { k }); }
  /* ปั้นในพิกัดของตัวเองแล้วย้ายทั้งก้อน */
  put({ x = 0, y = 0, z = 0, yaw = 0, pitch = 0, s = 1 }, fn) { const i0 = this.P.length; fn(this); const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); for (const [A, q, t] of [[this.P, s, 1], [this.N, 1, 0]]) for (let i = i0; i < A.length; i += 3) { const X = A[i] * q, b = A[i + 1] * q, c = A[i + 2] * q, Y = b * cp - c * sp, Z = b * sp + c * cp; A[i] = X * cy + Z * sy + x * t; A[i + 1] = Y + y * t; A[i + 2] = -X * sy + Z * cy + z * t; } return this; }
}

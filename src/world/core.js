/* renderer กล้อง แสงตามเวลา และเครื่องมือปั้นโมเดลจากกล่อง */
import * as THREE from 'three';
import * as GL from './glsl.js';
THREE.ColorManagement.enabled = false;
export const $ = i => document.getElementById(i);
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
export const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

export const canvas = $('world');
export const gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); gl.outputColorSpace = THREE.LinearSRGBColorSpace;
export const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, .8, 300);
const v3 = () => ({ value: new THREE.Vector3() });
export const U = { uSun: v3(), uSky: v3(), uZen: v3(), uGnd: v3(), uFog: v3(), uDir: v3(), uNight: { value: 0 }, uWet: { value: 0 }, uT: { value: 0 }, uNear: { value: 70 }, uFar: { value: 230 }, uCut: { value: new THREE.Vector4() }, uCutZ: { value: 0 } };
const share = o => { for (const k in U) o[k] = U[k]; return o; };
export const mat = (v, f, u = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: share({ ...u }), ...o });
export const solid = mat(GL.cityV, GL.cityF), city = mat(GL.cityV, GL.cityF, {}, { defines: { CUT: '1.2' } }), carMat = mat(GL.cityV, GL.cityF, {}, { defines: { CUT: '.25' } });   // CUT = เจาะช่องมองเห็นมอไซค์เฉพาะส่วนที่สูงเกินนี้

/* งบพิกเซลและการลดความละเอียดอัตโนมัติ (แนวเดียวกับเกมก่อน) */
const BUDGET = 1.7e6, LOW = .55; let q = 1, dpr = 1, was = 0, fixed = false;
export function size() { const w = innerWidth, h = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(BUDGET / (w * h))) * q; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
export const pace = ms => { if (fixed) return; if (was) { if (ms > was * .88) { q = Math.min(1, q / .8); fixed = true; size(); return; } was = 0; } if (ms > 21 && q > LOW) { was = ms; q *= .8; size(); } };
addEventListener('resize', size); size();

/* ---- แสงตามเวลา: [ชั่วโมง, แดด, ฟ้า, พื้น, หมอก, กลางคืน, ฟ้าด้านบน] ---- */
const DAY = [[14, '#7a6a48', '#bcc6d6', '#aaa39c', '#cfe6f5', 0, '#4f9fe4'], [16.5, '#96683a', '#b4aab4', '#9c8a82', '#f9d9ac', 0, '#6fa3dc'], [18, '#9c4c30', '#8f7ba0', '#6e5268', '#f7a487', .4, '#6566a8'], [19, '#3c2a48', '#5c5a92', '#3a3058', '#7a5a96', .85, '#2f3172'], [20, '#22274c', '#5a609e', '#38365e', '#373b74', 1, '#141a44'], [24, '#1e2348', '#545a98', '#343258', '#313568', 1, '#10153a']].map(([h, a, b, c, d, n, z]) => [h, rgb(a), rgb(b), rgb(c), rgb(d), n, rgb(z)]);
export function sky(h, rain = 0) {
  let i = 0; while (i < DAY.length - 2 && h > DAY[i + 1][0]) i++; const A = DAY[i], B = DAY[i + 1], k = clamp((h - A[0]) / (B[0] - A[0]), 0, 1);
  ['uSun', 'uSky', 'uGnd', 'uFog', 'uZen'].forEach((u, j) => { const m = j > 3 ? 6 : j + 1, c = A[m].map((v, n) => lerp(v, B[m][n], k)); if (rain) { const g = (c[0] + c[1] + c[2]) / 3; c.forEach((v, n) => { c[n] = lerp(v, g * (j ? [.86, .92, 1.02][n] : .25), rain * .7); }); } U[u].value.set(...c); });
  U.uNight.value = Math.max(lerp(A[5], B[5], k), rain * .45); U.uDir.value.set(-.55, .75 - .35 * clamp((h - 14) / 5, 0, 1), .45).normalize(); U.uFar.value = 230 - rain * 60; const f = U.uFog.value; gl.setClearColor(new THREE.Color(f.x, f.y, f.z));
}

/* ---- ปั้นโมเดล: เขียน vertex ลงอาร์เรย์เดียว ---- */
export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.K = []; this.U = []; }
  quad(a, b, c, d, n, col, k = 0, u = [[0, 0], [1, 0], [1, 1], [0, 1]]) { for (const [p, w] of [[a, u[0]], [b, u[1]], [c, u[2]], [a, u[0]], [c, u[2]], [d, u[3]]]) { this.P.push(...p); this.N.push(...n); this.C.push(...col); this.K.push(k); this.U.push(...w); } }
  /* กล่อง: ฐานอยู่ที่ y, หมุน yaw, top = ย่อด้านบน */
  box(x, y, z, w, h, d, col, { yaw = 0, k = 0, top = 1, roof = null, rk = 0 } = {}) {
    if (typeof col === 'string') col = rgb(col); if (typeof roof === 'string') roof = rgb(roof); const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b, e) => [x + a * c + b * s, e, z - a * s + b * c], X = w / 2, Z = d / 2, t = top, u = w => [[0, 0], [w, 0], [w, h], [0, h]];
    const p = [at(-X, -Z, y), at(X, -Z, y), at(X, Z, y), at(-X, Z, y), at(-X * t, -Z * t, y + h), at(X * t, -Z * t, y + h), at(X * t, Z * t, y + h), at(-X * t, Z * t, y + h)];
    this.quad(p[3], p[2], p[6], p[7], [s, 0, c], col, k, u(w)); this.quad(p[1], p[0], p[4], p[5], [-s, 0, -c], col, k, u(w)); this.quad(p[2], p[1], p[5], p[6], [c, 0, -s], col, k, u(d)); this.quad(p[0], p[3], p[7], p[4], [-c, 0, s], col, k, u(d)); this.quad(p[7], p[6], p[5], p[4], [0, 1, 0], roof || col, rk); return this;
  }
  /* ทรงกระบอกเหลี่ยม แกน y หรือแกน x (ล้อ) */
  tube(x, y, z, r, h, col, { n = 6, top = 1, k = 0, side = false } = {}) {
    if (typeof col === 'string') col = rgb(col); const at = (a, R, e) => side ? [x + e, y + Math.cos(a) * R, z + Math.sin(a) * R] : [x + Math.cos(a) * R, y + e, z - Math.sin(a) * R];
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, m = (a + b) / 2, N = side ? [0, Math.cos(m), Math.sin(m)] : [Math.cos(m), .2, -Math.sin(m)], lo = side ? -h / 2 : 0, hi = side ? h / 2 : h; this.quad(at(a, r, lo), at(b, r, lo), at(b, r * top, hi), at(a, r * top, hi), N, col, k); this.quad(at(a, r * top, hi), at(b, r * top, hi), at(0, 0, hi), at(0, 0, hi), side ? [1, 0, 0] : [0, 1, 0], col, k); if (side) this.quad(at(b, r, lo), at(a, r, lo), at(0, 0, lo), at(0, 0, lo), [-1, 0, 0], col, k); } return this;
  }
  /* แผ่นนอนพื้น (หน้าหงาย) */
  flat(x, y, z, w, d, col, { yaw = 0, k = 0 } = {}) { if (typeof col === 'string') col = rgb(col); const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x + a * c + b * s, y, z - a * s + b * c]; this.quad(at(-w / 2, d / 2), at(w / 2, d / 2), at(w / 2, -d / 2), at(-w / 2, -d / 2), [0, 1, 0], col, k, [[-1, -1], [1, -1], [1, 1], [-1, 1]]); return this; }
  geo() { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); f('position', this.P, 3); f('normal', this.N, 3); f('aC', this.C, 3); f('aK', this.K, 1); f('aU', this.U, 2); return g; }
  mesh(m = solid) { return new THREE.Mesh(this.geo(), m); }
}
export { THREE, GL };

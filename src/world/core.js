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
const BUDGET = 1.7e6, LOW = .55; let q = 1; const v3 = () => ({ value: new THREE.Vector3() });
export const U = { uSun: v3(), uSky: v3(), uZen: v3(), uGnd: v3(), uFog: v3(), uDir: v3(), uNight: { value: 0 }, uWet: { value: 0 }, uT: { value: 0 }, uNear: { value: 70 }, uFar: { value: 230 }, uCut: { value: new THREE.Vector4() }, uCutZ: { value: 0 }, uShade: { value: 0 }, uNoise: { value: null }, uShadow: { value: null }, uSunM: { value: new THREE.Matrix4() } };
{ const n = 256, r = seeded(77), a = new Uint8Array(n * n * 4).map(() => r() * 256), t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.uNoise.value = t; }   // ลายจุดสุ่มสำหรับผิวถนนและคราบผนัง อ่านจากภาพเบากว่าคำนวณ
const share = o => { for (const k in U) o[k] = U[k]; return o; };
export const mat = (v, f, u = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: v, fragmentShader: f, uniforms: share({ ...u }), ...o });
export const solid = mat(GL.cityV, GL.cityF), city = mat(GL.cityV, GL.cityF, {}, { defines: { CUT: '1.2' } }), carMat = mat(GL.cityV, GL.cityF, {}, { defines: { CUT: '.25' } });   // CUT = เจาะช่องมองเห็นมอไซค์เฉพาะส่วนที่สูงเกินนี้

/* เงาเมือง: วาดความลึกจากดวงอาทิตย์เฉพาะของที่อยู่กับที่ ทำใหม่เมื่อรถขยับไกลพอ เครื่องช้าจะปิดเอง */
const SM = matchMedia('(pointer:coarse)').matches ? 1024 : 2048, HALF = 62, sunCam = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 1, 260), rt = new THREE.WebGLRenderTarget(SM, SM, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rt.depthTexture = new THREE.DepthTexture(SM, SM, THREE.UnsignedIntType); rt.depthTexture.compareFunction = THREE.LessEqualCompare; rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.LinearFilter; gl.initRenderTarget(rt); U.uShadow.value = rt.depthTexture; sunCam.layers.set(1);
const flatMat = new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.); }', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 }), BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); let sx = 1e9, sz = 0, sd = 0;
export function castSun(x, z, want) {
  const on = q > LOW + .1 ? want : 0; U.uShade.value = on; if (on < .02) { sx = 1e9; return; } const d = U.uDir.value; if (Math.hypot(x - sx, z - sz) < 14 && Math.abs(d.y - sd) < .012) return; sx = x; sz = z; sd = d.y;
  sunCam.position.set(x + d.x * 130, d.y * 130, z + d.z * 130); sunCam.lookAt(x, 0, z); sunCam.updateMatrixWorld(); U.uSunM.value.copy(BIAS).multiply(sunCam.projectionMatrix).multiply(sunCam.matrixWorldInverse); const old = scene.overrideMaterial, bg = gl.getRenderTarget(); scene.overrideMaterial = flatMat; gl.setRenderTarget(rt); gl.clear(); gl.render(scene, sunCam); gl.setRenderTarget(bg); scene.overrideMaterial = old;
}
/* ของที่วาดซ้ำแบบเดียวกัน: เรียก sight() ครั้งเดียวต่อเฟรม ได้ฟังก์ชันบอกว่าจุดนี้ (รัศมี r) อยู่หน้ากล้องและยังไม่จมหมอกไหม แล้วบอกจำนวนที่วาดด้วย some() */
export const sight = () => { const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / l, fz = -e[10] / l, lens = Math.cos(Math.min(1.5, Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.max(1, cam.aspect)) + .16)), R = U.uFar.value * .83, p = cam.position; return (x, z, r) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); return d < R && (p.y > 12 || d < 16 + r || (dx * fx + dz * fz) / d > lens - r / d * .6); }; };
export const some = (m, n) => { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; };
/* งบพิกเซลและการลดความละเอียดอัตโนมัติ (แนวเดียวกับเกมก่อน) */
let dpr = 1, was = 0, fixed = false;
export function size() { const w = innerWidth, h = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(BUDGET / (w * h))) * q; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
/* ลดความละเอียดก่อน ถ้าไม่ช่วย (เครื่องช้าเพราะโมเดล ไม่ใช่พิกเซล) คืนความชัดแล้วลดระยะที่วาดรายละเอียดแทน */
export const near = { k: 1 };
export const pace = ms => { if (fixed) return; if (was && ms > was * .88) { q = Math.min(1, q / .8); size(); was = 0; if (near.k < 1) fixed = true; near.k = .55; return; } was = 0; if (ms > 21) { if (q > LOW) { was = ms; q *= .8; size(); } else if (near.k < 1) fixed = true; else near.k = .55; } };
addEventListener('resize', size); size();

/* ---- แสงตามเวลา: [ชั่วโมง, แดด, ฟ้า, พื้น, หมอก, กลางคืน, ฟ้าด้านบน] ---- */
const DAY = [[14, '#7a6a48', '#bcc6d6', '#aaa39c', '#cfe6f5', 0, '#4f9fe4'], [16.5, '#96683a', '#b4aab4', '#9c8a82', '#f9d9ac', 0, '#6fa3dc'], [18, '#9c4c30', '#8f7ba0', '#6e5268', '#f7a487', .4, '#6566a8'], [19, '#3c2a48', '#5c5a92', '#3a3058', '#7a5a96', .85, '#2f3172'], [20, '#22274c', '#5a609e', '#38365e', '#373b74', 1, '#141a44'], [24, '#1e2348', '#545a98', '#343258', '#313568', 1, '#10153a']].map(([h, a, b, c, d, n, z]) => [h, rgb(a), rgb(b), rgb(c), rgb(d), n, rgb(z)]);
export function sky(h, rain = 0) {
  let i = 0; while (i < DAY.length - 2 && h > DAY[i + 1][0]) i++; const A = DAY[i], B = DAY[i + 1], k = clamp((h - A[0]) / (B[0] - A[0]), 0, 1);
  ['uSun', 'uSky', 'uGnd', 'uFog', 'uZen'].forEach((u, j) => { const m = j > 3 ? 6 : j + 1, c = A[m].map((v, n) => lerp(v, B[m][n], k)); if (rain) { const g = (c[0] + c[1] + c[2]) / 3; c.forEach((v, n) => { c[n] = lerp(v, g * (j ? [.86, .92, 1.02][n] : .25), rain * .7); }); } U[u].value.set(...c); });
  U.uNight.value = Math.max(lerp(A[5], B[5], k), rain * .45); U.uDir.value.set(-.55, .75 - .35 * clamp((h - 14) / 5, 0, 1), .45).normalize(); U.uFar.value = (230 - rain * 60) * Math.max(.7, near.k); const f = U.uFog.value; gl.setClearColor(new THREE.Color(f.x, f.y, f.z));
}

/* ---- ปั้นโมเดล: เขียน vertex ลงอาร์เรย์เดียว ---- */
export class Kit {
  constructor() { this.P = []; this.N = []; this.C = []; this.K = []; this.U = []; this.I = []; }
  quad(a, b, c, d, n, col, k = 0, u = [[0, 0], [1, 0], [1, 1], [0, 1]]) { const i = this.K.length, [x, y, z] = n, [r, g, h] = col; this.P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]); this.N.push(x, y, z, x, y, z, x, y, z, x, y, z); this.C.push(r, g, h, r, g, h, r, g, h, r, g, h); this.K.push(k, k, k, k); this.U.push(u[0][0], u[0][1], u[1][0], u[1][1], u[2][0], u[2][1], u[3][0], u[3][1]); this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); }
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
  geo() { const g = new THREE.BufferGeometry(), f = (n, T, m, a, s) => { const o = new T(a.length); for (let i = 0; i < o.length; i++) o[i] = m > 1 ? Math.round(Math.min(1, Math.max(-1, a[i])) * m) : a[i]; g.setAttribute(n, new THREE.BufferAttribute(o, s, m > 1)); }; f('position', Float32Array, 1, this.P, 3); f('normal', Int16Array, 32767, this.N, 3); f('aC', Uint8Array, 255, this.C, 3); f('aK', Uint8Array, 1, this.K, 1); f('aU', Float32Array, 1, this.U, 2); g.setIndex(new THREE.BufferAttribute(new (this.K.length > 65535 ? Uint32Array : Uint16Array)(this.I), 1)); return g; }   // เก็บแบบย่อ ลดหน่วยความจำราวหนึ่งในสาม
  drop() { this.P = this.N = this.C = this.K = this.U = this.I = null; }
  mesh(m = solid) { return new THREE.Mesh(this.geo(), m); }
}
export { THREE, GL };

/* ละอองเล็กๆ: น้ำกระเซ็น ควันรถ ฝุ่น และสะเก็ดตอนชน ใช้จุดชุดเดียวหมุนเวียน */
import { THREE, U } from './core.js';
const N = 140, K = { splash: ['#cfe4f2', .42, .085, 15, .6], smoke: ['#6b6f80', 1.5, .5, -1.6, .42], dust: ['#c9b79c', .8, .34, 1.5, .5], spark: ['#ffd98a', .4, .13, 13, 1] };   // สี อายุ ขนาด แรงถ่วง ความทึบ
const L = Array.from({ length: N }, () => ({ t: 0, life: 1, x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, k: K.dust })), at = new Float32Array(N * 3), col = new Float32Array(N * 4), siz = new Float32Array(N), g = new THREE.BufferGeometry(); let i = 0, live = false;
g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 4)); g.setAttribute('aS', new THREE.BufferAttribute(siz, 1));
const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 600 }, uNight: U.uNight }, vertexShader: 'attribute vec4 aCol; attribute float aS; uniform float uH; varying vec4 vC; void main() { vec4 p = viewMatrix * vec4(position, 1.); vC = aCol; gl_Position = projectionMatrix * p; gl_PointSize = min(64., aS * uH * projectionMatrix[1][1] / max(.5, -p.z)); }', fragmentShader: 'precision mediump float; varying vec4 vC; uniform float uNight; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb * (1. - uNight * .35), vC.a * (1. - smoothstep(.35, 1., d))); }' });
export const puffs = new THREE.Points(g, m); puffs.frustumCulled = false; puffs.renderOrder = 4; puffs.visible = false;
const C = new THREE.Color();
/* พ่น n จุดจาก (x,y,z) กระจายด้วยแรง f */
export function puff(kind, x, y, z, n, f = 2, vx = 0, vz = 0) { const k = K[kind]; for (; n > 0; n--) { const p = L[i = (i + 1) % N], a = Math.random() * 6.28, r = Math.random() * f; Object.assign(p, { k, t: 0, life: k[1] * (.6 + Math.random() * .6), x, y, z, vx: Math.cos(a) * r + vx, vz: Math.sin(a) * r + vz, vy: k[3] > 9 ? 1.5 + Math.random() * f * .9 : .4 + Math.random() * .7 }); } live = true; }
export function step(dt, h) {
  if (!live) return; live = false; m.uniforms.uH.value = h / 2;
  for (let j = 0; j < N; j++) { const p = L[j], q = p.t += dt; if (q >= p.life) { siz[j] = 0; col[j * 4 + 3] = 0; continue; } live = true; const u = q / p.life; p.vy -= p.k[3] * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y = Math.max(.25, p.y + p.vy * dt); at[j * 3] = p.x; at[j * 3 + 1] = p.y; at[j * 3 + 2] = p.z; C.set(p.k[0]); col[j * 4] = C.r; col[j * 4 + 1] = C.g; col[j * 4 + 2] = C.b; col[j * 4 + 3] = p.k[4] * (1 - u); siz[j] = p.k[2] * (1 + u * (p.k[3] > 9 ? .3 : 2.4)) * 2; }
  for (const a of ['position', 'aCol', 'aS']) g.attributes[a].needsUpdate = true; puffs.visible = live;
}

/* ประกอบฉากของหนึ่งกะ: เมือง รถ มอไซค์ กล้อง ลูกศรนำทาง จุดหมาย ฝน */
import { THREE, GL, U, gl, scene, cam, Kit, mat, solid, rgb, sky, damp, wrap, clamp, calm, size, $ } from './core.js';
import { buildCity, barriers } from './city.js';
import { makeBike } from './bike.js';
import { makeTraffic } from './traffic.js';
import { buildPlaces, makeLife } from './life.js';
import { save } from '../save.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0), A = new THREE.Vector3();
let places = null, life = null, city = null, dyn = null, bike = null, traffic = null, yaw = 0, dist = 1, shake = 0, wet = 0, orbit = 0;
/* ลูกศรบนถนน */
const chev = (() => { const k = new Kit(), c = rgb('#ffffff'); for (const s of [-1, 1]) k.quad([0, 0, -1], [s * .8, 0, .1], [s * .8, 0, .75], [0, 0, -.35], [0, 1, 0], c, 7); const g = k.geo(), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ ...solidLike(), side: THREE.DoubleSide }), 16); m.frustumCulled = false; for (let i = 0; i < 16; i++) m.setColorAt(i, new THREE.Color().setRGB(.55, .68, 1)); m.renderOrder = 1; return m; })();
function solidLike() { return { vertexShader: solid.vertexShader, fragmentShader: solid.fragmentShader, uniforms: solid.uniforms }; }
/* เสาแสงที่จุดหมาย */
const beam = (() => { const k = new Kit(), c = [1, 1, 1], R = 3.4; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, b = (i + 1) / 16 * 6.2832, p = (t, r, y) => [Math.cos(t) * r, y, Math.sin(t) * r]; k.quad(p(a, R, 0), p(b, R, 0), p(b, R, 11), p(a, R, 11), [0, 1, 0], c, 0, [[0, 0], [0, 0], [0, 1], [0, 1]]); k.quad([0, .05, 0], p(a, R, .05), p(b, R, .05), [0, .05, 0], [0, 1, 0], c, 0, [[0, -.001], [0, -1], [0, -1], [0, -.001]]); } const m = new THREE.Mesh(k.geo(), new THREE.ShaderMaterial({ vertexShader: GL.glowV, fragmentShader: GL.beamF, uniforms: { uT: U.uT, uCol: { value: new THREE.Vector3(1, .8, .3) }, uAmt: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 3; return m; })();
const pin = (() => { const k = new Kit(); k.tube(0, 0, 0, .05, 1.1, '#ffffff', { n: 4, top: 14, k: 7 }); k.tube(0, 1.1, 0, .7, .5, '#ffffff', { n: 4, top: .1, k: 7 }); const m = new THREE.InstancedMesh(k.geo(), solid, 12); m.frustumCulled = false; for (let i = 0; i < 12; i++) m.setColorAt(i, new THREE.Color().setRGB(...rgb(i > 10 ? '#ff8fb0' : i > 6 ? '#ff9a4c' : i ? '#3fd6b0' : '#ffc94a'))); return m; })();
const lamp = (() => { const k = new Kit(); k.flat(0, .3, -7, 7, 15, '#ffe2a6'); k.flat(0, .3, -4, 3.4, 8, '#ffe2a6'); const m = k.mesh(mat(GL.glowV, GL.glowF, { uAmt: { value: 0 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.renderOrder = 2; return m; })();
const rain = (() => { const n = 420, g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), a = new Float32Array(n * 8); for (let i = 0; i < n; i++) { p[i * 6 + 4] = 1; const r = [Math.random() * 60, Math.random() * 30, Math.random() * 60, Math.random()]; a.set(r, i * 8); a.set(r, i * 8 + 4); } g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4)); const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ vertexShader: GL.rainV, fragmentShader: GL.rainF, uniforms: { uT: U.uT, uAt: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 5; return m; })();
scene.add(chev, beam, pin, lamp, rain);
/* ท้องฟ้า: สามเหลี่ยมใบเดียวเต็มจอ */
const dome = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const m = new THREE.Mesh(g, mat(GL.skyV, GL.skyF, { uInv: { value: new THREE.Matrix4() } }, { depthWrite: false })); m.frustumCulled = false; m.renderOrder = 1; return m; })(); scene.add(dome);
/* มุมกล้อง: สูง ห่าง มองล่วงหน้า ความสูงที่มอง เลนส์ / tall = ตัวคูณระยะเมื่อจอตั้ง */
const VIEW = { near: { h: 4.9, r: 9.6, ahead: 9, look: 2, fov: 52, tall: 1.08 }, high: { h: 27, r: 19, ahead: 6.5, look: 1, fov: 45, tall: 1.06 }, menu: { h: 6.2, r: 13, ahead: 4, look: 3, fov: 50, tall: 1.15 }, clip: { h: 4.6, r: 10.5, ahead: 9, look: 2.6, fov: 54, tall: 1 } }; let room = 12, up = 0;
/* ระยะถอยกล้องได้ไกลสุดก่อนชนตึก */
function clear(b, a, r) { const sx = Math.sin(a), sz = Math.cos(a); for (let d = 3; d <= r + 1.5; d += .7) for (const o of [-.9, .9]) if (city.solidAt(b.x + sx * d + sz * o, b.z + sz * d - sx * o)) return Math.max(4, d - 1.6); return r; }

export function mount(S) {   // เมืองสร้างครั้งเดียว ที่เหลือเปลี่ยนตามกะ
  if (!city) { city = buildCity(S.roads); scene.add(city.group); places = buildPlaces(S.roads); scene.add(places.group); bike = makeBike(); scene.add(bike.group); }
  if (dyn) { scene.remove(dyn); dyn.traverse(o => { if (o.geometry) o.geometry.dispose(); o.material?.uniforms?.uMap?.value.dispose(); }); } dyn = new THREE.Group(); traffic = makeTraffic(S.cars, S.roads); life = makeLife(S); dyn.add(traffic.group, life.group); const b = barriers(S.roads); if (b) dyn.add(b); scene.add(dyn); yaw = S.bike.yaw; wet = S.fx.rain ? 1 : 0; dist = 1;
}
export const wear = list => bike.wear(list), critter = k => life[k]();   // ของแต่งรถ และหมา/นกในมุมลับ
export const bump = f => { shake = calm ? 0 : Math.min(1, f / 14); };
/* mode: 'play' ตามหลัง, 'menu' ลอยวนรอบ, 'over' หลังใบสรุป, 'clip' ต่ำและใกล้, 'shot' ถ่ายรูป */
export function frame(S, dt, mode = 'play') {
  const b = S.bike, over = mode === 'over', menu = mode === 'menu' || over, clip = mode === 'clip' || mode === 'shot'; U.uT.value += dt; wet = damp(wet, S.fx.rain ? 1 : 0, .8, dt); sky(S.hour, wet); U.uWet.value = wet;
  const y = bike.set(b, S.job, dt); traffic.tick(S.cars, b, y); life.tick(dt, U.uT.value); city.tick(); places.tick(); lamp.position.set(b.x, y, b.z); lamp.rotation.y = b.yaw; lamp.material.uniforms.uAmt.value = U.uNight.value * .55;
  rain.visible = wet > .05; rain.material.uniforms.uAt.value.set(b.x, 0, b.z);
  /* กล้องหมุนตามรถอย่างนุ่มนวล */
  const tall = cam.aspect < 1, high = mode === 'play' && save.view === 'high', fast = Math.min(1, Math.abs(b.v) / 29), back = b.v < -.5 ? 0 : 1; yaw += wrap(b.yaw - yaw) * (1 - Math.exp(-(high ? 2.2 + Math.min(2, Math.abs(b.v) * .1) : 3.4) * dt)) * back; if (menu && !calm) orbit = Math.sin(U.uT.value * .12) * .55; dist = damp(dist, 1 + fast * .28, 1.6, dt);
  const V = high ? VIEW.high : menu ? VIEW.menu : clip ? VIEW.clip : VIEW.near, D = dist * (tall ? V.tall : 1), a = yaw + (menu ? orbit : 0), ahead = V.ahead, look = V.look; let h = V.h * D, r = V.r * D;
  const fov = (tall ? V.fov + 9 : V.fov) + (high || calm ? 0 : fast * 7); if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); }
  if (!high) { const hit = clear(b, a, r); room = hit < room ? damp(room, hit, 14, dt) : damp(room, hit, 2.5, dt); if (dt === 0 || room > r) room = Math.min(hit, r); h += (1 - room / r) * 3; r = room; }
  shake = Math.max(0, shake - dt * 2.4); const sx = shake ? Math.sin(U.uT.value * 71) * shake * .7 : 0, fx = -Math.sin(a), fz = -Math.cos(a); cam.position.set(b.x - fx * r + sx, y + h + sx * .5, b.z - fz * r); A.set(b.x + fx * ahead, y + look, b.z + fz * ahead); cam.lookAt(A); up = damp(up, tall && mode === 'play' && !high && (S.offer || !$('say').hidden) ? .2 : 0, 5, dt); const lift = mode === 'shot' ? .24 : over && tall ? .4 : up > .002 ? up : 0;   // จอตั้ง: ยกภาพขึ้นไม่ให้การ์ดงานบังมอไซค์
  if (lift) cam.setViewOffset(100 * cam.aspect, 100, 0, lift * 100, 100 * cam.aspect, 100); else if (menu && !tall) cam.setViewOffset(100 * cam.aspect, 100, -20 * cam.aspect, 0, 100 * cam.aspect, 100); else if (cam.view?.enabled) cam.clearViewOffset();
  /* ช่องมองทะลุตึกที่บังมอไซค์ */
  cam.updateMatrixWorld(); P.set(b.x, y + 1, b.z).applyMatrix4(cam.matrixWorldInverse); U.uCutZ.value = -P.z - (high ? 3 : 1.6); P.set(b.x, y + 1, b.z).project(cam); const w = gl.domElement.width, H = gl.domElement.height; U.uCut.value.set((P.x * .5 + .5) * w, (P.y * .5 + .5) * H, Math.min(w, H) * (high ? tall ? .5 : .34 : .26), 0);
  dome.material.uniforms.uInv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  /* เส้นทาง */
  const pts = S.nav?.pts, show = pts && !S.demo && !S.free; let n = 0; if (show) { let skip = 7, total = 0; for (let i = 0; i < pts.length - 1 && n < 16; i++) { const p = pts[i], q = pts[i + 1], L = Math.hypot(q.x - p.x, q.z - p.z); if (L < .1) continue; const r = Math.atan2(-(q.x - p.x), -(q.z - p.z)); for (; skip < L && n < 16; skip += 5.5) { const k = skip / L, left = S.nav.len - total - skip, o = Math.min(p.y > 1 || q.y > 1 ? 1.5 : 3, Math.max(0, left - 6) * .3, skip * .5 + (i ? 0 : 3), i < pts.length - 2 ? Math.max(0, L - skip) * .5 : 9), x = p.x + (q.x - p.x) * k + (q.z - p.z) / L * o, z = p.z + (q.z - p.z) * k - (q.x - p.x) / L * o, e = S.roads.locate(x, z, p.y + (q.y - p.y) * k); if (Math.hypot(x - cam.position.x, z - cam.position.z) < 9) continue; chev.setMatrixAt(n++, M.compose(P.set(x, e.y + .34, z), Q.setFromAxisAngle(UP, r), ONE)); } skip -= L; total += L; } } for (; n < 16; n++) chev.setMatrixAt(n, HIDE); chev.instanceMatrix.needsUpdate = true; chev.visible = !!show;
  const g = S.demo ? null : S.target; beam.visible = !!g; if (g) { beam.position.set(g.x, .3, g.z); beam.material.uniforms.uCol.value.set(...(S.job.stage === 'pick' ? [1, .79, .29] : [.95, .36, .48])); } const t = U.uT.value, spin = Q.setFromAxisAngle(UP, t * 1.5); pin.setMatrixAt(0, g ? M.compose(P.set(g.x, 6 + Math.sin(t * 3) * .5, g.z), spin, A.set(1.7, 1.7, 1.7)) : HIDE); const hid = S.demo ? null : S.finds.left.find(f => Math.hypot(f.x - b.x, f.z - b.z) < 30 && Math.abs(f.y - b.y) < 4); pin.setMatrixAt(11, hid ? M.compose(P.set(hid.x, hid.y + 3.4 + Math.sin(t * 4) * .3, hid.z), spin, ONE) : HIDE); [...S.jobs.rest, ...S.pumps].forEach((q, i) => pin.setMatrixAt(i + 1, S.demo ? HIDE : M.compose(P.set(q.x, 3.6 + Math.sin(t * 2 + i) * .25, q.z), spin, ONE))); pin.instanceMatrix.needsUpdate = true;
  gl.render(scene, cam);
}
/* ถ่ายฉากเป็นภาพ 9:16 แล้วคัดลอกทันที */
export function shot(S) { gl.setPixelRatio(1); gl.setSize(1080, 1920, false); cam.aspect = 9 / 16; cam.updateProjectionMatrix(); frame(S, 0, 'shot'); const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; c.getContext('2d').drawImage(gl.domElement, 0, 0); cam.clearViewOffset(); size(); return c; }
export const info = () => gl.info.render;
/* มุมลูกศรบนจอ: ไปทางไหนเมื่อเทียบกับกล้อง */
export function heading(S) { const p = S.nav?.pts; if (!p || p.length < 2) return 0; const b = S.bike; let need = 13, x = b.x, z = b.z, q = p[p.length - 1]; for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i].x - x, p[i].z - z); if (L >= need) { q = { x: x + (p[i].x - x) * need / L, z: z + (p[i].z - z) * need / L }; break; } need -= L; x = p[i].x; z = p[i].z; } return -wrap(Math.atan2(-(q.x - b.x), -(q.z - b.z)) - yaw); }

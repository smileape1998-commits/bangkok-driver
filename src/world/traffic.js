/* วาดรถในถนนและไฟแดง: รถแบบเดียวกันวาดครั้งเดียว */
import { THREE, GL, U, Kit, solid, carMat, cam, mat, rgb, sight, some } from './core.js';
import { Clay } from './clay.js';
import { CARS, LAMPS, man } from './models.js';
import { has, stamp } from './kit3d.js';
import { ready } from './folk.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), PO = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), SC = new THREE.Vector3(), COL = new THREE.Color();
const DK = '#2a2d3e';
const TINT = { taxi: ['#f07ab0', '#45b56b', '#ffb53a', '#5aa9e8'], sedan: ['#f4f5f8', '#aab2c4', '#3c4258', '#c9444a', '#6b8fc0'], tuktuk: ['#2f6fd8', '#3a9f6a', '#8a4fd0'], pickup: ['#e8eaf0', '#6a7488', '#a33d3d', '#3f7a6a'], bus: ['#e8604a', '#4a8fd8', '#e8a03a'], moto: ['#d9434a', '#f4f5f8', '#3f7fd6', '#3c4258', '#ff8a3a', '#2f8f7a'] };
export function makeTraffic(cars, roads) {
  const group = new THREE.Group(), sets = {}; for (const kind of Object.keys(CARS)) { const list = cars.list.filter(c => c.kind === kind), k = new Clay(); CARS[kind](k); const m = new THREE.InstancedMesh(k.geo(), carMat, list.length); m.frustumCulled = false; for (const c of list) c.paint = new THREE.Color().setRGB(...rgb(TINT[kind][c.i % TINT[kind].length])); list.forEach((c, i) => m.setColorAt(i, c.paint)); sets[kind] = { m, list }; group.add(m); }
  const sh = new Kit(); sh.flat(0, 0, 0, 2, 2, '#10121f'); const shadow = new THREE.InstancedMesh(sh.geo(), mat(GL.glowV, GL.glowF, { uAmt: { value: .85 } }, { transparent: true, depthWrite: false }), cars.list.length + 1); shadow.frustumCulled = false; shadow.renderOrder = 1; group.add(shadow);
  /* ไฟท้ายตอนเบรก ไฟเลี้ยว และแสงไฟหน้าตอนกลางคืน */
  const n = cars.list.length, lite = (c, w, h) => { const k = new Clay(); k.blob(0, 0, 0, w, h, .16, c, { n: 8, m: 4, e: 3, k: 4 }); const m = new THREE.InstancedMesh(k.geo(), solid, n * (c === '#ff2a2a' ? 2 : 4)); m.frustumCulled = false; group.add(m); return m; }, brake = lite('#ff2a2a', .36, .24), blink = lite('#ffa51f', .2, .16);
  const hk = new Kit(); hk.flat(0, 0, -.5, 1, 1, '#ffe9c0'); const head = new THREE.InstancedMesh(hk.geo(), mat(GL.glowV, GL.glowF, { uAmt: { value: 0 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), n); head.frustumCulled = false; head.renderOrder = 2; group.add(head);
  /* รถเสีย: เปิดฝากระโปรง สามเหลี่ยมเตือน กิ่งไม้ และเจ้าของยืนเกาหัว */
  if (cars.stall) { const c = cars.stall, k = new Clay(); k.put({ x: c.x, y: .18, z: c.z, yaw: c.yaw }, k => { if (has('cars')) return stamp(k, 'cars', 'stall', m => m === '#ffffff/9' ? [TINT[c.kind][c.i % TINT[c.kind].length], 8] : null);
    k.blob(0, 1.62, -1.98, 1.84, .07, 1.3, '#e8eaf0', { n: 10, m: 4, e: 5, k: 8, pitch: 1.02 }); k.path([[.7, 1.1, -2.3], [.7, 1.9, -2.2]], .02, '#8d8f99', { n: 4 }); k.blob(0, 1.14, -2, 1.5, .1, 1.1, '#2a2d3e', { n: 8, m: 4, e: 4 });
    const tri = [[-.42, .1, 4.6], [.42, .1, 4.6], [0, .86, 4.6]]; for (let i = 0; i < 3; i++) k.limb(tri[i], tri[(i + 1) % 3], .06, .06, '#ff4a2a', { n: 6, k: 4 }); k.blob(0, .04, 4.6, .7, .08, .3, DK, { n: 8, m: 3, e: 4 });
    for (const i of [0, 1, 2]) { const x = (i - 1) * .3, z = 6.4 + i * .3, h = 1.1 + i * .2; k.path([[x, 0, z], [x + .06, h, z]], .035, '#7a5a48', { n: 5 }); for (const [a, y, r] of [[-.14, .75, .4], [.18, 1, .44], [0, 1.25, .4]]) k.blob(x + a, y + i * .2, z + a * .6, r, r * .8, r, i % 2 ? '#6aa04a' : '#5f9e5a', { n: 7, m: 4, e: 2 }); }
  }); if (!ready()) man(k, c.x - 1.8 * Math.cos(c.yaw) - 2.6 * Math.sin(c.yaw), .15, c.z + 1.8 * Math.sin(c.yaw) - 2.6 * Math.cos(c.yaw), c.yaw + .7, { shirt: '#ffc94a', grip: true }); group.add(k.mesh(solid)); }
  /* ไฟจราจร: ดวงกลมบนเสาข้างเส้นหยุด */
  const poles = [], pk = new Clay(), pole = new Clay(), G3 = has('cars'); if (G3) stamp(pole, 'cars', 'signal'); else { pole.tube(0, 0, 0, .14, 4.4, '#565c70', { n: 5 }); pole.box(0, 3.5, 0, .8, 1.1, .8, DK); } for (const n of Object.values(roads.nodes)) { const E = n.adj.filter(e => e.kind === 'main'); if (E.length < 3) continue; for (const e of E) { const at = e.a === n, q = roads.at(e, at ? 12.5 : e.len - 12.5, (at ? 1 : -1) * (e.w + 1.2)); if (roads.edges.some(o => o !== e && o.kind !== 'fly' && roads.near(o, q.x, q.z).d < o.w + .3)) continue; if (roads.map.cameras.includes(n.id)) { pk.box(q.x, 4.7, q.z, .7, .6, 1, '#2f6fe8', { yaw: Math.atan2(e.dx, e.dz) }); pk.box(q.x, 4.8, q.z, .4, .4, 1.1, '#f4f5f8', { yaw: Math.atan2(e.dx, e.dz) }); pk.box(q.x, 5.3, q.z, .22, .16, .22, '#ff3a3a', { k: 4 }); } poles.push({ n, e, x: q.x, z: q.z, len: 1, on: true, turn: G3 ? Math.atan2(e.dx, e.dz) : 0 }); } } group.add(pk.mesh(solid)); const posts = new THREE.InstancedMesh(pole.geo(), solid, poles.length); posts.frustumCulled = false; group.add(posts);
  const bk = new Clay(); if (G3) for (let i = 0; i < 4; i++) bk.put({ yaw: i * Math.PI / 2 }, k => k.path([[0, 0, .3], [0, 0, .4], [0, 0, .43]], [.23, .23, .15], '#ffffff', { n: 10, k: 7 })); else bk.box(0, 0, 0, .86, .5, .86, '#ffffff', { k: 7, roof: '#ffffff', rk: 7 }); const bulbs = new THREE.InstancedMesh(bk.geo(), solid, poles.length); bulbs.frustumCulled = false; bulbs.setColorAt(0, COL.setRGB(1, .2, .2)); group.add(bulbs);
  return { group, tick(cars, b, by, time = 0) {
    const on = time * 1.6 % 1 < .55, night = U.uNight.value; head.material.uniforms.uAmt.value = night * .42;
    /* วาดเฉพาะคันที่อยู่หน้ากล้องและยังไม่จมหมอก ซ่อนคันที่จ่อกล้อง */
    const see = sight(), seen = c => c.on && !c.veil && !(cam.position.y < 12 && Math.hypot(c.x - cam.position.x, c.z - cam.position.z) < c.len / 2 + 2.2) && see(c.x, c.z, c.len);
    for (const { m, list } of Object.values(sets)) { let n = 0; for (const c of list) if (c.seen = seen(c)) { m.setColorAt(n, c.paint); m.setMatrixAt(n++, M.compose(PO.set(c.x, .18, c.z), Q.setFromAxisAngle(UP, c.yaw), ONE)); } some(m, n); }
    let nb = 0, nk = 0, nh = 0, ns = 0, np = 0;
    for (const c of cars.list) if (c.on) { const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), put = (m, k, a, y, z) => m.setMatrixAt(k, M.compose(PO.set(c.x + a * cs + z * sn, y, c.z - a * sn + z * cs), Q, ONE)), [w, y0, back, front] = LAMPS[c.kind], y = y0 + .18; Q.setFromAxisAngle(UP, c.yaw);
      if (c.seen) for (const e of [-1, 1]) { if (c.slow && !c.broken) put(brake, nb++, c.moto ? e * .04 : e * w, y, back); if (on && (c.sig === 2 || c.sig === e)) for (const z of [front + .1, back - .02]) put(blink, nk++, e * (c.moto ? .2 : w + .22), y - (c.moto ? .04 : .02), z); }
      if (night > .2 && !c.broken) head.setMatrixAt(nh++, M.compose(PO.set(c.x - sn * (c.len / 2 - 1), .27, c.z - cs * (c.len / 2 - 1)), Q, SC.set(c.moto ? 3 : 5.4, 1, 12)));
      shadow.setMatrixAt(ns++, M.compose(PO.set(c.x, .24, c.z), Q, SC.set(c.wid * .85, 1, c.len * .72))); }
    shadow.setMatrixAt(ns++, M.compose(PO.set(b.x, by + .26, b.z), Q.setFromAxisAngle(UP, b.yaw), SC.set(.85, 1, 1.7))); some(brake, nb); some(blink, nk); some(head, nh); some(shadow, ns);
    for (const p of poles) if (seen(p)) { posts.setMatrixAt(np, M.makeRotationY(p.turn).setPosition(p.x, 0, p.z)); bulbs.setMatrixAt(np, M.setPosition(p.x, 3.9, p.z)); bulbs.setColorAt(np++, cars.light(p.n, p.e) === 'g' ? COL.setRGB(.2, .95, .5) : COL.setRGB(1, .24, .22)); } some(posts, np); some(bulbs, np);
  } };
}

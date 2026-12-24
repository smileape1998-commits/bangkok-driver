/* มอเตอร์ไซค์ คนขับ คนซ้อน กล่องอาหาร (หันหน้าไปทาง -z) */
import { THREE, GL, Kit, solid, mat, damp } from './core.js';
const S = 1.42;
function body({ paint, trim, shirt, pants, hat, back }) {
  const k = new Kit(), dk = '#2a2d3e'; for (const z of [-.82, .82]) { k.tube(0, .36, z, .36, .16, dk, { n: 10, side: true }); k.tube(0, .36, z, .17, .19, '#c4c9d8', { n: 8, side: true }); }
  k.box(0, .42, .12, .34, .34, 1.1, paint); k.box(0, .74, .42, .36, .16, .95, dk, { top: .9 }); k.box(0, .5, -.62, .3, .62, .22, paint, { top: .8 }); k.box(0, .46, -.28, .44, .1, .42, trim); k.box(0, 1.06, -.66, .82, .07, .08, dk); k.box(0, .98, -.76, .3, .2, .12, '#fff3cc', { k: 4 }); k.box(0, .72, .96, .24, .12, .08, '#ff4a4a', { k: 6 }); k.box(.26, .34, .5, .12, .14, .7, '#c4c9d8');
  for (const x of [-.42, .42]) k.box(x, 1.12, -.6, .16, .14, .04, '#c4c9d8');
  /* คนขับ เสื้อแอปสีน้ำเงิน */
  const skin = '#d9a27a'; k.box(0, .84, .12, .4, .66, .3, shirt, { top: 1.12 }); k.box(0, 1.02, .275, .36, .3, .03, '#ffffff'); k.box(0, 1.1, .3, .22, .1, .02, back); for (const s of [-1, 1]) { k.box(s * .3, 1.12, -.2, .13, .13, .7, shirt); k.box(s * .34, 1.1, -.56, .13, .12, .16, skin); k.box(s * .2, .7, -.12, .17, .17, .56, pants); k.box(s * .22, .46, -.36, .15, .36, .17, pants); k.box(s * .22, .4, -.42, .16, .1, .3, '#f4f5f8'); }
  k.tube(0, 1.52, .08, .25, .2, hat, { n: 12, top: 1.06 }); k.tube(0, 1.72, .08, .265, .2, hat, { n: 12, top: .55 }); k.box(0, 1.55, -.13, .36, .16, .1, dk); return k.mesh(solid);
}
function rider(top, hair) { const k = new Kit(); k.box(0, .9, .68, .38, .6, .28, top, { top: 1.1 }); for (const s of [-1, 1]) { k.box(s * .26, 1.12, .48, .12, .12, .46, top); k.box(s * .22, .74, .42, .16, .16, .5, '#4a4f66'); } k.tube(0, 1.5, .68, .2, .26, '#e0ad88', { n: 8 }); k.tube(0, 1.6, .7, .24, .22, hair, { n: 8, top: .6 }); return k.mesh(solid); }
function crate() { const k = new Kit(); k.box(0, .92, .78, .72, .66, .66, '#2f4bd8', { roof: '#4a66ee' }); k.box(0, 1.1, 1.12, .5, .26, .02, '#ffffff'); k.box(0, 1.18, 1.135, .3, .1, .02, '#f25c7a'); return k.mesh(solid); }
/* ของแต่งจากมุมลับ: เป็ดบนหมวก พวงมาลัยหน้ารถ และหมวกทองเมื่อเจอครบ */
const GEAR = {
  duck(k) { k.box(0, 1.9, .06, .36, .17, .24, '#ffe14a', { top: .8 }); k.box(-.2, 2, .06, .1, .12, .14, '#ffe14a', { top: .5 }); k.box(.13, 2.05, .06, .2, .2, .2, '#ffe14a', { top: .85 }); k.box(.27, 2.1, .06, .12, .06, .14, '#f0642c'); k.box(.17, 2.16, .165, .05, .05, .02, '#2a2d3e'); k.box(-.03, 1.96, .185, .18, .08, .03, '#f5b92a'); },
  garland(k) { for (let i = 0; i < 9; i++) { const a = i / 8 * 3.14; k.tube(Math.cos(a) * .17, 1 - Math.sin(a) * .26, -.86, .05, .07, i === 4 ? '#ffc94a' : '#ffffff', { n: 5 }); } k.box(0, .52, -.86, .05, .2, .05, '#d8463f'); },
  coat(k) { const c = '#ffd23a'; k.box(0, .8, .14, .54, .74, .4, c, { top: 1 }); k.box(0, .62, .3, .8, .3, .5, c, { top: .72 }); for (const s of [-1, 1]) { k.box(s * .31, 1.1, -.18, .19, .19, .66, c); k.box(s * .21, .67, -.12, .22, .22, .52, '#f0bf2a'); } k.tube(0, 1.42, .1, .3, .16, c, { n: 9, top: .8 }); },
  pipe(k) { k.tube(.3, .42, .72, .12, .1, '#5c5e6a', { n: 8, side: true }); k.box(.32, .36, .62, .19, .2, .86, '#e8ecf6'); k.box(.32, .4, 1.06, .13, .12, .06, '#2a2d3e'); k.box(.32, .57, .5, .1, .03, .5, '#f25c7a'); },
  guard(k) { for (const s of [-1, 1]) { k.box(s * .33, .34, -.42, .07, .5, .07, '#ffc94a'); k.box(s * .24, .8, -.42, .24, .07, .07, '#ffc94a'); k.box(s * .24, .34, -.42, .24, .07, .07, '#ffc94a'); } },
  seat(k) { k.box(0, .84, .5, .42, .1, .92, '#8a4a3c', { roof: '#b5654f' }); },
  tyre(k) { for (const z of [-.82, .82]) k.tube(0, .36, z, .3, .175, '#f4f5f8', { n: 12, side: true }); },
  gold(k) { k.tube(0, 1.51, .08, .262, .22, '#ffcf3a', { n: 12, top: 1.06, k: 2 }); k.tube(0, 1.73, .08, .278, .21, '#ffe27a', { n: 12, top: .55, k: 2 }); }
};
const ME = { paint: '#f25c7a', trim: '#c93f5c', shirt: '#2f4bd8', pants: '#39405c', hat: '#ffc94a', back: '#f25c7a' }, COP = { paint: '#f4f5f8', trim: '#4a5a78', shirt: '#4a5a48', pants: '#39422f', hat: '#f4f5f8', back: '#2a2d3e' };
export function makeBike({ cop = false } = {}) {
  const g = new THREE.Group(), tilt = new THREE.Group(); tilt.scale.setScalar(S); g.add(tilt); tilt.add(body(cop ? COP : ME)); const add = f => { const k = new Kit(); f(k); const m = k.mesh(solid); tilt.add(m); return m; }; let lean = 0, y = 0, hop = 0, up = 0, owned = [];
  const pass = cop ? null : rider('#ffc94a', '#4a3428'), box = cop ? null : crate(), gear = cop ? {} : Object.fromEntries(Object.entries(GEAR).map(([n, f]) => [n, add(f)])); if (pass) tilt.add(pass, box); for (const n in gear) gear[n].visible = false;
  const lamps = cop ? ['#ff3a3a', '#3a6cff'].map((c, i) => add(k => k.box(i ? .22 : -.22, 1.22, .98, .26, .2, .16, c, { k: 4 }))) : []; if (cop) add(k => { for (const s of [-1, 1]) k.box(s * .36, .5, .74, .26, .44, .6, '#f4f5f8'); k.box(0, 1.14, .98, .06, .1, .06, '#2a2d3e'); k.box(0, .7, .96, .05, .5, .05, '#2a2d3e'); });
  const halo = cop ? (() => { const k = new Kit(); k.flat(0, .3, 0, 13, 13, '#ffffff'); const m = k.mesh(mat(GL.glowV, GL.siren, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.renderOrder = 2; g.add(m); return m; })() : null;
  return { group: g, wear(list) { owned = list; for (const n in gear) gear[n].visible = list.includes(n) && n !== 'coat'; }, raincoat(on) { if (gear.coat) gear.coat.visible = on && owned.includes('coat'); }, jolt(f) { up = Math.min(3.4, f * .2); }, siren(on, t) { const k = Math.floor(t * 5) % 2; lamps[0].visible = !on || !!k; lamps[1].visible = !on || !k; halo.visible = on; }, set(b, job, dt) { if (pass) { pass.visible = job?.stage === 'trip' && job.type === 'person'; box.visible = job?.type === 'food'; } y = Math.abs(b.y - y) > 4 ? b.y : damp(y, b.y, 14, dt); up -= 22 * dt; hop = Math.max(0, hop + up * dt); if (!hop) up = 0; g.position.set(b.x, y + .2 + hop, b.z); g.rotation.y = b.yaw; lean = damp(lean, b.steer * Math.min(1, Math.abs(b.v) / 12) * .42, 9, dt); tilt.rotation.z = lean + (b.drift || 0) * .5; tilt.rotation.x = hop * .5 - .05 * Math.min(1, b.hold * 3) * Math.min(1, b.v / 5); return y; } };
}

/* มอเตอร์ไซค์ คนขับ คนซ้อน กล่องอาหาร (หันหน้าไปทาง -z) */
import { THREE, Kit, solid, damp } from './core.js';
const S = 1.65;
function body() {
  const k = new Kit(), dk = '#2a2d3e'; for (const z of [-.82, .82]) { k.tube(0, .36, z, .36, .16, dk, { n: 10, side: true }); k.tube(0, .36, z, .17, .19, '#c4c9d8', { n: 8, side: true }); }
  k.box(0, .42, .12, .34, .34, 1.1, '#f25c7a'); k.box(0, .74, .42, .36, .16, .95, dk, { top: .9 }); k.box(0, .5, -.62, .3, .62, .22, '#f25c7a', { top: .8 }); k.box(0, .46, -.28, .44, .1, .42, '#c93f5c'); k.box(0, 1.06, -.66, .82, .07, .08, dk); k.box(0, .98, -.76, .3, .2, .12, '#fff3cc', { k: 4 }); k.box(0, .72, .96, .24, .12, .08, '#ff4a4a', { k: 6 }); k.box(.26, .34, .5, .12, .14, .7, '#c4c9d8');
  for (const x of [-.42, .42]) k.box(x, 1.12, -.6, .16, .14, .04, '#c4c9d8');
  /* คนขับ เสื้อแอปสีน้ำเงิน */
  const skin = '#d9a27a'; k.box(0, .84, .12, .4, .66, .3, '#2f4bd8', { top: 1.12 }); k.box(0, 1.02, .275, .36, .3, .03, '#ffffff'); k.box(0, 1.1, .3, .22, .1, .02, '#f25c7a'); for (const s of [-1, 1]) { k.box(s * .3, 1.12, -.2, .13, .13, .7, '#2f4bd8'); k.box(s * .34, 1.1, -.56, .13, .12, .16, skin); k.box(s * .2, .7, -.12, .17, .17, .56, '#39405c'); k.box(s * .22, .46, -.36, .15, .36, .17, '#39405c'); k.box(s * .22, .4, -.42, .16, .1, .3, '#f4f5f8'); }
  k.tube(0, 1.52, .08, .25, .2, '#ffc94a', { n: 8, top: 1.06 }); k.tube(0, 1.72, .08, .265, .2, '#ffc94a', { n: 8, top: .55 }); k.box(0, 1.55, -.13, .36, .16, .1, dk); return k.mesh(solid);
}
function rider(top, hair) { const k = new Kit(); k.box(0, .9, .68, .38, .6, .28, top, { top: 1.1 }); for (const s of [-1, 1]) { k.box(s * .26, 1.12, .48, .12, .12, .46, top); k.box(s * .22, .74, .42, .16, .16, .5, '#4a4f66'); } k.tube(0, 1.5, .68, .2, .26, '#e0ad88', { n: 8 }); k.tube(0, 1.6, .7, .24, .22, hair, { n: 8, top: .6 }); return k.mesh(solid); }
function crate() { const k = new Kit(); k.box(0, .92, .78, .72, .66, .66, '#2f4bd8', { roof: '#4a66ee' }); k.box(0, 1.1, 1.12, .5, .26, .02, '#ffffff'); k.box(0, 1.18, 1.135, .3, .1, .02, '#f25c7a'); return k.mesh(solid); }
export function makeBike() {
  const g = new THREE.Group(), tilt = new THREE.Group(); tilt.scale.setScalar(S); g.add(tilt); tilt.add(body()); const pass = rider('#ffc94a', '#4a3428'), box = crate(); tilt.add(pass, box); let lean = 0, y = 0;
  return { group: g, set(b, job, dt) { pass.visible = job?.stage === 'trip' && job.type === 'person'; box.visible = !job || job.type === 'food'; y = Math.abs(b.y - y) > 4 ? b.y : damp(y, b.y, 14, dt); g.position.set(b.x, y + .2, b.z); g.rotation.y = b.yaw; lean = damp(lean, b.steer * Math.min(1, Math.abs(b.v) / 12) * .42, 9, dt); tilt.rotation.z = lean; tilt.rotation.x = -.05 * Math.min(1, b.hold * 3) * Math.min(1, b.v / 5); return y; } };
}

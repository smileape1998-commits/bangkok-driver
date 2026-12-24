/* ผิวถนน: หลุมบนถนนใหญ่และลูกระนาดในซอย อยู่ที่เดิมทุกวัน จำได้ก็หลบได้ */
import { CFG } from '../config.js';
const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
export class Surface {
  constructor(roads) {
    const r = seeded(8117), main = roads.edges.filter(e => e.kind === 'main' && e.len > 44); for (let i = 0; i < 5; i++) r(); this.holes = []; this.cool = 0;
    for (let i = 0; i < 400 && this.holes.length < CFG.surface.holes; i++) { const e = main[Math.floor(r() * main.length)], s = 18 + r() * (e.len - 36), o = (r() < .5 ? -1 : 1) * (1.4 + r() * 4), q = roads.at(e, s, o); if (this.holes.every(h => Math.hypot(h.x - q.x, h.z - q.z) > 26)) this.holes.push({ x: q.x, z: q.z, r: .75 + r() * .45, e, s, branch: r() < .35 }); }
    this.humps = (roads.map.humps || []).map(([road, t]) => { const q = roads.spot({ road, t, side: 1 }), c = roads.at(q.e, q.s, 0); return { x: c.x, z: c.z, e: q.e, s: q.s }; });
  }
  /* คืน { kind, force } เมื่อล้อตกหลุมหรือโดดลูกระนาดเร็วเกินไป */
  step(dt, b) {
    this.cool -= dt; const v = Math.abs(b.v), was = this.at; this.at = { e: b.e, s: b.s }; if (b.y > 1 || this.cool > 0 || v < CFG.surface.ok) return null;
    const h = this.holes.find(h => h.e === b.e && Math.hypot(h.x - b.x, h.z - b.z) < h.r + .25); if (h) { this.cool = 1; return { kind: 'hole', force: v }; }
    const u = was && was.e === b.e && this.humps.find(u => u.e === b.e && (was.s - u.s) * (b.s - u.s) <= 0 && was.s !== b.s); if (u) { this.cool = .8; return { kind: 'hump', force: v }; } return null;
  }
}

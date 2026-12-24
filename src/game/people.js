/* คนเดินเท้ารอบตัวผู้เล่น: เดินบนทางเท้า ถึงแยกใหญ่ก็รอไฟแล้วข้ามทางม้าลาย ชนไม่ได้ คนจะกระโดดหลบ */
import { CFG } from '../config.js';
const BAR = 10;   // ทางม้าลายอยู่ห่างกลางแยกเท่านี้ (ตรงกับที่วาดใน city.js)
const big = n => n.adj.filter(e => e.kind === 'main').length > 2;
const onward = (n, e) => { const M = n.adj.filter(q => q.kind === 'main'); return M.length === 2 ? M[M[0] === e ? 1 : 0] : null; };   // ถนนโค้ง: ท่อนถัดไปที่ทางเท้าต่อถึงกัน
export class People {
  constructor(roads, cars, rnd) {
    this.roads = roads; this.cars = cars; this.rnd = rnd; this.walks = roads.edges.filter(e => e.kind === 'main' && e.len > 24); this.bars = this.walks.filter(e => e.len > 40).flatMap(e => [e.a, e.b].filter(big).map(n => ({ e, n })));
    this.list = Array.from({ length: CFG.people }, (_, i) => ({ i, on: false, mode: 'walk', x: 0, z: 0, yaw: 0, v: 0, step: 0, hop: 0, cool: 0 }));
  }
  /* o = ระยะเยื้องจากกลางถนน */
  put(c) { const q = this.roads.at(c.e, c.s, c.o); c.x = q.x + (c.px || 0); c.z = q.z + (c.pz || 0); }
  place(c, p, lo, hi) {
    c.on = false; for (let k = 0; k < 8; k++) {
      const bar = this.rnd() < .5, b = bar && this.bars[Math.floor(this.rnd() * this.bars.length)], e = b ? b.e : this.walks[Math.floor(this.rnd() * this.walks.length)], side = this.rnd() < .5 ? 1 : -1, s = b ? (b.n === e.a ? BAR : e.len - BAR) : 8 + this.rnd() * (e.len - 16), q = this.roads.at(e, s, 0), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < lo || d > hi) continue;
      Object.assign(c, { on: true, mode: b ? 'wait' : 'walk', e, n: b?.n, s, side, o: side * (e.w + 2.1), dir: this.rnd() < .5 ? 1 : -1, pace: 1.5 + this.rnd() * .9, px: 0, pz: 0, hop: 0, cool: 0 }); this.put(c); return;
    }
  }
  /* คืนคนที่มอไซค์เกือบชน */
  step(dt, b) {
    let scare = null; const road = [];
    for (const c of this.list) {
      const d = c.on ? Math.hypot(c.x - b.x, c.z - b.z) : 1e9; if (d > 105) { this.place(c, b, this.started ? 45 : 14, 95); continue; } c.v = 0; c.cool -= dt;
      const along = d => Math.atan2(-c.e.dx * d, -c.e.dz * d), over = d => Math.atan2(c.e.dz * d, -c.e.dx * d);
      if (c.mode === 'walk') {
        c.v = c.pace; c.s += c.dir * c.v * dt; c.yaw = along(c.dir); const n = c.dir < 0 ? c.e.a : c.e.b, left = c.dir < 0 ? c.s : c.e.len - c.s;
        if (left < BAR) {
          const e = onward(n, c.e);
          if (e) { if (left <= 0) { const x = c.x - c.px, z = c.z - c.pz, dir = e.a === n ? 1 : -1; c.o *= c.dir * dir; c.side = Math.sign(c.o); Object.assign(c, { e, dir, s: dir > 0 ? 0 : e.len, px: 0, pz: 0 }); this.put(c); c.px = x - c.x; c.pz = z - c.z; } }
          else { c.s = c.dir < 0 ? BAR : c.e.len - BAR; if (big(n) && c.e.len > 40) { c.mode = 'wait'; c.n = n; } else c.dir *= -1; }
        }
      }
      else if (c.mode === 'wait') { c.yaw = over(-c.side); const r = this.cars.redFor(c.n, c.e); if (r >= .6 && r < 2) { c.mode = 'cross'; c.dir = -c.side; } }
      else { c.v = 2.5; c.o += c.dir * c.v * dt; c.yaw = over(c.dir); road.push(c); if (c.o * c.dir > c.e.w + 2.1) { c.o = c.dir * (c.e.w + 2.1); c.side = c.dir; c.mode = 'walk'; c.dir = c.n === c.e.a ? 1 : -1; } }
      const near = (b.y || 0) < 2 && d < 1.7 + Math.min(2, Math.abs(b.v) * .1);
      if (near && Math.abs(b.v) > 2 && c.hop <= 0 && c.mode === 'cross') { const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), l = (c.x - b.x) * -fz + (c.z - b.z) * fx > 0 ? 1 : -1; c.hop = .5; c.hx = -fz * l * 6; c.hz = fx * l * 6; if (c.cool <= 0 && Math.abs(b.v) > 4) { c.cool = 4; scare = c; } }
      if (c.hop > 0) { c.hop -= dt; c.px += c.hx * dt; c.pz += c.hz * dt; } else { c.px -= c.px * Math.min(1, dt * 1.2); c.pz -= c.pz * Math.min(1, dt * 1.2); }
      this.put(c); c.step += c.v * dt * 3.4;
    }
    this.started = true; this.cars.folk = road; return scare;
  }
}

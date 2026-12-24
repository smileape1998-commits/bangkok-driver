/* รถในถนน: ชิดซ้ายแบบไทย มีไฟแดง วนอยู่รอบตัวผู้เล่นเท่านั้น */
import { CFG } from '../config.js';
const LANE = [2, 5.2], lerp = (a, b, k) => a + (b - a) * k;
export const KINDS = ['taxi', 'sedan', 'tuktuk', 'pickup', 'bus'], LEN = { taxi: 5, sedan: 5, tuktuk: 3.6, pickup: 5.8, bus: 10 }, WID = { taxi: 2.2, sedan: 2.2, tuktuk: 1.7, pickup: 2.3, bus: 2.8 };
const pick = r => r < .34 ? 'taxi' : r < .66 ? 'sedan' : r < .8 ? 'tuktuk' : r < .94 ? 'pickup' : 'bus';
export class Cars {
  constructor(roads, rnd = Math.random) {
    this.roads = roads; this.rnd = rnd; this.t = 0; this.main = roads.edges.filter(e => e.kind === 'main'); this.list = []; this.folk = [];
    for (let i = 0; i < CFG.carsMax; i++) { const kind = pick(((i * 7) % 20 + .5) / 20); this.list.push({ i, kind, len: LEN[kind], wid: WID[kind], tint: rnd(), on: false, x: 0, z: 0, yaw: 0, v: 0, wait: 0 }); }
  }
  light(n, e) { if (n.adj.filter(q => q.kind === 'main').length < 3) return 'g'; const A = Math.abs(e.dx) > Math.abs(e.dz), k = (this.t + (n.x * .13 + n.z * .07 + 900)) % 18; return A ? k < 8 ? 'g' : 'r' : k >= 9 && k < 17 ? 'g' : 'r'; }
  /* ไฟแดงของถนน e ที่แยก n ติดมากี่วินาทีแล้ว (-1 = ไม่แดง) คนข้ามใช้ดูจังหวะออกตัว */
  redFor(n, e) { if (this.light(n, e) === 'g') return -1; const k = (this.t + (n.x * .13 + n.z * .07 + 900)) % 18; return Math.abs(e.dx) > Math.abs(e.dz) ? k - 8 : k >= 17 ? k - 17 : k + 1; }
  place(c, p, lo, hi) {
    for (let i = 0; i < 14; i++) {
      const e = this.main[Math.floor(this.rnd() * this.main.length)]; if (this.roads.shut(e) || e.len < 26) continue; const dir = this.rnd() < .5 ? 1 : -1, s = 8 + this.rnd() * (e.len - 16), lane = c.kind === 'bus' ? 1 : this.rnd() < .5 ? 0 : 1, q = this.pos(e, dir, s, lane), d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < lo || d > hi || this.list.some(o => o !== c && o.on && Math.hypot(o.x - q.x, o.z - q.z) < 11)) continue;
      Object.assign(c, q, { on: true, e, dir, s, lane, v: 6, wait: 0, turn: null }); return true;
    } c.on = false; return false;
  }
  pos(e, dir, s, lane) { const q = this.roads.at(e, dir > 0 ? s : e.len - s, -LANE[lane] * dir); return { x: q.x, z: q.z, yaw: Math.atan2(-e.dx * dir, -e.dz * dir) }; }
  step(dt, p, want, speed = 1) {
    this.t += dt; want = Math.min(CFG.carsMax, Math.round(want));
    this.list.forEach((c, i) => {
      if (i >= want) { if (c.on && Math.hypot(c.x - p.x, c.z - p.z) > 70) c.on = false; if (!c.on) return; }
      if (!c.on) { this.place(c, p, this.t < 1 ? 45 : 75, 150); return; } if (Math.hypot(c.x - p.x, c.z - p.z) > 165 || c.wait > 14) { this.place(c, p, 85, 155); return; }
      const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); let goal = CFG.carSpeed * speed * (c.kind === 'bus' ? .75 : .85 + c.tint * .3);
      const front = (o, len, wid, same) => { const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz, l = Math.abs(dx * fz - dz * fx); if (f > 0 && l < (c.wid + wid) / 2 + .1 && (same || -Math.sin(o.yaw) * fx - Math.cos(o.yaw) * fz > .3)) { const gap = f - (c.len + len) / 2 - 1.6; if (gap < 10) goal = Math.min(goal, Math.max(0, gap * 1.3)); } };
      for (const o of this.list) if (o !== c && o.on && Math.abs(o.x - c.x) < 22 && Math.abs(o.z - c.z) < 22) front(o, o.len, o.wid); if ((p.y || 0) < 2) front(p, 2.6, 1, true); for (const o of this.folk) if (Math.abs(o.x - c.x) < 14 && Math.abs(o.z - c.z) < 14) front(o, .8, 1.4, true);
      if (!c.turn) { const n = c.dir > 0 ? c.e.b : c.e.a, stop = c.e.len - 12.4 - c.len / 2 - c.s; if (stop > -1.5 && stop < 13 && this.light(n, c.e) === 'r') goal = Math.min(goal, Math.max(0, stop * 1.2)); }
      c.v += Math.max(-16 * dt, Math.min(5 * dt, goal - c.v)); if (c.v < .05) c.v = 0; c.wait = c.v < .4 ? c.wait + dt : 0; c.slow = goal < c.v;
      if (c.turn) { const q = c.turn; q.k += c.v * dt / q.len; const k = Math.min(1, q.k), a = 1 - k, x = a * a * q.a.x + 2 * a * k * q.m.x + k * k * q.b.x, z = a * a * q.a.z + 2 * a * k * q.m.z + k * k * q.b.z, dx = a * (q.m.x - q.a.x) + k * (q.b.x - q.m.x), dz = a * (q.m.z - q.a.z) + k * (q.b.z - q.m.z); c.x = x; c.z = z; if (Math.hypot(dx, dz) > .01) c.yaw = Math.atan2(-dx, -dz); if (k >= 1) { Object.assign(c, { e: q.e, dir: q.dir, s: 9 }); c.turn = null; } return; }
      c.s += c.v * dt; Object.assign(c, this.pos(c.e, c.dir, c.s, c.lane));
      if (c.s >= c.e.len - 9) {
        const n = c.dir > 0 ? c.e.b : c.e.a, next = n.adj.filter(e => e !== c.e && e.kind === 'main' && !this.roads.shut(e)); if (!next.length) { this.place(c, p, 85, 155); return; }
        const e = next[Math.floor(this.rnd() * next.length)], dir = e.a === n ? 1 : -1, a = this.pos(c.e, c.dir, c.e.len - 9, c.lane), b = this.pos(e, dir, 9, c.lane), D = [-Math.sin(a.yaw), -Math.cos(a.yaw)], F = [-Math.sin(b.yaw), -Math.cos(b.yaw)], det = D[0] * -F[1] + D[1] * F[0];
        let m; if (Math.abs(det) < .25) m = { x: lerp(a.x, b.x, .5), z: lerp(a.z, b.z, .5) }; else { const k = ((b.x - a.x) * -F[1] + (b.z - a.z) * F[0]) / det; m = { x: a.x + D[0] * k, z: a.z + D[1] * k }; }
        c.turn = { a, b, m, e, dir, k: 0, len: Math.max(4, Math.hypot(m.x - a.x, m.z - a.z) + Math.hypot(b.x - m.x, b.z - m.z)) };
      }
    });
  }
  /* มอเตอร์ไซค์ชนรถ: ดันออกแล้วคืนความเร็วปะทะ (0 = ไม่ชน) */
  hit(b) {
    if (b.y > 2) return 0; let out = 0;
    for (const c of this.list) {
      if (!c.on || Math.abs(c.x - b.x) > 8 || Math.abs(c.z - b.z) > 8) continue; const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), dx = b.x - c.x, dz = b.z - c.z, f = dx * fx + dz * fz, l = dx * -fz + dz * fx, hf = c.len / 2 + .7, hl = c.wid / 2 + .45;
      if (Math.abs(f) >= hf || Math.abs(l) >= hl) continue; const bx = -Math.sin(b.yaw) * b.v - fx * c.v, bz = -Math.cos(b.yaw) * b.v - fz * c.v, pf = hf - Math.abs(f), pl = hl - Math.abs(l); let nx, nz, k;
      if (pf < pl) { k = pf; nx = fx * Math.sign(f); nz = fz * Math.sign(f); } else { k = pl; nx = -fz * Math.sign(l); nz = fx * Math.sign(l); }
      b.x += nx * k; b.z += nz * k; const imp = -(bx * nx + bz * nz); if (imp > 0) { out = Math.max(out, imp); if (imp > 3) b.v *= .35; else b.v *= .97; }
    } return out;
  }
}

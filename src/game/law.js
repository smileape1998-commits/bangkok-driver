/* กฎจราจร: กล้องที่แยก ด่านตรวจหนึ่งจุดต่อวัน และสายตรวจหนึ่งคัน ทุกอย่างมองเห็นได้ก่อนโดน */
import { CFG } from '../config.js';
import { bot } from './bot.js';
import { newBike, drive } from './drive.js';
const L = CFG.law, LINE = 11, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const KIND = { red: 'ฝ่าไฟแดง', speed: 'ขับเร็วผ่านด่าน', ped: 'ไม่ให้คนข้ามก่อน', crash: 'ขับรถชน' };
export class Law {
  constructor(roads, cars, rnd, start, { patrol = true } = {}) {
    this.roads = roads; this.cars = cars; this.rnd = rnd; this.cams = roads.map.cameras.map(id => roads.nodes[id]); this.pend = null; this.prev = null; this.pass = null; this.coffee = false; this.warned = false;
    const ok = roads.edges.filter(e => e.kind === 'main' && e.len > 55 && !roads.shut(e) && far(roads.at(e, e.len / 2), start) > 90), e = ok[Math.floor(rnd() * ok.length)]; this.post = { e, s: e.len / 2, ...roads.at(e, e.len / 2), side: rnd() < .5 ? 1 : -1 };
    this.cop = patrol ? { ...this.drop(start, 90, 220), state: 'patrol', t: 0, lost: 0, hold: 0, nav: null, navT: 0 } : null;
  }
  /* วางสายตรวจบนถนนใหญ่ ห่างจากผู้เล่น */
  drop(p, lo, hi) { const main = this.cars.main.filter(e => !this.roads.shut(e) && e.len > 30); let q = null; for (let i = 0; i < 40; i++) { const e = main[Math.floor(this.rnd() * main.length)]; q = this.roads.at(e, e.len / 2, -3.6); const d = far(q, p); if (d > lo && d < hi) break; } return { bike: newBike(q, Math.atan2(-q.e.dx, -q.e.dz)) }; }
  get chasing() { return this.cop?.state === 'chase'; }
  /* สายตรวจเห็นการทำผิดในระยะสายตา */
  seen(kind, b) { const c = this.cop; if (!c || c.state !== 'patrol' || b.y > 2 || far(c.bike, b) > L.sight) return false; Object.assign(c, { state: 'chase', kind, t: 0, lost: 0, hold: 0, navT: 0 }); return true; }
  /* คืนเหตุการณ์ [ชื่อ, ข้อมูล] ที่เกิดในช่วงเวลานี้ */
  step(dt, b, { tired = 0 } = {}) {
    const out = [], e = b.e, fine = (kind, how, mul = 1) => out.push(['ticket', { kind, how, amount: L[kind] * mul, fled: mul > 1 }]);
    /* ฝ่าไฟแดง: ข้ามเส้นตอนแดง แล้วไม่ได้เลี้ยวซ้าย */
    const fwd = -Math.sin(b.yaw) * e.dx - Math.cos(b.yaw) * e.dz > 0, n = fwd ? e.b : e.a, d = fwd ? e.len - b.s : b.s, p = this.prev;
    if (b.y < 2 && e.kind === 'main' && b.v > 2 && p && p.e === e && p.n === n && p.d >= LINE && d < LINE && this.cars.light(n, e) === 'r') this.pend = { n, yaw: b.yaw, t: 0 }; this.prev = { e, n, d };
    const q = this.pend; if (q) { q.t += dt; const turn = wrap(b.yaw - q.yaw); if (turn > .8) this.pend = null; else if (far(b, q.n) > LINE + 2 && q.t > .5 || q.t > 4) { this.pend = null; if (this.cams.includes(q.n)) { out.push(['flash']); fine('red', 'cam'); } else if (this.seen('red', b)) out.push(['siren', 'red']); } }
    /* ด่านตรวจ: วัดความเร็วสูงสุดตอนผ่าน */
    const P = this.post, off = e === P.e && b.y < 2 ? Math.abs(b.s - P.s) : 1e9; this.ahead = off < 62 && off > 5 && (fwd ? P.s > b.s : P.s < b.s) && b.v > 1 || off <= 5;
    if (off < 7) { this.pass ||= { top: 0 }; this.pass.top = Math.max(this.pass.top, Math.abs(b.v)); }
    else if (this.pass) { const top = this.pass.top; this.pass = null; if (top > L.limit) fine('speed', 'post'); else if (tired > 50 && !this.coffee) { this.coffee = true; out.push(['coffee']); } else if (!this.warned) { this.warned = true; out.push(['waved']); } }
    const c = this.cop; if (!c) return out; const D = far(c.bike, b), go = c.state === 'chase'; c.navT -= dt; c.t += dt;
    if (!go && D > 230) { Object.assign(c, this.drop(b, 90, 170)); c.navT = 0; }
    if (c.navT <= 0) { const from = { e: c.bike.e, s: c.bike.s, x: c.bike.x, z: c.bike.z }; if (go) { c.navT = .4; c.nav = this.roads.route(from, { e, s: b.s, x: b.x, z: b.z }, { toll: true }); } else { c.navT = 9; const t = this.drop(b, 20, 120).bike; c.nav = this.roads.route(from, t); } }
    const i = bot(c.bike, c.nav?.pts, this.cars, !go || b.v < 3, go ? .6 : .3, !go); if (go && D < 5) { i.gas = b.v > c.bike.v; i.brake = b.v < c.bike.v - 1; } drive(c.bike, i, { speed: go ? 1.08 : 1 }, this.roads, dt); this.cars.hit(c.bike);
    if (go) {
      if (D < 7 && Math.abs(b.v) < 3 || D < 4.5) c.hold += dt * (Math.abs(b.v) < 3 ? 2 : 1); else c.hold = Math.max(0, c.hold - dt * .5); c.lost = D > L.lose ? c.lost + dt : 0; if (c.t > 9) c.fled = true;
      if (c.hold > 1.6) { fine(c.kind, 'cop', c.fled ? L.flee : 1); Object.assign(c, { state: 'done', t: 0, fled: false }); } else if (c.lost > L.loseSec) { out.push(['escaped']); Object.assign(c, { state: 'done', t: 0, fled: false }); }
    } else if (c.state === 'done' && c.t > 20) c.state = 'patrol';
    return out;
  }
}

/* หนึ่งกะ: เวลา งาน บัญชี ความเหนื่อย ทุกอย่างเดินที่นี่ ภาพและหน้าจอฟังผ่าน on(ชื่อ, ข้อมูล) */
import { CFG } from '../config.js';
import { Roads } from './roads.js';
import { newBike, drive } from './drive.js';
import { Cars } from './cars.js';
import { Jobs } from './jobs.js';
import { effects } from './events.js';
import * as R from './rating.js';
import * as F from './fatigue.js';
import { due } from './regulars.js';
const r0 = Math.round;
export const newBook = () => ({ person: 0, food: 0, tips: 0, commission: 0, fuel: 0, toll: 0, jobs: 0, missed: 0, km: 0, best: 0 });
export const net = b => b.person + b.food + b.tips - b.commission - r0(b.fuel) - b.toll;
export class Shift {
  constructor(map, { day = 1, events = [], rating = CFG.rating.start, fatigue = 0, seen = {}, rnd = Math.random, on = () => {}, demo = false } = {}) {
    Object.assign(this, { day, events, rating, fatigue, seen, rnd, on, demo, t: 0, book: newBook(), job: null, offer: null, gap: demo ? 1 : 4, offers: 0, useToll: false, still: 0, done: false, live: new Set(), stars: [], nav: null, navT: 0, bumpT: 0, hardT: 0, up: false, met: [] });
    this.roads = new Roads(map); this.fx = effects(events, CFG.clock[0], CFG.commission); this.roads.close(this.fx.closed); this.jobs = new Jobs(this.roads, rnd); this.cars = new Cars(this.roads, rnd);
    const p = this.roads.spot(map.start); this.bike = newBike(p, Math.atan2(-p.e.dx, -p.e.dz)); this.bike.e = p.e; this.guests = demo ? [] : due(day, seen).slice(0, 2);
  }
  get hour() { return CFG.clock[0] + (CFG.clock[1] - CFG.clock[0]) * Math.min(1, this.t / CFG.shiftSec); }
  get left() { return Math.max(0, CFG.shiftSec - this.t); }
  get target() { return this.job ? this.job.stage === 'trip' ? this.job.to : this.job.from : null; }
  here() { const b = this.bike; return { e: b.e, s: b.s, x: b.x, z: b.z }; }
  accept() {
    const j = this.offer; if (!j) return; this.offer = null; this.job = j; const a = this.roads.route(this.here(), j.from); j.clock = Math.max(j.pickTime, a ? r0(a.len / CFG.pace + CFG.slack) : 0); this.navT = 0; this.on('accept', j);
  }
  decline(auto = false) { if (!this.offer) return; const j = this.offer; this.offer = null; this.gap = this.wait(); if (j.guest) this.guests.push(j.guest); this.on(auto ? 'expired' : 'declined', j); }
  wait() { const [a, b] = CFG.offerGap; return (a + this.rnd() * (b - a)) * this.fx.offerGap * (this.rating < 3 ? 2 : this.rating < 4 ? 1.3 : 1); }
  propose() {
    this.offers++; let j = null; if (this.guests.length && (this.offers === 2 || this.offers >= 5) && this.left > 90) { const g = this.guests.shift(), f = this.jobs.spot(g.who.from), t = this.jobs.spot(g.ep.to); if (!f.blocked && !t.blocked) j = this.jobs.build(g.who.type, f, t, this.here(), this.fx, this.rating, { guest: g }); }
    j ||= this.jobs.make(this.here(), this.fx, this.rating); if (!j) { this.gap = 1; return; } j.ttl = CFG.offerSec; this.offer = j; this.on('offer', j);
  }
  /* จบงานของลูกค้าประจำ: ได้ทิปตามคำตอบ */
  answer(j, i) { const c = j.guest.ep.choices[i]; this.book.tips += c.tip; this.on('money'); return c; }
  finish(j) {
    const late = Math.max(0, -j.clock), rep = { hard: j.hard, crash: j.crash, late }, s = R.score(rep), tip = s >= 4.9 && this.rnd() < .45 ? 5 * (1 + Math.floor(this.rnd() * 4)) : 0, cut = r0(j.pay * this.fx.commission);
    this.book[j.type] += j.pay; this.book.commission += cut; this.book.tips += tip; this.book.jobs++; this.book.best = Math.max(this.book.best, j.pay); this.rating = R.blend(this.rating, s); this.stars.push(s); this.job = null; this.gap = this.wait();
    if (j.guest) { this.seen[j.guest.who.id] = j.guest.n + 1; this.met.push(j.guest.who.id); } this.on('done', { job: j, stars: s, tip, cut, say: R.say(rep, j.type) });
  }
  cancel(why) { const j = this.job; this.job = null; this.book.missed++; this.rating = R.missed(this.rating); this.gap = this.wait(); if (j.guest) this.guests.push(j.guest); this.on('cancel', { job: j, why }); }
  step(dt, input) {
    if (this.done) return; const b = this.bike, was = b.y; this.t += dt; this.fx = effects(this.events, this.hour, CFG.commission);
    for (const e of this.events) { const on = !e.hours || this.hour >= e.hours[0] && this.hour < e.hours[1]; if (on && !this.live.has(e.id)) { this.live.add(e.id); if (e.hours) this.on('event', e); } else if (!on && this.live.delete(e.id)) this.on('eventEnd', e); }
    this.cars.step(dt, b, CFG.cars * this.fx.traffic, this.fx.carSpeed);
    const r = drive(b, input, { speed: this.fx.speed, tired: F.effect(this.fatigue), t: this.t }, this.roads, dt), imp = this.cars.hit(b); this.bumpT -= dt; this.hardT -= dt;
    if (imp) { const c = this.roads.contain(b); b.e = c.e; b.s = c.s; }
    if ((imp > 6 || r.bump > 7) && this.bumpT <= 0) { this.bumpT = 1.5; if (this.job?.stage === 'trip') this.job.crash++; this.on('crash', { force: Math.max(imp, r.bump), car: imp > 6 }); }
    if (r.hard && this.hardT <= 0) { this.hardT = 2.5; const j = this.job; if (j?.stage === 'trip' && j.type === 'person') { j.hard++; this.on('hard', j); } }
    this.book.fuel += Math.abs(b.v) * dt * CFG.fuel; this.book.km += Math.abs(b.v) * dt * CFG.km;
    if (b.y > 4.5 && was <= 4.5 && !this.up) { this.up = true; this.book.toll += CFG.toll; this.on('toll'); } else if (b.y < 1) this.up = false;
    this.still = Math.abs(b.v) < .5 ? this.still + dt : 0; const rest = b.y < 1 && this.jobs.rest.find(q => Math.hypot(q.x - b.x, q.z - b.z) < CFG.stopRadius); this.resting = rest && this.still > .5 ? rest : null; this.fatigue = F.tire(this.fatigue, dt, { moving: Math.abs(b.v) > 1, rest, still: this.still, rain: this.fx.rain });
    if (this.offer) { this.offer.ttl -= dt; if (this.offer.ttl <= 0) this.decline(true); } else if (!this.job && this.left > 25) { this.gap -= dt; if (this.gap <= 0) this.propose(); }
    const j = this.job; if (j) {
      const g = this.target, near = Math.hypot(g.x - b.x, g.z - b.z) < CFG.stopRadius && Math.abs(b.y - g.y) < 1.5, stop = near && Math.abs(b.v) < CFG.stopSpeed; j.near = near;
      const need = j.stage === 'pick' ? CFG.loadSec + j.wait : CFG.loadSec; j.need = need; if (!(j.stage === 'pick' && j.type === 'food' && j.load > 0)) j.clock -= dt; if (stop) j.load += dt; else j.load = Math.max(0, j.load - dt * .5);
      if (j.load >= need) { j.load = 0; if (j.stage === 'pick') { j.stage = 'trip'; const q = this.roads.route(this.here(), j.to); j.clock = Math.max(j.tripTime, q ? r0(q.len / CFG.pace + CFG.slack) : 0); j.total = j.clock; this.navT = 0; this.on('picked', j); } else this.finish(j); } else if (j.stage === 'pick' && j.clock < -20) this.cancel('late');
    }
    this.navT -= dt; if (this.navT <= 0) { this.navT = .4; const g = this.target || (this.demo && this.jobs.spots[3]); this.nav = g ? this.roads.route(this.here(), g, { toll: this.useToll }) : null; }
    if (this.t >= CFG.shiftSec) { if (this.job?.stage === 'trip' && this.t < CFG.shiftSec + 45) { if (!this.over) { this.over = true; this.on('overtime'); } } else this.end(); }
  }
  end() { if (this.done) return; this.done = true; this.on('end', { ...this.book, fuel: r0(this.book.fuel), km: r0(this.book.km), net: net(this.book) }); }
}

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
import * as Story from './story.js';
import { People } from './people.js';
import { Law } from './law.js';
import { Finds } from './finds.js';
import { Weather } from './weather.js';
import { Surface } from './surface.js';
import { kit, weak, cough, gear } from './garage.js';
const r0 = Math.round, RUSH = CFG.rush;
/* ความหนาแน่นของรถตามชั่วโมง */
export const crowd = h => { let i = 0; while (i < RUSH.length - 2 && h > RUSH[i + 1][0]) i++; const [a, p] = RUSH[i], [b, q] = RUSH[i + 1]; return p + (q - p) * Math.max(0, Math.min(1, (h - a) / (b - a))); };
export const newBook = () => ({ person: 0, food: 0, tips: 0, commission: 0, fuel: 0, toll: 0, fine: 0, repair: 0, meal: 0, tickets: 0, jobs: 0, missed: 0, km: 0, best: 0 });
export const net = b => b.person + b.food + b.tips - b.commission - r0(b.fuel) - b.toll - b.fine - r0(b.repair) - b.meal;
export class Shift {
  constructor(map, { day = 1, events = [], rating = CFG.rating.start, fatigue = 0, seen = {}, rnd = Math.random, on = () => {}, demo = false, free = false, tank = 100, finds = [], hints = [], cond = 100, meal = 90, gear: owned = [], spells = [], story = null } = {}) {
    Object.assign(this, { day, events, rating, fatigue, seen, rnd, on, demo, free, tank, cond, meal, kit: kit(owned), g: 1, rpm: 0, depth: 0, app: true, boost: null, luck: 0, vip: 0, t: 0, book: newBook(), job: null, offer: null, gap: demo ? 1 : 4, offers: 0, useToll: false, still: 0, done: false, live: new Set(), stars: [], nav: null, navT: 0, bumpT: 0, hardT: 0, up: false, met: [], talkT: 0, story: story && Story.copy(story), told: [], taleAt: day > 1 ? 1 : 2, film: null }); this.told0 = this.story?.n;
    this.roads = new Roads(map); this.fx = effects(events, CFG.clock[0], CFG.commission); this.roads.close(this.fx.closed); this.jobs = new Jobs(this.roads, rnd); this.cars = new Cars(this.roads, rnd);
    const p = this.roads.spot(map.start); this.bike = newBike(p, Math.atan2(-p.e.dx, -p.e.dz)); this.bike.e = p.e; this.pumps = this.jobs.pumps; this.garages = this.jobs.garages; this.sky = new Weather(this.roads, spells); this.surface = new Surface(this.roads); this.finds = new Finds(this.roads, finds, hints); this.people = new People(this.roads, this.cars, rnd); this.law = demo ? null : new Law(this.roads, this.cars, rnd, p, { patrol: free || day >= CFG.law.fromDay });
    this.cars.breakdown([p, ...this.jobs.spots, ...this.jobs.rest, ...this.pumps, ...this.garages, ...this.finds.list, ...this.surface.holes, ...(this.law ? [this.law.post] : [])]);
    this.guests = demo || free ? [] : due(day, seen).slice(0, 2);
  }
  get hour() { if (this.free) { const k = (this.t / CFG.freeLoop + .3) % 2; return CFG.clock[0] + (CFG.clock[1] - CFG.clock[0]) * (k < 1 ? k : 2 - k); } return CFG.clock[0] + (CFG.clock[1] - CFG.clock[0]) * Math.min(1, this.t / CFG.shiftSec); }
  get left() { return this.free ? Infinity : Math.max(0, CFG.shiftSec - this.t); }
  get target() { return this.job ? this.job.stage === 'trip' ? this.job.to : this.job.from : null; }
  here() { const b = this.bike; return { e: b.e, s: b.s, x: b.x, z: b.z }; }
  /* จุดใดก็ได้ในเมืองตาม id: ร้าน ที่พัก ปั๊ม อู่ หรือมุมลับ */
  place(id) { const q = [...this.jobs.spots, ...this.jobs.rest, ...this.pumps, ...this.garages, ...this.finds.list].find(p => p.id === id); return q && { zone: this.roads.zone(q.x), ...q }; }
  /* งานของเนื้อเรื่อง: ค่าจ้างเท่างานปกติ แต่ให้เวลามากกว่า จะได้ฟังคนคุย */
  tale() {
    const g = this.story && !this.free && this.offers >= this.taleAt && this.left > 120 && Story.next(this.day, this.story, this.told0); if (!g) return null; const f = this.place(g.ep.from), t = this.place(g.ep.to); if (this.roads.shut(f.e) || this.roads.shut(t.e)) return null;
    const j = this.jobs.build(g.ep.type, f, t, this.here(), this.fx, this.rating, { guest: g, wait: 0 }); if (j) { j.pickTime = r0(j.pickTime * 1.5); j.tripTime = r0(j.tripTime * 1.4); } return j;
  }
  accept() {
    const j = this.offer; if (!j) return; this.offer = null; this.job = j; const a = this.roads.route(this.here(), j.from); j.clock = Math.max(j.pickTime, a ? r0(a.len / CFG.pace + CFG.slack) : 0); this.navT = 0; this.on('accept', j);
  }
  /* ปิดหรือเปิดรับงานกลางกะ */
  toggleApp() { this.app = !this.app; if (!this.app && this.offer) { this.putBack(this.offer); this.offer = null; } this.gap = 2; this.on('app', this.app); }
  decline(auto = false) { if (!this.offer) return; const j = this.offer; this.offer = null; this.gap = this.wait(); this.putBack(j); this.on(auto ? 'expired' : 'declined', j); }
  /* งานที่ไม่ได้รับ: ลูกค้าประจำกลับมาใหม่ได้ และรางวัลจ่ายสองเท่ายังอยู่ */
  putBack(j) { this.again(j); if (j.vip) this.vip = j.vip; }
  again(j) { if (j.guest?.story) this.taleAt = this.offers + 2; else if (j.guest) this.guests.push(j.guest); }
  wait() { const [a, b] = CFG.offerGap; return (a + this.rnd() * (b - a)) * this.fx.offerGap * (this.rating < 3 ? 2 : this.rating < 4 ? 1.3 : 1); }
  propose() {
    this.offers++; let j = this.tale(); if (!j && this.guests.length && (this.offers === 2 || this.offers >= 5) && this.left > 90) { const g = this.guests.shift(), f = this.jobs.spot(g.who.from), t = this.jobs.spot(g.ep.to); if (!f.blocked && !t.blocked) j = this.jobs.build(g.who.type, f, t, this.here(), this.fx, this.rating, { guest: g }); }
    j ||= this.jobs.make(this.here(), this.fx, this.rating); if (!j) { this.gap = 1; return; } if (this.vip) { j.pay = r0(j.pay * this.vip); j.vip = this.vip; this.vip = 0; } j.ttl = CFG.offerSec; this.offer = j; this.on('offer', j);
  }
  /* จบงานของลูกค้าประจำ: ได้ทิปตามคำตอบ */
  answer(j, i) { const c = j.guest.ep.choices[i]; if (j.guest.story) Object.assign(this.story.flags, c.set); this.book.tips += c.tip; this.on('money'); return c; }
  finish(j) {
    const late = Math.max(0, -j.clock), kept = this.kept(j), rep = { hard: j.hard, crash: j.crash, late, miss: j.trait && !kept }, s = R.score(rep), tip = (s >= 4.9 && this.rnd() < .45 ? 5 * (1 + Math.floor(this.rnd() * 4)) : 0) + this.luck + (kept ? j.trait.tip : 0), cut = r0(j.pay * this.fx.commission);
    this.book[j.type] += j.pay; this.book.commission += cut; this.book.tips += tip; this.book.jobs++; this.book.best = Math.max(this.book.best, j.pay); this.rating = R.blend(this.rating, s); this.stars.push(s); if (j.trait?.rest) this.fatigue = Math.max(0, this.fatigue - j.trait.rest); this.job = null; this.luck = 0; this.gap = this.wait();
    if (j.guest) { this.talkT = this.t + .3; if (j.guest.story) { this.story.n = j.guest.n + 1; this.told.push(j.guest.n); this.taleAt = this.offers + 3; } else { this.seen[j.guest.who.id] = j.guest.n + 1; this.met.push(j.guest.who.id); } } this.on('done', { job: j, stars: s, tip, cut, kept, say: j.trait ? j.trait[kept ? 'good' : 'bad'] : R.say(rep, j.type) });
  }
  cancel(why) { const j = this.job; this.job = null; this.book.missed++; this.rating = R.missed(this.rating); this.gap = this.wait(); this.again(j); this.on('cancel', { job: j, why }); }
  /* ล้อกระแทกหรือเบรกหนัก: คนซ้อนกับของข้างหลังรู้สึกตามความนุ่มของเบาะ */
  shaken(n) { const j = this.job; if (j?.stage !== 'trip') return; j.hard += n * this.kit.soft; j.rough += this.kit.soft; }
  hurt(n) { if (!this.demo && !this.free) this.cond = Math.max(0, this.cond - n * this.kit.armor); }
  /* ทำตามที่ลูกค้าขอได้ไหม */
  kept(j) { const t = j.trait; return !!t && (t.limit ? j.over <= t.allow : t.smooth ? j.rough < 1 && !j.crash : t.rest ? true : j.clock >= 0); }
  /* เจอมุมลับ: ทำตามผลใน finds.json */
  discover(f) {
    const e = f.effect; if (e.rest) this.fatigue = Math.max(0, this.fatigue - e.rest); if (e.luck) this.luck = e.luck; if (e.vip) this.vip = e.vip; if (e.coin && !this.free) this.book.tips += e.coin; if (e.boost) this.boost = { mul: e.boost[0], t: e.boost[1] }; if (e.reveal) this.finds.reveal(this.bike, e.reveal); this.on('find', f);
  }
  police(k, d) {
    if (k === 'ticket') { this.book.tickets++; if (this.free || this.book.tickets === 1 && !d.fled) d.amount = 0; this.book.fine += d.amount; } if (k === 'coffee') this.fatigue = Math.max(0, this.fatigue - 35); this.on(k, d);
  }
  /* ระหว่างฉากคุย: เวลาหยุด แต่รถกับคนรอบตัวยังเดิน */
  idle(dt) { this.cars.step(dt, this.bike, CFG.cars * this.fx.traffic, this.fx.carSpeed, this.sky.wet); this.people.step(dt, this.bike); }
  step(dt, input) {
    if (this.done) return; const b = this.bike, was = b.y; this.t += dt; this.fx = effects(this.events, this.hour, CFG.commission); const fx = this.fx, h = this.hour, C = crowd(h);
    fx.traffic *= C; if (C > 1.15) fx.carSpeed *= .75; const turn = this.sky.step(dt, h), sky = this.sky; if (turn && this.t > 1) this.on(turn); if (sky.rain && !fx.rain) { fx.rain = true; fx.foodJobs *= 1.5; fx.pay *= 1.15; fx.speed *= .93; }
    for (const e of this.events) { const on = !e.hours || this.hour >= e.hours[0] && this.hour < e.hours[1]; if (on && !this.live.has(e.id)) { this.live.add(e.id); if (e.hours) this.on('event', e); } else if (!on && this.live.delete(e.id)) this.on('eventEnd', e); }
    this.cars.step(dt, b, CFG.cars * this.fx.traffic, this.fx.carSpeed, sky.wet); if (this.cars.honk && !this.demo) this.on('honk', this.cars.honk);
    if (this.boost && (this.boost.t -= dt) <= 0) this.boost = null; const dry = this.tank <= 0, K = this.kit, w = this.demo || this.free ? 0 : weak(this.cond), W = CFG.weather; this.depth = this.demo ? 0 : sky.depth(b);
    const r = drive(b, input, { speed: this.fx.speed * (dry ? CFG.tank.push : 1) * (this.boost?.mul || 1) * K.speed * (1 - .18 * w) * (1 - W.slow * this.depth), accel: (this.finds.found.has('mech') ? 1.2 : 1) * K.accel * (1 - .3 * w), grip: this.demo ? 1 : Math.min(1, 1 - (1 - W.grip - K.grip) * sky.wet - .1 * w), stop: 1 - .25 * w, cut: w && cough(this.cond, this.t), tired: F.effect(this.fatigue), t: this.t }, this.roads, dt), imp = this.cars.hit(b); this.bumpT -= dt; this.hardT -= dt;
    if (imp) { const c = this.roads.contain(b); b.e = c.e; b.s = c.s; }
    if ((imp > 6 || r.bump > 7) && this.bumpT <= 0) { this.bumpT = 1.5; if (this.job?.stage === 'trip') this.job.crash++; this.hurt(Math.min(14, Math.max(imp, r.bump) * CFG.wear.crash)); this.on('crash', { force: Math.max(imp, r.bump), car: imp > 6 }); if (imp > 10 && this.law?.seen('crash', b)) this.on('siren', 'crash'); }
    if (r.hard && this.hardT <= 0) { this.hardT = 2.5; const j = this.job; if (j?.stage === 'trip' && (j.type === 'person' || j.trait?.smooth)) { this.shaken(1); this.on('hard', j); } }
    if (r.slip && !this.slid && !this.demo) this.on('slip'); this.slid = r.slip; const jolt = this.demo ? null : this.surface.step(dt, b); if (jolt) { this.shaken(jolt.kind === 'hole' ? .4 : .25); this.hurt(CFG.wear[jolt.kind] * Math.min(2, jolt.force / 11)); this.on('jolt', jolt); }
    const turned = gear(b.v, this.g); this.g = turned.g; this.rpm = turned.rpm; const moved = Math.abs(b.v) * dt; this.hurt((moved * CFG.wear.perUnit + this.depth * CFG.wear.flood * dt * (moved ? 1 : 0)) / this.kit.armor); if (!this.demo && !this.free) this.meal = Math.max(0, this.meal - CFG.meal.perSec * dt);
    const garage = b.y < 1 && !this.free && this.garages.find(q => Math.hypot(q.x - b.x, q.z - b.z) < CFG.stopRadius), was3 = this.fixing; this.fixing = garage && !this.job?.guest?.story && Math.abs(b.v) < .5 && this.cond < 99.5 ? garage : null; if (this.fixing) { const add = Math.min(100 - this.cond, CFG.wear.fix * dt); this.cond += add; this.book.repair += add * CFG.wear.price; } else if (was3 && this.cond > 99) this.on('fixed');
    const scare = this.people.step(dt, b); if (scare && !this.demo) { this.on('scare', scare); if (this.job?.stage === 'trip' && this.job.type === 'person') this.shaken(1); if (this.law.seen('ped', b)) this.on('siren', 'ped'); }
    if (this.law) for (const [k, d] of this.law.step(dt, b, { tired: this.fatigue })) this.police(k, d);
    const f = this.demo ? null : this.finds.step(b); if (f) this.discover(f);
    if (!this.free && !this.demo) this.tank = Math.max(0, this.tank - Math.abs(b.v) * dt * CFG.tank.use); if (this.tank <= 0 && !dry) this.on('empty');
    const pump = b.y < 1 && this.pumps.find(q => Math.hypot(q.x - b.x, q.z - b.z) < CFG.stopRadius), was2 = this.filling; this.filling = pump && Math.abs(b.v) < .5 && this.tank < 99.5 ? pump : null; if (this.filling) { const add = Math.min(100 - this.tank, CFG.tank.fill * dt); this.tank += add; this.book.fuel += add; } else if (was2 && this.tank > 99) this.on('filled');
    this.book.km += Math.abs(b.v) * dt * CFG.km;
    if (b.y > 4.5 && was <= 4.5 && !this.up) { this.up = true; this.book.toll += CFG.toll; this.on('toll'); } else if (b.y < 1) this.up = false;
    this.still = Math.abs(b.v) < .5 ? this.still + dt : 0; const rest = b.y < 1 && this.jobs.rest.find(q => Math.hypot(q.x - b.x, q.z - b.z) < CFG.stopRadius); this.resting = rest && this.still > .5 ? rest : null; this.fatigue = F.tire(this.fatigue, dt, { moving: Math.abs(b.v) > 1 && !this.free, rest, still: this.still, rain: this.fx.rain && !this.kit.dry, hungry: this.meal < CFG.meal.low });
    if (rest && this.still > 1 && this.meal < CFG.meal.eat && !this.free && !this.demo) { this.meal = Math.min(100, this.meal + CFG.meal.fill); this.book.meal += CFG.meal.price; this.on('ate', rest); }
    if (this.offer) { this.offer.ttl -= dt; if (this.offer.ttl <= 0) this.decline(true); } else if (!this.job && this.left > 25 && this.app && !this.free) { this.gap -= dt; if (this.gap <= 0) this.propose(); }
    const j = this.job; if (j?.stage === 'trip' && j.trait?.limit && Math.abs(b.v) > j.trait.limit) j.over += dt; if (j) {
      const g = this.target, near = Math.hypot(g.x - b.x, g.z - b.z) < CFG.stopRadius && Math.abs(b.y - g.y) < 1.5, stop = near && Math.abs(b.v) < CFG.stopSpeed; j.near = near;
      const need = j.stage === 'pick' ? CFG.loadSec + j.wait : CFG.loadSec; j.need = need; if (!(j.stage === 'pick' && j.type === 'food' && j.load > 0)) j.clock -= dt; if (stop) j.load += dt; else j.load = Math.max(0, j.load - dt * .5);
      if (j.load >= need) { j.load = 0; if (j.stage === 'pick') { j.stage = 'trip'; const q = this.roads.route(this.here(), j.to); j.clock = Math.max(j.tripTime, q ? r0(q.len / CFG.pace + CFG.slack) : 0); j.total = j.clock; this.navT = 0; this.on('picked', j); } else this.finish(j); } else if (j.stage === 'pick' && j.clock < -20) this.cancel('late');
    }
    this.navT -= dt; if (this.navT <= 0) { this.navT = .4; const g = this.target || (this.demo && this.jobs.spots[3]); this.nav = g ? this.roads.route(this.here(), g, { toll: this.useToll }) : null; }
    /* หมดเวลากะ: งานที่รับไว้แล้วทำต่อจนจบ ช้าเกิน 20 วินาทีจึงปิด ถ้าของอยู่บนรถแล้วให้อย่างน้อย 45 วินาที ลูกค้าประจำถามอยู่ก็รอคำตอบก่อน ทิปจะได้เข้าบิล */
    if (!this.free && this.t >= CFG.shiftSec) { const j = this.job; if (j && (j.clock > -20 || j.stage === 'trip' && this.t < CFG.shiftSec + 45)) { if (!this.over) { this.over = true; this.on('overtime'); } } else if (this.t > this.talkT) this.end(); }
  }
  end() { if (this.done) return; this.done = true; this.offer = null; this.on('end', { ...this.book, fuel: r0(this.book.fuel), repair: r0(this.book.repair), km: r0(this.book.km), net: net(this.book) }); }
}

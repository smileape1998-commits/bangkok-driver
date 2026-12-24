/* สร้างงาน: เลือกแบบ ต้นทาง ปลายทาง ค่าจ้าง และเวลา */
import { CFG } from '../config.js';
import PLACES from '../data/places.json' with { type: 'json' };
import TRAITS from '../data/traits.json' with { type: 'json' };
export { PLACES, TRAITS };
const weighted = (list, w, r) => { let t = 0; const W = list.map(x => { const v = w(x); t += v; return v; }); let k = r() * t; for (let i = 0; i < list.length; i++) if ((k -= W[i]) <= 0) return list[i]; return list[list.length - 1]; };
export class Jobs {
  constructor(roads, rnd) { this.roads = roads; this.rnd = rnd; this.spots = PLACES.spots.map(p => { const q = roads.spot(p); return { ...p, ...q, zone: roads.zone(q.x), blocked: roads.shut(q.e) }; }); this.rest = PLACES.rest.map(p => ({ ...p, ...roads.spot(p) })); this.pumps = PLACES.pumps.map(p => ({ ...p, ...roads.spot(p) })); this.garages = PLACES.garages.map(p => ({ ...p, ...roads.spot(p) })); this.last = null; }
  spot(id) { return this.spots.find(p => p.id === id); }
  make(at, fx, rating) {
    const r = this.rnd, open = this.spots.filter(p => !p.blocked), type = r() < fx.foodJobs / (fx.foodJobs + fx.personJobs) ? 'food' : 'person'; let from = null;
    const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z), zoned = fx.from && type === 'person' && r() < fx.from.p;
    const A = open.filter(p => (type === 'food') === (p.kind === 'food') && p.id !== this.last && (!zoned || p.zone === fx.from.zone));
    from = weighted(A, p => (zoned ? 1 : 1 / (60 + dist(p, at))) * (fx.shops.find(s => s.id === p.id)?.weight || 1), r);
    const B = open.filter(p => p.kind === 'home' && p.id !== from.id && dist(p, from) > 90), to = weighted(B, p => 1 / (120 + dist(p, from)), r); return this.build(type, from, to, at, fx, rating);
  }
  build(type, from, to, at, fx, rating, extra = {}) {
    const trait = extra.guest || this.rnd() > CFG.traitChance ? null : weighted(TRAITS.filter(t => t.type === type), t => t.weight, this.rnd), pace = trait?.time || 1;
    const opt = { toll: false }, a = this.roads.route(at, from, opt), b = this.roads.route(from, to, opt); if (!a || !b) return null;
    const [base, per] = CFG.pay[type], shop = type === 'food' ? fx.shops.find(s => s.id === from.id) : null, good = rating >= 4.5 ? 1.08 : rating >= 3.5 ? 1 : .88, w = CFG.shopWait, slow = 1 / Math.min(1, fx.speed) + (fx.traffic > 1 ? .15 : 0);
    const wait = type === 'food' ? (w[0] + this.rnd() * (w[1] - w[0])) * (shop?.queue || 1) : 0;
    this.last = from.id; return { type, from, to, pickLen: a.len, tripLen: b.len, pay: Math.round((base + per * b.len + .05 * a.len) * fx.pay * (shop?.pay || 1) * good), pickTime: Math.round((a.len / CFG.pace + CFG.slack) * slow), tripTime: Math.round((b.len / CFG.pace + CFG.slack) * slow * pace), wait, trait, rough: 0, over: 0, stage: 'pick', hard: 0, crash: 0, late: 0, load: 0, ...extra };
  }
}

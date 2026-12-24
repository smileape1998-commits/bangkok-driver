/* อากาศกลางกะ: เมฆมา ฝนตก น้ำขังในซอยต่ำ แล้วค่อยๆ แห้ง พยากรณ์รู้ล่วงหน้าจากหน้าข่าว */
import { CFG } from '../config.js';
const W = CFG.weather, seeded = s => { s = (s % 2147483646) + 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
/* ช่วงฝนของวันนั้นเป็นชั่วโมงในเกม [[เริ่ม, จบ]] วันที่ข่าวบอกว่าฝนทั้งวันไม่ต้องมีเพิ่ม */
export function forecast(seed, day, events = []) {
  if (events.some(e => e.effects?.rain)) return [[0, 24]]; if (day < W.fromDay) return []; const r = seeded(seed * 53 + day * 409); for (let i = 0; i < 4; i++) r();
  if (r() > W.chance) return []; const a = Math.round((15.2 + r() * 4.2) * 2) / 2; return [[a, a + 1.2 + r() * .8]];
}
export const outlook = f => !f.length ? '' : f[0][0] < 14 ? 'ฝนทั้งวัน ซอยต่ำน้ำขัง' : `ฝนอาจมาราว ${Math.floor(f[0][0])}.${f[0][0] % 1 ? '30' : '00'} น.`;
export class Weather {
  constructor(roads, spells = []) { this.spells = spells; this.rain = false; this.cloud = 0; this.wet = 0; this.flood = 0; this.pools = (roads.map.floods || []).map(([road, t, half]) => ({ ...roads.spot({ road, t, side: 1 }), half })).map(p => ({ e: p.e, s: p.s, half: p.half })); if (spells[0]?.[0] < 14) Object.assign(this, { rain: true, cloud: 1, wet: 1, flood: .6 }); }
  /* คืน 'rain' หรือ 'clear' เมื่อฝนเริ่มหรือหยุด */
  step(dt, h) {
    const now = this.spells.some(([a, b]) => h >= a && h < b), soon = this.spells.some(([a, b]) => h >= a - .35 && h < b), was = this.rain, go = (v, to, sec) => v + Math.max(-dt / sec, Math.min(dt / sec, to - v)); this.rain = now;
    this.cloud = go(this.cloud, soon ? 1 : 0, 14); this.wet = go(this.wet, now ? 1 : 0, now ? 6 : W.dry); this.flood = go(this.flood, now ? 1 : 0, now ? W.fill : W.drain); return now === was ? null : now ? 'rain' : 'clear';
  }
  /* ความลึกของน้ำตรงที่อยู่ 0..1 */
  depth(b) { if (this.flood < .15 || b.y > 1) return 0; const p = this.pools.find(p => p.e === b.e && Math.abs(p.s - b.s) < p.half); return p ? this.flood * Math.min(1, (p.half - Math.abs(p.s - b.s)) / 5) : 0; }
}

/* อีเวนต์: จัดตารางทั้งสัปดาห์ให้เจอครบทุกใบ แล้วรวมผลเป็นตัวคูณ เพิ่มใบใหม่ใน data/events.json ได้เลย */
import EVENTS from '../data/events.json' with { type: 'json' };
import NEWS from '../data/news.json' with { type: 'json' };
export { EVENTS };
const seeded = s => { s = (s % 2147483646) + 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* อีเวนต์ของวันที่ day: วันแรก 1 ใบเบาๆ ที่เหลือกระจายให้ครบ วันท้ายๆ มี 2 ใบ */
export function plan(seed, day) {
  const week = Math.floor((day - 1) / 7), d = (day - 1) % 7 + 1, r = seeded(seed * 31 + week * 977 + 5); for (let i = 0; i < 4; i++) r();
  const min = e => week ? 1 : e.minDay || 1, days = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] }, first = EVENTS.filter(e => min(e) <= 1);
  days[1].push(first[Math.floor(r() * first.length)] || EVENTS[0]);
  for (const e of shuffle(EVENTS.filter(e => e !== days[1][0]), r).sort((a, b) => min(b) - min(a))) {   // ใบที่มาได้ช้าสุดเลือกวันก่อน
    const ok = [2, 3, 4, 5, 6, 7].filter(q => q >= min(e)).sort((a, b) => days[a].length - days[b].length || r() - .5); days[ok[0]].push(e);
  }
  for (const q of [2, 3, 4, 5, 6, 7]) for (const e of shuffle(EVENTS, r)) if (days[q].length < (q > 3 ? 2 : 1) && !days[q].includes(e) && !days[q - 1].includes(e) && min(e) <= q) days[q].push(e);
  return days[d];
}
export const byId = id => EVENTS.filter(e => id.split(',').includes(e.id));
export function news(seed, day, events) { const r = seeded(seed * 17 + 3); for (let i = 0; i < 3; i++) r(); const list = shuffle(NEWS, r), n = events.length > 1 ? 1 : 2; return [...events, ...Array.from({ length: n }, (_, i) => list[((day - 1) * 2 + i) % list.length])]; }

/* สรุปผลเป็นคำสั้นๆ ให้หน้าข่าว สร้างจากตัวเลขใน JSON จึงแก้ที่เดียว */
export function tags(e, zones, roads, spots) {
  const f = e.effects || {}, out = [], pct = v => `${v > 1 ? '+' : ''}${Math.round((v - 1) * 100)}%`, hm = h => `${Math.floor(h)}.${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
  if (e.hours) out.push(`${hm(e.hours[0])}–${hm(e.hours[1])} น.`); if (e.zone) out.push('ย่าน' + zones[e.zone].name);
  if (f.speed) out.push(f.speed < 1 ? 'มอไซค์ช้าลง' : 'มอไซค์เร็วขึ้น'); if (f.traffic) out.push(f.traffic > 1 ? 'รถเยอะ' : 'รถน้อย'); if (f.foodJobs) out.push(f.foodJobs > 1 ? 'งานอาหารเพิ่ม' : 'งานอาหารลด'); if (f.personJobs) out.push(f.personJobs > 1 ? 'งานรับคนเพิ่ม' : 'งานรับคนลด');
  if (f.pay) out.push('ค่าจ้าง ' + pct(f.pay)); if (f.shopPay) out.push(`ค่าจ้างร้านนี้ ${pct(f.shopPay)}`); if (f.queue > 1) out.push('รอร้านนาน'); if (f.commission) out.push(`ค่าคอม ${Math.round(f.commission * 100)}%`); for (const c of f.closed || []) out.push('ปิด' + (roads.find(r => r.id === c)?.name || c));
  return out;
}
/* ผลรวม ณ เวลา h (ชั่วโมงในเกม) */
export function effects(events, h, base) {
  const o = { speed: 1, traffic: 1, carSpeed: 1, foodJobs: 1, personJobs: 1, pay: 1, offerGap: 1, commission: base, rain: false, closed: [], from: null, shops: [] };
  for (const e of events) {
    const f = e.effects || {}; if (f.closed) o.closed.push(...f.closed); if (e.hours && (h < e.hours[0] || h >= e.hours[1])) continue;
    for (const k of ['speed', 'traffic', 'carSpeed', 'foodJobs', 'personJobs', 'pay', 'offerGap']) if (f[k]) o[k] *= f[k];
    if (f.commission) o.commission = f.commission; if (f.rain) o.rain = true; if (f.zoneFrom && e.zone) o.from = { zone: e.zone, p: f.zoneFrom }; if (f.shop) o.shops.push({ id: f.shop, weight: f.shopWeight || 1, queue: f.queue || 1, pay: f.shopPay || 1 });
  }
  return o;
}

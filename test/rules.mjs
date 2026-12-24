/* ทดสอบกติกาโดยไม่ต้องเปิดเบราว์เซอร์: npm test */
import assert from 'node:assert/strict';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import MAP from '../src/data/map.json' with { type: 'json' };
import { CFG } from '../src/config.js';
import { Roads } from '../src/game/roads.js';
import { Shift, net } from '../src/game/shift.js';
import { bot } from '../src/game/bot.js';
import { EVENTS, plan, news, tags } from '../src/game/events.js';
import { REG } from '../src/game/regulars.js';
import { PLACES, Jobs } from '../src/game/jobs.js';
const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, ok = t => console.log('ผ่าน', t);

if (isMainThread) {
{ // ข้อมูลอ้างถึงของที่มีจริง
  const roads = MAP.roads.map(r => r.id), known = ['speed', 'traffic', 'carSpeed', 'foodJobs', 'personJobs', 'pay', 'offerGap', 'commission', 'rain', 'closed', 'zoneFrom', 'shop', 'shopWeight', 'queue', 'shopPay'], ids = PLACES.spots.map(p => p.id);
  for (const e of EVENTS) { assert(e.id && e.headline && e.body, 'อีเวนต์ขาดข้อความ ' + e.id); for (const k of Object.keys(e.effects)) assert(known.includes(k), `อีเวนต์ ${e.id} มีผลที่เกมไม่รู้จัก: ${k}`); for (const c of e.effects.closed || []) assert(roads.includes(c), 'ไม่มีถนน ' + c); if (e.effects.shop) assert(ids.includes(e.effects.shop)); if (e.zone) assert(MAP.zones[e.zone]); assert(tags(e, MAP.zones, MAP.roads, PLACES.spots).length); }
  assert.equal(new Set(EVENTS.map(e => e.id)).size, EVENTS.length, 'id อีเวนต์ซ้ำ'); assert.equal(REG.length, 3); for (const r of REG) { assert.equal(r.episodes.length, 3); for (const q of r.episodes) assert(ids.includes(q.to) && q.choices.length === 2); assert(ids.includes(r.from)); } ok('ข้อมูล JSON');
}
{ // ถนนไม่ตัดกันโดยไม่มีแยก และทุกจุดไปถึงกันได้แม้ถนนปิด
  const g = new Roads(MAP), X = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  for (const a of g.edges) for (const b of g.edges) if (a.i < b.i && a.a !== b.a && a.a !== b.b && a.b !== b.a && a.b !== b.b && (a.kind === 'fly') === (b.kind === 'fly')) assert(!(X(a.a, a.b, b.a) * X(a.a, a.b, b.b) < 0 && X(b.a, b.b, a.a) * X(b.a, b.b, a.b) < 0), `ถนนตัดกันไม่มีแยก ${a.road.id} ${b.road.id}`);
  for (const closed of [[], ...EVENTS.map(e => e.effects.closed || [])]) { g.close(closed); const J = new Jobs(g, Math.random), all = [...J.spots.filter(p => !p.blocked), ...J.rest]; for (const a of all) for (const b of all) if (a !== b) assert(g.route(a, b), `ไปไม่ถึง ${a.id} > ${b.id}`); } ok('ทุกจุดไปถึงกันได้');
}
for (let s = 1; s < 60; s++) { const week = new Set(); for (let d = 1; d <= 7; d++) { const e = plan(s, d), n = news(s, d, e); assert(e.length >= 1 && n.length >= 2 && n.length <= 3, 'ข่าวต้องมี 2-3 ข่าว'); for (const q of e) { assert(d >= q.minDay); week.add(q.id); } } assert.equal(week.size, EVENTS.length, 'หนึ่งสัปดาห์ต้องเจออีเวนต์ครบ'); } ok('ตารางอีเวนต์ครบทุกใบใน 7 วัน');
}

/* บอตเล่นครบ 7 วัน */
function week(seed, skill, careless = 0, log = false) {
  const rnd = seeded(seed * 7919 + 13); let money = CFG.startMoney, rating = CFG.rating.start, seen = {}, tired = 0, worst = 0, jobs = 0;
  for (let day = 1; day <= 7; day++) {
    const S = new Shift(MAP, { day, events: plan(seed, day), rating, fatigue: tired, seen, rnd, on: (k, d) => { if (k === 'offer') S.think = 1.5; if (k === 'done' && d.job.guest) S.answer(d.job, 0); } }); S.useToll = seed % 2 === 0; let resting = false, px = 0, pz = 0, stuck = 0;
    for (let i = 0; i < 30 * 700 && !S.done; i++) {
      if (S.offer && (S.think -= 1 / 30) < 0) resting ? S.decline() : S.accept(); if (S.fatigue > 70 && !S.job) resting = true; if (S.fatigue < 15) resting = false;
      let nav = S.nav; if (resting && !S.job) { const q = S.jobs.rest.slice().sort((a, b) => Math.hypot(a.x - S.bike.x, a.z - S.bike.z) - Math.hypot(b.x - S.bike.x, b.z - S.bike.z))[0]; nav = i % 10 ? S.rn : S.rn = S.roads.route(S.here(), q); }
      const inp = nav ? bot(S.bike, nav.pts, S.cars, true, skill) : { steer: 0, gas: false, brake: true }, g = S.target || (resting && S.jobs.rest.find(q => Math.hypot(q.x - S.bike.x, q.z - S.bike.z) < 5)); if (g && Math.hypot(g.x - S.bike.x, g.z - S.bike.z) < 5) { inp.brake = S.bike.v > .2; inp.gas = false; }
      if (careless && rnd() < careless / 30) inp.brake = true; S.step(1 / 30, inp); assert(Number.isFinite(S.bike.x + S.bike.z + S.bike.v), 'ตำแหน่งพัง');
      if (i % 30 === 0) { stuck = (S.job && !S.job.near || nav && resting && !S.resting) && Math.hypot(S.bike.x - px, S.bike.z - pz) < 1 ? stuck + 1 : 0; worst = Math.max(worst, stuck); px = S.bike.x; pz = S.bike.z; }
    }
    const b = S.book, n = net(b); assert.equal(n, b.person + b.food + b.tips - b.commission - Math.round(b.fuel) - b.toll); assert(Number.isInteger(n)); money += n; rating = S.rating; tired = S.fatigue * .3; jobs += b.jobs; if (log) console.log(day, S.events.map(e => e.id).join('+'), 'งาน', b.jobs, 'พลาด', b.missed, 'สุทธิ', n, 'คอม', b.commission, 'น้ำมัน', Math.round(b.fuel), 'ดาว', rating.toFixed(1), 'เหนื่อย', Math.round(S.fatigue));
  } return { money, rating, seen, worst, jobs };
}
/* เล่นหลายสัปดาห์พร้อมกันคนละเธรด */
if (!isMainThread) parentPort.postMessage(week(...workerData));
else {
  const kinds = [['คล่อง', 1, 0], ['ปกติ', .4, .06], ['ช้า', .27, .1]], tasks = kinds.flatMap(([n, k, c]) => [1, 2, 3, 4].map(s => ({ n, args: [s, k, c, s === 1 && process.argv.includes('-v')] }))), left = tasks.slice();
  const lane = async () => { let t; while ((t = left.shift())) t.out = await new Promise((yes, no) => new Worker(new URL(import.meta.url), { workerData: t.args, argv: process.argv.slice(2) }).once('message', yes).once('error', no)); };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, lane));
  for (const [n] of kinds) { const W = tasks.filter(t => t.n === n).map(t => t.out), worst = Math.max(...W.map(w => w.worst)); console.log(`บอต${n}: เงินก่อนจ่ายค่าห้อง ${W.map(w => w.money).join(' ')} (ค่าห้อง ${CFG.rent}) ดาว ${W.map(w => w.rating.toFixed(1)).join(' ')} ค้างนานสุด ${worst} วิ ลูกค้าประจำ ${W.map(w => Object.values(w.seen).reduce((a, b) => a + b, 0)).join(' ')} งาน ${W.map(w => w.jobs).join(' ')}`); assert(worst < 30, 'บอตติดค้าง'); assert(W.every(w => w.money > 1500)); }
  ok('เล่นครบ 7 วัน');
}

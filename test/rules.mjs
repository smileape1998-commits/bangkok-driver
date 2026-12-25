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
import { PLACES, TRAITS, Jobs } from '../src/game/jobs.js';
import * as Story from '../src/game/story.js';
import { FINDS } from '../src/game/finds.js';
import { Cars } from '../src/game/cars.js';
import { pacer } from '../src/world/pace.js';
import { Law } from '../src/game/law.js';
import { newBike, drive } from '../src/game/drive.js';
import LOOKS from '../src/data/looks.json' with { type: 'json' };
import { forecast } from '../src/game/weather.js';
import { Surface } from '../src/game/surface.js';
import { SHOP, kit, gear } from '../src/game/garage.js';
import { check } from './plan.mjs';
const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, ok = t => console.log('ผ่าน', t);

/* บอต 12 สัปดาห์เริ่มก่อนคนละเธรด ระหว่างที่เธรดหลักตรวจกติกา เหลือไว้ 2 คอร์ให้เครื่องยังใช้งานได้ */
const kinds = [['คล่อง', 1, 0], ['ปกติ', .4, .06], ['ช้า', .27, .1]], tasks = kinds.flatMap(([n, k, c]) => [1, 2, 3, 4].map(s => ({ n, args: [s, k, c, s === 1 && process.argv.includes('-v')] }))), left = tasks.slice();
const lane = async () => { let t; while ((t = left.shift())) t.out = await new Promise((yes, no) => new Worker(new URL(import.meta.url), { workerData: t.args, argv: process.argv.slice(2) }).once('message', yes).once('error', no)); };
const bots = isMainThread && Promise.all(Array.from({ length: Math.max(2, Math.min(6, availableParallelism() - 2)) }, lane));
if (isMainThread) {
{ // ข้อมูลอ้างถึงของที่มีจริง
  const roads = MAP.roads.map(r => r.id), known = ['speed', 'traffic', 'carSpeed', 'foodJobs', 'personJobs', 'pay', 'offerGap', 'commission', 'rain', 'closed', 'zoneFrom', 'shop', 'shopWeight', 'queue', 'shopPay'], ids = PLACES.spots.map(p => p.id);
  for (const [k, v] of Object.entries(LOOKS)) { assert(v.name && v.options.length > 1, 'ช่องแต่งรถว่าง ' + k); assert.equal(new Set(v.options.map(o => o[0])).size, v.options.length, 'ตัวเลือกซ้ำ ' + k); for (const [id, t] of v.options) assert(t && (id === '' || /^(#[0-9a-f]{6}|[a-z]+)$/.test(id)), `ตัวเลือกผิดรูปแบบ ${k} ${id}`); }
  for (const e of EVENTS) { assert(e.id && e.headline && e.body, 'อีเวนต์ขาดข้อความ ' + e.id); for (const k of Object.keys(e.effects)) assert(known.includes(k), `อีเวนต์ ${e.id} มีผลที่เกมไม่รู้จัก: ${k}`); for (const c of e.effects.closed || []) assert(roads.includes(c), 'ไม่มีถนน ' + c); if (e.effects.shop) assert(ids.includes(e.effects.shop)); if (e.zone) assert(MAP.zones[e.zone]); assert(tags(e, MAP.zones, MAP.roads, PLACES.spots).length); }
  assert.equal(new Set(EVENTS.map(e => e.id)).size, EVENTS.length, 'id อีเวนต์ซ้ำ'); assert.equal(REG.length, 3); for (const r of REG) { assert.equal(r.episodes.length, 3); for (const q of r.episodes) assert(ids.includes(q.to) && q.choices.length === 2); assert(ids.includes(r.from)); }
  /* ป้ายตึกธรรมดาต้องไม่ชื่อซ้ำหรือคล้ายร้านรับส่ง */
  const bare = t => t.replace(/^ร้าน/, ''), twin = PLACES.signs.filter(t => PLACES.spots.some(p => bare(p.name).includes(bare(t)) || bare(t).includes(bare(p.name)))); assert.equal(PLACES.signs.length, 16, 'ป้ายตึกต้องมี 16 ใบ'); assert.deepEqual(twin, [], 'ป้ายตึกธรรมดาชื่อซ้ำกับร้านรับส่ง ผู้เล่นจะไปผิดที่');
  ok('ข้อมูล JSON');
}
assert.deepEqual(check(), [], 'ผังถนนมีจุดต้องแก้'); ok('ผังถนน');
{ // ถนนไม่ตัดกันโดยไม่มีแยก และทุกจุดไปถึงกันได้แม้ถนนปิด
  const g = new Roads(MAP), X = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  for (const a of g.edges) for (const b of g.edges) if (a.i < b.i && a.a !== b.a && a.a !== b.b && a.b !== b.a && a.b !== b.b && (a.kind === 'fly') === (b.kind === 'fly')) assert(!(X(a.a, a.b, b.a) * X(a.a, a.b, b.b) < 0 && X(b.a, b.b, a.a) * X(b.a, b.b, a.b) < 0), `ถนนตัดกันไม่มีแยก ${a.road.id} ${b.road.id}`);
  for (const closed of [[], ...EVENTS.map(e => e.effects.closed || [])]) { g.close(closed); const J = new Jobs(g, Math.random), all = [...J.spots.filter(p => !p.blocked), ...J.rest, ...J.pumps, ...J.garages]; for (const a of all) for (const b of all) if (a !== b) assert(g.route(a, b), `ไปไม่ถึง ${a.id} > ${b.id}`); } ok('ทุกจุดไปถึงกันได้');
}
{ // มุมลับ: ไปถึงได้ ไม่ทับจุดอื่น และผลที่เขียนไว้เกิดจริง
  const S = new Shift(MAP, { rnd: seeded(5), free: true }), known = ['rest', 'luck', 'reveal', 'photo', 'boost', 'dog', 'gear', 'vip', 'song', 'coin', 'birds']; assert.equal(new Set(FINDS.map(f => f.id)).size, FINDS.length); assert(MAP.cameras.every(id => S.roads.nodes[id].adj.filter(e => e.kind === 'main').length > 2), 'กล้องต้องอยู่แยกใหญ่');
  for (const f of S.finds.list) { assert(f.name && f.hint && f.text && f.gain, f.id); for (const k of Object.keys(f.effect)) assert(known.includes(k), k); assert(S.roads.route(S.here(), f, { toll: true }), 'ไปไม่ถึง ' + f.id); for (const q of [...S.jobs.spots, ...S.jobs.rest, ...S.pumps, ...S.garages, ...S.finds.list]) if (q !== f) assert(Math.hypot(q.x - f.x, q.z - f.z) > 12 || Math.abs(q.y - f.y) > 2, `${f.id} อยู่ชิด ${q.id}`); }
  for (const q of [...S.pumps, ...S.garages]) for (const p of [...S.jobs.spots, ...S.jobs.rest, ...S.pumps, ...S.garages]) if (p !== q) assert(Math.hypot(q.x - p.x, q.z - p.z) > 12, `${q.id} อยู่ชิด ${p.id}`);
  S.fatigue = 90; for (const f of S.finds.list) { Object.assign(S.bike, { x: f.x, y: f.y, z: f.z, e: f.e, s: f.s, v: 0 }); S.step(1 / 30, { steer: 0 }); assert(S.finds.found.has(f.id), 'จอดแล้วไม่เจอ ' + f.id); } assert.equal(S.finds.left.length, 0); assert(S.luck && S.vip && S.fatigue < 30); ok(`มุมลับ ${FINDS.length} แห่ง`);
}
{ // รถในถนน: มอไซค์ไปรออยู่หน้ารถใหญ่ที่ไฟแดง รถเปิดไฟเลี้ยวก่อนเลี้ยว และเลี่ยงรถเสียได้
  const S = new Shift(MAP, { rnd: seeded(31), free: true }), C = S.cars, st = S.cars.stall; assert(st, 'ต้องมีรถเสีย'); let ahead = 0, waits = 0, turns = 0, signed = 0, pass = 0, maxWait = 0; const was = new Map();
  for (let i = 0; i < 30 * 240; i++) { C.step(1 / 30, st, 26, 1); for (const c of C.list) { if (!c.on || c.broken) continue; assert(Number.isFinite(c.x + c.z + c.yaw), 'รถพัง'); maxWait = Math.max(maxWait, c.wait); if (c.turn && !was.get(c)) { const d = Math.abs(Math.sin(c.turn.b.yaw - c.turn.a.yaw)); if (d > .5) { turns++; if (c.sig) signed++; } } was.set(c, c.turn); if (c.e === st.e && c.dir === st.dir && !c.turn) { if (c.at < st.s && c.s >= st.s) pass++; c.at = c.s; } else c.at = 1e9; if (i % 30 === 0 && c.v < .1 && !c.turn && c.e.len - c.s < 22) { waits++; if (c.moto && c.e.len - c.s < 15) ahead++; } } }
  assert(turns > 20 && signed === turns, `ไฟเลี้ยว ${signed}/${turns}`); assert(ahead > 5, 'มอไซค์ต้องไปรอหน้าเส้น'); assert(pass > 3, 'ต้องมีรถผ่านรถเสียไปได้ ' + pass); ok(`รถในถนน (เลี้ยว ${turns} มอไซค์รอหน้ารถ ${ahead} ผ่านรถเสีย ${pass})`);
}
{ // อากาศ ผิวถนน สภาพรถ และนิสัยลูกค้า
  let wetDays = 0; for (let s = 1; s < 200; s++) for (let d = 1; d <= 7; d++) { const f = forecast(s, d, []); if (d === 1) assert(!f.length); if (f.length) { wetDays++; assert(f[0][0] >= 15 && f[0][1] < 22); } } assert(wetDays > 400 && wetDays < 900, wetDays);
  const S = new Shift(MAP, { rnd: seeded(5), day: 2, spells: [[14.2, 15]] }), got = []; S.on = k => got.push(k); S.app = false; for (let i = 0; i < 30 * 60; i++) S.step(1 / 30, { steer: 0 }); assert(S.fx.rain && S.sky.wet > .9 && S.sky.flood > .5); const pool = S.sky.pools[0]; assert(S.sky.depth({ e: pool.e, s: pool.s, y: 0 }) > .4); for (let i = 0; i < 30 * 200; i++) S.step(1 / 30, { steer: 0 }); assert(!S.fx.rain && S.sky.wet === 0 && S.sky.flood === 0); assert(got.includes('rain') && got.includes('clear'));
  const stop = grip => { const b = newBike(S.roads.spot(MAP.start), Math.PI / -2); b.v = 19; let d = 0; for (let i = 0; i < 300 && b.v > 0; i++) { d += b.v / 60; drive(b, { steer: 0, brake: true }, { grip }, S.roads, 1 / 60); } return d; }; assert(stop(.6) > stop(1) * 1.08, 'ถนนเปียกต้องเบรกไกลขึ้น'); assert(stop(.82) < stop(.6), 'ยางใหม่ต้องช่วย');
  const F = new Surface(S.roads), h = F.holes[0], hit = v => { F.cool = 0; F.at = null; return F.step(.02, { x: h.x, z: h.z, y: 0, e: h.e, s: h.s, v }); }; assert.equal(F.holes.length, CFG.surface.holes); assert.equal(hit(15).kind, 'hole'); assert.equal(hit(4), null, 'ขี่ช้าไม่สะเทือน'); assert.equal(F.humps.length, MAP.humps.length); const u = F.humps[0]; F.cool = 0; F.step(.02, { ...u, y: 0, s: u.s - .3, v: 12 }); assert.equal(F.step(.02, { ...u, y: 0, s: u.s + .3, v: 12 })?.kind, 'hump');
  assert.equal(new Set(SHOP.map(g => g.id)).size, SHOP.length); const all = kit(SHOP.map(g => g.id)); assert(all.grip > 0 && all.soft < 1 && all.accel > 1 && all.dry && all.armor < 1); assert.equal(gear(0).g, 1); assert.equal(gear(29, 1).g, 4); assert.equal(gear(2, 4).g, 1);
  const job = (id, over) => S.kept({ trait: TRAITS.find(t => t.id === id), clock: 5, over: 0, rough: 0, crash: 0, ...over }); assert(job('calm') && !job('calm', { over: 9 }) && job('cake') && !job('cake', { rough: 1 }) && !job('rush', { clock: -1 }) && job('chat', { clock: -9 }));
  const G = new Shift(MAP, { rnd: seeded(6), cond: 20, meal: 10 }); G.app = false; const at = (p, n) => { Object.assign(G.bike, { x: p.x, z: p.z, y: 0, e: p.e, s: p.s, v: 0 }); for (let i = 0; i < n; i++) G.step(1 / 30, { steer: 0 }); }; at(G.garages[0], 300); assert(G.cond > 99 && Math.abs(G.book.repair - 80 * CFG.wear.price) < 6, `ค่าซ่อม ${G.book.repair}`); at(G.jobs.rest[0], 90); assert(G.meal > 60 && G.book.meal === CFG.meal.price, 'กินครั้งเดียวพอ'); ok('อากาศ หลุม สภาพรถ ข้าว และนิสัยลูกค้า');
}
{ // ตำรวจ: ฝ่าไฟแดงโดน เลี้ยวซ้ายไม่โดน ไฟเขียวไม่โดน ด่านวัดความเร็ว สายตรวจตามแล้วจับหรือคลาดได้
  const roads = new Roads(MAP), start = roads.spot(MAP.start), n = roads.nodes.b2, e = n.adj.find(q => q.kind === 'main' && Math.abs(q.dx) > .9 && q.b === n);
  const cross = (red, turn) => { const cars = new Cars(roads, seeded(3)), law = new Law(roads, cars, seeded(9), start, { patrol: false }), out = []; law.post.e = null; while ((cars.light(n, e) === 'r') !== red) cars.t += .1; const b = newBike(roads.at(e, e.len - 20, -3), Math.atan2(-e.dx, -e.dz)); b.v = 12; for (let i = 0; i < 90; i++) { if (turn && i > 25 && i < 50) b.yaw += turn * 1.57 / 24; b.x -= Math.sin(b.yaw) * .4; b.z -= Math.cos(b.yaw) * .4; const c = roads.contain(b); b.e = c.e; b.s = c.s; out.push(...law.step(1 / 30, b)); } return out.filter(q => q[0] === 'ticket').length; };
  assert.equal(cross(true, 0), 1, 'ฝ่าไฟแดงต้องโดน'); assert.equal(cross(false, 0), 0, 'ไฟเขียวไม่โดน'); assert.equal(cross(true, 1), 0, 'เลี้ยวซ้ายไม่โดน'); assert.equal(cross(true, -1), 1, 'เลี้ยวขวาตอนแดงต้องโดน');
  const gate = v => { const law = new Law(roads, new Cars(roads, seeded(3)), seeded(9), start, { patrol: false }), P = law.post, out = []; const b = newBike(roads.at(P.e, P.s - 20, -3), Math.atan2(-P.e.dx, -P.e.dz)); b.v = v; for (let i = 0; i < 40 * 30 / v; i++) { b.s += v / 30; Object.assign(b, { x: roads.at(P.e, b.s, -3).x, z: roads.at(P.e, b.s, -3).z }); out.push(...law.step(1 / 30, b, { tired: 0 })); } return out.map(q => q[0]); }; assert.deepEqual(gate(18), ['ticket']); assert.deepEqual(gate(8), ['waved']);
  const chase = run => { const S = new Shift(MAP, { rnd: seeded(21), day: 3 }), got = []; S.on = k => got.push(k); S.app = false; const c = S.law.cop; Object.assign(c.bike, { ...S.bike, x: S.bike.x + 14 }); assert(S.law.seen('red', S.bike)); for (let i = 0; i < 30 * 90 && S.law.chasing; i++) { let p = { steer: 0, gas: false, brake: S.bike.v > .3 }; if (run) { if (i % 300 === 0) S.rn = S.roads.route(S.here(), S.jobs.spots[(i / 300 * 7 + 3) % 22]); if (i % 15 === 0 && S.rn) S.rn = S.roads.route(S.here(), S.rn.pts.at(-1).e ? S.rn.pts.at(-1) : S.here()); p = bot(S.bike, S.rn?.pts, S.cars, false); } S.step(1 / 30, p); } return { got, fine: S.book.fine, on: S.law.chasing }; }; const a = chase(false), z = chase(true); assert(a.got.includes('ticket') && a.fine === 0, 'ใบแรกของวันแค่เตือน'); assert(!z.on, 'การไล่ต้องจบ'); ok(`ตำรวจ (หนีแล้ว: ${z.got.filter(k => ['ticket', 'escaped'].includes(k)).join()} ปรับ ${z.fine})`);
}
{ // ปิดกะ: งานที่รับไว้แล้วต้องได้ทำจนจบ และคำตอบของลูกค้าประจำต้องเข้าบิล
  const put = (S, p) => Object.assign(S.bike, { x: p.x, y: p.y, z: p.z, e: p.e, s: p.s, v: 0 }), run = (S, sec) => { for (let i = 0; i < sec * 30 && !S.done; i++) S.step(1 / 30, { steer: 0 }); }, close = (S, extra) => { const got = []; let bill = null; S.on = (k, d) => { got.push(k); if (k === 'end') bill = d; if (k === 'done' && d.job.guest) S.ask = d.job; }; const [f, t] = [S.jobs.spots[0], S.jobs.spots.find(p => p.kind === 'home')]; S.app = false; S.offer = S.jobs.build('person', f, t, S.here(), S.fx, S.rating, extra); S.t = CFG.shiftSec - 3; S.accept(); return { got, end: () => bill }; };
  const S = new Shift(MAP, { rnd: seeded(8) }), a = close(S); run(S, 10); assert(!S.done && a.got.includes('overtime'), 'รับงานไว้แล้ว กะต้องยังไม่ปิด'); put(S, S.job.from); run(S, 3); assert.equal(S.job.stage, 'trip'); put(S, S.job.to); run(S, 3); assert(S.done && a.end().person > 0, 'งานสุดท้ายต้องได้เงิน');
  const L = new Shift(MAP, { rnd: seeded(8) }), b = close(L); run(L, 300); assert(L.done && b.got.includes('cancel') && L.t < CFG.shiftSec + 120, 'ไม่ไปรับ กะต้องปิดเองในที่สุด'); const T = new Shift(MAP, { rnd: seeded(8) }), c = close(T); put(T, T.job.from); run(T, 3); run(T, 300); assert(T.done && !c.end().jobs && T.t < CFG.shiftSec + 150, 'รับแล้วไม่ไปส่ง กะต้องปิดเองในที่สุด');
  const G = new Shift(MAP, { rnd: seeded(8), day: 1 }), g = G.guests[0], d = close(G, { guest: g }); put(G, G.job.from); run(G, 5); put(G, G.job.to); for (let i = 0; i < 300 && !G.ask; i++) G.step(1 / 30, { steer: 0 }); assert(G.ask && !G.done, 'ถามก่อนแล้วค่อยปิดกะ'); const tips = G.book.tips, r = G.answer(G.ask, 0); run(G, 5); assert(G.done); assert.equal(d.end().tips, tips + r.tip, 'ทิปจากคำตอบต้องอยู่ในบิล');
  /* งานที่ไม่ได้รับ ไม่ว่าปัด หมดเวลา หรือปิดแอป: รางวัลจ่ายสองเท่ายังอยู่และยังคูณสองจริง ลูกค้าประจำกลับมาใหม่ */
  for (const [how, drop] of [['ปัด', S => S.decline()], ['หมดเวลา', S => S.decline(true)], ['ปิดแอป', S => { S.toggleApp(); S.toggleApp(); }]]) { const pay = vip => { const S = new Shift(MAP, { rnd: seeded(8), day: 1 }); S.guests = []; S.vip = vip; S.propose(); const a = S.offer.pay; drop(S); S.propose(); return [a, S.offer.pay]; }; assert.deepEqual(pay(2), pay(0).map(p => p * 2), `${how}งานจ่ายสองเท่าแล้ว รางวัลต้องยังอยู่`); const S = new Shift(MAP, { rnd: seeded(8), day: 1 }), n = S.guests.length; S.offers = 1; S.propose(); assert(S.offer.guest && S.guests.length === n - 1); drop(S); assert.equal(S.guests.length, n, `${how}งานลูกค้าประจำแล้ว เขาต้องกลับมาใหม่`); }
  const V = new Shift(MAP, { rnd: seeded(8), day: 1 }); V.guests = []; V.vip = 2; V.propose(); V.accept(); V.job = null; V.propose(); assert(!V.offer.vip, 'รางวัลใช้ได้ครั้งเดียว'); V.t = CFG.shiftSec; V.job = null; V.step(1 / 30, { steer: 0 }); assert(V.done && !V.offer, 'ปิดกะแล้วการ์ดงานต้องหาย');
  const W = new Shift(MAP, { rnd: seeded(8) }), e = close(W); put(W, W.job.from); run(W, 2); assert.equal(W.job.stage, 'trip'); W.t = CFG.shiftSec; W.job.clock = -60; run(W, 40); assert(!W.done && e.got.includes('overtime'), 'ช้ามากแล้วแต่ของอยู่บนรถ ต้องได้เวลาส่ง'); put(W, W.job.to); run(W, 3); assert(W.done && e.end().person > 0, 'ส่งทันใน 45 วินาทีต้องได้เงิน'); ok('ปิดกะ');
}
{ // เนื้อเรื่อง: บทอ้างถึงของที่มีจริง มาตามวัน พลาดแล้วมาใหม่ และสิ่งที่เลือกเปลี่ยนบทตอนจบ
  const { STORY, CH } = Story, S = new Shift(MAP, { rnd: seeded(4) }), whos = ['', ...Object.keys(STORY.cast)], flags = new Set(CH.flatMap(c => c.choices.flatMap(q => Object.keys(q.set || {})))), line = L => { for (const [w, t, o = {}] of L) { assert(whos.includes(w) && t, 'บทไม่มีคนพูด ' + t); for (const k of Object.keys(o)) assert(['if', 'shot', 'prop', 'sfx', 'clip', 'voice'].includes(k), k); if (o.if) assert(flags.has(o.if.replace('!', '')), 'เงื่อนไขไม่มีใครตั้ง ' + o.if); } };
  assert.equal(new Set(CH.map(c => c.id)).size, CH.length); for (const c of CH) { const f = S.place(c.from), t = S.place(c.to); assert(f && t && STORY.cast[c.who]?.who && (!c.meet || STORY.cast[c.meet]?.who), c.id); assert(Math.hypot(f.x - t.x, f.z - t.z) > 60, 'ใกล้เกินไป ' + c.id); assert(c.lines.length && c.log && c.choices.length === 2); [c.pick, c.end, ...c.choices.map(q => q.reply)].forEach(line); } STORY.mornings.forEach(m => { line(m.lines); assert(S.place(m.at) && STORY.cast[m.who].who); });
  const st = Story.fresh(); assert.equal(Story.next(1, st).ep.id, 'seat'); st.n = 1; assert.equal(Story.next(1, st), null, 'ตอนที่ 2 ต้องรอวันที่ 2'); assert(Story.next(1, { ...st, late: true })); st.n = 6; assert.equal(Story.next(7, st, 5), null, 'ตอนจบต้องข้ามคืนก่อน'); assert(Story.next(7, st, 6)); assert.equal(Story.next(9, { ...st, n: 7 }), null);
  const end = f => Story.lines(CH[6].end, { flags: f }).map(l => l.text).join(); assert.notEqual(end({ open: true }), end({})); assert(end({}).includes(STORY.letter));
  const B = new Shift(MAP, { rnd: seeded(4), day: 1, story: Story.fresh() }); B.offers = 1; B.propose(); assert(B.offer.guest.story); B.decline(); B.propose(); assert(!B.offer.guest?.story); B.decline(); B.propose(); assert(B.offer.guest?.story, 'ปัดแล้วต้องกลับมา'); B.accept(); const go = p => { Object.assign(B.bike, { x: p.x, y: p.y, z: p.z, e: p.e, s: p.s, v: 0 }); for (let i = 0; i < 60; i++) B.step(1 / 30, { steer: 0 }); }, j = B.job; B.cond = 50; go(j.from); assert.equal(j.stage, 'trip'); assert.equal(B.book.repair, 0, 'รับเฮียช้างที่อู่ต้องไม่เสียค่าซ่อม'); go(j.to); assert.equal(B.story.n, 1); assert.deepEqual(B.told, [0]); B.answer(j, 0); assert(B.book.tips >= 20); ok(`เนื้อเรื่อง ${CH.length} ตอน`);
}
{ // ปรับคุณภาพภาพเอง: ms(รอบ, ความคม, ระยะรายละเอียด) = เวลาต่อเฟรมของเครื่องสมมติ คืนค่าตอนจบ และจำนวนครั้งที่เปลี่ยนใน 100 รอบท้าย
  const run = ms => { let px = 1, near = 1, late = 0, i = 0; const tune = pacer((a, b) => { px = a; near = b; if (i > 300) late++; }); for (; i < 400; i++) tune(Math.max(16.7, ms(i, px, near))); return { px, near, late }; }, full = { px: 1, near: 1, late: 0 };
  assert.deepEqual(run(() => 9), full); assert.deepEqual(run(i => i < 6 ? 60 : 9), full, 'ช้าแค่ตอนโหลด ต้องกลับมาชัด'); assert.deepEqual(run(() => 33.3), full, 'จอที่ให้แค่ 30 ภาพต่อวินาที ลดไปก็ไม่ช่วย ต้องคงภาพเต็ม');
  const gpu = run((i, a) => 4 + 26 * a * a), cpu = run((i, a, k) => 5 + 24 * k); assert(gpu.px < 1 && gpu.near === 1 && gpu.late < 5, `ช้าเพราะพิกเซล ${JSON.stringify(gpu)}`); assert(cpu.px === 1 && cpu.near < 1 && cpu.late < 5, `ช้าเพราะโมเดล ${JSON.stringify(cpu)}`); ok('ปรับคุณภาพภาพเอง');
}
for (let s = 1; s < 60; s++) { const week = new Set(); for (let d = 1; d <= 7; d++) { const e = plan(s, d), n = news(s, d, e); assert(e.length >= 1 && n.length >= 2 && n.length <= 3, 'ข่าวต้องมี 2-3 ข่าว'); for (const q of e) { assert(d >= q.minDay); week.add(q.id); } } assert.equal(week.size, EVENTS.length, 'หนึ่งสัปดาห์ต้องเจออีเวนต์ครบ'); } ok('ตารางอีเวนต์ครบทุกใบใน 7 วัน');
{ // คนเดินถนนมีธุระ: หลบของบนทางเท้า ไม่ลงถนน แวะแผงลอยทีละคน ได้ถุงกลับไป คุยกันเป็นคู่ และไม่มีใครค้าง
  const S = new Shift(MAP, { rnd: seeded(17), free: true }), P = S.people, walls = [], stalls = [], put = (e, s, o) => { const q = S.roads.at(e, s, o); return [q.x, q.z]; }, did = { shop: 0, phone: 0, chat: 0 }, act = {}, idle = {}; let steps = 0, hit = 0, bags = 0;
  for (const e of P.walks) for (const g of [1, -1]) for (let s = 14, i = 0; s < e.len - 14; s += 8.5, i++) if (i % 5 === 2) { const [x, z] = put(e, s, g * (e.w + 2.6)); stalls.push({ x, z }); for (const a of [-1, -.35, .35, 1]) walls.push([...put(e, s + a, g * (e.w + 2.6)), .5]); } else walls.push([...put(e, s, g * (e.w + 1.5 + i % 3 * .7)), .3]);
  assert.equal(P.visit(walls, stalls).length, stalls.length, 'แผงริมถนนใหญ่ต้องแวะได้ทุกแผง');
  for (let i = 0; i < 30 * 180; i++) {
    S.cars.step(1 / 30, S.bike, 26, 1); P.step(1 / 30, S.bike); const guests = new Set(), dry = i < 30 * 150; P.wet = !dry;
    for (const c of P.list) {
      if (!c.on) continue; const lane = Math.abs(c.o) - c.e.w; assert(Number.isFinite(c.x + c.z + c.yaw), 'คนพัง'); if (c.bag) bags++;
      if (c.mode === 'walk') { steps++; assert(lane > .4 && lane < 3.4, 'คนเดินหลุดทางเท้า ' + lane); if (walls.some(([x, z, r]) => Math.abs(x - c.x) < 1 && Math.hypot(x - c.x, z - c.z) < r + .1)) hit++; idle[c.i] = c.v ? 0 : (idle[c.i] || 0) + 1; assert(idle[c.i] < 30, 'คนเดินค้าง'); }
      if (c.mode === 'stop') { assert(c.t < c.hold + .1, 'หยุดนานเกิน'); if (act[c.i] !== c.act) { did[c.act]++; assert(dry || c.act === 'shop' || i < 30 * 150 + 2, 'ฝนตกแล้วต้องไม่หยุดยืนเล่น'); } if (c.act === 'shop') { assert(c.buy.guest === c && !guests.has(c.buy), 'แผงหนึ่งมีลูกค้าทีละคน'); guests.add(c.buy); } if (c.act === 'chat' && c.t < c.hold - .5) assert.equal(c.mate?.mate, c, 'คุยกันต้องเป็นคู่'); }
      act[c.i] = c.mode === 'stop' ? c.act : null;
    }
  }
  assert(did.shop > 8 && did.phone > 15 && did.chat > 0 && bags > 0, 'ต้องมีครบทุกธุระ ' + JSON.stringify(did)); assert(hit / steps < .005, 'คนเดินทะลุของ ' + hit); ok(`ธุระของคนเดินถนน (ซื้อของ ${did.shop} ดูมือถือ ${did.phone} คุยกัน ${did.chat / 2} คู่)`);
}
}

/* บอตเล่นครบ 7 วัน */
function week(seed, skill, careless = 0, log = false) {
  const rnd = seeded(seed * 7919 + 13); let money = CFG.startMoney, rating = CFG.rating.start, seen = {}, story = Story.fresh(), tired = 0, worst = 0, jobs = 0, tank = 100, fines = 0, dry = 0, cond = 100, meal = 90, fix = 0, eat = 0, kept = 0, asked = 0, jolts = 0; const why = {};
  for (let day = 1; day <= 7; day++) {
    const ev = plan(seed, day), S = new Shift(MAP, { day, events: ev, spells: forecast(seed, day, ev), cond, meal: Math.max(60, meal), rating, fatigue: tired, tank, seen, story, rnd, on: (k, d) => { if (k === 'offer') S.think = 1.5; if (k === 'empty') dry++; if (k === 'jolt') jolts++; if (k === 'done' && d.job.trait) { asked++; if (d.kept) kept++; } if (k === 'ticket' && d.amount) why[d.kind + '/' + d.how] = (why[d.kind + '/' + d.how] || 0) + 1; if (k === 'done' && d.job.guest) S.answer(d.job, 0); } }); S.useToll = seed % 2 === 0; let obey = true, resting = false, gas = false, shop = false, px = 0, pz = 0, stuck = 0;
    for (let i = 0; i < 30 * 800 && !S.done; i++) {
      if (S.offer && (S.think -= 1 / 30) < 0) resting || gas || shop ? S.decline() : S.accept(); if (S.tank < CFG.tank.low && !S.job) gas = true; if (S.tank > 95) gas = false; if (S.cond < 35 && !S.job) shop = true; if (S.cond > 98) shop = false; if (S.fatigue > 70 && !S.job) resting = true; if (S.fatigue < 15) resting = false;
      if (S.bike.e !== S.oe) { S.oe = S.bike.e; obey = rnd() > careless * 3; } let nav = S.nav; const stop = gas ? S.pumps : shop ? S.garages : S.jobs.rest; if ((resting || gas || shop) && !S.job) { const q = stop.slice().sort((a, b) => Math.hypot(a.x - S.bike.x, a.z - S.bike.z) - Math.hypot(b.x - S.bike.x, b.z - S.bike.z))[0]; nav = i % 10 ? S.rn : S.rn = S.roads.route(S.here(), q); }
      const inp = nav ? bot(S.bike, nav.pts, S.cars, true, skill, obey) : { steer: 0, gas: false, brake: true }, g = S.target || ((resting || gas || shop) && stop.find(q => Math.hypot(q.x - S.bike.x, q.z - S.bike.z) < 5)); if (g && Math.hypot(g.x - S.bike.x, g.z - S.bike.z) < 5) { inp.brake = S.bike.v > .2; inp.gas = false; }
      if (S.law.ahead && skill > .3 && S.bike.v > 9 && !careless) inp.gas = false, inp.brake = S.bike.v > 10;
      if (careless && rnd() < careless / 30) inp.brake = true; S.step(1 / 30, inp); assert(Number.isFinite(S.bike.x + S.bike.z + S.bike.v), 'ตำแหน่งพัง');
      if (i % 30 === 0) { stuck = (S.job && !S.job.near || nav && resting && !gas && !shop && !S.resting) && Math.hypot(S.bike.x - px, S.bike.z - pz) < 1 ? stuck + 1 : 0; worst = Math.max(worst, stuck); px = S.bike.x; pz = S.bike.z; }
    }
    const b = S.book, n = net(b); assert.equal(n, b.person + b.food + b.tips - b.commission - Math.round(b.fuel) - b.toll - b.fine - Math.round(b.repair) - b.meal); assert(Number.isInteger(n)); money += n; rating = S.rating; story = S.story; tired = S.fatigue * .3; tank = S.tank; cond = S.cond; meal = S.meal; fix += Math.round(b.repair); eat += b.meal; fines += b.fine; jobs += b.jobs; if (log) console.log(day, S.events.map(e => e.id).join('+'), 'งาน', b.jobs, 'พลาด', b.missed, 'สุทธิ', n, 'คอม', b.commission, 'น้ำมัน', Math.round(b.fuel), 'ค่าปรับ', b.fine, 'ดาว', rating.toFixed(1), 'เหนื่อย', Math.round(S.fatigue));
  } return { money, rating, seen, story: story.n, worst, jobs, fines, dry, why, fix, eat, kept, asked, jolts };
}
if (!isMainThread) parentPort.postMessage(week(...workerData));
else {
  await bots;
  for (const [n] of kinds) { const W = tasks.filter(t => t.n === n).map(t => t.out), worst = Math.max(...W.map(w => w.worst)); console.log(`บอต${n}: เงินก่อนจ่ายค่าห้อง ${W.map(w => w.money).join(' ')} (ค่าห้อง ${CFG.rent}) ดาว ${W.map(w => w.rating.toFixed(1)).join(' ')} ค้างนานสุด ${worst} วิ ลูกค้าประจำ ${W.map(w => Object.values(w.seen).reduce((a, b) => a + b, 0)).join(' ')} เนื้อเรื่อง ${W.map(w => w.story).join(' ')} งาน ${W.map(w => w.jobs).join(' ')} ค่าปรับ ${W.map(w => w.fines).join(' ')} (${JSON.stringify(W.map(w => w.why).reduce((a, w) => { for (const k in w) a[k] = (a[k] || 0) + w[k]; return a; }, {}))}) น้ำมันหมด ${W.map(w => w.dry).join(' ')} ซ่อม ${W.map(w => w.fix).join(' ')} ข้าว ${W.map(w => w.eat).join(' ')} ทำตามที่ขอ ${W.map(w => w.kept + '/' + w.asked).join(' ')} ตกหลุม ${W.map(w => w.jolts).join(' ')}`); assert(worst < 30, 'บอตติดค้าง'); assert(W.every(w => w.money > 1500)); assert(W.every(w => w.story === Story.CH.length), 'เล่นครบ 7 วันต้องได้เห็นเนื้อเรื่องครบ'); }
  ok('เล่นครบ 7 วัน');
}

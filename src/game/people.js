/* คนเดินเท้ารอบตัวผู้เล่น: เดินบนทางเท้า ถึงแยกใหญ่ก็รอไฟแล้วข้ามทางม้าลาย ชนไม่ได้ คนจะกระโดดหลบ
   เมื่อฉากเรียก visit() คนจะมีธุระของตัวเองด้วย: เดินหลบของที่ขวาง แวะซื้อของที่แผงลอย หยุดดูมือถือ เจอคนรู้จักก็หยุดคุย
   (ตัวจำลองใน test/ ไม่เรียก visit พฤติกรรมเดิมจึงไม่เปลี่ยน และธุระใช้ตัวสุ่มของตัวเอง) */
import { CFG } from '../config.js';
const BAR = 10, MID = 2.1;   // ทางม้าลายอยู่ห่างกลางแยกเท่านี้ (ตรงกับที่วาดใน city.js) และแนวเดินปกติห่างขอบถนน
const big = n => n.adj.filter(e => e.kind === 'main').length > 2;
const onward = (n, e) => { const M = n.adj.filter(q => q.kind === 'main'); return M.length === 2 ? M[M[0] === e ? 1 : 0] : null; };   // ถนนโค้ง: ท่อนถัดไปที่ทางเท้าต่อถึงกัน
const own = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export class People {
  constructor(roads, cars, rnd) {
    this.roads = roads; this.cars = cars; this.rnd = rnd; this.walks = roads.edges.filter(e => e.kind === 'main' && e.len > 24); this.bars = this.walks.filter(e => e.len > 40).flatMap(e => [e.a, e.b].filter(big).map(n => ({ e, n })));
    this.list = Array.from({ length: CFG.people }, (_, i) => ({ i, on: false, mode: 'walk', x: 0, z: 0, yaw: 0, v: 0, step: 0, hop: 0, cool: 0, born: 0 })); this.live = false; this.wet = false;
  }
  /* บอกว่าบนทางเท้ามีอะไรขวาง [x, z, รัศมี] และแผงลอยอยู่ไหน { x, z } คืนแผงลอยที่ริมถนนใหญ่ (คนแวะได้) */
  visit(walls, stalls) {
    const side = new Map(), R = this.roads, put = (x, z) => { let best = null; for (const e of this.walks) { const n = R.near(e, x, z); if (n.d > e.w + .2 && n.d < e.w + 3.7 && n.s > 1 && n.s < e.len - 1 && (!best || n.d - e.w < best.lane)) best = { e, s: n.s, lane: n.d - e.w, side: (x - n.cx) * -e.dz + (z - n.cz) * e.dx > 0 ? 1 : -1 }; } return best; }, on = q => { let L = side.get(q.e); if (!L) side.set(q.e, L = { 1: { walls: [], stalls: [] }, [-1]: { walls: [], stalls: [] } }); return L[q.side]; };
    for (const [x, z, r] of walls) { const q = put(x, z); if (q) on(q).walls.push({ s: q.s, lane: q.lane, r }); } this.stalls = []; for (const p of stalls) { const q = put(p.x, p.z); if (q) { const k = { ...q, at: p, front: Math.max(.6, q.lane - 1.3), guest: null }; on(q).stalls.push(k); this.stalls.push(k); } }
    this.side = side; this.live = true; this.dice = own(9176); for (const c of this.list) this.errand(c); return this.stalls;
  }
  /* ธุระของแต่ละคน: แนวเดินประจำ และอีกกี่วินาทีจะหยุดดูมือถือ */
  errand(c) { const r = this.dice; Object.assign(c, { keep: 1.55 + r() * .85, idle: 12 + r() * 40, act: null, t: 0, hold: 0, bag: false, shy: 0, buy: null, mate: null }); }
  /* แนวเดินที่โล่ง: ดูของใน 3.6 เมตรข้างหน้า แล้วเลือกช่องที่ใกล้แนวเดิมที่สุด */
  lane(c, now) {
    const want = c.buy ? c.buy.front : c.keep, L = this.side.get(c.e)?.[c.side]?.walls; if (!L) return want; const no = []; for (const w of L) { const d = (w.s - c.s) * c.dir; if (d > -w.r - .3 && d < 3.6 && (!c.buy || Math.abs(w.s - c.buy.s) > 1.4 || w.lane < c.buy.front)) no.push([w.lane - w.r - .42, w.lane + w.r + .42]); }
    /* คนด้วยกันก็หลบ: คนสวนหลบคนละข้าง */
    for (const m of this.list) if (m !== c && m.on && m.e === c.e && m.side === c.side && m !== c.mate && (m.mode === 'walk' || m.mode === 'stop')) { const d = (m.s - c.s) * c.dir, w = Math.abs(m.o) - c.e.w; if (d > -.1 && d < (m.dir === c.dir && m.mode === 'walk' ? (c.pace > m.pace ? 1.5 : 0) : 3.4)) no.push([w - .6, w + .6]); } if (!no.length) return want;
    let best = now, cost = 1e9; for (const v of [want, ...no.flat()]) { if (v < .5 || v > 3.15 || no.some(([a, b]) => v > a + .001 && v < b - .001)) continue; const k = Math.abs(v - now) + Math.abs(v - want) * .6 + (v - now) * c.side * c.dir * .15; if (k < cost) { cost = k; best = v; } } return best;
  }
  /* o = ระยะเยื้องจากกลางถนน */
  put(c) { const q = this.roads.at(c.e, c.s, c.o); c.x = q.x + (c.px || 0); c.z = q.z + (c.pz || 0); }
  place(c, p, lo, hi) {
    c.on = false; this.free(c); for (let k = 0; k < 8; k++) {
      const bar = this.rnd() < .5, b = bar && this.bars[Math.floor(this.rnd() * this.bars.length)], e = b ? b.e : this.walks[Math.floor(this.rnd() * this.walks.length)], side = this.rnd() < .5 ? 1 : -1, s = b ? (b.n === e.a ? BAR : e.len - BAR) : 8 + this.rnd() * (e.len - 16), q = this.roads.at(e, s, 0), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < lo || d > hi) continue;
      Object.assign(c, { on: true, mode: b ? 'wait' : 'walk', e, n: b?.n, s, side, o: side * (e.w + MID), dir: this.rnd() < .5 ? 1 : -1, pace: 1.5 + this.rnd() * .9, px: 0, pz: 0, hop: 0, cool: 0, born: c.born + 1 }); if (this.live) { this.errand(c); if (b) this.queue(c, true); else c.o = side * (e.w + this.lane(c, c.keep)); } this.put(c); return;
    }
  }
  /* ที่ยืนรอข้ามถนน คนละช่องไม่ซ้อนกัน เดินเข้าไปเอง (now = อยู่ตรงนั้นเลย) */
  queue(c, now) {
    const b = c.n === c.e.a ? BAR : c.e.len - BAR, r = this.dice, L = this.list.filter(m => m !== c && m.on && m.mode === 'wait' && m.e === c.e && m.n === c.n && m.side === c.side && m.post); let best = null, k = 1e9;
    for (let i = 0; i < 8; i++) { const s = b + (i % 4 - 1.5) * .95, o = .85 + (i >> 2) * .95, d = Math.abs(s - c.s) + Math.abs(o + c.e.w - Math.abs(c.o)) + r() * .8 + (L.some(m => Math.hypot(m.post.s - s, m.post.o - o) < .7) ? 9 : 0); if (d < k) { k = d; best = { s: s + (r() - .5) * .16, o: o + (r() - .5) * .16 }; } }
    c.post = best; if (now) { c.s = best.s; c.o = c.side * (c.e.w + best.o); }
  }
  settle(c, dt) { const a = c.post.s - c.s, o = c.side * (c.e.w + c.post.o) - c.o, l = Math.hypot(a, o), k = 1.2 * dt; if (l < .02) return; if (l > k * 2) { c.v = 1.2; c.yaw = Math.atan2(-c.e.dx * a + c.e.dz * o, -c.e.dz * a - c.e.dx * o); } const m = Math.min(1, k / l); c.s += a * m; c.o += o * m; }
  free(c) { if (c.buy?.guest === c) c.buy.guest = null; c.buy = null; if (c.mate) { const m = c.mate; c.mate = m.mate = null; if (m.mode === 'stop') m.t = m.hold; } }
  /* หยุดทำธุระ act = shop ซื้อของ, phone ดูมือถือ, chat คุย */
  stop(c, act, hold) { Object.assign(c, { mode: 'stop', act, t: 0, hold }); }
  busy(c, dt) {
    c.t += dt; if (c.t < c.hold) return; if (c.act === 'shop') c.bag = true; this.free(c); c.mode = 'walk'; c.act = null; c.idle = 20 + this.dice() * 45; c.shy = 25;
  }
  habit(c, dt) {
    const r = this.dice, now = Math.abs(c.o) - c.e.w, to = this.lane(c, now), k = c.v * .55 * dt; c.o = c.side * (c.e.w + now + clamp(to - now, -k, k)); c.shy -= dt; c.idle -= dt; const L = this.side.get(c.e)?.[c.side];
    if (c.buy) { const d = (c.buy.s - c.s) * c.dir; if (d < .12) { if (Math.abs(now - c.buy.front) < .7) this.stop(c, 'shop', 14 + r() * 8); else this.free(c); } return; }
    if (this.wet) return;
    if (!c.bag && L) for (const q of L.stalls) { const d = (q.s - c.s) * c.dir; if (d > 2.4 && d < 5 && q !== c.pass) { c.pass = q; if (!q.guest && q.at.open !== false && r() < .45) { q.guest = c; c.buy = q; return; } } }
    if (c.shy <= 0) for (const m of this.list) if (m !== c && m.on && m.mode === 'walk' && m.e === c.e && m.side === c.side && m.dir !== c.dir && !m.buy && m.shy <= 0 && Math.abs(m.s - c.s) < 1.5) { c.shy = m.shy = 25; if (r() < .4) { const h = 7 + r() * 7; c.mate = m; m.mate = c; this.stop(c, 'chat', h); this.stop(m, 'chat', h + .4); return; } }
    if (c.idle <= 0) { c.idle = 30 + r() * 50; this.stop(c, 'phone', 5 + r() * 6); }
  }
  /* คืนคนที่มอไซค์เกือบชน */
  step(dt, b) {
    let scare = null; const road = [];
    for (const c of this.list) {
      const d = c.on ? Math.hypot(c.x - b.x, c.z - b.z) : 1e9; if (d > 105) { this.place(c, b, this.started ? 45 : 14, 95); continue; } c.v = 0; c.cool -= dt;
      const along = d => Math.atan2(-c.e.dx * d, -c.e.dz * d), over = d => Math.atan2(c.e.dz * d, -c.e.dx * d);
      if (c.mode === 'walk') {
        c.v = c.pace * (this.wet ? c.rush || 1.3 : 1); c.s += c.dir * c.v * dt; c.yaw = along(c.dir); const n = c.dir < 0 ? c.e.a : c.e.b, left = c.dir < 0 ? c.s : c.e.len - c.s; if (this.live) { const o = c.o; this.habit(c, dt); c.yaw = Math.atan2(-c.e.dx * c.dir * c.v * dt + c.e.dz * (c.o - o), -c.e.dz * c.dir * c.v * dt - c.e.dx * (c.o - o)); if (c.mode === 'stop') c.v = 0; }
        if (left < BAR) {
          const e = onward(n, c.e);
          if (e) { if (left <= 0) { this.free(c); const x = c.x - c.px, z = c.z - c.pz, dir = e.a === n ? 1 : -1; c.o *= c.dir * dir; c.side = Math.sign(c.o); Object.assign(c, { e, dir, s: dir > 0 ? 0 : e.len, px: 0, pz: 0 }); this.put(c); c.px = x - c.x; c.pz = z - c.z; } }
          else { this.free(c); c.s = c.dir < 0 ? BAR : c.e.len - BAR; if (big(n) && c.e.len > 40) { c.mode = 'wait'; c.n = n; if (this.live) this.queue(c); } else c.dir *= -1; }
        }
      }
      else if (c.mode === 'stop') { this.busy(c, dt); if (c.act === 'shop') c.yaw = over(c.side); else if (c.act === 'chat' && c.mate) c.yaw = Math.atan2(-(c.mate.x - c.x), -(c.mate.z - c.z)); }
      else if (c.mode === 'wait') { c.yaw = over(-c.side); if (this.live && c.post) this.settle(c, dt); const r = this.cars.redFor(c.n, c.e); if (r >= .6 && r < 2) { c.mode = 'cross'; c.dir = -c.side; } }
      else { c.v = 2.5; c.o += c.dir * c.v * dt; c.yaw = over(c.dir); road.push(c); if (c.o * c.dir > c.e.w + MID) { c.o = c.dir * (c.e.w + MID); c.side = c.dir; c.mode = 'walk'; c.dir = c.n === c.e.a ? 1 : -1; } }
      const near = (b.y || 0) < 2 && d < 1.7 + Math.min(2, Math.abs(b.v) * .1);
      if (near && Math.abs(b.v) > 2 && c.hop <= 0 && c.mode === 'cross') { const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), l = (c.x - b.x) * -fz + (c.z - b.z) * fx > 0 ? 1 : -1; c.hop = .5; c.hx = -fz * l * 6; c.hz = fx * l * 6; if (c.cool <= 0 && Math.abs(b.v) > 4) { c.cool = 4; scare = c; } }
      if (c.hop > 0) { c.hop -= dt; c.px += c.hx * dt; c.pz += c.hz * dt; } else { c.px -= c.px * Math.min(1, dt * 1.2); c.pz -= c.pz * Math.min(1, dt * 1.2); }
      this.put(c); c.step += c.v * dt * 3.4;
    }
    this.started = true; this.cars.folk = road; return scare;
  }
}

/* รถในถนน: ชิดซ้ายแบบไทย มีไฟแดง วนอยู่รอบตัวผู้เล่นเท่านั้น มอไซค์แทรกระหว่างเลนและไปรออยู่หน้ารถที่ไฟแดง */
import { CFG } from '../config.js';
const LANE = [2, 5.2], lerp = (a, b, k) => a + (b - a) * k;
export const KINDS = ['taxi', 'sedan', 'tuktuk', 'pickup', 'bus', 'moto'], LEN = { taxi: 5, sedan: 5, tuktuk: 3.6, pickup: 5.8, bus: 10, moto: 2.4 }, WID = { taxi: 2.2, sedan: 2.2, tuktuk: 1.7, pickup: 2.3, bus: 2.8, moto: .8 };
const GAPS = [3.6, 6.6];   // ช่องที่มอไซค์แทรกได้: ระหว่างเลน และชิดขอบทาง
const pick = r => r < .34 ? 'taxi' : r < .66 ? 'sedan' : r < .8 ? 'tuktuk' : r < .94 ? 'pickup' : 'bus';
export class Cars {
  constructor(roads, rnd = Math.random) {
    this.roads = roads; this.rnd = rnd; this.t = 0; this.main = roads.edges.filter(e => e.kind === 'main'); this.list = []; this.folk = []; this.honk = null; this.hush = 0;
    for (let i = 0; i < CFG.carsMax + CFG.motos; i++) { const kind = i < CFG.carsMax ? pick(((i * 7) % 20 + .5) / 20) : 'moto'; this.list.push({ i, kind, moto: kind === 'moto', len: LEN[kind], wid: WID[kind], tint: rnd(), on: false, x: 0, z: 0, yaw: 0, v: 0, off: 0, wait: 0, sig: 0, j: -1 }); }
    [this.X, this.Z, this.R, this.FX, this.FZ] = Array.from({ length: 5 }, () => new Float64Array(this.list.length + 8));   // เผื่อรถเสียที่เพิ่มทีหลัง
  }
  /* รถเสียหนึ่งคันต่อกะ เปิดไฟกะพริบขวางเลนซ้าย ให้พ้นจุดใน avoid */
  breakdown(avoid) {
    for (let k = 0; k < 40; k++) { const e = this.main[Math.floor(this.rnd() * this.main.length)]; if (this.roads.shut(e) || e.len < 64) continue; const dir = this.rnd() < .5 ? 1 : -1, s = e.len * (.35 + this.rnd() * .25), q = this.pos(e, dir, s, LANE[1]); if (avoid.some(p => Math.hypot(p.x - q.x, p.z - q.z) < 20)) continue; const c = { i: this.list.length, kind: 'pickup', len: LEN.pickup, wid: WID.pickup, tint: .5, on: true, broken: true, ...q, v: 0, off: LANE[1], e, dir, s, lane: 1, wait: 0, sig: 2, slow: false }; this.list.push(c); return this.stall = c; } return null;
  }
  light(n, e) { if (n.adj.filter(q => q.kind === 'main').length < 3) return 'g'; const A = Math.abs(e.dx) > Math.abs(e.dz), k = (this.t + (n.x * .13 + n.z * .07 + 900)) % 18; return A ? k < 8 ? 'g' : 'r' : k >= 9 && k < 17 ? 'g' : 'r'; }
  /* ไฟแดงของถนน e ที่แยก n ติดมากี่วินาทีแล้ว (-1 = ไม่แดง) คนข้ามใช้ดูจังหวะออกตัว */
  redFor(n, e) { if (this.light(n, e) === 'g') return -1; const k = (this.t + (n.x * .13 + n.z * .07 + 900)) % 18; return Math.abs(e.dx) > Math.abs(e.dz) ? k - 8 : k >= 17 ? k - 17 : k + 1; }
  place(c, p, lo, hi) {
    for (let i = 0; i < 14; i++) {
      const e = this.main[Math.floor(this.rnd() * this.main.length)]; if (this.roads.shut(e) || e.len < 26) continue; const dir = this.rnd() < .5 ? 1 : -1, s = 8 + this.rnd() * (e.len - 16), lane = c.kind === 'bus' ? 1 : this.rnd() < .5 ? 0 : 1, off = c.moto ? GAPS[lane] : LANE[lane], q = this.pos(e, dir, s, off), d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < lo || d > hi || this.list.some(o => o !== c && o.on && Math.hypot(o.x - q.x, o.z - q.z) < (c.moto ? 6 : 11))) continue;
      Object.assign(c, q, { on: true, e, dir, s, lane, off, want: off, v: 6, wait: 0, turn: null, next: null, sig: 0, block: 0, angry: 0 }); return true;
    } c.on = false; return false;
  }
  pos(e, dir, s, off) { const q = this.roads.at(e, dir > 0 ? s : e.len - s, -off * dir); return { x: q.x, z: q.z, yaw: Math.atan2(-e.dx * dir, -e.dz * dir) }; }
  /* เลือกถนนถัดไปไว้ก่อนถึงแยก จะได้เปิดไฟเลี้ยวทัน */
  plan(c) {
    const n = c.dir > 0 ? c.e.b : c.e.a, next = n.adj.filter(e => e !== c.e && e.kind === 'main' && !this.roads.shut(e)); if (!next.length) { c.next = { dead: true }; return; }
    const e = next[Math.floor(this.rnd() * next.length)], dir = e.a === n ? 1 : -1, k = c.dir * dir * (c.e.dx * e.dz - c.e.dz * e.dx); c.next = { e, dir }; c.sig = next.length < 2 ? 0 : k > .4 ? 1 : k < -.4 ? -1 : 0;   // ถนนโค้งที่ไม่มีทางเลือกไม่ต้องเปิดไฟเลี้ยว
  }
  step(dt, p, want, speed = 1, wet = 0) {
    this.t += dt; this.honk = null; this.hush -= dt; const bikes = CFG.carsMax + Math.round(Math.min(CFG.motos, CFG.motos * (.45 + .5 * want / CFG.cars))); want = Math.min(CFG.carsMax, Math.round(want));
    /* ตำแหน่งรถทุกคันในอาร์เรย์ตัวเลข: คัดคันที่อยู่ไกลทิ้งได้เร็วก่อนคิดละเอียด */
    const live = this.list.filter(o => o.on), n = live.length, X = this.X, Z = this.Z, R = this.R; for (const c of this.list) c.j = -1; live.forEach((o, j) => { o.j = j; X[j] = o.x; Z[j] = o.z; R[j] = o.broken ? 37 : 24; });
    const F = this.folk, nf = F.length; if (this.FX.length < nf) { this.FX = new Float64Array(nf * 2); this.FZ = new Float64Array(nf * 2); } const FX = this.FX, FZ = this.FZ; for (let j = 0; j < nf; j++) { FX[j] = F[j].x; FZ[j] = F[j].z; }
    const one = (c, i) => {
      if (c.broken) return; if (i < CFG.carsMax ? i >= want : i >= bikes) { if (c.on && Math.hypot(c.x - p.x, c.z - p.z) > 70) c.on = false; if (!c.on) return; }
      if (!c.on) { this.place(c, p, this.t < 1 ? 45 : 75, 150); return; } if (Math.hypot(c.x - p.x, c.z - p.z) > 165 || c.wait > 14) { this.place(c, p, 85, 155); return; }
      const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); let goal = c.moto ? CFG.motoSpeed * (.85 + c.tint * .3) * (1 - wet * .2) : CFG.carSpeed * speed * (c.kind === 'bus' ? .75 : .85 + c.tint * .3), mine = false, dodge = false; const room = c.moto ? [16, 16] : null;
      const front = (o, len, wid, same) => {
        const dx = o.x - c.x, dz = o.z - c.z, f = dx * fx + dz * fz, r = dx * -fz + dz * fx, W = (c.wid + wid) / 2 + .1; if (f <= 0 || !same && -Math.sin(o.yaw) * fx - Math.cos(o.yaw) * fz <= .3) return; const gap = f - (c.len + len) / 2 - (c.moto ? .7 : 1.6);
        if (room) GAPS.forEach((g, k) => { if (Math.abs(r + g - c.off) < W) room[k] = Math.min(room[k], gap + o.v * .8); });
        if (Math.abs(r) < W) { if (o.broken && f < 36) dodge = true; if (gap < 10) { const v = Math.max(0, gap * 1.3); if (v < goal) { goal = v; mine = o === p; } } }
      };
      const cx = c.x, cz = c.z; for (let j = 0; j < n; j++) { const r = R[j], dx = X[j] - cx, dz = Z[j] - cz; if (dx < r && dx > -r && dz < r && dz > -r) { const o = live[j]; if (o !== c && o.on) front(o, o.len, o.wid, o.broken); } } if ((p.y || 0) < 2) front(p, 2.6, 1, true); for (let j = 0; j < nf; j++) { const dx = FX[j] - cx, dz = FZ[j] - cz; if (dx < 14 && dx > -14 && dz < 14 && dz > -14) front(F[j], .8, 1.4, true); }
      const blocked = goal < 1.5; let light = false;
      if (!c.turn) { const n = c.dir > 0 ? c.e.b : c.e.a, stop = c.e.len - (c.moto ? 12 : 16.2) - c.len / 2 - c.s; if (stop > -1.5 && stop < 13 && this.light(n, c.e) === 'r') { light = true; goal = Math.min(goal, Math.max(0, stop * 1.2)); } if (!c.next && c.e.len - c.s < 36) this.plan(c); }
      c.v += Math.max(-16 * dt, Math.min((c.moto ? 7 : 5) * dt, goal - c.v)); if (c.v < .05) c.v = 0; c.wait = c.v < .4 ? c.wait + dt : 0; c.slow = goal < c.v - .3 || c.v < .3;
      c.angry = mine && c.v < .6 ? c.angry + dt : 0; if (c.angry > 3.2 && this.hush <= 0) { this.honk = c; this.hush = 5; c.angry = 0; }
      /* มอไซค์ย้ายไปช่องที่โล่งกว่า รถใหญ่เปลี่ยนเลนเมื่อติดนานหรือเจอรถเสีย */
      if (c.moto) { const k = GAPS.indexOf(c.want); if (room[1 - k] > room[k] + 3) c.want = GAPS[1 - k]; } else if (!c.turn && c.kind !== 'bus') { c.block = blocked && !light ? c.block + dt : 0; if ((dodge || c.block > 2) && c.e.len - c.s > 26 && this.roomy(c, 1 - c.lane)) { c.lane = 1 - c.lane; c.want = LANE[c.lane]; c.block = 0; } }
      const side = Math.max(-1, Math.min(1, (c.want - c.off) * 2)), dv = side * Math.min(c.moto ? 2.6 : 1.9, .3 + c.v * .4); c.off += dv * dt;
      if (c.turn) { const q = c.turn; q.k += c.v * dt / q.len; const k = Math.min(1, q.k), a = 1 - k, x = a * a * q.a.x + 2 * a * k * q.m.x + k * k * q.b.x, z = a * a * q.a.z + 2 * a * k * q.m.z + k * k * q.b.z, dx = a * (q.m.x - q.a.x) + k * (q.b.x - q.m.x), dz = a * (q.m.z - q.a.z) + k * (q.b.z - q.m.z); c.x = x; c.z = z; if (Math.hypot(dx, dz) > .01) c.yaw = Math.atan2(-dx, -dz); c.off = q.off; if (k >= 1) { Object.assign(c, { e: q.e, dir: q.dir, s: 9, sig: 0, next: null }); c.turn = null; } return; }
      c.s += c.v * dt; Object.assign(c, this.pos(c.e, c.dir, c.s, c.off)); c.yaw += Math.atan2(dv, Math.max(4, c.v)) * .8;
      if (c.s >= c.e.len - 9) {
        if (!c.next) this.plan(c); if (c.next.dead) { this.place(c, p, 85, 155); return; }
        const { e, dir } = c.next, a = this.pos(c.e, c.dir, c.e.len - 9, c.off), b = this.pos(e, dir, 9, c.off), D = [-Math.sin(a.yaw), -Math.cos(a.yaw)], F = [-Math.sin(b.yaw), -Math.cos(b.yaw)], det = D[0] * -F[1] + D[1] * F[0];
        let m; if (Math.abs(det) < .25) m = { x: lerp(a.x, b.x, .5), z: lerp(a.z, b.z, .5) }; else { const k = ((b.x - a.x) * -F[1] + (b.z - a.z) * F[0]) / det; m = { x: a.x + D[0] * k, z: a.z + D[1] * k }; }
        c.turn = { a, b, m, e, dir, k: 0, off: c.off, len: Math.max(4, Math.hypot(m.x - a.x, m.z - a.z) + Math.hypot(b.x - m.x, b.z - m.z)) };
      }
    };
    this.list.forEach((c, i) => { one(c, i); if (c.j >= 0) { X[c.j] = c.x; Z[c.j] = c.z; } });
  }
  /* เลนข้างๆ ว่างพอไหม */
  roomy(c, lane) { const q = this.pos(c.e, c.dir, c.s, LANE[lane]), fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw); return !this.list.some(o => { if (o === c || !o.on) return false; const dx = o.x - q.x, dz = o.z - q.z; return Math.abs(dx * fx + dz * fz) < (c.len + o.len) / 2 + 4 && Math.abs(dx * -fz + dz * fx) < (c.wid + o.wid) / 2; }); }
  /* มอเตอร์ไซค์ชนรถ: ดันออกแล้วคืนความเร็วปะทะ (0 = ไม่ชน) */
  hit(b) {
    if (b.y > 2) return 0; let out = 0;
    for (const c of this.list) {
      if (!c.on || Math.abs(c.x - b.x) > 8 || Math.abs(c.z - b.z) > 8) continue; const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), dx = b.x - c.x, dz = b.z - c.z, f = dx * fx + dz * fz, l = dx * -fz + dz * fx, hf = c.len / 2 + .7, hl = c.wid / 2 + .45;
      if (Math.abs(f) >= hf || Math.abs(l) >= hl) continue; const bx = -Math.sin(b.yaw) * b.v - fx * c.v, bz = -Math.cos(b.yaw) * b.v - fz * c.v, pf = hf - Math.abs(f), pl = hl - Math.abs(l); let nx, nz, k;
      if (pf < pl) { k = pf; nx = fx * Math.sign(f); nz = fz * Math.sign(f); } else { k = pl; nx = -fz * Math.sign(l); nz = fx * Math.sign(l); }
      b.x += nx * k; b.z += nz * k; const imp = -(bx * nx + bz * nz); if (imp > 0) { out = Math.max(out, imp); if (imp > 3) b.v *= c.moto ? .6 : .35; else b.v *= .97; }
    } return out;
  }
}

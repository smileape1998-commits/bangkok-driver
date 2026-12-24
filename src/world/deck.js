/* ทางยกระดับสองล้อ: พื้น ขอบกั้น คาน เสา ทางขึ้นลง วิ่งข้ามถนนในเมืองได้ เสาไม่ลงบนผิวถนน
   ถนนพื้นดินกว้างเกินเสาเดี่ยว ใช้โครงคร่อมถนนแทน */
import { THREE, solid, city, rgb } from './core.js';
import { Clay } from './clay.js';
import { kit, into } from './dress.js';
const LOW = 3.3, EDGE = .3, SLAB = .9, BEAM = 1.7;   /* เตี้ยกว่า LOW = ทึบถึงพื้น, ความกว้างขอบกั้น, ความหนาพื้น, ท้องคาน */
const seg = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
/* ช่วงทางขึ้นที่ยังเตี้ย [[a, b, ครึ่งกว้าง]] ราวริมน้ำกับของข้างทางต้องหลบ */
export const ramps = roads => roads.edges.filter(e => e.ramp).map(e => { const up = e.a.y < 1; let s = 0; while (s < e.len && roads.height(e, up ? s : e.len - s) < LOW) s += 1; return [roads.at(e, up ? 0 : e.len), roads.at(e, up ? s : e.len - s), e.w + .8]; });
/* list = chains ของ fly, low = ท่อนถนนพื้นดิน, wet(x, z, เผื่อ), taken(x, z, เผื่อ) = ที่ดินที่จองแล้ว */
export function makeDeck(roads, list, low, wet, taken) {
  const S = [], posts = [], gates = []; for (const c of list) for (let i = 1, P = c.line.S; i < P.length; i++) if (P[i].s > P[i - 1].s) S.push([P[i - 1], P[i]]);
  /* ระยะถึงกลางทางยกระดับ เฉพาะช่วงที่ลอยเหนือพื้นเกิน lo */
  const gap = (x, z, lo = .3) => { let d = 1e9; for (const [a, b] of S) if (a.y > lo || b.y > lo) d = Math.min(d, seg(x, z, a, b)); return d; };
  const clear = (x, z, r) => low.every(e => seg(x, z, e.a, e.b) > e.w + 1.5 + r) && !wet(x, z, r + .4) && !taken(x, z, r + .4);
  /* ตำแหน่งเสา: ราว 20 เมตรต่อต้น เลื่อนได้เล็กน้อย ไม่ได้จริงๆ ใช้โครงคร่อม ถ้ายังไม่ได้ข้ามไป */
  for (const c of list) {
    const L = c.line, ground = n => n.y < 1; let a = 0, b = L.len; if (ground(c.a)) while (a < L.len && L.at(a).y < LOW + .5) a++; if (ground(c.b)) while (b > 0 && L.at(b).y < LOW + .5) b--;
    const n = Math.max(1, Math.round((b - a) / 20)); for (let i = 0; i <= n; i++) {
      const s0 = a + (b - a) * i / n; let done = false; for (const ds of [0, 2, -2, 4, -4, 6, -6, 8, -8]) { const s = s0 + ds; if (s < a - .1 || s > b + .1) continue; const q = L.at(s); if (posts.some(p => Math.hypot(p.x - q.x, p.z - q.z) < 9)) { done = !ds; if (done) break; continue; } if (clear(q.x, q.z, .95)) { posts.push({ x: q.x, z: q.z, y: q.y, yaw: Math.atan2(-q.dx, -q.dz) }); done = true; break; } }
      if (!done) { let best = null; for (const ds of [0, 2, -2, 4, -4, 6, -6]) { const s = s0 + ds; if (s < a || s > b) continue; const o = [-1, 1].map(side => { for (let k = 5.9; k <= 17; k += .4) { const q = L.at(s, side * k); if (clear(q.x, q.z, .85)) return k; } return 0; }); if (o[0] && o[1] && o[0] + o[1] < 27 && (!best || o[0] + o[1] < best.w - 1)) best = { w: o[0] + o[1], o, s }; } if (best) { const q = L.at(best.s), P = [-1, 1].map((side, i) => L.at(best.s, side * best.o[i])); if (!posts.some(p => P.some(q => Math.hypot(p.x - q.x, p.z - q.z) < 3) || Math.hypot(p.x - q.x, p.z - q.z) < 7)) posts.push({ x: q.x, z: q.z, y: q.y, yaw: Math.atan2(-q.dx, -q.dz), legs: P, o: best.o }); } }
    }
    /* ซุ้มป้ายค่าผ่านทางที่ปากทางขึ้น: จุดแรกที่ขาทั้งสองยืนบนพื้นได้ */
    for (const [n, dir] of [[c.a, 1], [c.b, -1]]) if (ground(n)) { const from = dir > 0 ? 0 : L.len; for (const d of [26, 23, 20, 17.5, 30, 34, 38, 42]) { const q = L.at(from + dir * d), P = [-1, 1].map(s => L.at(from + dir * d, s * 5.45)); if (P.some(p => wet(p.x, p.z, .5) || taken(p.x, p.z, .3) || low.some(e => seg(p.x, p.z, e.a, e.b) < e.w + 3.2))) continue; gates.push({ ...q, yaw: Math.atan2(q.dx, q.dz) }); break; } }
  }
  const feet = posts.flatMap(p => p.legs ? p.legs.map(q => ({ x: q.x, z: q.z, r: 1 })) : [{ x: p.x, z: p.z, r: 1.2 }]).concat(gates.flatMap(g => [-1, 1].map(s => ({ x: g.x + Math.cos(g.yaw) * s * 5.45, z: g.z - Math.sin(g.yaw) * s * 5.45, r: .6 }))));
  return {
    gap, feet, posts, gates,
    /* ช่องที่ต้องกันไว้ใต้ทาง */
    beds: S.map(([a, b]) => [a, b, Math.max(a.y, b.y) > 1.5 ? 7.2 : 6]),
    /* คืน { meshes, set(ลอยอยู่บนทางไหม) }  signs = ป้ายข้อความ, glow = แสงบนพื้น, P = ก้อนที่เห็นตลอด */
    build({ signs, glow, P }) {
      const nice = kit(), xs = S.flatMap(([a, b]) => [a.x, b.x]), x0 = Math.min(...xs), x1 = Math.max(...xs) + .1, K = Array.from({ length: Math.max(1, Math.round((x1 - x0) / 200)) }, () => new Clay()), at = x => K[Math.max(0, Math.min(K.length - 1, Math.floor((x - x0) / (x1 - x0) * K.length)))];
      const C = { road: rgb('#6a7086'), line: rgb('#eceef4'), wall: rgb('#b9bcc7'), blue: rgb('#2f4bd8'), white: rgb('#f4f5f8'), under: rgb('#a3a6b1'), beam: rgb('#b0b3bd') };
      const other = c => S.filter(q => !c.line.S.includes(q[0]));
      for (const c of list) {
        const L = c.line, w = c.w, W = w + EDGE, mine = other(c), ends = [c.a, c.b].map(n => n.y < 1 && n.adj.some(e => e.kind === 'main') ? 6.8 : n.y < 1 ? 3.4 : 0), u0 = L.u(ends[0]), u1 = L.u(L.len - ends[1]); let was = null;
        const V = (u, o, y) => { const [x, z] = L.p(u, o); return [x, L.y(u) + y, z]; }, side = (k, u, v, o, y0, y1, n, col, f0) => { const a = V(u, o, y0), b = V(v, o, y0), d = V(v, o, y1), e = V(u, o, y1); if (f0) a[1] = b[1] = 0; const l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 1e-3) return; const N = [-(b[2] - a[2]) / l * n, 0, (b[0] - a[0]) / l * n]; if (n > 0) k.quad(a, b, d, e, N, col); else k.quad(b, a, e, d, N, col); };
        L.strip(u0, u1, -w, w, (a, b, d, e, u, v) => {
          const m = (u + v) / 2, y = L.y(m), k = at(a[0]), s = L.s(m), p = Math.floor(s / 5) % 2, Y = q => L.y(q), [mx, mz] = L.p(m, 0), low_ = y < LOW, sea = low_ && wet(mx, mz, .4), full = low_ && !sea;
          k.quad([a[0], Y(u) + .2, a[1]], [b[0], Y(u) + .2, b[1]], [d[0], Y(v) + .2, d[1]], [e[0], Y(v) + .2, e[1]], [0, 1, 0], C.road, 3); if (p && L.s(v) - L.s(u) > .5) k.quad(V(u, -.13, .235), V(u, .13, .235), V(v, .13, .235), V(v, -.13, .235), [0, 1, 0], C.line);
          if (y > .3) for (const o of [-1, 1]) { const [px, pz] = L.p(m, o * w), hy = Y(m); if (mine.some(([a, b]) => Math.abs((a.y + b.y) / 2 - hy) < 1.2 && seg(px, pz, a, b) < w - .15)) continue;   /* ปากทางแยกบนฟ้า ไม่มีขอบกั้น */
            side(k, u, v, o * w, .2, 1.05, -o, p ? C.blue : C.white); side(k, u, v, o * W, -SLAB, .5, o, C.wall, full); side(k, u, v, o * W, .5, 1.05, o, p ? C.white : C.blue); const t = o > 0 ? [w, W] : [-W, -w]; k.quad(V(u, t[0], 1.05), V(u, t[1], 1.05), V(v, t[1], 1.05), V(v, t[0], 1.05), [0, 1, 0], p ? C.white : C.blue); }
          if (!full && y > .3) { k.quad(V(u, W, -SLAB), V(u, -W, -SLAB), V(v, -W, -SLAB), V(v, W, -SLAB), [0, -1, 0], C.under); if (!low_) { for (const o of [-1, 1]) side(k, u, v, o * 1.9, -BEAM, -SLAB, o, C.beam); k.quad(V(u, 1.9, -BEAM), V(u, -1.9, -BEAM), V(v, -1.9, -BEAM), V(v, 1.9, -BEAM), [0, -1, 0], C.under); } }
          if (was !== null && was !== full && y > .5) { const a = V(u, -W, -SLAB), b = V(u, W, -SLAB), lo = sea || wet(mx, mz, 1) ? -1.2 : 0; k.quad([a[0], lo, a[2]], [b[0], lo, b[2]], b, a, [0, 0, 1], C.under); } was = y > .3 ? full : null;
        });
      }
      /* จุดแยกบนฟ้า */
      for (const n of Object.values(roads.nodes)) if (n.y > 5 && n.adj.length > 2) { const k = at(n.x), R = 4.7; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832, b = (i + 1) / 16 * 6.2832, p = (t, y) => [n.x + Math.cos(t) * R, y, n.z - Math.sin(t) * R]; k.quad([n.x, n.y + .195, n.z], p(a, n.y + .195), p(b, n.y + .195), [n.x, n.y + .195, n.z], [0, 1, 0], C.road, 3); k.quad([n.x, n.y - SLAB, n.z], p(b, n.y - SLAB), p(a, n.y - SLAB), [n.x, n.y - SLAB, n.z], [0, -1, 0], C.under); } }
      /* เสา */
      for (const p of posts) { const k = at(p.x), t = p.y - BEAM; if (!nice) { for (const q of p.legs || [p]) k.box(q.x, 0, q.z, 1.7, t, 1.7, '#8e94a8', { yaw: p.yaw }); if (p.legs) k.box((p.legs[0].x + p.legs[1].x) / 2, t - 1.2, (p.legs[0].z + p.legs[1].z) / 2, p.o[0] + p.o[1] + 1.8, 1.2, 1.7, '#9aa0b4', { yaw: p.yaw }); continue; }
        if (p.legs) { for (const q of p.legs) { into(k, 'pier_base', q.x, 0, q.z, { yaw: p.yaw, sx: .86, sy: .8, sz: .95 }); into(k, 'pier_col', q.x, 0, q.z, { yaw: p.yaw, sx: .86, sy: t - 1.2, sz: .95 }); } into(k, 'pier_beam', (p.legs[0].x + p.legs[1].x) / 2, t - 1.3, (p.legs[0].z + p.legs[1].z) / 2, { yaw: p.yaw, sx: p.o[0] + p.o[1] + 2.2, sy: 1, sz: 1 }); }
        else { const f = Math.min(1, t / 6), h = t - 1.92 * f; into(k, 'pier_base', p.x, 0, p.z, { yaw: p.yaw, sy: Math.min(1, h * .4) }); into(k, 'pier_col', p.x, 0, p.z, { yaw: p.yaw, sx: 1, sy: h, sz: 1 }); into(k, 'pier_head', p.x, h, p.z, { yaw: p.yaw, sx: 1, sy: f, sz: 1 }); } }
      /* ซุ้มป้าย หลักส้มปากทาง และโคมบนขอบ */
      for (const g of gates) { const k = at(g.x), f = [Math.sin(g.yaw), Math.cos(g.yaw)]; if (nice) into(k, 'gantry', g.x, 0, g.z, { yaw: g.yaw }); else { for (const o of [-1, 1]) k.box(g.x + Math.cos(g.yaw) * o * 5.4, 0, g.z - Math.sin(g.yaw) * o * 5.4, .5, 6.6, .5, '#e4e6ee'); k.box(g.x, 5.1, g.z, 11.4, 1.5, .5, '#2f4bd8', { yaw: g.yaw, k: 2 }); } for (const o of [1, -1]) signs.push([[g.x + f[0] * o * .27, 5.28, g.z + f[1] * o * .27], g.yaw + (o > 0 ? 0 : Math.PI), 7.2, 1.13, 16]); glow.flat(g.x, g.y + .3, g.z, 18, 18, '#8fa4ff'); }
      for (const c of list) for (const [n, dir] of [[c.a, 1], [c.b, -1]]) if (nice && n.y < 1) for (const d of [11.4, 13.6, 15.8]) for (const o of [-1, 1]) { const q = c.line.at((dir > 0 ? 0 : c.line.len) + dir * d, o * 4.95); if (!low.some(e => seg(q.x, q.z, e.a, e.b) < e.w + .4)) into(P(q.x, q.z), 'bollard', q.x, .1, q.z); }
      if (nice) for (const c of list) for (let s = 34, i = 0; s < c.line.len - 20; s += 34, i++) { const o = i % 2 ? 1 : -1, q = c.line.at(s, o * (c.w + .15)), m = c.line.at(s, 0); if (q.y < 5) continue; into(at(q.x), 'lamp', q.x, q.y + 1, q.z, { yaw: Math.atan2(m.x - q.x, m.z - q.z), s: .56 }); const u = c.line.at(s, o * 2.4); glow.flat(u.x, u.y + .3, u.z, 9, 12, '#ffd9a0', { yaw: Math.atan2(q.dx, q.dz) }); }
      const two = m => new THREE.ShaderMaterial({ vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms: m.uniforms, defines: { ...m.defines }, side: THREE.DoubleSide }), whole = two(solid), holed = two(city), M = K.filter(k => k.P.length).map(k => { const m = k.mesh(whole); m.layers.enable(1); return m; });
      return { meshes: M, set(on) { for (const m of M) m.material = on ? whole : holed; } };
    }
  };
}

/* น้ำในเมือง: คลอง แม่น้ำ ตลิ่ง ทางเดินริมน้ำ และสะพาน
   กติกาเกมไม่รู้จักทางลาด ถนนจึงเรียบที่ y 0 เสมอ น้ำกับตลิ่งเป็นฝ่ายลดต่ำลงไปแทน: พื้นดินถูกเจาะเป็นร่องจริง */
import { GL, Kit, mat, rgb, seeded } from './core.js';
import { Line, carve, outside, within } from './line.js';
import { kit, into } from './dress.js';
import { scene } from './routine.js';
export const SEA = -1.5;
const seg = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
/* ผิวน้ำ: ริ้วคลื่นสองชั้น สะท้อนฟ้า ยอดคลื่นสว่าง ประกายแดด ไฟเมืองตอนกลางคืน และเงาของสะพาน เย็นย่ำน้ำย้อมสีฟ้ายามเย็น */
const waterF = `
precision highp float; precision highp sampler2DShadow; uniform vec3 uSun, uSky, uGnd, uFog, uZen, uDir; uniform float uNight, uWet, uT, uNear, uFar, uShade; uniform sampler2D uNoise; uniform sampler2DShadow uShadow; uniform mat4 uSunM;
varying vec3 vC, vW; varying float vZ; varying vec2 vU;
float n21(vec2 p) { return texture2D(uNoise, p / 256.).r; }
void main() {
  vec3 V = normalize(cameraPosition - vW); vec2 p = vW.xz; float far = 1. - smoothstep(12., 110., vZ) * .8, t = uT * .55;
  vec2 w = vec2(n21(p * .42 + vec2(t, t * .4)) - n21(p * .42 + vec2(37. - t * .7, 9. + t)), n21(p * .47 + vec2(17. - t, 5.)) - n21(p * .47 + vec2(t * .5, 71. + t))) + .45 * vec2(n21(p * 1.5 + t * 1.9) - .5, n21(p * 1.5 + 40. - t * 1.7) - .5);
  vec3 n = normalize(vec3(w.x * .2 * far, 1., w.y * .2 * far)), R = reflect(-V, n); float fr = pow(1. - max(0., dot(n, V)), 3.2), y = max(0., R.y), s = 1.;
  if (uShade > .02) { vec3 q = (uSunM * vec4(vW, 1.)).xyz; float e = max(abs(q.x - .5), abs(q.y - .5)); if (e < .495) s = mix(1., texture(uShadow, q), uShade * (1. - smoothstep(.4, .49, e))); }
  vec3 body = vC * (uSky * .85 + mix(vec3(dot(uSun, vec3(.34))), uSun, .35) * .5 * s); float warm = clamp((uFog.r - uFog.b) * 1.7 - .1, 0., 1.); body = mix(body, mix(uZen, uFog, .45) * .62, warm * .62);
  vec3 sky = mix(mix(body, uFog, .55 + .35 * warm), mix(uFog, uZen, smoothstep(.1, .8, y)), smoothstep(.02, .34, y));
  sky += uNight * vec3(1., .72, .36) * smoothstep(.55, 1., sin(vW.x * .55 + R.x * 14. + w.x * 7.) * sin(vW.z * .5 + R.z * 14. + w.y * 7.)) * (1. - smoothstep(.12, .42, y)) * 1.1;
  vec3 c = body * (1. + (w.x + w.y) * .3 * far) + (uSky * .16 + uSun * .1 * s) * smoothstep(.3, .75, w.x - w.y) * (.35 + .65 * far); c = mix(c, sky, clamp(.1 + fr * .7, 0., .74)) + uSun * pow(max(0., dot(R, uDir)), 110.) * s * 3.;
  c *= mix(.82, 1., s) * (1. - .22 * smoothstep(.93, 1., abs(vU.x))); c += uWet * .06 * step(.93, n21(p * 1.7 + floor(uT * 9.) * 7.3)) * far; gl_FragColor = vec4(mix(c, uFog, smoothstep(uNear, uFar, vZ)), 1.);
}`;
/* ground = เส้นถนนพื้นดินจาก chains(), ramps = ทางขึ้นที่ยังเตี้ย [[a, b, ครึ่งกว้าง]] */
export function makeWater(roads, ground, ramps = []) {
  const W = [], map = roads.map, add = (P, h, out, river) => W.push({ P: P.map(([x, z]) => ({ x, z })), h, out, river }), low = roads.edges.filter(e => e.kind !== 'fly');
  if (map.canal?.length > 1) add(map.canal, 6.6, 9.4, false); if (map.river) add(map.river.path, map.river.w / 2, map.river.w / 2 + 4.4, true);
  const far = (w, x, z) => { let d = 1e9; for (let i = 1; i < w.P.length; i++) d = Math.min(d, seg(x, z, w.P[i - 1], w.P[i])); return d; };
  /* ปลายที่ไม่ได้ลงน้ำอีกสายต่อออกไปจนพ้นหมอก ปลายที่อยู่ในน้ำอีกสายคือปากคลอง */
  for (const w of W) for (const end of [0, 1]) { const P = w.P, a = P[end ? P.length - 1 : 0], b = P[end ? P.length - 2 : 1], l = Math.hypot(a.x - b.x, a.z - b.z); if (W.some(o => o !== w && far(o, a.x, a.z) < o.h)) continue; const q = { x: a.x + (a.x - b.x) / l * 300, z: a.z + (a.z - b.z) / l * 300 }; if (end) P.push(q); else P.unshift(q); }
  for (const w of W) { const L = w.line = new Line(w.P, false); w.quads = Array.from({ length: L.end }, (_, i) => [L.p(i, -w.h), L.p(i, w.h), L.p(i + 1, w.h), L.p(i + 1, -w.h)]); }
  const inside = (x, z) => W.find(w => w.quads.some(q => within(q, x, z))), wet = (x, z, pad = 0) => W.some(w => far(w, x, z) < w.h + pad), others = w => W.filter(o => o !== w).flatMap(o => o.quads);
  /* ช่วงของขอบถนนที่อยู่เหนือน้ำ */
  const over = (c, off) => { const L = c.line, at = s => { const [x, z] = L.p(L.u(s), off); return !!inside(x, z); }, out = []; let was = at(0), from = was ? 0 : null; for (let s = 1; s < L.len + 1; s++) { const e = Math.min(s, L.len), now = at(e); if (now !== was) { let lo = s - 1, hi = e; for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (at(m) === was) lo = m; else hi = m; } if (now) from = hi; else { out.push([from, lo]); from = null; } was = now; } } if (from !== null) out.push([from, L.len]); return out; };
  const bridges = ground.map(c => { const e = c.w + (c.kind === 'main' ? 3 : 1), l = over(c, -e), r = over(c, e); return l.map((p, i) => r[i] && { c, e, l: p, r: r[i], wood: c.road((p[0] + p[1]) / 2).road.id === 'soi-saphan' }).filter(Boolean); }).flat();
  /* แถบระหว่างถนนใหญ่กับน้ำ: กว้างไม่พอปลูกตึก จึงเป็นสวนริมน้ำ [ขอบทางเท้า, ขอบตลิ่ง] ทุกราว 4 เมตร */
  const strips = []; for (const c of ground) if (c.kind === 'main') for (const side of [-1, 1]) {
    const L = c.line, mine = new Set(c.E), rest = low.filter(e => !mine.has(e)); let run = null; const n = Math.ceil(L.len / 4); for (let i = 0; i <= n; i++) {
      const u = L.u(L.len * i / n), a = L.p(u, side * (c.w + 3)); let hit = null; const sea = W.filter(w => far(w, a[0], a[1]) < w.out + 23), by = sea.length && !wet(a[0], a[1], 1) ? rest.filter(e => seg(a[0], a[1], e.a, e.b) < e.w + 26) : []; if (sea.length && !wet(a[0], a[1], 1)) for (let d = 1; d < 23; d += .5) { const q = L.p(u, side * (c.w + 3 + d)), w = sea.find(w => far(w, q[0], q[1]) < w.out + .1); if (by.some(e => seg(q[0], q[1], e.a, e.b) < e.w + (e.kind === 'main' ? 3 : 1))) break; if (w) { hit = { a, b: q, w, s: L.len * i / n, side, c }; break; } }
      if (hit) { if (!run) strips.push(run = []); run.push(hit); } else run = null; } }
  return {
    wet, inside, bridges, strips: strips.filter(s => s.length > 1), trim: L => { for (const w of W) for (const q of w.quads) L = carve(L, q); return L; },
    /* ช่องที่ต้องกันไว้: [จุด a, จุด b, รัศมี] */
    beds: W.flatMap(w => w.P.slice(1).map((b, i) => [w.P[i], b, w.out + .6])),
    surface() { const S = new Kit(); for (const w of W) { const c = rgb('#4c8f88'), y = SEA - (w.river ? 0 : .02), e = w.river ? .9 : 1; w.line.strip(0, w.line.end, -w.h, w.h, (a, b, d, f, u, v) => S.quad([a[0], y, a[1]], [b[0], y, b[1]], [d[0], y, d[1]], [f[0], y, f[1]], [0, 1, 0], c, 0, [[-e, u], [e, u], [e, v], [-e, v]])); } return S.K.length ? S.mesh(mat(GL.cityV, waterF)) : null; },
    /* ตลิ่ง ราว ทางเดิน และสะพาน: G = ผิวพื้น, P = ก้อนที่เห็นตลอด, near = ช่องใกล้ตัว, ok(x, z, รัศมี) = ที่ว่างพอวางของ, tree = ปลูกต้นไม้, box = ขอบเขตที่ต้องแต่ง */
    build({ G, P, near, glow, ok, tree, box }) {
      const r = seeded(5150), nice = kit(), pick = a => a[Math.floor(r() * a.length)], show = (x, z) => x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1, shade = (c, k) => rgb(c).map(v => Math.min(1, v * k));
      const wall = (K, a, b, y0, y1, c, y2 = y0, y3 = y1) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; K.quad([a[0], y0, a[1]], [b[0], y2, b[1]], [b[0], y3, b[1]], [a[0], y1, a[1]], [-dz / l, 0, dx / l], typeof c === 'string' ? rgb(c) : c); };   /* หันไปทางขวาของทิศ a ไป b */
      const flat = (K, a, b, c, d, y, col, k = 0) => K.quad([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0, 1, 0], typeof col === 'string' ? rgb(col) : col, k), row = (L, u0, u1, off, step, fn) => { const R = L.ruler(off), inv = u => { let lo = 0, hi = R.len; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (R.u(m) < u) lo = m; else hi = m; } return lo; }, a = inv(u0), b = inv(u1), n = Math.max(1, Math.round((b - a) / step)); if (b - a > .3) for (let i = 0; i < n; i++) { const p = L.p(R.u(a + (b - a) * i / n), off), q = L.p(R.u(a + (b - a) * (i + 1) / n), off), l = Math.hypot(q[0] - p[0], q[1] - p[1]); fn((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(-(q[1] - p[1]), q[0] - p[0]), l, i, n); } };
      const lane = [...low.map(e => [e.a, e.b, e.w + (e.kind === 'main' ? 3.1 : 1.1)]), ...ramps].map(([a, b, w]) => { const l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, p = (s, o) => [a.x + dx * s - dz * o, a.z + dz * s + dx * o]; return [p(-3, -w), p(-3, w), p(l + 3, w), p(l + 3, -w)]; });
      for (const w of W) {
        const L = w.line, h = w.h, O = others(w), steps = [], tint = w.river ? '#3f78b8' : '#2f9a8c';
        /* ท่าน้ำไม้: คลองมีเป็นระยะ ราวเว้นช่องให้ */
        if (!w.river && nice) for (let s = 40 + r() * 20; s < L.len - 30; s += 62 + r() * 40) { const side = r() < .5 ? 1 : -1, q = L.at(s, side * h), e = L.at(s, side * (h + 1.6)); if (!show(q.x, q.z) || low.some(e => seg(q.x, q.z, e.a, e.b) < e.w + 7) || ramps.some(([a, b, k]) => seg(q.x, q.z, a, b) < k + 5) || !ok(e.x, e.z, 1)) continue; const yaw = Math.atan2(side * q.dz, -side * q.dx); steps.push(q); near(q.x, q.z).add('jetty', q.x - Math.sin(yaw) * .2, .16, q.z - Math.cos(yaw) * .2, { yaw }); const b = L.at(s + 1.5, side * (h - 3.6)); near(b.x, b.z).add('boat', b.x, SEA, b.z, { yaw: Math.atan2(-b.dz, b.dx), tint: pick(['#d8433c', '#3f7fd6', '#2f9a70', '#ffb53d']) }); }
        for (let i = 0; i < L.end; i++) for (const side of [-1, 1]) {
          const a = L.p(i, side * h), b = L.p(i + 1, side * h), near2 = lane.filter(q => q.some(v => Math.hypot(v[0] - (a[0] + b[0]) / 2, v[1] - (a[1] + b[1]) / 2) < Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + 130));
          for (const [p, q] of outside(a, b, O)) { const A = L.p(i + p, side * h), B = L.p(i + q, side * h), [f, t] = side > 0 ? [B, A] : [A, B]; wall(G, f, t, SEA - .3, SEA + .42, '#6d7a66'); wall(G, f, t, SEA + .42, 0, '#b3a993'); }
          for (const [p, q] of outside(a, b, [...O, ...near2])) {   /* ขอบปูนกับราว เว้นตรงถนนข้าม */
            L.strip(i + p, i + q, side > 0 ? h - .12 : -h - .5, side > 0 ? h + .5 : .12 - h, (a, b, c, d) => { flat(G, a, b, c, d, .17, '#e6dfd0'); if (side > 0) { wall(G, d, a, 0, .17, '#d6cdbb'); wall(G, b, c, .05, .17, '#d6cdbb'); } else { wall(G, b, c, 0, .17, '#d6cdbb'); wall(G, d, a, .05, .17, '#d6cdbb'); } });
            if (nice) row(L, i + p, i + q, side * (h + .2), 3, (x, z, yaw, l) => { if (show(x, z) && !steps.some(s => Math.hypot(s.x - x, s.z - z) < 2)) near(x, z).add('bank_rail', x, .15, z, { yaw, sx: l / 3, sy: 1, sz: 1, tint }); }); }
          /* พื้นทางเดินริมน้ำ ปูสลับสีเป็นช่วง */
          const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let k = 0; k < n; k++) { const u0 = i + k / n, u1 = i + (k + 1) / n, m = L.p((u0 + u1) / 2, side * h); if (!show(m[0], m[1])) { if (k % 8) continue; } const e = show(m[0], m[1]) ? u1 : Math.min(i + 1, i + (k + 8) / n), q = [L.p(u0, side * (h + .45)), L.p(u0, side * w.out), L.p(e, side * w.out), L.p(e, side * (h + .45))]; let T = [{ p: q }]; for (const o of O) T = carve(T, o); for (const { p } of T) { if (p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0) p.reverse(); for (let j = 1; j < p.length - 1; j += 2) flat(G, p[0], p[j], p[j + 1], p[j + 2] || p[0], .06, shade(w.river ? '#d3b79a' : '#cdb898', k % 2 ? 1.02 : .95)); } }
        }
        /* โคมริมทางเดิน เรือจอด ผักตบ */
        if (nice) for (const side of [-1, 1]) row(L, 0, L.end, side * (w.out - .7), 17, (x, z, yaw, l, i) => { if (!show(x, z) || !ok(x, z, .8) || O.length && W.some(o => o !== w && far(o, x, z) < o.h + 1)) return; if (i % 2) { into(P(x, z), 'prom_lamp', x, .06, z, { yaw }); glow.flat(x, .24, z, 9, 9, '#ffd9a0'); } else if (!w.river) near(x, z).add('planter', x, .06, z, { yaw }); });
        if (nice && !w.river) for (let s = 12; s < L.len; s += 11 + r() * 16) { const o = (r() < .5 ? -1 : 1) * (1.6 + r() * (h - 2.6)), q = L.at(s, o), k = r(); if (!show(q.x, q.z) || low.some(e => seg(q.x, q.z, e.a, e.b) < e.w + 5) || steps.some(p => Math.hypot(p.x - q.x, p.z - q.z) < 9) || W.some(v => v !== w && far(v, q.x, q.z) < v.h + 4)) continue; if (k < .24) { const e = L.at(s, Math.sign(o) * (h - 1.1)); near(e.x, e.z).add('boat', e.x, SEA, e.z, { yaw: Math.atan2(-e.dz, e.dx) + (r() < .5 ? Math.PI : 0), tint: pick(['#d8433c', '#3f7fd6', '#2f9a70', '#ffb53d']) }); } else near(q.x, q.z).add('lily', q.x, SEA, q.z, { yaw: r() * 6, s: .8 + r() * .7 }); }
      }
      /* สวนริมน้ำ: หญ้าชิดถนน ทางเดินชิดตลิ่ง ไม้ใหญ่เรียงแถว ม้านั่งหันหาน้ำ */
      for (const S of strips) for (let i = 0; i < S.length - 1; i++) {
        const p = S[i], q = S[i + 1], mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], wide = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]), at = (u, k) => mix(mix(p.a, q.a, u), mix(p.b, q.b, u), k), lay = (k0, k1, y, c) => { const L = [at(0, k0), at(0, k1), at(1, k1), at(1, k0)]; if (p.side < 0) L.reverse(); flat(G, ...L, y, c); };
        if (wide < 1.4) { lay(0, 1, .055, '#cdb898'); continue; } const bed = wide > 4.5, g0 = bed ? .1 : 0, g1 = bed ? .72 : 0; lay(0, 1, .05, shade('#d8c4a6', i % 2 ? 1 : .96)); if (bed && i % 6 !== 5) lay(g0, g1, .058, shade('#8fb765', i % 2 ? 1 : .95));   /* เว้นทางเดินเชื่อมเป็นช่วง */
        const ox = (p.b[0] - p.a[0]) / wide, oz = (p.b[1] - p.a[1]) / wide, yaw = Math.atan2(ox, oz); if (i % 2 === 0 && wide > 2.6) { const [x, z] = at(.5, bed ? .36 : .5); if (ok(x, z, 1.2)) tree(x, z, p.w.river ? .95 + r() * .25 : .85 + r() * .2, i % 6 === 2); }
        if (nice && i % 3 === 1) { const [x, z] = at(.5, bed ? .82 : .8); if (ok(x, z, 1)) { near(x, z).add('bench', x, .06, z, { yaw, s: .95 }); scene({ x, y: 0, z, yaw }, [-.55, .55].map(a => ['bench', a, -.12, 0, { seat: .6, open: 1 }]), { zone: x < -174 ? 'yaowarat' : 'siam' }); } } if (nice && bed && i % 4 === 3) { const [x, z] = at(.4, .2); if (ok(x, z, 1)) near(x, z).add('bush', x, .05, z, { s: .85, yaw: r() * 6, leaf: pick(['#5f9e4a', '#6aa844']) }); }
        if (nice && i % 9 === 4) { const [x, z] = at(.5, .86); if (ok(x, z, 1.4)) near(x, z).add('bin', x + 2, .06, z, { yaw, tint: '#3f8f6a' }); }
      }
      /* สะพาน */
      for (const b of bridges) {
        const L = b.c.line, K0 = L.at((b.l[0] + b.l[1]) / 2), K = P(K0.x, K0.z), rail = b.e - (b.wood ? .22 : .2);
        if (b.wood) {   /* สะพานไม้: แผ่นกระดานทีละแผ่น ราวไม้ ตอม่อไม้ */
          const s0 = Math.min(b.l[0], b.r[0]) - 1.2, s1 = Math.max(b.l[1], b.r[1]) + 1.2, n = Math.round((s1 - s0) / .46), at = (s, o) => L.p(L.u(s), o); for (let i = 0; i < n; i++) { const a = s0 + (s1 - s0) * i / n, c = a + (s1 - s0) / n - .05, m = .06 * (r() - .5), t = shade(['#a8743f', '#96663a', '#b98450', '#8a5c34'][Math.floor(r() * 4)], .94 + r() * .12); flat(K, at(a, m - b.e), at(a, b.e + m), at(c, b.e + m), at(c, m - b.e), .2 + (i % 3) * .006, t); }
          for (const side of [-1, 1]) for (let i = 0, k = 6; i < k; i++) { const p = at(s0 + (s1 - s0) * i / k, side * b.e), q = at(s0 + (s1 - s0) * (i + 1) / k, side * b.e); wall(K, side > 0 ? p : q, side > 0 ? q : p, -.42, .2, '#6e4526'); }
          if (nice) { for (let i = 1, k = Math.max(2, Math.round((s1 - s0) / 4.4)); i < k; i++) { const q = L.at(s0 + (s1 - s0) * i / k), yaw = Math.atan2(-q.dx, -q.dz); into(K, 'wood_bent', q.x, .1, q.z, { yaw }); }
            for (const side of [-1, 1]) { row(L, L.u(s0 + .3), L.u(s1 - .3), side * rail, 2.4, (x, z, yaw, l) => into(K, 'wood_rail', x, .2, z, { yaw, sx: l / 2.4, sy: 1, sz: 1 })); for (const s of [s0 + .1, s1 - .1]) { const q = L.at(s, side * rail), yaw = Math.atan2(-side * q.dx, -side * q.dz) + Math.PI; into(K, 'wood_post', q.x, .1, q.z, { yaw }); glow.flat(q.x, .3, q.z, 7, 7, '#ffb060'); } } }
          else for (const side of [-1, 1]) for (let i = 0, k = 6; i < k; i++) { const p = at(s0 + (s1 - s0) * i / k, side * rail), q = at(s0 + (s1 - s0) * (i + 1) / k, side * rail); K.box(p[0], .15, p[1], .13, 1, .13, '#6e4526'); for (const y of [.55, .98]) { wall(K, p, q, y, y + .12, '#96663a'); wall(K, q, p, y, y + .12, '#8a5c34'); } }
          continue;
        }
        for (const side of [-1, 1]) {
          const [a0, a1] = side < 0 ? b.l : b.r, s0 = a0 - .8, s1 = a1 + .8, u0 = L.u(s0), u1 = L.u(s1), n = Math.max(3, Math.round((s1 - s0) / 2)), deep = i => { const t = 2 * i / n - 1; return -.34 - .5 * t * t; }, pt = (i, o) => L.p(L.u(s0 + (s1 - s0) * i / n), side * o);
          for (let i = 0; i < n; i++) { const p = pt(i, b.e + .06), q = pt(i + 1, b.e + .06), y0 = deep(i), y1 = deep(i + 1); if (side > 0) wall(K, p, q, y0, .3, '#d9d0be', y1); else wall(K, q, p, y1, .3, '#d9d0be', y0); if (side > 0) wall(K, p, q, .14, .24, '#4f8fc0'); if (!nice) { wall(K, p, q, .3, 1.1, '#e9e2d3'); wall(K, q, p, .3, 1.1, '#cfc6b4'); } const c = pt(i, b.e - .42), d = pt(i + 1, b.e - .42); if (side > 0) { flat(K, c, p, q, d, .3, '#e9e2d3'); wall(K, d, c, .08, .3, '#cfc6b4'); } else { flat(K, p, c, d, q, .3, '#e9e2d3'); wall(K, c, d, .08, .3, '#cfc6b4'); } }
          for (const t of [.32, .68]) { const q = L.at(s0 + (s1 - s0) * t, side * (b.e - .7)); K.box(q.x, SEA - .3, q.z, 1.3, 1.5, 1, '#b3a993', { yaw: Math.atan2(q.dx, q.dz) + Math.PI / 2 }); }
          if (nice) { row(L, u0, u1, side * rail, 3, (x, z, yaw, l) => into(K, 'bridge_rail', x, .3, z, { yaw, sx: l / 3, sy: 1, sz: 1, tint: '#4f8fc0' })); for (const s of [s0 - .1, s1 + .1]) { const q = L.at(s, side * (b.e - .24)); into(K, 'bridge_post', q.x, .05, q.z, { yaw: Math.atan2(-q.dz, q.dx), tint: '#4f8fc0' }); glow.flat(q.x, .3, q.z, 9, 9, '#ffdca0'); } }
        }
      }
    }
  };
}

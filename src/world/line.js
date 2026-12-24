/* เส้นต่อเนื่อง (ถนน คลอง ทางยกระดับ): ร้อยท่อนตรงสั้นๆ ที่หักมุมกันเป็นเส้นเดียว
   ขอบด้านนอกโค้งรอบจุดหักด้วยรัศมีเท่าระยะเยื้อง ขอบด้านในบรรจบกันที่มุม จึงไม่มีช่องโหว่และไม่มีขอบล้ำเข้าถนน
   เป็นรูปเดียวกับที่ src/game/roads.js ใช้กันไม่ให้รถตกขอบ  u = ตำแหน่งบนเส้น (เลขสถานี + เศษ), off = เยื้องขวาเป็นบวก */
const rot = ([x, z], a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - z * s, x * s + z * c]; };
const find = (A, v) => { let lo = 0, hi = A.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= v) lo = m; else hi = m; } const d = A[hi] - A[lo]; return d > 1e-9 ? lo + Math.max(0, Math.min(1, (v - A[lo]) / d)) : lo; };
export class Line {
  /* P = [{ x, z, y? }]  round = false: หักมุมทั้งสองข้าง */
  constructor(P, round = true) {
    const D = P.slice(1).map((q, i) => { const dx = q.x - P[i].x, dz = q.z - P[i].z, l = Math.hypot(dx, dz); return [dx / l, dz / l, l]; }), S = this.S = []; let s = 0;
    P.forEach(({ x, z, y = 0 }, i) => {
      const a = D[Math.max(0, i - 1)], b = D[Math.min(D.length - 1, i)], n = [-a[1], a[0]], q = [-b[1], b[0]], t = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); if (i) s += a[2]; const at = (L, R, n) => S.push({ x, z, y, s, L, R, n });
      if (Math.abs(t) < .002) return at(n, n, n); const k = 1 + n[0] * q[0] + n[1] * q[1], m = [(n[0] + q[0]) / k, (n[1] + q[1]) / k]; if (!round) return at(m, m, rot(n, t / 2));
      const K = Math.ceil(Math.abs(t) / .2); for (let j = 0; j <= K; j++) { const v = rot(n, t * j / K); t > 0 ? at(v, m, v) : at(m, v, v); }
    }); this.len = s; this.end = S.length - 1; this.T = S.map(q => q.s);
  }
  /* ตำแหน่ง [x, z] ความสูง และทิศที่ u */
  p(u, off = 0) { const i = Math.min(this.end, Math.floor(u)), f = u - i, a = this.S[i], v = off < 0 ? a.L : a.R, x = a.x + v[0] * off, z = a.z + v[1] * off; if (f < 1e-9) return [x, z]; const b = this.S[i + 1], w = off < 0 ? b.L : b.R; return [x + (b.x + w[0] * off - x) * f, z + (b.z + w[1] * off - z) * f]; }
  y(u) { const i = Math.min(this.end, Math.floor(u)), a = this.S[i], b = this.S[Math.min(this.end, i + 1)]; return a.y + (b.y - a.y) * (u - i); }
  dir(u) { const i = Math.min(this.end - 1, Math.floor(u)), a = this.S[i], b = this.S[i + 1], l = b.s - a.s; if (l > 1e-6) return [(b.x - a.x) / l, (b.z - a.z) / l]; const f = u - i, x = a.n[0] + (b.n[0] - a.n[0]) * f, z = a.n[1] + (b.n[1] - a.n[1]) * f, q = Math.hypot(x, z); return [z / q, -x / q]; }
  s(u) { const i = Math.min(this.end, Math.floor(u)), a = this.S[i], b = this.S[Math.min(this.end, i + 1)]; return a.s + (b.s - a.s) * (u - i); }
  u(s) { return find(this.T, s); }
  /* จุดเดียวครบทุกค่า แบบเดียวกับ roads.at */
  at(s, off = 0) { const u = this.u(s), [x, z] = this.p(u, off), [dx, dz] = this.dir(u); return { x, z, y: this.y(u), dx, dz, u, s }; }
  /* ไม้บรรทัดตามแนวเยื้อง: ความยาวจริงของขอบ และแปลงระยะบนขอบเป็น u */
  ruler(off) { const T = [0]; for (let i = 1; i <= this.end; i++) { const a = this.p(i - 1, off), b = this.p(i, off); T.push(T[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } return { len: T[this.end], u: t => find(T, t) }; }
  /* แผ่นระหว่างระยะเยื้อง a ถึง b (a < b) แบ่งที่ทุกจุดหัก: put(ซ้ายต้น, ขวาต้น, ขวาปลาย, ซ้ายปลาย, u0, u1) */
  strip(u0, u1, a, b, put) { for (let i = Math.floor(u0); i < u1; i++) { const p = Math.max(u0, i), q = Math.min(u1, i + 1); if (q - p < 1e-7) continue; const A = this.p(p, a), B = this.p(p, b), C = this.p(q, b), D = this.p(q, a); if (Math.hypot(A[0] - D[0], A[1] - D[1]) + Math.hypot(B[0] - C[0], B[1] - C[1]) > 1e-3) put(A, B, C, D, p, q); } }
  /* แบ่งขอบเป็นช่องยาวราว step เท่าๆ กัน: fn(ลำดับ, u0, u1, จำนวนช่อง) */
  tiles(off, step, fn, t0 = 0, t1 = 1e9) { const R = this.ruler(off), b = Math.min(R.len, t1), n = Math.max(1, Math.round((b - t0) / step)); for (let i = 0; i < n; i++) fn(i, R.u(t0 + (b - t0) * i / n), R.u(t0 + (b - t0) * (i + 1) / n), n); }
}
/* ร้อยท่อนถนนชนิดเดียวกันผ่านจุดที่มีสองทาง: คืน [{ line, N: จุดทั้งหมด, T: ระยะของจุด, E: ท่อนถนน, a, b: จุดปลาย, w, road(s): ท่อนที่ระยะ s }] */
export function chains(roads, kind) {
  const mine = n => n.adj.filter(e => e.kind === kind), turn = (n, e, q) => { const o = k => { const m = k.a === n ? k.b : k.a, l = Math.hypot(m.x - n.x, m.z - n.z); return [(m.x - n.x) / l, (m.z - n.z) / l]; }, a = o(e), b = o(q); return -(a[0] * b[0] + a[1] * b[1]); };
  const thru = n => { const M = mine(n); return M.length === 2 && !(kind === 'soi' && n.adj.some(e => e.kind === 'main')) && !(kind === 'fly' && n.y < 1) && turn(n, M[0], M[1]) > -.2; }, used = new Set(), out = [];
  const trace = (n, e) => { const N = [n], E = []; while (e && !used.has(e)) { used.add(e); E.push(e); n = e.a === n ? e.b : e.a; N.push(n); e = thru(n) ? mine(n).find(q => q !== e) : null; }
    const P = kind !== 'fly' ? N : N.flatMap((q, i) => { if (!i) return [q]; const e = E[i - 1], n = Math.max(1, Math.ceil(e.len / 5)), back = e.b !== q; return Array.from({ length: n }, (_, j) => j === n - 1 ? q : roads.at(e, back ? e.len - (j + 1) * e.len / n : (j + 1) * e.len / n)); }); const T = [0]; for (const e of E) T.push(T[T.length - 1] + e.len);
    out.push({ line: new Line(P), N, E, T, a: N[0], b: N[N.length - 1], w: E[0].w, kind, road(s) { let i = 0; while (i < E.length - 1 && T[i + 1] < s) i++; return E[i]; } }); };
  for (const e of roads.edges) if (e.kind === kind && !used.has(e)) { if (!thru(e.a)) trace(e.a, e); else if (!thru(e.b)) trace(e.b, e); } for (const e of roads.edges) if (e.kind === kind && !used.has(e)) trace(e.a, e); return { list: out, thru };
}
/* ตัดรูปหลายเหลี่ยมนูน q ออกจากรายการรูปหลายเหลี่ยมนูน L แต่ละรูปคือ { p: [[x, z]...], ...ข้อมูลอื่น } */
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const halve = (p, f) => { const I = [], O = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], x = f(a), y = f(b); if (x > -1e-7) I.push(a); if (x < 1e-7) O.push(a); if (x > 1e-7 && y < -1e-7 || x < -1e-7 && y > 1e-7) { const k = x / (x - y), m = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; I.push(m); O.push(m); } }); return [I, O]; };
export function carve(L, q) {
  if (area(q) < 0) q = q.slice().reverse(); const F = q.map((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return v => ((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0])) / l; }), out = [];
  for (const t of L) { if (F.some(f => t.p.every(v => f(v) < 1e-6))) { out.push(t); continue; } let p = t.p; for (const f of F) { const [I, O] = halve(p, f); if (O.length > 2 && Math.abs(area(O)) > 1e-3) out.push({ ...t, p: O }); p = I; if (p.length < 3) break; } } return out;
}
/* จุดอยู่ในรูปนูนไหม และช่วง [t0, t1] ของเส้น a-b ที่อยู่นอกทุกรูปใน L */
export const within = (q, x, z) => { let up = 0, dn = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], c = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c > 0) up++; else if (c < 0) dn++; } return !up || !dn; };
export function outside(a, b, L) {
  let K = [[0, 1]]; for (const q of L) { const s = area(q) > 0 ? 1 : -1; let lo = 0, hi = 1; for (let i = 0; i < q.length && lo < hi; i++) { const p = q[i], r = q[(i + 1) % q.length], f = v => s * ((r[0] - p[0]) * (v[1] - p[1]) - (r[1] - p[1]) * (v[0] - p[0])), x = f(a), y = f(b); if (x <= 0 && y <= 0) hi = lo; else if (x < 0) lo = Math.max(lo, x / (x - y)); else if (y < 0) hi = Math.min(hi, x / (x - y)); }
    if (hi - lo > 1e-6) K = K.flatMap(([p, r]) => [[p, Math.min(r, lo)], [Math.max(p, hi), r]].filter(([u, v]) => v - u > 1e-5)); } return K;
}
/* ปูพื้นจากรูปหลายเหลี่ยม: เติมจุดของรูปข้างเคียงบนขอบก่อน จึงไม่มีรอยแยกระหว่างแผ่น fn(รูป, [กลาง, a, b, c]) หงายขึ้น */
export function pave(L, fn) {
  const V = [], seen = new Set(); for (const t of L) for (const v of t.p) { const k = Math.round(v[0] * 1e3) + ',' + Math.round(v[1] * 1e3); if (!seen.has(k)) { seen.add(k); V.push(v); } }
  for (const t of L) { const p = area(t.p) > 0 ? t.p.slice().reverse() : t.p, R = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < 1e-6) return; R.push(a); V.map(v => [((v[0] - a[0]) * dx + (v[1] - a[1]) * dz) / l, Math.abs((v[0] - a[0]) * dz - (v[1] - a[1]) * dx) / l, v]).filter(([k, d]) => d < 1e-3 && k > 2e-3 && k < l - 2e-3).sort((x, y) => x[0] - y[0]).forEach(q => R.push(q[2])); });
    const c = [R.reduce((s, v) => s + v[0], 0) / R.length, R.reduce((s, v) => s + v[1], 0) / R.length]; for (let i = 0; i < R.length; i += 2) fn(t, [c, R[i], R[(i + 1) % R.length], i + 1 < R.length ? R[(i + 2) % R.length] : c]); }
}

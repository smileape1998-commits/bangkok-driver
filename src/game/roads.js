/* กราฟถนน: ขยายจาก map.json, บอกว่าจุดไหนอยู่บนถนน, หาเส้นทาง (ไม่ยุ่งกับภาพ) */
export const HALF = { main: 7, soi: 3.6, fly: 4.6 };   // ครึ่งความกว้างของผิวถนน
const STEP = 1.3;                                      // ต่างระดับเกินนี้ถือว่าคนละชั้น
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Roads {
  constructor(map) {
    this.map = map; this.nodes = {}; this.edges = []; this.closed = new Set();
    for (const [id, [x, z, y = 0]] of Object.entries(map.nodes)) this.nodes[id] = { id, x, y, z, adj: [] };
    const cut = {};   // จุดแยกที่อยู่กลางถนน: หั่นถนนเส้นนั้นเป็นท่อนให้เอง
    for (const [id, [a, b, t]] of Object.entries(map.splits)) { const A = this.nodes[a], B = this.nodes[b]; this.nodes[id] = { id, x: A.x + (B.x - A.x) * t, y: 0, z: A.z + (B.z - A.z) * t, adj: [] }; (cut[a + '|' + b] ||= []).push([t, id]); }
    for (const r of map.roads) for (let i = 0; i < r.path.length - 1; i++) {
      const a = r.path[i], b = r.path[i + 1], mid = cut[a + '|' + b] || (cut[b + '|' + a] || []).map(([t, n]) => [1 - t, n]);
      const ids = [a, ...mid.slice().sort((p, q) => p[0] - q[0]).map(q => q[1]), b];
      for (let j = 0; j < ids.length - 1; j++) this.link(r, this.nodes[ids[j]], this.nodes[ids[j + 1]]);
    }
  }
  link(road, a, b) {
    const len = Math.hypot(b.x - a.x, b.z - a.z), e = { i: this.edges.length, road, kind: road.kind, a, b, len, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len, w: HALF[road.kind], ramp: a.y !== b.y };
    this.edges.push(e); a.adj.push(e); b.adj.push(e);
  }
  close(ids = []) { this.closed = new Set(ids); }
  shut(e) { return this.closed.has(e.road.id); }
  height(e, s) { if (!e.ramp) return e.a.y; const up = e.b.y > e.a.y, k = clamp(((up ? s : e.len - s) - 12) / (e.len - 16), 0, 1); return Math.max(e.a.y, e.b.y) * k * k * (3 - 2 * k); }
  /* จุดบนท่อนถนน: s = ระยะจากต้นท่อน, off = เยื้องไปทางขวาเมื่อมองจาก a ไป b */
  at(e, s, off = 0) { return { x: e.a.x + e.dx * s - e.dz * off, y: this.height(e, s), z: e.a.z + e.dz * s + e.dx * off, e, s }; }
  near(e, x, z) {
    let s = clamp((x - e.a.x) * e.dx + (z - e.a.z) * e.dz, 0, e.len);
    if (this.shut(e)) { const lo = e.len * .32, hi = e.len * .68; if (s > lo && s < hi) s = s < e.len / 2 ? lo : hi; }   // ถนนปิดกันช่วงกลางไว้
    const cx = e.a.x + e.dx * s, cz = e.a.z + e.dz * s; return { s, cx, cz, d: Math.hypot(x - cx, z - cz) };
  }
  /* ดันจุดกลับเข้าถนนเมื่อหลุดขอบ คืนท่อนถนนที่อยู่และระยะที่ถูกดัน */
  contain(p, pad = .7) {
    let inn = null, top = -99, out = null, over = 1e9;
    for (const e of this.edges) {
      const n = this.near(e, p.x, p.z); if (n.d > e.w + 14) continue; const h = this.height(e, n.s); if (Math.abs(h - p.y) > STEP) continue;
      const o = n.d - (e.w - pad); if (o <= 0) { if (h > top + .01 || h > top - .01 && n.d < inn.d) { top = h; inn = { e, ...n }; } } else if (o < over) { over = o; out = { e, h, ...n }; }
    }
    if (inn) { p.y = top; return { e: inn.e, s: inn.s, push: 0 }; }
    if (!out) return this.snap(p);
    const k = (out.e.w - pad) / (out.d || 1), nx = (p.x - out.cx) / (out.d || 1), nz = (p.z - out.cz) / (out.d || 1); p.x = out.cx + (p.x - out.cx) * k; p.z = out.cz + (p.z - out.cz) * k; p.y = out.h; return { e: out.e, s: out.s, push: over, nx, nz };
  }
  snap(p) { const q = this.locate(p.x, p.z, p.y); p.x = q.x; p.y = q.y; p.z = q.z; return { e: q.e, s: q.s, push: 0 }; }
  locate(x, z, y = 0) { let best = null, bd = 1e9; for (const e of this.edges) { const n = this.near(e, x, z), h = this.height(e, n.s), d = n.d + Math.abs(h - y) * 4; if (d < bd) { bd = d; best = { e, s: n.s, x: n.cx, y: h, z: n.cz }; } } return best; }
  /* จุดจอดริมถนนจากชื่อถนน: t = สัดส่วนตลอดเส้น, side = 1 ขวา -1 ซ้าย */
  spot({ road, t, side = 1 }) {
    const r = this.map.roads.find(q => q.id === road); if (!r) throw new Error('ไม่มีถนนชื่อ ' + road);
    const P = r.path.map(i => this.nodes[i]), L = P.slice(1).map((q, i) => Math.hypot(q.x - P[i].x, q.z - P[i].z)); let left = t * L.reduce((a, b) => a + b, 0), i = 0; while (i < L.length - 1 && left > L[i]) left -= L[i++];
    const k = left / L[i], x = P[i].x + (P[i + 1].x - P[i].x) * k, z = P[i].z + (P[i + 1].z - P[i].z) * k; let e = null, d = 1e9; for (const q of this.edges) if (q.road === r) { const n = this.near(q, x, z); if (n.d < d) { d = n.d; e = q; } }
    const n = this.near(e, x, z), fwd = (P[i + 1].x - P[i].x) * e.dx + (P[i + 1].z - P[i].z) * e.dz > 0 ? 1 : -1; return this.at(e, n.s, side * fwd * (e.w - 1.7));
  }
  /* เส้นทางเร็วสุดจาก {e,s} ไป {e,s}: เลี่ยงถนนปิด และเลี่ยงทางยกระดับถ้า toll = false */
  route(A, B, opt) { const r = this.path(A, B, opt); if (r && B.x !== undefined) Object.assign(r.pts[r.pts.length - 1], { x: B.x, z: B.z }); return r; }
  path(A, B, { toll = false, speed = { main: 13, soi: 12, fly: 26 } } = {}) {
    if (A.e === B.e && !(this.shut(A.e) && (A.s < A.e.len / 2) !== (B.s < B.e.len / 2))) return { pts: [this.at(A.e, A.s), this.at(B.e, B.s)], len: Math.abs(A.s - B.s), tolls: 0 };
    const c = e => 1 / speed[e.kind], D = {}, from = {}, open = new Set(), put = (n, d, f) => { if (D[n.id] === undefined || d < D[n.id]) { D[n.id] = d; from[n.id] = f; open.add(n); } }, side = q => !this.shut(q.e) ? [1, 1] : q.s < q.e.len / 2 ? [1, 0] : [0, 1];
    const [sa, sb] = side(A), [ga, gb] = side(B); if (sa) put(A.e.a, A.s * c(A.e), null); if (sb) put(A.e.b, (A.e.len - A.s) * c(A.e), null);
    const goal = { d: 1e9, n: null };
    while (open.size) {
      let n = null; for (const q of open) if (!n || D[q.id] < D[n.id]) n = q; open.delete(n); if (D[n.id] >= goal.d) break;
      if (n === B.e.a && ga) { const d = D[n.id] + B.s * c(B.e); if (d < goal.d) { goal.d = d; goal.n = n; } } if (n === B.e.b && gb) { const d = D[n.id] + (B.e.len - B.s) * c(B.e); if (d < goal.d) { goal.d = d; goal.n = n; } }
      for (const e of n.adj) { if (this.shut(e)) continue; if (!toll && e.ramp && n.y < 1) continue; const m = e.a === n ? e.b : e.a; put(m, D[n.id] + e.len * c(e) + (n.adj.length > 2 ? .7 : 0), n); }
    }
    if (!goal.n) return null; const path = []; for (let n = goal.n; n; n = from[n.id]) path.unshift(n);
    const pts = [this.at(A.e, A.s), ...path.map(n => ({ x: n.x, y: n.y, z: n.z })), this.at(B.e, B.s)]; let len = 0, tolls = 0; for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); if (pts[i].y > 5 && pts[i - 1].y < 1) tolls++; }
    return { pts, len, tolls };
  }
  zone(x) { for (const [k, z] of Object.entries(this.map.zones)) if (x >= z.x[0] && x < z.x[1]) return k; return x < 0 ? 'yaowarat' : 'sukhumvit'; }
}

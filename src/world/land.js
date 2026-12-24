/* แลนด์มาร์กที่ทำให้จำแต่ละย่านได้: ซุ้มประตูเยาวราช วัดกับชิงช้าสวรรค์ฝั่งตรงข้าม เรือ ท่าน้ำ ลานคอนเสิร์ต และลานกีฬาใต้ทางยกระดับ
   โมเดลอยู่ใน art/build_land.py ตำแหน่งในเมืองคิดจาก roads ทั้งหมด ฉากฝั่งตรงข้ามวางตามแนวแม่น้ำ ถ้าโหลด land.glb ไม่ได้ก็ไม่มีอะไรเลย */
import { THREE, GL, U, Kit, mat, solid, city, seeded, rgb, cast } from './core.js';
import { Clay } from './clay.js';
import { has, stamp } from './kit3d.js';
import { kit, into } from './dress.js';
import { Line, chains } from './line.js';
import * as WATER from './water.js';
import PLACES from '../data/places.json' with { type: 'json' };
import FINDS from '../data/finds.json' with { type: 'json' };
import { scene, stall } from './routine.js';
const SEA = WATER.SEA ?? -1.5, CANAL = 6.6, TAU = Math.PI * 2, HOT = ['#f25c7a', '#ffc94a', '#3fb8a8', '#5a7af0'];
/* กรอบพิกัดของงานชิ้นหนึ่ง: a ไปทางขวา b ไปทางหน้า (+z ของโมเดล) */
const frame = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return { x, z, yaw, p: (a, b) => [x + a * c + b * s, z - a * s + b * c] }; };
const seg = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t); };
const line = P => new Line(P.map(([x, z]) => ({ x, z })), false), closest = (L, x, z) => { let d = 1e9, best = 0; for (let s = 0; s <= L.len; s += .5) { const q = L.at(s), k = Math.hypot(q.x - x, q.z - z); if (k < d) { d = k; best = s; } } return best; };

/* ---- ผัง: ที่ตั้งของทุกอย่าง ใช้ร่วมกันทั้ง clearings กับ buildLand ---- */
let memo = null, owner = null;
function plan(roads) {
  if (owner === roads) return memo; owner = roads; const p = memo = { courts: [] }, low = roads.edges.filter(e => e.kind !== 'fly'), spot = id => { const q = PLACES.spots.find(p => p.id === id); return q && roads.spot(q); };
  /* ซุ้มประตู: ราว 24 เมตรก่อนถึงคลอง เลื่อนให้อยู่กลางช่องระหว่างราวโคมของ city.js (ทุก 13 เมตร) */
  const Y = roads.edges.filter(e => e.road.id === 'yaowarat'), end = Y[Y.length - 1], c = end && chains(roads, 'main').list.find(c => c.E.includes(end)); if (c) { const i = c.E.indexOf(end), t = c.N[i + 1] === end.b ? c.T[i + 1] - 24 : c.T[i] + 24, s = 12 + 13 * (Math.floor((t - 12) / 13) + .5), q = c.line.at(s); p.gate = { ...frame(q.x, q.z, Math.atan2(q.dx, q.dz)), side: [c.line.at(s, 13.5), c.line.at(s, -13.5)], pole: c.line.at(16 + 25 * Math.ceil((s - 16) / 25), c.w + 2.9) }; }
  /* ลานคอนเสิร์ต: a ตามถนน b ลึกเข้าไปจากกลางถนน */
  const h = spot('hall'); if (h) { const m = roads.at(h.e, h.s), l = Math.hypot(h.x - m.x, h.z - m.z); p.hall = frame(m.x, m.z, Math.atan2((h.x - m.x) / l, (h.z - m.z) / l)); }
  /* ท่าเรือคลอง: ขอบตลิ่งฝั่งถนน หน้าท่าหันลงน้ำ */
  const map = roads.map, w = spot('pier'), dock = (L, half, x, z) => { const s = closest(L, x, z), q = L.at(s), k = (x - q.x) * -q.dz + (z - q.z) * q.dx > 0 ? 1 : -1, e = L.at(s, k * half); return { ...frame(e.x, e.z, Math.atan2(k * q.dz, -k * q.dx)), s, k }; };
  if (map.canal?.length > 1) { p.canal = line(map.canal); if (w) { p.pier = dock(p.canal, CANAL, w.x, w.z); const m = roads.at(w.e, w.s); p.pier.road = Math.hypot(m.x - p.pier.x, m.z - p.pier.z); /* ช่วงคลองที่ว่างระหว่างสะพาน */
    const ok = s => { const q = p.canal.at(s); return low.every(e => seg(q.x, q.z, e.a, e.b) > e.w + (e.kind === 'main' ? 3.5 : 1.5)); }; let a = p.pier.s, b = a; while (a > 0 && ok(a - .5)) a -= .5; while (b < p.canal.len && ok(b + .5)) b += .5; p.reach = [a, b]; } }
  if (map.river) {
    const R = p.river = line(new THREE.CatmullRomCurve3(map.river.path.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(120).map(v => [v.x, v.z])), H = p.half = map.river.w / 2, face = (s, off) => { const q = R.at(s, off); return frame(q.x, q.z, Math.atan2(q.dz, -q.dx)); };
    p.temple = face(330, H + 16); p.wheel = face(598, H - 1);
    const f = FINDS.find(f => f.id === 'chess'), e = f && roads.spot(f).e, n = e && ([e.a, e.b].find(n => n.adj.length > 2) || e.b); if (n) { p.boat = dock(R, H, n.x + 1, n.z); p.boat.road = Math.hypot(n.x - p.boat.x, n.z - p.boat.z); }
    /* แถวบ้านริมน้ำฝั่งตรงข้าม เฉพาะช่วงที่เห็นจากถนน เว้นที่วัดกับชิงช้า */
    p.row = []; const near = (x, z) => low.some(e => seg(x, z, e.a, e.b) < 205); for (let s = 60; s < R.len - 40; s += 8) { const q = R.at(s, H); if (near(q.x, q.z)) p.row.push(s); }
  }
  /* ช่วงใต้ทางยกระดับที่สูงเต็มที่และห่างถนนพื้นดินพอ: เลือกปลายช่วงที่ชิดถนน คนขี่ผ่านจะเห็น */
  const free = []; for (const c of chains(roads, 'fly').list) { let r = null; for (let s = 0; s <= c.line.len; s++) { const q = c.line.at(s); if (q.y > 7.6 && low.every(e => seg(q.x, q.z, e.a, e.b) > e.w + 5.4)) { if (!r) free.push(r = { c, a: s, b: s }); r.b = s; } else r = null; } }
  const ends = free.filter(r => r.b - r.a > 24).flatMap(r => [[r, r.a, 1], [r, r.b, -1]]).map(([r, s, d]) => { const q = r.c.line.at(s + d * 7.2); return { ...frame(q.x, q.z, Math.atan2(-d * q.dx, -d * q.dz)), r, s: s + d * 7.2, d }; }), by = q => ends.map(e => [Math.hypot(e.x - q.x, e.z - q.z), e]).sort((a, b) => a[0] - b[0]);
  if (h) for (const [d, e] of by(h).slice(0, 2)) if (d < 60) p.courts.push(e); /* สนามที่สาม: ช่วงที่เหลือซึ่งปลายหนึ่งชิดสี่แยกใหญ่ที่สุด ตลาดอยู่ปลายอีกด้าน */
  const big = Object.values(roads.nodes).filter(n => n.y < 1 && n.adj.filter(e => e.kind === 'main').length > 3), to = e => Math.min(...big.map(n => Math.hypot(n.x - e.x, n.z - e.z))), x = ends.filter(e => !p.courts.some(c => c.r === e.r) && e.r.b - e.r.a > 34).sort((a, b) => to(a) - to(b))[0]; if (x) { p.courts.push(x); const y = ends.find(e => e.r === x.r && e !== x), q = y.r.c.line.at(y.s - y.d * 1.6); p.market = frame(q.x, q.z, y.yaw); }
  return p;
}
/* ที่ดินที่ city.js ต้องเว้นไว้ไม่ให้ตึก ต้นไม้ และเสาทับ [x, z, รัศมี] */
export function clearings(roads) {
  if (!has('land')) return []; const p = plan(roads), L = [], add = (f, a, b, R) => L.push([...f.p(a, b), R]);
  if (p.gate) { for (const q of p.gate.side) L.push([q.x, q.z, 3]); L.push([p.gate.pole.x, p.gate.pole.z, 2.2]); for (const a of [-9.1, 9.1]) add(p.gate, a, 0, 2.6); }
  if (p.hall) { for (let a = -11.5; a < 12; a += 7.6) for (let b = 14.5; b < 38; b += 7.4) add(p.hall, a, b, 5.6); for (let a = -13; a < 14; a += 5.2) add(p.hall, a, 10, 3); }
  if (p.pier) { add(p.pier, -2.6, -2.5, 4.6); add(p.pier, 2.6, -2.5, 4.6); for (const a of [-4, 0, 4]) add(p.pier, a, -7.6, 3.6); } if (p.boat) { add(p.boat, 0, -3, 4.4); for (const a of [-4, 0, 4]) add(p.boat, a, -8, 3.6); }
  for (const c of p.courts) for (const b of [-4.8, 0, 4.8]) add(c, 0, b, 4.3); if (p.market) add(p.market, 0, 0, 4.6);
  if (p.temple) { add(p.temple, 0, -4, 40); add(p.temple, 30, -4, 24); add(p.wheel, 0, -6, 19); for (const s of p.row) { const q = p.river.at(s, p.half + 10); L.push([q.x, q.z, 8.6]); } }
  return L;
}

/* ---- ฉากฝั่งตรงข้าม: หมอกบางกว่าเมืองเล็กน้อย จึงเห็นเป็นเงาตัดฟ้า ตอนค่ำมีไฟส่องขึ้นจากฐาน (aU.x = แรงไฟที่คิดไว้แล้ว) ---- */
const farF = `
precision highp float; uniform vec3 uSun, uSky, uGnd, uFog, uZen, uDir; uniform float uNight, uLo, uHi; varying vec3 vC, vW, vN; varying float vK, vZ; varying vec2 vU;
void main() {
  vec3 n = normalize(vN), c; float k = floor(vK + .5), on = smoothstep(.45, .85, uNight), dusk = smoothstep(.1, .4, uNight) * (1. - on), far = smoothstep(uLo, uHi, vZ), keep = 1. - smoothstep(.8, 1., far), h = far * (1. - .22 * dusk * keep);   /* on = เปิดไฟแล้ว dusk = ช่วงตะวันตกดิน เข้มขึ้นให้เป็นเงาตัดฟ้า */
  vec3 light = mix(uGnd, uSky, n.y * .5 + .5) * (.95 + .14 * n.z) + uSun * 1.12 * max(0., dot(n, uDir));
  if (k == 1.) { vec2 g = vU / vec2(2.4, 3.), f = fract(g), d = floor(g); float w = step(.22, f.x) * step(f.x, .8) * step(.3, f.y) * step(f.y, .78), r = fract(sin(dot(d, vec2(12.9, 78.2)) + vC.r * 40.) * 4375.5); c = mix(vC * light * (1. - .14 * step(.9, f.y)), mix(vec3(.42, .5, .62) * light, vec3(1., .78, .45), step(.45, r) * on), w); }
  else if (k == 2.) { c = mix(vC * light, vC * 1.25, .3 + .7 * uNight); h *= 1. - .5 * on * keep; } else if (k == 4.) c = vC; else c = vC * light * (1. - .25 * on * vU.x) * (1. - .3 * dusk) + vC * vec3(1.3, .84, .42) * vU.x * on;
  gl_FragColor = vec4(mix(c, mix(uFog, uZen, .3 * smoothstep(3., 20., vW.y)), h), 1.);   /* ยอดสูงๆ จางเป็นสีเดียวกับแนวตึกของท้องฟ้า */
}`;
/* วางชิ้นส่วนลง Clay ในตำแหน่งจริง tint = [สีผิว 5, สีผิว 9] flip = กลับซ้ายขวา */
function set(k, part, x, y, z, yaw = 0, { s = 1, sy = s, tint = null, flip = false } = {}) {
  const p = k.P.length, n = k.I.length, T = tint && [].concat(tint), f = flip ? -s : s, c = Math.cos(yaw), q = Math.sin(yaw); stamp(k, 'land', part, T ? m => m === '#ffffff/5' ? [T[0], 0] : m === '#ffffff/9' ? [T[1] || T[0], 0] : m === '#ffffff/1' ? [T[0], 1] : null : undefined);
  for (let i = p; i < k.P.length; i += 3) { const X = k.P[i] * f, Z = k.P[i + 2] * s, a = k.N[i] * Math.sign(f), b = k.N[i + 2]; k.P[i] = X * c + Z * q + x; k.P[i + 1] = k.P[i + 1] * sy + y; k.P[i + 2] = Z * c - X * q + z; k.N[i] = a * c + b * q; k.N[i + 2] = b * c - a * q; }
  if (flip) for (let i = n; i < k.I.length; i += 3) { const a = k.I[i + 1]; k.I[i + 1] = k.I[i + 2]; k.I[i + 2] = a; } return k;
}
/* ไฟส่องวัด: สว่างที่โคนของแต่ละชั้นแล้วจางขึ้นไป */
function uplight(k, from, L, gain = 1) { const Y = k.P; for (let i = from; i < k.I.length; i += 3) { const T = [k.I[i], k.I[i + 1], k.I[i + 2]], m = (Y[T[0] * 3 + 1] + Y[T[1] * 3 + 1] + Y[T[2] * 3 + 1]) / 3; let l = L[0]; for (const q of L) if (q[0] < m) l = q; for (const v of T) k.U[v * 2] = (.3 + .85 * Math.exp(-Math.max(0, Y[v * 3 + 1] - l[0]) / l[1])) * (k.N[v * 3 + 1] > .6 ? .4 : 1) * gain; } }
/* หน้าต่างผิว 1: u = ระยะตามแนวผนัง v = ความสูง */
function windows(k, from) { for (let v = from; v < k.K.length; v++) if (k.K[v] === 1) { const a = k.N[v * 3], b = k.N[v * 3 + 2]; k.U[v * 2] = k.P[v * 3] * b - k.P[v * 3 + 2] * a; k.U[v * 2 + 1] = k.P[v * 3 + 1]; } }
/* ไฟส่องตอนค่ำของงานในเมือง: คิดแสงจากหลอดไฟทีละดวงตอนโหลด แล้วสลับสีทั้งก้อนตอนไฟเปิด L = [x, y, z, ไกล, [r, g, b]] */
function nightly(mesh, L) {
  const { position: P, normal: N, aC, aK } = mesh.geometry.attributes, day = [aC.array, aK.array]; let on = false;
  const dark = (() => { const C = day[0].slice(), K = day[1].slice(); for (let i = 0; i < K.length; i++) { if (K[i] === 2 || K[i] === 4 || K[i] === 10) continue; const j = i * aC.itemSize, x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = N.getX(i), b = N.getY(i), c = N.getZ(i), l = [.285 + .065 * b, .295 + .085 * b, .49 + .125 * b]; for (const [X, Y, Z, R, q] of L) { const u = X - x, v = Y - y, w = Z - z, d = Math.sqrt(u * u + v * v + w * w); if (d >= R) continue; const f = (1 - d / R) ** 2 * Math.max(0, .12 + .88 * (a * u + b * v + c * w) / (d || 1)); l[0] += f * q[0]; l[1] += f * q[1]; l[2] += f * q[2]; } for (let n = 0; n < 3; n++) C[j + n] = Math.min(255, C[j + n] * l[n]); K[i] = 2; } return [C, K]; })();
  return want => { if (want === on) return; on = want; [aC.array, aK.array] = on ? dark : day; aC.needsUpdate = aK.needsUpdate = true; };
}
function farSide(p) {
  const k = new Clay(), r = seeded(977), pick = a => a[Math.floor(r() * a.length)], { river: R, half: H, temple: T, wheel: W } = p, face = q => Math.atan2(q.dz, -q.dx), LV = [[0, 2.4], [2.8, 2.6], [6.4, 3.2], [11.2, 3], [15.6, 3], [19.2, 4], [26.7, 10]];
  let i = 0; set(k, 'temple', T.x, 0, T.z, T.yaw); uplight(k, i, LV); i = k.I.length; let q = T.p(32, 3); set(k, 'viharn', q[0], .5, q[1], T.yaw); for (const a of [-10, 10]) { q = T.p(a, 20.8); set(k, 'sala', q[0], .2, q[1], T.yaw); } uplight(k, i, [[0, 7]], .95); set(k, 'wheel_leg', W.x, .2, W.z, W.yaw);
  const tree = (x, z, s, palm) => into(k, palm ? 'palm_far' : 'tree_far', x, 0, z, { s, yaw: r() * 6, tint: pick(['#5f9e4a', '#4c8a4c', '#6aa844', '#3f7d4a']) }), green = kit(), clear = s => { const a = R.at(s, H + 10); return Math.hypot(a.x - T.x, a.z - T.z) > 47 && Math.hypot(a.x - W.x, a.z - W.z) > 21; };
  if (green) for (const [a, b, s, m] of [[-24, 8, 2.1, 0], [-31, 14, 1.8, 0], [-28, 4, 1.5, 1], [41, 15, 1.7, 0], [44, 4, 2.2, 0], [21, 12, 1.3, 1], [-19, 18, 1.2, 1], [-34, -4, 2.4, 0]]) { const [x, z] = T.p(a, b); tree(x, z, s, m); }
  if (green) for (const a of [-17, 17, -21]) { const [x, z] = W.p(a, -6); tree(x, z, 1.7, a < -18); }
  for (let j = 0, s = p.row[0]; s < p.row[p.row.length - 1]; j++) { const u = r(), kind = j % 4 === 1 ? 'fs_stilt' : u < .36 ? 'fs_shop' : u < .62 ? 'fs_ware' : u < .74 ? 'fs_mid' : 'trees', w = { fs_stilt: 9, fs_shop: 13.6, fs_ware: 15.5, fs_mid: 12.5, trees: 9 }[kind], at = R.at(s + w / 2, H + (kind === 'fs_stilt' ? -3.2 : 6.5)); s += w + 1 + r() * 3; if (!clear(s - w / 2) || !clear(s - w) || !clear(s)) continue; const yaw = face(at), n = k.K.length;
    if (kind === 'trees') { if (green) for (let e = 0; e < 3; e++) { const t = R.at(s - w + 1.5 + e * 3, H + 7 + r() * 7); tree(t.x, t.z, 1.3 + r() * .9, r() < .4); } continue; }
    if (kind === 'fs_stilt') set(k, kind, at.x, 0, at.z, yaw, { tint: [pick(['#a8b8a0', '#c9a06a', '#8fb4b8', '#d9c08a', '#b98458']), pick(['#a8563c', '#5f8f8a', '#8a8f9c', '#4f7fa8', '#b8523c'])], flip: r() < .5 }); else if (kind === 'fs_mid') { set(k, kind, at.x, 0, at.z, yaw, { sy: 12 + Math.floor(r() * 4) * 3, tint: pick(['#e8dcc8', '#cfd8e6', '#f0c8b0', '#c8dccc']) }); windows(k, n); } else set(k, kind, at.x, 0, at.z, yaw, { tint: kind === 'fs_ware' ? [pick(['#d9c9ac', '#b9c4c9', '#c98f6a', '#a9b89a']), pick(['#8f5a48', '#6f8a92', '#7a8f7a'])] : pick(['#e8b48a', '#a9cbbf', '#f0d79a', '#d99a86', '#b9c8e0']), flip: r() < .5 }); }
  return k;
}

/* ---- ป้ายทุกใบในภาพเดียว [ซ้าย บน กว้าง สูง] ---- */
const SLOT = { gate: [0, 0, 940, 270], canal: [0, 274, 510, 85], river: [514, 274, 510, 85], s0: [0, 364, 510, 258], s1: [514, 364, 510, 258], s2: [0, 626, 510, 258], s3: [514, 626, 510, 258], sport: [0, 890, 510, 85], mk0: [514, 890, 253, 85], mk1: [771, 890, 253, 85] };
function paintSigns(g) {
  const say = (t, x, y, w, s, c, base = 'middle') => { g.textAlign = 'center'; g.textBaseline = base; do g.font = `700 ${s -= 3}px "Noto Sans Thai"`; while (g.measureText(t).width > w); g.fillStyle = c; g.fillText(t, x, y); return s; }, box = (k, c) => { const [x, y, w, h] = SLOT[k]; g.fillStyle = c; g.fillRect(x - 1, y - 1, w + 3, h + 3); return SLOT[k]; }, disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  { const [x, y, w, h] = box('gate', '#12305c'), G = '#f4b93a'; g.fillStyle = '#1b417a'; g.fillRect(x + 26, y + 26, w - 52, h - 52); g.strokeStyle = G; g.lineWidth = 9; g.strokeRect(x + 14, y + 14, w - 28, h - 28); g.lineWidth = 3; g.strokeRect(x + 28, y + 28, w - 56, h - 56);
    for (const q of [x + 92, x + w - 92]) { disc(q, y + h / 2, 48, G); disc(q, y + h / 2, 40, '#c8322a'); g.strokeStyle = G; g.lineWidth = 6; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.arc(q + Math.cos(a) * 17, y + h / 2 + Math.sin(a) * 17, 13, 0, 7); g.stroke(); } disc(q, y + h / 2, 8, G); }
    for (const [d, c] of [[7, '#8a4a10'], [0, '#ffd45e']]) say('เยาวราช', x + w / 2 + d * .6, y + h / 2 + 12 + d, w - 330, 184, c); }
  for (const [k, t, c, e] of [['canal', 'ท่าเรือคลองใส', '#1f4f8a', '#ffc94a'], ['river', 'ท่าข้ามฟาก', '#1f4f8a', '#ffc94a'], ['sport', 'ลานกีฬาใต้ทาง', '#1f7a5c', '#ffd23f'], ['mk0', 'ตลาดนัด', '#c8322a'], ['mk1', 'ใต้ทาง', '#c8322a']]) {
    const [x, y, w, h] = box(k, c), m = y + h / 2; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.fillStyle = e; if (e) for (const q of [x + 42, x + w - 42]) if (k === 'sport') { disc(q, m, 20, e); g.strokeStyle = c; g.lineWidth = 4; for (const d of [-1, 1]) { g.beginPath(); g.arc(q + d * 24, m, 19, d < 0 ? -1 : 2.14, d < 0 ? 1 : 4.14); g.stroke(); } g.beginPath(); g.moveTo(q, m - 20); g.lineTo(q, m + 20); g.stroke(); } else { g.beginPath(); g.moveTo(q - 17, m + 4); g.lineTo(q + 17, m + 4); g.lineTo(q + 10, m + 17); g.lineTo(q - 10, m + 17); g.fill(); g.fillRect(q - 2, m - 22, 4, 24); g.beginPath(); g.moveTo(q + 4, m - 20); g.lineTo(q + 17, m - 2); g.lineTo(q + 4, m - 2); g.fill(); }
    say(t, x + w / 2, m + 5, w - (e ? 150 : 34), e ? 62 : 66, e ? '#ffffff' : '#ffe08a'); }
  /* จอเวที: ภาพนามธรรมสี่จังหวะ ผลมะม่วงกับแท่งเสียง */
  for (let f = 0; f < 4; f++) { const [x, y, w, h] = SLOT['s' + f], C = [['#2a1b5e', '#ff4f9a'], ['#0f3f5e', '#ffb02e'], ['#5e1b46', '#46e0d0'], ['#1b2a5e', '#ffd23f']][f]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = C[0]; g.fillRect(x, y, w, h); const cx = x + w / 2, cy = y + h * .45;
    g.globalAlpha = .34; g.fillStyle = C[1]; for (let i = 0; i < 14; i++) { const a = (i + f * .25) / 14 * TAU; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 420, cy + Math.sin(a) * 420); g.lineTo(cx + Math.cos(a + .22) * 420, cy + Math.sin(a + .22) * 420); g.fill(); } g.globalAlpha = 1;
    for (let i = 0; i < 26; i++) { const v = 14 + 62 * Math.abs(Math.sin(i * 1.7 + f * 1.9) * Math.cos(i * .6 + f)); g.fillStyle = ['#ff4f9a', '#ffd23f', '#46e0d0', '#8a7aff'][(i + f) % 4]; g.fillRect(x + 5 + i * 19.4, y + h - v, 14, v); }
    for (const [d, s, o] of [[-1, .7, f % 2 * 8], [1, .7, (f + 1) % 2 * 8]]) { const mx = cx + d * 196, my = cy - 8 - o; g.save(); g.translate(mx, my); g.rotate(d * .35); g.scale(s, s); g.fillStyle = '#ff9d2e'; g.beginPath(); g.ellipse(0, 0, 40, 54, .3, 0, 7); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(-8, -8, 26, 38, .3, 0, 7); g.fill(); g.fillStyle = '#3fb87a'; g.beginPath(); g.ellipse(22, -56, 24, 9, -.5, 0, 7); g.fill(); g.restore(); }
    say('มะม่วงดอง', cx + 4, cy + 5, 290, 92, C[0]); say('มะม่วงดอง', cx, cy, 290, 92, '#ffffff'); g.restore(); }
}

export function buildLand(roads) {
  const group = new THREE.Group(), none = { group, tick() {} }; if (!has('land')) return none;
  const p = plan(roads), nice = kit(), S = new Kit(), glow = new Kit(), near = []; let bulbs = []; const WARM = [2.3, 1.75, 1.05], keep = (k, x, z, r, m = city) => { const q = cast(k.mesh(m), near.length); group.add(q); near.push([q, x, z, r, nightly(q, bulbs)]); bulbs = []; return q; };
  const board = (f, a, y, b, w, h, slot, back = false) => { const [L, T, W, H] = SLOT[slot], u0 = (L + 1) / 1024, u1 = (L + W - 1) / 1024, v1 = 1 - (T + 1) / 1024, v0 = 1 - (T + H - 1) / 1024, d = back ? -1 : 1, i = f.p(a - d * w / 2, b), j = f.p(a + d * w / 2, b); S.quad([i[0], y, i[1]], [j[0], y, j[1]], [j[0], y + h, j[1]], [i[0], y + h, i[1]], [0, 0, 1], [1, 1, 1], 0, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); return S.K.length - 4; };
  const put = (k, f, part, a, b, yaw = 0, o = {}, y = 0) => { const [x, z] = f.p(a, b); return set(k, part, x, y, z, f.yaw + yaw, o); }, prop = (k, f, part, a, b, yaw = 0, o = {}, y = 0) => { if (!nice) return; const [x, z] = f.p(a, b); into(k, part, x, y, z, { ...o, yaw: f.yaw + yaw }); }, flat = (k, f, a, b, y, w, d, c, yaw = 0) => { const [x, z] = f.p(a, b); k.flat(x, y, z, w, d, c, { yaw: f.yaw + yaw }); }, lamp = (f, a, b, w, d, c, y = .26) => { const [x, z] = f.p(a, b); glow.flat(x, y, z, w, d, c, { yaw: f.yaw }); };

  const bulb = (f, a, y, b, R, c = WARM, w = 1) => { const [x, z] = f.p(a, b); bulbs.push([x, y, z, R, c.map(v => v * w)]); };

  /* สายไฟประดับ: เส้นหย่อนจาก a ถึง b กับดวงไฟสี n - 1 ดวง */
  const INK = rgb('#2f3242'), festoon = (k, a, b, sag, n, R = .12) => { const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; for (let i = 0; i < n; i++) { const [x, y, z] = at(i / n), [u, v, w] = at((i + 1) / n), h = .045; k.quad([x, y, z], [u, v, w], [u, v + h, w], [x, y + h, z], [0, 1, 0], INK); k.quad([u, v, w], [x, y, z], [x, y + h, z], [u, v + h, w], [0, 1, 0], INK); if (!i) continue; const c = rgb(HOT[i % 4]), q = j => [x + Math.cos(j * Math.PI / 2) * R, y - R * 1.7, z - Math.sin(j * Math.PI / 2) * R]; for (let j = 0; j < 4; j++) k.quad(q(j), [x, y - R * 2.8, z], q(j + 1), [x, y, z], [0, 0, 1], c, 2); } };

  /* ซุ้มประตูเยาวราช กับท่าเรือคลองใส อยู่ใกล้กัน จึงเป็นก้อนเดียว */
  const G = new Clay(); let cx = 0, cz = 0;
  if (p.gate) { const f = p.gate; cx = f.x; cz = f.z; put(G, f, 'gate', 0, 0, 0, {}, .09); put(G, f, 'gate', 0, 0, 0, { flip: true }, .09); put(G, f, 'gate_top', 0, 0, 0, {}, .09); board(f, 0, 9.2, .345, 6.1, 1.76, 'gate'); board(f, 0, 9.2, -.345, 6.1, 1.76, 'gate', true); lamp(f, 0, 0, 30, 17, '#ff9a4a'); for (const a of [-8.3, 8.3]) lamp(f, a, 0, 9, 9, '#ff5a34', .28); for (const b of [-1, 1]) { for (const a of [-1, 1]) { bulb(f, a * 7.2, .5, b * 3, 13); bulb(f, a * 5.6, 8.9, b * 2.2, 6.5, WARM, .9); bulb(f, a * 9.8, 6.6, b * 1.8, 4.5); bulb(f, a * 8.3, 5.4, b * 1.9, 3.4, [1.6, .4, .2]); } bulb(f, 0, 8.7, b * 2.6, 7, WARM, 1.1); } }
  if (p.pier) { const f = p.pier, w = f.road - 9.8; if (!p.gate) { cx = f.x; cz = f.z; } put(G, f, 'pier_canal', 0, 0, 0, {}, .06); flat(G, f, 0, -(w + 4.6) / 2, .075, 3.2, w - 4.4, '#d9c3a2'); board(f, 0, .06 + 4.09, -3.7, 5.3, .88, 'canal', true); board(f, 0, .06 + 4.09, 2.3, 5.3, .88, 'canal'); for (const a of [-2.8, 2.8]) bulb(f, a, 3.7, -.7, 8.5, WARM, 1.3); bulb(f, 0, 3, -7, 8); lamp(f, 0, -1, 15, 11, '#ffd9a0', 1.4); lamp(f, 0, -6.4, 9, 7, '#ffd9a0'); set(G, 'longtail', ...at3(f.p(-13.4, 1.5), SEA), f.yaw + Math.PI, { tint: '#2f9fd8' }); for (const a of [-3.4, 3.4]) prop(G, f, 'pot', a, -3.5, 0, {}, .06); prop(G, f, 'cooler', -3.6, .6, 1.57, { tint: '#5aa9e8' }, 1.32); }
  if (G.P.length) keep(G, cx, cz, 235);
  /* ท่าโป๊ะริมแม่น้ำ */
  if (p.boat) { const f = p.boat, k = new Clay(); put(k, f, 'pier_river', 0, 0, 0, {}, .06); { const w = f.road - 9.8; flat(k, f, 0, -(w + 4.2) / 2, .075, 3, w - 4, '#d9c3a2'); } board(f, 0, .06 + 3.78, -2.53, 4.85, .86, 'river', true); board(f, 0, .06 + 3.78, -2.37, 4.85, .86, 'river'); set(k, 'longtail', ...at3(f.p(1.5, 17.2), SEA), f.yaw, { tint: '#e0459a' }); prop(k, f, 'umbrella', 3.4, 12.4, 0, { tint: '#ffb53d' }, -.64); for (const a of [-6, 6]) bulb(f, a, 3, 10.3, 10, WARM, 1.3); bulb(f, 0, 5.6, -4.4, 8); bulb(f, 0, 3.4, 3, 7); lamp(f, 0, -4, 11, 10, '#ffd9a0'); lamp(f, 0, 12.6, 17, 10, '#ffd9a0', -.5); keep(k, f.x, f.z, 235); }

  /* คนนั่งล้อมโต๊ะที่ (a, b) */
  const eat = (f, a, b, L, seat) => scene(f, L.map(([u, v]) => ['diner', u, v, Math.atan2(a - u, b - v), { seat, dry: 1 }]), { zone: 'siam' });
  /* ลานคอนเสิร์ตกับสนามสองฝั่งถนนใต้ทางยกระดับ */
  let screen = -1; const court = (k, f, kind) => {
    const base = ['#2f7fa8', '#c8643c', '#3f8f6a'][kind], ink = '#f4f5f8', y = .115, bar = (a, b, w, d, c = ink) => flat(k, f, a, b, y, w, d, c), arc = (a, b, r, t0, t1, n) => { for (let i = 0; i < n; i++) { const u = t0 + (t1 - t0) * i / n, v = t0 + (t1 - t0) * (i + 1) / n, q = (t, R) => { const [x, z] = f.p(a + Math.cos(t) * R, b + Math.sin(t) * R); return [x, y, z]; }; k.quad(q(u, r), q(v, r), q(v, r - .09), q(u, r - .09), [0, 1, 0], rgb(ink)); } };
    flat(k, f, 0, 0, .1, 8.6, 14.8, ['#7fb8c9', '#8a93a6', '#a9c7a0'][kind]); flat(k, f, 0, 0, .108, 6.1, 13.2, base); for (const s of [-1, 1]) { bar(s * 3.05, 0, .09, 13.2); bar(0, s * 6.6, 6.19, .09); }
    if (kind === 1) { flat(k, f, 0, -4.4, .111, 2.6, 4.4, '#2f5f8a'); for (const s of [-1, 1]) bar(s * 1.3, -4.4, .08, 4.4); bar(0, -2.2, 2.68, .08); arc(0, -2.2, 1.2, 0, Math.PI, 10); arc(0, -5.4, 4.6, .85, Math.PI - .85, 14); bar(0, 6.55, 6.1, .09); put(k, f, 'hoop', 0, -6.5); }
    else { bar(0, 0, 6.1, .08); for (const s of [-1, 1]) { arc(0, s * 4.2, .5, 0, TAU, 10); for (const q of [-1, 1]) arc(q * 3.05, 0, 1.1, s > 0 ? q > 0 ? Math.PI / 2 : 0 : q > 0 ? Math.PI : Math.PI * 1.5, s > 0 ? q > 0 ? Math.PI : Math.PI / 2 : q > 0 ? Math.PI * 1.5 : TAU, 5); } put(k, f, 'takraw', 0, 0); }
    for (let i = 0; i < 4; i++) put(k, f, 'fence', -4.2, -5.6 + i * 3.2, Math.PI / 2); for (const q of [-1, 1]) board(frame(...f.p(-4.2 + q * .1, 2.4), f.yaw + q * Math.PI / 2), 0, 1.72, 0, 5.4, .9, 'sport'); prop(k, f, 'bench', 3.9, -2.5, -Math.PI / 2, {}, .1); prop(k, f, 'bench', 3.9, 2.5, -Math.PI / 2, {}, .1); for (const b of [-6.8, 6.9]) prop(k, f, 'pot', 4, b, b, {}, .1); prop(k, f, 'bin', 3.9, 5, 0, { tint: '#ffc94a' }, .1); lamp(f, 0, 0, 15, 20, '#e8f0ff'); for (const b of [-4, 4]) bulb(f, 0, 7, b, 15, [2, 2.1, 2.2], 1.3);
    /* สนามบาสตอนเย็นมีเต้นแอโรบิก อีกสองสนามเตะตะกร้อ */
    const PI = Math.PI, y1 = { y: .112 }, seat = { seat: .66, open: 1 }, folk = scene(f, [...(kind === 1 ? [['coach', 0, -4.7, 0, y1], ...[[-2, -1.6], [0, -1.2], [2, -1.6], [-1.1, .7], [1.1, .7], [-2.1, 2.8], [0, 3], [2.1, 2.8]].map(([a, b]) => ['aero', a, b, PI, y1])] : [['kick', -1.2, 1.9, PI, y1], ['kick', 1.3, 3.6, PI, y1], ['kick', .9, -1.9, 0, y1], ['kick', -1.4, -4, 0, y1]]), ['bench', 4, -3.05, -PI / 2, seat], ['bench', 4, -1.95, -PI / 2, seat], ['bench', 4, 2.3, -PI / 2, seat]], { zone: 'siam' });
    if (!folk) for (const [a, b, w, c] of kind === 1 ? [[.6, -3.6, Math.PI, 0], [-1.4, 1.4, 2.9, 1], [1.8, 3, 3.4, 2]] : [[-1.2, 1.7, Math.PI, 0], [1.3, 3.8, 3.3, 0], [.9, -1.6, 0, 1], [-1.4, -4.2, .2, 1]]) put(k, f, 'fan', a, b, w, { tint: HOT[c] }, .11); };
  const shows = p.courts.slice(0, 2), other = p.courts[2];
  if (p.hall) {
    const f = p.hall, k = new Clay();
    for (let i = 0; i < 10; i++) for (const a of [-9.7, 0, 9.7]) flat(k, f, a, 11.7 + i * 2.95, .07, 9.68, 2.95, (i + (a ? 1 : 0)) % 2 ? '#d3cddb' : '#c4bdd0'); for (const a of [-14.4, 14.4]) flat(k, f, a, 25, .078, .5, 29.4, '#8a7fb0');
    /* เวทีอยู่ด้านเหนือ หันไปทางสี่แยกใหญ่ เอียงเข้าหาถนนเล็กน้อย คนขี่มาจากแยกเห็นจอเต็มๆ */
    const stage = frame(...f.p(-8.4, 25.4), f.yaw + Math.PI / 2 + .3); put(k, stage, 'stage', 0, 0); for (const a of [-10, 10]) put(k, stage, 'speaker', a, 1.4, a > 0 ? -.12 : .12); screen = board(stage, 0, 2.74, -3.32, 9.3, 4.7, 's0'); for (let i = 0; i < 6; i++) put(k, stage, 'barrier', -6 + i * 2.4, 7.2, 0, { tint: HOT[i % 4] });
    for (const [i, a] of [-13.2, -10.4, -7.6, 6.4, 9.2, 12].entries()) put(k, f, 'flag', a, 11.3, .15, { tint: HOT[i % 4] }); put(k, f, 'booth', 11.4, 27.5, -Math.PI / 2, { tint: '#5a7af0' });
    const r = seeded(31), show = scene(stage, [['star', .4, 1.6, 0, { y: 1.3 }], ['strum', -2.6, .6, .15, { y: 1.3 }], ...Array.from({ length: 16 }, (_, i) => ['cheer', -6 + (i % 8) * 1.7 + (i > 7 ? .8 : 0) + r() * .7, 8.8 + (i >> 3) * 1.7 + r() * .7, Math.PI + (r() - .5) * .4, { y: .08 }])], { zone: 'siam' }); if (!show) for (let i = 0; i < 12; i++) { const a = -5.8 + (i % 6) * 2.2 + r() * .9, b = 9 + Math.floor(i / 6) * 2 + r() * .9; put(k, stage, 'fan', a, b, Math.PI + (r() - .5) * .5, { tint: HOT[Math.floor(r() * 4)], s: .94 + r() * .1 }, .08); }
    prop(k, f, 'cart_grill', 11.8, 36.4, Math.PI, { tint: '#f25c7a' }, .08); prop(k, f, 'umbrella', 11.6, 33, 0, { tint: '#ffc94a' }, .08); prop(k, f, 'table', 11.6, 33, 0, {}, .08); for (const [a, b] of [[10.5, 33.2], [12.6, 32.6], [11.4, 34.1]]) prop(k, f, 'stool', a, b, 0, { tint: '#d8463f', s: 1.12 }, .08); eat(f, 11.6, 33, [[10.5, 33.2], [12.6, 32.6], [11.4, 34.1]], .606); { const [x, z] = f.p(11.8, 36.4); stall(x, z, f.yaw + Math.PI, { grill: true, seats: false }); }
    /* สายไฟระย้าจากหลังคาเวทีมาที่เสาปลายลาน */
    for (const b of [13, 38]) { const [x, z] = f.p(13.6, b); k.tube(x, 0, z, .09, 5.6, '#e4e6ee', { n: 5 }); festoon(k, [x, 5.55, z], at3(stage.p(b < 20 ? 7.5 : -7.5, 4.2), 8.6), 1.5, 12); bulb(f, 6, 5, b, 11, WARM, .7); }
    for (const a of [-1, 1]) { bulb(stage, a * 4.4, 7.6, 3, 11, a < 0 ? [2.6, .7, 2] : [.6, 1.9, 2.4]); bulb(stage, a * 3, 4.4, 4.5, 15, [1.3, 1, 1.7]); } bulb(stage, 0, 7.4, 1.5, 9, [1.6, 1.5, 1.6]);
    { const [x, z] = stage.p(0, 2); glow.flat(x, .27, z, 34, 26, '#7a40ae', { yaw: stage.yaw }); } lamp(f, 6, 22, 22, 26, '#5e4358'); shows.forEach((c, i) => court(k, c, i)); keep(k, f.x, f.z, 245);
  }
  /* สนามที่สาม กับมุมตลาดที่ปลายอีกด้านของช่วงเดียวกัน */
  if (other) { const k = new Clay(); court(k, other, 2); if (p.market) { const f = p.market; flat(k, f, 0, 0, .1, 9.4, 9.6, '#b9b3a6'); for (const d of [-1, 1]) { const [x, z] = f.p(d * 3.2, 4.6); k.box(x, .1, z, .16, 2.7, .16, '#f4f5f8', { yaw: f.yaw }); k.box(x, 2.78, z, 3.1, 1.16, .12, '#8c1f1f', { yaw: f.yaw }); board(f, d * 3.2, 2.86, 4.7, 2.95, .99, d < 0 ? 'mk0' : 'mk1'); const e = f.p(d * 4.5, -4.5); k.tube(e[0], .1, e[1], .06, 3.6, '#f4f5f8', { n: 4 }); festoon(k, at3(f.p(d * 4.5, 4.6), 3.94), [e[0], 3.66, e[1]], .7, 6); bulb(f, d * 3.6, 3.4, 0, 8, WARM, .8); }
      festoon(k, at3(f.p(-4.5, -4.5), 3.66), at3(f.p(4.5, -4.5), 3.66), .7, 6);
      for (let i = 0; i < 5; i++) flat(k, f, -4.2 + i * .95, -2.6, .108, .08, 2.8, '#f4f5f8'); prop(k, f, 'cart_glass', 3, 1.4, -Math.PI / 2, { tint: '#ffc94a' }, .1); prop(k, f, 'umbrella', -2.6, 1.2, 0, { tint: '#3fb8a8' }, .1); prop(k, f, 'table', -2.6, 1.2, 0, {}, .1); for (const [a, b] of [[-1.5, 1.4], [-3.6, .8], [-2.4, 2.3]]) prop(k, f, 'stool', a, b, 0, { tint: '#5aa9e8', s: 1.12 }, .1); eat(f, -2.6, 1.2, [[-1.5, 1.4], [-3.6, .8], [-2.4, 2.3]], .626); { const [x, z] = f.p(3, 1.4); stall(x, z, f.yaw - Math.PI / 2, { seats: false }); } prop(k, f, 'crates', 3.4, -1.6, .3, {}, .1); prop(k, f, 'cooler', 2.2, -2.2, .2, { tint: '#d8433c' }, .1); lamp(f, 0, 0, 13, 13, '#ffd9a0'); bulb(f, 0, 5, 1, 11, WARM, 1.2); bulb(f, 0, 4.4, 6.5, 6); } keep(k, (other.x + (p.market || other).x) / 2, (other.z + (p.market || other).z) / 2, 245); }

  /* ฝั่งตรงข้ามกับชิงช้าสวรรค์ */
  let wheel = null, cabins = null, coast = null; const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), COL = new THREE.Color(), far = mat(GL.cityV, farF, { uLo: { value: 84 }, uHi: { value: 285 } });
  const many = (parts, tints, m) => { const k = new Clay(); for (const q of parts) stamp(k, 'land', q); const g = new THREE.InstancedMesh(k.geo(), m, tints.length); g.frustumCulled = false; tints.forEach((c, i) => g.setColorAt(i, COL.setRGB(...rgb(c)))); group.add(g); return g; };
  if (p.river) {
    coast = farSide(p).mesh(far); group.add(coast); wheel = new THREE.Group(); wheel.position.set(p.wheel.x, 21, p.wheel.z); wheel.rotation.y = p.wheel.yaw; const k = new Clay(); stamp(k, 'land', 'wheel'); wheel.add(k.mesh(far)); cabins = many(['cabin'], Array.from({ length: 16 }, (_, i) => ['#e8455c', '#ffc53d', '#2fb8a0', '#4a8fe0'][i % 4]), far); wheel.add(cabins); group.add(wheel);
  }
  /* เรือ: ทุกลำเดินตามเส้นของตัวเองด้วยเวลา t จึงถ่ายภาพนิ่งได้ */
  const fleet = [], ship = (g, i, path, s0, v, off = 0, o = {}) => fleet.push({ g, i, path, s0, v, off, size: 1, loop: false, lag: 2, ...o });
  if (p.river) {
    const R = p.river, f = many(['ferry', 'ferry_w'], ['#f2762e', '#2f9f6a', '#e8455c'], solid); ship(f, 0, R, 452, 4.5, 13); ship(f, 1, R, 640, -4.2, -13); ship(f, 2, R, 190, 4.5, 14);
    const b = many(['barge', 'barge_w'], ['#3f8fd0', '#e0b030', '#d8433c'], solid), t = many(['tug', 'tug_w'], ['#ffffff'], solid); ship(t, 0, R, 470, 1.5, 0); for (let i = 0; i < 3; i++) ship(b, i, R, 470 - 18.8 - i * 19.4, 1.5, 0, { lag: 6 });
  }
  const loop = P => { const C = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'), n = Math.ceil(C.getLength() / 2.5); return line(C.getSpacedPoints(n).map(v => [v.x, v.z])); }, tails = [];
  if (p.reach && p.reach[1] - p.reach[0] > 24) { const [a, b] = p.reach, C = p.canal, P = [], s0 = a + 9.5, s1 = b - 9.5, w = 2.3, at = (s, o) => { const q = C.at(s, o); return [q.x, q.z]; }; for (let s = s0; s <= s1; s += 3) P.push(at(s, w)); P.push(at(s1 + w, 0)); for (let s = s1; s >= s0; s -= 3) P.push(at(s, -w)); P.push(at(s0 - w, 0)); tails.push(['#ffb53d', loop(P), 8, 1.9, { size: .88, lag: 3 }]); }
  /* หางยาวรับคนจากท่าไปหน้าวัด: วนอยู่ฝั่งเมือง ไม่ตัดร่องน้ำของเรือโดยสารกับเรือโยง */
  if (p.boat && p.temple) { const { s: s0, k } = p.boat, d = s0 > 330 ? -1 : 1, e = 330, P = [], at = (s, o) => { const q = p.river.at(s, k * o); P.push([q.x, q.z]); }, n = Math.ceil(Math.abs(e - s0 - d * 15) / 14); for (let i = 0; i <= n; i++) at(s0 + d * 15 + (e - s0 - d * 15) * i / n, 20.5); at(e + d * 7, 26); for (let i = n; i >= 1; i--) at(s0 + d * 15 + (e - s0 - d * 15) * i / n, 32); at(s0 + d * 14, 30.5); at(s0 + d * 10, 25); tails.push(['#46c48a', loop(P), 40, 5.2, { lag: 4 }]); }
  if (tails.length) { const g = many(['longtail', 'longtail_w'], tails.map(t => t[0]), solid); tails.forEach(([c, path, s0, v, o], i) => ship(g, i, path, s0, v, 0, { loop: true, ...o })); }
  const sail = t => { for (const q of fleet) { const L = q.path.len, s = ((q.s0 + q.v * t) % L + L) % L, d = q.lag, w = q.loop ? v => (v + L) % L : v => Math.max(0, Math.min(L, v)), c = q.path.at(s, q.off), a = q.path.at(w(s - d), q.off), b = q.path.at(w(s + d), q.off), k = q.v < 0 ? -1 : 1; q.x = c.x; q.z = c.z; E.set(Math.sin(t * .9 + q.i * 2) * .018, Math.atan2(-(b.z - a.z) * k, (b.x - a.x) * k), Math.sin(t * 1.3 + q.i) * .008); M.makeRotationFromEuler(E).setPosition(c.x, SEA + Math.sin(t * 1.1 + q.i * 1.7) * .03, c.z); if (q.size !== 1) M.scale(P.set(q.size, q.size, q.size)); q.g.setMatrixAt(q.i, M); } }, P = new THREE.Vector3(), craft = [...new Set(fleet.map(q => q.g))];

  /* ป้ายกับแสงบนพื้น */
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4; const paint = () => { paintSigns(cv.getContext('2d')); tex.needsUpdate = true; }; paint(); document.fonts.load('700 40px "Noto Sans Thai"', 'ก').then(paint);
  const signs = S.mesh(mat(GL.signV, GL.signF, { uMap: { value: tex } })); signs.frustumCulled = false; group.add(signs); const gm = mat(GL.glowV, GL.glowF, { uAmt: { value: 0 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), gl = glow.mesh(gm); gl.renderOrder = 2; group.add(gl);
  const uv = signs.geometry.attributes.aU, shots = ['s0', 's1', 's2', 's3'].map(k => { const [L, T, W, H] = SLOT[k]; return [(L + 1) / 1024, 1 - (T + H - 1) / 1024, (L + W - 1) / 1024, 1 - (T + 1) / 1024]; }); let shot = 0;
  const coastAt = p.river ? Array.from({ length: Math.ceil(p.river.len / 24) }, (_, i) => p.river.at(i * 24, p.half)) : [];
  return { group, tick(b, t, dt) {
    const lit = U.uNight.value > .5; for (const [m, x, z, r, light] of near) { m.visible = Math.hypot(b.x - x, b.z - z) < r; if (m.visible) light(lit); }
    const sea = coastAt.some(q => Math.hypot(q.x - b.x, q.z - b.z) < 262); if (coast) { coast.visible = sea; wheel.visible = Math.hypot(p.wheel.x - b.x, p.wheel.z - b.z) < 290; far.uniforms.uHi.value = U.uFar.value * 1.24; far.uniforms.uLo.value = U.uNear.value * 1.2; if (wheel.visible) { const a = t * .06; wheel.children[0].rotation.z = a; for (let i = 0; i < 16; i++) { const q = a + i / 16 * TAU; M.makeRotationZ(Math.sin(t * .8 + i * 1.3) * .05).setPosition(Math.cos(q) * 17.5, Math.sin(q) * 17.5, 0); cabins.setMatrixAt(i, M); } cabins.instanceMatrix.needsUpdate = true; } }
    sail(t); for (const g of craft) { g.visible = fleet.some(q => q.g === g && Math.hypot(q.x - b.x, q.z - b.z) < 240); g.instanceMatrix.needsUpdate = true; }
    if (screen >= 0) { const n = Math.floor(t * 1.7) % 4; if (n !== shot) { shot = n; const [u0, v0, u1, v1] = shots[n]; [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].forEach(([u, v], i) => uv.setXY(screen + i, u, v)); uv.needsUpdate = true; } }
    gm.uniforms.uAmt.value = U.uNight.value * .5; gl.visible = U.uNight.value > .02;
  } };
}
/* [x, z] กับความสูง -> x, y, z */
function at3([x, z], y) { return [x, y, z]; }

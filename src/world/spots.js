/* หน้าร้านเฉพาะของจุดรับส่ง 20 แห่ง ให้จำได้ตั้งแต่ไกล โมเดลมาจาก art/spots.blend (ท่าเรือกับลานคอนเสิร์ตอยู่ในชุดจุดสังเกตของเมือง)
   วัสดุพิเศษในโมเดลเป็นแค่เครื่องหมายบอกตำแหน่ง: /s0 แผ่นป้ายชื่อ, /n0 ป้ายเล็ก, /@ชิ้น วางชิ้นเล็กซ้ำ, /g แสงบนพื้นตอนกลางคืน, /w ผนังที่มีหน้าต่างเรียงเป็นตาราง */
import { THREE, GL, U, mat, city, rgb, Kit, calm, cast } from './core.js';
import { puff } from './fx.js';
import { has, piece } from './kit3d.js';
import { ready, scene } from './routine.js';
import PLACES from '../data/places.json' with { type: 'json' };
const MINE = PLACES.spots.filter(p => p.id !== 'pier' && p.id !== 'hall');
/* แนวหน้าร้าน: จุดกลางขอบหน้า และทิศหันเข้าถนน (หน้าโมเดลคือ +z) */
const place = (roads, p) => { const q = roads.spot(p), c = roads.at(q.e, q.s, 0), l = Math.hypot(q.x - c.x, q.z - c.z), ox = (q.x - c.x) / l, oz = (q.z - c.z) / l, r = q.e.w + (q.e.kind === 'main' ? 3.6 : 2.2); return { x: c.x + ox * r, z: c.z + oz * r, ox, oz, yaw: Math.atan2(-ox, -oz) }; };
/* ที่ดินของแต่ละร้านที่ city.js ต้องเว้นไว้ [x, z, รัศมี]
   วงกลางคือตัวร้าน อีกสองวงเป็นช่องโล่งตื้นๆ ริมถนนสองข้าง ไม่งั้นตึกข้างบ้านบังมิดเวลาขี่มาจากไกล (อยากให้ตึกชิดร้านกว่านี้ให้ลด SIDE) */
const SIDE = 4.6;
export const lots = roads => !has('spots') ? [] : MINE.flatMap(p => { const f = place(roads, p), at = (a, b, r) => [f.x + f.ox * b - f.oz * a, f.z + f.oz * b + f.ox * a, r]; return [at(0, 4, p.id === 'khanom' ? 7 : 7.8), at(-7.4, 2.6, SIDE), at(7.4, 2.6, SIDE)]; });

/* ป้าย: [พื้น, สีบรรทัดแรก, สีบรรทัดถัดไป, สีแถบหรือกรอบ, แบบ, ชื่อแบ่งบรรทัดด้วย |]  แบบ 0 กรอบเส้น 1 แถบล่าง 2 แถบบน 3 เรียบ */
const LOOK = {
  hong: ['#b3201c', '#ffe08a', '#ffffff', '#f2b632', 0, 'ก๋วยเตี๋ยว|เจ๊หงส์'], pla: ['#14506a', '#ffffff', '#ffd23f', '#e8663c', 1, 'ปลาหมึกย่าง|เฮียเปี๊ยก'], khanom: ['#2f6a35', '#fff6dc', '#ffd84f', '#b8d86a', 0, 'ขนมครก|ป้าติ๋ม'], gold: ['#a81818', '#ffd84f', '#ffd84f', '#f2b632', 0, 'ร้านทอง|แท้แน่นะ'],
  hostel: ['#1f4e8c', '#ffffff', '#ffd23f', '#f2705a', 1, 'โฮสเทล|ฝรั่งหลง'], herb: ['#3a2114', '#ffd98a', '#ffffff', '#c98a3a', 0, 'ร้านสมุนไพร|ลุงสิงห์'], cha: ['#fff4e2', '#8a4a2a', '#e8517a', '#f9a8c0', 1, 'ชานมไข่มุก|คิวแตก'], krapao: ['#ffd23f', '#1f6a3a', '#d8322a', '#1f6a3a', 0, 'กะเพรา|ไข่ดาวไม่สุก'],
  mall: ['#1c62c4', '#ffffff', '#bfeaff', '#7fd4f7', 0, 'ห้างแอร์|เย็นเจี๊ยบ'], tutor: ['#ffd23f', '#1f2a6a', '#d8322a', '#1f2a6a', 2, 'ตึกติวเตอร์|พี่เก่ง'], cat: ['#fbe0e6', '#7a4a8a', '#e8517a', '#b98ad0', 0, 'คาเฟ่แมว|ไม่สนใจ'], campus: ['#1f3f7a', '#ffffff', '#ffd23f', '#ffd23f', 0, 'มหาวิทยาลัย|แถวนี้'],
  moo: ['#c8451f', '#fff0b0', '#ffffff', '#ffc53d', 0, 'หมูปิ้ง|หน้าออฟฟิศ'], sushi: ['#1e2029', '#ff8a5c', '#ffffff', '#ff8a5c', 0, 'ซูชิ|คำละสิบ'], burger: ['#d8322a', '#ffd23f', '#ffffff', '#ffd23f', 1, 'เบอร์เกอร์|ชิ้นใหญ่|เกินไป'], office: ['#17456a', '#ffffff', '#9fe0f2', '#5ab8d8', 0, 'ตึกออฟฟิศ|ลิฟต์ช้า'],
  condo: ['#2f7a68', '#ffffff', '#ffe08a', '#a9e0cc', 0, 'คอนโด|วิวคอนโด'], gym: ['#23252f', '#ffd23f', '#ffffff', '#f0503c', 1, 'ฟิตเนส|สมัครแล้ว|ไม่ไป'], hospital: ['#ffffff', '#1f8a5a', '#2a5fa8', '#2f9a70', 1, 'โรงพยาบาล|รอคิว'], mansion: ['#f7e7c0', '#7a4a3a', '#c8322a', '#d99a6a', 0, 'แมนชั่น|ลิฟต์เสีย'] };
/* ป้ายเล็กที่ไม่ใช่ชื่อร้าน: [ข้อความ, พื้น, ตัวอักษร] */
const NOTE = {
  chan0: ['คิวที่|999', '#e8517a', '#ffffff'], hosteln0: ['หลงทางมา|พักได้เลย', '#ffc53d', '#1f4e8c'], malln0: ['15°C', '#10303a', '#7fffe0'], tutorn0: ['สอบ|ติด|ชัวร์|(มั้ง)', '#e8403c', '#ffffff'], tutorn1: ['A+|ทุก|วิชา|พละ', '#2a50b8', '#ffe08a'], sushin0: ['10|บาท', '#e8403c', '#ffffff'],
  officen0: ['ลิฟต์จะมาถึงใน|45 นาที', '#14161d', '#ff8a3c'], condon0: ['วิวฟรี|คอนโดฝั่งตรงข้าม', '#ffe08a', '#2f5a68'], gymn0: ['สมาชิก 2,000 คน|มาวันนี้ 0 คน', '#ffd23f', '#23252f'], hospitaln0: ['เรียกคิว 3|คิวท่าน 987', '#14161d', '#ff5a4a'], hospitaln1: ['ฉุกเฉิน', '#e8403c', '#ffffff'], mansionn0: ['ห้องว่าง|ชั้น 5 เดินขึ้น', '#fff6dc', '#c8322a'], mansionn1: ['ลิฟต์เสีย|ใช้บันไดนะ', '#ffe08a', '#8c1f1f'] };
/* ควันจากเตาและชามยักษ์ [x, y, z] ในพิกัดของร้าน */
const SMOKE = { hong: [[3, 1.7, -.4], [.3, 9.9, -1.7], [-.9, 9.8, -1.2]], pla: [[.9, 9.4, -1.2], [-.9, 9.4, -1.2], [0, 9.4, -.4]], moo: [[0, 8.4, -1.4], [.5, 8.4, -2.5], [-.5, 8.4, -.4]], krapao: [[-2.7, 1.8, -.3]] };
const FONT = '"Noto Sans Thai"', PX = 92;
const words = t => globalThis.Intl?.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(t)].map(s => s.segment) : [t];
/* แบ่งบรรทัดตามที่กำหนด ถ้าชื่อในข้อมูลเปลี่ยนไปก็แบ่งครึ่งตามคำแทน */
const lines = p => { const L = LOOK[p.id][5].split('|'); if (L.join('') === p.name) return L; const w = words(p.name); let a = ''; while (w.length > 1 && a.length < p.name.length / 2) a += w.shift(); return a ? [a, w.join('')] : w; };
/* วางตัวอักษรให้เต็มแผ่น วัดหมึกจริงทุกบรรทัด สระบนล่างจึงไม่ขาด */
function text(g, L, x, y, w, h, col, most = 1.5) {
  g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `700 100px ${FONT}`; const M = L.map(t => { const m = g.measureText(t); return { t, l: m.actualBoundingBoxLeft, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent }; });
  let s = M.map(m => w / m.w); const lo = Math.min(...s), gap = h * .035, room = h - gap * (L.length - 1), need = () => M.reduce((q, m, i) => q + s[i] * (m.a + m.d), 0);
  /* สูงไม่พอ: ลดบรรทัดที่ใหญ่กว่าลงก่อน บรรทัดเล็กจะได้ไม่จิ๋วจนอ่านไม่ออกจากไกล แล้วค่อยย่อพร้อมกัน */
  s = s.map(v => Math.min(v, lo * most)); for (let c = Math.max(...s); need() > room && c > lo * 1.12; c *= .98) s = s.map(v => Math.min(v, c)); const sum = need(), f = Math.min(1, room / sum), n = L.length - 1, G = gap + (n ? Math.min((room - sum * f) * .5 / n, h * .07) : 0); let Y = y + (h - sum * f - G * n) / 2;
  M.forEach((m, i) => { const k = s[i] * f; g.font = `700 ${100 * k}px ${FONT}`; g.fillStyle = Array.isArray(col) ? col[Math.min(i, col.length - 1)] : col; g.fillText(m.t, x + (w - m.w * k) / 2 + m.l * k, Y + m.a * k); Y += (m.a + m.d) * k + G; });
}
function draw(g, c) {
  const { x, y, w, h, p, kind } = c; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (kind[0] === 'n') { const [t, bg, fg] = NOTE[p.id + kind]; g.fillStyle = bg; g.fillRect(x - 2, y - 2, w + 4, h + 4); text(g, t.split('|'), x + w * .07, y + h * .1, w * .86, h * .8, fg); g.restore(); return; }
  const [bg, a, b, e, form] = LOOK[p.id], one = w / h > 3.6, L = one ? [p.name] : lines(p); g.fillStyle = bg; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = g.strokeStyle = e; let l = w * .04, t = h * .05, d = h * .05;
  if (form === 0) { const q = h * .035; g.lineWidth = h * .022; g.strokeRect(x + q, y + q, w - q * 2, h - q * 2); l = w * .05; t = d = h * .08; } else if (form === 1 && !one) { g.fillRect(x, y + h * .93, w, h * .08); d = h * .1; } else if (form === 2 && !one) { g.fillRect(x, y, w, h * .07); t = h * .1; }
  text(g, L, x + l, y + t, w - l * 2, h - t - d, one ? a : [a, b]); g.restore();
}

/* ก้อนต้นแบบ: แยกเนื้อโมเดลออกจากแผ่นเครื่องหมาย และให้กระจก (ผิว 1) ตกในช่องหน้าต่างของ shader พอดี จึงติดไฟเองเป็นบานๆ */
const BASE = {};
function base(part) {
  return BASE[part] ||= (() => {
    const tags = [], k = piece('spots', part, m => { const q = m.match(/^(#[0-9a-f]{6})\/([@a-z].*)$/); return q && [q[1], 99 + tags.push(q)]; }), { P, N, C, K } = k, I = [], use = [], sign = [], glow = [], uv = new Float32Array(K.length * 2);
    for (let i = 0; i < k.I.length;) {
      const j = k.I[i], q = K[j]; if (q < 100 && q !== 1) { I.push(j, k.I[i + 1], k.I[i + 2]); i += 3; continue; }
      const six = k.I.slice(i, i + 6), V = [...new Set(six)], n = [N[j * 3], N[j * 3 + 1], N[j * 3 + 2]]; i += 6; const at = v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], tag = q >= 100 ? tags[q - 100] : null;
      if (tag?.[2] === 'g') { const X = V.map(v => P[v * 3]), Z = V.map(v => P[v * 3 + 2]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Z), d = Math.max(...Z); glow.push([(a + b) / 2, P[j * 3 + 1], (c + d) / 2, b - a, d - c, tag[1]]); continue; }
      const l = Math.hypot(n[0], n[2]) || 1, r = [n[2] / l, 0, -n[0] / l], u = [n[1] * r[2], n[2] * r[0] - n[0] * r[2], -n[1] * r[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], A = V.map(v => [dot(at(v), r), dot(at(v), u)]), lo = [0, 1].map(d => Math.min(...A.map(a => a[d]))), hi = [0, 1].map(d => Math.max(...A.map(a => a[d])));
      if (!tag || tag[2] === 'w') { const a = 1 + i * 7 % 31, b = 1 + i * 13 % 17, [x, y] = tag ? [2.6, 3].map((c, d) => Math.max(1, Math.round((hi[d] - lo[d]) / c))) : [.58, .48]; V.forEach((v, m) => { K[v] = 1; uv[v * 2] = (a + (tag ? 0 : .22) + x * (A[m][0] - lo[0]) / (hi[0] - lo[0])) * 2.6; uv[v * 2 + 1] = (b + (tag ? 0 : .3) + y * (A[m][1] - lo[1]) / (hi[1] - lo[1])) * 3; }); I.push(...six); continue; }
      const mid = (lo[0] + hi[0]) / 2, o = at(V[0]), e = dot(o, n), foot = [0, 1, 2].map(d => r[d] * mid + u[d] * lo[1] + n[d] * e), w = hi[0] - lo[0], h = hi[1] - lo[1];
      if (tag[2][0] === '@') use.push({ part: tag[2].slice(1), x: foot[0], y: foot[1], z: foot[2], yaw: Math.atan2(n[0], n[2]), w, h, tint: rgb(tag[1]) }); else sign.push({ kind: tag[2], w, h, q: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => [0, 1, 2].map(d => foot[d] + r[d] * w * (a - .5) + u[d] * h * b)) });
    }
    /* จุดที่ยังใช้จริง */
    const to = new Int32Array(K.length).fill(-1), keep = []; for (const v of I) if (to[v] < 0) { to[v] = keep.length; keep.push(v); }
    return { n: keep.length, P: Float32Array.from(keep.flatMap(v => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]])), N: Float32Array.from(keep.flatMap(v => [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]])), C: Float32Array.from(keep.flatMap(v => [C[v * 3], C[v * 3 + 1], C[v * 3 + 2]])), K: Uint8Array.from(keep, v => K[v]), uv: Float32Array.from(keep.flatMap(v => [uv[v * 2], uv[v * 2 + 1]])), I: Uint32Array.from(I, v => to[v]), use, sign, glow };
  })();
}
/* รวมตึกกับชิ้นเล็กเป็นก้อนเดียว */
const ONE = [1, 1, 1];
function raise(id) {
  const b = base(id), L = [{ b, x: 0, y: 0, z: 0, yaw: 0, w: 1, h: 1, tint: ONE }, ...b.use.filter(u => u.part !== 'guy' || !ready()).map(u => ({ ...u, b: base(u.part) }))], n = L.reduce((s, q) => s + q.b.n, 0), m = L.reduce((s, q) => s + q.b.I.length, 0);
  const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), K = new Uint8Array(n), T = new Float32Array(n * 2), I = new (n > 65535 ? Uint32Array : Uint16Array)(m); let o = 0, q = 0;
  L.forEach(({ b, x, y, z, yaw, w, h, tint }, nth) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), d = Math.min(w, h); for (let i = 0; i < b.n; i++) {
      const j = i * 3, v = o + i, X = b.P[j] * w, Z = b.P[j + 2] * d; let nx = b.N[j] / w, ny = b.N[j + 1] / h, nz = b.N[j + 2] / d; const l = Math.hypot(nx, ny, nz) || 1, t = b.K[i] === 5 || b.K[i] === 9 ? tint : ONE;
      P[v * 3] = X * c + Z * s + x; P[v * 3 + 1] = b.P[j + 1] * h + y; P[v * 3 + 2] = Z * c - X * s + z; N[v * 4] = (nx * c + nz * s) / l * 127; N[v * 4 + 1] = ny / l * 127; N[v * 4 + 2] = (nz * c - nx * s) / l * 127; for (let a = 0; a < 3; a++) C[v * 4 + a] = Math.min(255, b.C[j + a] * t[a] * 255 + .5); K[v] = b.K[i]; T[v * 2] = b.uv[i * 2] + (b.uv[i * 2] ? nth * 2.6 : 0); T[v * 2 + 1] = b.uv[i * 2 + 1] + (b.uv[i * 2 + 1] ? nth % 5 * 3 : 0);
    } for (const i of b.I) I[q++] = o + i; o += b.n;
  });
  const g = new THREE.BufferGeometry(), put = (name, a, size, norm) => g.setAttribute(name, new THREE.BufferAttribute(a, size, norm)); put('position', P, 3); put('normal', N, 4, true); put('aC', C, 4, true); put('aK', K, 1); put('aU', T, 2); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return new THREE.Mesh(g, city);
}

/* คนหน้าร้าน พิกัดเดียวกับโมเดล (z 0 = แนวตึก, + = ทางเท้า) แต่ละวงเล็บคือกลุ่มที่คุยกัน [กิจวัตร, x, z, หัน, ใคร] */
const PI = Math.PI, CROWD = {
  gold: [[['keeper', -2.3, .9, .2, 'uncle2']], [['browse', 2.2, 1, PI, 'auntie2']]], hostel: [[['tourA', -3.5, .9, PI / 2], ['tourB', -1.9, .9, -PI / 2]]], herb: [[['keeper', 2.6, .8, -.3, 'uncle']]],
  mall: [[['stand', -3.3, 1.5, 1, 'dress'], ['stand', -2.2, 1.6, -1.1, 'casual_f']], [['caller', 3.2, 1.6, 0, 'teen']]], tutor: [[['stand', 2.4, .9, 1, 'student'], ['stand', 3.4, .9, -1.1, 'student_m'], ['stand', 2.9, .3, 0, 'student']]],
  cat: [[['browse', -2.7, 1, PI, 'student'], ['browse', -1.7, 1, PI, 'teen']]], campus: [[['stand', -3.4, 1.4, 1, 'student_m'], ['stand', -2.3, 1.5, -1, 'student'], ['stand', -2.8, .8, 0, 'student']], [['wait', 3, 1.6, -.2, 'student_m']]],
  office: [[['wait', -3.2, 1.6, .2, 'office_f']], [['caller', 3.6, 1.6, 0, 'office_m']]], condo: [[['caller', 2.6, .9, 0, 'masked']]], gym: [[['warm', -2.4, .9, .1, 'sport']]], hospital: [[['stand', 3.6, 1.6, -.6, 'uncle2'], ['stand', 2.7, 1.7, .7, 'granny']]], mansion: [[['sweep', 2.7, 1, 0, 'auntie2']]]
};
/* คนที่ปั้นไว้ในตึก: รอลิฟต์ ค้างในลิฟต์ ยืนระเบียง */
const INSIDE = { office: u => u.y > 3 ? 'stuck' : 'queue', hospital: () => 'queue', mansion: () => 'perch' };
export function buildSpots(roads) {
  const group = new THREE.Group(); group.name = 'spots'; if (!has('spots')) return { group, tick() {} };
  const all = [], cells = [], quads = [], smoke = [], lamp = new Kit(); let last = 0;
  for (const p of MINE) {
    let b; try { b = base(p.id); } catch { continue; } const f = place(roads, p), c = Math.cos(f.yaw), s = Math.sin(f.yaw), w = ([x, y, z]) => [f.x + x * c + z * s, y, f.z + z * c - x * s], m = cast(raise(p.id), all.length); m.name = p.id; m.position.set(f.x, 0, f.z); m.rotation.y = f.yaw; group.add(m); all.push(m);
    for (const q of b.sign) { let e = cells.find(e => e.p === p && e.kind === q.kind && Math.abs(e.w / e.h / (q.w / q.h) - 1) < .02); if (!e) cells.push(e = { p, kind: q.kind, w: Math.round(q.w * PX), h: Math.round(q.h * PX) }); quads.push([e, q.q.map(w)]); }
    for (const [x, y, z, a, d, col] of b.glow) { const q = w([x, y, z]); lamp.flat(...q, a, d, col, { yaw: f.yaw }); }
    for (const q of SMOKE[p.id] || []) smoke.push(w(q)); const zone = roads.zone(f.x); for (const L of CROWD[p.id] || []) scene(f, L.map(([a, x, z, t, who]) => [a, x, z, t, who ? { who } : {}]), { zone }); const G = b.use.filter(u => u.part === 'guy'); if (G.length) scene(f, G.map(u => [INSIDE[p.id](u), u.x, u.z, u.yaw, { y: u.y, dry: 1 }]), { zone });
  }
  /* จัดป้ายลงภาพเดียว เรียงแถวจากสูงไปเตี้ย */
  const W = 2048; let x = 0, y = 0, row = 0; for (const c of [...cells].sort((a, b) => b.h - a.h)) { if (x + c.w > W) { x = 0; y += row + 4; row = 0; } c.x = x; c.y = y; x += c.w + 4; row = Math.max(row, c.h); } const H = Math.max(4, y + row), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8;
  const paint = () => { const g = cv.getContext('2d'); for (const c of cells) draw(g, c); tex.needsUpdate = true; }; paint(); document.fonts.load(`700 40px ${FONT}`, 'ก').then(paint);
  const S = new Kit(); for (const [c, q] of quads) { const u0 = (c.x + 1) / W, u1 = (c.x + c.w - 1) / W, v0 = 1 - (c.y + c.h - 1) / H, v1 = 1 - (c.y + 1) / H; S.quad(...q, [0, 0, 1], [1, 1, 1], 0, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
  if (quads.length) { const m = S.mesh(mat(GL.signV, GL.signF, { uMap: { value: tex } })); m.name = 'signs'; group.add(m); }
  const gm = mat(GL.glowV, GL.glowF, { uAmt: { value: 0 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), pool = lamp.P.length ? lamp.mesh(gm) : null; if (pool) { pool.name = 'glow'; pool.renderOrder = 2; group.add(pool); }
  return { group, tick(b, t) {
    for (const m of all) m.visible = Math.hypot(m.position.x - b.x, m.position.z - b.z) < 260; if (pool) { gm.uniforms.uAmt.value = U.uNight.value * .5; pool.visible = U.uNight.value > .02; }
    if (!calm && Math.abs(t - last) > .22) { last = t; for (const [x, y, z] of smoke) if (Math.hypot(x - b.x, z - b.z) < 80 && Math.random() < .7) puff('smoke', x, y, z, 1, .35); }
  } };
}

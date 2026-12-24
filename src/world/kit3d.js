/* โมเดลจาก Blender: อ่าน GLB ที่ art/export.py ส่งออก แล้วแปลงเป็นก้อนแบบเดียวกับ Clay จึงใช้ shader และย้อมสีแบบเดิมได้
   รองรับเฉพาะ GLB จาก export.py (ย่อเป็นจำนวนเต็มโดย art/pack.py) ไม่ใช่ GLB ทั่วไป */
import { Clay } from './clay.js';
import { rgb } from './core.js';
const LIB = {}, READ = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC3: 3 };
/* ชื่อวัสดุใน Blender -> [สี, ผิว aK] ส่วน paint* กับ rim ย้อมตามที่ผู้เล่นเลือก */
const MAT = { dark: ['#1e2029', 8], matte: ['#26282f', 0], rubber: ['#1a1b21', 0], seat: ['#23242c', 0], piping: ['#6a6f7e', 0], chrome: ['#c8cdd8', 11], metal: ['#4a4e5c', 8], alloy: ['#8e94a3', 8], spring: ['#d8463f', 8], amber: ['#ff9d2a', 8], lamp: ['#fff7de', 4], lens: ['#eef1f6', 11], tail: ['#d81f1f', 6], plate: ['#f4f5f8', 0], ink: ['#23252f', 0], mirror: ['#dfe6f2', 11], disc: ['#b9bfcc', 11], glass: ['#28303f', 10] };

function parse(buf) {
  const v = new DataView(buf), n = v.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), bin = 28 + n, out = {}; if (g.folk) return { $: g.folk, bin: buf.slice(bin) };   // ไฟล์คน folk.js อ่านต่อเอง
  const get = i => { const a = g.accessors[i], b = g.bufferViews[a.bufferView]; return new READ[a.componentType](buf.slice(bin + (b.byteOffset || 0) + (a.byteOffset || 0)), 0, a.count * SIZE[a.type]); };
  const x = g.extras, [k, lo] = x?.pack || [2000, -8.192], pos = i => x ? Float32Array.from(get(i), v => v / k + lo) : get(i), nor = i => x ? Float32Array.from(get(i), v => (v - 127) / 127) : get(i);
  for (const o of g.nodes) if (o.mesh !== undefined) out[o.name.replace('part_', '')] = g.meshes[o.mesh].primitives.map(p => ({ m: g.materials[p.material].name, P: pos(p.attributes.POSITION), N: nor(p.attributes.NORMAL), I: get(p.indices) }));
  return out;
}
/* บนเว็บจริงมีไฟล์ .gz คู่กัน (vite.config.js) เล็กกว่าอีกครึ่ง เบราว์เซอร์เก่าที่คลายเองไม่ได้ใช้ไฟล์ปกติ */
const GZ = import.meta.env?.PROD && typeof DecompressionStream === 'function';
/* อ่านไฟล์ทีละก้อนเพื่อนับไบต์ แถบโหลดจึงเดินตามจริง บางเซิร์ฟเวอร์คลาย .gz ให้ก่อน (content-encoding) ขนาดที่ได้จึงใหญ่กว่าที่บอกราวสองเท่า */
const part = {}; let tell = null; const grab = async url => {
  const r = await fetch(url); if (!r.ok) throw Error(r.status); const n = +r.headers.get('content-length'), full = n * (r.headers.get('content-encoding') ? 2.2 : 1), b = r.body?.getReader?.(); if (!n || !b) return r.arrayBuffer();
  const L = [], step = k => { part[url] = [n * Math.min(1, k), n]; const v = Object.values(part); tell?.(v.reduce((a, q) => a + q[0], 0) / v.reduce((a, q) => a + q[1], 0)); }; let got = 0; step(0); for (let q; !(q = await b.read()).done;) { L.push(q.value); step((got += q.value.length) / full); } step(1); return new Response(new Blob(L)).arrayBuffer();
};
const open = async url => { if (GZ) try { const b = await grab(url + '.gz'); return new Uint8Array(b)[0] === 0x1f ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; } catch {} return grab(url); };
const load = (name, url) => open(url).then(b => { LIB[name] = parse(b); });
/* โหลดทุกไฟล์ใน src/assets ก่อนเริ่มเกม (src/boot.js) ไฟล์ที่พังหรือช้าเกินไป โค้ดที่เรียกใช้จะเห็น has() = false แล้วใช้โมเดลที่ปั้นในโค้ดแทน */
const FILES = import.meta.glob('../assets/*.glb', { query: '?url', import: 'default', eager: true });
const URLS = Object.fromEntries(Object.entries(FILES).map(([p, u]) => [p.match(/([\w-]+)\.glb$/)[1], u])), fetchAll = L => Promise.all(L.map(f => load(f, URLS[f]).catch(e => console.warn('โหลดโมเดลไม่ได้', f, e))));
/* ตัวถังที่ผู้เล่นยังไม่ได้ใช้ โหลดตามหลังเกมเริ่ม เกมจึงเปิดเร็วขึ้น */
let spare = []; export const loadAll = (body, step, ms = 9000) => { tell = step; spare = ['scoot', 'classic'].filter(b => b !== body && URLS[b]); return Promise.race([fetchAll(Object.keys(URLS).filter(n => !spare.includes(n))), new Promise(r => setTimeout(r, ms))]); };
export const loadRest = () => { tell = null; return fetchAll(spare); };
export const has = name => !!LIB[name], raw = name => LIB[name];

/* ตัดสามเหลี่ยมตามระนาบ เพื่อให้ขอบลายคมโดยไม่ต้องใช้ texture จุดหนึ่งคือ [x, y, z, nx, ny, nz] */
function split(T, f) {
  const out = []; for (const t of T) { const d = t.map(f), up = d.filter(x => x > 1e-6).length, dn = d.filter(x => x < -1e-6).length; if (!up || !dn) { out.push(t); continue; }
    for (const s of [1, -1]) { const q = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, a = d[i] * s, b = d[j] * s; if (a >= 0) q.push(t[i]); if (a > 0 && b < 0 || a < 0 && b > 0) { const u = a / (a - b); q.push(t[i].map((x, k) => x + (t[j][k] - x) * u)); } } for (let i = 1; i < q.length - 1; i++) out.push([q[0], q[i], q[i + 1]]); } } return out;
}
/* '#rrggbb/8' เป็นชื่อวัสดุ = ใช้สีและผิวตามนั้นตรงๆ */
export const named = m => m[0] === '#' ? [m.slice(0, 7), +m.slice(8) || 0] : MAT[m.replace(/\.\d+$/, '')] || ['#ff00ff', 4];
/* วางชิ้นส่วนลงใน Clay ที่มีอยู่ (ใช้ใน k.put ได้) paint(ชื่อวัสดุ) คืน [สี, ผิว] หรือ [ฟังก์ชันสีตามตำแหน่ง, ผิว, รายการระนาบตัด] หรือ null = ตามชื่อวัสดุ */
export function stamp(k, name, part, paint = () => null, z = 0) {
  for (const { m, P, N, I } of LIB[name][part]) {
    const [col, kk, cuts] = paint(m) || named(m), at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
    if (typeof col !== 'function') { const c = typeof col === 'string' ? rgb(col) : col, o = k.K.length; for (let i = 0; i < P.length / 3; i++) { const v = at(i); k.set([v[0], v[1], v[2] + z], v.slice(3), c, kk); } for (const i of I) k.I.push(o + i); continue; }
    let T = []; for (let i = 0; i < I.length; i += 3) T.push([at(I[i]), at(I[i + 1]), at(I[i + 2])]); for (const f of cuts || []) T = split(T, f);
    for (const t of T) { const c = rgb(col([0, 1, 2].map(j => (t[0][j] + t[1][j] + t[2][j]) / 3))); for (const v of t) k.v([v[0], v[1], v[2] + z], v.slice(3), c, kk); }
  } return k;
}
export const piece = (name, part, paint, z) => stamp(new Clay(), name, part, paint, z);

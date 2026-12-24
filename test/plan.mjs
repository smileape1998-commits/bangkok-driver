/* ตรวจผังถนนใน src/data/map.json กับจุดต่างๆ: อยู่ใน npm test แล้ว หรือสั่งเอง node test/plan.mjs
   วาดผังเป็นภาพ: node test/plan.mjs docs/map.svg */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import MAP from '../src/data/map.json' with { type: 'json' };
import PLACES from '../src/data/places.json' with { type: 'json' };
import FINDS from '../src/data/finds.json' with { type: 'json' };
import { Roads } from '../src/game/roads.js';

const roads = new Roads(MAP), low = roads.edges.filter(e => e.kind !== 'fly'), fly = roads.edges.filter(e => e.kind === 'fly'), nodes = Object.values(roads.nodes);
const mains = n => n.adj.filter(e => e.kind === 'main'), lit = n => mains(n).length > 2, deg = r => Math.abs(Math.atan2(Math.sin(r), Math.cos(r))) * 180 / Math.PI, out = (e, n) => e.a === n ? Math.atan2(e.dz, e.dx) : Math.atan2(-e.dz, -e.dx), name = e => `${e.road.id} (${e.a.id}-${e.b.id})`;
const far = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t); };
const side = (p, q, r) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x), cross = (a, b) => side(a.a, a.b, b.a) * side(a.a, a.b, b.b) < 0 && side(b.a, b.b, a.a) * side(b.a, b.b, a.b) < 0, gap = (a, b) => cross(a, b) ? 0 : Math.min(far(a.a, b.a, b.b), far(a.b, b.a, b.b), far(b.a, a.a, a.b), far(b.b, a.a, a.b));
export const points = [...PLACES.spots, ...PLACES.rest, ...PLACES.pumps, ...PLACES.garages, ...FINDS].map(p => ({ ...p, ...roads.spot(p) }));

export function check() {
  const bad = [], say = (...t) => bad.push(t.join(' '));
  /* ท่อนถนน: แยกไฟแดงต้องมีที่ให้รถต่อคิว โค้งต้องไม่หักจนเลี้ยวไม่ทัน */
  for (const e of low) { const need = e.kind === 'soi' ? 20 : lit(e.a) || lit(e.b) ? 45 : 26; if (e.len < need) say('ท่อนสั้นไป', name(e), e.len.toFixed(1), 'ต้องยาวอย่างน้อย', need); }
  for (const n of nodes) {
    for (const [K, max] of [['main', 30], ['fly', 22]]) { const A = n.adj.filter(e => e.kind === K); if (A.length === 2) { const b = 180 - deg(out(A[0], n) - out(A[1], n)); if (b > max) say('โค้งหักไป', n.id, b.toFixed(0), 'องศา ไม่เกิน', max); } }
    const G = n.adj.filter(e => e.kind !== 'fly'); G.forEach((a, i) => G.slice(i + 1).forEach(b => { const d = deg(out(a, n) - out(b, n)); if (d < 50) say('มุมแยกแคบไป', n.id, a.road.id, b.road.id, d.toFixed(0), 'องศา'); }));
  }
  /* ถนนสองเส้นที่ไม่ได้ต่อกันต้องมีที่ให้ตึกอยู่ตรงกลาง */
  low.forEach((a, i) => low.slice(i + 1).forEach(b => { const N = [a.a, a.b], M = [b.a, b.b]; if (N.some(n => M.includes(n) || n.adj.some(e => M.includes(e.a) || M.includes(e.b)))) return; const need = a.kind === 'main' && b.kind === 'main' ? 44 : a.kind === b.kind ? 28 : 34, d = gap(a, b); if (d < need) say(d ? 'ถนนชิดกันไป' : 'ถนนตัดกันโดยไม่มีแยก', name(a), name(b), d.toFixed(0)); }));
  /* ทางขึ้นที่ยังเตี้ยต้องไม่ทับถนนพื้น */
  for (const r of fly.filter(e => e.ramp)) for (let s = 0; s <= r.len; s += 2) { const h = roads.height(r, s), p = roads.at(r, s), e = h > .4 && h < 7.5 && low.find(e => far(p, e.a, e.b) < e.w + r.w + .8); if (e) { say('ทางขึ้นทับถนน', name(r), name(e)); break; } }
  /* จุดรับส่ง ปั๊ม อู่ มุมลับ: ไม่อยู่กลางแยก ไม่ซ้อนกัน */
  points.forEach((p, i) => { const need = p.e.kind === 'main' ? 20 : 13, d = Math.min(...[p.e.a, p.e.b].filter(n => n.adj.length > 2).map(n => Math.hypot(n.x - p.x, n.z - p.z)), 1e9); if (d < need) say('จุดชิดแยก', p.id, d.toFixed(0), 'ต้องห่าง', need); for (const q of points.slice(i + 1)) if (Math.hypot(p.x - q.x, p.z - q.z) < 18 && Math.abs(p.y - q.y) < 2) say('จุดชิดกัน', p.id, q.id); });
  for (const [road, t, half] of MAP.floods) { const q = roads.spot({ road, t, side: 1 }); if (q.s - half < 3 || q.s + half > q.e.len - 3) say('น้ำท่วมล้นไปถึงแยก', road, t); }
  for (const [road, t] of MAP.humps) { const q = roads.spot({ road, t, side: 1 }); if (Math.min(q.s, q.e.len - q.s) < 9) say('ลูกระนาดชิดแยก', road, t); }
  return bad;
}

/* แผนที่ทั้งเมืองเป็น SVG */
export function draw() {
  const X = nodes.map(n => n.x), Z = nodes.map(n => n.z), x0 = Math.min(...X) - 95, z0 = Math.min(...Z) - 60, w = Math.max(...X) + 60 - x0, h = Math.max(...Z) + 65 - z0, line = (P, k, c, o = '') => `<polyline points="${P.map(p => p.map(v => +v.toFixed(1)).join()).join(' ')}" fill="none" stroke="${c}" stroke-width="${k}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`, all = (k, W, c, o) => roads.edges.filter(e => e.kind === k).map(e => line([[e.a.x, e.a.z], [e.b.x, e.b.z]], W, c, o)).join('');
  const zone = Object.entries(MAP.zones).map(([k, z], i) => `<rect x="${i ? z.x[0] : x0}" y="${z0}" width="${w}" height="${h}" fill="${['#e2cdb4', '#d5d9e4', '#cddfbd'][i]}"/><text x="${(Math.max(z.x[0], x0) + Math.min(z.x[1], x0 + w)) / 2}" y="${z0 + 26}" font-size="17" font-weight="700" text-anchor="middle" fill="#2a2d3e">${z.name}</text>`).join('');
  const water = line(MAP.river.path, MAP.river.w + 8, '#b9ad97') + line(MAP.canal, 18, '#b9ad97') + line(MAP.river.path, MAP.river.w, '#5b98a6') + line(MAP.canal, 14, '#5b98a6'), dot = (L, c, r) => L.map(p => { const q = roads.spot(p); return `<circle cx="${q.x.toFixed(1)}" cy="${q.z.toFixed(1)}" r="${r}" fill="${c}" stroke="#2a2d3e" stroke-width=".8"/><text x="${(q.x + 5).toFixed(1)}" y="${(q.z + 2.5).toFixed(1)}" font-size="6.5" fill="#1d1f28" stroke="#fff" stroke-width="1.6" paint-order="stroke">${p.name}</text>`; }).join('');
  const lights = nodes.filter(lit).map(n => `<circle cx="${n.x}" cy="${n.z}" r="4" fill="${MAP.cameras.includes(n.id) ? '#ff4040' : '#3ddc84'}"/>`).join(''), names = MAP.roads.map(r => { const L = roads.edges.filter(e => e.road.id === r.id), e = L.reduce((a, b) => b.len > a.len ? b : a), a = Math.atan2(e.dz, e.dx) * 57.296, f = a > 90 || a < -90 ? a + 180 : a; return `<text transform="translate(${((e.a.x + e.b.x) / 2).toFixed(1)} ${((e.a.z + e.b.z) / 2).toFixed(1)}) rotate(${f.toFixed(1)})" y="2.4" font-size="${r.kind === 'main' ? 7 : 5.6}" text-anchor="middle" fill="#fff">${r.name.replace(/^ถนน|^ซอย/, '')}</text>`; }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${z0} ${w} ${h}" font-family="Noto Sans Thai, Thonburi, sans-serif">${zone}${water}${all('main', 20, '#f3efe6')}${all('soi', 9, '#e6e1d6')}${all('soi', 7.2, '#7c7f8d')}${all('main', 14, '#4b4f60')}${all('fly', 11, '#1b2a6b', 'opacity=".25"')}${all('fly', 9.2, '#6f84ee')}${lights}${names}${dot(PLACES.spots, '#f25c7a', 3.4)}${dot(PLACES.rest, '#3fd6b0', 3)}${dot(PLACES.pumps, '#ff9a4c', 3)}${dot(PLACES.garages, '#a58cff', 3)}</svg>\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { const bad = check(), f = process.argv[2]; console.log(bad.length ? bad.join('\n') : 'ผังถนนผ่านทุกข้อ'); if (f) { fs.writeFileSync(f, draw()); console.log('วาดผังแล้ว', f); } process.exitCode = bad.length ? 1 : 0; }

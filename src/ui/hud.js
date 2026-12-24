/* หน้าจอระหว่างขับ: เงิน ดาว เวลา ลูกศร แผนที่ย่อ การ์ดงาน บทสนทนา */
import { CFG } from '../config.js';
import { $, clamp } from '../world/core.js';
import { net } from '../game/shift.js';
import * as F from '../game/fatigue.js';
import { sfx } from './audio.js';
export const baht = n => `${n < 0 ? '-' : ''}฿${Math.abs(Math.round(n)).toLocaleString('en-US')}`, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const km = l => { const v = l * CFG.km; return v < 1 ? `${Math.max(50, Math.round(v * 20) * 50)} ม.` : `${v.toFixed(1)} กม.`; }, set = (el, t) => { if (el.textContent !== t) el.textContent = t; };
export const ICON = { person: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="4.200"/><path d="M4 22c0-6 3-9 8-9s8 3 8 9z"/></svg>', food: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11h18c0 5-3 8-6 9H9c-3-1-6-4-6-9zM8 8.500c-1.500-2 1.500-3 0-5.500h2c1.500 2.500-1.500 3.500 0 5.500zM13 8.500c-1.500-2 1.500-3 0-5.500h2c1.500 2.500-1.500 3.500 0 5.500z"/></svg>' };

export function offer(S) {   // การ์ดงานเด้ง
  const j = S.offer, el = $('offer'); if (!j) { el.hidden = true; return; } const g = j.guest?.who;
  el.className = j.type + (g ? ' guest' : ''); el.style.setProperty('--who', g?.color || 'var(--app)');
  el.innerHTML = `<header>${ICON[j.type]}<b>${g ? esc(g.name) + ' ลูกค้าประจำ' : j.type === 'food' ? 'ส่งอาหาร' : 'รับส่งคน'}</b><strong>${baht(j.pay)}</strong></header>
  <dl><div><dt>${j.type === 'food' ? 'ร้าน' : 'รับ'}</dt><dd>${esc(j.from.name)}<small>${km(j.pickLen)} ถึงภายใน ${j.pickTime} วิ${j.wait > 7 ? ' คิวยาว' : ''}</small></dd></div><div><dt>ส่ง</dt><dd>${esc(j.to.name)}<small>${km(j.tripLen)} ย่าน${esc(S.roads.map.zones[j.to.zone].name)}</small></dd></div></dl>
  <div class="kerb"><i></i></div><div class="two"><button type="button" id="no">ปัด<kbd>Q</kbd></button><button type="button" id="yes">รับงาน<kbd>E</kbd></button></div>`;
  el.hidden = false; $('no').onclick = () => S.decline(); $('yes').onclick = () => S.accept();
}
let tt; export function toast(t, kind = '') { const e = $('toast'); e.innerHTML = `<p class="${kind}">${t}</p>`; clearTimeout(tt); tt = setTimeout(() => { e.innerHTML = ''; }, 3200); }
export function talk(who, line, color) { const e = $('say'); if (!line) { e.hidden = true; return; } e.hidden = false; e.style.setProperty('--who', color); e.firstElementChild.textContent = who; e.lastElementChild.textContent = line; }

/* แผนที่ย่อ: วาดถนนไว้ล่วงหน้า เลื่อนตามรถ */
const mc = $('map').getContext('2d'), base = document.createElement('canvas'), MS = .62; let ox = 0, oz = 0;
export function mapBase(roads) {
  const N = Object.values(roads.nodes), x0 = Math.min(...N.map(n => n.x)) - 30, x1 = Math.max(...N.map(n => n.x)) + 30, z0 = Math.min(...N.map(n => n.z)) - 30, z1 = Math.max(...N.map(n => n.z)) + 30, k = 2 * MS; ox = x0; oz = z0; base.width = (x1 - x0) * k; base.height = (z1 - z0) * k; const g = base.getContext('2d'); g.setTransform(k, 0, 0, k, -x0 * k, -z0 * k); g.lineCap = 'round';
  const c = roads.map.canal; g.strokeStyle = '#6fb0bd'; g.lineWidth = 14; g.beginPath(); c.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); for (const [kind, w, col] of [['soi', 6, '#a4abc0'], ['main', 12, '#ffffff'], ['fly', 7, '#8fa4ff']]) for (const e of roads.edges) if (e.kind === kind) { g.strokeStyle = roads.shut(e) ? '#f25c7a' : col; g.lineWidth = w; g.setLineDash(roads.shut(e) ? [8, 14] : []); g.beginPath(); g.moveTo(e.a.x, e.a.z); g.lineTo(e.b.x, e.b.z); g.stroke(); }
}
let last = 0; function map(S, now) {
  if (now - last < 66 || $('mapbox').offsetParent === null) return; last = now; const b = S.bike, k = 2 * MS, X = x => (x - b.x) * k + 120, Z = z => (z - b.z) * k + 120; mc.fillStyle = '#3a3f57'; mc.fillRect(0, 0, 240, 240); mc.drawImage(base, 120 - (b.x - ox) * k, 120 - (b.z - oz) * k);
  if (S.nav) { mc.strokeStyle = '#2f4bd8'; mc.lineWidth = 8; mc.lineJoin = 'round'; mc.beginPath(); S.nav.pts.forEach((p, i) => i ? mc.lineTo(X(p.x), Z(p.z)) : mc.moveTo(X(p.x), Z(p.z))); mc.stroke(); }
  const dot = (p, c, r, edge) => { let x = X(p.x), z = Z(p.z); if (edge) { x = clamp(x, 14, 226); z = clamp(z, 14, 226); } mc.fillStyle = c; mc.beginPath(); mc.arc(x, z, r, 0, 7); mc.fill(); mc.lineWidth = 3; mc.strokeStyle = '#2a2d3e'; mc.stroke(); }; for (const n of S.roads.map.cameras) { const c = S.roads.nodes[n], x = X(c.x), z = Z(c.z); mc.fillStyle = '#5b8cff'; mc.fillRect(x - 6, z - 5, 12, 10); mc.fillStyle = '#fff'; mc.fillRect(x - 2.5, z - 2.5, 5, 5); } if (S.law) { const p = S.law.post, c = S.law.cop; mc.fillStyle = Math.floor(now / 300) % 2 ? '#ff5a5a' : '#5b8cff'; mc.fillRect(X(p.x) - 9, Z(p.z) - 4, 18, 8); if (c && (S.law.chasing || Math.hypot(c.bike.x - b.x, c.bike.z - b.z) < 60)) dot(c.bike, S.law.chasing ? mc.fillStyle : '#dfe6ff', 8, S.law.chasing); }
  for (const p of S.pumps) dot(p, '#ff9a4c', 7, S.tank < CFG.tank.low); mc.font = '700 24px "Chakra Petch"'; mc.textAlign = 'center'; mc.textBaseline = 'middle'; for (const f of S.finds.marks(b)) { const x = X(f.x), z = Z(f.z); mc.lineWidth = 6; mc.strokeStyle = '#2a2d3e'; mc.strokeText('?', x, z); mc.fillStyle = '#ff8fb0'; mc.fillText('?', x, z); }
  for (const r of S.jobs.rest) dot(r, '#3fd6b0', 7, S.fatigue > CFG.fatigue.warn); if (S.target) dot(S.target, S.job.stage === 'pick' ? '#ffc94a' : '#f25c7a', 11, true);
  mc.save(); mc.translate(120, 120); mc.rotate(-b.yaw); mc.fillStyle = '#ffc94a'; mc.strokeStyle = '#2a2d3e'; mc.lineWidth = 4; mc.beginPath(); mc.moveTo(0, -16); mc.lineTo(11, 12); mc.lineTo(0, 6); mc.lineTo(-11, 12); mc.closePath(); mc.stroke(); mc.fill(); mc.restore();
}
let tick = 0;
export function update(S, ang, now) {
  const h = S.hour, m = Math.floor(h * 6) * 10, j = S.job; set($('clock'), `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`); if (!S.free) $('shiftbar').firstElementChild.style.clipPath = `inset(0 ${(100 - S.left / CFG.shiftSec * 100).toFixed(2)}% 0 0)`; $('shiftbar').classList.toggle('low', S.left < 60);
  set($('cash'), S.free ? `${S.finds.found.size}/${S.finds.list.length}` : baht(net(S.book))); set($('stars'), S.rating.toFixed(1)); const g = $('fuel'); g.firstElementChild.firstElementChild.style.transform = `scaleX(${S.tank / 100})`; g.className = S.tank <= 0 ? 'bad' : S.tank < CFG.tank.low ? 'warn' : ''; set($('fuelw'), S.filling ? 'กำลังเติม' : S.tank <= 0 ? 'น้ำมันหมด' : 'น้ำมัน'); const f = S.fatigue, t = $('tire'); t.firstElementChild.firstElementChild.style.transform = `scaleX(${f / 100})`; t.className = f > CFG.fatigue.bad ? 'bad' : f > CFG.fatigue.warn ? 'warn' : ''; set($('tirew'), S.resting ? 'กำลังพัก' : F.word(f));
  const e = F.effect(f), T = $('tired'); T.hidden = e < .02; T.style.opacity = Math.min(1, e * 1.5); T.classList.toggle('bad', f > CFG.fatigue.bad);
  const nav = $('nav'), rest = !j && S.aid, L = S.law, law = L?.chasing ? 'chase' : L?.ahead ? 'gate' : ''; nav.hidden = !j && !rest && !law; nav.classList.toggle('chase', law === 'chase'); nav.classList.toggle('gate', law === 'gate'); if (law) { nav.classList.remove('late', 'near'); $('load').hidden = law !== 'chase'; if (law === 'chase') { set($('navt'), 'สายตรวจเรียกให้จอด'); set($('navs'), L.cop.lost > 0 ? `ใกล้หลุดแล้ว ${Math.ceil(CFG.law.loseSec - L.cop.lost)}` : 'จอดรับใบสั่ง หรือหนีให้พ้น'); $('load').firstElementChild.style.transform = `scaleX(${clamp(L.cop.hold / 1.6, 0, 1)})`; } else { const v = Math.round(Math.abs(S.bike.v) * CFG.kmh); nav.classList.toggle('late', Math.abs(S.bike.v) > CFG.law.limit); set($('navt'), `ด่านตรวจ ไม่เกิน ${CFG.law.limit * CFG.kmh} กม./ชม.`); set($('navs'), `ตอนนี้ ${v}`); } } else if (!nav.hidden) {
    $('arrow').style.transform = `rotate(${ang}rad)`; const near = j?.near; nav.classList.toggle('near', !!near); if (j) { const load = j.load > 0; set($('navt'), load ? (j.stage === 'pick' ? j.type === 'food' ? 'รอร้านทำอาหาร' : 'กำลังขึ้นรถ' : 'กำลังส่ง') : near ? 'จอดในวงสีได้เลย' : (j.stage === 'pick' ? 'ไปรับที่ ' : 'ไปส่งที่ ') + S.target.name); const c = Math.ceil(j.clock); set($('navs'), `${S.nav ? km(S.nav.len) : ''}  ${c >= 0 ? `เหลือ ${c} วิ` : `ช้าไป ${-c} วิ`}`); nav.classList.toggle('late', c < 0); $('load').hidden = !load; $('load').firstElementChild.style.transform = `scaleX(${clamp(j.load / j.need, 0, 1)})`; }
    else { nav.classList.remove('late'); set($('navt'), S.aid.say + S.aid.to.name); set($('navs'), S.nav ? km(S.nav.len) : ''); $('load').hidden = true; } }
  if (S.offer) { const k = S.offer.ttl / CFG.offerSec, i = $('offer').querySelector('.kerb i'); if (i) i.style.clipPath = `inset(0 ${(100 - k * 100).toFixed(1)}% 0 0)`; const q = Math.ceil(S.offer.ttl); if (q !== tick) { tick = q; if (q <= 3) sfx('tick'); } } map(S, now);
}

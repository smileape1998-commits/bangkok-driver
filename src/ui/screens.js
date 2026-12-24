/* หน้าเมนู ข่าว สรุปวัน จบสัปดาห์ และกล่องถามตอบ */
import { CFG } from '../config.js';
import { $, calm } from '../world/core.js';
import { save, keep, restart } from '../save.js';
import { baht, esc, thai } from './hud.js';
import { tags, EVENTS } from '../game/events.js';
import { REG } from '../game/regulars.js';
import { FINDS } from '../game/finds.js';
import { SHOP } from '../game/garage.js';
import { LOOKS, STOCK } from '../world/bike.js';
import * as snd from './audio.js';
let byKey = false; addEventListener('keydown', () => { byKey = true; }, true); addEventListener('pointerdown', () => { byKey = false; }, true); const focus = e => { if (byKey) e?.focus({ preventScroll: true }); else document.activeElement?.blur?.(); };   // วงโฟกัสขึ้นเฉพาะคนใช้คีย์บอร์ด
const ALL = ['menu', 'news', 'sum', 'end', 'book', 'shop']; export const dayIn = d => (d - 1) % CFG.rentEvery + 1;
export function show(id) { for (const k of ALL) $(k).hidden = k !== id; $('box').hidden = true; document.body.dataset.screen = id || 'play'; if (id) { $(id).scrollTop = 0; focus($(id).querySelector('.go')); } }
/* กล่องคำถาม: buttons = [[ข้อความ, ทำอะไร, เป็นปุ่มหลักไหม]] */
export function box(html, buttons, cls = '') { const b = $('box'); b.className = 'screen ' + cls; b.innerHTML = `<div class="card">${thai(html)}<div class="btns"></div></div>`; const w = b.querySelector('.btns'); for (const [t, f, main] of buttons) { const q = document.createElement('button'); q.type = 'button'; q.textContent = t; if (main) q.className = 'go'; q.onclick = () => { snd.sfx('tap'); b.hidden = true; f?.(); }; w.append(q); } b.hidden = false; focus(w.querySelector('.go') || w.firstChild); }
export function menu({ start, how, free, garage }) {
  const d = dayIn(save.day), left = CFG.rentEvery - d + 1; $('mline').textContent = save.ending ? 'ครบสัปดาห์แล้ว เจ้าของห้องยืนรออยู่หน้าประตู' : save.day === 1 ? `ขี่มอไซค์รับงาน 7 วัน หาค่าห้องให้ครบ ${baht(CFG.rent)}` : `มีเงิน ${baht(save.money)} อีก ${left} วันต้องจ่ายค่าห้อง ${baht(CFG.rent)}`;
  $('start').textContent = save.ending ? 'ดูสรุปสัปดาห์' : `ออกกะวันที่ ${save.day}`; $('start').onclick = start; $('howb').onclick = how; $('freeb').onclick = free; $('bookb').textContent = `สมุดมุมลับ ${save.finds.length}/${FINDS.length}`; $('bookb').onclick = () => book(() => show('menu')); $('shopb').onclick = garage; const m = () => { $('mute').textContent = save.mute ? 'เปิดเสียง' : 'ปิดเสียง'; }; m(); $('mute').onclick = () => { snd.wake(); snd.mute(!save.mute); m(); };
  $('again').hidden = save.day === 1; $('again').onclick = () => box('<h2>เริ่มใหม่ตั้งแต่วันแรก?</h2><p>เงิน ดาว และตอนของลูกค้าประจำจะหายทั้งหมด มุมลับที่เจอแล้วยังอยู่</p>', [['เล่นต่อจากเดิม', null, true], ['เริ่มใหม่', () => { restart(); menu({ start, how, free, garage }); }]]); show('menu');
}
export function howto(then) {
  const t = document.body.classList.contains('touch'), dot = (...c) => c.map(c => `<u style="--c:${c}"></u>`).join(''), ico = p => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;   // จุดสีตรงกับสีบนถนนและแผนที่ย่อ
  const li = [[ico('M12 2l9 10h-5.500v10h-7V12H3z'), t ? 'ปุ่มซ้ายเลี้ยว ปุ่มขวาบิดกับเบรก' : 'W หรือลูกศรขึ้นบิด, A D เลี้ยว, S เบรก, E รับงาน, Q ปัด'], [dot('#ffc94a', '#f25c7a'), 'จอดในวงบนถนน เหลืองคือรับ ชมพูคือส่ง'], [ico('M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM6 10h12v4H6z'), 'มีคนซ้อน แตะเบรกเป็นจังหวะ เบรกค้างแล้วดาวลด'], [dot('#ff3d38', '#33f280'), 'ไฟแดงต้องหยุด เลี้ยวซ้ายผ่านได้ มีทั้งกล้อง ด่าน และสายตรวจ'], [dot('#3fd6b0', '#ff9a4c', '#a58cff'), 'เขียวพักและกินข้าว ส้มเติมน้ำมัน ม่วงซ่อมรถ ส่วน ? คือมุมลับ'], [ico('M12 2c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z'), 'ฝนตกถนนลื่น เบรกแต่เนิ่นๆ เลี่ยงหลุมกับซอยน้ำท่วม']];
  box(`<h2>วิธีเล่น</h2><ul class="how">${li.map(([i, x]) => `<li><i>${i}</i><span>${x}</span></li>`).join('')}</ul>`, [['เข้าใจแล้ว', then, true]], 'wide');
}
export function news(day, list, events, map, go, sky = '') {
  const el = $('news'), [a, ...rest] = list, item = (n, lead) => { const ev = events.includes(n), t = ev ? tags(n, map.zones, map.roads) : []; return `<article class="${lead ? 'lead' : ''}"><h${lead ? 1 : 2}>${esc(n.headline)}</h${lead ? 1 : 2}><p>${esc(n.body)}</p>${t.length ? `<ul>${t.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</article>`; };
  el.innerHTML = `<div class="paper"><header><b>เช้านี้กรุงเทพ</b><span>${sky ? `<em>${esc(sky)}</em>` : ''}ฉบับวันที่ ${day}</span></header>${item(a, true)}<div class="more">${rest.map(n => item(n)).join('')}</div><footer><button class="go" type="button">ออกกะ</button></footer></div>`; el.querySelector('.go').onclick = go; show('news');
}
/* สมุดมุมลับ: ที่เจอแล้วบอกเรื่อง ที่ยังไม่เจอบอกคำใบ้ */
export function book(back) {
  const el = $('book'), n = save.finds.length; el.innerHTML = `<div class="paper"><header><b>สมุดมุมลับ</b><span>${n}/${FINDS.length}</span></header><p class="lead">${n === FINDS.length ? 'เจอครบทั้งเมืองแล้ว หมวกทองเป็นของคุณ' : 'ขี่ช้าๆ เข้าไปใกล้แล้วจะเจอ ครบทุกที่ได้หมวกทอง'}</p><ul class="finds">${FINDS.map(f => save.finds.includes(f.id) ? `<li class="got"><b>${esc(f.name)}</b><span>${esc(f.text)}</span></li>` : `<li><b>?</b><span>${esc(f.hint)}</span></li>`).join('')}</ul><footer><button class="go" type="button">กลับ</button></footer></div>`; el.querySelector('.go').onclick = () => { snd.sfx('tap'); el.hidden = true; back(); }; show('book');
}
/* แต่งรถ: เห็นรถจริงหมุนอยู่ข้างแผง แตะแล้วเปลี่ยนทันที */
const TABS = [['รถ', ['body', 'rim']], ['สี', ['paint', 'pattern', 'second']], ['ไฟ', ['glow']], ['คนขับ', ['hat', 'hatc', 'shirt']], ['อะไหล่', null]]; let tab = 0;
export function garage({ set, pose, spin, try: wear, bought, done }) {
  const el = $('shop'), look = () => ({ ...STOCK, ...save.look }), tabs = TABS.filter(t => t[1] || !save.ending); let test = null; if (tab >= tabs.length) tab = 0;
  el.innerHTML = `<p class="turn">ลากที่รถเพื่อหมุนดู</p><div class="gar"><i class="kerb"></i><nav>${tabs.map(([t], i) => `<button type="button" data-tab="${i}">${t}</button>`).join('')}</nav><div class="opts"></div><footer><button type="button" class="rnd">สุ่มให้</button><button type="button" class="go">เสร็จแล้ว</button></footer></div>`; const box = el.querySelector('.opts'), pan = el.querySelector('.gar');
  const group = k => { const { name, options } = LOOKS[k], v = look()[k], sw = options.some(o => o[0][0] === '#'), now = options.find(o => o[0] === v); return `<h2>${name}<span>${now ? esc(now[1]) : ''}</span></h2><div class="${sw ? 'sw' : 'tx'}">${options.map(([id, t]) => `<button type="button" data-k="${k}" data-v="${id}" aria-pressed="${id === v}" ${sw ? `aria-label="${esc(t)}" ${id ? `style="--c:${id}"` : 'class="off"'}` : ''}>${sw ? '' : esc(t)}</button>`).join('')}</div>`; };
  const parts = () => `<h2>เงินเก็บ<span>${baht(save.money)}</span></h2><p>ก้อนเดียวกับค่าห้อง ${baht(CFG.rent)} แตะชื่อเพื่อลองใส่ก่อนซื้อ</p><ul class="parts">${SHOP.map(g => { const own = save.gear.includes(g.id), poor = save.money < g.price; return `<li class="${test === g.id ? 'on' : ''}"><button type="button" class="try" data-try="${g.id}"><b>${esc(g.name)}</b><span>${esc(g.text)}</span></button>${own ? '<em>ติดแล้ว</em>' : `<button type="button" class="buy" data-id="${g.id}" ${poor ? 'disabled' : ''}>${poor ? 'เงินไม่พอ' : 'ซื้อ'}<br>${baht(g.price)}</button>`}</li>`; }).join('')}</ul>`;
  const view = () => { const r = pan.getBoundingClientRect(), side = r.width < innerWidth * .9; pose({ night: tabs[tab][0] === 'ไฟ', rider: tabs[tab][0] === 'คนขับ' || test === 'coat', coat: test === 'coat', pad: side ? [r.width, 0] : [0, r.height] }); };
  const draw = () => { const [, ks] = tabs[tab]; el.querySelectorAll('[data-tab]').forEach((b, i) => b.setAttribute('aria-pressed', i === tab)); const y = box.scrollTop; box.innerHTML = ks ? ks.filter(k => k !== 'second' || look().pattern !== 'plain').map(group).join('') : parts(); box.scrollTop = y; el.querySelector('.rnd').hidden = !ks; view(); };
  el.onclick = e => { const q = e.target.closest('button'); if (!q) return; const d = q.dataset; if (d.tab) { tab = +d.tab; test = null; wear(); snd.sfx('tap'); box.scrollTop = 0; draw(); } else if (d.k) { set({ [d.k]: d.v }); draw(); } else if (d.try) { test = test === d.try ? null : d.try; wear(test); snd.sfx('tap'); draw(); }
    else if (d.id) { const g = SHOP.find(g => g.id === d.id); if (save.money < g.price || save.gear.includes(g.id)) return; save.money -= g.price; save.gear = [...save.gear, g.id]; keep(); bought(); draw(); } else if (q.className === 'rnd') { const o = {}; for (const k of tabs[tab][1]) { const L = LOOKS[k].options.filter(x => x[0] !== look()[k] && x[0]); o[k] = L[Math.floor(Math.random() * L.length)][0]; } set(o); draw(); } else if (q.className === 'go') { removeEventListener('resize', view); el.onclick = null; done(); } };
  /* ลากหมุนรถ */
  let at = null; el.onpointerdown = e => { if (e.target.closest('.gar')) return; at = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); el.querySelector('.turn').classList.add('gone'); }; el.onpointermove = e => { if (!at) return; spin(e.clientX - at[0], e.clientY - at[1]); at = [e.clientX, e.clientY]; }; el.onpointerup = el.onpointercancel = () => { at = null; };
  addEventListener('resize', view); show('shop'); draw();
}
/* ตัวเลขไล่ขึ้น */
function count(el, n, ms = 900) { if (calm) { el.textContent = baht(n); return; } const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3; el.textContent = baht(n * e); if (k < 1 && el.isConnected) requestAnimationFrame(f); }; f(t0); }
export function rows(b) { return [['ค่าส่งคน', b.person], ['ค่าส่งอาหาร', b.food], ['ทิป', b.tips], ['หักค่าคอมแอป', -b.commission], ['ค่าน้ำมัน', -b.fuel], ['ค่าข้าว', -b.meal], ['ค่าซ่อมรถ', -b.repair], ['ค่าผ่านทาง', -b.toll], ['ค่าปรับ', -b.fine]]; }
export function summary(day, b, { stars, next, shareIt, met }) {
  const el = $('sum'), left = CFG.rentEvery - dayIn(day), pct = Math.max(0, Math.min(1, save.goal / CFG.rent)), R = rows(b).filter(r => r[1]);
  el.innerHTML = `<div class="slip"><i class="kerb"></i><p class="cap">จบกะวันที่ ${day} ได้เงินสุทธิ</p><h1 class="${b.net < 0 ? 'bad' : ''}"></h1><dl>${R.map(([t, n], i) => `<div style="--i:${i}"><dt>${t}</dt><dd>${baht(n)}</dd></div>`).join('')}</dl>
  <div class="trio"><div><b>${b.jobs}</b><span>งาน</span></div><div><b>${stars.toFixed(1)}</b><span>ดาว</span></div><div><b>${b.km}</b><span>กม.</span></div></div>
  <div class="rent"><p>${left ? `มีเงิน ${baht(save.goal)} จากค่าห้อง ${baht(CFG.rent)} เหลืออีก ${left} วัน` : `ครบกำหนดค่าห้องแล้ว มีเงิน ${baht(save.goal)}`}</p><div class="kerb"><i style="--to:${pct}"></i></div></div>${met.length ? `<p class="met">วันนี้ได้เจอ ${met.map(id => esc(REG.find(r => r.id === id).name)).join(' กับ ')}</p>` : ''}<i class="kerb"></i></div>
  <div class="btns"><button class="go" type="button">${left ? 'กลับไปนอน' : 'ไปเจอเจ้าของห้อง'}</button><button type="button" class="sh">เก็บรูป 9:16</button></div>`;
  count(el.querySelector('h1'), b.net); el.querySelector('.go').onclick = next; el.querySelector('.sh').onclick = shareIt; show('sum');
}
export const verdict = e => e.pass ? e.left >= 1500 ? ['จ่ายค่าห้องแล้ว เหลือกินชาบูด้วย', 'เจ้าของห้องนับเงินสองรอบ แล้วถามว่าสนใจเช่าห้องใหญ่ขึ้นไหม'] : ['รอดแบบเฉียดๆ', 'เจ้าของห้องยิ้มครั้งแรกในรอบปี เดือนนี้กินมาม่าแบบใส่ไข่ได้'] : e.left > -800 ? ['ขาดอีกนิดเดียว', 'เจ้าของห้องถอนหายใจ แล้วบอกว่าขอเป็นกุญแจคืนแล้วกัน'] : ['ห้องหลุดแล้ว', 'กระเป๋าสองใบกับหมวกกันน็อกหนึ่งใบ วางเรียงอยู่หน้าลิฟต์ที่เสีย'];
export function ending(e, { go, shareIt }) {
  const [t, p] = verdict(e), el = $('end'), max = Math.max(1, ...e.days.map(Math.abs)); el.innerHTML = `<div class="slip"><i class="kerb"></i><p class="cap">ครบ 7 วัน</p><h1 class="say ${e.pass ? '' : 'bad'}">${t}</h1><p>${p}</p><ol class="week">${e.days.map((n, i) => `<li><i style="--h:${Math.max(.04, n / max)};--i:${i}"></i><b>${i + 1}</b><span>${Math.round(n).toLocaleString('en-US')}</span></li>`).join('')}</ol><dl><div style="--i:7"><dt>เงินก่อนจ่าย</dt><dd>${baht(e.before)}</dd></div><div style="--i:8"><dt>ค่าห้อง</dt><dd>${baht(-CFG.rent)}</dd></div><div style="--i:9"><dt>${e.pass ? 'เหลือ' : 'ขาดอีก'}</dt><dd>${baht(Math.abs(e.left))}</dd></div><div style="--i:10"><dt>เรตติ้ง</dt><dd>${e.rating.toFixed(1)}</dd></div><div style="--i:11"><dt>เรื่องของลูกค้าประจำ</dt><dd>${e.eps} จาก 9 ตอน</dd></div></dl><i class="kerb"></i></div><div class="btns"><button class="go" type="button">${e.pass ? `ขับต่อวันที่ ${save.day}` : 'เริ่มสัปดาห์ใหม่'}</button><button type="button" class="sh">เก็บรูป 9:16</button></div>`; el.querySelector('.go').onclick = go; el.querySelector('.sh').onclick = shareIt; show('end');
}

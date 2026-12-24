/* ขับรอดกรุงเทพ: วงรอบหลัก เมนู > ข่าว > กะ > สรุปวัน > จบสัปดาห์ */
import '@fontsource/chakra-petch/thai-700.css'; import '@fontsource/chakra-petch/latin-700.css';
import '@fontsource/noto-sans-thai/thai-400.css'; import '@fontsource/noto-sans-thai/latin-400.css'; import '@fontsource/noto-sans-thai/thai-600.css'; import '@fontsource/noto-sans-thai/latin-600.css'; import '@fontsource/noto-sans-thai/thai-700.css'; import '@fontsource/noto-sans-thai/latin-700.css';
import './ui/style.css';
import MAP from './data/map.json' with { type: 'json' };
import { CFG } from './config.js';
import { save, keep, restart, testing } from './save.js';
import { Shift } from './game/shift.js';
import { bot } from './game/bot.js';
import { plan, byId, news as pickNews, EVENTS } from './game/events.js';
import { $, canvas, pace } from './world/core.js';
import * as view from './world/view.js';
import * as hud from './ui/hud.js';
import * as scr from './ui/screens.js';
import { read, reset, onKey } from './ui/input.js';
import * as snd from './ui/audio.js';
import { give } from './ui/share.js';

const Q = new URLSearchParams(location.search), clip = Q.has('clip'); if (Q.has('fast')) CFG.shiftSec = 90; if (Q.has('day')) save.day = Math.max(1, +Q.get('day') || 1);
let S = null, mode = 'menu', paused = false, chat = null, restT = 0;
const today = () => Q.has('event') ? byId(Q.get('event')) : plan(save.seed, save.day);
/* ฉากหลังเมนู: คนขับอัตโนมัติวนรับงานไปเรื่อยๆ */
function demo(hour = 18.6, events = []) { S = new Shift(MAP, { events, demo: true, on: k => { if (k === 'offer') setTimeout(() => S.demo && S.accept(), 0); } }); S.t = (hour - CFG.clock[0]) / (CFG.clock[1] - CFG.clock[0]) * CFG.shiftSec; S.hold = S.t; view.mount(S); mode = clip ? 'clip' : 'menu'; $('hud').hidden = true; $('tired').hidden = true; chat = null; }
function home() { demo(); scr.menu({ start() { snd.wake(); snd.sfx('tap'); if (save.ending) return finale(); if (!save.how) return scr.howto(() => { save.how = true; keep(); paper(); }); paper(); }, how: () => scr.howto() }); }
function paper() { const ev = today(); scr.news(save.day, pickNews(save.seed, save.day, ev), ev, MAP, () => { snd.wake(); snd.sfx('accept'); play(ev); }); }

function play(events) {
  S = new Shift(MAP, { day: save.day, events, rating: save.rating, fatigue: save.fatigue, seen: { ...save.seen }, on }); S.useToll = save.useToll; if (Q.has('hour')) S.t = (+Q.get('hour') - CFG.clock[0]) / (CFG.clock[1] - CFG.clock[0]) * CFG.shiftSec; view.mount(S); hud.mapBase(S.roads); mode = 'play'; paused = false; chat = null; reset(); scr.show(null); hud.offer(S); hud.talk(); toll(); $('hud').hidden = false; hud.toast('รองานเด้งสักครู่ ขี่เล่นไปก่อนได้');
}
const stop = on => { paused = on; reset(); if (on) snd.engine(0, false, false, false); };
function on(k, d) {
  if (k === 'offer') { hud.offer(S); snd.sfx('offer'); } if (k === 'accept') { hud.offer(S); snd.sfx('accept'); } if (k === 'declined' || k === 'expired') { hud.offer(S); snd.sfx('nope'); if (k === 'expired') hud.toast('หมดเวลารับ งานไปหาคนอื่นแล้ว'); }
  if (k === 'picked') { snd.sfx('pick'); if (d.guest) chat = { g: d.guest, i: 0, t: 1.2 }; else hud.toast(d.type === 'food' ? 'ได้อาหารแล้ว ระวังหก' : 'ขึ้นรถแล้ว เบรกเบาๆ นะ'); }
  if (k === 'done') { snd.sfx('cash'); chat = null; hud.talk(); hud.toast(`<b>${hud.baht(d.job.pay - d.cut + d.tip)}</b> ${d.stars.toFixed(1)} ดาว ${d.tip ? `ทิป ${hud.baht(d.tip)} ` : ''}<span>${d.say}</span>`, 'good'); if (d.job.guest) ask(d.job); }
  if (k === 'cancel') { snd.sfx('nope'); chat = null; hud.talk(); hud.toast('ไปรับช้าเกินไป ลูกค้ายกเลิกงาน ดาวลด', 'bad'); }
  if (k === 'crash') { snd.sfx('crash'); if (d.car) snd.sfx('horn'); view.bump(d.force); if (S.job?.stage === 'trip') hud.toast(S.job.type === 'food' ? 'ชน! อาหารหก' : 'ชน! คนซ้อนตกใจ', 'bad'); } if (k === 'hard') { snd.sfx('screech'); hud.toast('เบรกแรงไป คนซ้อนหน้าทิ่ม', 'bad'); }
  if (k === 'toll') { snd.sfx('toll'); hud.toast(`ขึ้นทางยกระดับ จ่าย ${hud.baht(CFG.toll)}`); } if (k === 'event') hud.toast(`<b>${d.headline}</b>`); if (k === 'overtime') hud.toast('หมดกะแล้ว ส่งงานนี้ให้จบก่อน'); if (k === 'end') finish(d);
}
/* ตอนของลูกค้าประจำ: ถามหนึ่งข้อตอนส่งเสร็จ เกมหยุดรอ */
function ask(j) { const { who, ep } = j.guest, G = S; stop(true); setTimeout(() => scr.box(`<p class="who" style="--who:${who.color}"><b>${hud.esc(who.name)}</b> ${hud.esc(who.role)}</p><h2>${hud.esc(ep.title)}</h2><p>${hud.esc(ep.ask)}</p>`, ep.choices.map((c, i) => [c.text, () => { const r = G.answer(j, i); snd.sfx('cash'); scr.box(`<p class="who" style="--who:${who.color}"><b>${hud.esc(who.name)}</b></p><h2 class="reply">${hud.esc(r.reply)}</h2><p>ได้ทิป ${hud.baht(r.tip)}</p>`, [['ขับต่อ', () => stop(false), true]], 'talk'); }]), 'talk'), 500); }
function finish(b) {
  mode = 'done'; hud.offer(S); hud.talk(); snd.engine(0, false, false, false); snd.sfx('end'); save.money += b.net; save.rating = S.rating; save.fatigue = Math.round(S.fatigue * .3); save.seen = S.seen; save.days.push(b.net); save.goal = save.money; const day = save.day++, last = day % CFG.rentEvery === 0;
  if (last) { const pass = save.money >= CFG.rent, days = save.days.slice(-7); save.ending = { pass, before: save.money, left: save.money - CFG.rent, days, rating: save.rating, eps: Object.values(save.seen).reduce((a, n) => a + n, 0) }; if (pass) save.money -= CFG.rent; save.days = []; } keep();
  const h = S.hour, met = S.met, stars = S.rating; setTimeout(() => { $('hud').hidden = true; $('tired').hidden = true; demo(Math.min(h, 21), S.events); if (S.demo) mode = 'over'; scr.summary(day, b, { stars, met, next() { snd.sfx('tap'); last ? finale() : home(); }, shareIt: () => pic({ sub: `จบกะวันที่ ${day}`, label: 'วันนี้ได้เงินสุทธิ', big: hud.baht(b.net), good: b.net >= 0, rows: [['งานที่ส่ง', `${b.jobs} งาน`], ['เรตติ้ง', `${stars.toFixed(1)} ดาว`], ['โดนหักค่าคอม', hud.baht(b.commission)], ['ค่าน้ำมันกับค่าทาง', hud.baht(b.fuel + b.toll)]] }) }); }, 900);
}
function finale() { const e = save.ending; scr.ending(e, { go() { snd.sfx('tap'); if (e.pass) { save.ending = null; keep(); } else restart(); home(); }, shareIt: () => pic({ sub: 'ครบ 7 วันแล้ว', label: scr.verdict(e)[0], big: e.pass ? hud.baht(e.left) : hud.baht(e.left), good: e.pass, rows: [['หาเงินได้', hud.baht(e.days.reduce((a, n) => a + n, 0))], ['ค่าห้อง', hud.baht(CFG.rent)], ['เรตติ้ง', `${e.rating.toFixed(1)} ดาว`], ['เรื่องลูกค้าประจำ', `${e.eps} จาก 9`]] }) }); }
function pic(d) { give(view.shot(S), d, t => hud.toast(t)).catch(() => hud.toast('บันทึกรูปไม่ได้ ลองแคปหน้าจอแทน')); }

const toll = () => { const b = $('toll'); b.textContent = S.useToll ? 'ใช้ทางยกระดับ' : 'เลี่ยงค่าผ่านทาง'; b.setAttribute('aria-pressed', S.useToll); }, flip = () => { S.useToll = save.useToll = !S.useToll; S.navT = 0; keep(); toll(); snd.sfx('tap'); };
function pause() { if (mode !== 'play' || paused) return; stop(true); scr.box(`<h2>พักก่อน</h2><p>วันนี้ทำไป ${S.book.jobs} งาน ถ้าออกไปหน้าแรกตอนนี้ กะนี้จะไม่นับ</p>`, [['ขับต่อ', () => stop(false), true], ['เลิกกะแล้วสรุปเงิน', () => { stop(false); S.end(); }], [save.mute ? 'เปิดเสียง' : 'ปิดเสียง', () => { snd.mute(!save.mute); stop(false); }], ['ออกไปหน้าแรก', home]]); }
$('toll').onclick = flip; $('pause').onclick = pause; onKey({ KeyE: () => S.accept(), Enter: () => S.accept(), KeyQ: () => S.decline(), KeyT: () => mode === 'play' && flip(), Escape: () => { if (!paused) pause(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') pause(); snd.quiet(true); } else snd.quiet(false); });

/* เดินเกมหนึ่งช่วงเวลา */
function advance(dt) {
  if (S.demo) { S.t = S.hold; const n = Math.max(1, Math.ceil(dt / .034)); for (let i = 0; i < n; i++) { const g = S.target, p = bot(S.bike, S.nav?.pts, S.cars, true, .6, true); if (g && Math.hypot(g.x - S.bike.x, g.z - S.bike.z) < 5) { p.brake = S.bike.v > .2; p.gas = false; } S.fatigue = 0; S.step(dt / n, p); } return; }
  if (mode !== 'play' || paused) return; const p = read(), n = Math.max(1, Math.ceil(dt / .02)); for (let i = 0; i < n && !paused && mode === 'play'; i++) S.step(dt / n, p); snd.engine(S.bike.v, p.gas, true, S.fx.rain);
  if (!S.job && S.fatigue > CFG.fatigue.warn && (restT -= dt) < 0) { restT = .5; const b = S.bike; S.restNav = S.jobs.rest.map(q => [Math.hypot(q.x - b.x, q.z - b.z), q]).sort((a, c) => a[0] - c[0])[0][1]; S.nav = S.roads.route(S.here(), S.restNav, { toll: S.useToll }); S.navT = 1; }
  if (chat && (chat.t -= dt) <= 0) { const L = chat.g.ep.lines; if (chat.i < L.length) { hud.talk(chat.g.who.name, L[chat.i++], chat.g.who.color); chat.t = 6.5; } else { hud.talk(); chat = null; } }
}
let was = performance.now(), T = []; function loop(now) { requestAnimationFrame(loop); const ms = now - was; was = now; if (document.hidden) return; const dt = Math.min(.1, ms / 1000); advance(dt); draw(dt, now); T.push(ms); if (T.length >= 90) { pace(T.sort((a, b) => a - b)[45]); T = []; } }
function draw(dt, now) { view.frame(S, dt, mode); if (mode === 'play') hud.update(S, view.heading(S), now); }
if (clip) { document.body.classList.add('clip'); demo(+Q.get('hour') || 20, today()); scr.show(null); canvas.addEventListener('click', () => { location.search = ''; }); } else home();
if (import.meta.env.DEV) window.T = { get S() { return S; }, view, hud, scr, save, bot, advance, draw, play, finish, finale, home, paper, EVENTS, CFG, stopLoop: () => { loop = () => {}; }, get paused() { return paused; } };
if (!Q.has('still')) requestAnimationFrame(loop);

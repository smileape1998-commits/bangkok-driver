/* ขับรอดกรุงเทพ: วงรอบหลัก เมนู > ข่าว > กะ > สรุปวัน > จบสัปดาห์ */
import '@fontsource/chakra-petch/thai-700.css'; import '@fontsource/chakra-petch/latin-700.css';
import '@fontsource/noto-sans-thai/thai-400.css'; import '@fontsource/noto-sans-thai/latin-400.css'; import '@fontsource/noto-sans-thai/thai-600.css'; import '@fontsource/noto-sans-thai/latin-600.css'; import '@fontsource/noto-sans-thai/thai-700.css'; import '@fontsource/noto-sans-thai/latin-700.css'; import '@fontsource/mali/thai-400.css'; import '@fontsource/mali/latin-400.css';
import './ui/style.css';
import MAP from './data/map.json' with { type: 'json' };
import { CFG } from './config.js';
import { save, keep, restart, testing } from './save.js';
import { Shift } from './game/shift.js';
import { bot } from './game/bot.js';
import { plan, byId, news as pickNews, EVENTS } from './game/events.js';
import * as core from './world/core.js';
import { makeBike, STOCK } from './world/bike.js';
import * as models from './world/models.js';
import { Clay } from './world/clay.js';
import { loadRest } from './world/kit3d.js';
const { $, canvas, pace } = core;
import * as view from './world/view.js';
import * as hud from './ui/hud.js';
import * as scr from './ui/screens.js';
import { read, reset, onKey } from './ui/input.js';
import * as snd from './ui/audio.js';
import { give } from './ui/share.js';
import * as scene from './ui/scene.js';
import * as Story from './game/story.js';
import { KIND } from './game/law.js';
import { forecast, outlook } from './game/weather.js';

const Q = new URLSearchParams(location.search), clip = Q.has('clip'); if (Q.has('fast')) CFG.shiftSec = 90; if (Q.has('day')) save.day = Math.max(1, +Q.get('day') || 1); if (Q.has('story')) { const n = Math.max(0, Math.min(Story.CH.length, (+Q.get('story') || 1) - 1)); save.story = { ...Story.fresh(), n, late: true }; if (!Q.has('day')) save.day = Math.max(1, Math.min(7, n + 1)); }
let S = null, mode = 'menu', paused = false, resting = false, chat = null, restT = 0, warned = {};
const today = () => Q.has('event') ? byId(Q.get('event')) : plan(save.seed, save.day);
/* ฉากหลังเมนู: คนขับอัตโนมัติวนรับงานไปเรื่อยๆ */
function demo(hour = 18.6, events = [], at = null) { S = new Shift(MAP, { events, spells: events.some(e => e.effects.rain) ? [[0, 24]] : [], demo: true, on: k => { if (k === 'offer') setTimeout(() => S.demo && S.accept(), 0); } }); S.t = (hour - CFG.clock[0]) / (CFG.clock[1] - CFG.clock[0]) * CFG.shiftSec; S.hold = S.t; if (at) { const q = S.place(at), b = S.bike, c = S.roads.at(q.e, q.s, 0), k = (q.z - c.z) * q.e.dx - (q.x - c.x) * q.e.dz < 0 ? 1 : -1; Object.assign(b, { x: q.x, y: q.y, z: q.z, e: q.e, s: q.s, v: 0, yaw: Math.atan2(-q.e.dx * k, -q.e.dz * k) }); } view.mount(S); mode = clip ? 'clip' : 'menu'; $('hud').hidden = true; $('tired').hidden = true; chat = null; gear(); }
function home() { demo(); scr.menu({ start() { snd.wake(); snd.sfx('tap'); if (save.ending) return finale(); if (!save.how) return scr.howto(() => { save.how = true; keep(); dawn(); }); dawn(); }, how: () => scr.howto(), free() { snd.wake(); snd.sfx('accept'); play([], true); }, garage, again: home }); }
/* แต่งรถ: ของแต่งหน้าตาฟรีและเปลี่ยนได้ตลอด อะไหล่ใช้เงินเก็บก้อนเดียวกับค่าห้อง */
function garage() { mode = 'garage'; snd.wake(); snd.sfx('tap'); view.garage(S, true); scr.garage({ set(o) { save.look = { ...STOCK, ...save.look, ...o }; keep(); view.dress(save.look); view.pop(); snd.sfx('tap'); }, pose: view.pose, spin: view.spin, try: id => gear(id), bought() { gear(); view.pop(); snd.sfx('cash'); }, done() { snd.sfx('tap'); home(); } }); }
function paper() { const ev = today(); scr.news(save.day, pickNews(save.seed, save.day, ev), ev, MAP, () => { snd.wake(); snd.sfx('accept'); play(ev); }, outlook(forecast(save.seed, save.day, ev))); }

/* ---- เนื้อเรื่อง ---- */
const say = L => Story.lines(L, S.story || save.story, { rent: hud.baht(CFG.rent) });
/* เล่นหนึ่งฉาก: กล้องจับคนพูด เวลาในกะหยุด job = งานที่คนในฉากเป็นลูกค้า */
function act(list, { job = null, who, head, choices, end }) {
  stop(true); const G = S; hud.talk(); $('hud').hidden = true; G.film = { job, n: -1, shot: 'wide' }; scene.play(list, { head, choices, on(L, n) { G.film = { job, n, shot: L.shot || (L.who === who || L.voice || L.clip === 'call' ? 'close' : 'wide'), me: L.who === who, clip: L.clip || (L.voice ? 'call' : null), voice: L.voice }; }, end(i) { end(i); } });
}
const cut = G => { G.film = null; $('hud').hidden = false; stop(false); };
/* ฉากเช้าหน้าแมนชั่น ก่อนอ่านข่าว ดูครั้งเดียว */
function dawn() {
  const m = Story.morning(save.day, save.story); if (!m) return paper(); demo(CFG.clock[0] + .5, [], m.at); view.enter(Story.STORY.cast[m.who]); mode = 'dawn'; scr.show(null); save.story.heard.push(m.id); keep();
  act(say(m.lines), { who: m.who, head: `เช้าวันที่ ${save.day}`, end() { S.film = null; stop(false); $('hud').hidden = true; mode = 'menu'; paper(); } });
}
const chapter = g => `ตอนที่ ${g.n + 1} ${g.ep.title}`;
/* รับคนแล้วคุยก่อนออกรถ */
function meet(j) { const g = j.guest, G = S; act(say(g.ep.pick), { job: j, who: g.ep.who, head: chapter(g), end() { cut(G); chat = { g, i: 0, t: 5 }; } }); }
/* ถึงแล้ว: คุย เลือก ฟังคำตอบ แล้วขับต่อ */
function arrive(j) {
  const g = j.guest, G = S, who = g.ep.meet || g.ep.who, head = chapter(g); act(say(g.ep.end), { job: j, who, head, choices: g.ep.choices, end(i) {
    const c = G.answer(j, i); act(say(c.reply), { job: j, who, head, end() { if (Story.done(G.story)) return sent(G); cut(G); snd.sfx('cash'); hud.toast(`<b>ทิป ${hud.baht(c.tip)}</b><span>${hud.esc(g.ep.log)}</span>`, 'good'); } }); } });
}
/* ส่งจดหมายถึงมือ: ใบส่งของใบสุดท้าย */
function sent(G) {
  snd.sfx('end'); const open = !!G.story.flags.open; scr.receipt({ open, go() { snd.sfx('tap'); scr.show(null); cut(G); }, shareIt: () => pic({ sub: Story.STORY.title, label: 'ส่งสำเร็จ', big: 'ช้าไป 10 ปี', good: true, rows: [['ผู้ส่ง', 'เอก'], ['ผู้รับ', 'แม่'], ['สภาพซอง', open ? 'เปิดแล้ว' : 'ปิดสนิท'], ['ค่าส่ง', 'กินข้าวหรือยัง']] }) });
}

const gear = extra => { const f = save.finds; view.wear([...S.free ? [] : save.gear, extra, f.includes('claw') && 'duck', f.includes('garden') && 'garland', f.length >= S.finds.list.length && 'gold']); };
function play(events, free = false) {
  S = new Shift(MAP, { day: save.day, events, rating: save.rating, fatigue: save.fatigue, seen: { ...save.seen }, tank: free ? 100 : save.tank, cond: free ? 100 : save.cond, meal: save.meal, gear: save.gear, spells: free ? forecast(Math.floor(Math.random() * 9999), 3) : forecast(save.seed, save.day, events), finds: save.finds, hints: save.hints, story: free ? null : save.story, free, on }); S.useToll = save.useToll; if (Q.has('hour')) S.t = (+Q.get('hour') - CFG.clock[0]) / (CFG.clock[1] - CFG.clock[0]) * CFG.shiftSec; view.mount(S); gear(); hud.mapBase(S.roads); mode = 'play'; warned = {}; $('hud').classList.toggle('free', free); app(); paused = false; chat = null; reset(); scr.show(null); hud.offer(S); hud.talk(); toll(); $('hud').hidden = false; hud.toast(free ? 'ขี่ไปไหนก็ได้ เห็น ? บนแผนที่ให้ลองเข้าไปดู' : 'รองานเด้งสักครู่ ขี่เล่นไปก่อนได้');
}
const stop = on => { paused = on; resting = false; reset(); if (on) snd.engine(0, false, false, 0), snd.siren(0); };
function on(k, d) {
  if (POLICE[k]) return POLICE[k](d); if (ROAD[k]) return ROAD[k](d); if (k === 'find') return found(d); if (k === 'app') { hud.offer(S); app(); hud.toast(d ? 'เปิดรับงานแล้ว' : 'ปิดรับงานแล้ว ขี่เที่ยวได้เลย'); } if (k === 'empty') hud.toast('น้ำมันหมด เข็นไปปั๊มที่ใกล้ที่สุด', 'bad'); if (k === 'filled') { snd.sfx('ding'); hud.toast('เต็มถังแล้ว'); } if (k === 'scare') { snd.sfx('horn'); hud.toast('เกือบชนคนข้าม หยุดให้เขาก่อน', 'bad'); }
  if (k === 'offer') { hud.offer(S); snd.sfx('offer'); } if (k === 'accept') { hud.offer(S); snd.sfx('accept'); } if (k === 'declined' || k === 'expired') { hud.offer(S); snd.sfx('nope'); if (k === 'expired') hud.toast('หมดเวลารับ งานไปหาคนอื่นแล้ว'); }
  if (k === 'picked') { snd.sfx('pick'); if (d.guest?.story) meet(d); else if (d.guest) chat = { g: d.guest, i: 0, t: 1.2 }; else hud.toast(d.trait ? `<b>${hud.esc(d.trait.name)}</b> ${hud.esc(d.trait.rule)}` : d.type === 'food' ? 'ได้อาหารแล้ว ระวังหก' : 'ขึ้นรถแล้ว เบรกเบาๆ นะ'); }
  if (k === 'done') { snd.sfx('cash'); chat = null; hud.talk(); if (d.job.guest?.story) return arrive(d.job); hud.toast(`<b>${hud.baht(d.job.pay - d.cut + d.tip)}</b> ${d.stars.toFixed(1)} ดาว ${d.tip ? `ทิป ${hud.baht(d.tip)} ` : ''}<span>${d.say}</span>`, 'good'); if (d.job.guest) ask(d.job); }
  if (k === 'cancel') { snd.sfx('nope'); chat = null; hud.talk(); hud.toast('ไปรับช้าเกินไป ลูกค้ายกเลิกงาน ดาวลด', 'bad'); }
  if (k === 'crash') { snd.sfx('crash'); if (d.car) snd.sfx('horn'); view.bump(d.force); view.burst(S, 'spark', 18); if (S.job?.stage === 'trip') hud.toast(S.job.type === 'food' ? 'ชน! อาหารหก' : 'ชน! คนซ้อนตกใจ', 'bad'); } if (k === 'hard') { snd.sfx('screech'); hud.toast(d.type === 'food' ? 'เบรกแรงไป ของข้างหลังกระฉอก' : 'เบรกแรงไป คนซ้อนหน้าทิ่ม', 'bad'); }
  if (k === 'toll') { snd.sfx('toll'); hud.toast(S.free ? 'ขึ้นทางยกระดับแล้ว ขี่เล่นไม่เสียเงิน' : `ขึ้นทางยกระดับ จ่าย ${hud.baht(CFG.toll)}`); } if (k === 'event') hud.toast(`<b>${d.headline}</b>`); if (k === 'overtime') hud.toast('หมดกะแล้ว ส่งงานนี้ให้จบก่อน'); if (k === 'end') finish(d);
}
/* ถนน อากาศ และรถ: บอกครั้งแรกของกะ หลังจากนั้นให้เสียงกับภาพเล่าเอง */
const once = (k, t, kind) => { if (!warned[k]) { warned[k] = true; hud.toast(t, kind); } };
const ROAD = {
  rain() { hud.toast(S.kit.dry ? '<b>ฝนมาแล้ว</b> ใส่เสื้อกันฝนเรียบร้อย ถนนลื่น เบรกแต่เนิ่นๆ' : '<b>ฝนมาแล้ว</b> ถนนลื่น เบรกแต่เนิ่นๆ ซอยต่ำน้ำจะขัง'); }, clear() { hud.toast('ฝนหยุดแล้ว ถนนยังลื่นอยู่สักพัก'); }, honk(c) { const d = Math.hypot(c.x - S.bike.x, c.z - S.bike.z); if (d < 30) snd.sfx('beep'); },
  slip() { snd.sfx('slide'); once('slip', 'ท้ายไถล ผ่อนเบรกแล้วค่อยเลี้ยว', 'bad'); }, jolt(d) { snd.sfx('thud'); view.hop(d.force); view.burst(S, S.depth > .1 ? 'splash' : 'dust', 8); const j = S.job; if (j?.stage === 'trip' && j.trait?.smooth && !S.kept(j)) once('rough' + S.book.jobs, `<b>${hud.esc(j.trait.bad)}</b>`, 'bad'); else once(d.kind, d.kind === 'hole' ? 'ตกหลุม รถสึกเพิ่ม หลุมอยู่ที่เดิมทุกวัน' : 'ลูกระนาด ชะลอก่อนขึ้น'); },
  ate(r) { snd.sfx('eat'); hud.toast(`<b>อิ่มแล้ว</b> แวะกินที่${hud.esc(r.name)} ${hud.baht(CFG.meal.price)}`, 'good'); }, fixed() { snd.sfx('fix'); warned.cond = warned.weak = false; hud.toast('ซ่อมเสร็จ รถกลับมาแรงเหมือนเดิม', 'good'); }
};
/* ตำรวจ: ใบแรกของวันแค่เตือน */
const POLICE = {
  flash() { const e = $('flash'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); snd.sfx('shutter'); },
  siren(k) { hud.toast(`${KIND[k]} สายตรวจเห็นแล้ว`, 'bad'); }, escaped() { hud.toast('<b>หลุดแล้ว</b> แต่ใจยังเต้นอยู่'); }, coffee() { snd.sfx('pick'); hud.toast('<b>ตำรวจเห็นว่าง่วง</b> ยื่นกาแฟให้หนึ่งแก้ว หายเหนื่อยขึ้น', 'good'); }, waved() { snd.sfx('ding'); hud.toast('ผ่านด่านได้ ขอบคุณที่ชะลอ'); },
  ticket(d) { snd.sfx('ticket'); hud.toast(d.amount ? `<b>ใบสั่ง ${hud.baht(d.amount)}</b> ${KIND[d.kind]}${d.fled ? ' แล้วยังหนีอีก' : ''}` : `<b>เตือนก่อน</b> ${KIND[d.kind]}${S.free ? '' : ' ใบต่อไปเสียเงินจริง'}`, 'bad'); }
};
/* เจอมุมลับ: จดลงสมุดทันที */
function found(f) {
  save.finds = [...S.finds.found]; save.hints = [...S.finds.hints]; keep(); gear(); snd.sfx('find'); const n = save.finds.length, all = S.finds.list.length, e = f.effect, line = `<b>เจอ${hud.esc(f.name)} ${n}/${all}</b><span>${hud.esc(f.text)}</span>`; if (S.job?.guest?.story) return hud.toast(line, 'good'); if (e.song) snd.sfx('song');
  if (e.dog) { view.critter('bark'); snd.sfx('bark'); return hud.toast(line, 'good'); } if (e.birds) { view.critter('birds'); snd.sfx('birds'); return hud.toast(line, 'good'); }
  stop(true); const ride = ['ขี่ต่อ', () => stop(false), true], shot = ['เก็บรูป 9:16', () => { stop(false); pic({ sub: f.name, label: 'เจอมุมลับแล้ว', big: `${n}/${all}`, good: true, rows: [['ย่าน', MAP.zones[S.roads.zone(f.x)].name], ['ได้มา', f.gain.length > 20 ? 'เรื่องไว้เล่า' : f.gain]] }); }];
  scr.box(`<p class="cap">เจอมุมลับ ${n}/${all}</p><h2>${hud.esc(f.name)}</h2><p>${hud.esc(f.text)}</p><p class="gain">${hud.esc(S.free && (e.luck || e.vip || e.coin || e.rest) ? 'จดลงสมุดแล้ว' : f.gain)}</p>${n === all ? '<p class="gain">ครบทุกที่แล้ว ได้หมวกทอง</p>' : ''}`, e.photo ? [ride, shot] : [ride]);
}
/* ตอนของลูกค้าประจำ: ถามหนึ่งข้อตอนส่งเสร็จ เกมหยุดรอ */
function ask(j) { const { who, ep } = j.guest, G = S; stop(true); setTimeout(() => { stop(true); scr.box(`<p class="who" style="--who:${who.color}"><b>${hud.esc(who.name)}</b> ${hud.esc(who.role)}</p><h2>${hud.esc(ep.title)}</h2><p>${hud.esc(ep.ask)}</p>`, ep.choices.map((c, i) => [c.text, () => { const r = G.answer(j, i); snd.sfx('cash'); scr.box(`<p class="who" style="--who:${who.color}"><b>${hud.esc(who.name)}</b></p><h2 class="reply">${hud.esc(r.reply)}</h2><p>ได้ทิป ${hud.baht(r.tip)}</p>`, [['ขับต่อ', () => stop(false), true]], 'talk'); }]), 'talk'); }, 500); }
function finish(b) {
  mode = 'done'; hud.offer(S); hud.talk(); snd.engine(0, false, false, 0); snd.siren(0); snd.sfx('end'); save.money += b.net; save.rating = S.rating; save.fatigue = Math.round(S.fatigue * .3); save.seen = S.seen; if (S.story) save.story = Story.copy(S.story); save.tank = Math.round(S.tank); save.cond = Math.round(S.cond); save.meal = Math.max(60, Math.round(S.meal)); save.days.push(b.net); save.goal = save.money; const day = save.day++, last = day % CFG.rentEvery === 0;
  if (last) { const pass = save.money >= CFG.rent, days = save.days.slice(-7), saved = !pass && Story.done(save.story) && !save.story.flags.mercy;   /* ส่งจดหมายครบแล้ว ห้องหลุดไม่ได้หนึ่งครั้ง */
    save.ending = { pass, saved, tale: save.story.n, before: save.money, left: save.money - CFG.rent, days, rating: save.rating, eps: Object.values(save.seen).reduce((a, n) => a + n, 0) }; if (pass) save.money -= CFG.rent; else if (saved) { save.money = 0; save.story.flags.mercy = true; } save.days = []; } keep();
  const h = S.hour, met = S.met, told = S.told, stars = S.rating; setTimeout(() => { $('hud').hidden = true; $('tired').hidden = true; demo(Math.min(h, 21), S.events); if (S.demo) mode = 'over'; scr.summary(day, b, { stars, met, told, next() { snd.sfx('tap'); last ? finale() : home(); }, shareIt: () => pic({ sub: `จบกะวันที่ ${day}`, label: 'วันนี้ได้เงินสุทธิ', big: hud.baht(b.net), good: b.net >= 0, rows: [['งานที่ส่ง', `${b.jobs} งาน`], ['เรตติ้ง', `${stars.toFixed(1)} ดาว`], ['โดนหักค่าคอม', hud.baht(b.commission)], ['ค่าใช้จ่ายบนถนน', hud.baht(b.fuel + b.toll + b.fine + b.repair + b.meal)]] }) }); }, 900);
}
function finale() { const e = save.ending; scr.ending(e, { go() { snd.sfx('tap'); if (e.pass || e.saved) { save.ending = null; keep(); } else restart(true); home(); }, shareIt: () => pic({ sub: 'ครบ 7 วันแล้ว', label: scr.verdict(e)[0], big: e.saved ? hud.baht(0) : hud.baht(e.left), good: e.pass || e.saved, rows: [['หาเงินได้', hud.baht(e.days.reduce((a, n) => a + n, 0))], ['ค่าห้อง', hud.baht(CFG.rent)], ['เรตติ้ง', `${e.rating.toFixed(1)} ดาว`], ['เรื่องลูกค้าประจำ', `${e.eps} จาก 9`]] }) }); }
function pic(d) { give(view.shot(S), d, t => hud.toast(t)).catch(() => hud.toast('บันทึกรูปไม่ได้ ลองแคปหน้าจอแทน')); }

const toll = () => { const b = $('toll'); b.textContent = S.useToll ? 'ใช้ทางยกระดับ' : 'เลี่ยงค่าผ่านทาง'; b.setAttribute('aria-pressed', S.useToll); }, flip = () => { S.useToll = save.useToll = !S.useToll; S.navT = 0; keep(); toll(); snd.sfx('tap'); };
const app = () => { const b = $('app'); b.textContent = S.app ? 'รับงานอยู่' : 'ปิดรับงาน'; b.setAttribute('aria-pressed', S.app); }, sound = () => [save.mute ? 'เปิดเสียง' : 'ปิดเสียง', () => { snd.mute(!save.mute); stop(false); }], angle = () => [save.view === 'high' ? 'มุมกล้อง: ใช้แบบหลังรถ' : 'มุมกล้อง: ใช้แบบมองสูง', () => { look(); stop(false); }], look = () => { save.view = save.view === 'high' ? 'near' : 'high'; keep(); };
function pause() { if (mode !== 'play' || paused) return; stop(true); resting = true; if (S.free) return scr.box(`<h2>พักก่อน</h2><p>เจอมุมลับแล้ว ${S.finds.found.size} จาก ${S.finds.list.length}</p>`, [['ขี่ต่อ', () => stop(false), true], ['สมุดบันทึก', () => scr.book(() => { scr.show(null); stop(false); })], angle(), sound(), ['กลับหน้าแรก', home]], 'wide'); scr.box(`<h2>พักก่อน</h2><p>วันนี้ทำไป ${S.book.jobs} งาน ถ้าออกไปหน้าแรกตอนนี้ กะนี้จะไม่นับ</p>`, [['ขับต่อ', () => stop(false), true], ['เลิกกะแล้วสรุปเงิน', () => { stop(false); S.end(); }], angle(), sound(), ['ออกไปหน้าแรก', home]], 'wide'); }
$('toll').onclick = flip; $('app').onclick = () => { snd.sfx('tap'); S.toggleApp(); }; $('pause').onclick = pause; onKey({ KeyE: () => S.accept(), Enter: () => S.accept(), KeyQ: () => S.decline(), KeyT: () => mode === 'play' && !S.free && flip(), KeyR: () => mode === 'play' && !S.free && S.toggleApp(), KeyC: () => mode === 'play' && look(), Escape: () => { if (!paused) pause(); else if (resting && mode === 'play') { snd.sfx('tap'); scr.show(null); stop(false); } } });   /* Esc อีกครั้งคือขี่ต่อ */
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') pause(); snd.quiet(true); } else snd.quiet(false); });

/* เดินเกมหนึ่งช่วงเวลา */
function advance(dt) {
  if (mode === 'garage') return; if (S.film) return S.idle(Math.min(dt, .04));
  if (S.demo) { S.t = S.hold; const n = Math.max(1, Math.ceil(dt / .034)); for (let i = 0; i < n; i++) { const g = S.target, p = bot(S.bike, S.nav?.pts, S.cars, true, .6, true); if (g && Math.hypot(g.x - S.bike.x, g.z - S.bike.z) < 5) { p.brake = S.bike.v > .2; p.gas = false; } S.fatigue = 0; S.step(dt / n, p); } return; }
  if (mode !== 'play' || paused) return; const p = read(), n = Math.max(1, Math.ceil(dt / .02)); for (let i = 0; i < n && !paused && mode === 'play'; i++) S.step(dt / n, p); snd.engine(S.bike.v, p.gas, true, S.sky.rain ? 1 : 0, S.rpm, S.g, Math.min(1, S.cars.list.filter(c => c.on && Math.abs(c.x - S.bike.x) + Math.abs(c.z - S.bike.z) < 34).length / 10));
  const b = S.bike, cop = S.law.cop; snd.siren(S.law.chasing ? Math.max(.15, 1 - Math.hypot(cop.bike.x - b.x, cop.bike.z - b.z) / 60) : 0); if (S.tank >= CFG.tank.low) warned.tank = false; else once('tank', 'น้ำมันใกล้หมด แวะปั๊มจุดส้มบนแผนที่'); if (S.cond < CFG.wear.bad) once('weak', 'รถใกล้พัง เครื่องสะดุดแล้ว แวะอู่จุดม่วง', 'bad'); else if (S.cond < CFG.wear.warn) once('cond', 'รถเริ่มรวน ซ่อมได้ที่อู่จุดม่วงบนแผนที่'); if (S.meal >= CFG.meal.low) warned.meal = false; else if (!S.free) once('meal', 'หิวแล้ว เหนื่อยเร็วขึ้น จุดเขียวมีของกิน');
  /* ไม่มีงาน: ลูกศรพาไปปั๊ม จุดพัก หรือมุมลับใกล้ตัวในโหมดขี่เล่น */
  if (!S.job && (restT -= dt) < 0) { restT = .5; const near = L => L.map(q => [Math.hypot(q.x - b.x, q.z - b.z), q]).sort((a, c) => a[0] - c[0])[0]?.[1], [say, to] = S.free ? ['', near(S.finds.marks(b))] : S.tank < CFG.tank.low ? ['ไปเติมที่ ', near(S.pumps)] : S.cond < CFG.wear.bad + 7 ? ['ไปซ่อมที่ ', near(S.garages)] : S.fatigue > CFG.fatigue.warn ? ['จุดพัก ', near(S.jobs.rest)] : S.meal < CFG.meal.low ? ['กินข้าวที่ ', near(S.jobs.rest)] : []; S.aid = to ? { say, to: S.free ? { name: 'มีอะไรบางอย่างแถวนี้' } : to } : null; if (to) { S.nav = S.roads.route(S.here(), to, { toll: S.useToll || S.free }); S.navT = 1; } }
  if (chat && (chat.t -= dt) <= 0) { const L = chat.g.ep.lines; if (chat.i < L.length) { hud.talk(chat.g.who.name, L[chat.i++], chat.g.who.color); chat.t = 6.5; } else { hud.talk(); chat = null; } }
}
let was = performance.now(), T = []; function loop(now) { requestAnimationFrame(loop); const ms = now - was; was = now; if (document.hidden) return; const dt = Math.max(0, Math.min(.1, ms / 1000)); /* เฟรมแรกอาจได้เวลาก่อนโค้ดเริ่ม */ advance(dt); draw(dt, now); T.push(ms); if (T.length >= 90) { pace(T.sort((a, b) => a - b)[45]); T = []; } }
function draw(dt, now) { if (view.frame(S, dt, mode)) setTimeout(() => snd.sfx('thunder'), 500); if (mode === 'play') hud.update(S, view.heading(S), now); }
if (clip) { document.body.classList.add('clip'); demo(+Q.get('hour') || 20, today()); scr.show(null); canvas.addEventListener('click', () => { location.search = ''; }); } else home();
loadRest().then(() => view.dress(save.look));   // ตัวถังแบบอื่นมาถึงแล้ว ถ้ากำลังลองอยู่ในหน้าแต่งรถให้เปลี่ยนเป็นของจริง
if (import.meta.env.DEV) window.T = { core, makeBike, models, Clay, get S() { return S; }, view, hud, scr, save, bot, advance, draw, play, finish, finale, home, paper, EVENTS, CFG, stopLoop: () => { loop = () => {}; }, get paused() { return paused; } };
if (!Q.has('still')) requestAnimationFrame(loop);

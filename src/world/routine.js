/* กิจวัตรของคนในเมือง: ใครอยู่ตรงไหน กี่โมง ทำอะไรต่อกันไป
   ตอนสร้างเมือง ไฟล์อื่นเรียก scene() stall() loiter() จองที่ไว้ครั้งเดียว ตอนเล่น makeRoutine() ส่งคนขึ้นเวทีเฉพาะที่อยู่ใกล้ผู้เล่น
   กิจวัตรหนึ่งแบบ = ฟังก์ชันใน RUN: สั่งท่าด้วย act() แล้ว yield วินาทีที่จะทำ หรือ yield { x, z, v } ให้เดินไป  จบแล้ววนใหม่ */
import { THREE, sight, near, seeded, clamp, wrap } from './core.js';
import { STORY } from '../game/story.js';
import { ready, makeFolk, dressed, speedOf, HS } from './folk.js';
export { ready };
export const POSTS = [];   /* ที่จองไว้ทั้งเมือง */
const STALLS = [], WALLS = [], PI = Math.PI;
const at = (f, a, b) => { const c = Math.cos(f.yaw || 0), s = Math.sin(f.yaw || 0); return [f.x + a * c + b * s, f.z - a * s + b * c]; };
/* บอกว่ามีของขวางบนทางเท้า คนเดินจะเลี่ยง */
export const wall = (x, z, r = .3) => WALLS.push([x, z, r]);

/* ---- จองที่: f = กรอบ { x, y, z, yaw } หน้าไปทาง +z ถนนอยู่ข้างหน้า ตึกอยู่ข้างหลัง
   L = [[กิจวัตร, a, b, หันเพิ่ม, { y ความสูงพื้น, who, seat ความสูงที่นั่ง }], ...] คนในฉากเดียวกันคุยกันได้
   คืน null ถ้าไม่มีโมเดลคนชุดนี้ ผู้เรียกวาดคนแบบเดิมแทน ---- */
export function scene(f, L, o = {}) {
  if (!ready()) return null; const { into = POSTS, solid = false, ...more } = o, sc = { list: [], seed: Math.abs(Math.round(f.x * 13 + f.z * 7)) % 997, zone: 'siam', ...more };
  for (const [act, a, b, turn = 0, q = {}] of L) { const [x, z] = at(f, a, b), p = { act, x, z, y: (f.y || 0) + (q.seat ? q.seat - SEAT : q.y ?? .1), yaw: (f.yaw || 0) + turn, bx: -Math.sin(f.yaw || 0), bz: -Math.cos(f.yaw || 0), sc, i: sc.list.length, seed: 1 + Math.abs(Math.round(x * 31 + z * 17)) % 9973, a: null, ...q }; const r = seeded(p.seed * 7 + 3); r(); r(); p.thr = r(); p.umb = r() < .5; sc.list.push(p); into.push(p); if (solid) wall(x, z, .36); }
  return sc;
}
const SEAT = .385 * HS;   // ท่านั่งปั้นไว้กับเก้าอี้สูงเท่านี้
/* แผงลอย: คนขายยืนหลังรถเข็น คนกินนั่งข้างๆ */
export function stall(x, z, yaw, { grill = false, big = false, id = null, zone = 'siam', seats = true } = {}) {
  const f = { x, y: 0, z, yaw }, q = { x, z, yaw, grill, big, id, f, q: null }; STALLS.push(q); for (const a of [-1.05, -.35, .35, 1.05]) { const [u, v] = at(f, a * (big ? 1.18 : 1), 0); wall(u, v, .5); }
  scene(f, [['vendor', .1, big ? -1.02 : -.88, 0, { stall: q }], ...(big ? [['eater', -1.9, .3, .5, { seat: .63 }], ['eater', -2.45, -.35, .9, { seat: .63 }], ['queue', 2.35, .62, -1.9], ['queue', 3.15, .5, -1.75]] : seats ? [['eater', 1.6, 0, -.5, { seat: .63 }]] : [])], { zone, stall: q }); return q;
}
/* คนที่อยู่เฉยๆ ริมทาง: k = ตัวสุ่ม 0-1 เลือกฉาก f = กรอบที่ขอบถนน  put(a, b) = วางเก้าอี้ คืนตำแหน่งที่ใช้ */
export function loiter(f, k, { soi, zone, stool, ok }) {
  if (!ready()) return null; const y = .1, S = (...L) => { if (!L.every(([, a, b]) => ok(...at(f, a, b)))) return []; scene(f, L, { zone, solid: !soi }); return L.map(([, a, b]) => at(f, a, b)); };
  if (soi) {
    const seat = (a, b) => { const [u, v] = at(f, a, b); if (ok(u, v)) stool(u, v); }, sit = { seat: .59 };
    if (k < .28) { seat(0, -1.45); return S(['gran', 0, -1.45, 0, sit]); } if (k < .46) { seat(0, -1.45); return S(['paper', 0, -1.45, 0, sit]); } if (k < .64) { seat(-.55, -1.5); seat(.55, -1.45); return S(['sitchat', -.55, -1.5, .6, sit], ['sitchat', .55, -1.45, -.6, sit]); }
    return k < .8 ? S(['chat', -.5, -.85, PI / 2, { y }], ['chat', .5, -.85, -PI / 2, { y }]) : k < .9 ? S(['sweep', 0, -1.2, 0, { y: .08 }]) : S(['caller', 0, -.8, 0, { y }]);
  }
  if (zone === 'yaowarat' && k < .16) return S(['tourA', -1.15, -2.2, PI / 2, { y }], ['tourB', 1.15, -2.2, -PI / 2, { y }]);
  if (k < .3) return S(['chat', -.5, -2.3, PI / 2, { y }], ['chat', .5, -2.3, -PI / 2, { y }]); if (k < .4) return S(['chat', -.55, -2.55, 1.2, { y }], ['chat', .55, -2.55, -1.2, { y }], ['chat', 0, -1.75, PI, { y }]);
  if (k < .62) return S(['wait', 0, -1.15, 0, { y }]); if (k < .7) return S(['wait', -.6, -1.15, .1, { y }], ['wait', .7, -1.3, -.15, { y }]); if (k < .8) return S(['browse', 0, -2.75, PI, { y }]); if (k < .87) return S(['caller', 0, -2.4, 0, { y }]); return S(['keeper', 0, -3, 0, { y }]);
}

/* ---- ใคร กี่โมง: span(เริ่มมา, เต็ม, เริ่มซา, หมด) ---- */
const span = (a, b, c, d) => h => clamp(Math.min((h - a) / (b - a), (d - h) / (d - c)), 0, 1), all = v => () => v;
const busy = h => clamp(Math.min(.5 + (h - 14) * .15, 1.5 - (h - 18.5) * .28), .45, 1);
const LOCAL = ['casual_f', 'casual_m', 'uncle2', 'auntie2', 'capman', 'masked', 'dress', 'teen'], WORK = ['office_f', 'office_m', 'office_f2', 'office_m', 'masked'], STUD = ['student', 'student_m', 'teen', 'student'], TOUR = ['tourist_f', 'tourist_m'], ELDER = ['granny', 'uncle', 'auntie2', 'uncle2'];
/* คนทั่วไปตามย่านและเวลา [ตัวละคร, น้ำหนัก, ช่วงเวลา] */
const MIX = { yaowarat: [[TOUR, 3, span(13, 15, 21, 23)], [ELDER, 3, span(12, 14, 18.5, 21)], [LOCAL, 4, all(1)], [WORK, .8, span(16, 17, 19, 21)]], siam: [[STUD, 4, span(13, 14, 18, 20)], [LOCAL, 4, all(1)], [TOUR, 1, all(1)], [WORK, 1.6, span(16, 17, 20, 22)]], sukhumvit: [[WORK, 6, span(15.5, 17, 20, 22)], [LOCAL, 3, all(1)], [['sport'], 1, span(16, 17, 20, 21)], [TOUR, 1.4, all(1)], [ELDER, .8, span(12, 14, 17, 19)]] };
const crowd = (zone, h, r) => { const L = MIX[zone] || MIX.siam, w = L.map(([, k, t]) => k * t(h)); let v = r() * w.reduce((a, b) => a + b, 0), i = 0; while (i < L.length - 1 && (v -= w[i]) > 0) i++; const W = L[i][0]; return W[Math.floor(r() * W.length)]; };
const of = (...L) => (p, h, r) => L[Math.floor(r() * L.length)], mix = (p, h, r) => crowd(p.sc.zone, h, r);
/* on(h) = โอกาสที่จะมีคนอยู่ตรงนั้น, who = เลือกตัวละคร, near = มีเก้าอี้หรือรถเข็นที่เห็นเฉพาะตอนใกล้, dry = มีหลังคา, fair = ฝนตกแล้วเลิก, home = คนเดิมทุกวัน */
const ACT = {
  vendor: { on: all(1), who: (p, h, r) => (p.stall.grill ? ['cook', 'uncle', 'auntie', 'farmer'] : ['auntie', 'farmer', 'cook', 'auntie'])[Math.floor(r() * 4)], near: 1, dry: 1, home: 1 }, eater: { on: h => .35 + .6 * busy(h), who: mix, near: 1, dry: 1 }, diner: { on: h => .25 + .65 * span(15, 18, 20.5, 23)(h), who: mix, near: 1 }, queue: { on: h => .2 + .6 * span(15.5, 17.5, 20, 22.5)(h), who: mix, near: 1 },
  gran: { on: h => .9 * span(11, 13, 18, 20.5)(h), who: of('granny', 'auntie2', 'granny'), near: 1, home: 1 }, paper: { on: h => .85 * span(11, 13, 18.5, 21)(h), who: of('uncle', 'uncle2'), near: 1, home: 1 }, sitchat: { on: h => .3 + .7 * span(14, 16, 20, 22)(h), who: of(...ELDER, 'capman', 'casual_f'), near: 1, home: 1 },
  chat: { on: h => .25 + .75 * busy(h), who: mix, pair: 1 }, wait: { on: h => .15 + .85 * span(15, 17, 19.5, 22)(h), who: mix }, browse: { on: h => .3 + .6 * busy(h), who: mix }, caller: { on: h => .3 + .5 * busy(h), who: mix }, tourA: { on: span(13, 15, 21, 23), who: of(...TOUR), pair: 1 }, tourB: { on: span(13, 15, 21, 23), who: of(...TOUR), pair: 1 },
  keeper: { on: all(.92), who: of('uncle2', 'auntie', 'auntie2', 'cook', 'uncle', 'casual_f'), home: 1 }, sweep: { on: h => .35 + .5 * span(19, 20.5, 23, 24)(h), who: of('auntie2', 'uncle2', 'auntie'), home: 1 },
  stand: { on: h => .35 + .6 * busy(h), who: mix, dry: 1 }, bench: { on: h => .2 + .6 * span(15, 17, 20, 22.5)(h), who: mix, near: 1 }, bus: { on: h => .4 + .6 * busy(h), who: mix, near: 1, dry: 1 }, feed: { on: span(12, 13, 18.5, 20), who: of('granny', 'uncle2'), near: 1, home: 1 }, rider: { on: all(.85), who: of('win'), near: 1, dry: 1, home: 1 }, stuck: { on: all(1), who: of(...WORK), dry: 1, open: 1 }, perch: { on: h => .3 + .6 * span(16, 18, 21, 23)(h), who: of('casual_m', 'casual_f', 'uncle2', 'masked'), dry: 1, open: 1, home: 1 }, warm: { on: h => .5 + .4 * busy(h), who: of('sport'), home: 1 }, rest: { on: h => .3 + .4 * busy(h), who: of('uncle', 'uncle2', 'capman', 'auntie2'), near: 1, dry: 1 },
  chess: { on: all(1), who: of('uncle', 'uncle2'), near: 1, dry: 1, home: 1 }, watch: { on: h => .4 + .5 * busy(h), who: of('uncle2', 'capman', 'casual_m', 'auntie2'), near: 1 }, claw: { on: h => .5 + .5 * busy(h), who: of('teen', 'casual_f', 'student'), near: 1 }, clawpal: { on: h => .3 + .6 * busy(h), who: of('student_m', 'casual_m', 'dress'), near: 1 },
  guitar: { on: span(14, 16, 22, 24), who: all('capman'), near: 1, home: 1 }, sing: { on: span(16, 17, 22, 24), who: all('dress'), near: 1, home: 1 }, drum: { on: span(16, 17, 22, 24), who: all('teen'), near: 1, home: 1 }, fan: { on: span(17, 18, 21.5, 23), who: mix, near: 1 },
  mech: { on: all(1), who: all('mech'), near: 1, dry: 1, home: 1 }, pump: { on: all(1), who: all('mech'), near: 1, dry: 1, home: 1 }, officer: { on: all(1), who: all('officer'), dry: 1, home: 1 }, owner: { on: all(1), who: of('casual_m', 'office_m', 'casual_f'), dry: 1 },
  star: { on: span(17.5, 18, 22.5, 24), who: all('dress'), home: 1, open: 1, dry: 1 }, strum: { on: span(17.5, 18, 22.5, 24), who: all('teen'), home: 1, open: 1, dry: 1 }, cheer: { on: h => .3 + .7 * span(16.5, 18, 22, 24)(h), who: of('teen', 'casual_f', 'dress', 'student', 'casual_m', 'masked'), open: 1 },
  coach: { on: span(15.9, 16.2, 19.4, 19.6), who: all('sport'), home: 1, open: 1, fair: 1 }, aero: { on: h => .9 * span(15.8, 16.6, 19.2, 19.6)(h), who: of('auntie2', 'sport', 'casual_f', 'uncle2', 'auntie2'), open: 1, fair: 1 }, kick: { on: h => h < 20.6 ? 1 : 0, who: of('sport', 'capman', 'teen', 'casual_m'), open: 1, fair: 1 }
};

/* ---- คำสั่งในกิจวัตร ---- */
const R = (p, a, b) => a + p.r() * (b - a), pick = (p, ...L) => L[Math.floor(p.r() * L.length)], sits = c => c.startsWith('sit') || c === 'drum';
function act(p, clip, held = [], { fade, rate, over = null } = {}) { const a = p.a; a.play(clip, { fade: fade ?? (sits(clip) !== sits(a.clip) ? .65 : .4), rate: rate ?? .93 + p.r() * .14 }); p.held = [].concat(held); p.over = over; a.talk = 0; }
/* ใครกำลังพูด: ผลัดกันทุกราว 5 วินาที คนในฉากเห็นตรงกันโดยไม่ต้องส่งข่าว */
const turnOf = (sc, t) => { const L = sc.list.filter(q => q.a && !q.go), n = Math.floor((t + sc.seed) / (3.6 + sc.seed % 7 * .5)); return L.length > 1 ? { n, who: L[(n * 7 + (n >> 2)) % L.length], L } : null; };
function* talk(p, secs, sit = false) { const until = p.w.t + secs; while (p.w.t < until) { const T = turnOf(p.sc, p.w.t); if (!T) break; const me = T.who === p, o = me ? T.L[(T.L.indexOf(p) + 1) % T.L.length] : T.who; p.eye = o.a; act(p, me ? sit ? 'sit_talk' : 'talk' : sit ? 'sit' : 'listen'); p.a.talk = me ? 1 : 0; do yield .25; while (p.w.t < until && turnOf(p.sc, p.w.t)?.n === T.n); } p.eye = null; p.a.talk = 0; }
const chatty = p => p.sc.list.filter(q => q.a && !q.go).length > 1;
const RUN = {
  *vendor(p) {
    const q = p.stall, W = q.grill ? ['grill', 'tongs'] : pick(p, ['cook', 'spat'], ['serve', ['ladle', 'bowl']], ['chop', 'knife']), guest = () => q.q?.guest?.act === 'shop' ? q.q.guest : null; p.alert = () => guest() || p.w.order(q); act(p, ...W);
    for (;;) { const c = guest(); if (p.w.order(q) || c) { p.alert = null; yield* p.w.order(q) ? hand(p, q, W) : sell(p, c, W); p.alert = () => guest() || p.w.order(q); }
      const k = p.r(); if (k < .6) { act(p, ...W); yield R(p, 6, 13); } else if (k < .78) { act(p, 'counter'); yield R(p, 4, 8); } else if (k < .88) { act(p, 'counter', [], { over: 'o_wipe' }); yield 3.1; p.over = null; yield 1; } else { act(p, 'fan', 'fan'); yield R(p, 4, 8); } }
  },
  *eater(p) { const k = p.r(); if (chatty(p) && k < .35) yield* talk(p, R(p, 8, 16), true); else if (k < .75) { act(p, 'sit_eat', ['chop', 'bowl']); yield R(p, 12, 24); } else { act(p, 'sit_phone', 'phone'); yield R(p, 6, 12); } },
  *diner(p) { yield* RUN.eater(p); },
  *queue(p) { if (p.r() < .5) { act(p, 'phone', 'phone'); yield R(p, 6, 12); } else { act(p, pick(p, 'wait', 'cross', 'listen')); yield R(p, 5, 10); } },
  *gran(p) { const k = p.r(), hot = p.w.h < 17; if (k < (hot ? .5 : .25)) { act(p, 'sit_fan', 'fan'); yield R(p, 7, 14); } else if (k < (hot ? .75 : .35)) { act(p, 'sit_doze'); yield R(p, 12, 22); } else { act(p, 'sit'); yield R(p, 6, 12); } },
  *paper(p) { const k = p.r(); if (k < .6) { act(p, 'sit_paper', 'paper'); yield R(p, 12, 24); } else if (k < .8) { act(p, 'sit_doze'); yield R(p, 9, 16); } else if (k < .9) { act(p, 'sit_fan', 'fan'); yield R(p, 6, 10); } else { act(p, 'sit'); yield R(p, 5, 9); } },
  *sitchat(p) { if (chatty(p) && p.r() < .75) yield* talk(p, R(p, 14, 26), true); else { act(p, ...pick(p, ['sit'], ['sit_fan', 'fan'], ['sit_phone', 'phone'])); yield R(p, 6, 11); } },
  *chat(p) { if (chatty(p)) yield* talk(p, 40); else { act(p, 'phone', 'phone'); yield R(p, 7, 14); act(p, 'wait'); yield R(p, 4, 7); } },
  *wait(p) { act(p, 'wait'); yield R(p, 5, 10); act(p, 'phone', 'phone'); yield R(p, 7, 14); const k = p.r(); if (k < .4) { act(p, 'cross'); yield R(p, 5, 9); } else if (k < .6) { act(p, 'call', 'phone'); p.a.talk = .8; yield R(p, 7, 12); } },
  *stand(p) { yield* chatty(p) && p.r() < .7 ? talk(p, R(p, 12, 24)) : RUN.wait(p); },
  *browse(p) { act(p, 'browse'); yield R(p, 7, 12); if (p.r() < .3) { act(p, 'photo', 'phone'); yield 5; } p.side = -(p.side || 1); const c = Math.cos(p.yaw), s = Math.sin(p.yaw), d = p.side * R(p, .5, 1.1); yield { x: p.x + c * d, z: p.z - s * d, v: 1.1, face: p.yaw }; },
  *caller(p) { act(p, 'call', 'phone'); p.a.talk = .8; yield R(p, 5, 9); p.side = -(p.side || 1); const f = p.yaw + PI / 2, d = p.side * R(p, .9, 1.7); yield { x: p.x + Math.sin(f) * d, z: p.z + Math.cos(f) * d, v: 1, held: 'phone', over: 'o_call', face: p.yaw + p.side * .8 }; },
  *tourA(p) { const o = p.sc.list[1 - p.i]; if (!o.a) return yield* RUN.wait(p); const n = Math.floor((p.w.t + p.sc.seed) / 15) + p.i, shoot = n % 2; p.eye = o.a; if (shoot) { act(p, 'photo', pick(p, 'camera', 'phone')); yield R(p, 6, 8); act(p, 'phone', 'phone'); p.eye = null; } else { act(p, pick(p, 'hip', 'hail', 'cross')); yield R(p, 6, 8); act(p, 'talk'); p.a.talk = 1; } do yield .3; while (Math.floor((p.w.t + p.sc.seed) / 15) + p.i === n); p.eye = null; },
  *tourB(p) { yield* RUN.tourA(p); },
  *keeper(p) { const h = p.w.h, k = p.r(); if (h > 20.3 && k < .7) return yield* RUN.sweep(p); if (h < 16.5 && k < .45) { act(p, 'fan', 'fan'); yield R(p, 7, 13); } else { act(p, ...pick(p, ['cross'], ['hip'], ['wait'], ['phone', 'phone'], ['idle'])); yield R(p, 6, 12); } if (p.r() < .18) { act(p, 'stretch'); yield 4.2; } },
  *sweep(p) { act(p, 'sweep', 'broom'); yield R(p, 6, 10); p.side = p.side > 1 ? -1.6 : (p.side || 0) + 1; const c = Math.cos(p.yaw), s = Math.sin(p.yaw); yield { x: p.x + c * p.side * .9, z: p.z - s * p.side * .9, v: 1, held: 'broom', face: p.yaw }; if (p.r() < .3) { act(p, 'hip'); yield 3; } },
  *bench(p) { const k = p.r(); if (chatty(p) && k < .7) return yield* talk(p, R(p, 14, 28), true); act(p, ...(k < .5 ? ['sit_phone', 'phone'] : k < .85 ? ['sit'] : ['sit_doze'])); yield R(p, 8, 16); },
  *bus(p) { const k = p.r(), s = !!p.seat; if (chatty(p) && k < .25) return yield* talk(p, R(p, 8, 14), s); act(p, ...(s ? k < .65 ? ['sit_phone', 'phone'] : k < .9 ? ['sit'] : ['sit_doze'] : k < .6 ? ['wait'] : ['phone', 'phone'])); yield R(p, 6, 13); },
  *feed(p) { act(p, 'sit_feed'); yield R(p, 12, 22); act(p, 'sit'); yield R(p, 4, 7); },
  *rider(p) { const k = p.r(); if (chatty(p) && k < .5) return yield* talk(p, R(p, 12, 22), true); act(p, ...(k < .75 ? ['sit_phone', 'phone'] : k < .9 ? ['sit_doze'] : ['sit_fan', 'fan'])); yield R(p, 8, 15); }, *rest(p) { yield* RUN.rider(p); },
  *stuck(p) { act(p, ...pick(p, ['phone', 'phone'], ['cross'], ['call', 'phone'], ['wait'], ['hail'])); if (p.a.clip === 'call') p.a.talk = .9; yield R(p, 6, 12); }, *perch(p) { act(p, ...pick(p, ['phone', 'phone'], ['wait'], ['cross'], ['call', 'phone'])); yield R(p, 8, 16); if (p.r() < .2) { act(p, 'stretch'); yield 4.2; } },
  *warm(p) { act(p, 'stretch'); yield 4.2; if (p.r() < .5) { act(p, 'aero', [], { rate: 1 }); yield R(p, 8, 14); } act(p, ...pick(p, ['hip'], ['phone', 'phone'])); yield R(p, 6, 12); },
  *chess(p) { act(p, 'sit_chess'); p.eye = null; yield R(p, 16, 30); if (p.r() < .4) { act(p, 'sit_talk'); p.a.talk = 1; yield 4; } },
  *watch(p) { act(p, pick(p, 'listen', 'cross', 'listen')); yield R(p, 9, 16); },
  *claw(p) { act(p, 'counter'); yield R(p, 9, 15); if (p.r() < .4) { p.sc.win = p.w.t; act(p, 'cheer'); yield 2.4; } else { act(p, 'hip'); yield 2.6; } },
  *clawpal(p) { if (p.w.t - (p.sc.win ?? -9) < 1) { act(p, 'cheer'); yield 2.6; } act(p, 'listen'); p.alert = () => p.w.t - (p.sc.win ?? -9) < .5 && p.a.clip !== 'cheer'; yield R(p, 6, 12); },
  *guitar(p) { act(p, 'guitar', 'guitar', { rate: 1 }); yield 30; }, *sing(p) { act(p, 'sing', 'mic', { rate: 1 }); p.a.talk = 1; yield R(p, 15, 25); p.a.talk = 0; act(p, 'idle', 'mic'); yield 3.5; }, *drum(p) { act(p, 'drum', 'sticks', { rate: 1 }); yield 30; }, *star(p) { yield* RUN.sing(p); }, *strum(p) { yield* RUN.guitar(p); },
  *fan(p) { act(p, ...pick(p, ['listen'], ['cheer'], ['photo', 'phone'], ['cross'])); yield R(p, 6, 13); },
  *mech(p) { act(p, 'fix', 'wrench'); p.alert = () => p.garage && p.w.fixing(p); yield R(p, 12, 22); if (p.alert?.()) { p.alert = null; return yield* repair(p); } p.alert = null; act(p, 'cross'); yield R(p, 3, 6); },
  *pump(p) { act(p, ...pick(p, ['cross'], ['wait'], ['phone', 'phone'], ['hip'])); p.alert = () => p.w.filling(p); yield R(p, 6, 12); if (p.alert()) { p.alert = null; yield* fill(p); } },
  *officer(p) { act(p, 'guard', 'wand'); yield 20; }, *owner(p) { act(p, 'call', 'phone'); p.a.talk = .9; yield R(p, 9, 16); act(p, 'hip'); yield R(p, 4, 8); act(p, 'phone', 'phone'); yield R(p, 5, 9); },
  *cheer(p) { if (p.w.h > 17.9) { act(p, ...pick(p, ['cheer'], ['cheer'], ['cheer'], ['photo', 'phone'], ['listen'])); yield R(p, 8, 16); } else if (chatty(p) && p.r() < .5) yield* talk(p, R(p, 10, 18)); else { act(p, ...pick(p, ['phone', 'phone'], ['wait'], ['cross'])); yield R(p, 7, 14); } },
  *coach(p) { act(p, 'aero', [], { rate: 1 }); p.beat = 0; yield 30; }, *aero(p) { act(p, 'aero', [], { rate: 1 }); p.beat = .05 + p.thr * .22; yield 30; }, *kick(p) { act(p, 'ready'); yield 60; }, *stay(p) { act(p, pick(p, 'wait', 'cross')); yield R(p, 6, 11); }
};
/* ขายให้คนเดินถนนที่แวะมา (จังหวะตรงกับ people.js: 3.4 วินาทีแรกสั่ง 2.5 วินาทีสุดท้ายรับของ) */
function* sell(p, c, W) { const on = () => c.act === 'shop'; p.eye = c; act(p, 'counter'); while (on() && c.t < 3.4) yield .2; p.eye = null; act(p, ...W); while (on() && c.t < c.hold - 2.5) yield .2; if (on()) { p.eye = c; act(p, 'give', 'bag', { rate: 1, fade: .25 }); yield 1.25; p.held = []; yield 1.15; } p.eye = null; }
/* งานส่งอาหารของผู้เล่น: ทำให้เสร็จ แล้วเดินอ้อมรถเข็นเอาถุงมาให้ถึงรถ */
function* hand(p, q, W) {
  const S = p.w.S, j = S.job, b = S.bike, side = q.big ? 1 : -1, go = (a, c, o) => { const [x, z] = at(q.f, a, c); return { x, z, v: 2.3, ...o }; }, bag = { held: 'bag', over: 'o_bag' }, P = [go(1.98 * side, -.7), go(1.98 * side, 1.05)], left = () => j.need - j.load; p.eye = b; act(p, ...W);
  /* ออกเดินให้ถึงรถพอดีกับที่ของพร้อม รถจอดไกลก็เดินเร็วขึ้น */
  const far = () => { let x = p.a.x, z = p.a.z, d = 0; for (const t of [...P, p.w.beside(b, p.a, 1.15)]) { d += Math.hypot(t.x - x, t.z - z); x = t.x; z = t.z; } return d; }; while (S.job === j && j.stage === 'pick' && left() > far() / 2.5 + .9) yield .1; if (S.job !== j) return p.eye = null;
  bag.v = Math.min(3.3, Math.max(2.1, far() / Math.max(.4, left() - .8))); for (const t of P) yield { ...t, ...bag }; const t = p.w.beside(b, p.a, 1.15); if (Math.hypot(t.x - p.a.x, t.z - p.a.z) < 10) { yield { ...t, ...bag }; act(p, 'give', 'bag', { rate: 1, fade: .2 }); yield 1.2; p.held = []; yield 1.1; act(p, 'wai', [], { rate: 1 }); yield 2.2; }
  p.eye = null; while (S.job === j && j.stage === 'pick') yield .3; yield go(1.98 * side, 1.05); yield go(1.98 * side, -.7); yield { x: p.x, z: p.z, v: 1.8, face: p.yaw };
}
/* ช่างเดินมาซ่อมรถให้ถึงที่ เสร็จแล้วกลับเข้าอู่ */
function* repair(p) { const S = p.w.S, t = p.w.beside(S.bike, p.a, .95); p.eye = null; yield { ...t, v: 2.7, held: 'wrench' }; act(p, 'fix', 'wrench'); while (S.fixing) yield .2; act(p, 'wai', [], { rate: 1 }); p.eye = S.bike; yield 2.3; p.eye = null; yield { x: p.x, z: p.z, v: 1.6, held: 'wrench', face: p.yaw }; }
function* fill(p) { const S = p.w.S, t = p.w.beside(S.bike, p.a, .95); yield { ...t, v: 2.7 }; act(p, 'counter'); while (S.filling) yield .2; act(p, 'wai', [], { rate: 1 }); p.eye = S.bike; yield 2.3; p.eye = null; yield { x: p.x, z: p.z, v: 1.6, face: p.yaw }; }
/* ฝนตก: มีร่มก็กางร่ม ไม่มีก็วิ่งเข้าชายคา */
function* shelter(p) { const sit = !!p.seat; if (ACT[p.act].open || p.open || p.umb) { act(p, sit ? 'sit' : p.act === 'cheer' ? 'idle' : 'wait', 'umbrella', { over: 'o_umb' }); for (;;) yield 9; } const d = p.room ?? 1.3; yield { x: p.x + p.bx * d, z: p.z + p.bz * d, v: 3, clip: 'run', over: 'o_cover', face: p.yaw + PI * (p.act === 'browse') }; for (;;) { act(p, pick(p, 'cross', 'wait')); yield R(p, 5, 9); } }

/* ---- ลูกค้าของผู้เล่น: ยืนดูมือถือที่ขอบทาง เห็นเราก็โบก เดินมาขึ้นซ้อน ถึงแล้วลงไหว้แล้วเดินจากไป  คนรับของก็คนเดียวกัน แค่ไม่ได้ขึ้นรถ ---- */
const played = c => dressed(c.who, c.seed, c.wear);   // ตัวละครในเนื้อเรื่องแต่งตัวเหมือนเดิมทุกครั้ง
const SKIRT = ['office_f', 'student', 'dress', 'granny', 'auntie', 'tourist_f'], REG = { tim: 'auntie', mai: 'office_f', tong: 'capman' };
const GUEST = { gold: ['auntie2', 'uncle2'], hostel: TOUR, herb: ['uncle2', 'granny'], pier: TOUR, mall: ['dress', 'casual_f', 'teen'], tutor: STUD, cat: ['student', 'masked', 'teen'], hall: ['teen', 'dress', 'casual_f'], campus: STUD, office: WORK, condo: ['masked', 'casual_m', 'dress'], gym: ['sport'], hospital: ['granny', 'uncle2', 'auntie2'], mansion: ['casual_m', 'capman', 'casual_f'] };
/* ฉากคุยของเนื้อเรื่อง (S.film มาจาก main.js): ยืนคุยอยู่กับที่จนจบบท พูดเมื่อเป็นบทของตัวเอง */
function* film(p, j) { const f = () => { const f = p.w.S.film; return f && f.job === j ? f : null; }; while (f()) { const { me, clip, voice } = f(), c = clip || (me && !voice ? 'talk' : 'listen'); if (p.a.clip !== c) act(p, c, c === 'call' ? 'phone' : []); p.a.talk = me && !voice ? 1 : 0; p.eye = c === 'call' ? null : p.w.S.bike; yield .1; } p.a.talk = 0; }
function* lead(p) { const b = p.w.S.bike; p.face = Math.atan2(b.x - p.a.x, b.z - p.a.z); yield* film(p, null); for (;;) { act(p, 'wait'); yield 9; } }
function* fare(p) {
  const w = p.w, S = w.S, b = S.bike, j = p.job, ride = j.type === 'person', stage = j.stage, on = () => S.job === j && j.stage === stage, far = () => Math.hypot(p.a.x - b.x, p.a.z - b.z), idle = () => S.sky.rain ? act(p, 'wait', 'umbrella', { over: 'o_umb' }) : act(p, ...pick(p, ['phone', 'phone'], ['phone', 'phone'], ['wait']));
  if (p.door) yield { x: p.x, z: p.z, v: 1.7, face: p.yaw }; const wait = () => on() && !(ride && stage === 'trip'); p.alert = () => !wait() || far() < 34; while (wait() && far() >= 34) { idle(); yield R(p, 6, 11); } p.alert = null; p.eye = b;
  while (wait()) {
    if (j.near && Math.abs(b.v) < 4.5) { const t = w.beside(b, p.a, ride ? .95 : 1.1); if (Math.hypot(t.x - p.a.x, t.z - p.a.z) > .3) { yield { ...t, v: 2.8, max: .25 }; continue; } p.face = t.face; if (p.a.clip !== 'idle') act(p, 'idle'); yield .1; continue; }
    if (p.a.clip !== 'hail') act(p, 'hail', [], { rate: 1.1 }); p.face = Math.atan2(b.x - p.a.x, b.z - p.a.z); yield .15;
  }
  if (j.guest?.story && stage === 'pick') { if (ride) yield* film(p, j); else { act(p, 'give', 'bag', { rate: 1, fade: .2 }); yield 1.2; p.held = []; yield 1; yield* film(p, j); act(p, 'wai', [], { rate: 1 }); yield 2.3; p.leaving = true; for (;;) { act(p, 'wait'); yield 9; } } }
  if (S.job === j && ride) {
    const side = SKIRT.includes(p.look.who); p.eye = null; w.stage.cast(p.a, { ...p.look, who: p.look.who + '+' }); act(p, side ? 'ride_side' : 'ride', [], { fade: .45 }); p.seat = { k: stage === 'trip' ? 1 : 0, to: 1, side, x: p.a.x, z: p.a.z, yaw: p.a.yaw }; const chat = j.trait?.id === 'chat' || j.guest;
    while (S.job === j) { yield .4; p.a.talk = chat && Math.sin(w.t * .9) > -.2 ? 1 : 0; } p.a.talk = 0;
    const t = w.beside(b, w.kerb(b), 1.15); Object.assign(p.seat, { to: 0, x: t.x, z: t.z, yaw: t.face }); act(p, 'idle', [], { fade: .45 }); yield .55; w.stage.cast(p.a, p.look); Object.assign(p.a, { x: t.x, y: .19, z: t.z, yaw: t.face, frame: null, shade: 1 }); p.face = t.face; p.seat = null; p.eye = b; yield .15; yield* film(p, j); act(p, 'wai', [], { rate: 1 }); yield 2.3;
  } else if (!ride && !S.job && j.load === 0 && p.a.clip !== 'hail') { p.eye = b; act(p, 'give', [], { rate: 1, fade: .2 }); yield .95; p.held = ['bag']; yield 1.2; yield* film(p, j); act(p, 'wai', 'bag', { rate: 1 }); yield 2.3; p.bag = true; }
  else { act(p, 'hip'); yield 2.5; }
  p.eye = null; p.leaving = true; if (w.join(p)) return; const q = S.roads.locate(p.a.x, p.a.z, 0), e = q.e, side = (p.a.x - q.x) * -e.dz + (p.a.z - q.z) * e.dx > 0 ? 1 : -1, dir = q.s > e.len / 2 ? -1 : 1; for (let i = 1; i < 6; i++) { const s = q.s + dir * i * 6; if (s < 5 || s > e.len - 5) break; const c = S.roads.at(e, s, side * (e.w - .55)); yield { x: c.x, z: c.z, v: 1.5, y: .16, ...(p.bag ? { held: 'bag', over: 'o_bag' } : {}) }; } for (;;) { act(p, 'phone', 'phone'); yield 9; }
}

/* ---- เวที: เรียกทุกเฟรม ---- */
const POOL = 58, OLD = ['granny', 'uncle'], FEM = ['office_f', 'office_f2', 'student', 'dress', 'casual_f', 'masked', 'tourist_f', 'auntie2', 'auntie'], KIT = { phone: ['o_phone', 'phone'], cup: ['o_cup', 'cup'], bag: ['o_bag', 'bag'], call: ['o_call', 'phone'], strap: ['o_strap', null] };
/* ใครขับคันไหน: มอไซค์หนึ่งคน ตุ๊กตุ๊กมีคนขับ และบางคันมีผู้โดยสาร  u v y = ที่นั่งในพิกัดของรถ */
const RIDER = ['casual_m+', 'win+', 'teen+', 'office_f2+', 'capman+', 'office_m+', 'masked+', 'uncle2+', 'sport+', 'casual_f+', 'student_m+'];
const crew = L => L.flatMap(c => c.kind === 'moto' ? [{ c, who: RIDER[c.i % RIDER.length], clip: 'drive', u: 0, v: 0, y: 0, cool: c.i % 6 }] : c.kind === 'tuktuk' ? [{ c, who: ['uncle', 'uncle2', 'capman'][c.i % 3], clip: 'tuk', u: 0, v: -.34, y: .143, cool: 3 }, ...(c.i % 3 ? [['tourist_f', -.32], ['tourist_m', .32]] : [['auntie2', .1]]).map(([who, u]) => ({ c, who, clip: 'sit', u, v: 1.13, y: .35, cool: 5 }))] : []);
let STAGE = null; export const stageOf = () => STAGE;   /* ไว้ให้เครื่องมือทดสอบดู */
const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
/* เปลี่ยนท่าซ้อน: วางของเดิมลงก่อนแล้วค่อยหยิบของใหม่ */
const lap = (a, o) => { if (a.over === o) a.oto = o ? 1 : 0; else if (!a.over || a.ow <= .02) Object.assign(a, { over: o, ow: 0, ot: 0, oto: o ? 1 : 0 }); else a.oto = 0; };
const gait = (who, v) => v > 1.95 ? 'brisk' : OLD.includes(who) ? 'walk_old' : FEM.includes(who) ? 'walk_f' : 'walk';
export function makeRoutine(S, bike, local = []) {
  if (!ready()) return null; const people = S.people, roads = S.roads, cabs = crew(S.cars.list), n0 = people.list.length, n1 = n0 + cabs.length, stage = STAGE ||= makeFolk(n1 + POOL), b = S.bike; while (stage.list.length < n1 + POOL) stage.add({ on: false, who: 'casual_m' }); stage.clear();
  cabs.forEach((o, i) => { o.a = stage.list[n0 + i]; stage.cast(o.a, { ...dressed(o.who, 300 + i * 7), h: 1, w: 1 }); }); const pool = stage.list.slice(n1), walkers = people.list.map((c, i) => ({ c, a: stage.list[i], born: -1, cool: i % 5 })), all = [...POSTS, ...local], live = [], games = new Set(all.filter(p => p.act === 'kick').map(p => p.sc)); for (const p of all) Object.assign(p, { a: null, known: false }); for (const sc of games) Object.assign(sc, { ball: null, g: null });
  for (const q of STALLS) q.q = null; for (const q of people.visit(WALLS, STALLS)) q.at.q = q; const vendor = new Map(POSTS.filter(p => p.stall && p.act === 'vendor').map(p => [p.stall, p]));
  const flat = (x, z) => { const q = roads.locate(x, z, 0); return Math.hypot(x - q.x, z - q.z) < q.e.w + .1 ? q.e.kind === 'main' ? .19 : .16 : .1; };
  let due = 0, cl = null;
  const w = { S, stage, t: 0, h: S.hour,
    order: q => S.job?.type === 'food' && S.job.stage === 'pick' && S.job.from.id === q.id && S.job.near, fixing: p => S.fixing && Math.hypot(S.fixing.x - p.x, S.fixing.z - p.z) < 14, filling: p => S.filling && Math.hypot(S.filling.x - p.x, S.filling.z - p.z) < 14,
    /* จุดยืนข้างมอไซค์ ฝั่งที่ใกล้คนนั้น */
    beside(b, a, out) { const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw), k = ((a.x - b.x) * rx + (a.z - b.z) * rz > 0 ? 1 : -1) * out, x = b.x + rx * k + Math.sin(b.yaw) * .45, z = b.z + rz * k + Math.cos(b.yaw) * .45; return { x, z, y: .19, face: Math.atan2(-rx * k, -rz * k) }; },
    /* จุดบนขอบทางใกล้ที่สุดจากตรงนี้ */
    kerb(p) { const q = roads.locate(p.x, p.z, 0), l = Math.hypot(p.x - q.x, p.z - q.z) || 1, r = q.e.w + (q.e.kind === 'main' ? 1.05 : .65), dx = (p.x - q.x) / l, dz = (p.z - q.z) / l; return { x: q.x + dx * r, z: q.z + dz * r, yaw: Math.atan2(-dx, -dz), dx, dz, e: q.e, s: q.s }; },
    /* ลูกค้ากลายเป็นคนเดินถนนคนหนึ่ง สลับตัวกับคนที่ไกลสุดและมองไม่เห็น */
    join(p) {
      const a = p.a, q = roads.locate(a.x, a.z, 0), e = q.e; if (e.kind !== 'main' || q.s < 11 || q.s > e.len - 11) return false; const see = sight(); let to = null, far = 34; for (const o of walkers) { const d = Math.hypot(o.c.x - b.x, o.c.z - b.z); if (d > far && !see(o.c.x, o.c.z, 2)) { far = d; to = o; } } if (!to) return false;
      const c = to.c, side = (a.x - q.x) * -e.dz + (a.z - q.z) * e.dx > 0 ? 1 : -1; people.free(c); Object.assign(c, { on: true, mode: 'walk', e, s: q.s, side, o: side * (e.w + 1.2), dir: p.i % 2 ? 1 : -1, pace: 1.45, px: 0, pz: 0, hop: 0, cool: 0, born: c.born + 1 }); people.errand(c); c.bag = !!p.bag; people.put(c); c.px = a.x - c.x; c.pz = a.z - c.z; people.put(c);
      Object.assign(to.a, { on: false, held: [] }); pool.push(to.a); Object.assign(to, { a, born: c.born, who: p.look.who, umb: true, kit: null, eye: null }); p.a = null; live.splice(live.indexOf(p), 1); return true; }
  };
  const reset = (a, o) => Object.assign(a, { on: true, clip: 'idle', was: null, mix: 1, rate: 1, over: null, ow: 0, oto: 0, held: [], look: null, lw: 0, talk: 0, frame: null, shade: 1, sway: 0 }, o);
  function drop(p) { const i = live.indexOf(p); if (i >= 0) live.splice(i, 1); if (p.a) { Object.assign(p.a, { on: false, held: [], frame: null }); pool.push(p.a); } p.a = null; p.gen = p.go = null; }
  function raise(p, look = null) {
    const a = pool.pop(), A = ACT[p.act], r = seeded(p.seed * 5 + (A?.home ? 1 : S.day * 101 + Math.floor(w.h / 1.5) * 17)); r(); r(); p.look = look || dressed(p.who || A.who(p, w.h, r), Math.floor(r() * 9999)); stage.cast(a, p.look); reset(a, { x: p.x, y: p.y, z: p.z, yaw: p.yaw }); Object.assign(p, { a, w, r, wait: 0, go: null, face: p.yaw, eye: null, held: [], over: null, alert: null, wet: false, side: 0, beat: undefined, cool: 1 + r() * 5, peek: 0, seat: A ? p.seat : null });
    p.gen = p.act === 'fare' ? fare(p) : p.act === 'lead' ? lead(p) : RUN[p.act](p); live.push(p); if (S.sky.rain && A && !A.dry && !p.dry) hide(p, true); step(p, 0); if (CLIPT(a)) a.t = r() * 9; a.mix = 1; a.was = null; if (a.oto) a.ow = 1;
  }
  const CLIPT = a => stage.clips[a.clip]?.loop, wants = p => { const A = ACT[p.act], v = A.on(w.h) * (S.sky.rain && !A.dry ? A.fair ? 0 : .6 : 1); return (A.pair ? p.sc.list[0] : p).thr < v; };
  function hide(p, now) { p.wet = true; p.go = null; p.wait = 0; p.alert = null; p.eye = null; p.gen = shelter(p); if (now && !(ACT[p.act].open || p.open || p.umb)) { const d = p.room ?? 1.3; p.a.x += p.bx * d; p.a.z += p.bz * d; p.gen = RUN.stay(p); } }
  /* เลือกคนที่จะขึ้นเวที: ใกล้ก่อน และไม่ให้ใครโผล่หรือหายต่อหน้า */
  function recast(first) {
    const see = sight(), want = []; for (const p of all) { const A = ACT[p.act], reach = (A.near ? 45 : A.open ? 78 : 60) * near.k, d = Math.hypot(p.x - b.x, p.z - b.z); p.d = d; if (p.a) { if (d > reach + 10 || !wants(p) && !see(p.a.x, p.a.z, 2) && d > 20) drop(p); } else if (d > reach + 4) p.known = false; else if (d < reach && (first || !p.known || !see(p.x, p.z, 2))) { p.known = true; if (wants(p)) want.push(p); } }
    want.sort((p, q) => p.d - q.d); for (const p of want) { if (pool.length < 4) { let out = null; for (const q of live) if (q.d > (out?.d ?? p.d + 12) && ACT[q.act] && !see(q.a.x, q.a.z, 2)) out = q; if (!out) { p.known = false; break; } drop(out); } raise(p); }
    for (const p of [...live]) if (p.a && p.act === 'fare' && p.leaving) { const d = Math.hypot(p.a.x - b.x, p.a.z - b.z); if (d > 60 || d > 22 && !see(p.a.x, p.a.z, 2)) drop(p); }
    /* ลูกค้าของงานปัจจุบัน */
    const j = S.job, tale = j?.guest?.story, part = tale && j.type === 'food' ? j.stage : j; if (!j) cl = null; else if (cl !== part && !(j.type === 'food' && j.stage === 'pick' && !tale)) { const q = j.stage === 'pick' ? j.from : j.to, up = j.type === 'person' && j.stage === 'trip', d = Math.hypot(q.x - b.x, q.z - b.z); if ((up || d < 82) && pool.length) { cl = part; const k = w.kerb(q), id = q.id, who = j.guest ? REG[j.guest.who.id] : null, seed = Math.floor(j.pay * 7 + q.x * 3 + S.t) % 9973 + 9973, r = seeded(seed); r(); r(); const L = GUEST[id] || LOCAL, p = { act: 'fare', job: j, x: k.x + k.e.dx * .8, z: k.z + k.e.dz * .8, y: .1, yaw: k.yaw, seed: Math.abs(seed), sc: { list: [], seed: 1 }, i: seed % 2, bx: k.dx, bz: k.dz, door: false, leaving: false, bag: false };
      if (!up && d < 40 && !first) { p.door = true; } const home = { x: p.x, z: p.z }; if (p.door) { p.x += k.dx * 1.9; p.z += k.dz * 1.9; } raise(p, tale ? played(part === 'trip' ? STORY.cast[j.guest.ep.meet] : j.guest.who) : dressed(j.type === 'person' && who || L[Math.floor(r() * L.length)], j.guest ? 77 : seed)); Object.assign(p, home); } }
  }
  /* ให้กิจวัตรเดินไปหนึ่งก้าว */
  function step(p, dt) {
    const a = p.a;
    if (p.go) { const g = p.go, dx = g.x - a.x, dz = g.z - a.z, d = Math.hypot(dx, dz); if (d <= g.v * dt + .03 || (g.max = (g.max ?? 30) - dt) <= 0) { if (d <= g.v * dt + .03) { a.x = g.x; a.z = g.z; if (g.face !== undefined) p.face = g.face; } p.go = null; p.wait = 0; } else { a.x += dx / d * g.v * dt; a.z += dz / d * g.v * dt; p.face = Math.atan2(dx, dz); } }
    if (!p.go) { p.wait -= dt; if (p.alert && p.alert()) p.wait = 0; for (let n = 0; p.wait <= 0 && !p.go && p.a && n < 8; n++) { const { value: v, done } = p.gen.next(); if (!p.a) return; if (done) p.gen = p.act === 'fare' || p.act === 'lead' ? RUN.stay(p) : RUN[p.act](p); else if (typeof v === 'number') p.wait = v; else { p.go = { ...v }; const c = v.clip || gait(p.look.who, v.v), h = [].concat(v.held || []); a.play(c, { fade: sits(a.clip) ? .6 : .25, rate: v.v / (speedOf(c) * a.h) }); p.held = h; p.over = v.over || null; a.talk = v.over === 'o_call' ? .8 : 0; } } }
    a.y += ((p.go?.y ?? (Math.hypot(a.x - p.x, a.z - p.z) < 2.2 ? p.y : flat(a.x, a.z))) - a.y) * (1 - Math.exp(-9 * dt)); a.yaw += wrap(p.face - a.yaw) * (1 - Math.exp(-7 * dt)); if (p.beat !== undefined) a.t = w.t - p.beat; a.held = p.held; lap(a, p.over);
  }
  /* เหลียวมองมอไซค์ที่วิ่งผ่าน */
  const eyes = (p, a, dt) => { p.cool -= dt; if (p.peek > 0) { p.peek -= dt; return b; } if (p.cool < 0 && b.y < 2 && Math.abs(b.v) > 3 && Math.hypot(a.x - b.x, a.z - b.z) < 9.5) { p.peek = 1.4 + a.id % 5 * .35; p.cool = 6 + a.id % 7; } return p.eye || null; };
  /* คนเดินถนน: กติกาอยู่ใน game/people.js ที่นี่เลือกท่าให้ตรงกับสิ่งที่ทำ */
  function stroll(o, dt) {
    const { c } = o; let a = o.a; if (!c.on) { a.on = false; return; } const rain = S.sky.rain;
    if (o.born !== c.born) { const r = seeded(c.i * 331 + c.born * 97 + S.day * 1013 + 5); r(); r(); const who = crowd(roads.zone(c.x), w.h, r), k = r(); o.born = c.born; o.who = who; o.umb = r() < .55; o.kit = k < .2 ? 'phone' : k < .32 ? 'cup' : k < .42 ? 'bag' : k < .5 ? 'call' : k < .62 && /student|office_f2|dress|tourist|capman/.test(who) ? 'strap' : null; if (OLD.includes(who)) c.pace = .85 + r() * .3; else if (/auntie|uncle2/.test(who)) c.pace = Math.min(c.pace, 1.6); stage.cast(a, dressed(who, Math.floor(r() * 9999))); reset(a, { t: r() * 9, yaw: c.yaw + PI, y: .1 }); o.fresh = true; }
    c.rush = o.umb ? 1.25 : 1.75; const v = c.v, K = c.bag ? KIT.bag : KIT[o.kit]; let clip, held = [], over = null, rate = 1, face = c.yaw + PI, eye = null, say = 0;
    if (c.hop > 0) clip = 'scared'; else if (v > .1) { const run = rain && !o.umb && !c.bag; clip = run && v > 2.3 ? 'run' : gait(o.who, v); rate = v / (speedOf(clip) * a.h); if (rain) [over, held] = o.umb ? ['o_umb', ['umbrella']] : ['o_cover', []]; else if (K) { over = K[0]; held = K[1] ? [K[1]] : []; if (o.kit === 'call' && !c.bag) say = .8; } }
    else if (c.mode === 'stop' && c.act === 'shop') { const s = c.hold - c.t; eye = vendor.get(c.buy?.at)?.a || null; if (c.t < 3.4) clip = 'order'; else if (s > 2.45) { clip = c.i % 2 ? 'phone' : 'wait'; if (c.i % 2) { held = ['phone']; eye = null; } } else { clip = 'give'; if (s < 1.25) held = ['bag']; } }
    else if (c.mode === 'stop' && c.act === 'chat' && c.mate) { const me = Math.floor(c.t / 3.9) % 2 === (c.i > c.mate.i ? 1 : 0); clip = me ? 'talk' : 'listen'; say = me ? 1 : 0; eye = walkers[c.mate.i].a; }
    else if (rain) { clip = 'wait'; [over, held] = o.umb ? ['o_umb', ['umbrella']] : ['o_cover', []]; } else if (c.act === 'phone' || o.kit === 'phone' && !c.bag) { clip = 'phone'; held = ['phone']; } else { clip = 'wait'; if (K && o.kit !== 'call') { over = K[0]; held = K[1] ? [K[1]] : []; } }
    a.play(clip, { fade: clip === 'scared' ? .1 : .3, rate }); o.eye = eye; a.talk = say; a.held = held; lap(a, over); a.x = c.x; a.z = c.z; const y = (Math.abs(c.o) < c.e.w + .15 ? .19 : .1) + (c.hop > 0 ? Math.sin((.5 - c.hop) * 6.28) * .35 : 0); if (o.fresh) { a.yaw = face; a.mix = 1; a.was = null; o.y = y; o.fresh = false; } o.y += (y - o.y) * (1 - Math.exp(-12 * dt)); a.y = o.y; a.yaw += wrap(face - a.yaw) * (1 - Math.exp(-8 * dt)); a.look = eyes(o, a, dt);
  }
  /* คนบนรถ: นั่งไปกับรถ มอไซค์ที่จอดติดเอาเท้าลงพัก */
  function drivers(o, dt) { const { c, a } = o; if (!(a.on = c.on && c.seen)) return; const s = Math.sin(c.yaw), k = Math.cos(c.yaw); a.x = c.x + o.u * k + o.v * s; a.z = c.z - o.u * s + o.v * k; a.y = .18 + o.y; a.yaw = c.yaw + PI; if (c.kind === 'moto') a.play(Math.abs(c.v) < .8 ? 'halt' : 'drive', { fade: .4 }); else if (o.v > 0 && a.t > 9) { a.t = 0; a.play(['sit', 'sit_phone', 'sit_talk'][Math.floor(w.t / 9 + a.id) % 3], { fade: .7 }); a.held = a.clip === 'sit_phone' ? ['phone'] : []; } a.look = eyes(o, a, dt); }
  /* ตะกร้อ: ลูกลอยข้ามไปหาอีกคน คนรับยกเท้ารับพอดี */
  function rally(sc, dt) {
    const L = sc.list.filter(p => p.a && !p.wet && !p.go); if (L.length < 2 || S.sky.rain) { if (sc.ball) { sc.ball.on = false; pool.push(sc.ball); sc.ball = sc.g = null; } return; } if (!sc.ball) { if (!pool.length) return; sc.ball = pool.pop(); stage.cast(sc.ball, { who: 'ball', tint: {}, h: 1, w: 1 }); reset(sc.ball, { shade: 0 }); }
    const foot = p => [p.a.x + Math.sin(p.a.yaw) * .27, p.y + .78, p.a.z + Math.cos(p.a.yaw) * .27], aim = (p, q) => Math.atan2(q.a.x - p.a.x, q.a.z - p.a.z); let g = sc.g; if (!g || !L.includes(g.from) || !L.includes(g.to)) g = sc.g = { from: L[0], to: L[1], t: 0, T: 1.5, r: seeded(sc.seed + 5) };
    g.t += dt; const P = foot(g.from), Q = foot(g.to), k = Math.min(1, g.t / g.T), f = sc.ball; f.x = P[0] + (Q[0] - P[0]) * k; f.z = P[2] + (Q[2] - P[2]) * k; f.y = P[1] + (Q[1] - P[1]) * k + 4 * 1.75 * k * (1 - k) - .136; f.yaw += dt * 6; g.to.face = aim(g.to, g.from); if (g.T - g.t < .5 && !g.cue) { g.cue = true; g.to.a.play('kick', { fade: .12, rate: 1, t: 0 }); }
    if (k >= 1) { const me = g.to, O = L.filter(p => p !== me); Object.assign(g, { from: me, to: O[Math.floor(g.r() * O.length)], t: 0, T: 1.35 + g.r() * .35, cue: false }); } for (const p of L) { if (p.a.clip === 'kick' && p.a.t > 1.06) p.a.play('ready', { fade: .25 }); if (p !== g.to) p.face = aim(p, g.to); p.eye = f; }
  }
  /* ขึ้นลงเบาะหลัง: ร่างค่อยๆ ย้ายจากที่ยืนไปที่นั่ง แล้วเอียงไปกับรถ */
  function pillion(p, dt) { const s = p.seat, a = p.a; if (!s || s.k === undefined) return; s.k = clamp(s.k + (s.to ? dt : -dt) / .45, 0, 1); const k = s.k * s.k * (3 - 2 * s.k); bike.seat.updateWorldMatrix(true, false); a.frame ||= new THREE.Matrix4(); M1.copy(bike.seat.matrixWorld).multiply(M2.makeRotationY(s.side ? -PI / 2 : PI)); const e = M1.elements, g = Math.hypot(e[0], e[1], e[2]); for (let i = 0; i < 11; i++) if (i % 4 < 3) e[i] *= HS / g; M2.makeRotationY(s.yaw).scale(new THREE.Vector3(HS, HS, HS)).setPosition(s.x, .19, s.z); for (let i = 0; i < 16; i++) a.frame.elements[i] = M2.elements[i] + (e[i] - M2.elements[i]) * k; Object.assign(a, { x: b.x, y: b.y, z: b.z, yaw: b.yaw + (s.side ? -PI / 2 : PI), shade: 0 }); }
  for (const o of cabs) reset(o.a, { on: false, clip: o.clip, shade: 0, t: o.a.id * 1.3 }); recast(true);
  return { group: stage.group, lead: () => { const j = S.film?.job, p = live.find(p => p.act === 'lead' || p.act === 'fare' && j && p.job === j && !p.leaving); return p ? p.a : null; },
    /* ฉากเช้า: ให้ตัวละครยืนรอที่ขอบทางข้างรถ */
    enter(o) { if (!pool.length) return; const k = w.kerb(b); raise({ act: 'lead', x: k.x, z: k.z, y: .1, yaw: k.yaw, seed: o.seed, sc: { list: [], seed: 1 }, i: 0, bx: k.dx, bz: k.dz, dry: true }, played(o)); }, tick(dt, time) {
    w.t += dt; w.h = S.hour; people.wet = S.sky.rain; if ((due -= dt) <= 0) { due = .25; recast(false); }
    for (const o of walkers) stroll(o, dt); for (const p of [...live]) { if (!p.a) { const i = live.indexOf(p); if (i >= 0) live.splice(i, 1); continue; } const A = ACT[p.act]; if (A && !A.dry && !p.dry && S.sky.rain !== p.wet) { if (S.sky.rain) hide(p); else { p.wet = false; p.gen = home(p); p.go = null; p.wait = p.r() * 3; p.over = null; p.held = []; } } step(p, dt); if (!p.a) continue; pillion(p, dt); p.a.look = eyes(p, p.a, dt); } for (const sc of games) rally(sc, dt); for (const o of cabs) drivers(o, dt); stage.tick(dt, time);
  } };
}
/* ฝนหยุด เดินกลับที่เดิม */
function* home(p) { if (Math.hypot(p.a.x - p.x, p.a.z - p.z) > .1) yield { x: p.x, z: p.z, v: 1.4, face: p.yaw }; }

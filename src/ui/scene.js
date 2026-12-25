/* ฉากคุย: แตะที่ไหนก็ได้เพื่อไปต่อ ข้ามได้ทุกเมื่อ ตัวเลือกมาท้ายฉาก  บทแต่ละบรรทัด = { who, text, prop, sfx, shot, clip } จาก game/story.js */
import { $, calm } from '../world/core.js';
import { STORY } from '../game/story.js';
import { esc, thai } from './hud.js';
import * as snd from './audio.js';
const cut = window.Intl?.Segmenter ? (g => s => [...g.segment(s)].map(q => q.segment))(new Intl.Segmenter('th', { granularity: 'grapheme' })) : s => [s];   // ห้ามตัดสระกับวรรณยุกต์ออกจากพยัญชนะ
/* ของในมือ: ซองจดหมาย ป้ายบ้านเลขที่ และตัวจดหมาย */
const PROP = { env: '<div class="env"><i></i><p>ถึง แม่<br>บ้านเลขที่ 19<br>ซอยต้นปีบ</p></div>', plate: '<div class="plate"><b>19</b><span>ซอยต้นปีบ</span></div>', letter: () => `<div class="letter"><p>${esc(STORY.letter).replace(/ (?=ผม|ถ้า)/g, '<br>')}</p></div>` };
export const paper = k => typeof PROP[k] === 'function' ? PROP[k]() : PROP[k] || '';
let run = 0;
/* head = ป้ายชื่อตอน  on(บรรทัด) = บอกกล้องกับนักแสดง  end(i) = จบฉาก i คือตัวเลือกที่กด */
export function play(list, { head = '', choices = null, on = () => {}, end }) {
  const el = $('scene'), me = ++run; let i = -1, busy = 0, full = null, shown = ''; el.className = 'screen'; el.innerHTML = `<button type="button" class="next" aria-label="ไปต่อ"></button><p class="head">${esc(head)}</p><button type="button" class="skip">ข้ามฉาก</button><div class="prop"></div><div class="line" aria-live="polite"><b></b><p></p><div class="ch"></div></div>`;
  const next = el.querySelector('.next'), box = el.querySelector('.line'), name = box.querySelector('b'), text = box.querySelector('p'), prop = el.querySelector('.prop'), ch = box.querySelector('.ch'), skip = el.querySelector('.skip'); el.hidden = false; document.body.dataset.screen = 'scene'; $('hud').inert = true;
  const close = k => { if (me !== run) return; run++; clearInterval(busy); el.hidden = true; $('hud').inert = false; document.body.dataset.screen = 'play'; end(k); };
  const ask = () => { full?.(); if (ch.childElementCount) return; if (!choices) return close(); next.hidden = skip.hidden = true; box.classList.add('ask'); for (const [k, c] of choices.entries()) { const q = document.createElement('button'); q.type = 'button'; q.textContent = thai(c.text); q.onclick = () => { snd.sfx('pick'); close(k); }; ch.append(q); } ch.firstChild.focus({ preventScroll: true }); };
  const step = () => {
    if (full) { full(); if (i >= list.length - 1 && choices) ask(); return; } if (++i >= list.length) return ask();
    const L = list[i], c = STORY.cast[L.who], s = cut(thai(L.text)); box.className = 'line' + (c ? '' : ' told'); box.style.setProperty('--who', c?.color || '#fff'); name.textContent = c ? c.name + (L.voice ? ' ในสาย' : '') : ''; if ((L.prop || '') !== shown) { shown = L.prop || ''; prop.innerHTML = paper(shown); } if (L.prop === 'letter') box.classList.add('mute'); if (L.sfx) snd.sfx(L.sfx); on(L, i);
    let n = 0; const put = () => { text.innerHTML = `${esc(s.slice(0, n).join(''))}<span>${esc(s.slice(n).join(''))}</span>`; }; full = () => { clearInterval(busy); n = s.length; put(); full = null; if (i === list.length - 1 && choices) ask(); }; if (calm || s.length < 2) return full(); put(); busy = setInterval(() => { n += 1; if (n >= s.length) return full?.(); put(); if (n % 3 === 0 && c) snd.sfx('blip'); }, 26);
  };
  next.onclick = step; skip.onclick = () => { snd.sfx('tap'); full?.(); if (choices) { i = list.length; const L = list.at(-1); on(L, i); ask(); } else close(); }; next.focus({ preventScroll: true }); step();
}
/* ออกจากฉากกลางคัน เช่นกลับหน้าแรก */
export const stop = () => { run++; $('scene').hidden = true; $('hud').inert = false; };

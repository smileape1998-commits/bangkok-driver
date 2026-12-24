/* การบังคับ: WASD/ลูกศร และปุ่มสัมผัส นิ้วเลื่อนข้ามปุ่มซ้ายขวาได้โดยไม่ต้องยก */
import { $ } from '../world/core.js';
const K = {}, T = new Map(), keys = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'g', KeyW: 'g', ArrowDown: 'b', KeyS: 'b', Space: 'b' }; let hot = {};
export const onKey = f => { hot = f; };
addEventListener('keydown', e => { const k = keys[e.code]; if (e.ctrlKey || e.metaKey || e.altKey) return; const modal = document.querySelector('.screen:not([hidden])'); if (k && !modal) { K[k] = true; e.preventDefault(); } else if (!e.repeat && hot[e.code] && !(modal && e.code !== 'Escape')) { hot[e.code](); e.preventDefault(); } });
addEventListener('keyup', e => { const k = keys[e.code]; if (k) K[k] = false; }); addEventListener('blur', reset);
export function reset() { for (const k in K) K[k] = false; T.clear(); paint(); }
const pads = $('pads'), find = (x, y) => document.elementFromPoint(x, y)?.closest?.('[data-pad]')?.dataset.pad, has = k => [...T.values()].includes(k);
function paint() { for (const p of pads.querySelectorAll('[data-pad]')) p.classList.toggle('on', has(p.dataset.pad)); }
pads.addEventListener('pointerdown', e => { const k = find(e.clientX, e.clientY); if (!k) return; e.preventDefault(); T.set(e.pointerId, k); paint(); });
addEventListener('pointermove', e => { if (!T.has(e.pointerId)) return; const k = find(e.clientX, e.clientY); if (k && k !== T.get(e.pointerId)) { T.set(e.pointerId, k); paint(); } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (T.delete(e.pointerId)) paint(); }); document.addEventListener('contextmenu', e => { if (e.target.closest('#pads,#world')) e.preventDefault(); });
const touch = () => document.body.classList.add('touch'); if (matchMedia('(pointer:coarse)').matches) touch(); addEventListener('touchstart', touch, { once: true, passive: true });
export const read = () => { const l = K.l || has('l'), r = K.r || has('r'); return { steer: (l ? 1 : 0) - (r ? 1 : 0), gas: !!(K.g || has('g')), brake: !!(K.b || has('b')) }; };

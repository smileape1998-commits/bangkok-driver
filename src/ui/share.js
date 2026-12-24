/* การ์ดสรุป 9:16 (1080×1920) วาดจากฉากจริงบวกใบสรุป */
import { baht } from './hud.js';
const F = (w, s, f = 'Noto Sans Thai') => `${w} ${s}px "${f}", "Noto Sans Thai", sans-serif`;
export function kerb(g, x, y, w, h, n = 14) { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#f4f5f8' : '#d8463f'; g.fillRect(x + i * w / n, y, w / n + 1, h); } }
/* ป้ายบอกทางเขียวขอบขาว แบบเดียวกับหน้าแรก */
function sign(g, x, y, w, h) { g.fillStyle = '#7f8696'; for (const a of [.18, .78]) g.fillRect(x + w * a, 0, 26, y + 20); g.fillStyle = '#0a6a49'; g.beginPath(); g.roundRect(x, y, w, h, 36); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.roundRect(x + 14, y + 14, w - 28, h - 28, 26); g.stroke(); }
export async function draw(shot, d) {
  await Promise.all([document.fonts.load(F(700, 80, 'Chakra Petch'), 'ก1'), document.fonts.load(F(700, 40), 'ก'), document.fonts.load(F(400, 40), 'ก')]); const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d'); g.fillStyle = '#2a2d3e'; g.fillRect(0, 0, 1080, 1920);
  const k = Math.max(1080 / shot.width, 1920 / shot.height); g.drawImage(shot, 540 - shot.width * k / 2, 960 - shot.height * k / 2, shot.width * k, shot.height * k); const s = g.createLinearGradient(0, 0, 0, 560); s.addColorStop(0, 'rgba(27,31,60,.85)'); s.addColorStop(1, 'rgba(27,31,60,0)'); g.fillStyle = s; g.fillRect(0, 0, 1080, 560);
  g.textBaseline = 'alphabetic'; sign(g, 80, 90, 920, 290); g.fillStyle = '#fff'; g.font = F(700, 112); g.fillText('ขับรอดกรุงเทพ', 128, 238); g.font = F(600, 44); g.fillText(d.sub, 132, 326);
  const top = 930, H = 730; g.fillStyle = '#f4f5f8'; g.fillRect(80, top, 920, H); kerb(g, 80, top, 920, 26); kerb(g, 80, top + H - 26, 920, 26); g.fillStyle = '#2a2d3e'; g.font = F(600, 44); g.fillText(d.label, 140, top + 120); let z = 190; do g.font = F(700, z -= 6, 'Chakra Petch'); while (g.measureText(d.big).width > 800); g.fillStyle = d.good ? '#2a2d3e' : '#c22950'; g.fillText(d.big, 134, top + 300);
  g.fillStyle = '#2a2d3e'; d.rows.forEach(([a, b], i) => { const y = top + 400 + i * 82; g.font = F(400, 44); g.textAlign = 'left'; g.fillText(a, 140, y); g.font = F(700, 48, 'Chakra Petch'); g.textAlign = 'right'; g.fillText(b, 940, y); }); g.textAlign = 'left';
  g.fillStyle = '#ffc94a'; g.fillRect(80, 1700, 920, 100); g.fillStyle = '#2a2d3e'; g.font = F(700, 42); g.textAlign = 'center'; g.fillText(/^(localhost|[\d.]+|\[.*)$/.test(location.hostname) ? /* ลองในบ้าน ยังไม่มีที่อยู่เว็บให้คนอื่นเปิด */ 'เล่นฟรีบนเว็บ' : 'เล่นฟรีที่ ' + location.hostname, 540, 1765); return c;
}
export async function give(shot, d, note) {
  const c = await draw(shot, d), blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)), file = new File([blob], 'khub-rod-bangkok.jpg', { type: 'image/jpeg' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'ขับรอดกรุงเทพ' }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); note('บันทึกรูปแล้ว');
}
export { baht };

/* สภาพรถและของแต่ง: รถเสื่อมตามระยะ หลุม และการชน ซ่อมที่อู่ ของแต่งซื้อครั้งเดียวใช้ได้ตลอดสัปดาห์ */
import { CFG } from '../config.js';
import SHOP from '../data/shop.json' with { type: 'json' };
export { SHOP };
const W = CFG.wear;
/* รวมผลของของที่ติดอยู่ */
export function kit(owned = []) { const o = { grip: 0, soft: 1, accel: 1, speed: 1, dry: false, armor: 1 }; for (const g of SHOP) if (owned.includes(g.id)) for (const [k, v] of Object.entries(g.effect)) o[k] = k === 'grip' ? o[k] + v : k === 'dry' ? v : o[k] * v; return o; }
/* รถโทรมมีผลเมื่อต่ำกว่าครึ่ง: ช้าลง เบรกแย่ลง และเครื่องสะดุดเมื่อใกล้พัง */
export const weak = c => Math.max(0, 1 - c / W.warn);
export const cough = (c, t) => c < W.bad && Math.sin(t * 2.3) + Math.sin(t * 5.1) > 1.1;
export const word = c => c < W.bad ? 'รถใกล้พัง' : 'รถเริ่มรวน';
export const cost = c => Math.round((100 - c) * W.price);
/* เกียร์อัตโนมัติ 4 จังหวะ: คืนเกียร์และรอบเครื่อง 0..1 ใช้กับเสียงและหน้าปัด */
const STEP = [0, 5, 10.5, 17, 32];
export function gear(v, now = 1) { v = Math.abs(v); let g = now; while (g < 4 && v > STEP[g] + .4) g++; while (g > 1 && v < STEP[g - 1] - .9) g--; const lo = g === 1 ? 0 : STEP[g - 1] * .62; return { g, rpm: Math.max(0, Math.min(1, (v - lo) / (STEP[g] + .4 - lo))) }; }

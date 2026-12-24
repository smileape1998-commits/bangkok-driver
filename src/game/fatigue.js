/* ความเหนื่อย 0–100: ขับแล้วเพิ่ม จอดแล้วลด จุดพักลดไวกว่า */
import { CFG } from '../config.js';
const F = CFG.fatigue;
export const tire = (f, dt, { moving, rest, still, rain, hungry }) => Math.max(0, Math.min(100, f + (moving ? F.perSec * (rain ? 1.15 : 1) * (hungry ? CFG.meal.tire : 1) : still > 1.5 ? -(rest ? F.restSpot : F.restAny) : 0) * dt));
/* ผลต่อการบังคับ: 0 จนถึงจุดเตือน แล้วไล่ไปถึง 1 */
export const effect = f => Math.max(0, (f - F.warn) / (100 - F.warn));
export const word = f => f < 30 ? 'สดชื่น' : f < F.warn ? 'เริ่มล้า' : f < F.bad ? 'เหนื่อยแล้ว' : 'ตาจะปิด';

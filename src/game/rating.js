/* เรตติ้งดาว: คิดคะแนนต่องานก่อน แล้วค่อยขยับดาวรวมทีละนิด */
import { CFG } from '../config.js';
const R = CFG.rating;
export function score({ hard = 0, crash = 0, late = 0, miss = false }) { return Math.max(1, Math.min(5, 5 - hard * R.hardBrake - crash * R.crash - (late > 0 ? .5 + Math.min(1, late / 20) * R.late : 0) - (miss ? .4 : 0))); }
export const blend = (rating, s) => Math.max(1, Math.min(5, rating + (s - rating) * R.pull));
export const missed = rating => Math.max(1, rating - .25);
export function say({ hard = 0, crash = 0, late = 0 }, type) {
  if (crash > 1) return type === 'food' ? 'น้ำซุปอยู่นอกถ้วยหมดแล้ว' : 'ขอลงเดินต่อเองได้ไหม'; if (late > 0) return type === 'food' ? 'รอจนหายหิวแล้ว' : 'สายแล้ว แต่ก็สายทุกวัน'; if (crash) return 'เมื่อกี้เสียงอะไรนะ';
  if (hard) return type === 'food' ? 'ห่อมาแน่นดี แต่ข้างในสลับชั้นกันหมด' : 'นั่งไปลุ้นไป คอเกือบหลุด'; return type === 'food' ? 'ยังร้อนอยู่เลย ขอบคุณครับ' : 'นิ่มเหมือนนั่งโซฟา';
}

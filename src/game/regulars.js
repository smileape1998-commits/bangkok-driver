/* ลูกค้าประจำ: ตอนถัดไปที่ยังไม่ได้เจอ พลาดวันนี้ก็มาใหม่วันหลัง */
import REG from '../data/regulars.json' with { type: 'json' };
export { REG };
export function due(day, seen) {   // seen = { tim: จำนวนตอนที่ผ่านแล้ว }
  const d = (day - 1) % 7 + 1, all = day > 7; return REG.map(r => { const n = seen[r.id] || 0, ep = r.episodes[n]; return ep && (all || ep.day <= d) ? { who: r, ep, n } : null; }).filter(Boolean).sort((a, b) => a.ep.day - b.ep.day);
}

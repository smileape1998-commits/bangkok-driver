/* มุมลับ: ขี่ช้าๆ เข้าไปใกล้แล้วเจอ แต่ละที่ให้ผลไม่เหมือนกัน เพิ่มที่ใหม่ได้ใน data/finds.json */
import { CFG } from '../config.js';
import FINDS from '../data/finds.json' with { type: 'json' };
export { FINDS };
export class Finds {
  constructor(roads, found = [], hints = []) { this.found = new Set(found); this.hints = new Set(hints); this.list = FINDS.map(f => ({ ...f, ...roads.spot(f) })); }
  get left() { return this.list.filter(f => !this.found.has(f.id)); }
  /* ที่ยังไม่เจอและควรขึ้นเครื่องหมายคำถามบนแผนที่: อยู่ใกล้ หรือมีคนใบ้แล้ว */
  marks(b) { return this.left.filter(f => this.hints.has(f.id) || Math.hypot(f.x - b.x, f.z - b.z) < 75); }
  step(b) { if (Math.abs(b.v) > CFG.findSpeed) return null; const f = this.left.find(f => Math.hypot(f.x - b.x, f.z - b.z) < CFG.findRadius && Math.abs(f.y - b.y) < 2); if (f) this.found.add(f.id); return f || null; }
  /* ใบ้ที่ใกล้ที่สุดก่อน */
  reveal(b, n) { this.left.filter(f => !this.hints.has(f.id)).sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)).slice(0, n).forEach(f => this.hints.add(f.id)); }
}

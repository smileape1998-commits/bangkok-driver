/* เนื้อเรื่องหลัก: บททั้งหมดอยู่ใน data/story.json ที่นี่เลือกว่าตอนไหนมาเมื่อไร
   st = { n: ตอนที่ผ่านแล้ว, flags: สิ่งที่เลือก, heard: ฉากเช้าที่ดูแล้ว, late: ข้ามเงื่อนไขวัน (เริ่มสัปดาห์ใหม่หลังห้องหลุด) } */
import STORY from '../data/story.json' with { type: 'json' };
export { STORY };
export const CH = STORY.chapters, fresh = () => ({ n: 0, flags: {}, heard: [], late: false }), done = st => st.n >= CH.length;
export const copy = st => ({ ...fresh(), ...st, flags: { ...st?.flags }, heard: [...st?.heard || []] });
/* ตอนถัดไป พลาดวันนี้ก็มาใหม่วันหลัง  from = ตอนที่ผ่านแล้วเมื่อเริ่มกะ ตอนที่มี wait ต้องข้ามคืนก่อน */
export function next(day, st, from = st.n) { const ep = CH[st.n]; if (!ep || !st.late && day < ep.day || ep.wait && st.n > from) return null; return { story: true, who: { id: ep.who, ...STORY.cast[ep.who], type: ep.type, from: ep.from }, ep, n: st.n }; }
export const morning = (day, st) => STORY.mornings.find(m => st.n >= m.from && st.n <= m.to && day >= m.day && !st.heard.includes(m.id)) || null;
/* บทที่พูดจริงตามสิ่งที่เลือกไว้ และเติมคำในวงเล็บปีกกา */
export const lines = (L, st, words = {}) => L.filter(([, , o]) => !o?.if || (o.if[0] === '!' ? !st.flags[o.if.slice(1)] : !!st.flags[o.if])).map(([who, text, o = {}]) => ({ ...o, who, text: text.replace(/\{(\w+)\}/g, (_, k) => k === 'letter' ? STORY.letter : words[k] ?? '') }));

/* ปรับคุณภาพเองตามเวลาเฉลี่ยต่อเฟรม: คิดล้วนๆ ไม่แตะหน้าจอ ทดสอบใน Node ได้
   ขั้น c: c % 4 = ความละเอียด (PX), c > 3 = ลดระยะรายละเอียดด้วย
   ช้า: ลดความละเอียดทีละขั้น ถ้าไม่เร็วขึ้นลองสุดทางหนึ่งครั้ง ยังไม่ช่วยแปลว่าไม่ได้ช้าเพราะพิกเซล คืนความชัดแล้วลดระยะรายละเอียดแทน
   หมดทางแล้วยังช้า: อยู่ขั้นที่ภาพดีที่สุดในกลุ่มที่เร็วพอกัน ถ้าไม่มีขั้นไหนช่วยก็คือภาพเต็ม (เช่นโหมดประหยัดแบตที่จอให้แค่ 30 ภาพต่อวินาที)
   ลื่นติดกัน 4 รอบ: คืนทีละขั้น คืนแล้วกลับไปช้า ครั้งหน้ารอ 16 64 256 รอบ และสลับไปลองคืนอีกอย่าง จึงกลับมาชัดได้โดยไม่เด้งไปมา ลื่นที่ภาพเต็มนานๆ จึงเริ่มนับใหม่ */
const PX = [1, .8, .64, .512], SLOW = 21, FINE = 18.5, HELP = .9;
export function pacer(set) {
  let c = 0, ref = 0, seen = {}, calm = 0, good = 0, fails = 0, back = -1, first = true;
  const go = n => { if (n !== c) { back = n < c ? c : -1; c = n; if (!c) good = 0; set(PX[n % 4], n > 3 ? .55 : 1); } };
  return ms => {
    if (first) { first = false; return; }   // รอบแรกมีเวลาโหลดปน
    const p = c % 4, near = c > 3; good = ms < FINE ? good + 1 : 0;
    if (good) { seen = {}; calm = 0; if (good >= 4 ** (fails + 1)) { const L = [p ? c - 1 : -1, near ? c - 4 : -1].filter(n => n >= 0); if (c) go(L[fails % L.length]); else if (good > 63) fails = 0; } return; }
    if (ms <= SLOW || calm && (ms < calm * 1.2 || fails > 3)) return;   // ก้ำกึ่งก็อยู่เฉยๆ หรือยอมรับจังหวะนี้ไปแล้ว
    if (back >= 0) { fails++; calm = 0; seen = {}; return go(back); }   // เพิ่งคืนมาแล้วช้า กลับไปขั้นเดิมที่รู้ว่าลื่น
    if (calm) { fails++; calm = 0; } if (!(ref in seen)) ref = c; seen[c] = ms; const helped = ms < seen[ref] * HELP;
    if (near === ref > 3 && !(near && p === 3)) return go(p === 3 ? helped ? 7 : ref % 4 + 4 : c === ref || helped ? c + 1 : near ? 7 : 3);
    const top = Math.min(...Object.values(seen)) / HELP, n = [0, 1, 2, 4, 5, 3, 6, 7].find(i => seen[i] <= top); go(n); back = -1; calm = seen[n]; seen = {};
  };
}

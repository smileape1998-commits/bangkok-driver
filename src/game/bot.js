/* คนขับอัตโนมัติ: ใช้ทดสอบสมดุล เป็นฉากหลังเมนู และโหมดถ่ายคลิป */
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/* ระยะถึงเส้นหยุดของไฟแดงข้างหน้า (ไม่มี = ไกลมาก) */
export function red(b, cars) { const e = b.e; if (!e || e.kind !== 'main' || b.y > 2) return 1e9; const fwd = -Math.sin(b.yaw) * e.dx - Math.cos(b.yaw) * e.dz > 0, d = (fwd ? e.len - b.s : b.s) - 13; return d > -1 && cars.light(fwd ? e.b : e.a, e) === 'r' ? Math.max(0, d) : 1e9; }
export function bot(b, pts, cars, stopAtEnd = true, skill = 1, obey = false) {
  if (!pts || pts.length < 2) return { steer: 0, gas: false, brake: b.v > .5 };
  let look = 7 + b.v * .45, i = 0, best = 1e9, seg = 0, k = 0;
  for (i = 0; i < Math.min(3, pts.length - 1); i++) { const A = pts[i], B = pts[i + 1], dx = B.x - A.x, dz = B.z - A.z, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((b.x - A.x) * dx + (b.z - A.z) * dz) / L)), d = Math.hypot(b.x - A.x - dx * t, b.z - A.z - dz * t); if (d < best - .01) { best = d; seg = i; k = t; } }
  let left = 0, tgt = pts[pts.length - 1], turn = 0, toTurn = 1e9, acc = 0;
  for (i = seg; i < pts.length - 1; i++) { const A = pts[i], B = pts[i + 1], L = Math.hypot(B.x - A.x, B.z - A.z), from = i === seg ? k * L : 0, rest = L - from; if (acc < look && acc + rest >= look) { const q = (from + look - acc) / L, ox = -(B.z - A.z) / L, oz = (B.x - A.x) / L, side = pts.length > 2 || L > 30 ? 3.4 * (A.half || .6) : 0; tgt = { x: A.x + (B.x - A.x) * q + ox * -side, z: A.z + (B.z - A.z) * q + oz * -side }; } acc += rest; if (toTurn > 1e8 && i < pts.length - 2) { const C = pts[i + 2], an = Math.abs(wrap(Math.atan2(C.x - B.x, C.z - B.z) - Math.atan2(B.x - A.x, B.z - A.z))); if (an > .4) { toTurn = acc; turn = an; } } } left = acc;
  let want = 40 * skill; if (toTurn < 26) want = Math.min(want, (turn > 1.1 ? 8 : 12) + toTurn * .35); if (stopAtEnd) want = Math.min(want, Math.max(0, (left - 2.5) * .9)); if (obey) want = Math.min(want, red(b, cars) * .9); let shift = 0;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  if (cars && b.y < 2) for (const c of cars.list) { if (!c.on) continue; const dx = c.x - b.x, dz = c.z - b.z, f = dx * fx + dz * fz, l = dx * -fz + dz * fx; if (f > 0 && f < 9 + b.v && Math.abs(l) < c.wid / 2 + 1.1) { shift = l > 0 ? -.45 : .45; if (f < 7) want = Math.min(want, c.v + 3); } }
  if (cars?.folk && b.y < 2) for (const o of cars.folk) { const dx = o.x - b.x, dz = o.z - b.z, f = dx * fx + dz * fz, l = dx * -fz + dz * fx; if (f > 0 && f < 4 + b.v && Math.abs(l) < 3) want = Math.min(want, Math.max(0, f - 4)); }   // หยุดให้คนข้าม
  const d = wrap(Math.atan2(-(tgt.x - b.x), -(tgt.z - b.z)) - b.yaw); if (Math.abs(d) > 1) want = Math.min(want, 6);
  const gas = b.v < want - .5, idle = gas && Math.hypot(b.x - (b.px ?? 1e9), b.z - b.pz) < .02; b.px = b.x; b.pz = b.z; b.jam = idle ? (b.jam || 0) + 1 : Math.max(0, (b.jam || 0) - 2);   // จ่ออยู่กับมุมถนน: หักออกข้างแล้วไถลไป
  if (b.jam > 30) return { steer: Math.floor(b.jam / 60) % 2 ? 1 : -1, gas: true, brake: false };
  return { steer: Math.max(-1, Math.min(1, d * 2.6 - shift)), gas, brake: b.v > want + 2 || want < .4 && b.v > .3 || (stopAtEnd && left < 3.5 && b.v > .3) };
}

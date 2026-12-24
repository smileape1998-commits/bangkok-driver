/* คนขับอัตโนมัติ: ใช้ทดสอบสมดุล เป็นฉากหลังเมนู และโหมดถ่ายคลิป */
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function bot(b, pts, cars, stopAtEnd = true, skill = 1) {
  if (!pts || pts.length < 2) return { steer: 0, gas: false, brake: b.v > .5 };
  let look = 7 + b.v * .45, i = 0, best = 1e9, seg = 0, k = 0;
  for (i = 0; i < Math.min(3, pts.length - 1); i++) { const A = pts[i], B = pts[i + 1], dx = B.x - A.x, dz = B.z - A.z, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((b.x - A.x) * dx + (b.z - A.z) * dz) / L)), d = Math.hypot(b.x - A.x - dx * t, b.z - A.z - dz * t); if (d < best - .01) { best = d; seg = i; k = t; } }
  let left = 0, tgt = pts[pts.length - 1], turn = 0, toTurn = 1e9, acc = 0;
  for (i = seg; i < pts.length - 1; i++) { const A = pts[i], B = pts[i + 1], L = Math.hypot(B.x - A.x, B.z - A.z), from = i === seg ? k * L : 0, rest = L - from; if (acc < look && acc + rest >= look) { const q = (from + look - acc) / L, ox = -(B.z - A.z) / L, oz = (B.x - A.x) / L, side = pts.length > 2 || L > 30 ? 3.4 * (A.half || .6) : 0; tgt = { x: A.x + (B.x - A.x) * q + ox * -side, z: A.z + (B.z - A.z) * q + oz * -side }; } acc += rest; if (toTurn > 1e8 && i < pts.length - 2) { const C = pts[i + 2], an = Math.abs(wrap(Math.atan2(C.x - B.x, C.z - B.z) - Math.atan2(B.x - A.x, B.z - A.z))); if (an > .4) { toTurn = acc; turn = an; } } } left = acc;
  let want = 40 * skill; if (toTurn < 26) want = Math.min(want, (turn > 1.1 ? 8 : 12) + toTurn * .35); if (stopAtEnd) want = Math.min(want, Math.max(0, (left - 2.5) * .9)); let shift = 0;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  if (cars && b.y < 2) for (const c of cars.list) { if (!c.on) continue; const dx = c.x - b.x, dz = c.z - b.z, f = dx * fx + dz * fz, l = dx * -fz + dz * fx; if (f > 0 && f < 9 + b.v && Math.abs(l) < c.wid / 2 + 1.1) { shift = l > 0 ? -.45 : .45; if (f < 7) want = Math.min(want, c.v + 3); } }
  const d = wrap(Math.atan2(-(tgt.x - b.x), -(tgt.z - b.z)) - b.yaw); if (Math.abs(d) > 1) want = Math.min(want, 6);
  return { steer: Math.max(-1, Math.min(1, d * 2.6 - shift)), gas: b.v < want - .5, brake: b.v > want + 2 || (stopAtEnd && left < 3.5 && b.v > .3) };
}

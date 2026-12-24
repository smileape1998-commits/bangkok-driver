/* ฟิสิกส์มอเตอร์ไซค์: yaw 0 หันไปทาง -z เลี้ยวซ้าย = yaw เพิ่ม */
import { CFG } from '../config.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const newBike = (p, yaw = 0) => ({ x: p.x, y: p.y || 0, z: p.z, yaw, v: 0, steer: 0, brake: 0, e: p.e, s: p.s || 0, km: 0, hold: 0 });

/* env: speed ตัวคูณความเร็ว, tired 0..1 ความเหนื่อยที่มีผล, t เวลา / คืน { bump, hard } ความแรงที่ชนขอบ และเบรกแรงหรือไม่ */
export function drive(b, input, env, roads, dt) {
  const tired = env.tired || 0, sway = tired * .35 * Math.sin((env.t || 0) * 1.7) * Math.min(1, b.v / 8);
  b.steer += (clamp(input.steer + sway, -1, 1) - b.steer) * (1 - Math.exp(-(8.5 - 5 * tired) * dt));
  const max = CFG.speed[b.e?.kind || 'main'] * (env.speed ?? 1) * (1 - .2 * Math.max(0, tired - .7) / .3); let hard = false;
  if (input.brake) {
    b.hold += dt; const k = Math.min(1, b.hold / CFG.brakeRamp), f = CFG.brakeSoft + (CFG.brakeHard - CFG.brakeSoft) * k * k;
    if (b.v > .3) { hard = f > 19 && b.v > 6; b.v = Math.max(0, b.v - f * dt); if (!b.v) b.stopped = true; } else if (!b.stopped) b.v = Math.max(-4, b.v - 5 * dt);
  } else { b.hold = 0; b.stopped = false; if (input.gas && b.v < max) b.v = Math.min(max, b.v + CFG.accel * (env.accel || 1) * (1 - .45 * Math.max(0, b.v) / max) * dt); else b.v -= Math.sign(b.v) * Math.min(Math.abs(b.v), (b.v > max ? 9 : CFG.coast) * dt); }
  const sp = Math.abs(b.v); b.yaw += b.steer * 2.25 * Math.min(1, sp / 5) * (1 - .4 * Math.min(1, sp / 29)) * Math.sign(b.v || 1) * dt;
  if (b.e && !input.steer && b.v > 4) {   // ช่วยประคองให้ตรงตามถนนเมื่อปล่อยมือ
    const r = Math.atan2(-b.e.dx, -b.e.dz), d = [wrap(r - b.yaw), wrap(r + Math.PI - b.yaw)].sort((p, q) => Math.abs(p) - Math.abs(q))[0]; if (Math.abs(d) < .6) b.yaw += d * 1.8 * dt * (1 - tired * .7);
  }
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw); b.x += fx * b.v * dt; b.z += fz * b.v * dt; b.km += sp * dt;
  const c = roads.contain(b); b.e = c.e; b.s = c.s; let bump = 0;
  if (c.push > 0) {
    const n = Math.max(0, (fx * c.nx + fz * c.nz) * Math.sign(b.v)); bump = n * sp; if (bump > 5) b.v *= .45; else b.v *= 1 - n * 2.2 * dt;
    if (b.v > 0) { const tx = fx - c.nx * n, tz = fz - c.nz * n; if (Math.hypot(tx, tz) > .25) b.yaw += wrap(Math.atan2(-tx, -tz) - b.yaw) * Math.min(1, 5 * dt); }   // ไถลไปตามขอบ ไม่ติดค้าง
  }
  return { bump, hard };
}

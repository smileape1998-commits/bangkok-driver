/* ท่าของคนขี่ (เราและสายตรวจ): ร่างปั้นในท่าขี่อยู่แล้ว ที่นี่เพิ่มกระดูก 12 ข้อ
   ให้เอนตัวสวนโค้ง หันมองทางที่จะไป มือไม่หลุดจากแฮนด์ และวางเท้าซ้ายลงพื้นตอนจอด
   หน่วยและแกนเดียวกับ bike.js: ข้างหน้า = -z ซ้าย = -x */
import { THREE, GL, mat, clamp } from './core.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), HEAD = -.45, WAIST = V(0, .93, .15), NECK = V(0, 1.41, .06), SH = V(.193, 1.286, .072), EL = V(.3, 1.085, -.095), WR = V(.322, 1.052, -.3), HIP = V(-.088, .885, .135);
const LEG = { cub: [V(-.165, .79, -.21), V(-.165, .39, .01)], scoot: [V(-.13, .82, -.24), V(-.12, .45, -.13)] };   // เข่า ข้อเท้า ตรงกับ art/build_people.py
/* ข้อ: 0 สะโพก 1 อก 2 หัว 3-5 แขนซ้าย (ต้น ปลาย มือ) 6-8 แขนขวา 9-11 ขาซ้าย (ต้น แข้ง เท้า) ขาขวาอยู่กับสะโพก */
const ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, dir = (a, b) => b.clone().sub(a).normalize(), D1 = dir(SH, EL), D2 = dir(EL, WR), ELBOW = D1.clone().add(D2).normalize();
const gap = (p, a, b) => { const ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1); return p.distanceTo(ab.multiplyScalar(t).add(a)); };
/* จุดนี้ติดกระดูกไหน: [ข้อ ก, ข้อ ข, ส่วนของ ข] */
function bone(p, tag, [K, A]) {
  const T1 = dir(HIP, K), T2 = dir(K, A), torso = p => (Math.hypot(p.x / .17, (p.z - (.15 - (p.y - .93) * .195)) / .125) - 1) * .14;
  if (!tag) tag = p.y > 1.42 ? 'head' : p.y < .93 && Math.min(gap(V(-Math.abs(p.x), p.y, p.z), HIP, K) - .08, gap(V(-Math.abs(p.x), p.y, p.z), K, A) - .06) < torso(p) ? 'leg' : 'body';
  if (tag === 'head') return [2, 2, 0];
  if (tag === 'leg' || tag === 'coat' && p.y < .99 && gap(V(-Math.abs(p.x), p.y, p.z), HIP, K) < .115 && p.z < .1) {
    if (p.x > -.005) return [0, 0, 0]; const hip = ease(-.02, .13, p.clone().sub(HIP).dot(T1)) * ease(.005, .05, -p.x); if (tag === 'coat') return [0, 9, hip]; const foot = p.clone().sub(A).dot(V(0, -.97, .25)), knee = p.clone().sub(K).dot(T1.clone().add(T2).normalize());
    return foot > -.03 && p.y < A.y + .05 ? [10, 11, ease(-.03, .03, foot)] : knee > -.05 ? [9, 10, ease(-.05, .05, knee)] : [0, 9, hip * ease(.965, .9, p.y)];
  }
  const q = V(Math.abs(p.x), p.y, p.z), side = p.x < 0 ? 3 : 6, arm = ease(-.02, .03, torso(q) - Math.min(gap(q, SH, EL) - .07, gap(q, EL, WR) - .055)); if (arm <= 0) return p.y > 1.36 && Math.hypot(p.x, p.z - .06) < .062 ? [1, 2, ease(1.37, 1.44, p.y)] : [0, 1, ease(.86, 1.0, p.y)];
  const wrist = q.clone().sub(WR).dot(D2), elbow = q.clone().sub(EL).dot(ELBOW); return wrist > -.05 ? [side + 1, side + 2, ease(-.05, .005, wrist)] : elbow > -.04 ? [side, side + 1, ease(-.04, .04, elbow)] : [1, side, arm];
}
export function makeRider() {
  const uMan = new Float32Array(144), m = mat(GL.cityV, GL.cityF, { uMan: { value: uMan } }, { defines: { MAN: 1 } }), head = new THREE.Group(); head.matrixAutoUpdate = false;
  const Q = () => new THREE.Quaternion(), qT = Q(), qH = Q(), qF = Q(), qA = Q(), qB = Q(), qI = Q(), E = new THREE.Euler(), R = new THREE.Matrix4(), a = V(), b = V(), c = V(), n = V(), S1 = V(), E1 = V(), W1 = V(), N1 = V(), pole = V(), UP = V(0, 1, 0), AX = V(0, 0, HEAD);
  let leg = LEG.cub, sole = .27, stop = 0, pitch = 0, acc = 0, v0 = 0, yaw = 0, nod = 0, look = [0, 0], wait = 1, t = 0;
  /* ข้อ i หมุน q รอบจุด o แล้วย้าย o ไปที่ to */
  const put = (i, q, o, to) => { const e = R.makeRotationFromQuaternion(q).elements, k = i * 12; for (let r = 0; r < 3; r++) { uMan[k + r * 4] = e[r]; uMan[k + r * 4 + 1] = e[4 + r]; uMan[k + r * 4 + 2] = e[8 + r]; uMan[k + r * 4 + 3] = to.getComponent(r) - (e[r] * o.x + e[4 + r] * o.y + e[8 + r] * o.z); } };
  const turn = (p, q, o, to, out) => out.copy(p).sub(o).applyQuaternion(q).add(to);
  /* สองท่อนต่อกันจาก A ไปถึง B ข้อกลางงอไปทาง pole : ตั้งกระดูก i และ i+1 */
  function limb(i, A0, M0, B0, A, B, q0) {
    const l1 = A0.distanceTo(M0), l2 = M0.distanceTo(B0); n.copy(B).sub(A); const d = clamp(n.length(), .05, (l1 + l2) * .9995); n.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); pole.addScaledVector(n, -pole.dot(n)).normalize(); E1.copy(A).addScaledVector(n, x).addScaledVector(pole, h);
    a.copy(M0).sub(A0).applyQuaternion(q0).normalize(); b.copy(E1).sub(A).normalize(); qA.setFromUnitVectors(a, b).multiply(q0); put(i, qA, A0, A); c.copy(A).addScaledVector(n, d); a.copy(B0).sub(M0).applyQuaternion(qA).normalize(); b.copy(c).sub(E1).normalize(); qB.setFromUnitVectors(a, b).multiply(qA); put(i + 1, qB, M0, E1);
  }
  const G = V(), F = V();
  return { mat: m, head, get stop() { return stop; },
    /* ผูกผิวกับกระดูก tags = [[จุดแรก, จุดสุดท้าย, 'body'|'leg'|'head']] ไม่ระบุ = ดูจากตำแหน่ง */
    bind(g, tags, body) { leg = LEG[body === 'scoot' ? 'scoot' : 'cub']; const P = g.attributes.position, B = new Float32Array(P.count * 3), p = V(); let low = 9; for (let i = 0; i < P.count; i++) { const tag = tags?.find(q => i >= q[0] && i < q[1])?.[2]; p.fromBufferAttribute(P, i); B.set(bone(p, tag, leg), i * 3); if (tag === 'leg' && p.x < 0) low = Math.min(low, p.y); } if (low < 9) sole = low; g.setAttribute('aB', new THREE.BufferAttribute(B, 3)); return g; },
    /* s = { v ความเร็ว, fork มุมแฮนด์, lean มุมเอียงรถ, hop ลอยจากพื้น } */
    tick(s, dt) {
      t += dt; const go = 1 - Math.exp(-5 * dt), still = Math.abs(s.v) < .8 && s.hop < .02; stop = clamp(stop + (still ? dt / .38 : -dt / .3), 0, 1); const k = ease(0, 1, stop), fast = Math.min(1, Math.abs(s.v) / 26); if (dt > 0) acc += ((s.v - v0) / dt - acc) * go; v0 = s.v;
      /* จอดอยู่ก็มองซ้ายมองขวาดูไฟ วิ่งอยู่นานๆ ชำเลืองกระจกที */
      if ((wait -= dt) < 0) { const r = Math.random(); if (still) { look = [[0, .1], [.6, 0], [-.6, 0], [.25, -.12], [-.3, .04]][Math.floor(r * 5)]; wait = 1.2 + Math.random() * 2.2; } else if (look[0]) { look = [0, 0]; wait = 5 + r * 7; } else { look = [r < .5 ? .34 : -.34, 0]; wait = .45; } }
      pitch += (-.07 * fast + clamp(acc * .008, -.12, .05) - pitch) * go; yaw += (look[0] + s.fork * 1.25 - yaw) * go; nod += (look[1] - nod) * go; qI.identity(); put(0, qI, WAIST, WAIST);
      qT.setFromEuler(E.set(pitch + Math.sin(t * 1.7) * .008 - s.hop * .3 + k * .03, s.fork * .4 + yaw * .06, -s.lean * .3 - k * .03, 'YXZ')); put(1, qT, WAIST, WAIST); turn(NECK, qT, WAIST, WAIST, N1); qH.setFromEuler(E.set(nod - pitch * .2, yaw, -s.lean * .55 - k * .05, 'YXZ')); put(2, qH, NECK, N1); head.matrix.makeRotationFromQuaternion(qH); a.copy(NECK).applyQuaternion(qH); head.matrix.setPosition(N1.x - a.x, N1.y - a.y, N1.z - a.z); head.matrixWorldNeedsUpdate = true;
      qF.setFromAxisAngle(UP, s.fork); for (const x of [-1, 1]) { const i = x < 0 ? 3 : 6, m = (p, o) => o.set(p.x * x, p.y, p.z), A0 = m(SH, G), M0 = m(EL, F), B0 = m(WR, c).clone(); turn(A0, qT, WAIST, WAIST, S1); turn(B0, qF, AX, AX, W1); turn(M0, qT, WAIST, WAIST, pole).sub(S1); put(i + 2, qF, AX, AX); limb(i, A0, M0, B0, S1, W1, qT); }
      /* ขาซ้าย: จากพักเท้าอ้อมออกข้างแล้วลงแตะพื้น */
      const [K, A] = leg; W1.set(-.335, A.y - sole + .335 * .055, -.05).sub(A).multiplyScalar(k).add(A); W1.x -= Math.sin(k * Math.PI) * .05; pole.copy(K).sub(HIP).normalize(); pole.x -= k * .25; limb(9, HIP, K, A, HIP, W1, qI); qA.setFromEuler(E.set(0, k * .22, -k * .055, 'YXZ')); put(11, qA, A, W1);
    } };
}

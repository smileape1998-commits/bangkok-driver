"""โครงกระดูกคนในเมือง: ข้อต่อ น้ำหนักผิว ตัวจัดท่า (IK) และตัวอบท่าลง Action ของ Blender ใช้โดย build_folk.py
พิกัดเกม: คนหันหน้า +z, ซ้ายของคนคือ +x, y สูง เมตร มุมเป็นองศา ท่าตั้งต้นกางแขนเฉียงลง (A-pose)"""
import bpy, math
import numpy as np
from mathutils import Matrix, Quaternion, Vector
A = np.array; Y = A([0., 1, 0]); Z = A([0., 0, 1]); X = A([1., 0, 0])
unit = lambda v: v / max(1e-9, np.linalg.norm(v))

# ---------------------------------------------------------------- ข้อต่อฝั่งซ้าย (+x) ฝั่งขวากลับด้าน x
ARM = unit(A([.643, -.766, 0])); SH = A([.154, 1.307, -.014]); EL = SH + ARM * .243 + A([0, 0, -.006]); WR = EL + ARM * .215 + A([0, 0, .012]); LU, LA = .243, .458   # ระยะจากไหล่ถึงศอกและข้อมือ
HIP = A([.086, .876, 0]); KN = A([.093, .476, .012]); AN = A([.098, .086, -.014]); HC = A([0, 1.562, .004])   # HC = กลางหัว
_ = [('hips', None, (0, .9, 0)), ('spine', 'hips', (0, 1.0, -.008)), ('chest', 'spine', (0, 1.15, -.014)), ('neck', 'chest', (0, 1.372, -.02)), ('head', 'neck', (0, 1.436, -.01))]
for s, k in (('L', 1), ('R', -1)): _ += [('cla' + s, 'chest', (.028 * k, 1.326, -.008))] + [(n + s, p + s, (q[0] * k, q[1], q[2])) for n, p, q in (('arm', 'cla', SH), ('for', 'arm', EL), ('han', 'for', WR))]
for s, k in (('L', 1), ('R', -1)): _ += [(n + s, p if p == 'hips' else p + s, (q[0] * k, q[1], q[2])) for n, p, q in (('thi', 'hips', HIP), ('shi', 'thi', KN), ('foo', 'shi', AN))]
BIG, NK = 1.1, A([0, 1.44, -.012]); big = lambda v: NK + (A(v, float) - NK) * BIG   # หัวขยายจากต้นคอ ให้น่ารักและเห็นหน้าชัดจากไกลๆ
_ += [('lids', 'head', big((0, 1.567, .04))), ('mouth', 'head', big((0, 1.4945, .06))), ('tail', 'head', big((0, 1.634, -.125))), ('skiL', 'thiL', HIP), ('skiR', 'thiR', HIP * A([-1, 1, 1]))]
BONES = [(n, p, A(h, float)) for n, p, h in _]; HEAD = {n: h for n, p, h in BONES}; PAR = {n: p for n, p, h in BONES}; NAMES = [n for n, *_ in BONES]; IX = {n: i for i, n in enumerate(NAMES)}
MOVE = NAMES[:19]   # ข้อที่มีท่าใน Action ส่วน lids mouth tail skiL skiR เกมขยับเอง (กะพริบตา พูด ผมแกว่ง กระโปรงแฟบแนบขาตอนนั่ง)

# ---------------------------------------------------------------- หมุน
def rx(d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return A([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return A([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); return A([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def ypr(y, p, r): return ry(y) @ rx(p) @ rz(r)   # หันซ้าย +, ก้มหน้า +, เอียงไปทางขวาของคน +
def about(ax, d): c, s = math.cos(math.radians(d)), math.sin(math.radians(d)); x, y, z = unit(ax); K = A([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def frame(a, b): a = unit(a); b = unit(b - a * (a @ b)); return np.stack([a, b, np.cross(a, b)], 1)

def limb(S0, E0, W0, flex0, S, T, pole):
    """แขนขาสองท่อน: หาข้อกลางจากปลาย T แล้วคืน (หมุนท่อนบน, หมุนท่อนล่าง, ข้อกลาง) flex0 = ทิศที่ท่อนล่างพับไปในท่าตั้งต้น"""
    a = np.linalg.norm(E0 - S0); b = np.linalg.norm(W0 - E0); v = T - S; c = min(max(np.linalg.norm(v), abs(a - b) * 1.02), (a + b) * .9992); n = unit(v); u = pole - n * (n @ pole); u = unit(u)
    k = (a * a + c * c - b * b) / (2 * a * c); E = S + n * a * k + u * a * math.sqrt(max(0, 1 - k * k)); W = S + n * c; d1 = unit(E - S); d2 = unit(W - E); h = np.cross(d1, -u)
    d0 = unit(E0 - S0); e0 = unit(W0 - E0); h0 = np.cross(d0, flex0); return frame(d1, h) @ frame(d0, h0).T, frame(d2, h) @ frame(e0, h0).T, E, W

def solve(q):
    """ท่าหนึ่งท่า (dict ของค่า) -> (ตำแหน่งสะโพกที่ขยับ, {ข้อ: หมุนรวมเทียบท่าตั้งต้น})
    ลำตัว: x y z = สะโพกขยับ, h/s/c/n/d + p(ก้ม) y(หันซ้าย) r(เอียง) = สะโพก เอว อก คอ หัว
    แขน (นำหน้าด้วย L R): af แกว่งหน้า, as กาง, at บิดเข้า, e งอศอก, w บิดข้อมือเข้า, hp หักข้อมือ, cu ยกไหล่, cf ไหล่ไปหน้า
        หรือ h = (x, y, z) จุดที่ข้อมือไป, hs = 'c' ตามอก 'w' ตามพื้น 'd' ตามหัว, ep = ทิศศอก, gf gn = ทิศนิ้วกับทิศฝ่ามือ
    ขา: hf ha ht k an = สะโพกยก กาง บิดออก งอเข่า กระดกเท้า หรือ f = (x, y, z) ข้อเท้าขยับจากที่ยืน, fy fp = ปลายเท้าหันออก กระดกขึ้น, kp = ทิศเข่า"""
    g = lambda k, d=0.: q.get(k, d); R = {}; J = {}; J['hips'] = HEAD['hips'] + A([g('x'), g('y'), g('z')]); R['hips'] = ypr(g('hy'), g('hp'), g('hr'))
    def kid(n, r, par=None): p = par or PAR[n]; J[n] = J[p] + R[p] @ (HEAD[n] - HEAD[p]); R[n] = R[p] @ r
    for n, k in (('spine', 's'), ('chest', 'c'), ('neck', 'n'), ('head', 'd')): kid(n, ypr(g(k + 'y'), g(k + 'p'), g(k + 'r')))
    for S, k in (('L', 1), ('R', -1)):
        m = A([k, 1, 1]); e = lambda n, d=0.: q.get(S + n, d); kid('cla' + S, rz(k * e('cu')) @ ry(-k * e('cf'))); C = R['cla' + S]; s0, e0, w0 = SH * m, EL * m, WR * m; J['arm' + S] = J['cla' + S] + C @ (s0 - HEAD['cla' + S]); d0 = unit(e0 - s0); f0 = unit(w0 - e0); h0 = np.cross(d0, Z)
        if S + 'h' in q:
            base = {'c': 'chest', 'w': None, 'd': 'head', 'h': 'hips'}[q.get(S + 'hs', 'c')]; T = A(q[S + 'h'], float) * m; T = T if base is None else J[base] + R[base] @ (T - HEAD[base]); pole = A(q.get(S + 'ep', (.5, -.6, -.6)), float) * m; pole = pole if base is None else R['chest'] @ pole
            R['arm' + S], R['for' + S], J['for' + S], J['han' + S] = limb(s0, e0, w0, Z, J['arm' + S], T, pole)
        else:
            B = R['chest'] @ (.4 * np.eye(3) + .6 * (R['chest'].T @ C)); u, _, vt = np.linalg.svd(B); B = u @ vt; M = B @ rx(-e('af')) @ rz(k * e('as')) @ ry(-k * e('at')); d1 = M @ -Y; h1 = M @ -X; R['arm' + S] = frame(d1, h1) @ frame(d0, h0).T; F = about(h1, e('e')); d2 = F @ d1; R['for' + S] = frame(d2, h1) @ frame(f0, h0).T
            J['for' + S] = J['arm' + S] + R['arm' + S] @ (e0 - s0); J['han' + S] = J['for' + S] + R['for' + S] @ (w0 - e0)
        ax = R['for' + S] @ f0; p0 = unit(np.cross(f0, Z)) * k   # p0 = ทิศที่ฝ่ามือหันในท่าตั้งต้น (เข้าหาตัว)
        if S + 'gf' in q:
            sp = {'c': 'chest', 'w': None, 'd': 'head', 'h': 'hips'}[q.get(S + 'hs', 'c')]; B = np.eye(3) if sp is None else R[sp]; fd = B @ (A(q[S + 'gf'], float) * m); pn = B @ (A(q[S + 'gn'], float) * m); H = frame(fd, pn) @ frame(f0, p0).T
            cur = R['for' + S] @ p0; want = H @ p0; want = want - ax * (ax @ want); tw = math.degrees(math.atan2(ax @ np.cross(cur, want), cur @ want)) if np.linalg.norm(want) > .2 else 0; tw = max(-110, min(110, tw)); R['for' + S] = about(ax, tw * .55) @ R['for' + S]; R['han' + S] = H
        else: R['for' + S] = about(ax, k * e('w') * .55) @ R['for' + S]; R['han' + S] = about(ax, k * e('w') * .45) @ R['for' + S] @ about(np.cross(f0, p0), -e('hp')) @ about(p0, k * e('hy'))
    for S, k in (('L', 1), ('R', -1)):
        m = A([k, 1, 1]); e = lambda n, d=0.: q.get(S + n, d); s0, e0, w0 = HIP * m, KN * m, AN * m; J['thi' + S] = J['hips'] + R['hips'] @ (s0 - HEAD['hips'])
        if S + 'f' in q:
            T = w0 + A(q[S + 'f'], float) * m; yaw = k * e('fy', 9); kp = A(q.get(S + 'kp', (math.sin(math.radians(e('fy', 9))) * .9, 0, 1)), float) * m; R['thi' + S], R['shi' + S], J['shi' + S], J['foo' + S] = limb(s0, e0, w0, -Z, J['thi' + S], T, kp); R['foo' + S] = ry(yaw) @ rx(-e('fp')) @ rz(k * e('fr'))
        else:
            R['thi' + S] = R['hips'] @ rx(-e('hf')) @ rz(k * e('ha')) @ ry(k * e('ht')); R['shi' + S] = R['thi' + S] @ rx(e('k')); R['foo' + S] = R['shi' + S] @ rx(-e('an')); J['shi' + S] = J['thi' + S] + R['thi' + S] @ (e0 - s0); J['foo' + S] = J['shi' + S] + R['shi' + S] @ (w0 - e0)
    return J['hips'] - HEAD['hips'], R, J

# ---------------------------------------------------------------- เส้นเวลา
def spline(K, T, loop):
    """จุด (เวลา, ค่า) -> ฟังก์ชันเรียบที่ไม่ล้นเกินค่าคีย์ (PCHIP) ค่าเป็นตัวเลขหรือ tuple ก็ได้"""
    K = sorted(K, key=lambda k: k[0]); t = [k[0] for k in K]; v = [np.atleast_1d(A(k[1], float)) for k in K]; one = np.isscalar(K[0][1])
    if len(K) == 1: return lambda x: K[0][1]
    if loop: t = [t[-1] - T] + t + [t[0] + T, t[1] + T]; v = [v[-1]] + v + [v[0], v[1]]; t = [K[-2][0] - T] + t; v = [np.atleast_1d(A(K[-2][1], float))] + v
    t = A(t); v = A(v); h = np.diff(t); d = np.diff(v, axis=0) / np.maximum(h, 1e-6)[:, None]; m = np.zeros_like(v)
    for i in range(1, len(t) - 1): a, b = d[i - 1], d[i]; w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; ok = a * b > 0; m[i] = np.where(ok, (w1 + w2) / np.where(ok, w1 / np.where(ok, a, 1) + w2 / np.where(ok, b, 1), 1), 0)
    def f(x):
        x = x % T if loop else min(max(x, t[0]), t[-1]); i = int(np.clip(np.searchsorted(t, x, 'right') - 1, 0, len(t) - 2)); u = (x - t[i]) / h[i]; r = (2 * u ** 3 - 3 * u ** 2 + 1) * v[i] + (u ** 3 - 2 * u ** 2 + u) * h[i] * m[i] + (-2 * u ** 3 + 3 * u ** 2) * v[i + 1] + (u ** 3 - u ** 2) * h[i] * m[i + 1]; return float(r[0]) if one else tuple(r)
    return f
class Clip:
    """ท่าเคลื่อนไหวหนึ่งท่า T วินาที  base = ค่าตั้งต้นทั้งท่า  keys = [(เวลา, {ค่าที่เปลี่ยน})]  fn(t, q) = แต่งเพิ่มทุกเฟรม  lag = {ค่า: ช้ากี่วินาที}"""
    ALL = {}
    def __init__(s, name, T, base=(), keys=(), loop=True, fps=12, fn=None, lag=(), **meta):
        s.name, s.T, s.loop, s.fps, s.fn, s.meta, s.lag = name, T, loop, fps, fn, meta, dict(lag); s.base = dict(base); tr = {}
        for t, d in keys:
            for k, v in d.items(): tr.setdefault(k, []).append((t, v))
        s.tr = {k: v if isinstance(v[0][1], str) else spline(v, T, loop) for k, v in tr.items()}; s.n = max(2, round(T * fps)) + (0 if loop else 1); Clip.ALL[name] = s
    def at(s, t):
        q = dict(s.base)
        for k, f in s.tr.items(): q[k] = f[0][1] if isinstance(f, list) else f(t - s.lag.get(k, 0))
        if s.fn: s.fn(t, q)
        return q
    def frames(s): return [solve(s.at(i / s.fps if not s.loop else i * s.T / s.n)) for i in range(s.n)]

# ---------------------------------------------------------------- น้ำหนักผิว: คืน (N, จำนวนข้อ)
def ramp(v, a, b): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def blank(p): return np.zeros((len(p), len(NAMES)))
def w_arm(p, k):
    """ส่วนที่เป็นแขน 0..1 กับการแบ่งตามท่อนของแขนข้าง k (1 ซ้าย -1 ขวา)"""
    q = p * A([k, 1, 1]); u = (q - SH) @ ARM; side = (q - A([.136, 1.215, 0])) @ A([.94, .342, 0]); a = np.minimum(ramp(u, -.045, .055), ramp(side, -.03, .035)); f = ramp(u, LU - .042, LU + .042); h = ramp(u, LA - .02, LA + .022); return a, f, h
def w_body(p, neck=True):
    """เสื้อ: สะโพก เอว อก ไหล่ และต่อไปที่แขน"""
    W = blank(p); y = p[:, 1]; a1 = ramp(y, .945, 1.05); a2 = ramp(y, 1.08, 1.21); a3 = ramp(y, 1.35, 1.41) * (1 if neck else 0); W[:, IX['hips']] = 1 - a1; W[:, IX['spine']] = a1 * (1 - a2); W[:, IX['chest']] = a2 * (1 - a3); W[:, IX['neck']] = a3
    for s, k in (('L', 1), ('R', -1)):
        a, f, h = w_arm(p, k); on = p[:, 0] * k > 0; a = a * on; c = ramp(p[:, 0] * k, .03, .13) * ramp(y, 1.2, 1.32) * .75 * on; W *= (1 - np.maximum(a, 0))[:, None]; W[:, IX['cla' + s]] += c * W[:, IX['chest']]; W[:, IX['chest']] *= 1 - c; W[:, IX['arm' + s]] += a * (1 - f); W[:, IX['for' + s]] += a * f * (1 - h); W[:, IX['han' + s]] += a * f * h
    return W
def w_limb(p):
    """แขนเปลือยกับมือ: ติดท่อนแขนตลอด"""
    W = blank(p)
    for s, k in (('L', 1), ('R', -1)): on = p[:, 0] * k > 0; q = p * A([k, 1, 1]); u = (q - SH) @ ARM; f = ramp(u, LU - .042, LU + .042); h = ramp(u, LA - .022, LA + .018); W[:, IX['arm' + s]] += on * (1 - f); W[:, IX['for' + s]] += on * f * (1 - h); W[:, IX['han' + s]] += on * f * h
    return W
def w_legs(p, split=.05):
    """กางเกงกับรองเท้า"""
    W = blank(p); y = p[:, 1]; t = 1 - ramp(y, .77, .915); l = ramp(p[:, 0], -split * ramp(y, .6, .85) - .002, split * ramp(y, .6, .85) + .002); W[:, IX['hips']] = 1 - t
    for s, m in (('L', l), ('R', 1 - l)): k = 1 - ramp(y, .476 - .055, .476 + .055); f = 1 - ramp(y, .07, .118); W[:, IX['thi' + s]] = t * m * (1 - k); W[:, IX['shi' + s]] = t * m * k * (1 - f); W[:, IX['foo' + s]] = t * m * k * f
    return W
def w_skirt(p, low=.35, split=.12, b='ski'):
    """กระโปรง: แบ่งตามต้นขาสองข้างอย่างนุ่ม ยาวถึงน่องก็ตามหน้าแข้ง  split แคบ = กระโปรงเข้ารูป"""
    W = blank(p); y = p[:, 1]; t = 1 - ramp(y, .74, .93); l = ramp(p[:, 0], -split, split); k = (1 - ramp(y, .36, .56)) * low; W[:, IX['hips']] = 1 - t
    for s, m in (('L', l), ('R', 1 - l)): W[:, IX[b + s]] = t * m * (1 - k); W[:, IX['shi' + s]] = t * m * k
    return W
def w_head(p): W = blank(p); a = ramp(p[:, 1], 1.385, 1.455); W[:, IX['neck']] = 1 - a; W[:, IX['head']] = a; return W
def w_one(*names):
    """ติดข้อเดียวทั้งชิ้น (หรือหลายข้อเท่าๆ กัน)"""
    def f(p):
        W = blank(p)
        for n in names: W[:, IX[n]] = 1 / len(names)
        return W
    return f
def top4(W):
    o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w[w < .02] = 0; w /= np.maximum(w.sum(1, keepdims=True), 1e-9); o[w == 0] = 0; return o, w

# ---------------------------------------------------------------- Blender
C2B = A([[1, 0, 0], [0, 0, -1], [0, 1, 0]]); toB = lambda v: Vector((float(v[0]), float(-v[2]), float(v[1])))   # เกม -> Blender
def armature():
    """สร้างโครงใน Blender ชื่อ 'โครง' """
    a = bpy.data.armatures.new('โครง'); o = bpy.data.objects.new('โครง', a); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT'); kids = {}
    for n, p, h in BONES: kids.setdefault(p, []).append(h)
    for n, p, h in BONES:
        b = a.edit_bones.new(n); b.head = toB(h); k = kids.get(n); t = {'hips': HEAD['spine'], 'spine': HEAD['chest'], 'chest': HEAD['neck'], 'neck': HEAD['head'], 'head': h + A([0, .2, 0])}.get(n)
        if t is None: t = k[0] if k else h + (ARM * A([1 if n[-1] == 'L' else -1, 1, 1]) * .12 if n[:3] == 'han' else A([0, -.03, .13]) if n[:3] == 'foo' else A([0, 0, .05]) if n in ('lids', 'mouth') else A([0, -.12, -.02]))
        b.tail = toB(t); b.parent = a.edit_bones[p] if p else None
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in o.pose.bones: b.rotation_mode = 'QUATERNION'
    a.display_type = 'STICK'; o.show_in_front = True; return o
def bake(o, clips):
    """อบทุกท่าเป็น Action (คีย์ทุกเฟรม) แก้ต่อใน Blender ได้"""
    sc = bpy.context.scene; rest = {b.name: b.bone.matrix_local.to_quaternion() for b in o.pose.bones}; o.animation_data_create(); cb = Matrix([list(r) for r in C2B.tolist()])
    for c in clips:
        act = bpy.data.actions.new(c.name); act.use_fake_user = True; o.animation_data.action = act; act['fps'] = c.fps; act['loop'] = c.loop; act['n'] = c.n; act['T'] = c.T
        for k, v in c.meta.items(): act[k] = v
        last = {}
        for i, (t, R, _) in enumerate(c.frames()):
            for n in MOVE:
                p = PAR[n]; L = (R[p].T if p else np.eye(3)) @ R[n]; q = (cb @ Matrix(L.tolist()) @ cb.transposed()).to_quaternion(); r = rest[n]; q = r.inverted() @ q @ r; pb = o.pose.bones[n]
                if n in last and q.dot(last[n]) < 0: q.negate()
                last[n] = q; pb.rotation_quaternion = q; pb.keyframe_insert('rotation_quaternion', frame=i)
            pb = o.pose.bones['hips']; pb.location = rest['hips'].inverted() @ toB(t); pb.keyframe_insert('location', frame=i)
    o.animation_data.action = None
    for b in o.pose.bones: b.rotation_quaternion = (1, 0, 0, 0); b.location = (0, 0, 0)

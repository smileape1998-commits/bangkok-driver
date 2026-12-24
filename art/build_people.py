"""ไรเดอร์ของเรา -> art/people.blend: ตัว ขา หมวก กล่องอาหาร และของสวม (คนอื่นทั้งเมืองอยู่ใน folk.blend)
คำเตือน: รันแล้วทับ people.blend ถ้าแก้โมเดลด้วยมือไปแล้ว ใช้ export.py อย่างเดียว
ผิวนุ่ม (ผ้า หน้า ผม) นิยามเป็นสนามระยะทาง (SDF) ที่หลอมกันเนียน แล้วลดสามเหลี่ยมตามงบ normal คำนวณจากสนามตรงๆ จึงเนียนแม้สามเหลี่ยมน้อย
ชื่อวัสดุที่เกมย้อม: shirt trim pants shoe hat hatb skin hair band band2"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Matrix
from mathutils.bvhtree import BVHTree
import lib
from lib import *
COL.update(shirt='2445cf', trim='1a3297', pants='36415f', shoe='e9ebf0', sole='f4f5f8', hat='ffc61a', hatb='1e2029', skin='c98d64', hair='2d2228', band='e8edf5', band2='2445cf', glove='2a2c36')
A = np.array

# ---------------------------------------------------------------- สนามระยะทาง p = (N, 3)
def sm(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def sM(a, b, k): return -sm(-a, -b, k)
def uni(k, *d):
    o = d[0]
    for q in d[1:]: o = sm(o, q, k)
    return o
def ell(p, c, r): q = p - A(c); r = A(r); a = np.linalg.norm(q / r, axis=1); b = np.linalg.norm(q / (r * r), axis=1); return a * (a - 1) / np.maximum(b, 1e-6)
def cone(p, a, b, ra, rb, flat=1):
    """ท่อนมนรัศมีเปลี่ยนได้ flat < 1 = แบนตามแกน z"""
    a, b = A(a, float), A(b, float); q = p - a; d = b - a; t = np.clip(q @ d / (d @ d), 0, 1); v = q - t[:, None] * d
    if flat != 1: v = v / A([1, 1, flat]); return (np.linalg.norm(v, axis=1) - (ra + (rb - ra) * t)) * flat
    return np.linalg.norm(v, axis=1) - (ra + (rb - ra) * t)
def chain(p, pts, rr, k=.03): return uni(k, *[cone(p, pts[i], pts[i + 1], rr[i], rr[i + 1]) for i in range(len(pts) - 1)])
def rbox(p, c, s, r): q = np.abs(p - A(c)) - (A(s) / 2 - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def sup(p, c, r, e): return (((np.abs((p - A(c)) / A(r)) + 1e-9) ** e).sum(1) ** (1 / e) - 1) * min(r)
def fold(p, c, ax, lam, amp, rad, skew=(0, 0, 0)):
    """รอยย่นของผ้า: สันคมร่องกว้าง จางออกจากจุด c"""
    q = p - A(c); ax = A(ax, float); ax /= np.linalg.norm(ax); t = q @ ax + q @ A(skew) + .012 * np.sin(q @ A([31, 17, 23])); return -amp * (1 - 1.7 * np.abs(np.sin(math.pi * t / lam))) * np.exp(-((q / A(rad)) ** 2).sum(1))
def mir(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q

def grad(f, p, e=.0015): return np.stack([f(p + d) - f(p - d) for d in np.eye(3) * e], 1) / (2 * e)
def nets(f, lo, hi, h):
    """แปลงสนามเป็นตาข่าย (surface nets)"""
    ax = [np.arange(a, b + h, h) for a, b in zip(lo, hi)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); S = G.shape[:3]; F = f(G.reshape(-1, 3)).reshape(S); neg = F < 0
    cells = tuple(s - 1 for s in S); cnt = np.zeros(cells); acc = np.zeros(cells + (3,)); C = lambda a, o: a[o[0]:o[0] + cells[0], o[1]:o[1] + cells[1], o[2]:o[2] + cells[2]]
    for d in range(3):
        for u in (0, 1):
            for v in (0, 1):
                o = [0, 0, 0]; o[(d + 1) % 3] = u; o[(d + 2) % 3] = v; o2 = list(o); o2[d] = 1; a, b = C(F, o), C(F, o2); x = (a < 0) != (b < 0); t = np.where(x, a / np.where(x, a - b, 1), 0); acc += np.where(x[..., None], C(G, o) + (C(G, o2) - C(G, o)) * t[..., None], 0); cnt += x
    ids = -np.ones(cells, int); on = cnt > 0; ids[on] = np.arange(on.sum()); V = acc[on] / cnt[on][:, None]; Q = []
    for d in range(3):
        a = np.take(neg, range(S[d] - 1), d); b = np.take(neg, range(1, S[d]), d)
        for i, j, k in np.argwhere(a != b):
            o = [i, j, k]; e, g = (d + 1) % 3, (d + 2) % 3
            if o[e] == 0 or o[g] == 0 or o[e] >= S[e] - 1 or o[g] >= S[g] - 1: continue
            q = []
            for u, v in ((1, 1), (0, 1), (0, 0), (1, 0)): c = list(o); c[e] -= u; c[g] -= v; q.append(ids[tuple(c)])
            Q.append(q if a[i, j, k] else q[::-1])
    return V, Q
def settle(f, V, n=3):
    for _ in range(n): g = grad(f, V); V = V - np.clip(f(V), -.004, .004)[:, None] * g / np.maximum((g * g).sum(1), .2)[:, None]
    return V
def soft(name, f, lo, hi, tris, mat, h=.01, cuts=(), drop=None, sym=True):
    """ปั้นผิวนุ่มจากสนาม f ให้เหลือราว tris สามเหลี่ยม  cuts = เส้นตะเข็บที่ g(p) = 0 ให้ขอบสีคม  mat = ชื่อ หรือฟังก์ชัน p -> ชื่อต่อหน้า"""
    V, Q = nets(f, lo, hi, h); V = settle(f, V); me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], Q); bm = bmesh.new(); bm.from_mesh(me)
    if drop: c = A([x.calc_center_median() for x in bm.faces]); bad = drop(c); bmesh.ops.delete(bm, geom=[x for x, b in zip(list(bm.faces), bad) if b], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces); n = len(bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); lib.group.objects.link(o)
    m = o.modifiers.new('ลด', 'DECIMATE'); m.ratio = min(1, tris / n); m.use_symmetry = sym; m.symmetry_axis = 'X'; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    V = A([v.co[:] for v in e.vertices]); T = [tuple(t.vertices) for t in e.loop_triangles]; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    rim = {}
    for t in T:
        for a, b in ((0, 1), (1, 2), (2, 0)): k = tuple(sorted((t[a], t[b]))); rim[k] = rim.get(k, 0) + 1
    free = np.ones(len(V), bool); free[[i for k, c in rim.items() if c == 1 for i in k]] = False
    V[free] = settle(f, V, 2)[free]
    for g in cuts: V, T = slit(V, T, g, f)
    N = grad(f, V, .0025); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-6)[:, None]
    me = bpy.data.meshes.new(name); me.from_pydata([P(*v) for v in V], [], T); cen = A([V[list(t)].mean(0) for t in T]); names = [mat] * len(T) if isinstance(mat, str) else list(mat(cen)); use = sorted(set(names))
    for u in use: me.materials.append(lib.mat(u))
    for q, nm in zip(me.polygons, names): q.material_index = use.index(nm); q.use_smooth = True
    me.normals_split_custom_set_from_vertices([P(*n) for n in N]); o = bpy.data.objects.new(name, me); lib.group.objects.link(o); return o
def hem(z):
    """เปิดปลายชิ้นล่าสุดหน้าระนาบ z ให้เป็นชายผ้าเรียบ (ต้องมี z ใน cuts ด้วย)"""
    me = lib.group.objects[-1].data; N = {tuple(v.co): me.corner_normals[l].vector.copy() for p in me.polygons for l, v in ((l, me.vertices[me.loops[l].vertex_index]) for l in p.loop_indices)}
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if -f.calc_center_median().y < z - 1e-4], context='FACES'); bm.to_mesh(me); bm.free(); me.normals_split_custom_set_from_vertices([N[tuple(v.co)] for v in me.vertices])
def slit(V, T, g, f):
    """ตัดสามเหลี่ยมตามเส้น g = 0 จุดที่ใกล้เส้นถูกดูดเข้าหาเส้นก่อน กันเศษเรียว"""
    d = g(V); G = grad(g, V); N = grad(f, V); G = G - N * ((G * N).sum(1) / np.maximum((N * N).sum(1), 1e-6))[:, None]; s = -d[:, None] * G / np.maximum((G * G).sum(1), 1e-6)[:, None]; E = np.full(len(V), 9.)
    for t in T:
        for a, b in ((0, 1), (1, 2), (2, 0)): l = np.linalg.norm(V[t[a]] - V[t[b]]); E[t[a]] = min(E[t[a]], l); E[t[b]] = min(E[t[b]], l)
    near = np.linalg.norm(s, axis=1) < E * .3; near &= (G * G).sum(1) > 1e-3; V = V.copy(); V[near] += s[near]; d = g(V); d[near] = 0; V = list(V); out = []; memo = {}
    def at(a, b):
        k = (min(a, b), max(a, b))
        if k not in memo: u = d[a] / (d[a] - d[b]); memo[k] = len(V); V.append(V[a] + (V[b] - V[a]) * u)
        return memo[k]
    for t in T:
        w = [d[i] for i in t]
        if min(w) >= 0 or max(w) <= 0: out.append(t); continue
        for s in (1, -1):
            q = []
            for i in range(3):
                a, b = t[i], t[(i + 1) % 3]; da, db = d[a] * s, d[b] * s
                if da >= 0: q.append(a)
                if da * db < 0: q.append(at(a, b))
            out += [(q[0], q[i], q[i + 1]) for i in range(1, len(q) - 1)]
    return A(V), out
def bead(name, c, s, mat, n=6, m=4, pitch=0, yaw=0, roll=0):
    """ลูกปัดเบาๆ ใช้กับตา คิ้ว ปุ่ม"""
    cp, sp, cy, sy, cr, sr = math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw), math.cos(roll), math.sin(roll); v = []; fc = []
    def put(X, Y, Z): X, Y = X * cr - Y * sr, X * sr + Y * cr; Y, Z = Y * cp - Z * sp, Y * sp + Z * cp; X, Z = X * cy + Z * sy, -X * sy + Z * cy; v.append((c[0] + X, c[1] + Y, c[2] + Z))
    put(0, -s[1] / 2, 0)
    for i in range(1, m):
        for j in range(n): a = i / m * math.pi; b = (j + .5) / n * TAU; put(math.sin(a) * math.cos(b) * s[0] / 2, -math.cos(a) * s[1] / 2, math.sin(a) * math.sin(b) * s[2] / 2)
    put(0, s[1] / 2, 0); L = len(v) - 1
    for j in range(n):
        q = (j + 1) % n; fc += [(0, 1 + j, 1 + q), (L, 1 + (m - 2) * n + q, 1 + (m - 2) * n + j)] + [(1 + i * n + j, 1 + i * n + q, 1 + (i + 1) * n + q, 1 + (i + 1) * n + j) for i in range(m - 2)]
    return obj(name, v, fc, mat, sharp=180)
class Skin:
    """วางป้ายหรือเส้นให้แนบผิวเสื้อจากด้านหลัง (+z)"""
    def __init__(s, o): s.t = BVHTree.FromPolygons([v.co[:] for v in o.data.vertices], [q.vertices[:] for q in o.data.polygons])
    def z(s, x, y): h = s.t.ray_cast(Vector(P(x, y, 3)), Vector(P(0, 0, -1))); return -h[0].y
    def disc(s, name, c, sz, mat, lift, e=5, n=20, r=(1, .62, .2), sh=0):
        rows = [[(c[0] + x, c[1] + y, s.z(c[0] + x, c[1] + y) + lift) for x, y, _ in ring(0, 0, 0, sz[0] * q, sz[1] * q, n=n, e=e)] for q in r]; rows = [[(x, y, z - lift - .004) for x, y, z in rows[0]]] + rows; return grid(name, rows, mat, sharp=50)
    def line(s, name, pts, w, mat, lift):
        a = [Vector(q) for q in smooth([(x, y, 0) for x, y in pts], 5)]; rows = [[], []]
        for i, q in enumerate(a): t = (a[min(len(a) - 1, i + 1)] - a[max(0, i - 1)]).normalized(); u = Vector((-t.y, t.x, 0)) * w / 2; [rows[j].append((q.x + u.x * k, q.y + u.y * k, s.z(q.x + u.x * k, q.y + u.y * k) + lift)) for j, k in ((0, 1), (1, -1))]
        o = grid(name, rows, mat, wrap=False, sharp=180); face_back(o); return o
def face_back(o):
    """แผ่นเดี่ยวต้องหันหน้าออก +z ของเกม (-y ของ Blender)"""
    if sum(q.normal.y * q.area for q in o.data.polygons) > 0: o.data.flip_normals()

# ================================================================ ไรเดอร์: หน้าไปทาง -z ข้อต่อตาม RIDE ใน bike.js
SH, EL, WP = (.193, 1.286, .072), (.3, 1.085, -.095), (.322, 1.052, -.3)
def torso(p, grow=0):
    q = mir(p); d = uni(.07, ell(q, (0, .955, .148), (.163 + grow, .135, .122 + grow)), ell(q, (0, 1.165, .108), (.186 + grow, .2, .13 + grow)), cone(q, (.06, 1.318, .066), (.176, 1.292, .07), .067 + grow, .07 + grow)); d = sm(d, cone(q, (0, 1.36, .058), (.13, 1.32, .066), .05 + grow, .04 + grow), .05); return d
def sleeve(p, grow=0): return chain(mir(p), [SH, EL, WP], [.075 + grow, .057 + grow, .044 + grow], .035)
def jacket(p):
    q = mir(p); t, s = torso(p), sleeve(p); y = p[:, 1]; z = p[:, 2]
    # ชายเสื้อ: ผ้าพองเหนือขอบยางยืด
    t = t - .012 * np.exp(-((y - .925) / .032) ** 2) + .008 * np.exp(-((y - .868) / .02) ** 2); t = sM(t, .848 - y + .25 * (z - .15), .012)
    # ร่องกลางหลังกับสะบัก
    t = t + .009 * np.exp(-(q[:, 0] / .028) ** 2) * np.exp(-((y - 1.13) / .13) ** 2) * (z > .1) - .009 * np.exp(-((q[:, 0] - .095) / .05) ** 2 - ((y - 1.215) / .075) ** 2) * (z > .08)
    d = sm(t, s, .05)
    d = d + fold(q, (.17, 1.17, .13), (-.35, 1, .1), .06, .0095, (.09, .11, .1)) + fold(q, (.1, .968, .22), (.18, 1, 0), .046, .0095, (.15, .046, .12)) + fold(q, (.3, 1.09, -.07), (-.2, .35, 1), .036, .012, (.09, .09, .08)) + fold(q, (.25, 1.19, .0), (.55, -1, -.7), .05, .009, (.08, .08, .08)) + fold(q, (.12, 1.0, .02), (0, 1, .5), .046, .005, (.1, .1, .07)) + fold(q, (.318, 1.055, -.235), (0, 0, 1), .03, .007, (.08, .08, .05))
    # คอเสื้อตั้ง ปลายแขนรัด
    c = np.maximum(cone(q * A([1, 1, .92]), (0, 1.35, .05), (0, 1.432, .036), .078, .07), y + .28 * (z - .05) - 1.418); d = sm(d, c, .018)
    w = (q - A(EL)) @ A([.022, -.033, -.205]) / (.022 ** 2 + .033 ** 2 + .205 ** 2); d = np.where(w > .5, d + .006 * np.exp(-((w - .885) / .05) ** 2), d); return np.where(w > .3, sM(d, (w - 1.0) * .2, .008), d)
spine = lambda p: p[:, 1] + .2 * (p[:, 2] - .1)
armT = lambda p: (mir(p) - A(EL)) @ A([.022, -.033, -.205]) / .0436
core = lambda p: (np.abs(p[:, 0]) < .245) & (p[:, 2] > -.075)
bandAt = lambda y0, w: [lambda p, q=y0 + i * w: np.where(core(p), spine(p) - q, 1.) for i in (-1, 1)]   # สองเส้นแยกกัน กันสามเหลี่ยมที่คร่อมทั้งแถบ
yoke = lambda p: 1.262 + .22 * np.abs(p[:, 0]) - .1 * (p[:, 2] - .1) - p[:, 1]
def jm(c):
    s = spine(c); y = yoke(c); w = armT(c); on = core(c); q = mir(c)
    for i in range(len(c)):
        if c[i, 2] < .05 and abs(c[i, 0]) < .0055 and s[i] > .8: yield 'zip'
        elif w[i] > .83 and c[i, 2] < -.2: yield 'trim'
        elif s[i] < .888 and on[i]: yield 'trim'
        elif on[i] and abs(s[i] - 1.02) < .0165: yield 'band'
        elif on[i] and abs(s[i] - 1.195) < .0165: yield 'band2'
        elif y[i] < -.0045: yield 'trim'
        elif abs(y[i]) <= .0045: yield 'pipe'
        else: yield 'shirt'
COL['pipe'] = 'e8edf5'; COL['zip'] = '8e94a3'
part('rider')
J = soft('แจ็กเก็ต', jacket, (-.45, .8, -.4), (.45, 1.5, .36), 2450, jm, h=.0085, cuts=[lambda p: np.where(p[:, 2] < -.12, armT(p) - .83, -.1) * .2, lambda p: np.where(core(p), spine(p) - .888, .1), *bandAt(1.02, .0165), *bandAt(1.195, .0165), lambda p: yoke(p) - .0045, lambda p: yoke(p) + .0045] + [lambda p, q=i * .0055: np.where(p[:, 2] < .06, p[:, 0] - q, 1.) for i in (-1, 1)])
soft('คอ', lambda p: cone(p, (0, 1.36, .05), (0, 1.47, .035), .053, .05), (-.08, 1.36, -.05), (.08, 1.5, .12), 60, 'skin', h=.012)
def hand(p, w=(.322, 1.052, -.3), g=(.322, 1.031, -.382)):
    """มือกำแฮนด์: หลังมือกับนิ้วสี่นิ้วโอบ"""
    q = mir(p); x = w[0]; d = uni(.02, cone(q, w, (x, 1.056, -.33), .031, .031), rbox(q, (x, 1.06, -.35), (.085, .034, .075), .016))
    for i in range(4): fx = x - .034 + i * .0225; zz = -.372 + i * -.0 + (fx - .32) * .55; d = sm(d, chain(q, [(fx, 1.064, zz - .008), (fx, 1.048, zz - .044), (fx, 1.018, zz - .036)], [.0125, .0125, .011], .008), .006)
    return sm(d, chain(q, [(x - .035, 1.05, -.335), (x - .05, 1.024, -.362), (x - .04, 1.008, -.385)], [.0145, .0125, .0105], .01), .014)
glv = lambda p: p[:, 2] + .386 - (np.abs(p[:, 0]) - .32) * .55
for s in (-1, 1): soft(f'มือ{s}', hand, (min(s * .24, s * .4), .98, -.45), (max(s * .24, s * .4), 1.11, -.26), 300, lambda c: ['skin' if v < 0 else 'glove' for v in glv(c)], h=.0055, cuts=[glv], sym=False, drop=lambda c: c[:, 2] > -.283)

# ป้ายแอป: หน้ายิ้มเดิม แนบโค้งหลัง
part('patch'); K = Skin(J); PY = 1.108
K.disc('ป้าย', (0, PY), (.2, .125), '#f6f7fa/0', .0055, n=20)
def smile(k, y, u=1, lift=.009): k.line('ยิ้ม', [(-.052 * u, y + .006 * u), (-.03 * u, y - .02 * u), (0, y - .029 * u), (.03 * u, y - .02 * u), (.052 * u, y + .006 * u)], .017 * u, '#e8315b/0', lift); [k.disc(f'ตายิ้ม{s}', (s * .036 * u, y + .03 * u), (.021 * u, .024 * u), '#2445cf/0', lift, e=2, n=10, r=(1, .3)) for s in (-1, 1)]
smile(K, PY)

def shoe(p, at, yaw=0):
    """ผ้าใบ at = กลางพื้นรองเท้า ปลายเท้า -z"""
    q = p - A(at); q = np.stack([q[:, 0], q[:, 1], q[:, 2]], 1); w = .043 + .006 * np.cos((q[:, 2] + .07) * 14); up = uni(.045, ell(q, (0, .035, -.085), (.046, .038, .062)), ell(q, (0, .045, .055), (.04, .055, .052)), cone(q, (0, .06, -.03), (0, .085, .035), .036, .043)); d2 = np.linalg.norm(np.stack([q[:, 0] / w * .046, np.maximum(np.abs(q[:, 2] + .012) - .088, 0)], 1), axis=1) - .046
    sole = sM(d2, np.abs(q[:, 1] - .004) - .015, .008); return sm(up, sole, .006)
def shoes(at, yb, tris=230, m='shoe'):
    for s in (-1, 1):
        c = (s * at[0], at[1], at[2]); cut = lambda p: p[:, 1] - at[1] - .0195
        soft(f'รองเท้า{s}', lambda p: np.maximum(shoe(p, c), p[:, 1] - at[1] - .125), (c[0] - .07, c[1] - .03, c[2] - .18), (c[0] + .07, c[1] + .15, c[2] + .14), tris, lambda q: ['sole' if v < 0 else 'trim' if z > .068 and m == 'shoe' else m for v, z in zip(cut(q), q[:, 2] - at[2])], h=.0085, cuts=[cut] + [lambda p: p[:, 2] - at[2] - .068] * (m == 'shoe'), sym=False)
def trousers(p, kn, an, hip=(.088, .885, .135), slim=1):
    q = mir(p); kn, an = A(kn), A(an); d = uni(.05, ell(q, (0, .885, .165), (.158, .085, .125)), cone(q, hip, kn, .099 * slim, .07 * slim)); mid_ = (kn + an) / 2 + A([0, 0, .018]); hem = an + A([0, .0, .0]); d = sm(d, chain(q, [kn, mid_, hem], [.069 * slim, .064 * slim, .055], .02), .03)
    ax = (an - kn) / np.linalg.norm(an - kn); d = d + fold(q, kn + A([0, -.01, .06]), (0, 1, .55), .038, .012, (.09, .08, .08)) + fold(q, an + A([0, .06, .0]), ax, .036, .011, (.1, .07, .1), (.25, 0, 0)) + fold(q, (.1, .87, .04), (.35, .3, 1), .052, .01, (.09, .08, .1)); return sM(d, (q - an) @ ax, .01)
def legs(tag, kn, at, hip=(.088, .885, .135), tris=1300, **k):
    an = (at[0], at[1] + .085, at[2] + .035); f = lambda p: trousers(p, kn, an, hip, **k); soft('กางเกง' + tag, f, (-.33, at[1], -.4), (.33, 1.0, .75), tris, 'pants', h=.009, drop=lambda c: c[:, 1] > .955); shoes((at[0], at[1] - .02 - .0, at[2]), 0)
part('legs'); legs('', (.165, .79, -.21), (.165, .3, -.03))
part('legs_scoot'); legs('ส', (.13, .82, -.24), (.12, .36, -.17))

# ---------------------------------------------------------------- หมวก จุดกำเนิดกลางหมวก หน้าไป -z
def lid(p):
    q = mir(p); y, z = p[:, 1], p[:, 2]; d = sup(q, (0, .0, .004), (.137, .15, .16), 2.25); d = sm(d, sup(q, (0, -.066, -.052), (.108, .066, .118), 2.6), .03); d = sm(d, ell(q, (0, .012, .11), (.085, .08, .058)), .06); d = sM(d, -(y + .128 + .1 * np.maximum(z, 0)), .02)
    v = vis(p); d = d + .0065 * np.exp(-((v - .1) / .06) ** 2) * (z < .05) - .002 * (v < .05); d = d + .005 * np.exp(-((np.abs(q[:, 0] - .052 - .05 * (z + .05)) - .0) / .012) ** 2) * (y > .06) * .5; return d
def vis(p): th = np.arctan2(np.abs(p[:, 0]), -p[:, 2] + .012); return np.where(p[:, 2] < .08, ((th / 1.24) ** 4 + (np.abs(p[:, 1] - .014 + .012 * th) / (.064 - .012 * th)) ** 4 + 1e-9) ** .25 - 1, 1)
part('helmet_full')
rimf = lambda p: p[:, 1] + .108 + .1 * np.maximum(p[:, 2], 0)
soft('เปลือก', lid, (-.17, -.16, -.2), (.17, .18, .2), 1100, lambda c: ['#1c2434/10' if a < 0 else 'hatb' if a < .13 or b < 0 else 'hat' for a, b in zip(vis(c), rimf(c))], h=.0085, cuts=[lambda p: vis(p) * .08, lambda p: (vis(p) - .13) * .08, rimf])
for s in (-1, 1):
    bead(f'หมุดชิลด์{s}', (s * .137, .005, -.012), (.014, .04, .04), 'hatb', n=8, m=5); bead(f'ช่องลมบน{s}', (s * .028, .139, -.055), (.028, .02, .055), 'hatb', n=6, m=4, pitch=-.34)
bead('ช่องลมคาง', (0, -.082, -.171), (.066, .02, .016), 'hatb', n=8, m=4)
bead('ช่องลมหลัง', (0, .086, .143), (.08, .026, .05), 'hatb', n=8, m=5)
def half(p):
    q = mir(p); y, z = p[:, 1], p[:, 2]; d = sup(q, (0, .0, .006), (.132, .148, .155), 2.2); d = sM(d, -(y + .012 + .16 * np.maximum(z, 0)), .012); d = sm(d, np.maximum(np.abs(y - .012 + 1.6 * q[:, 0] ** 2 - .2 * (z + .16)) - .006, ell(q * A([1, 0, 1]), (0, 0, -.105), (.105, 1, .1))), .012); return d
part('helmet_half')
hr = lambda p: p[:, 1] - .006 + .16 * np.maximum(p[:, 2], 0) + .16 * np.minimum(p[:, 2] + .13, 0) * 0 + 1.2 * np.where(p[:, 2] < -.12, p[:, 0] ** 2, 0)
soft('เปลือกครึ่ง', half, (-.17, -.08, -.24), (.17, .18, .2), 620, lambda c: ['hatb' if v < 0 else 'hat' for v in hr(c)], h=.008, cuts=[hr], drop=lambda c: (c[:, 1] < -.004) & (np.abs(c[:, 0]) < .1) & (np.abs(c[:, 2]) < .1))
# หน้าและผมใช้ชุดเดียวกับคนในเมือง (folk.blend) หมุนให้หันไป -z แล้วย่อให้อยู่ใต้หมวก
borrow('folk', ['head_m', 'hair_under'], Matrix.Translation((0, -.015, -.046)) @ Matrix.Scale(.95, 4) @ Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Translation((0, 0, -1.5815)))
for s in (-1, 1): tube(f'สายรัด{s}', [(s * .125, -.005, .01), (s * .102, -.09, -.006), (s * .062, -.166, -.026), (0, -.188, -.036)], .0065, 'hatb', n=5, step=2)

# ================================================================ กล่องอาหารท้ายรถ
part('crate')
def shell(name, y0, y1, w, d, mat, r=.045, b=.012, n=2):
    """กล่องมุมมน ลบขอบบนล่าง"""
    def rr(y, i):
        out = []
        for cx, cz, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
            for j in range(n + 1): a = (a0 + j / n) * math.pi / 2; out.append((cx * (w / 2 - r) + math.cos(a) * (r - i), y, .66 + cz * (d / 2 - r) + math.sin(a) * (r - i)))
        return out
    return grid(name, [rr(y0, b), rr(y0 + b, 0), rr(y1 - b, 0), rr(y1, b)], mat, sharp=50)
CB, CD = '#2445cf/0', '#1b35a8/0'
shell('ฐาน', .858, .9, .47, .435, '#1e2029/0'); shell('ตัวกล่อง', .88, 1.27, .492, .455, CB); shell('ฝา', 1.262, 1.345, .512, .474, CD, b=.016); shell('ขอบฝา', 1.254, 1.268, .518, .48, '#e8edf5/2', b=.003)
Z = .66 + .2275; X = .246
for s in (-1, 1):
    for z in (1, -1): block(f'สายรัดกล่อง{s}{z}', (s * .16, 1.075, .66 + z * .229), (.032, .37, .006), '#23252f/0', .0015)
    block(f'สายบนฝา{s}', (s * .16, 1.347, .66), (.032, .006, .4), '#23252f/0', .0015); block(f'ตัวล็อก{s}', (s * .16, 1.258, Z + .013), (.05, .06, .016), '#8e94a3/8', .004); block(f'ลิ้นล็อก{s}', (s * .16, 1.25, Z + .0225), (.026, .026, .008), '#1e2029/8', .002)
    block(f'แถบสะท้อน{s}', (s * .249, 1.05, .66), (.006, .034, .37), '#e8edf5/2', .0015); tube(f'หูข้าง{s}', [(s * .246, 1.15, .58), (s * .275, 1.165, .61), (s * .275, 1.165, .71), (s * .246, 1.15, .74)], .009, '#23252f/0', n=5, step=1)
    for z in (0, 1): block(f'มุม{s}{z}', (s * .213, .93, .66 + (.206 if z else -.206)), (.072, .075, .05), '#1e2029/0', .008)
block('แถบหลัง', (0, .945, Z + .002), (.36, .03, .006), '#e8edf5/2', .0015)
class Flat:
    z = lambda s, x, y: Z; disc = Skin.disc; line = Skin.line
Q = Flat(); Q.disc('ป้ายกล่อง', (0, 1.105), (.245, .2), '#f6f7fa/0', .004, n=20, r=(1,)); smile(Q, 1.105, 1.5, .007)
tube('หูหิ้ว', [(-.07, 1.343, .66), (-.055, 1.372, .66), (.055, 1.372, .66), (.07, 1.343, .66)], .011, '#23252f/0', n=6, step=1)

# ================================================================ ของสวมของไรเดอร์
part('coat')
def coat(p):
    """เสื้อกันฝน: ตัวโคร่ง ชายยาวคลุมสะโพก มีฮู้ดพับที่หลังคอ"""
    q = mir(p); y, z = p[:, 1], p[:, 2]; t = torso(p, .024); s = uni(.035, cone(q, SH, EL, .1, .083), cone(q, EL, (.32, 1.055, -.262), .083, .07)); s = np.where(z < -.15, sM(s, -(z + .262), .008), s)
    t = uni(.06, t, ell(q, (0, .87, .2), (.205, .15, .16))); t = sm(t, cone(q, (.09, .885, .1), (.166, .8, -.215), .118, .09), .05); d = sm(t, s, .055); cut = .735 - y; d = sM(d, cut, .01); d = sM(d, -(z + .272) , .01)
    d = sm(d, ell(q, (0, 1.362, .145), (.115, .062, .062)), .035); d = sm(d, np.maximum(cone(q, (0, 1.36, .05), (0, 1.44, .035), .096, .086), y + .3 * (z - .05) - 1.425), .02)
    return d + fold(q, (.17, 1.12, .14), (-.3, 1, .1), .062, .009, (.1, .13, .1)) + fold(q, (.12, .84, .3), (1, .25, 0), .07, .009, (.16, .13, .16)) + fold(q, (.3, 1.09, -.06), (-.2, .35, 1), .044, .009, (.1, .1, .09)) + fold(q, (.0, 1.33, .19), (0, 1, .4), .04, .006, (.1, .05, .06)) + fold(q, (.16, .84, -.08), (.3, .3, 1), .06, .008, (.1, .1, .1))
soft('กันฝน', coat, (-.5, .68, -.4), (.5, 1.52, .5), 2000, lambda c: ['#e8edf5/2' if core(c[i:i + 1])[0] and abs(spine(c[i:i + 1])[0] - 1.1) < .016 else '#ffd23a/8' for i in range(len(c))], h=.011, cuts=[*bandAt(1.1, .016), lambda p: p[:, 2] + .26])
hem(-.26)
part('duck')
Y = '#ffdc3a/8'
def duck(p): q = mir(p); d = uni(.02, ell(q, (0, 1.764, .05), (.08, .058, .104)), chain(q, [(0, 1.775, .135), (0, 1.808, .168)], [.034, .012], .01)); d = sM(d, 1.716 - p[:, 1], .012); d = uni(.022, d, ell(q, (0, 1.848, -.018), (.056, .055, .056))); return sm(d, ell(q, (.07, 1.772, .058), (.02, .033, .062)), .008)
soft('เป็ด', duck, (-.13, 1.69, -.12), (.13, 1.93, .22), 420, Y, h=.008)
bead('ปากเป็ดบน', (0, 1.842, -.082), (.056, .02, .058), '#f0642c/8', n=8, m=4, pitch=-.12); bead('ปากเป็ดล่าง', (0, 1.83, -.076), (.044, .014, .044), '#d9501f/8', n=7, m=3)
for s in (-1, 1): bead(f'ตาเป็ด{s}', (s * .036, 1.863, -.06), (.018, .022, .014), '#1e2029/8', n=7, m=4, yaw=s * .6)

save('people')

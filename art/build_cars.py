"""รถในถนน -> art/cars.blend (sedan, taxi, pickup, tuktuk, bus, moto, moto_man, parked, stall, signal)
คำเตือน: รันแล้วทับ cars.blend ถ้าแก้โมเดลด้วยมือไปแล้ว ใช้ export.py อย่างเดียว
หนึ่งคันวาดเป็นก้อนเดียวหลายสิบคัน จึงคุมสามเหลี่ยม: sub=0 ทั้งไฟล์ ตำแหน่งไฟต้องตรงกับ LAMPS ใน src/world/models.js"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import *

PT, MATTE_T = '#ffffff/9', '#ffffff/5'        # ย้อมตามคัน
LOW = '#fefefe/9'                              # ครึ่งล่างของเก๋ง แท็กซี่ทาสีที่สอง
BK, BKG, TY, WELL = '#23252d/0', '#1d1f28/8', '#1a1b21/0', '#121318/0'
GLS, CR, AL, LAMP, TAIL, AMB, WH, INK = '#26313f/10', '#c8cdd8/11', '#aab0bd/8', '#fdf6e2/2', '#c81d22/6', '#ff9d2a/8', '#f4f5f8/0', '#2b2e3c/0'
STEEL = '#7d8392/8'
SKIN = '#c98d64/0'
V = Vector

# ---------------------------------------------------------------- เครื่องมือเฉพาะไฟล์นี้
def raw(verts, faces, mats, sharp=38):
    """ผิวเปิดได้ ทิศหน้าตามที่ส่งมา mats เป็นชื่อเดียวหรือหนึ่งชื่อต่อหน้า"""
    me = bpy.data.meshes.new('m'); me.from_pydata([P(*v) for v in verts], [], faces)
    names = [mats] * len(faces) if isinstance(mats, str) else mats; uniq = list(dict.fromkeys(names))
    for n in uniq: me.materials.append(MAT_(n))
    for p, n in zip(me.polygons, names): p.material_index = uniq.index(n); p.use_smooth = True
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(me); bm.free()
    me.set_sharp_from_angle(angle=math.radians(sharp)); o = bpy.data.objects.new('m', me); lib.group.objects.link(o); return o
def area(q):
    a = V((0, 0, 0))
    for i in range(1, len(q) - 1): a += (V(q[i]) - V(q[0])).cross(V(q[i + 1]) - V(q[0]))
    return a
def patch(rows, mat, away, both=False, inv=False, **k):
    """ตารางจุดเปิดขอบ หันหน้าออกจากจุด away"""
    R, C = len(rows), len(rows[0]); v = [tuple(p) for r in rows for p in r]; f = [(i * C + j, i * C + j + 1, (i + 1) * C + j + 1, (i + 1) * C + j) for i in range(R - 1) for j in range(C - 1)]
    s = 0
    for q in f: pts = [v[i] for i in q]; s += area(pts).dot(sum((V(p) for p in pts), V((0, 0, 0))) / 4 - V(away))
    if (s < 0) != inv: f = [q[::-1] for q in f]
    o = raw(v, f, mat, **k)
    if both: raw(v, [q[::-1] for q in f], mat, **k)
    return o
def box(c, s, mat, pitch=0, yaw=0, taper=1, skip=''):
    """กล่องหกหน้า taper = ย่อด้านบน skip = หน้าที่ไม่มีใครเห็น"""
    v = []; cp, sp, cy, sy = math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw)
    for x in (-.5, .5):
        for y in (-.5, .5):
            for z in (-.5, .5):
                q = taper if y > 0 else 1; X, Y, Z = x * s[0] * q, y * s[1], z * s[2] * q; Y, Z = Y * cp - Z * sp, Y * sp + Z * cp; X, Z = X * cy + Z * sy, -X * sy + Z * cy; v.append((c[0] + X, c[1] + Y, c[2] + Z))
    F = {'l': (0, 1, 3, 2), 'r': (4, 6, 7, 5), 'd': (0, 4, 5, 1), 'u': (2, 3, 7, 6), 'f': (0, 2, 6, 4), 'b': (1, 5, 7, 3)}
    return raw(v, [f for n, f in F.items() if n not in skip], mat, sharp=20)
def bean(c, s, mat, n=8, e=2.6, yaw=0, pitch=0, prof=((-.5, .55), (-.2, 1), (.25, 1), (.5, .6))):
    """ก้อนมนเบา แกนยาวตาม z"""
    x, y, z = c; w, h, d = s; rows = []; cp, sp, cy, sy = math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw)
    for f, g in prof:
        row = []
        for X, Y, Z in ring(0, 0, f * d, w * g, h * g, n=n, e=e): Y, Z = Y * cp - Z * sp, Y * sp + Z * cp; row.append((x + X * cy + Z * sy, y + Y, z - X * sy + Z * cy))
        rows.append(row)
    return grid('b', rows, mat, sharp=50)
def ball(c, s, mat, n=8, m=5):
    """ทรงรีแกนตั้ง"""
    rows = []
    for i in range(1, m): a = i / m * math.pi; rows.append([(c[0] + math.cos(t / n * TAU) * math.sin(a) * s[0] / 2, c[1] - math.cos(a) * s[1] / 2, c[2] + math.sin(t / n * TAU) * math.sin(a) * s[2] / 2) for t in range(n)])
    return grid('b', rows, mat, sharp=70)
def T(pts, r, mat, n=5, step=1): return tube('t', pts, r, mat, n=n, step=step)
def L(rings, mat, **k): return loft('l', rings, mat, sub=0, **k)
def plate(c, s=1, yaw=0, pitch=0, back=True):
    """ป้ายทะเบียนสมมติ มีแต่แถบ ไม่มีตัวอักษรจริง"""
    d = 1 if back else -1; box(c, (.44 * s, .16 * s, .016), WH, skip='f' if back else 'b')
    for x, y, w, h in ((0, .028, .22, .045), (0, -.035, .34, .03)): patch([[(c[0] + (x + a * w / 2) * s, c[1] + (y + b * h / 2) * s, c[2] + d * .011) for a in (-1, 1)] for b in (-1, 1)], INK, (c[0], c[1], c[2] - d))

class Shell:
    """ผิวรอบตัวรถครึ่งขวา G[แถวจากล่างขึ้นบน][จากกลางหน้าไปกลางท้าย] แล้วสะท้อนไปซ้าย"""
    def __init__(s, G): s.G = [[V(p) for p in r] for r in G]; s.R, s.C = len(G), len(G[0])
    def at(s, u, v):
        i, j = min(int(max(v, 0)), s.R - 2), min(int(max(u, 0)), s.C - 2); a, b = v - i, u - j; g = s.G
        return (g[i][j] * (1 - b) + g[i][j + 1] * b) * (1 - a) + (g[i + 1][j] * (1 - b) + g[i + 1][j + 1] * b) * a
    def nrm(s, u, v): e = .2; n = (s.at(min(u + e, s.C - 1), v) - s.at(max(u - e, 0), v)).cross(s.at(u, min(v + e, s.R - 1)) - s.at(u, max(0, v - e))).normalized(); return -n if s.flip else n
    @property
    def flip(s):
        if not hasattr(s, '_f'):
            m = sum((p for r in s.G for p in r), V((0, 0, 0))) / (s.R * s.C); m.x = 0; t = 0; u = s.C // 2 - .5; v = (s.R - 1) / 2; e = .3
            s._f = (s.at(u + e, v) - s.at(u - e, v)).cross(s.at(u, v + e) - s.at(u, v - e)).x < 0
        return s._f
    def build(s, mat, sharp=38):
        """mat(แถว, ช่อง, ข้าง) คืนชื่อวัสดุ หรือ None = เจาะช่อง"""
        v, f, m = [], [], []
        for sd in (1, -1):
            o = len(v); v += [(p.x * sd, p.y, p.z) for r in s.G for p in r]
            for i in range(s.R - 1):
                for j in range(s.C - 1):
                    c = mat(i, j, sd) if callable(mat) else mat
                    if not c: continue
                    q = [o + i * s.C + j, o + i * s.C + j + 1, o + (i + 1) * s.C + j + 1, o + (i + 1) * s.C + j]; f.append(q[::-1] if (sd < 0) != s.flip else q); m.append(c)
        return raw(v, f, m, sharp=sharp)
    def uz(s, z, v=None):
        """ช่องที่ผิวข้างอยู่ตรงระยะ z"""
        v = (s.R - 1) / 2 if v is None else v; js = [j for j in range(s.C - 1) if s.at(j, v).z <= z <= s.at(j + 1, v).z] or [0 if z < 0 else s.C - 2]; j = js[len(js) // 2]; a, b = s.at(j, v).z, s.at(j + 1, v).z; return j + max(0, min(1, (z - a) / ((b - a) or 1)))
    def vy(s, u, y):
        for i in range(s.R - 1):
            a, b = s.at(u, i).y, s.at(u, i + 1).y
            if a <= y <= b: return i + (y - a) / ((b - a) or 1)
        return 0 if y < s.at(u, 0).y else s.R - 1
    def cuts(s, a, b): return [a] + [k for k in range(int(a) + 1, math.ceil(b)) if a + .02 < k < b - .02] + [b]
    def decal(s, us, vs, mat, lift=.008, skirt=False, sides=(1, -1), deep=.03, breaks=True):
        """แผ่นแนบผิว vs(ความคืบ 0..1) คืน (ล่าง, บน) เป็นเลขแถว หรือค่าคงที่ ข้าม u=0 ได้โดยใช้ (-u, u)"""
        U = s.cuts(*us) if breaks else list(us); a, b = U[0], U[-1]; fn = vs if callable(vs) else lambda t: vs; cols = []
        for u in U:
            v0, v1 = fn((u - a) / (b - a)); cols.append([s.at(u, v) + s.nrm(u, v) * lift for v in s.cuts(v0, v1)] if not callable(vs) else [s.at(u, v0 + (v1 - v0) * t) + s.nrm(u, v0 + (v1 - v0) * t) * lift for t in (0, .5, 1)])
        inn = []
        if skirt:
            edge = cols[0][::-1] + [c[0] for c in cols[1:]] + cols[-1][1:] + [c[-1] for c in cols[-2:0:-1]]; k = V((0, sum(p.y for p in edge) / len(edge), sum(p.z for p in edge) / len(edge))); mid = sum(edge, V((0, 0, 0))) / len(edge); n = s.nrm((a + b) / 2, sum(fn(.5)) / 2)
        for sd in sides:
            M = lambda p: (p.x * sd, p.y, p.z); r = [[M(p) for p in c] for c in cols]; m = s.at((a + b) / 2, sum(fn(.5)) / 2) - s.nrm((a + b) / 2, sum(fn(.5)) / 2) * .6; patch(r, mat, M(m))
            if skirt: e = edge + [edge[0]]; patch([[M(p) for p in e], [M(p - n * deep) for p in e]], mat, M(mid - n * deep / 2))
    def vline(s, z, y0, y1, w=.014, mat=WELL, lift=.004, sides=(1, -1)):
        u = s.uz(z); vs = s.cuts(s.vy(u, y0), s.vy(u, y1)); q = [s.at(u, v) + s.nrm(u, v) * lift for v in vs]
        for sd in sides: patch([[(p.x * sd, p.y, p.z - w / 2), (p.x * sd, p.y, p.z + w / 2)] for p in q], mat, (0, 1, z))
    def hline(s, y, z0, z1, w=.014, mat=WELL, lift=.004, sides=(1, -1)):
        us = s.cuts(s.uz(z0), s.uz(z1)); q = [s.at(u, s.vy(u, y)) + s.nrm(u, s.vy(u, y)) * lift for u in us]
        for sd in sides: patch([[(p.x * sd, p.y - w / 2, p.z), (p.x * sd, p.y + w / 2, p.z)] for p in q], mat, (0, y, (z0 + z1) / 2))
def lid(edge, mat, crown, fr=(-1, -.6, 0, .6, 1), keep=lambda j, i: True, sharp=38):
    """ฝาบน เชื่อมขอบขวาไปซ้าย crown(ช่อง) = ความนูนกลาง"""
    v, f = [], []; n = len(fr)
    for j, p in enumerate(edge): v += [(p[0] * a, p[1] + crown(j) * (1 - abs(a) ** 2.2), p[2]) for a in fr]
    for j in range(len(edge) - 1):
        for i in range(n - 1):
            if keep(j, i): f.append((j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1))
    return raw(v, f, mat, sharp=sharp)
def curve(keys):
    """ค่าเรียบตามระยะ z"""
    def f(z):
        if z <= keys[0][0]: return keys[0][1]
        for (a, A), (b, B) in zip(keys, keys[1:]):
            if z <= b: t = (z - a) / (b - a); return A + (B - A) * t * t * (3 - 2 * t)
        return keys[-1][1]
    return f
ARC = [math.radians(a) for a in (196, 162, 132, 104, 76, 48, 18, -16)]
def body(nose, tail, wheels, hw, r, R, bot, levels, top, inset, mids, flare=.02):
    """สร้างผิวข้างตัวถังพร้อมซุ้มล้อ nose/tail = จุด (x, z) มุมรถมองจากบน inset(แถว, หน้า/ข้าง/ท้าย) = ยุบเข้า"""
    cols = [(x, z, bot, 0) for x, z in nose]
    for n, wz in enumerate(wheels):
        cols += [(hw, wz + math.cos(a) * R, max(bot, r + math.sin(a) * R), flare * max(0, math.sin(a)) ** .5) for a in ARC]
        if n < len(wheels) - 1: cols += [(hw, z, bot, 0) for z in mids]
    cols += [(x, z, bot, 0) for x, z in tail]; G = [[] for _ in range(len(levels) + 1)]
    for j, (x, z, b, fl) in enumerate(cols):
        a, c = cols[max(0, j - 1)], cols[min(len(cols) - 1, j + 1)]; nx, nz = c[1] - a[1], a[0] - c[0]
        if j in (0, len(cols) - 1): nx, nz = 0, -1 if j == 0 else 1
        l = math.hypot(nx, nz); nx /= l; nz /= l; t = top(z); Y = [q(t) if callable(q) else q for q in levels] + [t]
        for i, y in enumerate(Y):
            y = max(y, b + i * .016); w = abs(nz) ** 1.5; k = inset(i)[0 if nz < 0 else 2] * w + inset(i)[1] * (1 - w); k -= fl * max(0, 1 - i / 4); G[i].append((x - nx * k, y, z - nz * k))
    return Shell(G), cols
def wells(cols, wheels, hw, r, R, bot, inner=.38):
    """ผนังในซุ้มล้อกับพื้นใต้ท้องรถ"""
    for wz in wheels:
        for s in (-1, 1): patch([[(s * x, max(bot, r + math.sin(a) * R), wz + math.cos(a) * R) for a in ARC] for x in (hw - .0, hw - inner)], WELL, (s * hw, r + 2, wz))
def flat(p, mat, up=1): return patch(p, mat, (0, p[0][0][1] - up, p[0][0][2]))

def wheel(x, z, r, w=.2, n=16, style='mag'):
    """ล้อรถยนต์ เห็นเฉพาะด้านนอก"""
    s = 1 if x > 0 else -1; prof = [(-w, r), (-.03, r), (.022, r * .92), (.03, r * .7), (.012, r * .66), (-.03, r * .6), (-.03, 0)]; mt = [TY, TY, TY, AL, AL, BKG]
    if style == 'steel': prof = [(-w, r), (-.03, r), (.03, r * .92), (.036, r * .66), (.0, r * .6), (.035, r * .36), (.05, r * .16), (.05, 0)]; mt = [TY, TY, TY, AL, AL, STEEL, BKG]
    v, f, m = [], [], []
    for a, q in prof: v += [(x + s * a, r + math.sin(i / n * TAU) * q, z + math.cos(i / n * TAU) * q) for i in range(n)]
    for i in range(len(prof) - 1):
        for j in range(n):
            q = (j + 1) % n; g = (i * n + j, i * n + q, (i + 1) * n + q, (i + 1) * n + j) if prof[i + 1][1] else (i * n + j, i * n + q, (i + 1) * n + j); f.append(g if s < 0 else g[::-1]); m.append(mt[i])
    raw(v, f, m, sharp=30)
    if style == 'steel':
        for i in range(6): a = i / 6 * TAU; q = lambda R, d, X: (x + s * X, r + math.sin(a + d) * r * R, z + math.cos(a + d) * r * R); patch([[q(.4, -.16, .036), q(.4, .16, .036)], [q(.52, -.16, .02), q(.52, .16, .02)]], WELL, (0, r, z))
    if style == 'mag':
        v, f = [], []
        for i in range(5):
            a = i / 5 * TAU + .3; o = len(v)
            for q, t, d in ((r * .12, .07, .022), (r * .64, .045, .012)):
                for e, dd in ((-1, -.03), (-.7, d), (.7, d), (1, -.03)): X = x + s * dd; Y, Z = q, e * t * r / .37; v.append((X, r + math.sin(a) * Y + math.cos(a) * Z, z + math.cos(a) * Y - math.sin(a) * Z))
            for j in range(3): g = (o + j, o + j + 1, o + 5 + j, o + 4 + j); f.append(g if s > 0 else g[::-1])
        k = len(v); v += [(x + s * .028, r + math.sin(i / 6 * TAU) * r * .16, z + math.cos(i / 6 * TAU) * r * .16) for i in range(6)]; f.append(tuple(range(k, k + 6)) if s < 0 else tuple(range(k + 5, k - 1, -1))); raw(v, f, AL, sharp=30)
def handle(sh, z, y, w=.2):
    u = sh.uz(z); p = sh.at(u, sh.vy(u, y))
    for s in (-1, 1): box((s * (p.x + .012), y, z), (.04, .032, w), CR, skip='l' if s > 0 else 'r')
def mirror(x, y, z, mat=PT, s=1):
    for d in (-1, 1):
        T([(d * (x - .14), y - .06, z + .03), (d * x, y - .02, z)], .02, BKG, n=4); bean((d * x, y, z), (.2 * s, .15 * s, .12), mat, prof=((-.5, .5), (-.1, .95), (.5, 1))); patch([[(d * x + a * .08 * s, y + b * .055 * s, z + .064) for a in (-1, 1)] for b in (-1, 1)], '#8fa3b8/11', (d * x, y, z))

def cabin(cols, mats, top_mat, crown, pillars, bulge=.03, rail=(1.82, 2), seal=.12):
    """ห้องโดยสาร cols = [(ฐาน x,y,z), (หลังคา x,y,z)] กระจกยุบกว่าเสา"""
    G = [[], [], []]
    for b, t in cols: b, t = V(b), V(t); m = (b + t) / 2; o = V((b.x, 0, b.z - (cols[0][0][2] + cols[-1][0][2]) / 2)); m += o.normalized() * bulge; G[0].append(b); G[1].append(m); G[2].append(t)
    s = Shell(G); s.build(GLS, sharp=30); e = len(cols) - 1
    s.decal((0, e), rail, top_mat, lift=.018); s.decal((0, e), (0, seal), BK, lift=.012)
    for a, b, m in pillars: s.decal((a, b), (0.05, 1.9), m, lift=.02, skirt=True, deep=.028)
    edge = [s.at(j, 2) + (s.nrm(j, 1.9) * .018) for j in range(e + 1)]; edge[0].x = edge[-1].x = 0; lid(edge, top_mat, crown); return s

# ---------------------------------------------------------------- เก๋งสี่ประตู
def sedan():
    nose = [(0, -2.47), (.42, -2.45), (.74, -2.39), (.93, -2.28), (1.01, -2.12)]; tail = [(1.02, 2.1), (.96, 2.32), (.78, 2.43), (.42, 2.475), (0, 2.49)]; WZ = (-1.5, 1.5)
    top = curve([(-2.47, .88), (-1.9, .94), (-.9, 1.0), (.6, 1.045), (1.7, 1.06), (2.2, 1.05), (2.49, 1.0)])
    INS = [(.12, .07, .1), (.03, .015, .02), (0, 0, 0), (.025, 0, .03), (.05, .022, .035), (.16, .085, .1)]
    sh, cols = body(nose, tail, WZ, 1.045, .37, .46, .23, [.23, .33, .56, .71, lambda t: t - .07], top, lambda i: INS[i], [-.4, .4])
    sh.build(lambda i, j, s: BK if i == 0 else LOW if i < 3 else PT)
    e = sh.G[-1]; lid(e, PT, lambda j: 0 if j in (0, len(e) - 1) else min(.05, .02 + .02 * min(j, len(e) - 1 - j)), keep=lambda j, i: not (i in (1, 2) and -.75 < (e[j].z + e[j + 1].z) / 2 < 1.5))
    wells(cols, WZ, 1.03, .37, .46, .23); box((0, .52, 0), (1.44, .62, 4.2), WELL, skip='u')
    for s in (-1, 1): [wheel(s * 1.02, z, .37) for z in WZ]
    cab = cabin([((0, .985, -1.12), (0, 1.6, -.3)), ((.46, .98, -1.08), (.36, 1.592, -.285)), ((.8, .97, -.95), (.6, 1.57, -.22)), ((.915, .98, -.8), (.69, 1.55, -.1)), ((.95, 1.02, .3), (.735, 1.565, .3)), ((.95, 1.025, .4), (.735, 1.565, .4)), ((.925, 1.04, 1.22), (.7, 1.55, 1.02)), ((.8, 1.05, 1.68), (.6, 1.555, 1.26)), ((.46, 1.06, 1.86), (.36, 1.58, 1.35)), ((0, 1.065, 1.9), (0, 1.588, 1.37))],
        None, PT, lambda j: [0, .02, .05, .065, .07, .07, .065, .05, .02, 0][j], [(2, 3, PT), (4, 5, BKG), (6, 7, PT)])
    # เส้นรอยต่อประตู ฝากระโปรงหน้าและท้าย
    for z, a in ((-.78, .34), (.35, .34), (1.16, .8)): sh.vline(z, a, .985 if z < 1 else 1.02)
    sh.hline(.34, -.78, .98)
    handle(sh, .16, .88); handle(sh, 1.0, .9); mirror(1.05, 1.1, -.76, PT)
    # หน้า: ไฟ กระจัง ช่องลม กันชน
    sh.decal((1.05, 3.6), lambda t: (2.62 + .25 * t, 4.12 + .3 * t), BKG, lift=.008); sh.decal((1.2, 3.4), lambda t: (2.78 + .2 * t, 4.0 + .3 * t), LAMP, lift=.02, skirt=True); sh.decal((3.42, 3.95), (2.95, 4.25), AMB, lift=.014)
    sh.decal((0, 1.06), (2.6, 4.05), BKG, lift=.008); [sh.decal((0, 1.0), v, CR, lift=.02) for v in ((2.86, 2.95), (3.4, 3.62))]; sh.decal((0, 1.02), (4.0, 4.16), CR, lift=.016); sh.decal((0, 1.35), (1.1, 1.9), WELL, lift=.007); sh.decal((1.75, 2.4), (1.25, 1.75), BK, lift=.008)
    plate((0, .47, -2.485), 1, back=False)
    # ท้าย: ไฟพาดมุม ฝากระโปรงท้าย กันชน ท่อ
    n = sh.C - 1; sh.decal((n - 3.7, n - 1.25), lambda t: (3.05, 4.3 - .1 * t), TAIL, lift=.018, skirt=True); sh.decal((n - 1.7, n - 1.3), (3.2, 3.8), '#eceef4/8', lift=.024)
    sh.decal((n - 1.2, n), (3.0, 3.06), WELL, lift=.004); sh.decal((n - 1.2, n), (4.05, 4.2), CR, lift=.01); sh.decal((n - 2.2, n), (1.0, 1.6), BK, lift=.01); plate((0, .79, 2.475)); T([(.62, .27, 2.2), (.62, .27, 2.47)], .035, CR, n=6)
    sh.decal((n - 2.6, n - 1.9), (1.75, 1.95), TAIL, lift=.008)
    # ขอบฝากระโปรงและที่ปัดน้ำฝน
    for s in (-1, 1): T([(s * .55, 1.0, -1.13), (s * .12, 1.05, -1.07)], .009, BK, n=3)
    T([(.5, 1.55, 1.2), (.52, 1.78, 1.42)], .007, BK, n=3)
    return sh, cab
part('sedan'); S0, _ = sedan()
# แท็กซี่: วางทับเก๋ง ป้ายไฟ แถบข้าง มาตรค่าโดยสาร
part('taxi')
box((0, 1.665, .06), (.86, .045, .3), BKG); bean((0, 1.775, .06), (.74, .2, .24), '#ffe9a0/4', n=8, e=5, prof=((-.5, .86), (-.3, 1), (.3, 1), (.5, .86)))
for d in (-1, 1): [box((x, 1.775, .06 + d * .121), (w, .05, .006), '#c8343c/0', skip='f' if d > 0 else 'b') for x, w in ((-.2, .1), (-.06, .1), (.08, .1), (.21, .08))]
[S0.hline(.735, a, b, w=.03, mat='#f4f5f8/8', lift=.006) for a, b in ((-1.02, 1.0), (2.0, 2.2))]; box((-.32, 1.13, -.83), (.16, .1, .05), '#ff5a3a/4')
for i in range(6): S0.vline(-.6 + i * .14, .59, .66, w=.07, mat='#c8343c/8', lift=.005)

# ---------------------------------------------------------------- กระบะบรรทุกของ
part('pickup')
def pickup():
    nose = [(0, -2.85), (.45, -2.83), (.8, -2.77), (1.0, -2.66), (1.07, -2.5)]; WZ = (-1.8,); hw, r, R, bot = 1.09, .43, .55, .5
    top = curve([(-2.85, 1.05), (-2.4, 1.1), (-1.5, 1.16), (0, 1.2), (.5, 1.22)])
    INS = [(.1, .06, .02), (.0, .01, .0), (0, 0, 0), (.04, 0, 0), (.05, .015, .015), (.12, .07, .07)]
    sh, cols = body(nose, [(hw, -.4), (hw, .42), (hw - .05, .44), (0, .44)], WZ, hw, r, R, bot, [bot, .6, .76, .92, lambda t: t - .09], top, lambda i: INS[i], [])
    sh.build(lambda i, j, s: BK if i == 0 else PT); e = sh.G[-1]; lid(e, PT, lambda j: 0 if j in (0, len(e) - 1) else min(.05, .02 + .015 * j), keep=lambda j, i: not (i in (1, 2) and (e[j].z + e[j + 1].z) / 2 > -1.2)); wells(cols, WZ, hw - .02, r, R, bot)
    # กระบะหลัง
    WB = (1.8,); t2 = lambda z: 1.33; INB = [(0, .05, .05), (0, .01, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, .0, .0)]
    b, cb = body([(0, .5), (hw - .05, .5), (hw, .52)], [(hw, 2.72), (hw - .03, 2.8), (.7, 2.82), (0, 2.82)], WB, hw, r, R, bot + .06, [bot + .06, .64, .76, .98, 1.27], t2, lambda i: INB[i], [])
    b.build(lambda i, j, s: BK if i == 0 else PT); wells(cb, WB, hw - .02, r, R, bot + .06); w = hw - .09; F = [(0, .58), (w, .58), (w, 2.74), (0, 2.74)]; e = [(0, .5), (hw, .5), (hw, 2.82), (0, 2.82)]
    for s in (-1, 1):
        patch([[(s * x, y, z) for x, z in F] for y in (.9, 1.33)], BK, (s * 9, 1.1, 1.6))
        patch([[(s * x, 1.335, z) for x, z in q] for q in (e, F)], BKG, (0, 0, 1.6))
    flat([[(-w, .9, .58), (w, .9, .58)], [(-w, .9, 2.74), (w, .9, 2.74)]], '#3a3d48/0'); box((0, .7, -1.8), (1.5, .6, 1.4), WELL, skip='u'); box((0, .68, .8), (1.5, .46, 3.8), WELL, skip='u')
    for s in (-1, 1): patch([[(s * .74, y, z) for z in (1.2, 2.4)] for y in (.5, 1.05)], WELL, (0, .8, 1.8)); wheel(s * 1.06, -1.8, r, .24, style='steel'); wheel(s * 1.06, 1.8, r, .24, style='steel'); box((s * 1.02, .47, -.45), (.2, .05, 1.35), CR); box((s * 1.0, .36, 2.42), (.24, .3, .02), TY)
    cabin([((0, 1.15, -1.62), (0, 1.8, -1.05)), ((.48, 1.14, -1.58), (.4, 1.792, -1.03)), ((.86, 1.13, -1.46), (.68, 1.77, -.95)), ((.955, 1.14, -1.32), (.77, 1.75, -.84)), ((.99, 1.17, -.42), (.81, 1.765, -.42)), ((.99, 1.17, -.31), (.81, 1.765, -.31)), ((.98, 1.18, .12), (.8, 1.76, .08)), ((.95, 1.18, .38), (.76, 1.755, .3)), ((.8, 1.19, .41), (.66, 1.775, .32)), ((0, 1.19, .41), (0, 1.79, .32))],
        None, PT, lambda j: [0, .02, .05, .065, .07, .07, .06, .04, .02, 0][j], [(2, 3, PT), (4, 5, BKG), (6, 8, PT)], bulge=.02)
    for z in (-1.28, -.36): sh.vline(z, .62, 1.12)
    sh.hline(.62, -1.2, -.36); handle(sh, -.52, 1.0, .22); mirror(1.13, 1.32, -1.32, BKG, 1.15)
    # หน้าทรงงาน กันชนเหล็ก
    sh.decal((1.15, 3.7), lambda t: (2.1, 4.15 + .1 * t), BKG, lift=.008); sh.decal((1.3, 3.2), lambda t: (2.3, 4.0), LAMP, lift=.02, skirt=True); sh.decal((3.25, 3.65), (2.4, 4.05), AMB, lift=.016)
    sh.decal((0, 1.1), (2.0, 4.25), BKG, lift=.008); [sh.decal((0, 1.05), v, CR, lift=.02) for v in ((2.2, 2.3), (2.55, 2.65), (2.9, 3.1), (3.7, 4.0))]
    L([ring(0, .62, z, w, h, n=8, e=5) for z, w, h in ((-2.93, 1.5, .1), (-2.91, 1.7, .17), (-2.82, 2.02, .19), (-2.62, 2.1, .16))], CR); plate((0, .63, -2.945), .95, back=False)
    # ท้าย: ฝาท้าย ไฟ กันชน
    n = b.C - 1; b.decal((n - 2.95, n - .92), (2.0, 3.0), TAIL, lift=.014, skirt=True); b.decal((n - 1.15, n - .95), (2.2, 2.8), '#eceef4/8', lift=.02)
    for x in (-1, 1): box((x * .99, 1.15, 2.826), (.012, .3, .006), WELL, skip='f')
    patch([[(a * .8, y, 2.829) for a in (-1, 1)] for y in (1.06, 1.26)], '#e4e6ec/9', (0, 1.2, 0)); box((0, 1.24, 2.835), (.2, .05, .03), CR, skip='f'); box((0, .56, 2.83), (1.9, .12, .1), CR); plate((0, .84, 2.835))
    # โครงเหล็กหลังเก๋ง และของบรรทุก
    for s in (-1, 1): T([(s * .84, 1.3, .62), (s * .84, 1.8, .62)], .025, BKG, n=5)
    for y in (1.55, 1.8): T([(-.84, y, .62), (.84, y, .62)], .025, BKG, n=5)
    def crate(x, y, z, w, h, d, c, cc):
        box((x, y + h / 2, z), (w, h, d), c, skip='d')
        for i in range(2):
            yy = y + h * (.33 + .34 * i); e = [(x - w / 2 - .004, z + d / 2 + .004), (x + w / 2 + .004, z + d / 2 + .004), (x + w / 2 + .004, z - d / 2 - .004), (x - w / 2 - .004, z - d / 2 - .004)]; patch([[(a, q, b) for a, b in e + e[:1]] for q in (yy - .016, yy + .016)], cc, (x, yy, z))
    crate(-.52, .9, 1.1, .74, .4, .72, '#d9a55a/0', '#8a6236/0'); crate(-.5, 1.3, 1.08, .66, .34, .64, '#c99650/0', '#8a6236/0')
    box((.4, 1.1, 1.05), (.86, .4, .66), '#eef1f5/0', skip='d'); box((.4, 1.34, 1.05), (.9, .09, .7), '#4a8fd8/8', skip='d')
    for x, y, z, yw in ((-.42, 1.0, 1.95, .1), (-.4, 1.18, 1.98, -.15), (-.44, 1.35, 1.93, .06), (.05, 1.0, 2.45, 1.6)): bean((x, y, z), (.62, .24, .86), '#e6dcc4/0', n=8, e=3, yaw=yw, prof=((-.5, .35), (-.36, .9), (0, 1.02), (.36, .9), (.5, .35)))
    tube('g', [(.62, .9, 2.05), (.62, 1.3, 2.05), (.62, 1.4, 2.05), (.62, 1.45, 2.05)], [.17, .17, .12, .05], '#3f9f6a/8', n=10, step=1); tube('g', [(.62, 1.45, 2.05), (.62, 1.53, 2.05)], [.08, .08], '#4a4e5c/8', n=6, step=1)
    tube('k', [(.22, .9, 1.72), (.22, 1.12, 1.72)], [.15, .2], '#c8343c/0', n=8, step=1)
    for i in range(5): a = i * 1.257; ball((.22 + math.cos(a) * .1, 1.15, 1.72 + math.sin(a) * .1), (.15, .15, .15), '#ff9d2a/0', n=5, m=4)
pickup()

# ---------------------------------------------------------------- ตุ๊กตุ๊ก
part('tuktuk')
def tuktuk():
    YEL = '#ffc94a/8'; SEAT, SEAT2 = '#c8343c/8', '#e8e2d2/8'
    # ตอนหลัง: ถังโดยสาร
    G = []; pl = [(.0, .42), (.66, .42), (.7, .5), (.7, 1.2), (.7, 1.52), (.62, 1.68), (.4, 1.735), (0, 1.75)]
    for y, k in ((.24, .06), (.3, .01), (.52, .0), (.84, .0), (.93, .03)): G.append([(x - (k if x else 0), y, z - (k if z > 1.6 else 0)) for x, z in pl])
    b = Shell(G); b.build(lambda i, j, s: BK if i == 0 else PT); n = b.C - 1; IN = [(.0, .5), (.58, .5), (.58, 1.55), (.5, 1.6), (0, 1.6)]
    for s in (-1, 1): patch([[(s * x, .93, z) for x, z in q] for q in ([(0, .42), (.67, .42), (.67, 1.49), (.59, 1.65), (0, 1.72)], IN)], PT, (0, 0, 1))
    # บังโคลนครอบล้อหลัง
    for s in (-1, 1):
        A = [math.radians(a) for a in (200, 172, 142, 112, 82, 52, 22, -8)]; arc = lambda x, R: [(s * x, .3 + math.sin(a) * R, 1.05 + math.cos(a) * R) for a in A]
        patch([arc(.68, .43), arc(.82, .425), arc(.875, .395), arc(.88, .36)], PT, (s * .6, .3, 1.05)); patch([arc(.88, .36), arc(.7, .36)], WELL, (s * .8, 3, 1.05)); patch([arc(.70, .36), arc(.70, .1)], WELL, (0, .3, 1.05))
        patch([arc(.876, .4), arc(.884, .372)], CR, (0, .3, 1.05)); wheel(s * .8, 1.05, .3, .14, n=14, style='steel'); box((s * .79, .2, 1.52), (.17, .22, .015), TY)
        # ราวโครเมียมข้าง
        T([(s * .69, .93, .5), (s * .71, 1.2, .52), (s * .71, 1.24, .6), (s * .71, 1.24, 1.5), (s * .69, 1.2, 1.6), (s * .66, .93, 1.62)], .02, CR, n=5); T([(s * .7, 1.08, .52), (s * .7, 1.08, 1.6)], .013, CR, n=4)
        for z in (.86, 1.23): T([(s * .7, .93, z), (s * .71, 1.24, z)], .013, CR, n=4)
        # เสาหลังคา
        T([(s * .69, .9, .5), (s * .73, 2.05, .44)], .023, CR, n=5); T([(s * .68, .9, 1.6), (s * .72, 2.05, 1.52)], .023, CR, n=5); T([(s * .58, 1.0, -1.2), (s * .7, 2.05, -1.1)], .026, CR, n=5)
        bean((s * .54, .72, 1.745), (.25, .16, .07), CR, prof=((-.5, 1), (.5, .92))); bean((s * .54, .72, 1.77), (.21, .12, .07), TAIL, prof=((-.5, 1), (.2, .95), (.5, .7)))
        # ไฟเลี้ยวหน้า กระจก
        T([(s * .5, .66, -1.3), (s * .74, .7, -1.38)], .016, CR, n=4); bean((s * .76, .7, -1.41), (.13, .11, .12), AMB, n=6)
        T([(s * .62, 1.3, -1.17), (s * .8, 1.42, -1.2)], .012, CR, n=4); bean((s * .8, 1.45, -1.2), (.13, .18, .05), BKG, n=8, prof=((-.5, .7), (.5, 1))); patch([[(s * .8 + a * .045, 1.45 + c * .06, -1.17) for a in (-1, 1)] for c in (-1, 1)], '#8fa3b8/11', (s * .8, 1.45, -1.3))
        # หลังคาข้างมีชายครุย
        zs = [-1.36 + i * .3675 for i in range(9)]; patch([[(s * .835, 2.06, z) for z in zs], [(s * .85, 1.93, z) for z in zs]], '#e8404a/8', (0, 2, 0), both=True)
        for i in range(8): patch([[(s * .85, 1.93, zs[i]), (s * .85, 1.93, zs[i + 1])], [(s * .85, 1.875, zs[i] + .11), (s * .85, 1.875, zs[i + 1] - .11)]], '#e8404a/8' if i % 2 else YEL, (0, 1.9, zs[i]), both=True)
    b.decal((3.1, n), (3.05, 3.7), CR, lift=.006); b.decal((n - 1.0, n), (2.95, 3.02), CR, lift=.012); plate((0, .56, 1.762), .85); box((0, .36, 1.77), (1.3, .06, .05), CR); b.hline(.7, .55, 1.4, w=.03, mat=YEL)
    # เบาะหลัง
    L([ring(0, .82, z, w, h, n=10, e=4.5) for z, w, h in ((.72, 1.06, .1), (.76, 1.14, .18), (1.3, 1.14, .18), (1.36, 1.1, .1))], SEAT)
    L([ring(0, y, z, w, d, n=10, e=4.5, plane='y') for y, z, w, d in ((.86, 1.4, 1.12, .12), (.95, 1.42, 1.16, .17), (1.38, 1.5, 1.16, .16), (1.46, 1.52, 1.08, .08))], SEAT)
    for i in range(5): x = -.38 + i * .19; T([(x, .93, 1.325), (x, 1.4, 1.415)], .011, SEAT2, n=3)
    # พื้นและที่นั่งคนขับ
    L([ring(0, .24, z, w, h, n=8, e=7) for z, w, h in ((-1.02, .84, .1), (-.98, .92, .13), (.44, 1.32, .13), (.46, 1.32, .13))], PT); flat([[(-.42, .31, -.96), (.42, .31, -.96)], [(-.63, .31, .44), (.63, .31, .44)]], BK)
    box((0, .43, -.3), (.6, .24, .5), PT, skip='d'); L([ring(0, .6, z, w, h, n=8, e=4) for z, w, h in ((-.62, .56, .08), (-.58, .62, .14), (-.12, .62, .14), (-.08, .58, .08))], SEAT); L([ring(0, y, z, .58, d, n=8, e=4, plane='y') for y, z, d in ((.62, -.09, .06), (.8, -.05, .1), (1.02, -.01, .09), (1.08, 0, .04))], SEAT)
    # หน้ารถ: แผงโค้งแคบ ครอบล้อเดียว
    G = []; fr = [(0, -1.47), (.2, -1.455), (.38, -1.39), (.52, -1.25), (.58, -1.05), (.59, -.88)]
    for y, k, up in ((.26, .1, .42), (.34, .05, .36), (.6, .0, .14), (.86, -.01, 0), (1.0, .03, 0)): G.append([(x - (k if x > .3 else 0), y + (up if x < .1 else up * .86 if x < .3 else 0), z + k * (1 if z < -1.2 else 0) + (.98 - y) * -.02) for x, z in fr])
    c = Shell(G); c.build(PT); G2 = [[(p.x * .95, p.y, p.z + .03) for p in r] for r in c.G[1:]]
    for s in (-1, 1): patch([[(s * p[0], p[1], p[2]) for p in r] for r in G2], BK, (s * 2, .7, -3)); patch([[(s * p.x, p.y, p.z) for p in c.G[-1]], [(s * p[0], p[1], p[2]) for p in G2[-1]]], CR, (0, 0, -1.2))
    c.decal((2.0, 5), lambda t: (2.2 + .3 * t, 2.55 + .25 * t), YEL, lift=.006); c.decal((1.3, 5), (3.0, 3.12), CR, lift=.008)
    box((0, 1.0, -1.17), (.94, .07, .4), BK); box((0, 1.05, -1.0), (.26, .09, .06), BKG, pitch=-.4)
    for s in (-1, 1): T([(s * .03, .96, -1.0), (s * .2, 1.0, -.98), (s * .37, 1.0, -.89)], .018, CR, n=5)
    # ล้อหน้า บังโคลน ไฟหน้า กันชน
    n = 14; prof = [(-.05, .19), (-.06, .22), (-.055, .275), (-.025, .3), (.025, .3), (.055, .275), (.06, .22), (.05, .19)]; lathe('w', prof, (0, .3, -1.3), TY, n=n, sharp=60); lathe('h', [(-.055, .06), (-.052, .19), (.052, .19), (.055, .06)], (0, .3, -1.3), AL, n=10)
    rows = []
    for a in (205, 175, 145, 115, 88, 62, 40): q = math.radians(a); rows.append([(x, .3 + math.sin(q) * R, -1.3 + math.cos(q) * R) for x, R in ((-.125, .335), (-.1, .375), (0, .395), (.1, .375), (.125, .335))])
    patch(rows, PT, (0, .3, -1.3))
    for s in (-1, 1): T([(s * .1, .3, -1.3), (s * .1, .72, -1.2)], .02, CR, n=5)
    bean((0, .88, -1.52), (.3, .3, .2), CR, n=12, e=2, prof=((-.5, 1), (-.4, 1.06), (.1, .9), (.5, .6))); bean((0, .88, -1.625), (.25, .25, .05), LAMP, n=12, e=2, prof=((-.5, .6), (-.1, .92), (.5, 1)))
    T([(-.5, .42, -1.2), (-.42, .42, -1.55), (-.2, .42, -1.74), (.2, .42, -1.74), (.42, .42, -1.55), (.5, .42, -1.2)], .024, CR, n=5)
    # กระจกหน้าและหลังคา
    q = [[(-.555, 1.03, -1.215), (0, 1.03, -1.255), (.555, 1.03, -1.215)], [(-.655, 1.84, -1.125), (0, 1.84, -1.165), (.655, 1.84, -1.125)]]; patch(q, '#5f7a90/10', (0, 1.4, 0)); patch([[(x, y, z + .01) for x, y, z in r] for r in q], '#5f7a90/10', (0, 1.4, -5)); T([(-.67, 1.85, -1.13), (0, 1.85, -1.17), (.67, 1.85, -1.13)], .02, CR, n=4); T([(.1, 1.05, -1.265), (.32, 1.45, -1.205)], .008, BK, n=3)
    G = []; pl = [(0, -1.56), (.45, -1.53), (.72, -1.42), (.83, -1.2), (.85, .1), (.83, 1.45), (.72, 1.62), (.45, 1.69), (0, 1.7)]
    for y, k in ((2.04, 0), (2.09, -.012), (2.15, .02)): G.append([(x - k if x else 0, y, z - k * (1 if z > 0 else -1)) for x, z in pl])
    r = Shell(G); r.build(lambda i, j, s: CR if i == 0 else YEL, sharp=50); lid(r.G[-1], YEL, lambda j: [0, .04, .07, .085, .09, .085, .07, .04, 0][j]); flat([[(p[0] * a, 2.04, p[1]) for a in (-1, 1)] for p in pl], '#c8343c/0', up=-1)
    patch([[(x * a, 1.93, z) for x, z, a in ((.72, -1.43, -1), (.45, -1.54, -1), (0, -1.57, 1), (.45, -1.54, 1), (.72, -1.43, 1))], [(x * a, 2.05, z) for x, z, a in ((.72, -1.42, -1), (.45, -1.53, -1), (0, -1.56, 1), (.45, -1.53, 1), (.72, -1.42, 1))]], '#e8404a/8', (0, 2, 0))
    box((0, 2.24, -1.0), (.5, .12, .1), '#ffe9a0/4')
tuktuk()

# ---------------------------------------------------------------- รถเมล์
part('bus')
def bus():
    CREAM, STR = '#f1e6c8/8', '#ffe9a0/8'; hw = 1.37; r, R = .5, .62; WZ = (-3, 3)
    nose = [(0, -4.96), (.7, -4.945), (1.12, -4.9), (1.29, -4.8), (1.36, -4.62)]; tail = [(1.36, 4.64), (1.3, 4.82), (1.12, 4.92), (.7, 4.95), (0, 4.96)]; INS = [(.1, .06, .08), (.0, .0, .0), (0, 0, 0), (0, 0, 0), (0, 0, 0)]
    lo, cols = body(nose, tail, WZ, hw, r, R, .36, [.36, .48, .8, 1.22], lambda z: 1.5, lambda i: INS[i], [0], flare=.015)
    lo.build(lambda i, j, s: BK if i == 0 else CREAM if i == 1 else PT); wells(cols, WZ, hw - .01, r, R, .36, inner=.36)
    for s in (-1, 1): [wheel(s * 1.34, z, r, .3, style='steel') for z in WZ]
    box((0, .77, 0), (1.96, .74, 9.4), WELL, skip='u')
    # ตอนบน: ช่องหน้าต่างเปิดจริง
    win = [(-4.42, -3.66)] + [(-3.5 + i * 1.27, -3.5 + i * 1.27 + 1.07) for i in range(6)]; zs = [z for w in win for z in w]; C = [(x, z) for x, z in nose] + [(hw, z) for z in zs] + [(x, z) for x, z in tail]; n0 = len(nose)
    G = []
    for y, k in ((1.5, 0), (1.6, 0), (2.36, .03), (2.52, .045), (2.74, .1), (2.84, .24)): G.append([(max(0, x - k), y, z + (k if j < n0 else -k if j >= n0 + len(zs) else 0)) for j, (x, z) in enumerate(C)])
    up = Shell(G); hole = lambda i, j, s: i == 1 and j >= n0 and j < n0 + len(zs) and (j - n0) % 2 == 0
    up.build(lambda i, j, s: None if hole(i, j, s) else (PT if i < 2 else CREAM), sharp=30); lid(up.G[-1], '#f1f2f5/8', lambda j: .03 if 0 < j < len(C) - 1 else 0, fr=(-1, 0, 1))
    for k, (a, b) in enumerate(win):
        u = n0 + k * 2; q = [up.G[1][u], up.G[1][u + 1], up.G[2][u + 1], up.G[2][u]]
        for s in (-1, 1):
            if k == 0 and s < 0: continue
            M = lambda p, d=0: ((p.x - d) * s, p.y, p.z); raw([M(p) for p in q] + [M(p, .07) for p in q], [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) if s > 0 else (4 + i, 4 + (i + 1) % 4, (i + 1) % 4, i) for i in range(4)], BKG)
            h = .34 if k % 3 else .5; x0 = q[0].x - .035; x1 = x0 - .03 * h / .76; patch([[(s * x0, 1.6, a), (s * x0, 1.6, b)], [(s * x1, 1.6 + h, a), (s * x1, 1.6 + h, b)]], GLS, (0, 1.9, a)); T([(s * x1, 1.6 + h, a), (s * x1, 1.6 + h, b)], .02, CR, n=3)
    # ผนังด้านใน เพดาน พื้น เบาะ ผู้โดยสาร
    for s in (-1, 1):
        patch([[(s * 1.3, y, z) for z in (-4.6, 4.7)] for y in (1.0, 1.6)], '#9aa3a0/0', (s * 9, 1, 0)); patch([[(s * 1.27, y, z) for z in (-4.6, 4.7)] for y in (2.36, 2.72)], '#d8dcd6/0', (s * 9, 2, 0))
        for i in range(6): z = -2.35 + i * 1.12; box((s * .78, 1.62, z), (.86, .5, .1), '#3f7a9a/8', skip='d')
    flat([[(-1.3, 1.02, -4.6), (1.3, 1.02, -4.6)], [(-1.3, 1.02, 4.7), (1.3, 1.02, 4.7)]], '#4a4e5c/0'); flat([[(-1.27, 2.72, -4.6), (1.27, 2.72, -4.6)], [(-1.27, 2.72, 4.7), (1.27, 2.72, 4.7)]], '#d8dcd6/0', up=-1); patch([[(-1.3, y, 4.62), (1.3, y, 4.62)] for y in (1.0, 2.72)], '#9aa3a0/0', (0, 1.8, 9))
    for x, z, c, h in ((.95, -2.6, '#f25c7a/0', '#2d2228/0'), (-.95, -1.5, '#5aa9e8/0', '#2d2228/0'), (.95, 1.85, '#f4f5f8/0', '#2d2228/0'), (-.95, .75, '#ffc94a/0', '#8d8f99/0'), (.72, -4.0, '#8fb7e0/0', '#2d2228/0')):
        tube('p', [(x, 1.42, z), (x, 1.8, z), (x, 1.88, z)], [.2, .2, .08], c, n=6, step=1); ball((x, 1.99, z), (.21, .27, .23), SKIN, n=6, m=4); ball((x, 2.04, z + .03), (.24, .24, .24), h, n=6, m=4)
    # หน้า: กระจกสองบาน ป้ายสาย ไฟกลม กระจัง กันชน
    up.decal((0, 3.75), (.55, 2.5), BK, lift=.006); up.decal((.05, 1.9), (.7, 2.0), GLS, lift=.014); up.decal((1.96, 3.6), (.7, 2.0), GLS, lift=.014)
    up.decal((0, 1.75), (3.1, 3.95), BKG, lift=.012, skirt=True); up.decal((0, 1.6), (3.3, 3.78), '#ffb53a/2', lift=.02)
    for s in (-1, 1):
        T([(s * .12, 1.56, -4.985), (s * .5, 2.05, -4.965)], .011, BKG, n=3); lathe('l', [(0, .2), (-.05, .2), (-.06, .165)], (s * .925, .95, -4.92), CR, n=12, axis='z'); lathe('l', [(0, .155), (-.075, .15), (-.09, .08)], (s * .925, .95, -4.92), LAMP, n=12, axis='z')
        T([(s * 1.28, 2.42, -4.78), (s * 1.5, 2.42, -5.02), (s * 1.52, 2.25, -5.02)], .02, BKG, n=4); bean((s * 1.52, 2.03, -5.0), (.2, .42, .09), BKG, e=4, prof=((-.5, .75), (0, 1), (.5, 1))); patch([[(s * 1.52 + a * .075, 2.03 + c * .17, -4.954) for a in (-1, 1)] for c in (-1, 1)], '#8fa3b8/11', (s * 1.5, 2, -5.1))
    lo.decal((3.05, 3.9), (1.9, 2.5), AMB, lift=.02, skirt=True); lo.decal((0, 1.0), (1.85, 2.55), BKG, lift=.008); [lo.decal((0, .97), (2.0 + i * .17, 2.06 + i * .17), CR, lift=.016) for i in range(3)]; plate((0, 1.36, -4.97), 1.1, back=False)
    for z, d in ((-4.98, -1), (4.98, 1)): L([ring(0, .52, z - d * o, w, h, n=8, e=6) for o, w, h in ((0, 2.1, .16), (.03, 2.3, .24), (.2, 2.64, .24))], '#d8dade/8')
    # ประตูพับฝั่งซ้าย
    for sh, v in ((lo, (1.05, 4)), (up, (0, 2.0))): a, b = sh.uz(-4.45, 2), sh.uz(-3.67, 2); sh.decal((a, b), v, BKG, lift=.008, sides=(-1,))
    for z in (-4.25, -3.86): lo.decal((lo.uz(z - .16, 2), lo.uz(z + .16, 2)), (1.4, 3.9), GLS, lift=.022, sides=(-1,)); up.decal((up.uz(z - .16, 2), up.uz(z + .16, 2)), (.1, 1.9), GLS, lift=.022, sides=(-1,))
    T([(-1.41, 1.1, -4.05), (-1.41, 2.1, -4.03)], .018, CR, n=4); box((-1.4, .42, -4.05), (.16, .05, .74), CR)
    # แถบข้าง ช่องลมเครื่อง
    lo.hline(1.36, -3.6, 4.6, w=.13, mat=STR, lift=.006); lo.hline(1.36, -4.6, -4.46, w=.13, mat=STR, lift=.006); lo.hline(1.36, -4.6, -3.6, w=.13, mat=STR, lift=.006, sides=(1,)); lo.hline(1.24, -3.6, 4.6, w=.03, mat='#f4f5f8/8', lift=.006); lo.hline(1.24, -4.6, -3.6, w=.03, mat='#f4f5f8/8', lift=.006, sides=(1,)); up.hline(2.44, -4.4, 4.6, w=.05, mat='#d8dade/8', lift=.01)
    for i in range(3): lo.hline(.95 + i * .1, 3.85, 4.5, w=.05, mat=WELL, lift=.007)
    # ท้าย: กระจกหลัง ฝาเครื่อง ไฟสามดวงแนวนอน ป้าย
    n = up.C - 1; up.decal((n - 2.4, n), (.7, 2.0), BK, lift=.006); up.decal((n - 2.2, n), (.85, 1.9), GLS, lift=.014); n = lo.C - 1
    lo.decal((n - 2.85, n - .9), (1.95, 2.72), BKG, lift=.008); lo.decal((n - 2.2, n - 1.0), (2.05, 2.62), TAIL, lift=.02, skirt=True); lo.decal((n - 2.8, n - 2.25), (2.05, 2.62), AMB, lift=.02, skirt=True)
    lo.decal((n - .75, n), (1.75, 3.3), '#d8dade/9', lift=.006); [lo.decal((n - .65, n), (2.55 + i * .22, 2.67 + i * .22), WELL, lift=.012) for i in range(3)]; plate((0, 1.0, 4.985), 1.1)
    # ช่องระบายอากาศบนหลังคา
    for z in (-2.6, .2, 3.0): L([ring(0, y, z, w, d, n=8, e=5, plane='y') for y, w, d in ((2.84, 1.1, 1.0), (2.95, 1.06, .96), (3.0, .9, .8))], '#d5d8e0/8')
bus()

# ---------------------------------------------------------------- มอเตอร์ไซค์ (หน่วยเดียวกับ cub เกมคูณ 1.34)
def bike(C, lod):
    n = 12 if lod else 14; WR, ZF, ZB = lib.WR, lib.ZF, lib.ZB
    for z in (ZF, ZB):
        prof = [(-.03, .205), (-.045, .25), (0, .295), (.045, .25), (.03, .205)]
        if lod: patch([[(x, WR + math.sin(i / n * TAU) * q, z + math.cos(i / n * TAU) * q) for i in range(n + 1)] for x, q in prof], TY, (0, WR, z), sharp=80)
        else: lathe('t', prof, (0, WR, z), TY, n=n, closed=True, sharp=80)
        if lod:   # ขอบล้อด้านในกับซี่สามเส้น
            patch([[(x, WR + math.sin(i / 12 * TAU) * .206, z + math.cos(i / 12 * TAU) * .206) for i in range(13)] for x in (-.032, .032)], AL, (0, WR, z), inv=True); [T([(0, WR + math.sin(a) * q, z + math.cos(a) * q) for q in (-.205, .205)], .02, AL, n=3) for a in (.3, 1.35, 2.4)]
        else:
            lathe('r', [(-.026, .21), (-.03, .18), (.03, .18), (.026, .21)], (0, WR, z), AL, n=n, closed=True, sharp=40); lathe('h', [(-.05, .045), (.05, .045)], (0, WR, z), AL, n=6)
            for i in range(5): a = i / 5 * TAU; T([(0, WR + math.sin(a) * .03, z + math.cos(a) * .03), (0, WR + math.sin(a) * .19, z + math.cos(a) * .19)], [.02, .014], AL, n=4)
    k = 8 if lod else 10
    # บังลม ตัวถังใต้เบาะ ท้ายสอบ
    for s in (-1, 1):
        pts = [[(s * x, y, z) for x, y, z in r] for r in (((0, .93, -.44), (.1, .93, -.42), (.13, .92, -.38)), ((0, .8, -.42), (.13, .79, -.39), (.19, .77, -.31)), ((0, .62, -.35), (.15, .6, -.3), (.215, .57, -.18)), ((0, .46, -.28), (.12, .42, -.22), (.19, .37, -.08)))]; patch(pts, C, (0, .6, .6)); patch([[(x * .97, y, z + .018) for x, y, z in r] for r in pts], BK, (0, .6, -2))
    L([ring(0, y, z, w, h, n=k, e=3) for z, y, w, h in ((-.36, .72, .1, .12), (-.2, .56, .12, .13), (-.05, .52, .15, .16), (.08, .58, .19, .22), (.3, .67, .23, .2), (.55, .74, .2, .15), (.8, .81, .11, .08))], C)
    L([ring(0, y, z, w, h, n=k, e=3) for z, y, w, h in ((-.06, .73, .12, .05), (.02, .76, .2, .08), (.28, .78, .25, .09), (.42, .81, .24, .09), (.66, .84, .17, .06))], '#23242c/0')
    # หัวรถ ไฟหน้า
    L([ring(0, y, z, w, h, n=k, e=2.6) for z, y, w, h in ((-.6, .965, .16, .1), (-.54, .975, .26, .15), (-.42, 1.0, .28, .13), (-.36, 1.01, .16, .07))], C); bean((0, .965, -.6), (.16, .09, .05), LAMP, n=8, prof=((-.5, .7), (.3, 1)))
    # เครื่อง ท่อ โช้ก สวิงอาร์ม
    bean((0, .34, .0), (.2, .2, .34), '#555a68/8', n=8, e=3.6); T([(0, .37, -.12), (0, .4, -.3)], .062, '#4a4e5c/8', n=8); tube('x', [(.1, .3, -.12), (.14, .23, .05), (.16, .29, .3), (.165, .33, .42), (.17, .4, .8)], [.018, .018, .024, .045, .04], CR if not lod else '#9aa0ae/8', n=6, step=1)
    for s in (-1, 1): T([(s * .075, WR, ZF), (s * .062, .9, -.45)], .02, CR, n=5); T([(s * .09, .3, .1), (s * .1, WR, .64)], .018, BKG, n=4); T([(s * .1, .32, .52), (s * .1, .66, .42)], .024, '#d8463f/8' if not lod else BKG, n=5); T([(s * .02, 1.0, -.45), (s * .2, 1.03, -.44), (s * .37, 1.015, -.36)], .015, BK, n=4)
    # บังโคลน ไฟท้าย ป้าย
    for z, a0, a1, m, w in ((ZF, 170, 35, C, .1), (ZB, 105, -5, BKG, .1)):
        rows = []
        for i in range(6): q = math.radians(a0 + (a1 - a0) * i / 5); rows.append([(x, WR + math.sin(q) * R, z + math.cos(q) * R) for x, R in ((-w * .7, .315), (-w * .5, .335), (0, .345), (w * .5, .335), (w * .7, .315))])
        patch(rows, m, (0, WR, z))
    bean((0, .745, .85), (.17, .08, .09), TAIL, n=6, prof=((-.5, 1), (.2, 1), (.5, .7))); box((0, .53, .9), (.2, .15, .012), WH, pitch=-.3, skip='u'); T([(0, .72, .82), (0, .6, .88)], .03, BK, n=4)
    for s in (-1, 1):
        if not lod: bean((s * .15, .705, .84), (.07, .05, .06), AMB, n=6, prof=((-.5, .7), (.5, .8))); bean((s * .15, .96, -.5), (.07, .05, .06), AMB, n=6, prof=((-.5, .7), (.5, .8))); T([(s * .27, 1.03, -.41), (s * .31, 1.22, -.43)], .008, BK, n=3); bean((s * .33, 1.25, -.43), (.13, .085, .03), BKG, n=8, prof=((-.5, .8), (.5, 1)))
    if not lod: T([(-.1, .8, .5), (-.12, .85, .74), (0, .87, .86), (.12, .85, .74), (.1, .8, .5)], .012, CR, n=4)
    else: T([(-.09, .27, .1), (-.2, .02, .17)], .012, BKG, n=3)
def rider():
    J = '#36415f/0'; n = 10
    # ลำตัวโน้มหน้าเล็กน้อย เสื้อย้อมตามคัน
    L([ring(0, y, z, w, d, n=n, e=2.7, plane='y') for y, z, w, d in ((.8, .22, .3, .26), (.92, .215, .33, .27), (1.08, .17, .33, .235), (1.24, .12, .39, .24), (1.33, .09, .36, .2), (1.385, .075, .17, .14))], MATTE_T)
    L([ring(0, y, z, w, d, n=8, e=2.6, plane='y') for y, z, w, d in ((.77, .2, .3, .27), (.84, .2, .28, .24))], J)
    for s in (-1, 1):
        tube('ขา', [(s * .085, .85, .18), (s * .15, .86, -.04), (s * .175, .8, -.2), (s * .17, .66, -.17), (s * .16, .4, -.03)], [.09, .082, .072, .062, .048], J, n=7, step=1); T([(s * .16, .42, -.04), (s * .16, .34, -.01)], .036, SKIN, n=5)
        L([ring(s * .165, y, z, w, h, n=6, e=3) for z, y, w, h in ((-.2, .295, .06, .04), (-.13, .3, .09, .065), (.0, .315, .085, .1), (.06, .32, .06, .08))], '#e4e6ee/0')
        tube('แขนเสื้อ', [(s * .15, 1.325, .085), (s * .21, 1.28, .06), (s * .27, 1.16, -.01)], [.07, .068, .06], MATTE_T, n=7, step=1); tube('แขน', [(s * .262, 1.18, .0), (s * .3, 1.08, -.08), (s * .315, 1.05, -.31)], [.043, .04, .029], SKIN, n=6, step=1); bean((s * .32, 1.035, -.37), (.07, .075, .11), SKIN, n=6)
    T([(0, 1.36, .075), (0, 1.47, .05)], .05, SKIN, n=6)
    # หมวกเต็มใบ ช่องหน้าดำ มีแถบ
    H = [ring(0, y, z, w, d, n=12, e=2.2, plane='y') for y, z, w, d in ((1.41, .04, .2, .2), (1.45, .02, .26, .29), (1.55, .02, .285, .33), (1.64, .03, .25, .29), (1.7, .035, .15, .17), (1.715, .035, .05, .06))]; grid('h', H, '#eceef4/8', sharp=60)
    F = [math.radians(a) for a in (205, 230, 255, 285, 310, 335)]; hx = lambda y, w, d: [(math.cos(a) * w, y, .02 + math.sin(a) * d) for a in F]; patch([hx(1.5, .144, .166), hx(1.555, .15, .173), hx(1.612, .14, .163)], GLS, (0, 1.55, .05)); patch([hx(1.612, .146, .172), hx(1.628, .136, .158)], BKG, (0, 1.5, .05))
    # กระเป๋าสะพายหลัง
    L([ring(0, y, z, w, d, n=8, e=4, plane='y') for y, z, w, d in ((.98, .35, .22, .1), (1.02, .345, .26, .15), (1.22, .285, .26, .15), (1.29, .255, .18, .08))], '#2b3350/0'); box((0, 1.1, .405), (.18, .1, .03), '#ffc94a/0', pitch=.28)
    for s in (-1, 1): T([(s * .1, 1.28, .22), (s * .11, 1.375, .1), (s * .125, 1.3, .0)], .014, '#2b3350/0', n=4)
part('moto'); bike('#d9434a/8', False)
part('moto_man'); rider()   # คนขี่แบบก้อนเดียว ใช้เมื่อโหลดคนชุดใหม่ (folk.glb) ไม่ได้
part('parked'); bike('#ffffff/9', True)

# ---------------------------------------------------------------- ของแต่งรถเสีย วางทับเก๋ง
part('stall')
# กระบะเป็นรถที่เสีย ฝากระโปรงเปิดค้ำไว้
patch([[(x, 1.21 + t * .74 + (1 - (x / .86) ** 2) * .04, -1.68 - t * .7 - (1 - (x / .86) ** 2) * .05) for x in (-.92, -.5, 0, .5, .92)] for t in (0, .5, 1)], PT, (0, 1.0, -3.2)); patch([[(x, 1.19 + t * .72, -1.71 - t * .7) for x in (-.9, 0, .9)] for t in (0, 1)], '#4a4e5c/0', (0, 2.6, -.9))
flat([[(-.8, 1.175, -2.62), (.8, 1.175, -2.62)], [(-.88, 1.225, -1.74), (.88, 1.225, -1.74)]], WELL); box((0, 1.22, -2.2), (.66, .14, .5), '#8e94a3/8', skip='d'); box((-.58, 1.22, -2.05), (.28, .13, .22), BK, skip='d'); T([(.35, 1.24, -2.0), (.6, 1.29, -2.2), (.52, 1.2, -2.5)], .04, BK, n=5, step=2); tube('c', [(0, 1.28, -2.2), (0, 1.34, -2.2)], [.09, .07], '#ffc94a/8', n=8, step=1); T([(.72, 1.18, -2.5), (.7, 1.86, -2.3)], .014, AL, n=4)
tri = [(-.46, .12, 4.6), (.46, .12, 4.6), (0, .92, 4.6)]; inr = [(-.25, .24, 4.6), (.25, .24, 4.6), (0, .675, 4.6)]
for d, z in ((1, .02), (-1, -.02)): patch([[(p[0], p[1], p[2] + z) for p in q + q[:1]] for q in (tri, inr)], '#ff4a2a/4', (0, .4, 4.6 - d))
patch([[(p[0], p[1], p[2] + z) for p in tri + tri[:1]] for z in (.02, -.02)], '#ff4a2a/4', (0, .4, 4.6)); box((0, .05, 4.6), (.7, .06, .3), BK)
import random; rnd = random.Random(5)
for i in range(3):
    x, z, h = (i - 1) * .34, 6.4 + i * .3, 1.0 + i * .2; T([(x, 0, z), (x + .05, h * .5, z + .03), (x + .02, h, z)], [.035, .026, .014], '#7a5a48/0', n=5)
    for k in range(5): a = k * 2.4 + i; y = h * (.5 + .11 * k); X, Z = x + math.cos(a) * .24, z + math.sin(a) * .24; T([(x + .03, y - .14, z), (X, y, Z)], .01, '#7a5a48/0', n=3); ball((X, y + .04, Z), (.36, .24, .36), ('#5f9e5a/0', '#6aa04a/0', '#4f8a4c/0')[(k + i) % 3], n=6, m=4)

# ---------------------------------------------------------------- เสาไฟจราจร จุดกลางไฟสูง 3.9
part('signal')
tube('b', [(0, 0, 0), (0, .3, 0), (0, .36, 0)], [.24, .22, .12], '#3a3f50/0', n=8, step=1); tube('b', [(0, .3, 0), (0, 3.36, 0)], [.1, .075], '#6a7084/8', n=8, step=1)
for y in (.8, 1.0, 1.2): tube('b', [(0, y, 0), (0, y + .1, 0)], [.106, .106], '#ffc94a/0', n=8, step=1)
L([ring(0, y, 0, w, w, n=12, e=5, plane='y') for y, w in ((3.34, .3), (3.44, .7), (4.4, .7), (4.5, .5))], '#23262f/8'); tube('b', [(0, 4.5, 0), (0, 4.6, 0)], [.08, .03], '#23262f/8', n=6, step=1)
for i in range(4):
    a = i / 4 * TAU; c, s = math.cos(a), math.sin(a); rows = []
    for d in (.34, .56): rows.append([(X * c + d * s, 3.9 + Y, -X * s + d * c) for X, Y in ((-.31, -.05), (-.27, .16), (-.14, .28), (.14, .28), (.27, .16), (.31, -.05))])
    patch(rows, '#23262f/8', (0, 3.9, 0), both=True)

save('cars')

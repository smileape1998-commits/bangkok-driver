"""หน้าร้านเฉพาะของจุดรับส่ง 20 แห่ง -> art/spots.blend (ท่าเรือกับลานคอนเสิร์ตอยู่ในชุดจุดสังเกตของเมือง)
แกนของชิ้น: x ขวาเมื่อมองจากถนน, y สูง, +z ออกถนน  z = 0 คือแนวหน้าร้าน ตัวตึกอยู่ทาง -z ลึกไม่เกิน 8 ยื่นหน้าไม่เกิน 1.2
หลักการ: คนขี่เห็นร้านจากด้านข้างเสมอ ป้ายจึงเป็นรูปตัว V หันรับทั้งสองทิศ ของชิ้นยักษ์อยู่เหนือป้ายชิดขอบหน้า ของแบนหันเฉียงราว 55 องศา
วัสดุที่ src/world/spots.js อ่านเป็นตำแหน่ง ไม่ได้วาดตรงๆ: '#rrggbb/s0' แผ่นป้ายชื่อ, '#rrggbb/n0' ป้ายเล็ก, '#rrggbb/@ชิ้น' วางชิ้นเล็กซ้ำ, '#rrggbb/g' แสงบนพื้นตอนกลางคืน
ผิว 1 = กระจกหนึ่งบาน ผิว w = ผนังทั้งผืนที่มีหน้าต่างเรียงเป็นตาราง ติดไฟเองแบบสุ่มตอนกลางคืน  ผิว 5 กับ 9 ในชิ้นเล็ก = สีตามที่ระบุใน @"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib, random
from mathutils import Matrix
RND = random.Random(11); sin, cos, pi, rad = math.sin, math.cos, math.pi, math.radians
buf = {}; stack = [Matrix.Identity(4)]
def flush():
    for m, (v, f, s) in buf.items():
        me = bpy.data.meshes.new('ก้อน'); me.from_pydata([P(*q) for q in v], [], f); me.materials.append(mat(m))
        me.polygons.foreach_set('use_smooth', s); lib.group.objects.link(bpy.data.objects.new('ก้อน', me))
    buf.clear()
def new(name): flush(); part(name); RND.seed(name)
class at:
    """ย้ายจุดอ้างอิงชั่วคราว"""
    def __init__(s, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, k=1): s.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Rotation(pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Z') @ Matrix.Scale(k, 4)
    def __enter__(s): stack.append(stack[-1] @ s.m)
    def __exit__(s, *a): stack.pop()

# ---------- รูปทรงพื้นฐาน (ชุดเดียวกับ build_city.py) ----------
def raw(v, f, m, smooth=False):
    V, F, S = buf.setdefault(m, ([], [], [])); o = len(V); M = stack[-1]; V += [tuple(M @ Vector(q)) for q in v]; F += [tuple(i + o for i in q) for q in f]; S += [smooth] * len(f)
def Q(a, b, c, d, m, two=False):
    raw([a, b, c, d], [(0, 1, 2, 3)], m)
    if two: raw([a, d, c, b], [(0, 1, 2, 3)], m)
def R(x0, y0, x1, y1, z, m): Q((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), m)
FACE = dict(f=(3, 2, 6, 7), b=(1, 0, 4, 5), l=(0, 3, 7, 4), r=(2, 1, 5, 6), t=(7, 6, 5, 4), u=(0, 1, 2, 3))
def B(x, y, z, w, h, d, m, f='flrt', top=1, topz=None):
    """กล่อง ฐานอยู่ที่ y  f = หน้าที่ต้องสร้าง ตัดหน้าที่ไม่มีวันเห็นออก"""
    X, Z = w / 2, d / 2; tz = top if topz is None else topz
    p = [(x + a * X * (top if e else 1), y + e * h, z + b * Z * (tz if e else 1)) for e in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for c in f: raw([p[i] for i in FACE[c]], [(0, 1, 2, 3)], m)
def C(x, y, z, r, h, m, n=8, top=1, cap=True, axis='y', bot=False):
    ax = dict(y=lambda a, R, e: (x + cos(a) * R, y + e, z - sin(a) * R), x=lambda a, R, e: (x + e, y + cos(a) * R, z + sin(a) * R), z=lambda a, R, e: (x + cos(a) * R, y + sin(a) * R, z + e))[axis]
    A = [i / n * TAU for i in range(n)]; raw([ax(a, r, 0) for a in A] + [ax(a, r * top, h) for a in A], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, True)
    if cap: raw([ax(a, r * top, h) for a in A], [tuple(range(n))], m)
    if bot: raw([ax(a, r, 0) for a in A], [tuple(reversed(range(n)))], m)
def rod(a, b, r, m, n=4, r2=None):
    a, b = Vector(a), Vector(b); t = (b - a).normalized(); u = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized(); w = t.cross(u)
    v = [tuple(p + u * cos(i / n * TAU + .785) * q + w * sin(i / n * TAU + .785) * q) for p, q in ((a, r), (b, r if r2 is None else r2)) for i in range(n)]; raw(v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, n > 4)
def rods(pts, r, m, n=4):
    for a, b in zip(pts, pts[1:]): rod(a, b, r, m, n)
def S(x, y, z, w, h, d, m, n=8, k=5, e=2, jag=0, e2=None):
    """ก้อนมน เรียบ  e = ความเหลี่ยม"""
    v = [(x, y - h / 2, z)]; e2 = e2 or e
    for i in range(1, k):
        f = (i / k - .5) * pi; r = pw(cos(f), e); Y = pw(sin(f), e)
        for j in range(n): a = (j + (i % 2) * .5) / n * TAU; q = 1 + (RND.random() - .5) * jag; v.append((x + pw(cos(a), e2) * r * w / 2 * q, y + Y * h / 2 * q, z - pw(sin(a), e2) * r * d / 2 * q))
    v.append((x, y + h / 2, z)); L = len(v) - 1; f = [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)]
    for i in range(k - 2):
        for j in range(n): a, b = 1 + i * n, 1 + i * n + n; q = (j + 1) % n; f.append((a + j, a + q, b + q, b + j))
    o = 1 + (k - 2) * n; f += [(o + j, o + (j + 1) % n, L) for j in range(n)]; raw(v, f, m, True)
def dome(x, y, z, w, h, d, m, n=6):
    v = [(x + cos(i / n * TAU) * w / 2 * q, y + e * h, z - sin(i / n * TAU) * d / 2 * q) for e, q in ((0, 1), (.7, .7)) for i in range(n)] + [(x, y + h, z)]
    raw(v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)], m, True)
def sheet(rows, m, two=True, smooth=False):
    """แผ่นจากแถวจุด แถวแรก = ล่างหน้า แถวถัดไป = บนหลัง"""
    r, K = len(rows), len(rows[0]); v = [p for q in rows for p in q]; f = [(i * K + j, i * K + j + 1, i * K + K + j + 1, i * K + K + j) for i in range(r - 1) for j in range(K - 1)]
    raw(v, f, m, smooth)
    if two: raw(v, [tuple(reversed(q)) for q in f], m, smooth)
def worm(pts, rr, m, n=6, step=2, flat=1, cap=True):
    """ท่อโค้งผ่านทุกจุด รัศมีเปลี่ยนได้"""
    q = smooth(pts, step); L = len(q); v = []; f = []; rr = rr if isinstance(rr, (list, tuple)) else [rr] * 2; u = None
    for i, p in enumerate(q):
        t = (q[min(L - 1, i + 1)] - q[max(0, i - 1)]).normalized(); u = (u - t * u.dot(t)).normalized() if u else t.cross(Vector((0, 1, 0)) if abs(t.y) < .95 else Vector((0, 0, 1))).normalized(); w = u.cross(t); g = i / (L - 1) * (len(rr) - 1); a = min(int(g), len(rr) - 2); r = rr[a] + (rr[a + 1] - rr[a]) * (g - a)
        v += [tuple(p + u * cos(j / n * TAU) * r + w * sin(j / n * TAU) * r * flat) for j in range(n)]
        if i: f += [(i * n + j, i * n + (j + 1) % n, (i - 1) * n + (j + 1) % n, (i - 1) * n + j) for j in range(n)]
    if cap: f += [tuple(range(n)), tuple((L - 1) * n + j for j in reversed(range(n)))]
    raw(v, f, m, True)

# ---------- เครื่องมือเพิ่มของไฟล์นี้ ----------
def rev(prof, m, n=16, x=0, y=0, z=0, a0=0, a1=TAU, sx=1, sz=1, flatten=False):
    """หมุนเส้น (รัศมี, สูง) รอบแกนตั้ง  ไล่จากล่างขึ้นบน = ผิวนอก  ไล่ลง = ผิวใน"""
    full = a1 - a0 > TAU - .001; k = n if full else n + 1; v = []; f = []; I = []
    for r, h in prof:
        if r < 1e-4: I.append([len(v)] * k); v.append((x, y + h, z)); continue
        I.append(list(range(len(v), len(v) + k))); v += [(x + cos(a0 + (a1 - a0) * i / n) * r * sx, y + h, z - sin(a0 + (a1 - a0) * i / n) * r * sz) for i in range(k)]
    for p, q in zip(I, I[1:]):
        for j in range(n):
            b = (j + 1) % k; c = [p[j], p[b], q[b], q[j]]; c = [w for i, w in enumerate(c) if w not in c[:i]]
            if len(c) > 2: f.append(tuple(c))
    raw(v, f, m, not flatten)
def ext(pts, d, m, side=None, z=0, faces='fbs'):
    """รูปหลายเหลี่ยมทวนเข็มในระนาบ xy หนา d"""
    a, b, n = z + d / 2, z - d / 2, len(pts)
    if 'f' in faces: raw([(x, y, a) for x, y in pts], [tuple(range(n))], m)
    if 'b' in faces: raw([(x, y, b) for x, y in pts], [tuple(reversed(range(n)))], m)
    if 's' in faces:
        for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]): Q((x0, y0, a), (x0, y0, b), (x1, y1, b), (x1, y1, a), side or m)
def loft(rings, m, n=12, cap=3, e=2):
    """ก้อนตามแนวตั้ง rings = [(y, ครึ่งกว้าง, ครึ่งลึก, x กลาง, z กลาง)] จากล่างขึ้นบน"""
    v = []; f = []
    for r in rings:
        y, a, b = r[:3]; x, z = (r[3:] + (0, 0))[:2]; v += [(x + pw(cos((j + .5) / n * TAU), e) * a, y, z - pw(sin((j + .5) / n * TAU), e) * b) for j in range(n)]
    for i in range(len(rings) - 1): f += [(i * n + j, i * n + (j + 1) % n, i * n + n + (j + 1) % n, i * n + n + j) for j in range(n)]
    raw(v, f, m, True); L = (len(rings) - 1) * n
    if cap & 1: raw(v[:n], [tuple(reversed(range(n)))], m)
    if cap & 2: raw(v[L:], [tuple(range(n))], m)
def dot(x, y, z, r, m): raw([(x - r, y, z), (x, y - r, z), (x + r, y, z), (x, y + r, z), (x, y, z + r * .8)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], m)
def room(x0, x1, y0, y1, dep, back, side, floor=None, ceil=None, z=0):
    """ห้องที่มองเข้าไปได้"""
    R(x0, y0, x1, y1, z - dep, back); Q((x0, y0, z), (x0, y0, z - dep), (x0, y1, z - dep), (x0, y1, z), side); Q((x1, y0, z - dep), (x1, y0, z), (x1, y1, z), (x1, y1, z - dep), side)
    if floor: Q((x0, y0, z), (x1, y0, z), (x1, y0, z - dep), (x0, y0, z - dep), floor)
    if ceil: Q((x0, y1, z - dep), (x1, y1, z - dep), (x1, y1, z), (x0, y1, z), ceil)
def wall(x0, x1, y0, y1, z, m, holes=(), dep=.22, jamb=None, pane=None):
    """ผนังหันไป +z เจาะช่องเรียงซ้ายไปขวา (x0, x1, y0, y1)"""
    u = x0; j = jamb or m
    for a, b, c, d in holes:
        if a - u > .001: R(u, y0, a, y1, z, m)
        if c - y0 > .001: R(a, y0, b, c, z, m)
        if y1 - d > .001: R(a, d, b, y1, z, m)
        if dep: Q((a, c, z), (a, c, z - dep), (a, d, z - dep), (a, d, z), j); Q((b, c, z - dep), (b, c, z), (b, d, z), (b, d, z - dep), j); Q((a, c, z), (b, c, z), (b, c, z - dep), (a, c, z - dep), j); Q((a, d, z - dep), (b, d, z - dep), (b, d, z), (a, d, z), j)
        if pane: R(a, c, b, d, z - dep, pane)
        u = b
    if x1 - u > .001: R(u, y0, x1, y1, z, m)
def sides(X, z0, z1): return ((-1, at(-X, 0, z0, yaw=-pi / 2)), (1, at(X, 0, z0, yaw=pi / 2)))   # พิกัดผนังข้าง: หน้าผนังคือ +z ในกรอบใหม่ ซ้าย: x จาก -(ลึก) ถึง 0, ขวา: 0 ถึง ลึก
def body(X, z0, z1, y0, y1, m, holes=None, back=True, front=False, dep=.2, pane=None, jamb=None):
    """ผนังข้างสองฝั่งกับหลัง holes = [(ระยะจากหน้า a, b, y0, y1)]"""
    D = z0 - z1
    for s, f in sides(X, z0, z1):
        with f: h = [(a, b, c, d) for a, b, c, d in holes or ()]; h = h if s > 0 else [(-b, -a, c, d) for a, b, c, d in reversed(h)]; wall(*((0, D) if s > 0 else (-D, 0)), y0, y1, 0, m, h, dep, jamb, pane)
    if back: Q((X, y0, z1), (-X, y0, z1), (-X, y1, z1), (X, y1, z1), m)
    if front: R(-X, y0, X, y1, z0, m)
def flat(X, z0, z1, y, m, X2=None):
    """พื้นหรือดาดฟ้า"""
    X2 = X if X2 is None else X2; Q((-X, y, z0), (X2, y, z0), (X2, y, z1), (-X, y, z1), m)
def ribs(x0, x1, zf, yf, zb, yb, m, n=14, a=.07, two=False):
    """หลังคาลอนเอียงจากชายคา (zf, yf) ขึ้นไปสัน (zb, yb)"""
    sheet([[(x0 + (x1 - x0) * i / n, y + (a if i % 2 else 0), z) for i in range(n + 1)] for z, y in ((zf, yf), (zb, yb))], m, two)
def gable(X, zf, zb, y, h, m, n=14, a=.07, end=None, edge=None, zr=None):
    """จั่วสันขนานถนน"""
    zr = (zf + zb) / 2 if zr is None else zr; ribs(-X, X, zf, y, zr, y + h, m, n, a)
    sheet([[(X - 2 * X * i / n, yy + (a if i % 2 else 0), z) for i in range(n + 1)] for z, yy in ((zb, y), (zr, y + h))], m, False)
    if end:
        for s in (-1, 1): x = s * (X - .35); v = [(x, y, zf - .3), (x, y, zb + .3), (x, y + h - .06, zr)]; raw(v, [(0, 1, 2) if s > 0 else (2, 1, 0)], end)
    if edge:
        for s in (-1, 1): rod((s * X, y - .02, zf), (s * X, y + h, zr), .09, edge); rod((s * X, y - .02, zb), (s * X, y + h, zr), .09, edge)
def SIGN(kind, x, y, z, w, h, yaw=0):
    with at(x, y, z, yaw): R(-w / 2, 0, w / 2, h, 0, '#00ff00/' + kind)
def USE(name, x, y, z, w=1, h=None, yaw=0, col='#ffffff'):
    """วางชิ้นเล็ก: ฐานกลางอยู่ที่ (x, y, z) ขยาย w x h เท่า"""
    with at(x, y, z, yaw): R(-w / 2, 0, w / 2, w if h is None else h, 0, col + '/@' + name)
def GLOW(x, z, w, d, col): Q((x - w / 2, .25, z + d / 2), (x + w / 2, .25, z + d / 2), (x + w / 2, .25, z - d / 2), (x - w / 2, .25, z - d / 2), col + '/g')
def vee(y, h, L, deg, m, edge, zf=1.0, zb=None, kind='s0', tw=None, th=None, lip=.13, nose=.17, slab=None, dots=None, gap=.24, sh=0, deco=None):
    """ป้ายตัว V: สองแผ่นชนกันที่จมูกหน้า (0, zf)  tw th = ขนาดแผ่นข้อความ อยู่ชิดจมูก sh = เลื่อนข้อความขึ้น  slab = แท่นบนป้าย  deco(q) = ลายบนแผ่น วาดในกรอบของแผ่นนั้น"""
    t = rad(deg); c, s = cos(t), sin(t); xe, ze = L * c, zf - L * s; zb = ze - .02 if zb is None else zb; tw = tw or L - gap - .34; th = th or h - .3
    Q((-xe, y, ze), (0, y, zf), (0, y + h, zf), (-xe, y + h, ze), m); Q((0, y, zf), (xe, y, ze), (xe, y + h, ze), (0, y + h, zf), m)
    if ze - zb > .05:
        for q in (-1, 1): Q(*[(q * xe, yy, zz) for yy, zz in ((y, zb if q < 0 else ze), (y, ze if q < 0 else zb), (y + h, ze if q < 0 else zb), (y + h, zb if q < 0 else ze))], edge)
    top = [(-xe, ze), (0, zf), (xe, ze), (xe, zb), (-xe, zb)]
    raw([(a, y, b) for a, b in top], [(4, 3, 2, 1, 0)], edge)
    if slab:
        o, k, sm = slab; c2 = [(-xe - o, ze - o * .4), (0, zf + o), (xe + o, ze - o * .4), (xe + o, zb - .3), (-xe - o, zb - .3)]; raw([(a, y + h + k, b) for a, b in c2], [(0, 1, 2, 3, 4)], sm); raw([(a, y + h, b) for a, b in c2], [(4, 3, 2, 1, 0)], sm)
        for (a, b), (d, e) in zip(c2, c2[1:4] + c2[3:4]): Q((a, y + h, b), (d, y + h, e), (d, y + h + k, e), (a, y + h + k, b), sm)
        Q((-xe - o, y + h, zb - .3), (-xe - o, y + h, ze - o * .4), (-xe - o, y + h + k, ze - o * .4), (-xe - o, y + h + k, zb - .3), sm)
    else: raw([(a, y + h, b) for a, b in top], [(0, 1, 2, 3, 4)], edge)
    for q in (-1, 1):
        with at(q * xe / 2, 0, (zf + ze) / 2, yaw=q * t):
            B(0, y, .05, L, lip, .1, edge, 'ft'); B(0, y + h - lip, .05, L, lip, .1, edge, 'fut'); B(q * (L - lip) / 2, y, .05, lip, h, .1, edge, 'flr'); kind and R(-tw / 2 - q * (L / 2 - gap - tw / 2), y + (h - th) / 2 + sh, tw / 2 - q * (L / 2 - gap - tw / 2), y + (h + th) / 2 + sh, .03, '#00ff00/' + kind)
            if deco: deco(q)
            if dots:
                n, r, dm = dots
                for i in range(n): u = -L / 2 + (i + .5) * L / n; dot(u, y + lip / 2, .1, r, dm); dot(u, y + h - lip / 2, .1, r, dm)
    if nose: C(0, y - .06, zf - nose * .45, nose, h + .12, edge, 8)
def band(x, y, z, w, h, d, m, x0, wide, a0=10, a1=170, n=7, e=2, up=1.03):
    """แถบโค้งพาดบนก้อน S(x, y, z, w, h, d, e) ที่ตำแหน่ง x0 กว้าง wide จากหน้าไปหลัง"""
    L = []
    for i in range(n + 1):
        u = i / n; a = rad(a0 + (a1 - a0) * u); k = wide / 2 * min(1, 2.4 * sin(u * pi) + .04); r = []
        for X in (x0 - k, x0 + k): q = max(0, 1 - abs(2 * X / w) ** e) ** (1 / e) * up; r.append((x + X, y + q * pw(sin(a), e) * h / 2, z + q * pw(cos(a), e) * d / 2))
        L.append(r)
    sheet(L, m, False, True)
def pris(pts, y0, y1, m, cap='t', top=None):
    """แท่งตั้งจากผังพื้น [(x, z)] เรียงซ้ายหน้า ขวาหน้า ขวาหลัง ซ้ายหลัง"""
    n = len(pts)
    for (a, b), (c, d) in zip(pts, pts[1:] + pts[:1]): Q((a, y0, b), (c, y0, d), (c, y1, d), (a, y1, b), m)
    if 't' in cap: raw([(a, y1, b) for a, b in pts], [tuple(range(n))], top or m)
    if 'u' in cap: raw([(a, y0, b) for a, b in pts], [tuple(reversed(range(n)))], top or m)
def exx(pts, w, m, x=0, side=None, smooth=False, caps='lr'):
    """หน้าตัด [(z, y)] ยืดตามแกน x"""
    A = sum(-z0 * y1 + z1 * y0 for (z0, y0), (z1, y1) in zip(pts, pts[1:] + pts[:1])); pts = pts if A > 0 else pts[::-1]; n = len(pts); a, b = x + w / 2, x - w / 2
    raw([(a, y, z) for z, y in pts] + [(b, y, z) for z, y in pts], [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], m, smooth)
    if 'r' in caps: raw([(a, y, z) for z, y in pts], [tuple(range(n))], side or m)
    if 'l' in caps: raw([(b, y, z) for z, y in pts], [tuple(reversed(range(n)))], side or m)
def bump(r, h, m, k=6, sy=1): raw([(cos(i / k * TAU) * r, sin(i / k * TAU) * r * sy, 0) for i in range(k)] + [(0, 0, h)], [(i, (i + 1) % k, k) for i in range(k)], m, True)   # ปุ่มนูน หันไป +z
def disc(r, m, k=12, z=0, y=0, x=0): raw([(x + cos(i / k * TAU) * r, y + sin(i / k * TAU) * r, z) for i in range(k)], [tuple(range(k))], m)
def onr(a, r, y, x=0, z=0): return at(x + cos(a) * r, y, z + sin(a) * r, yaw=pi / 2 - a)   # กรอบบนผิวทรงกระบอก +z ชี้ออก มุม 90 องศา = หน้าร้าน
def crown(X, z, y, w, h, m, edge):
    """ป้ายชื่อบนผนังข้างทั้งสอง เห็นเหนือหลังคาเพื่อนบ้านจากไกล"""
    for s in (-1, 1): B(s * (X + .06), y - .15, z, .16, h + .3, w + .3, edge, 'flrbtu'); SIGN('s0', s * (X + .15), y, z, w, h, yaw=s * pi / 2)
def bun(prof, m, n, wob=0, freq=5, **k):
    """rev ที่ขอบเป็นคลื่น"""
    i0 = len(buf.get(m, ([],))[0]); rev(prof, m, n, **k); V = buf[m][0]
    for i in range(i0, len(V)): x, y, z = V[i]; a = math.atan2(z - k.get('z', 0), x - k.get('x', 0)); q = 1 + wob * sin(a * freq); V[i] = (k.get('x', 0) + (x - k.get('x', 0)) * q, y + wob * 1.6 * cos(a * freq * 2 + 1), k.get('z', 0) + (z - k.get('z', 0)) * q)
WHITE, STEEL, DARK, ALU, INK = '#f7f4ec/0', '#c3c9d6/11', '#2a2d3a/0', '#8d95a6/8', '#23252f/0'
WOOD, WOOD2, TEAK, CREAM = '#9a6a42/0', '#7a4f30/0', '#6b4029/0', '#f3ead8/0'
RED, GOLD, YEL, BLU, GRN, ORG, PNK = '#c02a22/8', '#f2b632/8', '#ffc53d/8', '#3f7fd6/8', '#2f9a70/8', '#f07a3c/8', '#f06a8a/8'
LAMP, WARM = '#fff1c8/2', '#ffdf9e/2'

# ---------- ชิ้นเล็กที่วางซ้ำ ----------
new('lan')   # โคมแดงแขวน สูงราว 1 จุดอ้างอิงคือปลายเชือกบน
rod((0, 0, 0), (0, -.25, 0), .015, INK, 3); C(0, -.33, 0, .15, .09, GOLD, 6); rev([(.15, -.86), (.41, -.68), (.41, -.5), (.15, -.32)], '#e8402e/2', 7); C(0, -.93, 0, .13, .08, GOLD, 6, cap=False); C(0, -1.22, 0, .05, .3, '#ffb52e/2', 4, 1.6)
new('ac')   # คอมเพรสเซอร์แอร์ หันหน้า +z
B(0, .1, .24, .92, .66, .36, '#e9ebe8/8', 'flrtu'); C(-.12, .43, .42, .26, .015, '#5a606c/0', 9, axis='z'); B(-.12, .41, .44, .5, .025, .01, '#e9ebe8/0', 'f'); B(-.12, .2, .44, .025, .46, .01, '#e9ebe8/0', 'f')
new('win')   # หน้าต่างบานคู่ 1 x 1 ขอบสีตามที่ระบุ
R(-.44, .06, .44, .94, .02, '#8fa3b5/1')
for a, b, c, d in ((0, 0, 1.08, .07), (0, .93, 1.0, .07)): B(a, b, .05, c, d, .16, '#ffffff/5', 'flrtu')
for x in (-.47, .47): B(x, .07, .05, .06, .86, .1, '#ffffff/5', 'flr')
B(0, .07, .035, .04, .86, .04, '#ffffff/5', 'f')
new('shut')   # หน้าต่างบานเกล็ดไม้เปิดสองข้าง กว้าง 1 สูง 1 (บานเปิดยื่นข้างละ .3)
R(-.36, .05, .36, .95, .02, '#8fa3b5/1'); B(0, -.02, .06, .84, .07, .16, CREAM, 'flrtu'); B(0, .94, .06, .84, .07, .14, CREAM, 'flrtu'); B(0, .05, .03, .035, .9, .04, CREAM, 'f')
for s in (-1, 1):
    B(s * .53, .04, .06, .32, .92, .06, '#ffffff/5', 'flrt')
    for i in range(4): B(s * .53, .1 + i * .21, .1, .24, .13, .03, '#d8d8d8/5', 'ft', topz=.2)
new('pot')   # กระถางต้นไม้ สูง 1
C(0, 0, 0, .24, .38, '#b9603f/0', 8, 1.3); S(0, .72, 0, .66, .72, .66, '#4f9a5a/0', 7, 5, jag=.3)
new('wash')   # ราวตากผ้า กว้าง 2.2 จุดอ้างอิงอยู่ที่ราว
rod((-1.1, 0, .3), (1.1, 0, .3), .02, ALU, 3)
for x, w, h, m in ((-.85, .34, .6, '#f4f5f8/0'), (-.45, .3, .42, '#3f7fd6/0'), (-.05, .36, .7, '#f06a8a/0'), (.4, .3, .5, '#ffc53d/0'), (.8, .34, .64, '#4a5a8a/0')): Q((x - w / 2, -h, .33), (x + w / 2, -h, .33), (x + w / 2, 0, .3), (x - w / 2, 0, .3), m, True)
new('leaf')   # บานเฟี้ยมหนึ่งใบ กว้าง .42 สูง 3.2
B(0, 0, 0, .42, 3.2, .06, '#ffffff/5', 'fblrt')
for y in (.2, 1.25, 2.3): B(0, y, .035, .28, .8, .02, '#d2d2d2/5', 'f')
new('balc')   # ระเบียงคอนโด กว้าง 1 ยื่น 1 พื้นอยู่ที่ y = 0
B(0, -.16, .5, 1, .16, 1, '#f3ead8/0', 'flru'); Q((-.5, 0, 0), (.5, 0, 0), (.5, 0, 1), (-.5, 0, 1), '#d8cdbb/0')
B(0, .02, .97, 1, .8, .03, '#ffffff/9', 'fb'); B(-.485, .02, .5, .03, .8, .97, '#ffffff/9', 'lr'); B(.485, .02, .5, .03, .8, .97, '#ffffff/9', 'lr'); B(0, .82, .97, 1.02, .07, .08, WHITE, 'fbtu'); B(-.485, .82, .5, .06, .07, 1, WHITE, 'lrt'); B(.485, .82, .5, .06, .07, 1, WHITE, 'lrt')
new('guy')   # คนตัวจิ๋ว สูง 1 เสื้อสีตามที่ระบุ
for s in (-1, 1): B(s * .06, 0, 0, .09, .48, .1, '#39405c/0', 'flrb'); rod((s * .15, .8, 0), (s * .19, .46, .04), .035, '#ffffff/5', 4)
loft([(.46, .13, .08), (.66, .125, .075), (.8, .17, .09), (.85, .06, .05)], '#ffffff/5', 6, 2); S(0, .92, .01, .15, .17, .16, '#e0a878/0', 6, 4); S(0, .955, -.015, .17, .13, .17, '#2d2228/0', 6, 4)

# ---------- 1 ก๋วยเตี๋ยวเจ๊หงส์: ตึกจีนเก่า ชามยักษ์มีเส้นลอยตามตะเกียบ ----------
new('hong')
WL, TILE = '#f6dfae/0', '#2f7a5c/8'
B(0, 0, -3.8, 9.7, .12, 8.0, '#c99a7c/0', 'flrt'); room(-4.35, 4.35, .12, 3.5, 2.3, WARM, '#f0c98a/2', None, '#d9bf90/0', z=-.12)
body(4.7, 0, -7.6, 0, 3.55, WL, back=True)
for s in (-1, 1):
    R(min(s * 4.35, s * 4.7), 0, max(s * 4.35, s * 4.7), 3.55, 0, WL); C(s * 4.3, .12, .02, .2, 3.4, RED, 8, cap=False); C(s * 4.3, .12, .02, .28, .22, GOLD, 8, .85); C(s * 4.3, 3.2, .02, .2, .3, GOLD, 8, 1.45, cap=False); C(s * 1.45, .12, -.05, .15, 3.4, RED, 7, cap=False); USE('lan', s * 3.0, 3.5, .1, .95)
B(0, 3.5, -.8, 9.8, .34, 2.0, RED, 'flru'); B(0, 3.56, .21, 9.82, .1, .03, GOLD, 'f')
B(-2.9, .12, -.8, 2.3, .9, .9, STEEL, 'flr'); B(-2.9, 1.02, -.8, 2.4, .06, 1.0, ALU, 'flrt'); R(-3.9, .3, -1.9, .85, -.34, RED); B(-2.9, 2.0, -.8, 2.3, .06, .8, ALU, 'flru')
for x in (-4.0, -1.8): B(x, 1.08, -.45, .05, .92, .05, ALU, 'flr')
for i in range(3): S(-3.5 + i * .6, 1.62, -.6, .26, .52, .2, '#a4502c/8', 6, 3)
B(3.0, .12, -.55, 1.5, .5, 1.1, '#8a4a34/0', 'flrt'); R(2.7, .2, 3.3, .5, .01, '#ff7a35/2'); rev([(.55, 0), (.6, .85), (.68, .92)], STEEL, 10, x=3.0, y=.62, z=-.55); C(3.0, 1.45, -.55, .58, .02, '#f6e6c4/2', 10); rod((3.2, 1.4, -.5), (3.75, 2.2, -.2), .04, ALU)
B(.1, .85, -1.2, 1.5, .07, 1.1, RED, 'flrtu'); C(.1, .12, -1.2, .06, .75, ALU, 5, cap=False)
for x in (-.75, .95): C(x, .12, -1.0, .25, .5, BLU, 6, .72)
for i in range(5): R(-1.5 + i * .9, 2.35, -.85 + i * .9, 3.1, -2.38, (RED, '#fff3dc/2')[i % 2])
vee(3.86, 3.0, 5.1, 32, '#8c1a18/8', GOLD, slab=(.14, .16, RED), dots=(7, .09, '#fff0b0/4'))
body(4.5, -1.75, -7.5, 3.55, 6.95, WL, front=True)
for s, f in sides(4.5, -1.75, -7.5):
    with f:
        for a in (1.6, 4.0): USE('shut', s * a, 4.5, .02, 1.4, 1.75, col='#2f7a5c')
gable(5.0, -1.25, -7.9, 6.9, 1.75, TILE, 14, .09, end=RED, edge=GOLD)
worm([(-5.35, 9.15, -4.575), (-4.5, 8.76, -4.575), (0, 8.68, -4.575), (4.5, 8.76, -4.575), (5.35, 9.15, -4.575)], .19, GOLD, 5, 1)
Z = -1.62; BW = '#fdfaf2/2'   # ชามยักษ์
rev([(1.12, 0), (1.12, .34)], RED, 18, y=7.02, z=Z); rev([(1.12, .34), (1.7, .62), (2.25, 1.12), (2.56, 1.75), (2.64, 2.1)], BW, 18, y=7.02, z=Z); rev([(2.64, 2.1), (2.7, 2.5), (2.56, 2.54), (2.44, 2.2)], '#d8322a/2', 18, y=7.02, z=Z)
rev([(2.29, 1.12), (2.37, 1.24)], '#2f5fc0/8', 18, y=7.02, z=Z); rev([(2.585, 1.72), (2.63, 1.84)], '#2f5fc0/8', 18, y=7.02, z=Z)
for i in range(9):
    a = i / 9 * TAU + .15
    with at(cos(a) * 2.5, 8.49, Z - sin(a) * 2.5, yaw=a + pi / 2, pitch=.42): raw([(-.26, 0, .02), (0, -.21, .02), (.26, 0, .02), (0, .21, .02)], [(0, 1, 2, 3)], (RED, '#2f8f5a/8')[i % 2])
rev([(2.44, 2.2), (0, 2.28)], '#c8742c/8', 18, y=7.02, z=Z)
NO, NO2 = '#ffd65a/2', '#ffe794/2'
worm([(cos(i / 9 * TAU) * 1.5 * (1 + .14 * sin(i * 2.6)), 9.52 + .14 * cos(i * 3.1), Z + sin(i / 9 * TAU) * 1.5 * (1 + .14 * cos(i * 1.9))) for i in range(10)], .24, NO, 4, 1, cap=False)
with at(0, 7.02, Z, yaw=rad(64)):
    for i in range(5): x = -.6 + i * .3; j = .1 * sin(i * 2.2); worm([(x * 1.35, 2.3, .62 + j), (x * 1.1 + j, 3.8, .4), (x, 5.2, .2), (x, 5.42, 0), (x, 5.2, -.2), (x * 1.1 - j, 3.8, -.4), (x * 1.35, 2.3, -.62 - j)], .15, (NO, NO2)[i % 2], 4, 1, cap=False)
    for q in (-1, 1): rod((-1.5, 4.75 + q * .16, q * .1), (4.4, 6.7 + q * .3, q * .32), .1, '#a8321c/2', 6, .17); rod((3.5, 6.4 + q * .28, q * .29), (4.42, 6.71 + q * .3, q * .32), .19, GOLD, 6)
for i, (a, t) in enumerate(((2.3, .25), (2.75, .1), (3.2, -.1))):   # หมูแดง ลูกชิ้น ผัก โผล่พ้นขอบชาม
    with at(cos(a) * 1.95, 9.75, Z - sin(a) * 1.95, yaw=a + pi / 2, pitch=-.35 + t): C(0, 0, -.09, .74, .18, '#c8322a/2', 10, axis='z', cap=False); disc(.72, '#f0b79c/2', 10, .1); raw([(cos(j / 10 * TAU) * .72, sin(j / 10 * TAU) * .72, -.1) for j in range(10)], [tuple(reversed(range(10)))], '#f0b79c/2')
for a, r in ((5.3, 1.75), (5.75, 1.7), (.05, 1.75)): S(cos(a) * r, 9.75, Z - sin(a) * r, .88, .84, .88, '#fff3dc/2', 7, 4)
for i in range(3): a = .75 + i * .58; S(cos(a) * 1.85, 9.95 + (i % 2) * .2, Z - sin(a) * 1.85, .8, 1.0, .6, ('#4f9a3a/2', '#79bf4a/2')[i % 2], 6, 3, jag=.25)
GLOW(0, 1.6, 10, 7, '#ffcf90')

# ---------- 2 ปลาหมึกย่างเฮียเปี๊ยก: เพิงไม้สีทะเล เตาถ่านกับหมึกเสียบไม้ยักษ์ ----------
new('pla')
SEA, SEA2, POLE = '#2f8fb0/0', '#247894/0', '#f4efe0/0'
B(0, 0, -3.6, 9.4, .12, 7.6, '#b99a78/0', 'flrt'); room(-4.2, 4.2, .12, 3.45, 2.4, '#ffe2a8/2', '#5fb0c4/2', None, '#9cc4c8/0', z=-.1); body(4.5, 0, -7.2, 0, 3.5, SEA)
for x in (-4.35, -1.5, 1.5, 4.35): B(x, .12, .02, .26, 3.4, .26, POLE, 'flr')
B(0, 3.45, -.75, 9.6, .34, 2.0, '#8a6242/0', 'flru')
B(-2.7, .12, -.75, 2.9, .8, 1.1, '#5fb0c4/8', 'flr'); B(-2.7, .92, -.75, 3.0, .08, 1.2, '#eef4f6/8', 'flrt'); S(-2.7, 1.0, -.8, 2.8, .5, 1.0, '#eef4f6/8', 8, 3, jag=.12, e=3)
for i in range(4): x = -3.7 + i * .64; m = ('#f58a5c/2', '#e8663c/2')[i % 2]; S(x, 1.3, -.62, .3, .16, .52, m, 6, 3); raw([(x - .22, 1.33, -.85), (x + .22, 1.33, -.85), (x, 1.33, -1.15)], [(0, 1, 2)], m)
C(2.9, .12, -.8, .75, .75, '#3a3d48/0', 10, 1.05); C(2.9, .88, -.8, .66, .03, '#ff6a2a/2', 10)
for i in range(4): S(2.45 + i * .3, 1.05, -.75, .22, .12, .8, '#e8663c/2', 5, 3); rod((2.45 + i * .3, 1.05, -.4), (2.45 + i * .3, 1.05, .1), .025, '#e8c98c/0', 3)
for i in range(3): R(-1.2 + i * .85, 2.0, -.55 + i * .85, 3.0, -2.48, (RED, '#ffe2a8/2', SEA2)[i])
for i, m in enumerate((ORG, YEL, RED)): S(4.62, 2.6 - i * .52, -.5 - i * .5, .5, .56, .5, m, 6, 4)   # ทุ่น
with at(-4.35, 2.0, .24):   # ห่วงยาง
    for i in range(8): a, b = i / 8 * TAU, (i + 1) / 8 * TAU; rod((cos(a) * .5, sin(a) * .5, 0), (cos(b) * .5, sin(b) * .5, 0), .14, (RED, '#eef4f6/8')[i % 2], 4)
def dried(q):   # หมึกแห้งตากบนราว
    rod((-2.4, 5.28, .1), (2.4, 5.28, .1), .03, '#c99a62/0', 3)
    for i in range(6): x = -2.05 + i * .82; h = .08 * (i % 2); raw([(x - .26, 4.66 - h, .08), (x + .26, 4.66 - h, .08), (x + .3, 5.0 - h, .08), (x, 5.26, .08), (x - .3, 5.0 - h, .08)], [(0, 1, 2, 3, 4)], '#f0b98a/0'); raw([(x - .18, 4.12 - h, .08), (x + .18, 4.12 - h, .08), (x + .12, 4.64 - h, .08), (x - .12, 4.64 - h, .08)], [(0, 1, 2, 3)], '#e09a68/0')
vee(3.8, 4.4, 5.2, 32, '#14506a/0', '#c99a62/0', slab=(.14, .16, '#8a6242/0'), lip=.2, nose=.2, th=2.62, sh=.76, deco=dried)
body(4.3, -1.8, -7.1, 3.5, 7.9, SEA, front=True)
for s, f in sides(4.3, -1.8, -7.1):
    with f:
        for y in (4.15, 7.2): B(s * 2.65, y, .02, 5.3, .06, .03, SEA2, 'f')
        USE('win', s * 1.5, 5.0, .02, 1.3, 1.6, col='#f4efe0'); USE('win', s * 3.8, 5.0, .02, 1.3, 1.6, col='#f4efe0')
gable(4.7, -1.4, -7.5, 7.85, 1.15, '#a9b9bf/8', 16, .1, end=SEA, edge=POLE)
Z = -1.2; CL = '#d0703f/0'   # เตาอั้งโล่กับถ่าน
rev([(1.36, 0), (1.7, .72), (1.86, .84), (1.86, 1.08), (1.5, 1.1), (1.42, .8)], CL, 14, y=8.3, z=Z); rev([(1.42, .8), (0, .95)], '#ff5a1e/2', 12, y=8.3, z=Z); R(-.4, 8.45, .4, 8.8, Z + 1.66, '#ff8a3a/2')
for i in range(6): a = i * 2.4; r = .45 + (i % 3) * .4; S(cos(a) * r, 9.25, Z + sin(a) * r, .6, .34, .55, ('#3a3038/0', '#ff8a3a/2')[i % 2], 5, 3, jag=.3)
for i in range(4): x = -1.05 + i * .7; q = math.sqrt(1.75 ** 2 - x * x); rod((x, 9.42, Z - q), (x, 9.42, Z + q), .05, '#4a4e5c/8')
SQ, SQ2, BURN = '#f58a5c/2', '#e8663c/2', '#8a3216/0'   # หมึกยักษ์: ปีกหันเฉียงให้เห็นจากสองทิศ
with at(0, 10.85, Z, yaw=rad(68), roll=.06, k=.98):
    rod((0, -1.7, 0), (0, 4.0, 0), .11, '#e8c98c/0', 6); rod((0, 4.0, 0), (0, 4.4, 0), .11, '#e8c98c/0', 6, .02)
    loft([(-.05, .8, .55), (.12, 1.06, .78), (.7, 1.18, .86), (1.5, 1.1, .8), (2.3, .82, .6), (3.0, .46, .36), (3.5, .08, .08)], SQ, 12, 1)
    for s in (-1, 1): ext([(s * x, y) for x, y in ((.62, 1.75), (1.5, 1.95), (2.05, 2.4), (1.95, 2.75), (1.2, 3.15), (.1, 3.62))][::s], .26, SQ2)
    for y, a, b in ((.4, 1.135, .835), (.95, 1.165, .85), (1.5, 1.1, .8), (2.02, .93, .68)): loft([(y - .08, a * 1.015, b * 1.02), (y + .08, a * 1.01, b * 1.015)], BURN, 12, 0)
    S(0, -.42, 0, 1.5, 1.1, 1.0, SQ, 10, 4)
    for s in (-1, 1):
        S(s * .56, -.34, 0, .62, .66, 1.24, '#fffdf4/2', 8, 4)
        for q in (-1, 1): S(s * .58, -.36, q * .56, .34, .4, .2, INK, 6, 3)
    for i in range(8): s = -1 if i < 4 else 1; j = i % 4; q = (.1, .34, .62, .9)[j]; z = .22 * (-1) ** i; worm([(s * q * .55, -.75, z), (s * (q * .9 + .1), -1.25 - j * .02, z * 1.5), (s * (q * 1.35 + .22), -1.5 + j * .12, z * 2), (s * (q * 1.6 + .42), -1.3 + j * .22, z * 2)], [.19, .16, .12, .05], (SQ, SQ2)[i % 2], 5, 1, cap=False)
GLOW(0, 1.6, 10, 7, '#ffc08a')

# ---------- 3 ขนมครกป้าติ๋ม: เรือนไม้มุงจากริมน้ำ เตาขนมครกยักษ์ ----------
new('khanom')
TH, LEAF, PUT = '#d3aa58/0', '#4f9a3f/0', '#fffaf0/2'
B(0, 0, -2.9, 8.2, .3, 6.2, WOOD2, 'flrt'); room(-3.5, 3.5, .3, 3.2, 2.2, '#ffd98e/2', '#c98f56/2', None, WOOD, z=-.25); body(3.75, -.1, -5.7, .3, 3.2, WOOD)
for s, f in sides(3.75, -.1, -5.7):
    with f:
        for y in (.95, 1.6, 2.25, 2.9): B(s * 2.8, y, .01, 5.6, .05, .02, WOOD2, 'f')
        B(s * 2.9, 1.3, .06, 1.7, 1.2, .1, '#ffcf7a/2', 'f'); B(s * 2.9, 2.5, .3, 1.9, .06, .7, LEAF, 'flrtu')
for x in (-3.65, 0, 3.65): B(x, .3, 0, .22, 3.0, .22, TEAK, 'flr')
B(0, .3, -.45, 6.9, .85, .7, WOOD, 'flr'); B(0, 1.15, -.42, 7.1, .07, .9, '#c99560/0', 'flrt')
for x in (-2.3, -.9):
    C(x, 1.22, -.42, .5, .34, '#c8693c/0', 8, 1.12, cap=False); C(x, 1.56, -.42, .6, .08, '#2b2e38/8', 9)
    for i in range(6): dot(x + cos(i / 6 * TAU) * .36, 1.66, -.42 + sin(i / 6 * TAU) * .36, .11, PUT)
for i in range(6): x = 1.0 + (i % 3) * .8; z = -.6 + (i // 3) * .38; S(x, 1.3, z, .62, .16, .34, LEAF, 5, 3); S(x, 1.4, z, .4, .2, .26, PUT, 5, 3)
for i in range(4): R(-3.0 + i * 1.6, 2.2, -1.9 + i * 1.6, 2.95, -2.44, (LEAF, PUT)[i % 2])
B(0, 3.15, .05, 7.9, .2, .22, TEAK, 'flru')
RF = ((.75, 3.2, -1.35, 4.25), (-.95, 4.12, -2.9, 5.6))   # หลังคามุงจากสองชั้น
for zf, yf, zb, yb in RF: ribs(-4.35, 4.35, zf, yf, zb, yb, TH, 16, .11); B(0, yf - .16, zf - .03, 8.7, .2, .08, '#b98f42/0', 'fu')
with at(0, 0, -5.8, yaw=pi):
    for zf, yf, zb, yb in RF: ribs(-4.35, 4.35, zf, yf, zb, yb, TH, 10, .11)
for s in (-1, 1): raw([(s * 3.8, 3.2, .3), (s * 3.8, 3.2, -6.1), (s * 3.8, 5.5, -2.9)], [(0, 1, 2) if s > 0 else (2, 1, 0)], WOOD); rod((s * 4.35, 3.15, .78), (s * 4.35, 5.95, -3.05), .09, TEAK); rod((s * 4.35, 3.15, -6.58), (s * 4.35, 5.95, -2.75), .09, TEAK)
B(0, 5.55, -2.9, 8.7, .16, .5, TEAK, 'fblrt')
for s in (-1, 1): rod((s * 1.3, 3.4, .1), (s * 1.3, 4.5, .1), .08, TEAK); rod((s * 3.5, 4.0, -1.1), (s * 3.5, 4.6, -1.1), .08, TEAK)
vee(4.42, 2.8, 4.6, 32, '#2f6a35/0', '#b8d86a/0', zb=-2.15, slab=(.1, .14, TEAK), lip=.15, nose=.16)
for s in (-1, 1):   # ใบตองแหลมที่ปลายป้าย
    with at(s * 4.6 * cos(rad(32)), 4.42, 1.0 - 4.6 * sin(rad(32)), yaw=s * rad(32)):
        for y, r in ((.35, .5), (1.35, .15), (2.3, -.25)): ext([(0, y - .32), (s * .75, y + r), (0, y + .32)][::s], .06, LEAF)
Z = -1.72; PAN, PAN2 = '#2b2e38/8', '#444957/8'   # กระทะขนมครกยักษ์ตั้งบนเตาดิน เห็นได้สองหน้า
B(0, 7.3, Z, 2.4, .5, 1.5, '#c8693c/0', 'fblrt', .8)
with at(0, 9.98, Z, yaw=rad(66), pitch=pi / 2):
    rev([(2.3, -.32), (2.5, -.32), (2.5, .32), (2.3, .32)], PAN2, 22); rev([(2.3, .32), (2.3, .2), (0, .2)], PAN, 22); rev([(0, -.2), (2.3, -.2), (2.3, -.32)], PAN, 22)
    for q in (-1, 1):
        for i in range(7):
            a = i / 6 * TAU; r = 1.52 if i < 6 else 0; x, z = cos(a) * r, sin(a) * r; T = (('#5fae3f/2', '#ffd23f/2', '#a678d0/2')[i % 3], '#5fae3f/2')
            with at(x, q * .2, z, pitch=0 if q > 0 else pi):
                rev([(.72, 0), (.66, .12)], '#d99a48/2', 8); rev([(.66, .1), (.42, .34), (0, .44)], PUT, 8)
                for j in range(3): b = j * 2.1 + i; raw([(cos(b) * .26 + u, .43, sin(b) * .26 + v) for u, v in ((-.13, .08), (.13, .08), (0, -.14))], [(0, 1, 2)], T[j % 2])
    for s in (-1, 1): worm([(s * 2.4, 0, -.55), (s * 2.95, 0, -.4), (s * 2.95, 0, .4), (s * 2.4, 0, .55)], .13, PAN2, 5, 1, cap=False)
GLOW(0, 1.4, 9, 6.5, '#ffd08a')

# ---------- 4 ร้านทองแท้แน่นะ: หน้าร้านแดงทอง หุ่นโชว์สร้อยยักษ์ ----------
new('gold')
RW, G2, GL2 = '#b3201f/0', '#ffc93a/2', '#ffe9b0/2'
B(0, 0, -3.8, 9.9, .14, 8.0, '#d8c7b0/0', 'flrt'); room(-4.4, 4.4, .14, 3.5, 2.2, '#ffd36a/2', '#d8372a/2', None, GL2, z=-.15); body(4.8, 0, -7.6, 0, 3.55, RW)
for x in (-4.55, 4.55): B(x, .14, -.02, .5, 3.4, .36, RW, 'flr')
for x in (-4.55, -1.6, 1.6, 4.55): C(x, .14, .16, .2, 3.0, RED, 8, cap=False); C(x, .14, .16, .28, .24, GOLD, 8, .85); C(x, 2.95, .16, .2, .3, GOLD, 8, 1.5, cap=False)
for s in (-1, 1):   # ตู้โชว์กระจกหน้าร้าน สร้อยเรียงบนผ้าแดง
    x = s * 3.05; B(x, .14, -.3, 2.6, .75, .5, RED, 'flr'); B(x, .86, -.3, 2.64, .1, .56, GOLD, 'flrt'); R(x - 1.2, 1.0, x + 1.2, 2.7, -.75, '#8c1414/2')
    for r in range(2):
        for i in range(5): u = x - .92 + i * .46; y = 2.5 - r * .8; raw([(u - .17, y, -.72), (u - .1, y, -.72), (u, y - .5, -.7), (u, y - .66, -.7)], [(0, 3, 2, 1)], G2); raw([(u + .17, y, -.72), (u + .1, y, -.72), (u, y - .5, -.7), (u, y - .66, -.7)], [(1, 2, 3, 0)], G2)
for s in (-1, 1): R(min(s * .05, s * 1.3), .16, max(s * .05, s * 1.3), 2.9, -.7, GL2); B(s * .22, 1.1, -.64, .08, 1.0, .1, GOLD, 'flr'); B(s * 1.35, .14, -.66, .1, 2.9, .12, GOLD, 'flr')
B(0, 2.9, -.66, 2.8, .12, .12, GOLD, 'fu'); R(-1.3, 3.02, 1.3, 3.5, -.68, '#d8372a/2')
B(0, 3.5, -.8, 10, .36, 2.0, RED, 'flru'); B(0, 3.58, .21, 10.02, .2, .04, GOLD, 'f')
def coins(q):   # แถบลายเหรียญทอง
    for i in range(6):
        x = -2.1 + i * .84; disc(.42, G2, 10, .05, 4.66, x)
        raw([(x - .15, 4.51, .07), (x + .15, 4.51, .07), (x + .15, 4.81, .07), (x - .15, 4.81, .07)], [(0, 1, 2, 3)], RW)
vee(3.88, 4.4, 5.2, 32, '#8c1414/8', GOLD, slab=(.14, .2, GOLD), dots=(9, .1, '#fff2b8/4'), lip=.18, nose=.22, th=2.62, sh=.76, deco=coins)
body(4.7, -1.85, -7.5, 3.55, 8.5, RW, [(.9, 2.1, 4.9, 7.2), (3.3, 4.5, 4.9, 7.2)], front=True, pane='#ffb84a/2')
for s, f in sides(4.7, -1.85, -7.5):
    with f:
        for a in (1.5, 3.9):
            for q in (-.6, 0, .6): B(s * a + q, 4.9, 0, .07, 2.3, .06, GOLD, 'flr')
            for y in (4.82, 6.0, 7.16): B(s * a, y, .03, 1.42, .09, .1, GOLD, 'ftu')
B(0, 8.45, -4.65, 9.8, .3, 6.0, GOLD, 'fblrtu'); B(0, 8.75, -4.65, 9.5, .5, 5.7, RW, 'fblr'); flat(4.75, -1.8, -7.5, 9.2, '#d2a05a/0')
for s in (-1, 1): B(s * 4.35, 9.0, -2.1, 1.0, 1.0, .5, RW, 'fblrt'); B(s * 4.35, 10.0, -2.1, 1.2, .14, .7, GOLD, 'fblrtu'); S(s * 4.35, 10.45, -2.1, .7, .7, .7, G2, 7, 4)
V = '#d8282c/2'   # หุ่นคอกำมะหยี่กับสร้อย
with at(0, 8.48, -.98, k=1.16):
    BU = [(0, 1.75, .82, 0, 0), (.25, 2.05, .95, 0, 0), (1.05, 2.12, .98, 0, 0), (1.65, 1.85, .9, 0, -.05), (2.05, 1.25, .78, 0, -.1), (2.4, .84, .68, 0, -.14), (3.1, .74, .62, 0, -.16), (3.6, .8, .64, 0, -.16)]
    B(0, -.02, 0, 3.7, .16, 1.9, GOLD, 'fblrt'); loft(BU, V, 14, 2)
    def skin(y):
        for p, q in zip(BU, BU[1:]):
            if p[0] <= y <= q[0]: t = (y - p[0]) / (q[0] - p[0]); return [p[i] + (q[i] - p[i]) * t for i in range(5)]
        return BU[-1]
    for i in range(23):
        t = (i + .5) / 23 * 2 - 1; a = pi / 2 - t * 2.55; y = .92 + 1.95 * abs(t) ** 1.25; _, rx, rz, _, zc = skin(y); S(cos(a) * (rx + .08), y, zc + sin(a) * (rz + .1), .5, .4, .4, (GOLD, G2)[i % 2], 6, 3)
    with at(0, .55, 1.12, pitch=-.06): C(0, 0, -.1, .62, .22, G2, 12, axis='z'); C(0, 0, .1, .46, .06, GOLD, 10, axis='z'); C(0, 0, .14, .24, .1, '#e8203a/8', 7, .7, axis='z')
def bar(x, y, z, yaw=0):
    with at(x, y, z, yaw=yaw): B(0, 0, 0, 1.5, .42, .74, G2, 'fblrt', .8, .72)
for s in (-1, 1):
    for x, y, z, r in ((3.2, 8.48, -1.55, .1), (3.27, 8.9, -1.55, -.06), (3.15, 9.32, -1.57, .15)): bar(s * x, y, z, s * r)
GLOW(0, 1.6, 10.5, 7, '#ff9a6a')

# ---------- 5 โฮสเทลฝรั่งหลง: ตึกแคบสีสด เป้ยักษ์ เสาป้ายชี้ทุกทิศ ----------
new('hostel')
YW, CO, SK, MN = '#ffc94a/0', '#f2705a/0', '#4aa8d8/0', '#5fc0a0/0'
B(0, 0, -3.5, 7.6, .12, 7.4, '#cdb79c/0', 'flrt'); body(3.5, 0, -7, 0, 3.55, YW); room(-1.5, 1.5, .12, 3.1, 1.6, '#ffe6b0/2', '#f2b84a/2', None, '#ffd98a/2', z=0); wall(-3.5, 3.5, 0, 3.55, 0, YW, [(-3.05, -1.85, .9, 2.7), (-1.5, 1.5, .12, 3.1), (1.85, 3.05, .9, 2.7)], dep=0)
for s in (-1, 1): USE('win', s * 2.45, .86, -.02, 1.24, 1.88, col='#f7f4ec')
B(-.6, .12, -1.0, 1.5, 1.0, .5, CO, 'flrt'); B(-.6, 1.12, -1.0, 1.6, .08, .6, WHITE, 'flrt'); R(.45, .12, 1.3, 2.4, -1.58, SK); B(1.62, .12, .08, .2, 3.0, .2, WHITE, 'flr'); B(-1.62, .12, .08, .2, 3.0, .2, WHITE, 'flr')
B(0, 3.5, -.65, 7.4, .28, 1.8, CO, 'flru')
def flags(q):   # ธงราวกับข้อความเชิญ
    SIGN('n0', q * -.1, 3.98, .03, 3.5, 1.2)
    for i in range(7): x = -1.86 + i * .62; raw([(x - .26, 5.72, .06), (x, 5.26, .06), (x + .26, 5.72, .06)], [(0, 1, 2)], (CO, YW, MN)[i % 3])
vee(3.8, 4.8, 4.15, 34, '#1f4e8c/8', WHITE, slab=(.14, .16, CO), lip=.14, th=2.66, sh=.9, deco=flags)
for i, (y, m, dx) in enumerate(((3.55, SK, 0), (6.95, CO, .22), (9.65, MN, -.22))):   # ชั้นบนเหมือนกล่องซ้อนเยื้องกัน
    h = 3.4 if i == 0 else 2.7
    with at(dx, 0, 0): body(3.4, -1.95, -6.95, y, y + h, m, front=True); B(0, y + h - .02, -4.45, 6.96, .16, 5.2, WHITE, 'fblru')
    for s, f in sides(3.4, -1.95, -6.95):
        with at(dx, 0, 0):
            with f:
                for a in (1.3, 3.5): USE('win', s * a, y + (1.0 if i == 0 else .55), .02, 1.15, 1.5, col='#f7f4ec')
for s in (-1, 1): USE('win', s * 2.45 - .22, 10.2, -1.93, 1.0, 1.5, col='#f7f4ec')
flat(3.6, -1.85, -7.05, 12.5, '#c9bda8/0', 3.2); B(-1.6, 12.5, -4.8, 1.6, 1.3, 1.6, YW, 'fblrt'); USE('ac', 3.62, 7.3, -5.9, 1.1, yaw=pi / 2)
BP, BP2, ST = '#1fa8a4/2', '#167a84/2', '#ffc53d/2'   # เป้เดินทางยักษ์
with at(0, 8.72, -.66, k=1.04):
    S(0, 2.0, 0, 3.3, 4.0, 2.0, BP, 12, 7, 3.6); S(0, 3.65, .06, 3.45, 1.2, 2.2, BP2, 12, 5, 3.4); S(0, 1.35, .95, 2.4, 1.9, 1.1, BP2, 10, 5, 3.4); B(0, 1.95, 1.46, 1.8, .1, .08, ST, 'fut')
    for s in (-1, 1):
        S(s * 1.75, 1.35, 0, .9, 1.9, 1.2, BP2, 8, 5, 3); rods([(s * .8, 4.1, 1.05), (s * .8, 3.3, 1.22), (s * .8, 2.35, 1.12)], .1, ST); B(s * .8, 2.65, 1.12, .38, .36, .16, WHITE, 'flrtu')
        with at(s * 1.72, 4.55, -.05, yaw=s * pi / 2): disc(.58, '#ffd98a/2', 10, .01); disc(.32, CO, 8, .03)
        rod((s * 1.1, 4.0, -.55), (s * 1.1, 5.1, -.5), .07, ST); rod((s * 1.1, 4.0, .5), (s * 1.1, 5.1, .4), .07, ST)
    C(-1.72, 4.55, -.05, .58, 3.44, '#f0563c/2', 12, axis='x', cap=False); C(1.85, 2.0, .1, .36, 1.35, WHITE, 8); C(1.85, 3.35, .1, .2, .25, BLU, 7)
C(-4.15, 0, .08, .12, 3.7, WHITE, 6); S(-4.15, 3.8, .08, .4, .4, .4, ORG, 6, 4)   # เสาป้ายชี้ทาง
for i, (y, r, m, L) in enumerate(((3.25, .35, RED, 1.5), (2.75, 2.6, BLU, 1.5), (2.25, -.7, YEL, 1.4), (1.75, 3.9, GRN, 1.5), (1.25, 1.2, PNK, 1.3))):
    with at(-4.15, y, .08, yaw=r): ext([(-.35, -.21), (L - .4, -.21), (L, 0), (L - .4, .21), (-.35, .21), (-.18, 0)], .08, m)
GLOW(0, 1.2, 8.5, 5.5, '#ffd9a0')

# ---------- 6 ร้านสมุนไพรลุงสิงห์: ร้านไม้บานเฟี้ยม โหลดองรากไม้ยักษ์ ----------
new('herb')
TK, TK2 = '#b0713f/0', '#7a4526/0'
B(0, 0, -3.6, 9.2, .14, 7.6, '#c9a27a/0', 'flrt'); room(-3.3, 3.3, .14, 3.4, 2.0, '#9a6034/2', '#d09a58/2', None, '#c08a52/0', z=-.1); body(4.4, 0, -7.2, 0, 3.5, TK); wall(-4.4, 4.4, 0, 3.5, 0, TK, [(-3.3, 3.3, .14, 3.4)], dep=0)
for i in range(6):   # ตู้ลิ้นชักยา
    for j in range(4): x, y = -2.85 + i * 1.0, .4 + j * .74; R(x - .4, y, x + .4, y + .6, -2.07, ('#c98a4e/2', '#b0713f/2')[(i + j) % 2]); dot(x, y + .3, -2.05, .07, '#ffd98a/2')
B(1.2, .14, -.75, 3.4, .9, .7, TK2, 'flr'); B(1.2, 1.04, -.75, 3.6, .08, .86, '#c98a4e/0', 'flrt')
for i, m in enumerate(('#d9b98a/0', '#8a9a4a/0', '#c8693c/0', '#d9b98a/0')): C(.05 + i * .78, 1.12, -.7, .26, .4, m, 7, cap=False); C(.05 + i * .78, 1.52, -.7, .29, .1, TK2, 7)
for s in (-1, 1):   # บานเฟี้ยมพับอยู่สองข้าง
    for i in range(3): x = s * (3.35 + i * .36); yw = s * (.5 if i % 2 else -.5); USE('leaf', x, .14, .12, 1, yaw=yw, col='#4f9a72')
for i in range(5): S(-3.0 + i * .5, 2.95 - (i % 2) * .12, -.25, .3, .6, .26, ('#8a9a4a/0', '#d9b98a/0')[i % 2], 5, 3, jag=.3)
rod((-3.3, 3.3, -.25), (3.3, 3.3, -.25), .03, TK2)
B(0, 3.45, -.75, 9.4, .3, 2.0, TK2, 'flru')
vee(3.78, 2.95, 5.0, 32, '#3a2114/8', '#d99a3c/8', slab=(.14, .16, TK2), lip=.18, nose=.2)
body(4.3, -2.3, -7.1, 3.5, 7.0, TK, front=True)
for s, f in sides(4.3, -2.3, -7.1):
    with f:
        for a in (1.2, 3.4): USE('shut', s * a, 4.5, .02, 1.25, 1.7, col='#4f9a72')
        for y in (4.05, 6.55): B(s * 2.4, y, .03, 4.8, .1, .04, TK2, 'f')
gable(4.8, -1.8, -7.6, 6.95, 1.7, '#c8552f/0', 14, .09, end=TK2, edge=TK2)
Z = -.78; AM, RT, RT2 = '#f2ab3a/2', '#8a4a1e/2', '#b86a2c/2'; Y0 = 6.9   # โหลแก้วดองราก
rev([(1.42, 0), (1.72, .18), (1.8, .5), (1.8, 3.3), (1.74, 3.6)], AM, 18, y=Y0, z=Z); rev([(1.74, 3.6), (1.5, 3.95), (1.28, 4.1), (1.28, 4.3)], '#fdeec4/2', 18, y=Y0, z=Z)
for i in range(14): a, b = i / 14 * TAU, (i + 1) / 14 * TAU; raw([(cos(a) * 1.36, Y0 + 4.32, Z - sin(a) * 1.36), (cos((a + b) / 2) * 1.62, Y0 + 3.66, Z - sin((a + b) / 2) * 1.62), (cos(b) * 1.36, Y0 + 4.32, Z - sin(b) * 1.36)], [(0, 1, 2)], '#d8362c/2')
rev([(1.38, 4.24), (1.42, 4.34), (1.38, 4.44)], '#ffd98a/2', 14, y=Y0, z=Z); rev([(1.36, 4.32), (1.4, 4.75), (1.1, 5.0), (0, 5.08)], '#d8362c/2', 16, y=Y0, z=Z)
def root(a, pts, r, m):   # รากโสมนูนออกมาจากผิวโหล มุม 90 = หน้าร้าน
    worm([(cos(a + u / 1.8) * 1.74, Y0 + v, Z + sin(a + u / 1.8) * 1.74) for u, v in pts], r, m, 6, 1, cap=False)
for a in (rad(32), rad(148), rad(268)):
    root(a, [(0, 3.35), (.04, 2.95), (0, 2.35), (-.06, 1.75), (-.1, 1.35)], [.12, .3, .4, .38, .24], RT); root(a, [(-.1, 1.5), (-.38, .95), (-.5, .45), (-.42, .12)], [.24, .18, .1, .04], RT); root(a, [(-.04, 1.5), (.3, 1.0), (.36, .5), (.6, .2)], [.24, .17, .1, .04], RT)
    root(a, [(.12, 2.6), (.6, 2.35), (.78, 1.8)], [.2, .14, .05], RT); root(a, [(-.12, 2.4), (-.62, 2.3), (-.86, 2.75)], [.2, .14, .05], RT)
with at(0, Y0 + 1.95, Z + 1.83): raw([(-.78, 0, 0), (0, -.78, -.02), (.78, 0, 0), (0, .78, -.02)], [(0, 1, 2, 3)], '#d8362c/2'); raw([(-.56, 0, .02), (0, -.56, .01), (.56, 0, .02), (0, .56, .01)], [(0, 1, 2, 3)], '#ffd98a/2')
rev([(.5, 0), (.42, .35), (.8, .75), (.88, 1.2), (.72, 1.22), (0, .85)], '#a3abb5/0', 10, x=-3.9, y=.1, z=.12); rod((-3.8, 1.0, .1), (-3.1, 2.3, -.1), .13, '#c3c9d0/0', 6, .2)   # ครกหินกับสาก
GLOW(0, 1.2, 9.5, 5.5, '#ffb870')

# ---------- 7 ชานมไข่มุกคิวแตก: ร้านพาสเทล แก้วชานมยักษ์มีหน้ายิ้ม ----------
new('cha')
PK, PK2, CM = '#f9b8cc/0', '#ef86a6/2', '#fff4e2/0'
B(0, 0, -3.7, 9.4, .12, 7.8, '#e6d3c4/0', 'flrt'); room(-3.4, 3.4, .12, 3.4, 2.2, '#ffe6ee/2', '#ffcfdd/2', None, '#e6d3c4/0', z=-.08); body(4.5, -.8, -7.4, 0, 3.5, PK)
for s in (-1, 1): R(min(s * 3.4, s * 3.7), 0, max(s * 3.4, s * 3.7), 3.5, 0, PK)
Q((3.7, 0, 0), (4.5, 0, -.8), (4.5, 3.5, -.8), (3.7, 3.5, 0), PK); Q((-4.5, 0, -.8), (-3.7, 0, 0), (-3.7, 3.5, 0), (-4.5, 3.5, -.8), PK)
B(0, .12, -.6, 6.6, .9, .7, PK2, 'flr'); B(0, 1.02, -.55, 6.8, .09, .95, WHITE, 'flrtu')
for i in range(9): R(-3.1 + i * .7, .3, -2.75 + i * .7, .85, -.24, CM)
for i in range(5): x = -2.9 + i * .44; C(x, 1.11, -.5, .13, .36, ('#d9a566/2', '#f3dcb4/2')[i % 2], 6, 1.25); C(x, 1.47, -.5, .17, .05, PK2, 6)
for x in (1.6, 2.4): C(x, 1.11, -.75, .3, .8, STEEL, 9); C(x, 1.91, -.75, .33, .08, '#4a3a44/0', 9)
for i in range(4): R(-3.1 + i * 1.6, 2.1, -1.8 + i * 1.6, 3.15, -2.26, ('#8a4a2a/2', '#fffaf0/2')[i % 2]); R(-2.75 + i * 1.6, 2.3, -2.15 + i * 1.6, 2.95, -2.25, ('#f3dcb4/2', '#d9a566/2')[i % 2])
B(0, 3.48, -.7, 9.3, .32, 2.0, PK2, 'flru')
vee(3.82, 3.0, 5.1, 32, '#fff4e2/8', PK2, slab=(.14, .18, CM), lip=.16, nose=.2)
body(4.4, -1.8, -7.2, 3.5, 7.0, CM, front=True)
for s, f in sides(4.4, -1.8, -7.2):
    with f:
        for a in (1.4, 3.8): USE('win', s * a, 4.4, .02, 1.5, 1.7, col='#f9b8cc')
        B(s * 2.7, 6.45, .03, 5.4, .3, .06, PK2, 'fut')
B(0, 6.95, -4.55, 9.2, .5, 5.9, PK2, 'flrb'); flat(4.6, -1.6, -7.5, 7.45, CM); USE('ac', 2.6, 7.45, -5.6, 1.3, yaw=.3); USE('pot', -3.0, 7.45, -4.4, 1.5)
Z, Y0 = -.98, 7.0   # แก้วชานมยักษ์
C(0, Y0, Z, 1.55, .16, CM, 16); T1, T2, T3 = '#b9783e/2', '#d9a566/2', '#f6e2bd/2'
CUP = [(1.24, .16), (1.33, .28), (1.48, 1.35), (1.67, 2.95), (1.75, 3.6)]
rev(CUP[:3], T1, 18, y=Y0, z=Z); rev(CUP[2:4], T2, 18, y=Y0, z=Z); rev(CUP[3:], T3, 18, y=Y0, z=Z); rev([(1.75, 3.55), (1.93, 3.62), (1.93, 3.86), (1.78, 3.94)], PK2, 18, y=Y0, z=Z); rev([(1.78, 3.92), (1.66, 4.42), (1.25, 4.86), (.55, 5.08), (0, 5.12)], '#d5eef7/8', 16, y=Y0, z=Z)
def cupr(y):
    for (r0, y0), (r1, y1) in zip(CUP, CUP[1:]):
        if y0 <= y <= y1: return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
for k, y in enumerate((.5, .92, 1.34)):
    for i in range(13):
        with onr((i + k * .5) / 13 * TAU, cupr(y) - .02, Y0 + y, 0, Z): bump(.2, .13, '#3a2018/8', 6)
for a in (rad(38), rad(142)):   # หน้ายิ้มสองฝั่ง หันรับคนขี่ทั้งสองทิศ
    for s in (-1, 1):
        with onr(a + s * .27, cupr(2.35), Y0 + 2.38, 0, Z): bump(.15, .06, '#3a2018/8', 7, 1.25)
        with onr(a + s * .47, cupr(2.0), Y0 + 2.02, 0, Z): bump(.2, .04, '#f59a9a/2', 7, .7)
    worm([(cos(a + u) * (cupr(2.0) + .03), Y0 + v, Z + sin(a + u) * (cupr(2.0) + .03)) for u, v in ((-.13, 2.12), (-.07, 2.0), (0, 1.96), (.07, 2.0), (.13, 2.12))], .045, '#3a2018/8', 4, 1)
p0, p1 = Vector((.2, Y0 + 4.7, Z)), Vector((1.15, Y0 + 7.1, Z - .15))
for i in range(5): rod(p0.lerp(p1, i / 5), p0.lerp(p1, (i + 1) / 5), .27, (PK2, '#fffaf0/2')[i % 2], 8)
for x in (2.2, 3.1, 4.0): C(x, .1, .85, .2, .05, GOLD, 8); C(x, .1, .85, .05, .95, GOLD, 5); S(x, 1.1, .85, .17, .17, .17, GOLD, 6, 3)   # เสากั้นคิว
for x in (2.2, 3.1): worm([(x, .98, .85), (x + .45, .68, .85), (x + .9, .98, .85)], .045, '#d8322a/8', 4, 2)
C(-3.6, .1, .7, .05, 1.2, GOLD, 5); B(-3.6, 1.25, .7, 1.3, 1.15, .1, PK2, 'fblrt'); SIGN('n0', -3.6, 1.32, .76, 1.16, 1.0)
GLOW(0, 1.6, 10, 7, '#ffb8d0')

# ---------- 8 กะเพราไข่ดาวไม่สุก: จานยักษ์ ไข่แดงเยิ้มล้นขอบ ----------
new('krapao')
YL, GR, RD = '#fbdc8a/0', '#2f8f5a/0', '#e0452f/0'
B(0, 0, -3.7, 9.6, .12, 7.8, '#d8c8b0/0', 'flrt'); room(-4.1, 4.1, .12, 3.45, 2.4, '#ffe9b8/2', '#9fd8a8/2', None, '#d8c8b0/0', z=-.1); body(4.6, 0, -7.3, 0, 3.5, YL)
for x in (-4.35, 4.35): B(x, .12, -.04, .5, 3.4, .2, GR, 'flr')
B(-2.6, .12, -.75, 2.8, .85, 1.0, STEEL, 'flr'); B(-2.6, .97, -.75, 2.9, .06, 1.1, ALU, 'flrt'); rev([(.3, 0), (.72, .3), (.78, .34)], '#2b2e38/8', 10, x=-2.7, y=1.12, z=-.7); rod((-2.0, 1.4, -.6), (-1.2, 1.65, -.4), .05, '#2b2e38/8'); C(-2.7, 1.36, -.7, .66, .06, '#8a4a2a/2', 10)
for i in range(6): a = i / 6 * TAU; rod((-2.7 + cos(a) * .5, 1.0, -.7 + sin(a) * .5), (-2.7 + cos(a) * .72, 1.5 + (i % 2) * .15, -.7 + sin(a) * .72), .14, '#ff8a2a/2', 4, .01)
B(-2.6, 2.7, -.9, 3.0, .7, 1.0, STEEL, 'flru', .8)
for x in (1.4, 3.0):
    C(x, .12, -1.1, .06, .75, ALU, 5, cap=False); C(x, .86, -1.1, .62, .07, '#f7f9fc/8', 10)
    for s in (-1, 1): C(x + s * .55, .12, -.45, .22, .46, RD, 7, .75)
for i in range(4): R(-.8 + i * 1.25, 2.1, .25 + i * 1.25, 3.0, -2.47, (RD, '#fff6e4/2', GR, '#fff6e4/2')[i])
B(0, 3.45, -.75, 9.7, .35, 2.0, RD, 'flru')
def check(q):   # ลายผ้าปูโต๊ะ
    R(-2.45, 3.98, 2.45, 5.18, .03, '#fff6e4/0')
    for i in range(8):
        for j in range(2):
            if (i + j) % 2: R(-2.45 + i * .6125, 3.98 + j * .6, -2.45 + (i + 1) * .6125, 4.58 + j * .6, .05, RD)
vee(3.8, 4.4, 5.2, 32, '#1f6a3a/8', '#ffd23f/8', slab=(.12, .16, RD), th=2.62, sh=.76, deco=check)
body(4.4, -1.9, -7.2, 3.5, 8.2, YL, front=True)
for s, f in sides(4.4, -1.9, -7.2):
    with f:
        for a in (1.5, 3.8): USE('win', s * a, 5.0, .02, 1.5, 1.8, col='#3f9a68')
        for y in (4.0, 7.3): B(s * 2.65, y, .03, 5.3, .34, .06, GR, 'fut')
B(0, 8.15, -4.6, 9.1, .4, 5.7, GR, 'flrb'); flat(4.55, -1.75, -7.45, 8.55, '#d8c8b0/0'); USE('ac', -3.0, 8.55, -5.9, 1.3, yaw=-.3)
H = lambda r: .45 + 2.0 * math.sqrt(max(0, 1 - (r / 1.8) ** 2))   # ความสูงของกองข้าวที่ระยะ r
EGG, YOLK = '#fffdf6/2', '#ffae14/2'
with at(0, 8.4, -2.0):
    rev([(1.15, 0), (2.3, .26), (2.84, .6), (2.88, .72)], '#f7f9fc/8', 20); rev([(2.88, .72), (2.55, .6)], '#3f7fd6/2', 20); rev([(2.55, .6), (1.6, .46)], '#f7f9fc/8', 20)
    rev([(1.8, .45), (1.7, H(1.7)), (1.3, H(1.3)), (.7, H(.7)), (0, H(0))], '#7a3f22/2', 14); S(0, 1.05, 1.5, 2.0, 1.5, 1.5, '#fff6e2/2', 10, 5, jag=.05)
    for i in range(11): a = i / 11 * TAU + .1; S(cos(a) * 2.05, .82, sin(a) * 2.05, .98, .7, .84, ('#8a4a2a/2', '#a65c34/2')[i % 2], 6, 3, jag=.25)
    for i in range(4): a = i / 4 * TAU + .5; r = 1.0 + .35 * (i % 2); S(cos(a) * r, H(r) + .05, -abs(sin(a)) * r, .9, .55, .8, ('#a65c34/2', '#8a4a2a/2')[i % 2], 6, 3, jag=.25)
    for i in range(12):
        a = i * 2.39996 + .35; r = (2.2, 1.55, 1.9)[i % 3]
        with at(cos(a) * r, H(min(r, 1.75)) + (.5 if r > 1.8 else .16), sin(a) * r, yaw=i * 1.7, pitch=.55): L = [(-.55, 0, 0), (0, -.02, .27), (.55, 0, 0), (0, .07, -.27)]; raw(L, [(0, 1, 2, 3)], '#3f9a3a/2'); raw(L, [(3, 2, 1, 0)], '#3f9a3a/2')
    for i in range(5): a = i * 1.35 + .9; rod((cos(a) * 1.95, 1.05, sin(a) * 1.95), (cos(a + .3) * 2.35, 1.2, sin(a + .3) * 2.35), .11, '#e8321e/8', 5, .03)
    for q in (-1, 1):   # ไข่ดาวสองฟอง หันรับคนขี่คนละทิศ ไข่แดงแตกไหลล้นขอบจาน
        with at(q * sin(.95) * 1.2, 1.78, cos(.95) * 1.2, yaw=q * .95, pitch=-.6):
            n = 16; W = lambda a: 1 + .13 * sin(3 * a + q) + .08 * sin(5 * a + 1.2); ring = lambda r, up: [(cos(i / n * TAU) * r * W(i / n * TAU), sin(i / n * TAU) * r * W(i / n * TAU), up - .15 * r * r) for i in range(n)]
            raw([(0, 0, .42)] + ring(.7, .36) + ring(1.36, .28), [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + i, 1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n) for i in range(n)], EGG, True); raw(ring(1.36, .28) + ring(1.54, .08), [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)], '#d99a4a/2', True); S(0, .1, .42, 1.3, 1.25, .9, YOLK, 10, 6)
        a = pi / 2 - q * .95; worm([(cos(a + u) * r, y, sin(a + u) * r) for u, r, y in ((0, 1.72, 1.95), (.02, 1.98, 1.42), (.06, 2.3, 1.1), (.1, 2.7, .98), (.12, 2.98, .62), (.13, 3.0, 0), (.13, 2.97, -.62))], [.34, .33, .3, .27, .23, .2, .27], YOLK, 6, 1, .8)
    for i in range(3):
        with at(-.8 + i * .8, .9 + (i % 2) * .1, 2.32, pitch=-.5): C(0, 0, -.06, .46, .12, '#4f9a3a/2', 9, axis='z', cap=False); disc(.45, '#d8efae/2', 9, .06)   # แตงกวา
    ST = '#dfe5ee/8'
    with at(2.3, -.1, -1.5, yaw=.5, roll=-.26): rod((0, 0, 0), (0, 3.4, 0), .13, ST, 6, .16); S(0, 4.2, 0, 1.4, 2.1, .36, ST, 10, 5)
    with at(-2.3, -.1, -1.5, yaw=-.5, roll=.26):
        rod((0, 0, 0), (0, 3.2, 0), .13, ST, 6, .16); ext([(-.16, 3.1), (.16, 3.1), (.66, 3.7), (.66, 4.0), (-.66, 4.0), (-.66, 3.7)], .2, ST)
        for i in range(4): B(-.54 + i * .36, 3.98, 0, .22, 1.3, .18, ST, 'flrbt', .7)
GLOW(0, 1.6, 10.5, 7, '#ffd890')

# ---------- 9 ห้างแอร์เย็นเจี๊ยบ: ทางเข้าห้างกระจก แอร์ยักษ์พ่นลมเย็น เกล็ดหิมะ ----------
new('mall')
WT, ICE, GB = '#f4f8fc/0', '#cfeeff/2', '#9cc4e6/w'
B(0, 0, -3.9, 10.8, .12, 7.9, '#dfe6ee/0', 'flrt'); room(-4.6, 4.6, .12, 3.5, 2.6, '#e8f7ff/2', '#cfeaf8/2', None, '#dfe6ee/0', z=-.6); body(5.2, -.5, -7.8, 0, 3.6, WT)
for s in (-1, 1): B(s * 4.9, 0, -.3, .7, 3.6, .7, WT, 'flr'); USE('pot', s * 4.95, .1, .45, 1.15)
B(0, 3.0, -.6, 9.2, .5, .24, ALU, 'fu')
for s in (-1, 1):   # บานเลื่อนกระจกเปิดกว้าง
    for x0, x1, z in ((1.75, 3.25, -.52), (3.15, 4.6, -.62)): a, b = sorted((s * x0, s * x1)); R(a + .08, .35, b - .08, 2.92, z, '#a9dcf2/2'); B((a + b) / 2, .12, z, b - a, .24, .1, ALU, 'ft'); B(a + .05, .12, z, .1, 2.9, .12, ALU, 'flr'); B(b - .05, .12, z, .1, 2.9, .12, ALU, 'flr')
sheet([[(-1.1, .12, -1.4), (1.1, .12, -1.4)], [(-1.1, 2.6, -3.1), (1.1, 2.6, -3.1)]], '#8d95a6/8', False)   # บันไดเลื่อนข้างใน
for i in range(7): R(-1.0, .2 + i * .36, 1.0, .3 + i * .36, -1.42 - i * .24, '#4a5468/0')
for x in (-1.3, 1.3): rod((x, .7, -1.1), (x, 3.0, -2.9), .11, '#2a2d3a/0')
B(0, 3.55, -.65, 10.7, .3, 2.7, WT, 'flrtu')
for i in range(13): x = -5.1 + i * .85; h = (.75, .4, .95, .55)[i % 4]; raw([(x - .13, 3.56, .66), (x + .13, 3.56, .66), (x, 3.56, .46), (x, 3.56 - h, .6)], [(3, 1, 0), (3, 2, 1), (3, 0, 2)], ICE)
vee(3.9, 2.95, 5.3, 32, '#1c62c4/8', '#eaf7ff/8', slab=(.1, .14, WT))
body(5.2, -2.0, -7.8, 3.6, 11.2, GB, front=True)
for x in (-5.2, 5.2): B(x, 3.6, -2.0, .5, 7.7, .5, WT, 'flrb')
B(0, 11.1, -4.9, 10.9, .55, 6.2, WT, 'flrbtu'); B(0, 6.95, -2.2, 6.0, 1.2, 1.6, WT, 'flr')
def coil(q):   # แอร์ติดผนังหนึ่งตัว ในกรอบแผ่นป้าย
    AW = '#f7fafc/2'; P0 = [(-.75, 0), (.12, 0), (.74, .5), (.8, .8), (.8, 1.5), (.7, 1.85), (.45, 2.0), (-.75, 2.0)]; exx(P0, 4.7, AW, 0, '#dfe8f0/2'); B(0, 1.02, .8, 4.72, .05, .03, '#aebccb/0', 'f')
    Q((-2.1, .03, .17), (2.1, .03, .17), (2.1, .5, .76), (-2.1, .5, .76), '#2a3f55/0'); Q((-2.1, .22, .74), (2.1, .22, .74), (2.1, .44, 1.0), (-2.1, .44, 1.0), AW, True)
    SIGN('n0', q * 1.55, 1.28, .83, .95, .42)
    for i, (x, l) in enumerate(((-1.75, 1.0), (-.3, 1.2), (1.25, .8))): worm([(q * (x + u * l), y, z) for u, y, z in ((0, .1, .45), (.05, -.28, .75), (.42, -.62, .9), (1.0, -.7, .92), (1.32, -.46, .9), (1.12, -.22, .88), (.84, -.34, .88))], [.09, .13, .14, .13, .11, .09, .05], '#8fd8f8/2', 5, 1)   # ลมเย็นม้วน
    for x, w, h in ((-1.0, 2.2, .55), (1.1, 1.9, .5)): S(x, 2.0, .1, w, h, 1.35, '#ffffff/2', 7, 4)
t = rad(32)
for q in (-1, 1):
    with at(q * 5.3 * cos(t) / 2, 8.12, 1.0 - 5.3 * sin(t) / 2, yaw=q * t):
        with at(-q * .05, 0, -.98): coil(q)
C(0, 10.0, -1.3, .14, 1.0, ALU, 6)
with at(0, 12.75, -1.3, yaw=rad(66)):   # เกล็ดหิมะยักษ์ สีเข้มพอจะตัดกับท้องฟ้า
    ICE = '#3f9fec/2'
    for i in range(6):
        with at(roll=i * pi / 3):
            B(0, .1, 0, .44, 2.1, .4, ICE, 'fblrt', .75)
            for s in (-1, 1): rod((0, .9, 0), (s * .68, 1.5, 0), .16, ICE); rod((0, 1.45, 0), (s * .46, 1.9, 0), .13, ICE)
    C(0, 0, -.27, .5, .54, '#ffffff/2', 6, axis='z', bot=True)
with at(-3.35, .1, .55, yaw=.35, k=1.15):   # เพนกวินเฝ้าประตู
    S(0, .62, 0, .78, 1.2, .72, '#20283a/0', 9, 6); S(0, .55, .13, .58, .92, .55, '#ffffff/2', 8, 5); S(0, 1.2, .02, .58, .56, .56, '#20283a/0', 8, 5); rod((0, 1.18, .24), (0, 1.14, .5), .09, '#ff9a2a/8', 4, .01); C(0, .9, 0, .33, .16, '#e8403c/0', 9, .9)
    for s in (-1, 1): S(s * .13, 1.25, .25, .13, .16, .08, '#ffffff/2', 6, 3); S(s * .2, .04, .2, .28, .1, .36, '#ff9a2a/8', 5, 3); S(s * .42, .68, .02, .14, .7, .34, '#20283a/0', 6, 4)
GLOW(0, 1.6, 11, 7, '#bfe8ff')

# ---------- 10 ตึกติวเตอร์พี่เก่ง: ตึกแคบสูง ดินสอยักษ์ ป้ายคะแนน ----------
new('tutor')
LV, NV = '#cfc2f0/w', '#5a55b0/0'
B(0, 0, -3.9, 8.2, .12, 7.9, '#cfc9d8/0', 'flrt'); room(-3.2, 3.2, .12, 3.4, 2.4, '#fff3cf/2', '#e2daf6/2', None, '#cfc9d8/0', z=-.1); body(3.8, 0, -7.7, 0, 3.5, NV)
for s in (-1, 1): R(min(s * 3.2, s * 3.8), 0, max(s * 3.2, s * 3.8), 3.5, 0, NV)
R(-2.4, 1.3, 2.4, 3.0, -2.46, '#2f6a4a/2'); B(0, 1.2, -2.42, 5.0, .1, .1, WOOD, 'ft')   # กระดานดำกับโจทย์
for x0, y0, x1, y1 in ((-1.9, 2.5, -1.1, 2.5), (-1.5, 2.2, -1.5, 2.8), (-.7, 2.4, .1, 2.4), (-.7, 2.6, .1, 2.6), (.6, 2.15, 1.0, 2.8), (1.0, 2.8, 1.4, 2.15), (.75, 2.4, 1.25, 2.4), (-1.8, 1.7, 1.2, 1.7)): rod((x0, y0, -2.43), (x1, y1, -2.43), .05, WHITE, 3)
for i in range(3):
    for j in range(2): x, z = -2.0 + i * 2.0, -.6 - j * .95; B(x, .75, z, 1.2, .07, .5, '#e0b070/0', 'flrt'); B(x, .12, z, 1.0, .63, .06, ALU, 'flr')
B(0, 3.48, -.65, 8.0, .3, 1.8, '#ffd23f/8', 'flru')
def ruler(q):   # แถบไม้บรรทัด
    R(-2.0, 3.98, 2.0, 5.5, .03, '#fff3cf/2'); R(-2.0, 3.98, 2.0, 4.1, .045, '#e8403c/0')
    for i in range(15): x = -1.82 + i * .26; h = .75 if i % 5 == 0 else .4; R(x - .03, 5.5 - h, x + .03, 5.5, .05, INK)
    for i in range(3): R(-1.6 + i * 1.3, 4.25, -1.3 + i * 1.3, 4.6, .05, NV)
vee(3.8, 4.8, 4.35, 34, '#ffd23f/8', '#3a3a8c/8', slab=(.12, .16, '#ffd23f/8'), th=2.66, sh=.9, deco=ruler)
body(3.75, -1.75, -7.7, 3.5, 17.4, LV, front=True)
for y in (6.2, 9.3, 12.4, 15.5): B(0, y, -4.72, 7.7, .16, 6.1, WHITE, 'flrtu')
B(0, 17.4, -4.72, 7.9, .6, 6.3, NV, 'flrbtu')
for s in (-1, 1):   # ป้ายคะแนนยื่นรับคนขี่สองทิศ
    B(s * 2.95, 9.0, -.85, .12, 6.4, 1.7, WHITE, 'flrbtu')
    for q in (-1, 1): SIGN('n0' if q == s else 'n1', s * 2.95 + q * .08, 9.12, -.85, 1.5, 6.16, yaw=q * pi / 2)
crown(3.75, -4.75, 12.9, 4.35 * .84, 2.62, NV, '#3a3a8c/8')
Z = -.12; R6 = lambda r, y: [(sin((i + .5) / 6 * TAU) * r, y, Z + cos((i + .5) / 6 * TAU) * r) for i in range(6)]   # ดินสอยักษ์ปลายชี้ฟ้า
def hexa(r0, y0, r1, y1, ms):
    a, b = R6(r0, y0), R6(r1, y1)
    for i in range(6): j = (i + 1) % 6; Q(a[i], a[j], b[j], b[i], ms[i % len(ms)])
C(0, 8.75, Z, .9, .15, '#f58aa0/2', 12); rev([(.72, 0), (.9, .15), (.9, .75)], '#f58aa0/2', 12, y=8.75, z=Z); rev([(.94, .75), (.94, 1.35)], '#c3c9d6/8', 12, y=8.75, z=Z)
for y in (9.62, 9.86): rev([(.97, 0), (.97, .09)], '#8d95a6/8', 12, y=y, z=Z)
hexa(.95, 10.1, .95, 16.4, ('#ffc21f/2', '#f59f0f/2')); hexa(.95, 16.4, .3, 18.2, ('#f2cf9a/2',)); hexa(.3, 18.2, .01, 19.0, (INK,))
for y in (11.4, 14.6): B(0, y, -1.3, .9, .3, .9, WHITE, 'flrtu')
GLOW(0, 1.2, 8.5, 5.5, '#ffe9a0')

# ---------- 11 คาเฟ่แมวไม่สนใจ: หลังคามีหูแมว แมวส้มยักษ์นอนหันหลังให้ ----------
new('cat')
PC, PL, LP = '#fbdcd0/0', '#b98ad0/0', '#8a5aa8/0'
B(0, 0, -3.7, 9.0, .12, 7.7, '#d8c8c4/0', 'flrt'); body(4.3, 0, -7.4, 0, 3.5, PC); wall(-4.3, 4.3, 0, 3.5, 0, PC, [(-3.7, -.4, .7, 3.0), (.2, 1.7, .12, 2.9), (2.35, 3.55, .12, 1.35)], dep=.2, jamb=PL)
R(-3.7, .7, -.4, 3.0, -.2, '#ffe9b8/2'); R(.2, .12, 1.7, 2.9, -.2, '#ffe9b8/2'); R(2.35, .12, 3.55, 1.35, -.2, '#6a4a58/0'); B(-2.05, .55, .1, 3.5, .15, .4, PL, 'flrtu')
def puss(x, y, z, k, m, face=False):   # เงาแมวนั่งหันหลัง แบนๆ
    with at(x, y, z, k=k):
        raw([(-.36, 0, 0), (.36, 0, 0), (.32, .5, 0), (.16, .74, 0), (-.16, .74, 0), (-.32, .5, 0)], [(0, 1, 2, 3, 4, 5)], m); disc(.27, m, 8, .01, .94); raw([(-.26, 1.0, .01), (-.02, 1.18, .01), (-.22, 1.4, .01)], [(0, 1, 2)], m); raw([(.26, 1.0, .01), (.22, 1.4, .01), (.02, 1.18, .01)], [(0, 1, 2)], m)
puss(-3.1, .7, -.15, .95, '#4a3a5a/0'); puss(-2.05, .7, -.15, 1.1, '#e08a3c/0'); puss(-1.0, .7, -.15, .9, '#4a3a5a/0'); worm([(-1.75, .75, -.1), (-1.5, .8, -.05), (-1.45, 1.1, -.05)], .05, '#e08a3c/0', 4, 1)
B(.95, .12, -.12, .1, 2.78, .08, PL, 'flr'); C(.75, 1.4, -.1, .06, .1, GOLD, 6, axis='z')
for s in (-1, 1): raw([(2.95 + s * .6, 1.3, .06), (2.95 + s * .12, 1.3, .06), (2.95 + s * .5, 1.85, .06)], [(0, 1, 2) if s < 0 else (2, 1, 0)], PL)   # ประตูแมวมีหู
B(2.95, 1.3, .03, 1.5, .12, .14, PL, 'flrtu'); ext([(2.45, .2), (3.45, .2), (3.45, 1.0), (3.2, 1.25), (2.7, 1.25), (2.45, 1.0)], .06, '#f58aa0/2', z=-.1); disc(.2, WHITE, 7, -.05, .75, 2.95)
B(0, 3.48, -.65, 8.9, .3, 1.8, PL, 'flru')
def paws(q):   # แถบรอยเท้าแมว
    for i in range(4):
        x = -1.65 + i * 1.1; y = 4.5 + .28 * (i % 2); m = ('#f58aa0/2', LP)[i % 2]; disc(.27, m, 7, .05, y, x)
        for j in range(3): disc(.12, m, 5, .05, y + (.4 if j == 1 else .3), x - .3 + j * .3)
vee(3.8, 4.8, 4.7, 33, '#fbe0e6/8', '#b98ad0/8', zf=.72, slab=(.12, .16, PL), th=2.66, sh=.9, nose=.15, deco=paws)
body(4.2, -2.0, -7.2, 3.5, 8.7, PC, front=True)
for s, f in sides(4.2, -2.0, -7.2):
    with f:
        for a in (1.4, 3.8): USE('win', s * a, 4.7, .02, 1.5, 1.9, col='#b98ad0')
        B(s * 2.6, 7.6, .03, 5.2, .3, .06, PL, 'fut')
B(0, 8.6, -4.6, 8.8, .3, 5.7, PL, 'flrbtu')
for s in (-1, 1):   # หูแมวบนแนวหลังคา
    ext([(s * x, y) for x, y in ((2.5, 8.85), (4.45, 8.85), (4.2, 11.0))][::s], .5, PC, z=-2.2); ext([(s * x, y) for x, y in ((2.95, 9.0), (4.2, 9.0), (4.08, 10.4))][::s], .06, '#f58aa0/2', z=-1.93)
OR, OR2 = '#f5a040/2', '#d9702a/2'   # แมวยักษ์หลับ หันหลังให้ถนน หางห้อยลงมาหน้าป้าย
with at(-.25, 8.7, -1.75):
    S(-.35, 1.25, 0, 4.3, 2.65, 2.9, OR, 13, 7, 2.3); S(-1.55, .85, .45, 2.0, 1.8, 2.2, OR, 9, 5, 2.4); S(1.95, 1.75, -.15, 2.15, 1.9, 1.95, OR, 11, 7, 2.2)
    for x in (-1.45, -.75, -.05, .65): band(-.35, 1.25, 0, 4.3, 2.65, 2.9, OR2, x, .3, 14, 160, 7, 2.3, 1.035)
    for x in (-.4, 0, .4): band(1.95, 1.75, -.15, 2.15, 1.9, 1.95, OR2, x, .17, 38, 110, 4, 2.2, 1.04)
    for x, t in ((1.25, .3), (2.65, -.3)):
        with at(x, 2.45, -.2, roll=t): raw([(-.48, 0, .2), (.48, 0, .2), (0, 0, -.3), (0, .98, 0)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], OR)
    worm([(-1.9, .55, .9), (-1.0, .25, 1.75), (.0, .15, 2.3), (.25, -.6, 2.66), (.27, -1.7, 2.67), (.2, -2.7, 2.67), (-.02, -3.3, 2.67), (-.35, -3.35, 2.67)], [.3, .28, .25, .23, .22, .22, .22, .16], OR, 7, 1); worm([(.02, -3.26, 2.67), (-.2, -3.42, 2.67), (-.42, -3.33, 2.67)], [.23, .23, .1], OR2, 6, 1)
for q in (-1, 1):   # Z Z Z สองชุด หันคนละทิศ ด้านหลังไม่ถูกวาด จึงอ่านถูกทั้งสองทาง
    for x, y, k in ((2.6, 11.6, .75), (3.1, 12.65, 1.05), (3.7, 14.0, 1.4)):
        with at(x, y, -2.0, yaw=q * rad(69), k=k): m = '#ffffff/4'; R(-.5, 0, .5, .22, 0, m); R(-.5, .78, .5, 1, 0, m); Q((-.5, .22, 0), (-.18, .22, 0), (.5, .78, 0), (.18, .78, 0), m)
GLOW(0, 1.2, 9, 5.5, '#ffd0e0')

# ---------- 12 มหาวิทยาลัยแถวนี้: ประตูรั้ว หอประชุมเสาเรียง หมวกรับปริญญายักษ์บนกองหนังสือ ----------
new('campus')
IV, NB, TL = '#f7efdc/0', '#23386a/2', '#c8583c/0'
B(0, 0, -4.0, 10.4, .1, 8.0, '#d8cdb8/0', 'flrt')
for s in (-1, 1):
    B(s * 4.3, 0, -1.3, 1.0, 3.75, 1.0, IV, 'flrb'); B(s * 4.3, 0, -1.3, 1.2, .5, 1.2, '#d8cdb8/0', 'flrbt'); B(s * 1.35, .0, .1, .5, 3.75, .5, IV, 'flrb'); B(s * 1.35, 0, .1, .7, .4, .7, '#d8cdb8/0', 'flrbt'); S(s * 1.35, 2.5, .42, .3, .44, .3, LAMP, 6, 4)
    with at(s * 2.8, 0, -.6, yaw=s * .48):   # บานรั้วเหล็ก
        for y in (.35, 1.9): B(0, y, 0, 2.2, .09, .07, NB, 'fbt')
        for i in range(6): B(-.95 + i * .38, .2, 0, .06, 2.1, .05, NB, 'flrb')
B(0, .1, -5.9, 9.8, .35, 4.6, '#e8dcc2/0', 'flrt'); B(0, .1, -3.5, 5.0, .18, .5, '#e8dcc2/0', 'flrt')
for i in range(6): x = -4.4 + i * 1.76; C(x, .45, -4.0, .27, 4.0, IV, 9, .86, cap=False); B(x, 4.4, -4.0, .75, .22, .75, IV, 'flrb')
B(0, .45, -6.6, 9.4, 4.2, 2.7, '#ffe6b4/2', 'flr')
for i in range(5): x = -3.52 + i * 1.76; R(x - .5, .5, x + .5, 3.5, -5.22, (NB, '#a8683c/2')[i == 2])
B(0, 4.6, -5.9, 9.9, .75, 4.3, IV, 'flrb')
for s in (-1, 1): Q(*[(s * x, y, z) for x, y, z in ((5.1, 5.3, -3.6), (5.1, 5.3, -8.0), (0, 7.5, -8.0), (0, 7.5, -3.6))][::s], TL)
ext([(-4.95, 5.35), (4.95, 5.35), (0, 7.4)], .2, IV, z=-3.85, faces='f'); disc(.55, GOLD, 12, -3.7, 6.05)
def shelf(q):   # แถบสันหนังสือ
    x = -2.35; C5 = ('#d8433c/0', '#ffc53d/0', '#5fc0a0/0', '#f7efdc/0', '#f07a3c/0')
    for i in range(12): w = (.34, .44, .3, .4)[i % 4]; h = (1.15, .95, 1.2, 1.05, .9)[i % 5]; R(x + .02, 3.98, x + w - .02, 3.98 + h, .05, C5[(i * 2) % 5]); x += w + .015
vee(3.8, 4.4, 5.2, 32, '#1f3f7a/8', '#ffd23f/8', slab=(.12, .16, IV), th=2.62, sh=.76, deco=shelf)
for i, (y, yw, w, m) in enumerate(((8.36, .16, 4.7, '#d8433c/2'), (8.87, -.2, 4.3, '#3fa58a/2'), (9.38, .1, 3.9, '#ffb52e/2'))):   # กองหนังสือ
    with at(0, y, -1.75, yaw=yw):
        h = .5; B(0, 0, 0, w, .1, 2.9, m, 'fblrtu'); B(0, h - .1, 0, w, .1, 2.9, m, 'fblrtu'); B(-.06, .1, -.05, w - .3, h - .2, 2.7, '#fffaf0/2', 'fr'); B(-w / 2 + .06, .08, 0, .12, h - .16, 2.9, m, 'lfb')
with at(0, 9.86, -2.4, pitch=-.17, roll=.07):   # หมวก เชิดหน้าขึ้นให้เห็นแผ่นสี่เหลี่ยมจากระดับถนน
    rev([(1.5, 0), (1.66, .6), (1.6, 1.62)], '#2f4f9c/2', 14); rev([(1.56, .02), (1.62, .28)], '#ffc53d/2', 14)
    with at(0, 1.6, 0, yaw=pi / 4): B(0, 0, 0, 4.5, .16, 4.5, '#ffc53d/2', 'fblr'); B(0, 0, 0, 4.5, .16, 4.5, '#5a86de/2', 'tu')   # ขอบทองให้เห็นรูปหมวกตอนกลางคืน
    C(0, 1.76, 0, .24, .18, '#ffc53d/2', 8); rods([(0, 1.9, 0), (.05, 1.86, 1.8), (.06, 1.82, 3.12), (.06, 1.2, 3.2)], .075, '#ffc53d/2'); C(.06, .95, 3.2, .19, .28, '#ff9a2a/2', 7); C(.06, -.15, 3.2, .34, 1.12, '#ffc53d/2', 8, .5, bot=True)
GLOW(0, 1.6, 10.5, 7, '#fff0c0')

# ---------- 13 หมูปิ้งหน้าออฟฟิศ: เพิงปิ้งย่างหน้าตึก หมูปิ้งสามไม้ยักษ์ ----------
new('moo')
OG, GN = '#ef7a3a/0', '#4f9a78/0'
B(0, 0, -4.0, 10.0, .12, 7.9, '#cfc6b4/0', 'flrt'); body(4.8, -3.8, -7.9, 0, 10.6, '#dbe8dc/w', front=True)
for y in (3.6, 7.1): B(0, y, -5.85, 9.8, .22, 4.3, '#f3efe2/0', 'flrtu')
B(0, 10.6, -5.85, 9.9, .55, 4.4, GN, 'flrbtu'); USE('ac', -3.0, 11.15, -5.8, 1.6); USE('ac', -1.0, 11.15, -5.8, 1.6)
R(-1.1, .12, 1.1, 2.9, -3.77, '#e8f6ff/2'); B(0, .12, -3.74, .08, 2.8, .06, ALU, 'flr')
for x in (-4.3, 4.3):
    for z in (.3, -3.2): B(x, .12, z, .2, 3.4, .2, '#f3efe2/0', 'flr')
B(0, 3.45, -1.4, 9.4, .28, 4.1, OG, 'flrtu')
for i in range(11): x = -4.68 + i * .85; R(x, 3.05, x + .85, 3.47, .66, (OG, '#fff3dc/2')[i % 2])
B(-2.7, .12, -.55, 2.9, .8, .95, '#4a4e5c/8', 'flr'); B(-2.7, .92, -.55, 2.7, .05, .75, '#ff6a2a/2', 't')
for i in range(7): x = -3.8 + i * .37; rod((x, 1.08, -.9), (x, 1.08, .2), .03, '#e8c98c/0', 3); S(x, 1.12, -.68, .22, .14, .5, ('#c8642c/2', '#a8481e/2')[i % 2], 5, 3)
B(2.6, .12, -.6, 2.9, .9, .9, GN, 'flr'); B(2.6, 1.02, -.6, 3.05, .07, 1.05, '#f3efe2/0', 'flrt')
for i in range(5): x = 1.6 + i * .5; S(x, 1.27, -.45, .38, .42, .36, '#fffdf4/2', 6, 3); C(x, 1.42, -.45, .06, .18, '#e8403c/0', 5, 1.7)   # ข้าวเหนียวถุง
C(1.0, .12, -2.0, .3, .5, '#3f7fd6/8', 7, .72); C(-.6, .12, -2.2, .3, .5, RED, 7, .72)
vee(3.8, 3.05, 5.2, 32, '#c8451f/8', '#ffc53d/8', slab=(.13, .16, OG), dots=(8, .09, '#fff0b0/4'))
PRK, PRK2, STK = '#cf6a2c/2', '#a8461c/2', '#ecd09a/2'   # เตากับหมูปิ้งยักษ์ เรียงแนวขวางถนนให้เห็นจากสองทิศ
with at(0, 7.0, -1.35, yaw=rad(68)):
    B(0, .4, 0, 4.4, .85, 1.7, '#4a4e5c/8', 'fblr', 1.06); B(0, 1.12, 0, 4.4, .05, 1.6, '#ff6a2a/2', 't')
    for x in (-1.9, 1.9):
        for z in (-.6, .6): rod((x, 0, z), (x, .5, z), .1, INK)
    for i in range(5): S(-1.7 + i * .85, 1.2, .3 * (-1) ** i, .7, .36, .6, ('#ff8a3a/2', '#3a3038/0')[i % 2], 5, 3, jag=.3)
    for i in range(6): B(-1.75 + i * .7, 1.28, 0, .09, .07, 1.75, '#8d95a6/8', 'lrt')
    for b in (-1, 0, 1):
        with at(b * 1.32, .6, .12 * b, roll=-.1 * b):
            rod((0, .3, 0), (0, 6.1, 0), .1, STK, 5); rod((0, 6.1, 0), (0, 6.45, 0), .1, STK, 5, .01)
            for j in range(4): y = 1.62 + j * 1.04; e = (-1) ** (j + b); S(.05 * e, y, .04 * e, 1.24 - .06 * j, 1.08, .92, (PRK, PRK2)[(j + b) % 2], 8, 5, 2.5, jag=.08)
            for j in range(3): B(0, 2.0 + j * 1.04, 0, .8, .14, .6, '#fbe3b8/2', 'fblr')   # มันหมูคั่น
GLOW(0, 1.6, 10.5, 7, '#ffb070')

# ---------- 14 ซูชิคำละสิบ: ร้านไม้เข้ม ผ้าม่าน ซูชิแซลมอนยักษ์บนถาดไม้ ----------
new('sushi')
DW, DW2, SHO = '#5a3d30/0', '#3e2a22/0', '#fff0d0/2'
B(0, 0, -3.8, 9.4, .14, 7.9, '#b9b4aa/0', 'flrt'); body(4.5, 0, -7.5, 0, 3.5, DW); wall(-4.5, 4.5, 0, 3.5, 0, DW, [(-3.9, -1.55, .7, 3.0), (-1.2, 1.2, .14, 3.1), (1.55, 3.9, .7, 3.0)], dep=.25, jamb=DW2)
for s in (-1, 1):   # ประตูกระดาษ
    x = s * 2.725; R(x - 1.175, .7, x + 1.175, 3.0, -.25, SHO)
    for i in (-1, 0, 1): B(x + i * .58, .7, -.22, .06, 2.3, .06, DW2, 'flr')
    for y in (1.45, 2.2): B(x, y, -.22, 2.35, .06, .06, DW2, 'ftu')
    B(x, .14, .14, 2.5, .5, .32, '#8a6248/0', 'flrt'); rev([(.2, 0), (.34, .15), (.34, .6), (.2, .75)], '#e8402e/2', 8, x=s * 4.2, y=2.0, z=.32); C(s * 4.2, 1.93, .32, .2, .08, INK, 7, cap=False); C(s * 4.2, 2.73, .32, .2, .08, INK, 7)
R(-1.2, .14, 1.2, 3.1, -1.4, SHO); Q((-1.2, .14, -.2), (1.2, .14, -.2), (1.2, .14, -1.4), (-1.2, .14, -1.4), '#8a6248/0'); B(0, .14, -1.1, 1.7, .95, .4, DW2, 'flrt')
for i in range(4): x = -.9 + i * .6; sheet([[(x - .28, 1.75, .2 + .05 * (i % 2)), (x + .28, 1.75, .14)], [(x - .29, 2.5, .17), (x + .29, 2.5, .15)], [(x - .29, 3.05, .14), (x + .29, 3.05, .14)]], '#2a4a86/2', False)   # ผ้าม่านหน้าร้าน
rod((-1.35, 3.05, .13), (1.35, 3.05, .13), .05, '#c9a06a/0'); disc(.4, WHITE, 12, .24, 2.42)
B(0, 3.45, -.75, 9.5, .3, 2.0, DW2, 'flru')
def slats(q):   # ระแนงไม้
    for i in range(13): x = -2.34 + i * .39; R(x - .1, 3.98, x + .1, 5.2, .05, ('#b98a5a/0', '#8a6248/0')[i % 2])
vee(3.8, 4.4, 5.2, 32, '#1e2029/8', '#ff8a5c/8', slab=(.14, .16, DW2), th=2.62, sh=.76, deco=slats)
body(4.3, -1.95, -7.3, 3.5, 8.3, '#f0e4cc/0', front=True)
for s, f in sides(4.3, -1.95, -7.3):
    with f:
        for x in (.12, 2.7, 5.23): B(s * x, 3.6, .02, .22, 4.7, .06, DW2, 'flr')
        for y in (3.7, 5.7, 7.9): B(s * 2.68, y, .02, 5.3, .2, .06, DW2, 'fut')
        for a in (1.4, 4.0): USE('win', s * a, 5.95, .02, 1.7, 1.7, col='#5a3d30')
ribs(-4.95, 4.95, -1.45, 8.2, -3.0, 9.0, '#46506a/8', 16, .08); ribs(-4.95, 4.95, -7.8, 8.2, -6.3, 9.0, '#46506a/8', 10, .08)
for s in (-1, 1): Q(*[(s * x, y, z) for x, y, z in ((4.95, 8.2, -1.45), (4.95, 8.2, -7.8), (4.6, 9.0, -6.3), (4.6, 9.0, -3.0))][::s], '#46506a/8')
B(0, 8.95, -4.65, 9.3, .2, 3.5, DW2, 'flrbt')
RICE, SAL, FAT = '#fffdf6/2', '#ff7a42/2', '#fff0e4/2'
YS = lambda x: 2.0 - .04 * x * x - .006 * x ** 4
for q in (-1, 1):   # ซูชิสองคำบนแท่นเอียง หันหน้าปลาให้คนขี่คนละทิศ
    with at(q * 1.72, 8.3, -2.45, yaw=q * rad(54)): B(0, 0, -.25, 3.4, 1.3, .8, '#b9824a/2', 'flrb')
    with at(q * 1.72, 9.42, -2.45, yaw=q * rad(54), pitch=.92, k=.8):
        B(0, 0, 0, 5.8, .26, 3.0, '#d9a566/2', 'fblrtu'); S(0, 1.05, 0, 4.4, 1.6, 2.1, RICE, 12, 5, 3.4, jag=.03)
        worm([(-2.62, 1.0, 0), (-2.3, 1.62, 0), (-1.4, 1.9, 0), (0, 2.0, 0), (1.4, 1.9, 0), (2.3, 1.62, 0), (2.62, 1.0, 0)], [.9, 1.18, 1.24, 1.27, 1.24, 1.18, .9], SAL, 10, 2, .27)
        for i in range(6):   # ลายมันปลา เป็นบั้งเฉียงแนบผิว
            L = []
            for z in (1.13, .8, .42, 0, -.42, -.8, -1.13): x = -2.02 + i * .76 + .4 * (1 - abs(z) / 1.13); w = .12 * (1 - .55 * abs(z) / 1.13); L.append([(u, YS(u) + .343 * math.sqrt(max(0, 1 - (z / 1.27) ** 2)) + .02, z) for u in (x - w, x + w)])
            sheet(L, FAT, False, True)
S(0, 8.55, .05, 1.0, .75, .8, '#8fc04a/2', 7, 4, jag=.2)
rod((0, 8.4, -3.1), (0, 13.7, -3.1), .08, '#d9a566/2', 5)   # ธงราคา
for q in (-1, 1): SIGN('n0', q * .03, 12.0, -2.3, 1.5, 1.4, yaw=q * pi / 2)
GLOW(0, 1.6, 10, 7, '#ffd0a0')

# ---------- 15 เบอร์เกอร์ชิ้นใหญ่เกินไป: ร้านอเมริกันเก่า หลังคายวบเพราะเบอร์เกอร์ ----------
new('burger')
CR, RD, SIL = '#fff3dc/0', '#e0402e/0', '#c3c9d6/8'
B(0, 0, -3.9, 9.8, .12, 8.0, '#d8cdbb/0', 'flrt'); room(-4.0, 4.0, .12, 3.4, 2.7, '#ffe9b0/2', '#ffd76a/2', None, CR, z=-.1); body(4.6, 0, -7.4, 0, 3.5, CR)
for s in (-1, 1): R(min(s * 4.0, s * 4.6), 0, max(s * 4.0, s * 4.6), 3.5, 0, RD)
for i in range(5):
    for j in range(2): x = -3.2 + i * 1.6 + j * .8; Q((x - .4, .13, -.1 - j * .7), (x + .4, .13, -.1 - j * .7), (x + .4, .13, -.8 - j * .7), (x - .4, .13, -.8 - j * .7), RD)
B(0, .12, -1.85, 6.0, .95, .7, RD, 'flr'); B(0, 1.07, -1.85, 6.2, .09, .9, WHITE, 'flrt'); B(0, .5, -1.49, 6.0, .12, .03, SIL, 'f')
for i in range(4): x = -2.2 + i * 1.45; C(x, .12, -.95, .05, .6, SIL, 5, cap=False); C(x, .72, -.95, .27, .14, '#e0402e/2', 8)
for i in range(3): R(-2.9 + i * 2.0, 2.0, -1.2 + i * 2.0, 3.05, -2.76, ('#e0402e/2', WHITE, '#7fc24a/2')[i])
for s in (-1, 1): rods([(s * 4.3, .12, .1), (s * 4.62, 1.2, .2), (s * 4.66, 2.2, .2), (s * 4.35, 3.5, .1)], .17, SIL, 6)   # เสาโก่ง
B(0, 3.5, -.7, 9.6, .3, 2.0, RD, 'flru')
vee(3.8, 3.55, 5.2, 32, '#d8322a/8', '#ffd23f/8', dots=(8, .1, '#fff6d8/4'), lip=.17, nose=.2)
RY = lambda x: 7.4 + 1.0 * (abs(x) / 5.4) ** 2   # หลังคาแอ่น
ext([(-4.4, 3.5), (4.4, 3.5), (4.4, RY(4.4)), (2.4, RY(2.4)), (0, RY(0)), (-2.4, RY(2.4)), (-4.4, RY(4.4))], .1, CR, z=-1.95, faces='f')
for s, f in sides(4.4, -1.9, -7.4):
    with f:
        R(*sorted((0, s * 5.5))[:1], 3.5, sorted((0, s * 5.5))[1], RY(4.4), 0, CR)
        for i in range(3): R(s * (1.0 + i * 1.9) - .42, 3.5, s * (1.0 + i * 1.9) + .42, RY(4.4), .02, RD)
        CK = [(3.1, 8.0), (2.75, 7.3), (3.15, 6.7), (2.6, 6.0), (2.85, 5.4), (2.5, 4.9)]   # รอยร้าวกับพลาสเตอร์
        for i, ((a, b), (c, d)) in enumerate(zip(CK, CK[1:])): rod((s * a, b, .03), (s * c, d, .03), .075 - i * .011, INK, 4, .064 - i * .011)
        for r in (.7, -.7):
            with at(s * 2.8, 6.2, .1, roll=r): B(0, -.2, 0, 1.5, .4, .05, '#f0c090/2', 'ftu')
N = 10; X = [-5.4 + 10.8 * i / N for i in range(N + 1)]
for a, b in zip(X, X[1:]): Q((a, RY(a) + .4, 1.1), (b, RY(b) + .4, 1.1), (b, RY(b) + .4, -7.9), (a, RY(a) + .4, -7.9), '#c8322a/0'); Q((a, RY(a), 1.1), (a, RY(a), -7.9), (b, RY(b), -7.9), (b, RY(b), 1.1), CR); Q((a, RY(a), 1.1), (b, RY(b), 1.1), (b, RY(b) + .4, 1.1), (a, RY(a) + .4, 1.1), '#ffd23f/2')
for s in (-1, 1):
    Q(*[(s * 5.4, y, z) for y, z in ((RY(5.4), 1.1), (RY(5.4), -7.9), (RY(5.4) + .4, -7.9), (RY(5.4) + .4, 1.1))][::s], '#ffd23f/2')
    for z in (.5, -3.4): rod((s * 5.3, .1, z), (s * 5.15, RY(5.15), z), .15, WOOD, 5); B(s * 5.3, 0, z, .6, .14, .6, WOOD2, 'flrbt')   # ไม้ค้ำ
with at(0, 7.72, -3.35, roll=.045):
    BN, BN2, PT, CH = '#eba850/2', '#f8d692/2', '#7a4426/2', '#ffc52e/2'
    rev([(2.9, 0), (3.6, .2), (3.85, .6), (3.8, .95)], BN, 20); rev([(3.8, .95), (3.4, 1.05)], BN2, 20); bun([(3.3, .95), (4.2, 1.12), (4.0, 1.36), (3.3, 1.42)], '#8ccc4e/2', 28, .045, 8)
    rev([(3.5, 1.34), (3.95, 1.46), (4.02, 1.88), (3.75, 2.2), (3.3, 2.24)], PT, 20); rev([(3.4, 2.2), (4.0, 2.2), (4.0, 2.38), (3.3, 2.42)], CH, 20)
    for i in range(5): a = i / 5 * TAU + .32; p = lambda u, r, y: (cos(a + u) * r, y, sin(a + u) * r); raw([p(-.42, 4.03, 2.24), p(0, 4.06, 2.24), p(.42, 4.03, 2.24), p(.02, 4.2, 1.2)], [(3, 1, 0), (3, 2, 1)], CH, True)
    rev([(3.3, 2.4), (3.82, 2.44), (3.85, 2.76), (3.3, 2.82)], '#e8402e/2', 18); TOP = [(3.5, 2.8), (3.98, 2.98), (4.08, 3.42), (3.85, 4.06), (3.2, 4.7), (2.1, 5.2), (0, 5.42)]; rev(TOP, BN, 20)
    for i in range(26):   # งา
        r = .5 + 3.1 * math.sqrt((i + .5) / 26); a = i * 2.39996
        for (r1, y1), (r0, y0) in zip(TOP, TOP[1:]):
            if r0 <= r <= r1: y = y0 + (y1 - y0) * (r - r0) / (r1 - r0); sl = math.atan2(r1 - r0, y0 - y1)
        with at(cos(a) * r, y, sin(a) * r, yaw=pi / 2 - a, pitch=-sl): bump(.13, .09, '#fff6dc/2', 5, 1.5)
GLOW(0, 1.6, 10.5, 7, '#ffd890')

# ---------- 16 ตึกออฟฟิศลิฟต์ช้า: ตึกกระจกสูง ลิฟต์ค้างกลางชั้น หอยทากยักษ์ลากอยู่ ----------
new('office')
GW, FR, LT = '#86b6d6/w', '#eef2f4/0', '#fff1d0/2'
B(0, 0, -4.0, 10, .12, 8, '#cfd3d6/0', 'flrt'); room(-4.4, 4.4, .12, 3.5, 2.6, LT, '#dfe8ee/2', None, '#cfd3d6/0', z=-.35); body(4.8, -.3, -8, 0, 3.6, FR)
for x in (-4.6, -1.5, 1.5, 4.6): B(x, .12, -.2, .36, 3.4, .36, FR, 'flr')
B(-3.0, .12, -1.8, 2.0, 1.0, .7, '#8a6248/0', 'flrt'); USE('pot', 4.0, .12, -.9, 1.5)
for x in (.5, 2.0): B(x + .6, .12, -2.9, 1.2, 2.6, .1, '#8d95a6/8', 'flrt'); R(x + .57, .12, x + .63, 2.7, -2.83, INK); R(x + .35, 2.85, x + .85, 3.1, -2.92, '#ff5a3c/4')
for x, z, c in ((.75, -1.3, '#f07a3c'), (1.75, -1.0, '#5aa9e8'), (2.7, -1.35, '#ffc53d')): USE('guy', x, .12, z, 2.15, yaw=pi, col=c)   # คนยืนรอลิฟต์
B(0, 3.5, -.7, 10, .3, 2.0, FR, 'flru')
vee(3.8, 4.35, 5.2, 32, '#17456a/8', '#9fe0f2/8', slab=(.12, .16, FR), th=2.95, sh=.56, deco=lambda q: SIGN('n0', 0, 4.02, .03, 4.6, 1.0))
body(4.7, -2.0, -8.0, 3.6, 24.6, GW, front=True)
for x in (-4.65, 4.65): B(x, 3.6, -2.05, .36, 21, .36, FR, 'flrb')
for i in range(6): B(0, 6.5 + i * 3.0, -5.0, 9.6, .2, 6.2, FR, 'flrtu')
B(0, 24.6, -5.0, 9.7, .6, 6.3, FR, 'flrbtu'); crown(4.7, -5.2, 18.9, 4.62 * 1.05, 2.95 * 1.05, '#17456a/8', '#9fe0f2/8')
R(-1.45, 8.3, 1.45, 24.6, -1.97, '#d8e6ec/0')   # รางลิฟต์นอกตึก
for x in (-1.25, 1.25): B(x, 8.3, -1.8, .16, 16.3, .3, '#5a6a7c/8', 'flr')
for i in range(8): B(0, 9.4 + i * 2.0, -1.9, 2.5, .12, .12, '#5a6a7c/8', 'ftu')
with at(0, 9.1, -.85):   # ตัวลิฟต์
    B(0, 0, 0, 2.4, .2, 1.7, '#f0503c/2', 'fblrtu'); B(0, 2.6, 0, 2.4, .24, 1.7, '#f0503c/2', 'fblrtu'); R(-1.1, .2, 1.1, 2.6, -.8, LT)
    for x in (-1.12, 1.12):
        for z in (-.76, .76): B(x, .2, z, .1, 2.4, .1, FR, 'fblr')
    B(0, 1.05, .78, 2.2, .08, .06, FR, 'fbtu'); C(0, 2.84, 0, .16, .22, '#ff3c2a/4', 7)
    for x, y, c in ((-.5, .4, '#ffc53d'), (.45, -.35, '#5aa9e8')): USE('guy', x, .2, -.15, 2.15, yaw=y, col=c)
rod((0, 12.1, -.85), (0, 13.3, -.8), .07, INK, 5); worm([(.0, 13.1, -.5), (.62, 13.6, -.55), (.68, 14.5, -.6), (.6, 15.4, -.7)], .06, INK, 4, 1)
SN, SN2, SH, SH2 = '#f6cc78/2', '#e0a850/2', '#d8743a/2', '#fbd9a0/2'
worm([(0, 12.5, -1.55), (0, 13.3, -1.42), (0, 14.7, -1.38), (0, 16.1, -1.3), (0, 16.9, -.95), (0, 17.35, -.35)], [.08, .42, .55, .5, .46, .44], SN, 8, 2); S(0, 17.4, -.3, .95, .9, .9, SN, 8, 5)
S(0, 14.5, -.42, 1.3, 2.75, 2.6, SH, 12, 7)
for s in (-1, 1):
    pts = [(lambda r, a: (s * (.65 * math.sqrt(max(0, 1 - (r / 1.36) ** 2)) + .03), 14.5 + cos(a) * r * 1.03, -.42 + sin(a) * r))(1.14 - i * .085, i * .82 - 2.2) for i in range(13)]; worm(pts, [.1, .12, .1, .07], SH2, 4, 1)
    rod((s * .2, 17.7, -.25), (s * .42, 18.4, .1), .1, SN, 5, .08); S(s * .44, 18.5, .14, .42, .42, .42, '#ffffff/2', 7, 4); S(s * .46, 18.5, .32, .2, .22, .12, INK, 6, 3)
GLOW(0, 1.6, 10.5, 7, '#d8ecff')

# ---------- 17 คอนโดวิวคอนโด: ตึกผอม ระเบียงตากผ้า ป้ายวาดคอนโดบังวิว ----------
new('condo')
CW, SG, CB = '#f2efe2/w', '#7fb8a8/0', '#f3ead8/0'
B(0, 0, -3.95, 8.6, .12, 7.9, '#cfcbbd/0', 'flrt'); room(-3.1, 3.1, .12, 3.4, 2.4, '#fff1d0/2', '#cfeadf/2', None, '#cfcbbd/0', z=-.1); body(3.9, 0, -7.9, 0, 3.5, SG)
for s in (-1, 1): R(min(s * 3.1, s * 3.9), 0, max(s * 3.1, s * 3.9), 3.5, 0, SG); USE('pot', s * 3.45, .12, .45, 1.2)
B(-1.4, .12, -1.5, 2.2, 1.0, .7, WOOD, 'flrt'); R(.9, .12, 2.2, 2.7, -2.46, '#8d95a6/8'); B(0, .12, -.12, .08, 3.2, .08, ALU, 'flr')
B(0, 3.48, -.65, 8.2, .3, 1.8, CB, 'flru')
vee(3.8, 4.8, 4.35, 34, '#2f7a68/8', WHITE, slab=(.12, .16, CB), th=2.66, sh=.9, deco=lambda q: SIGN('n0', 0, 4.02, .03, 3.7, 1.45))
body(3.6, -2.1, -7.9, 3.5, 27.0, CW, front=True)
for x in (-3.6, 3.6): B(x, 3.5, -2.1, .5, 23.5, .5, SG, 'flrb')
B(0, 27.0, -5.0, 7.8, .7, 6.3, SG, 'flrbtu'); C(-1.4, 27.7, -5.4, 1.0, 1.5, STEEL, 10); C(1.5, 27.7, -4.4, .06, 1.6, ALU, 5); S(1.5, 29.3, -4.4, .3, .3, .3, '#ff3c2a/4', 6, 3)
SEA3 = '#bfe0e6'
for i in range(4):   # ระเบียงด้านหน้าเหนือป้าย
    y = 14.2 + i * 3.1
    for s in (-1, 1): USE('balc', s * 1.65, y, -2.1, 2.9, 1.15, col=SEA3)
    USE(('ac', 'wash')[i % 2], -1.8, y + (.02, 1.9)[i % 2], -1.95, 1.1); USE(('wash', 'ac')[i % 2], 1.6, y + (1.9, .02)[i % 2], -1.95, 1.1)
for s, f in sides(3.6, -2.1, -7.9):   # ระเบียงด้านข้าง คนขี่เห็นก่อน
    with f:
        for i, y in enumerate((8.9, 12.0, 15.1, 22.0)): USE('balc', s * 1.75, y, .02, 2.7, 1.15, col=SEA3); USE(('wash', 'ac')[(i + (s > 0)) % 2], s * 1.75, y + (1.9, .02)[(i + (s > 0)) % 2], .1, 1.05)
        B(s * 4.3, 6.0, .02, .5, 9.0, .25, SG, 'flrt')
crown(3.6, -5.0, 18.3, 3.77 * 1.12, 2.66 * 1.12, '#2f7a68/8', WHITE)
def view(q):   # ภาพวาดคอนโดฝั่งตรงข้าม
    SKY, BD, BD2, LIT = '#8fd3f5/2', '#f59a9a/2', '#d87a80/2', '#fff3c0/2'
    R(-2.05, 9.0, 2.05, 12.9, .02, SKY); R(-2.05, 9.0, 2.05, 9.6, .03, '#8fc46a/2'); disc(.36, '#ffd23f/2', 10, .03, 12.3, 1.55); disc(.3, WHITE, 7, .03, 11.9, -1.55); disc(.22, WHITE, 6, .03, 11.8, -1.2)
    R(-.95, 9.35, .6, 12.6, .04, BD); R(.6, 9.35, 1.05, 12.35, .04, BD2)
    for i in range(3):
        for j in range(4): R(-.78 + i * .47, 9.85 + j * .66, -.46 + i * .47, 10.27 + j * .66, .05, LIT)
vee(8.85, 4.2, 4.35, 34, '#5a6a7c/0', WHITE, kind=None, deco=view, nose=.15)
for s in (-1, 1): rod((s * 1.8, 13.05, -.3), (s * 1.95, 13.5, .35), .05, INK); B(s * 1.95, 13.4, .35, .4, .2, .3, LAMP, 'fblrtu')
GLOW(0, 1.2, 9, 5.5, '#d8f0e0')

# ---------- 18 ฟิตเนสสมัครแล้วไม่ไป: ดัมเบลยักษ์ใยแมงมุมขึ้น ลู่วิ่งไม่มีคน ----------
new('gym')
CH, YW, FL = '#454c60/0', '#ffd23f/2', '#8a92a6/0'
B(0, 0, -3.75, 9.6, .12, 7.9, '#cfcbbd/0', 'flrt'); room(-4.2, 4.2, .12, 3.4, 3.0, '#f4f6ff/2', '#c9d3ea/2', None, FL, z=-.15); body(4.6, 0, -7.4, 0, 3.5, CH)
for s in (-1, 1): R(min(s * 4.2, s * 4.6), 0, max(s * 4.2, s * 4.6), 3.5, 0, CH)
for x in (-4.15, -1.4, 1.4, 4.15): B(x, .12, -.08, .12, 3.3, .12, INK, 'flr')
B(0, 3.05, -.08, 8.4, .4, .12, INK, 'fu'); B(0, .12, -.08, 8.4, .2, .12, INK, 'ft')
for x in (-2.8, 0, 2.8): USE('tread', x, .12, -1.35, 1.15, yaw=.45)
R(-3.6, 1.0, 3.6, 2.7, -3.12, '#d3ecf7/2')
def web(x, y, z, s, t, r=1.5):   # ใยแมงมุมมุมห้อง
    E = [(x + s * cos(a) * r, y - t * sin(a) * r, z) for a in (.05, .55, 1.05, 1.52)]
    for e in E: rod((x, y, z), e, .018, WHITE, 3)
    for k in (.4, .7, .95):
        for a, b in zip(E, E[1:]): rod([x + (a[0] - x) * k, y + (a[1] - y) * k, z], [x + (b[0] - x) * k, y + (b[1] - y) * k, z], .016, WHITE, 3)
web(-4.1, 3.05, -.2, 1, 1); web(4.1, 3.05, -.2, -1, 1, 1.2)
B(0, 3.48, -.7, 9.5, .3, 2.0, YW, 'flru')
vee(3.8, 4.7, 5.2, 32, '#23252f/8', '#ffd23f/8', slab=(.12, .16, CH), th=3.35, sh=.52, deco=lambda q: SIGN('n0', 0, 4.0, .03, 4.7, .98))
body(4.4, -1.85, -7.2, 3.5, 8.4, CH, front=True)
for s, f in sides(4.4, -1.85, -7.2):
    with f:
        for i in range(3): x = s * (1.0 + i * 1.6); raw([(x - .4 - s * .5, 3.8, .02), (x + .4 - s * .5, 3.8, .02), (x + .4 + s * .5, 8.2, .02), (x - .4 + s * .5, 8.2, .02)], [(0, 1, 2, 3)], YW)
B(0, 8.35, -4.55, 9.1, .4, 5.7, YW, 'flrb'); flat(4.55, -1.7, -7.4, 8.75, FL); USE('ac', -2.8, 8.75, -6.0, 1.4)
RB, ST = '#3a3f4e/8', '#c3c9d6/8'
for z in (-1.0, -2.9): rod((2.0, 8.7, z), (1.0, 11.85, -1.95), .13, YW, 5)
B(-1.75, 8.74, -1.95, 2.1, .22, 2.6, YW, 'fblrt')
with at(0, 11.32, -1.95, roll=rad(38), k=.92):   # ดัมเบลพิงเฉียง เห็นแผ่นเหล็กสองข้างกับคานจากทั้งสองทิศ
    C(-3.0, 0, 0, .3, 6.0, ST, 9, axis='x', bot=True)
    for s in (-1, 1):
        for x, w, r, m in ((1.45, .62, 1.55, RB), (2.09, .52, 1.25, RB), (2.63, .26, .55, ST)): C(min(s * x, s * (x + w)), 0, 0, r, w, m, 16, axis='x', bot=True)
        for x, r in ((1.76, 1.57), (2.35, 1.27)): C(s * x - .09, 0, 0, r, .18, YW, 16, axis='x', cap=False)
        with at(s * 2.62, 0, 0, yaw=s * pi / 2): raw([(cos(i / 16 * TAU) * r, sin(i / 16 * TAU) * r, 0) for r in (1.05, .74) for i in range(16)], [(i, (i + 1) % 16, 16 + (i + 1) % 16, 16 + i) for i in range(16)], YW)
    E = [(-1.42, 1.3), (-.7, .95), (0, .8), (.7, .95), (1.42, 1.3)]   # ใยระหว่างแผ่นเหล็ก
    for x, y in E: rod((0, .25, 0), (x, y, 0), .03, '#ffffff/4', 3)
    for k in (.55, 1):
        for (a, b), (c, d) in zip(E, E[1:]): rod((a * k, .25 + (b - .25) * k, 0), (c * k, .25 + (d - .25) * k, 0), .026, '#ffffff/4', 3)
for x, y, r, c in ((.42, 13.42, .5, '#9aa4b8/2'), (-2.12, 11.62, -.6, '#c8ccd8/2')):   # นกพิราบเกาะอยู่นานแล้ว
    with at(x, y, -1.95, yaw=r, k=1.05):
        S(0, .25, 0, .4, .5, .78, c, 7, 4); S(0, .63, .3, .28, .3, .3, '#6a7690/2', 6, 4); rod((0, .61, .42), (0, .58, .6), .05, ORG, 4, .01)
        for w in ((0, 1, 2), (2, 1, 0)): raw([(-.13, .27, -.3), (.13, .27, -.3), (0, .37, -.72)], [w], c)
GLOW(0, 1.2, 9.5, 5.5, '#ffe9a0')
new('tread')   # ลู่วิ่ง กว้าง .85 ยาว 1.9
B(0, 0, 0, .85, .22, 1.9, INK, 'flrbt'); B(0, .225, .1, .6, .01, 1.6, '#6a7288/0', 't'); B(0, 1.25, -.95, .95, .38, .14, INK, 'fblrt'); R(-.3, 1.32, .3, 1.55, -.875, '#7fe0ff/2')
for s in (-1, 1): rod((s * .38, .2, -.7), (s * .38, 1.3, -.95), .05, '#ffc53d/8'); rod((s * .38, 1.0, -.9), (s * .38, .95, -.3), .04, ALU)

# ---------- 19 โรงพยาบาลรอคิว: ตึกขาว กากบาทเขียวสามมิติ รถพยาบาลใต้ชายคา ป้ายคิว ----------
new('hospital')
HW, HV, HG = '#eff6f4/w', '#f6faf8/0', '#22a872/2'
B(0, 0, -4.0, 10.6, .1, 8, '#cfd6d2/0', 'flrt'); body(5.1, -3.4, -8, 0, 3.6, HV, front=True); R(-2.6, .1, 2.6, 3.0, -3.37, '#dffaf0/2')
for x in (-2.6, -1.3, 0, 1.3, 2.6): B(x, .1, -3.32, .1, 2.95, .1, ALU, 'flr')
SIGN('n1', 3.85, 2.3, -3.33, 2.1, .85)
B(0, 3.55, -1.15, 10.5, .36, 4.55, WHITE, 'flrtu'); R(-5.25, 3.64, 5.25, 3.8, 1.14, HG)
for s in (-1, 1): C(s * 4.8, .1, .75, .2, 3.45, WHITE, 8, cap=False); C(s * 4.8, .1, .75, .26, .7, HG, 8, cap=False)
with at(-2.35, .1, -1.35, yaw=-.0):   # รถพยาบาล
    exx([(.85, .35), (.85, 1.5), (.75, 2.15), (-.75, 2.15), (-.85, 1.5), (-.85, .35)], 2.7, '#fbfdfc/8', .55); ext([(-2.1, .35), (-.8, .35), (-.8, 2.0), (-1.3, 1.95), (-1.75, 1.3), (-2.1, 1.15)], 1.64, '#fbfdfc/8')
    ext([(-1.62, 1.28), (-.95, 1.28), (-.95, 1.82), (-1.24, 1.82)], 1.68, '#33485c/10', faces='fb'); Q((-1.78, 1.32, -.7), (-1.78, 1.32, .7), (-1.36, 1.9, .7), (-1.36, 1.9, -.7), '#33485c/10')
    B(.55, 1.0, 0, 2.72, .28, 1.75, HG, 'fb'); B(-1.45, .8, 0, 1.3, .2, 1.68, HG, 'fb'); B(-.5, 2.15, 0, .5, .22, 1.1, '#3f8cff/4', 'flrbt')
    for z in (-1, 1):
        B(1.1, 1.28, z * .9, .22, .66, .03, HG, 'fb'); B(1.1, 1.5, z * .9, .66, .22, .03, HG, 'fb')
        for x in (-1.45, 1.15): C(x, .36, z * .87 - (.12 if z > 0 else -.0), .36, .12, INK, 10, axis='z', bot=True); C(x, .36, z * .9 - (.02 if z > 0 else .0), .17, .03, '#c3c9d6/8', 7, axis='z', bot=True)
for i in range(4): B(1.5 + i * .72, .45, -2.55, .62, .12, .6, HG, 'flrt'); B(1.5 + i * .72, .57, -2.85, .62, .6, .1, HG, 'flrt')
B(2.58, .3, -2.6, 2.8, .12, .12, ALU, 'ft')
for x, z, y, c in ((1.5, -1.5, 2.6, '#f06a8a'), (2.35, -1.45, 3.0, '#5aa9e8'), (3.2, -1.55, 2.8, '#ffc53d')): USE('guy', x, .1, z, 2.15, yaw=y, col=c)
vee(3.94, 4.55, 5.3, 32, '#ffffff/8', '#2f9a70/8', slab=(.12, .16, WHITE), th=2.85, sh=.68, deco=lambda q: SIGN('n0', 0, 4.18, .03, 4.7, 1.12))
body(5.0, -2.2, -8, 3.9, 14.0, HW, front=True)
for y in (7.2, 10.5): B(0, y, -5.1, 10.2, .24, 6.0, HG, 'flrtu')
B(0, 13.9, -5.1, 10.4, .5, 6.2, WHITE, 'flrbtu'); USE('ac', -3.4, 14.4, -5.0, 1.7); USE('ac', 3.0, 14.4, -5.4, 1.7)
B(0, 8.65, -.8, 1.7, .4, 1.7, WHITE, 'fblrt')
with at(0, 11.05, -.78):   # กากบาทเขียวสามมิติ เห็นเป็นกากบาทจากทุกทิศ
    B(0, -2.0, 0, 1.25, 4.0, 1.25, HG, 'fblrtu'); B(0, -.62, 0, 4.0, 1.25, 1.25, HG, 'fblrtu'); B(0, -.62, 0, 1.25, 1.25, 3.7, HG, 'fblrtu')
GLOW(0, 1.6, 11, 7, '#d0ffe8')

# ---------- 20 แมนชั่นลิฟต์เสีย: ตึกเช่าเก่า ระเบียงทางเดิน โซฟาชมพูติดบันไดนอกตึก ----------
new('mansion')
PB, PB2, SL = '#ecc3a4/0', '#d3a288/0', '#f1e4cc/0'
B(0, 0, -3.95, 9.8, .12, 7.9, '#c4b8a4/0', 'flrt'); room(-3.6, 3.6, .12, 3.4, 2.4, '#ffe3b0/2', '#e8c69a/2', None, '#c4b8a4/0', z=-.1); body(4.6, 0, -7.8, 0, 3.5, PB)
for s in (-1, 1): R(min(s * 3.6, s * 4.6), 0, max(s * 3.6, s * 4.6), 3.5, 0, PB)
B(1.7, .12, -2.44, 2.2, 2.7, .1, '#8d95a6/8', 'flrt'); R(1.67, .12, 1.73, 2.8, -2.37, INK)   # ประตูลิฟต์ปิดตาย
for r in (.88, -.88):
    with at(1.7, 1.45, -2.3, roll=r): B(0, -.12, 0, 3.2, .24, .04, '#ffd23f/2', 'f')
SIGN('n1', 1.7, .95, -2.2, 1.7, 1.05)
for i in range(4):
    for j in range(3): R(-3.0 + i * .62, .9 + j * .55, -2.46 + i * .62, 1.38 + j * .55, -2.46, '#8d95a6/8')
B(0, 3.48, -.65, 9.4, .3, 1.8, PB2, 'flru')
vee(3.8, 4.8, 4.7, 33, '#7a4a3a/8', '#e8c08a/8', slab=(.12, .16, SL), th=2.66, sh=.9, deco=lambda q: SIGN('n0', 0, 4.02, .03, 4.0, 1.45))
body(4.6, -3.6, -7.8, 3.5, 16.0, '#e6bb9c/w')
for k in range(4):   # ทางเดินเปิดโล่ง ประตูห้องเรียง
    y = 3.6 + k * 3.1; R(-4.5, y, 4.5, y + 3.1, -3.6, PB2); B(0, y - .2, -2.7, 9.3, .22, 2.1, SL, 'fblrtu'); B(0, y, -1.76, 9.2, 1.0, .12, PB, 'fbt')
    for s in (-1, 1): B(s * 4.55, y, -2.7, .12, 1.0, 1.9, PB, 'lrt')
    for i in range(3): x = -3.4 + i * 2.9; R(x - .5, y, x + .5, y + 2.3, -3.57, ('#7a5a48/0', '#5a8a8a/0', '#8a6a9a/0')[(i + k) % 3]); R(x + .75, y + .9, x + 1.9, y + 2.2, -3.57, '#8fa3b5/1')
    if k: USE('wash', (-2.9, 2.9, -2.6)[k - 1], y + 1.75, -2.0, 1.15); USE('ac', (3.4, -3.2, 3.2)[k - 1], y + 1.0, -1.95, 1.0)
for x in (-4.45, 0, 4.45): B(x, 3.6, -1.78, .28, 12.4, .28, SL, 'flr')
B(0, 15.95, -4.7, 9.7, .4, 6.5, SL, 'flrbtu'); C(-2.6, 16.35, -5.2, 1.0, 1.7, STEEL, 10); C(-.3, 16.35, -5.6, 1.0, 1.7, STEEL, 10); C(3.0, 16.35, -3.4, .06, .9, ALU, 5); rev([(0, 0), (.45, .1), (.8, .32)][::-1], '#e9ebe8/8', 10, x=3.0, y=17.2, z=-3.4)
for z0, z1, y0 in ((-3.9, -4.5, 9.4), (-5.8, -6.6, 13.6)):   # คราบน้ำฝนบนผนังข้าง
    for s in (-1, 1): Q(*[(s * 4.62, y, z) for y, z in ((y0 - 3.2, (z0 + z1) / 2 + .1), (y0 - 3.4, (z0 + z1) / 2 - .1), (y0, z1), (y0, z0))][::s], PB2)
crown(4.6, -5.75, 10.6, 3.94 * .98, 2.66 * .98, '#7a4a3a/8', '#e8c08a/8')
X0, Y0, X1, Y1, NS = -3.2, 8.75, 2.8, 12.85, 12; ZA, ZB, IR = -.35, -1.6, '#5a6272/8'   # บันไดเหล็กนอกตึก
for i in range(NS): a, b = X0 + (X1 - X0) * i / NS, X0 + (X1 - X0) * (i + 1) / NS; y, h = Y0 + (Y1 - Y0) * (i + 1) / NS, (Y1 - Y0) / NS; Q((a, y, ZA), (b, y, ZA), (b, y, ZB), (a, y, ZB), '#aeb6c4/0'); Q((a, y - h, ZB), (a, y - h, ZA), (a, y, ZA), (a, y, ZB), '#aeb6c4/0')
for z in (ZA, ZB):
    for w in (1, -1): Q(*[(X0, Y0 - .15, z), (X1, Y1 - .15, z), (X1, Y1 + .32, z), (X0, Y0 + .32, z)][::w], IR)
Q((X0, Y0 - .15, ZA), (X0, Y0 - .15, ZB), (X1, Y1 - .15, ZB), (X1, Y1 - .15, ZA), IR)
B(3.6, Y1 - .2, -1.0, 1.7, .22, 1.3, IR, 'fblrtu'); B(-3.8, Y0 - .15, -1.0, 1.2, .2, 1.3, IR, 'fblrtu')
rod((X0, Y0 + 1.3, ZA), (X1, Y1 + 1.3, ZA), .06, IR); rod((X1, Y1 + 1.3, ZA), (4.4, Y1 + 1.3, ZA), .06, IR)
for i in range(6): u = i / 5; x, y = X0 + (X1 - X0) * u, Y0 + (Y1 - Y0) * u; rod((x, y, ZA), (x, y + 1.3, ZA), .045, IR)
SF, SF2 = '#f0467e/2', '#ff7aa2/2'
with at(-.15, 11.1, -.5, roll=math.atan2(Y1 - Y0, X1 - X0) + .1, yaw=-.12):   # โซฟา
    S(0, .5, .05, 3.5, .75, 1.75, SF, 10, 5, 5); S(0, 1.15, -.62, 3.5, 1.6, .6, SF, 10, 5, 5)
    for s in (-1, 1): S(s * 1.68, .82, .05, .62, 1.25, 1.8, SF, 8, 5, 4); S(s * .72, .98, .18, 1.35, .36, 1.25, SF2, 8, 4, 4); S(s * .72, 1.45, -.3, 1.3, .8, .36, SF2, 8, 4, 4)
    for x in (-1.5, 1.5): rod((x, .2, .6), (x, -.1, .65), .08, WOOD)
USE('guy', 2.55, 12.4, -.95, 2.15, yaw=-1.6, col='#5aa9e8'); USE('guy', -2.75, 9.2, -.95, 2.15, yaw=1.6, col='#ffc53d')
GLOW(0, 1.2, 9.5, 5.5, '#ffd9a0')

flush(); save('spots')

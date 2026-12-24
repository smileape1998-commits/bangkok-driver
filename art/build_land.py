"""จุดสังเกตของเมือง: ซุ้มประตูเยาวราช วัดริมแม่น้ำ ชิงช้าสวรรค์ เรือ ท่าน้ำ เวทีคอนเสิร์ต สนามใต้ทางยกระดับ -> art/land.blend
หน่วยเดียวกับเกม พื้นอยู่ที่ y 0 หน้าโมเดลหันไปทาง +z
สร้างใหม่: blender -b -P art/build_land.py && blender -b art/land.blend -P art/export.py
ผิว 1 (ผนังมีหน้าต่าง) ใช้ได้ในไฟล์นี้ เพราะ land.js คิดตำแหน่งหน้าต่างให้จากพิกัด"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import lib
from mathutils import Matrix
pi, sin, cos = math.pi, math.sin, math.cos
buf = {}; stack = [Matrix.Identity(4)]
def flush():
    for m, (v, f, s) in buf.items():
        me = bpy.data.meshes.new('ก้อน'); me.from_pydata([P(*q) for q in v], [], f); me.materials.append(mat(m)); me.polygons.foreach_set('use_smooth', s); lib.group.objects.link(bpy.data.objects.new('ก้อน', me))
    buf.clear()
def new(name): flush(); part(name)
class at:
    """ย้ายจุดอ้างอิงชั่วคราว  mx/mz = สะท้อนซ้ายขวา/หน้าหลัง"""
    def __init__(s, x=0, y=0, z=0, yaw=0, pitch=0, roll=0, k=1, mx=False, mz=False): s.m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Rotation(pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Z') @ Matrix.Diagonal((-k if mx else k, k, -k if mz else k, 1))
    def __enter__(s): stack.append(stack[-1] @ s.m)
    def __exit__(s, *a): stack.pop()
def raw(v, f, m, smooth=False):
    """เก็บหน้า ตัดจุดซ้ำและหน้าที่ไม่มีพื้นที่ออก"""
    V, F, S = buf.setdefault(m, ([], [], [])); o = len(V); M = stack[-1]; V += [tuple(M @ Vector(q)) for q in v]; turn = M.determinant() < 0
    for q in f:
        q = [i for j, i in enumerate(q) if math.dist(v[i], v[q[j - 1]]) > 1e-5]
        if len(q) > 2: F.append(tuple(i + o for i in (q[::-1] if turn else q))); S.append(smooth)
def Q(a, b, c, d, m, two=False):
    raw([a, b, c, d], [(0, 1, 2, 3)], m)
    if two: raw([a, d, c, b], [(0, 1, 2, 3)], m)
FACE = dict(f=(3, 2, 6, 7), b=(1, 0, 4, 5), l=(0, 3, 7, 4), r=(2, 1, 5, 6), t=(7, 6, 5, 4), u=(0, 1, 2, 3))
def B(x, y, z, w, h, d, m, f='fblrt', top=1, topz=None):
    """กล่อง ฐานอยู่ที่ y  f = หน้าที่สร้าง (หน้า หลัง ซ้าย ขวา บน ล่าง) ตัดหน้าที่ไม่มีวันเห็นออก  top = ย่อด้านบน"""
    X, Z = w / 2, d / 2; tz = top if topz is None else topz; p = [(x + a * X * (top if e else 1), y + e * h, z + b * Z * (tz if e else 1)) for e in (0, 1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for c in f: raw([p[i] for i in FACE[c]], [(0, 1, 2, 3)], m)
def C(x, y, z, r, h, m, n=8, top=1, cap=True, axis='y', bot=False, half=0):
    """ทรงกระบอก/กรวย จุดเริ่มที่ x y z ยาว h ตามแกน"""
    ax = dict(y=lambda a, R, e: (x + cos(a) * R, y + e, z - sin(a) * R), x=lambda a, R, e: (x + e, y + cos(a) * R, z + sin(a) * R), z=lambda a, R, e: (x + cos(a) * R, y + sin(a) * R, z + e))[axis]
    A = [(i + half) / n * TAU for i in range(n)]; raw([ax(a, r, 0) for a in A] + [ax(a, r * top, h) for a in A], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, n > 5)
    if cap: raw([ax(a, r * top, h) for a in A], [tuple(range(n))], m)
    if bot: raw([ax(a, r, 0) for a in A], [tuple(reversed(range(n)))], m)
def rod(a, b, r, m, n=4, r1=None):
    a, b = Vector(a), Vector(b); t = (b - a).normalized(); u = t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((1, 0, 0))).normalized(); w = t.cross(u); r1 = r if r1 is None else r1
    v = [tuple(p + u * cos(i / n * TAU + .785) * R + w * sin(i / n * TAU + .785) * R) for p, R in ((a, r), (b, r1)) for i in range(n)]; raw(v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], m, n > 4)
def rods(pts, r, m, n=4):
    for a, b in zip(pts, pts[1:]): rod(a, b, r, m, n)
def S(x, y, z, w, h, d, m, n=8, k=5, e=2):
    """ก้อนมน จุดกลางอยู่ที่ x y z"""
    v = [(x, y - h / 2, z)]
    for i in range(1, k):
        f = (i / k - .5) * pi; R = pw(cos(f), e); Y = pw(sin(f), e); v += [(x + pw(cos((j + (i % 2) * .5) / n * TAU), e) * R * w / 2, y + Y * h / 2, z - pw(sin((j + (i % 2) * .5) / n * TAU), e) * R * d / 2) for j in range(n)]
    v.append((x, y + h / 2, z)); L = len(v) - 1; f = [(0, 1 + (j + 1) % n, 1 + j) for j in range(n)]
    for i in range(k - 2): f += [(1 + i * n + j, 1 + i * n + (j + 1) % n, 1 + i * n + n + (j + 1) % n, 1 + i * n + n + j) for j in range(n)]
    o = 1 + (k - 2) * n; raw(v, f + [(o + j, o + (j + 1) % n, L) for j in range(n)], m, True)
def sheet(rows, m, two=False, smooth=False):
    """แผ่นจากแถวของจุด: แถวไล่จากล่างขึ้นบน จุดไล่ซ้ายไปขวา = หันหน้าเข้าหาคนมอง"""
    R, K = len(rows), len(rows[0]); v = [p for r in rows for p in r]; f = [(i * K + j, i * K + j + 1, i * K + K + j + 1, i * K + K + j) for i in range(R - 1) for j in range(K - 1)]; raw(v, f, m, smooth)
    if two: raw(v, [q[::-1] for q in f], m, smooth)
def worm(pts, rr, m, n=6, flat=1, step=2, ends=True):
    """ท่อนโค้งหนาบางไม่เท่ากัน"""
    q = smooth(pts, step); L = len(q); v = []; f = []; u = None
    for i, p in enumerate(q):
        t = (q[min(L - 1, i + 1)] - q[max(0, i - 1)]).normalized(); u = (u - t * u.dot(t)).normalized() if u else t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((0, 0, 1))).normalized(); w = u.cross(t); g = i / (L - 1) * (len(rr) - 1); a = min(int(g), len(rr) - 2); R = rr[a] + (rr[a + 1] - rr[a]) * (g - a)
        v += [tuple(p + u * cos(j / n * TAU) * R + w * sin(j / n * TAU) * R * flat) for j in range(n)]
        if i: f += [((i - 1) * n + j, (i - 1) * n + (j + 1) % n, i * n + (j + 1) % n, i * n + j) for j in range(n)]
    if ends: f += [tuple(reversed(range(n))), tuple((L - 1) * n + j for j in range(n))]
    raw(v, f, m, True)
def slab(pts, z, t, m, edge=None):
    """แผ่นหนาจากรูปหลายเหลี่ยมในระนาบ xy (ทวนเข็ม) หน้าที่ z+t/2 หลังที่ z-t/2"""
    n = len(pts); a = [(x, y, z + t / 2) for x, y in pts]; b = [(x, y, z - t / 2) for x, y in pts]; raw(a, [tuple(range(n))], m); raw(b, [tuple(reversed(range(n)))], m)
    for i in range(n): j = (i + 1) % n; Q(b[i], b[j], a[j], a[i], edge or m)
RED, RED2, GOLD, GLOW, TILE, TILE2 = '#cf2a20/8', '#8f1d18/8', '#f2b230/8', '#ffcb5c/2', '#1d8a5e/8', '#156b49/8'
TEAL, BLUE, STONE, STONE2, AMBER, LAN = '#1f9a8c/8', '#2b57b0/8', '#d8d0bf/0', '#bdb3a0/0', '#ffc070/2', '#ff3b28/2'
WHITE, DARK, STEEL, ALU = '#f4f5f8/0', '#2a2d3a/0', '#c3c9d6/11', '#8d95a6/8'

# ---------- ซุ้มประตูเยาวราช: ปั้นครึ่งขวา (x > 0) เกมสะท้อนอีกครึ่ง  x ขวางถนน z ตามถนน ----------
def croof(x0, x1, y, D, H, hip, up, out, p, base=.3, T=(1, .66, .32, 0)):
    """หลังคาจีนปลายงอน ครึ่งหน้า (z > 0) ด้านซ้ายที่ x0 ชนผนัง ด้านขวาที่ x1 เป็นปีกลาด  y = ชายคา D = ลึก H = สูง"""
    xr = x1 - hip; h = lambda v: v * (.58 + .42 * v)
    def at_(x, z, lift=0):
        a = z / D; r = max(0, (x - xr) / hip); d = max(a, r); e = max(0, (x - x0) / (x1 - x0)); g = min(1, r * a * 1.0); return (x + out * g ** 3, y + H * h(1 - d) + up * e ** 5 * a ** 2 + lift, z + out * g ** 3)
    n = max(2, round((x1 - x0) / p)); w = (x1 - x0) / n; xs = []; caps = []
    for i in range(n): a = x0 + i * w; xs += [(a, 0), (a + .4 * w, 0), (a + .7 * w, .13)]; caps.append(a + .7 * w)
    xs.append((x1, 0)); zl = lambda x: D * max(0, (x - xr) / hip)
    sheet([[at_(x, zl(x) + (D - zl(x)) * t, c) for x, c in xs] for t in T], TILE)
    k = max(2, round(D / p)); w2 = D / k; zs = []; cap2 = []                                             # ปีกข้าง
    for i in range(k): a = D - i * w2; zs += [(a, 0), (a - .4 * w2, 0), (a - .7 * w2, .13)]; cap2.append(a - .7 * w2)
    zs.append((0, 0)); xl = lambda z: xr + hip * z / D
    sheet([[at_(xl(z) + (x1 - xl(z)) * t, z, c) for z, c in zs] for t in T], TILE)
    ex = [x0 + (x1 - x0) * i / 6 for i in range(5)] + [x1 - (x1 - x0) * .08, x1]; ez = [D, D * .6, 0]   # เชิงชาย ฝ้า และเต้ารับ
    sheet([[tuple(Vector(at_(x, D)) + Vector((0, q, .01))) for x in ex] for q in (-.15, .02)], GLOW); sheet([[tuple(Vector(at_(x1, z)) + Vector((.01, q, 0))) for z in ez] for q in (-.15, .02)], GLOW)
    six = [i / 6 * TAU + .5 for i in range(6)]
    for x in caps: X, Y, Z = at_(x, D); raw([(X + cos(a) * .14, Y + .02 + sin(a) * .14, Z + .05) for a in six], [tuple(range(6))], GOLD)
    for z in cap2: X, Y, Z = at_(x1, z); raw([(X + .05, Y + .02 + sin(a) * .14, Z - cos(a) * .14) for a in six], [tuple(range(6))], GOLD)
    under = lambda x, z: tuple(Vector(at_(x, z)) + Vector((0, -.15, 0)))
    sheet([[(x, y + .2, base) if x < x1 - base else (x1 - .55, y + .2, base) for x in ex], [under(x, D) for x in ex]], RED2); sheet([[(x1 - .55, y + .2, min(z, base)) for z in ez], [under(x1, z) for z in ez]], RED2)
    for i in range(int((x1 - x0 - .3) / .55)): x = x0 + .3 + i * .55; q = under(x, D); a, b = (y + .165, base), (q[1] - .02, q[2] - .02); Q((x - .07, b[0], b[1]), (x - .07, a[0], a[1]), (x + .07, a[0], a[1]), (x + .07, b[0], b[1]), TEAL if i % 2 else GOLD)
    hipl = [at_(xr + hip * t, D * t, .1) for t in (0, .3, .6, .85, 1)]; tip = Vector(hipl[-1]); worm([*hipl, tuple(tip + Vector((.2, .16, .2))), tuple(tip + Vector((.3, .42, .3)))], [.15, .14, .13, .13, .13, .1, .02], TILE2, 5, 1.25, 1)
    S(tip.x + .3, tip.y + .5, tip.z + .3, .2, .26, .2, GLOW, 5, 3)
    return xr, y + H
def ridge(x0, xr, y, big=1, step=1):
    """สันหลังคากับปลายสันม้วน"""
    B((x0 + xr) / 2, y - .1, 0, xr - x0, .3 * big, .3, TILE2, 'fbr'); B((x0 + xr) / 2, y - .1 + .3 * big, 0, xr - x0 + .06, .12, .38, GLOW, 'fbrt')
    worm([(xr - .1, y + .1 * big, 0), (xr + .28 * big, y + .28 * big, 0), (xr + .3 * big, y + .75 * big, 0), (xr - .02, y + .98 * big, 0), (xr - .24 * big, y + .8 * big, 0)], [.2 * big, .23 * big, .19 * big, .13 * big, .03], GOLD, 5, 1, step)
def dougong(x, y, z0, s=1, low=False):
    """ค้ำชายคาแบบจีน: คานสั้นซ้อนยื่นออกสองชั้น"""
    if low: B(x, y, z0 + .2, .18, .12, .4, BLUE, 'flru'); B(x, y + .1, z0 + .36, .62, .12, .2, TEAL, 'flru'); return
    B(x, y, z0 + .2, .22 * s, .17, .4, BLUE, 'flru'); B(x, y + .14, z0 + .34, .74 * s, .15, .2, TEAL, 'flru'); B(x, y + .28, z0 + .4, .2 * s, .16, .8, GOLD, 'flru'); B(x, y + .42, z0 + .68, 1.02 * s, .15, .2, BLUE, 'flru')
def panel(x0, x1, y0, y1, z, m, flower=True):
    """ลายเขียนสีบนคาน: แผ่นปลายแหลม ขอบทอง ดอกกลาง"""
    c = (y0 + y1) / 2; hy = (y1 - y0) / 2; e = hy * .8
    for g, q, mm in ((0, 0, GOLD), (.055, .012, m)): raw([(x0 + g * 1.6, c, z + q), (x0 + e, y0 + g, z + q), (x1 - e, y0 + g, z + q), (x1 - g * 1.6, c, z + q), (x1 - e, y1 - g, z + q), (x0 + e, y1 - g, z + q)], [(0, 1, 2, 3, 4, 5)], mm)
    if flower:
        X = (x0 + x1) / 2; r = hy * .55
        for i in range(4): a = i / 4 * TAU; raw([(X, c, z + .03), (X + cos(a - .5) * r * .8, c + sin(a - .5) * r * .8, z + .02), (X + cos(a) * r * 1.3, c + sin(a) * r * 1.3, z + .02), (X + cos(a + .5) * r * .8, c + sin(a + .5) * r * .8, z + .02)], [(0, 1, 2, 3)], GOLD)
def foot(x, w, d, h):
    B(x, 0, 0, w + .14, .2, d + .16, STONE2, 'fblrt', .95); B(x, .2, 0, w, h - .36, d, STONE, 'fblr', .97); B(x, h - .16, 0, w + .12, .16, d + .12, STONE2, 'fblrtu')
    for s in (1, -1):
        with at(x, 0, 0, mz=s < 0): Q((-w * .33, .34, d / 2 + .012), (w * .33, .34, d / 2 + .012), (w * .33, h - .3, d / 2 + .004), (-w * .33, h - .3, d / 2 + .004), STONE2); B(0, .2 + (h - .36) * .36, d / 2, w * .3, (h - .36) * .28, .04, GOLD, 'flrtu')
        with at(x, 0, 0, yaw=s * pi / 2): Q((-d * .36, .34, w / 2 + .012), (d * .36, .34, w / 2 + .012), (d * .36, h - .3, w / 2 + .004), (-d * .36, h - .3, w / 2 + .004), STONE2)
def lantern(x, y, z, w, h):
    """โคมใหญ่ มีครีบทองและพู่"""
    S(x, y, z, w, h, w, LAN, 9, 5, 2.2); C(x, y + h * .44, z, w * .24, h * .14, GOLD, 7); C(x, y - h * .58, z, w * .24, h * .14, GOLD, 7, bot=True, cap=False); C(x, y - h * 1.15, z, w * .07, h * .58, '#ffb02e/2', 5, 1.5, cap=False); rod((x, y + h * .56, z), (x, y + h * .95, z), .025, GOLD, 3)
    for i in range(6):   # ครีบทองแปะผิว
        a = i / 6 * TAU + .3; t = Vector((-sin(a), 0, cos(a))) * w * .022; sheet([[tuple(Vector((x + cos(a) * w * r, y + h * v, z + sin(a) * w * r)) + t * q) for q in (1, -1)] for v, r in ((-.42, .31), (-.2, .5), (.2, .5), (.42, .31))], GOLD)
def dragon_head(m=GOLD):
    """หัวมังกร หันไปทาง +x"""
    S(.1, .06, 0, .5, .34, .36, m, 7, 4); S(.38, .03, 0, .46, .22, .27, m, 6, 3); S(.34, -.11, 0, .36, .12, .2, RED2, 5, 3)
    for s in (-1, 1): worm([(-.02, .2, s * .1), (-.22, .4, s * .16), (-.46, .44, s * .2)], [.06, .045, .01], '#fff0c0/8', 3, 1, 1); S(.24, .2, s * .13, .11, .11, .08, '#fff6dc/2', 4, 3); worm([(.5, .06, s * .1), (.72, .16, s * .24), (.86, .02, s * .34)], [.03, .02, .006], m, 3, 1, 1); raw([(-.1, .1, s * .16), (-.3, .26, s * .34), (-.34, .02, s * .26), (-.2, -.1, s * .14)], [(0, 1, 2, 3), (3, 2, 1, 0)], TEAL)
XC, XO, XP = 8.28, 9.95, 3.55
new('gate')
foot(XC, .9, 1.2, 1.1); foot(XO, .62, .82, .85)
for s in (1, -1):   # กลองหินหน้าหลังเสา
    with at(XC, 0, 0, mz=s < 0): B(0, 0, 1.12, .78, .34, 1.0, STONE2, 'flrt', .94); C(-.2, .78, 1.08, .47, .4, STONE, 14, axis='x', bot=True); B(0, .34, .74, .5, .5, .34, STONE, 'flrt', .9); [C(q, .78, 1.08, .3, .05, GOLD, 8, .6, axis='x') if q > 0 else C(q, .78, 1.08, .3, -.05, GOLD, 8, .6, axis='x') for q in (.2, -.2)]
C(XC, 1.1, 0, .53, .2, GOLD, 12, .84); C(XC, 1.28, 0, .42, 8.0, RED, 14, cap=False); C(XC, 7.35, 0, .47, .5, GOLD, 12, cap=False); C(XC, 7.5, 0, .485, .2, TEAL, 12, cap=False); C(XO, .85, 0, .33, .16, GOLD, 10, .84); C(XO, 1.0, 0, .26, 5.9, RED, 10, cap=False); C(XO, 5.7, 0, .3, .34, GOLD, 10, cap=False)
NH = 23; hel = [(XC + cos(a) * .56, 2.0 + 4.7 * i / NH, sin(a) * .56) for i, a in ((i, 1.2 + i * .58) for i in range(NH + 1))]   # มังกรทองพันเสา
worm(hel, [.05, .13, .18, .2, .2, .19, .17, .15], GOLD, 5, 1, 1)
for i in range(2, NH, 2): p, q = Vector(hel[i]), Vector(hel[i + 1]); o = Vector((p.x - XC, 0, p.z)).normalized(); raw([tuple(p + o * .14), tuple(q + o * .14), tuple((p + q) / 2 + o * .32 + Vector((0, .18, 0)))], [(0, 1, 2), (2, 1, 0)], '#ff9d2e/8')
with at(hel[-1][0], hel[-1][1] + .2, hel[-1][2], yaw=-(1.2 + NH * .58) - pi / 2 - .3, k=1.25): dragon_head()
B(XC / 2 + .35, 8.1, 0, XC + .7, .7, .6, RED2, 'fbu'); B(4.55, 8.05, 0, 9.1, .1, .7, GOLD, 'fbur'); B(4.6, 8.76, 0, 9.2, .1, .7, GLOW, 'fbrt')   # คานหลัก
raw([(8.98, 8.1, .3), (8.98, 8.1, -.3), (9.3, 8.45, -.26), (9.3, 8.45, .26), (8.98, 8.8, -.3), (8.98, 8.8, .3)], [(0, 1, 2, 3), (3, 2, 4, 5), (0, 3, 5), (1, 4, 2)], TEAL)
B(9.3, 6.2, 0, 2.05, .46, .44, RED2, 'fburt'); B(9.3, 6.62, 0, 2.1, .08, .54, GOLD, 'fbur')
B(6.05, 8.86, 0, 5.1, .55, .42, RED2, 'fb'); B(6.2, 9.36, 0, 5.3, .3, .5, TEAL, 'fbrt'); B(6.2, 9.62, 0, 5.34, .07, .58, GOLD, 'fbrt'); B(XP, 8.86, 0, .46, 2.5, .72, RED, 'fblr'); B(1.7, 8.86, 0, 3.4, 2.4, .5, RED2, 'fb'); B(1.78, 11.02, 0, 3.7, .3, .64, TEAL, 'fbr'); B(1.78, 11.3, 0, 3.76, .08, .74, GOLD, 'fbr')
for s in (1, -1):
    with at(mz=s < 0):
        for a, b, m in ((.0, 1.35, BLUE), (1.5, 3.1, TEAL), (3.25, 5.35, BLUE), (5.5, 7.2, TEAL)):
            if a: panel(a, b, 8.2, 8.72, .305, m)
            else: raw([(0, 8.2, .305), (b - .2, 8.2, .305), (b, 8.46, .305), (b - .2, 8.72, .305), (0, 8.72, .305)], [(0, 1, 2, 3, 4)], GOLD); raw([(0, 8.255, .317), (b - .23, 8.255, .317), (b - .08, 8.46, .317), (b - .23, 8.665, .317), (0, 8.665, .317)], [(0, 1, 2, 3, 4)], m)
        for a, b in ((.4, 3.0), (3.4, 5.6), (6.0, 7.6)): Q((a, 8.045, .22), (a, 8.045, 0), (b, 8.045, 0), (b, 8.045, .22), TEAL)
        Q((3.8, 8.92, .215), (8.0, 8.92, .215), (8.0, 9.33, .215), (3.8, 9.33, .215), AMBER)
        for i in range(10): B(4.0 + i * .42, 8.88, .235, .07, .48, .05, GOLD if i % 3 == 0 else RED, 'flr')
        Q((8.65, 6.72, .16), (10.15, 6.72, .16), (10.15, 7.1, .16), (8.65, 7.1, .16), AMBER); [B(8.75 + i * .42, 6.7, .18, .06, .4, .05, RED, 'flr') for i in range(4)]; panel(8.72, 10.05, 6.24, 6.6, .23, TEAL)
        for x in (4.4, 5.75, 7.1, 8.45): dougong(x, 9.68, .2)
        Q((3.8, 9.7, .21), (8.5, 9.7, .21), (8.5, 10.12, .21), (3.8, 10.12, .21), AMBER)
        for x in (.62, 1.86, 3.1): dougong(x, 11.36, .3)
        dougong(4.0, 11.36, .1); Q((.0, 11.38, .31), (3.6, 11.38, .31), (3.6, 11.8, .31), (.0, 11.8, .31), AMBER)
        for x in (9.0, 9.9): dougong(x, 7.02, .08, low=True)
        slab([(7.88, 8.06), (6.2, 8.06), (6.35, 7.92), (6.75, 7.86), (7.0, 7.72), (7.35, 7.66), (7.5, 7.4), (7.7, 7.28), (7.88, 6.95)][::-1], .0, .24, TEAL, GOLD)   # หูช้าง
        slab([(8.68, 6.2), (8.68, 5.55), (8.85, 5.75), (9.05, 5.8), (9.2, 6.05), (9.35, 6.2)], .0, .18, TEAL, GOLD)
        B(1.62, 8.98, .3, 3.24, .13, .22, GOLD, 'futr'); B(1.62, 10.86, .3, 3.24, .13, .22, GOLD, 'futr'); B(3.17, 9.1, .3, .14, 1.8, .22, GOLD, 'flr'); Q((0, 9.1, .33), (3.1, 9.1, .33), (3.1, 10.88, .33), (0, 10.88, .33), RED2)   # กรอบป้ายชื่อ
        S(3.2, 11.0, .42, .34, .34, .2, GOLD, 5, 3); S(3.2, 8.98, .42, .34, .34, .2, GOLD, 5, 3)
        r1 = croof(0, 4.85, 11.78, 1.9, 1.3, 1.75, .75, .36, .5); r2 = croof(3.75, 9.05, 10.05, 1.55, 1.12, 1.45, .6, .3, .5); r3 = croof(8.6, 10.75, 7.36, 1.25, .85, 1.0, .42, .22, .5, T=(1, .5, 0))
        rods([(XC, 7.0, .35), (XC, 6.95, 1.42)], .05, GOLD, 4); rod((XC, 6.35, .4), (XC, 6.9, 1.1), .035, GOLD, 3); lantern(XC, 5.75, 1.36, 1.05, .95)
ridge(0, *r1, 1, 2); ridge(3.75, *r2, .85); ridge(8.6, *r3, .7)
drg = [(3.35, 13.05, 0), (2.95, 13.5, 0), (2.5, 13.72, 0), (2.1, 13.45, 0), (1.7, 13.36, 0), (1.3, 13.72, 0), (1.0, 13.95, 0)]; worm(drg, [.03, .11, .16, .17, .16, .15, .12], GOLD, 6, 1, 2)   # มังกรบนสันหลังคา
for i in range(1, 6): x, y, z = drg[i]; raw([(x + .12, y + .13, 0), (x - .12, y + .13, 0), (x + .08, y + .4, 0)], [(0, 1, 2), (2, 1, 0)], '#ff9d2e/8')
for x, y in ((2.75, 13.35), (1.55, 13.3)):
    for s in (-1, 1): rods([(x, y, s * .08), (x - .12, y - .12, s * .26), (x - .28, y - .2, s * .24)], .04, GOLD, 3)
with at(1.0, 14.0, 0, yaw=pi, k=.9): dragon_head()
new('gate_top')   # ลูกแก้วไฟกลางสันหลังคา
C(0, 13.2, 0, .34, .3, GOLD, 8, .6); S(0, 13.86, 0, .62, .62, .62, '#ff8a3a/2', 10, 6)
for i in range(5): a = i / 5 * TAU + .3; worm([(cos(a) * .24, 14.05, sin(a) * .1), (cos(a) * .36, 14.25, sin(a) * .14), (cos(a) * .26, 14.5, sin(a) * .1)], [.08, .06, .01], GLOW, 4, 1, 1)

# ---------- วัดริมน้ำ: เห็นจากอีกฝั่งเท่านั้น จึงไม่สร้างด้านหลัง (z ลบ)  ขอบตลิ่งอยู่ที่ z 24 ----------
W1, W2, W3, ORN, GRT = '#efece2/0', '#d6d3c9/0', '#aeaca6/0', '#e2742c/0', '#2c7d58/0'
CER = ['#2f9a8a/0', '#d8687c/0', '#e6b33a/0', '#4a7cc4/0']
def corner(q): return [(a * sx, b * sz) if i % 2 == 0 else (a * sx, b * sz) for i, (sx, sz) in enumerate(((1, 1), (1, -1), (-1, -1), (-1, 1))) for a, b in (q if sx == sz else q[::-1])]
SQ = corner([(1, 1)]); P12 = corner([(.62, 1), (.62 * 1.24, .62 * 1.24), (1, .62)]); P20 = corner([(.52, 1), (.52, .84), (.84, .84), (.84, .52), (1, .52)])
def tower(plan, prof, x=0, z=0):
    """ไล่ผิวตามหน้าตัด [(สูง, ครึ่งกว้าง, สี)...] ผังย่อมุม"""
    for (y0, w0, _), (y1, w1, m) in zip(prof, prof[1:]):
        for (ax, az), (bx, bz) in zip(plan, plan[1:] + plan[:1]):
            if bx - ax < -.05: continue                                                                    # หันหลังให้แม่น้ำ
            Q((x + ax * w0, y0, z + az * w0), (x + bx * w0, y0, z + bz * w0), (x + bx * w1, y1, z + bz * w1), (x + ax * w1, y1, z + az * w1), m)
def gem(p, n, r, m):
    """กระเบื้องเคลือบแปะผนัง"""
    n = Vector(n).normalized(); u = Vector((0, 1, 0)).cross(n).normalized(); p = Vector(p) + n * .06; raw([tuple(p - u * r), tuple(p - Vector((0, r, 0))), tuple(p + u * r), tuple(p + Vector((0, r, 0)))], [(0, 1, 2, 3)], m)
def leaf(p, n, w, h, m):
    """กลีบขนุน/ใบเสมาตั้งที่ขอบ"""
    n = Vector(n).normalized(); u = Vector((0, 1, 0)).cross(n).normalized(); p = Vector(p); raw([tuple(p - u * w), tuple(p + u * w), tuple(p + u * w * .8 + Vector((0, h * .5, 0)) + n * .1), tuple(p + Vector((0, h, 0)) - n * .06), tuple(p - u * w * .8 + Vector((0, h * .5, 0)) + n * .1)], [(0, 1, 2, 3, 4)], m)
SIDES = [((0, 0, 1), (1, 0, 0)), ((1, 0, 0), (0, 0, -1)), ((-1, 0, 0), (0, 0, 1))]                                 # หน้า ขวา ซ้าย: ทิศตั้งฉาก และทิศเลียบผนัง
def along(w, y, n, fn, reach=1):
    for N, U in SIDES:
        for i in range(n): q = ((i + .5) / n * 2 - 1) * w * reach; fn((N[0] * w + U[0] * q, y, N[2] * w + U[2] * q), N, i)
def spire(x, y, z, k):
    """ยอดนภศูลแบบง่าย"""
    C(x, y, z, .5 * k, .5 * k, GOLD, 6, 1.3); C(x, y + .5 * k, z, .62 * k, 1.1 * k, GOLD, 6, .3, cap=False); C(x, y + 1.5 * k, z, .19 * k, 4.6 * k, GOLD, 5, .1, cap=False)
    if k > .7:
        for a in (.4, 1.97, 3.54, 5.11): worm([(x, y + 1.9 * k, z), (x + cos(a) * .6 * k, y + 2.4 * k, z + sin(a) * .6 * k), (x + cos(a) * .5 * k, y + 3.5 * k, z + sin(a) * .5 * k)], [.1 * k, .1 * k, .02], GOLD, 3, 1, 1)
new('temple')
B(0, -3, 24, 74, 3.2, .8, W3, 'ft'); [B(q * 36.6, -3, 18, .8, 3.2, 12, W3, 'lrt') for q in (-1, 1)]; Q((-37, .1, 24), (37, .1, 24), (37, .1, 12), (-37, .1, 12), '#c9c4b4/0'); B(0, .2, 24, 74, .5, .5, W2, 'ft'); [B(-36 + i * 4, .2, 24.02, .7, 1.0, .7, W1, 'flrt') for i in range(19) if abs(i - 9) > 1]   # เขื่อนหน้าวัดกับท่าน้ำ
for i in range(6): B(0, -2.6 + i * .5, 25.9 - i * .42, 7.2, .5, .5, W2 if i % 2 else W1, 'ftlr')
tower(SQ, [(0, 18.6, 0), (.5, 18.6, W3), (.5, 18.2, W3), (2.2, 17.9, W1), (2.2, 18.4, W3), (2.8, 18.4, W2), (2.8, 15, W2)]); along(18.0, 2.8, 13, lambda p, n, i: leaf(p, n, .6, 1.25, W1)); along(18.02, 1.3, 12, lambda p, n, i: gem(p, n, .42, CER[i % 4]))
tower(P20, [(2.8, 15.2, 0), (3.5, 15.2, W2), (3.5, 14.7, W3), (5.6, 14.2, W1), (5.6, 14.8, CER[0]), (5.95, 14.9, CER[0]), (6.4, 14.9, W1), (6.4, 9.2, W2)]); along(14.45, 4.6, 7, lambda p, n, i: gem(p, n, .5, CER[(i + 1) % 4]), .5)
tower(P20, [(6.4, 9.6, 0), (7.1, 9.6, W2), (7.1, 9.1, W3), (10.2, 8.4, W1), (10.2, 9.0, W3), (10.6, 9.1, CER[1]), (11.2, 9.1, W1), (11.2, 7.1, W2)]); along(8.85, 8.6, 5, lambda p, n, i: gem(p, n, .55, CER[(i + 2) % 4]), .5)
tower(P20, [(11.2, 7.2, 0), (11.8, 7.2, W2), (11.8, 6.8, W3), (14.6, 6.2, W1), (14.6, 6.8, W3), (15.0, 6.9, CER[2]), (15.6, 6.9, W1), (15.6, 5.7, W2), (16.6, 5.6, W1), (16.6, 5.0, W3), (17.4, 5.0, W3), (17.4, 5.4, CER[0]), (18.1, 5.4, W1), (18.1, 4.6, W2), (19.2, 4.5, W1), (19.2, 4.1, W2)])
tower(P20, [(19.2, 4.1, 0), (25.0, 3.9, W1), (25.0, 4.5, W3), (25.6, 4.65, W2), (26.2, 4.9, CER[2]), (26.7, 4.9, W1), (26.7, 4.4, W2)])
def cob(plan, y, w, H, n, x=0, z=0, spikes=True):
    """ฝักข้าวโพด: ชั้นรัดประคดสอบขึ้นโค้งมน"""
    f = lambda t: w * (1 - t ** 2.6 * .72) * (1 + .05 * sin(min(1, t * 2) * pi)); q = lambda i: H * (i / n) ** .93; pr = [(y, f(0), 0)]
    for i in range(n):
        a, b = q(i), q(i + 1); h = b - a; w0, w1 = f(a / H), f(b / H); pr += [(y + a + h * .66, w0 * .985, W1), (y + a + h * .7, w0 * 1.07, W3), (y + a + h * .84, w0 * 1.07, CER[(i * 3 + 2) % 4] if spikes else W2), (y + b, w1, W2)]
        if spikes:
            for N, U in SIDES: leaf((x + N[0] * w0 * 1.05, y + a + h * .84, z + N[2] * w0 * 1.05), N, w0 * .3, h * .9, W1)
            for sx, sz in ((1, 1), (-1, 1), (1, -1), (-1, -1)): leaf((x + sx * w0 * .9, y + a + h * .84, z + sz * w0 * .9), (sx, 0, max(.2, sz)), w0 * .16, h * .85, W1)
    e = pr[-1][1]; pr += [(y + H + e * .5, e * .92, W1), (y + H + e * 1.0, e * .5, W2)]; tower(plan, pr, x, z); return y + H + e * 1.0
spire(0, cob(P20, 26.7, 4.4, 15.4, 7), 0, 1)
for N, U in SIDES:   # ซุ้มทิศ
    with at(yaw=math.atan2(N[0], N[2])):
        B(0, 19.2, 4.3, 3.7, 4.0, 1.5, W1, 'flr'); Q((-1.0, 19.5, 5.07), (1.0, 19.5, 5.07), (1.0, 22.4, 5.07), (-1.0, 22.4, 5.07), '#7a4a34/0'); raw([(-1.0, 22.4, 5.07), (1.0, 22.4, 5.07), (0, 23.1, 5.07)], [(0, 1, 2)], '#7a4a34/0')
        raw([(-2.3, 23.0, 5.12), (2.3, 23.0, 5.12), (0, 26.0, 5.0), (-2.3, 23.0, 3.6), (2.3, 23.0, 3.6), (0, 26, 3.6)], [(0, 1, 2)], GOLD); raw([(-2.3, 23.0, 5.12), (2.3, 23.0, 5.12), (0, 26.0, 5.0), (-2.3, 23.0, 3.6), (2.3, 23.0, 3.6), (0, 26, 3.6)], [(0, 2, 5, 3), (1, 4, 5, 2)], CER[0]); raw([(-1.5, 23.2, 5.2), (1.5, 23.2, 5.2), (0, 25.1, 5.1)], [(0, 1, 2)], CER[3])
        for y0, z0, y1, z1, w in ((0, 21.4, 2.8, 17.6, 4.6), (2.8, 16.4, 6.4, 13.6, 3.8), (6.4, 11.6, 11.2, 8.2, 3.2), (11.2, 8.0, 15.6, 6.0, 2.6)):   # บันไดทางขึ้น
            Q((-w / 2, y0, z0), (w / 2, y0, z0), (w / 2, y1, z1), (-w / 2, y1, z1), W3)
            for i in range(4): t = (i + .5) / 4; Y, Z = y0 + (y1 - y0) * t, z0 + (z1 - z0) * t; Q((-w / 2, Y, Z + .05), (w / 2, Y, Z + .05), (w / 2, Y + .3, Z - .02), (-w / 2, Y + .3, Z - .02), W1)
            for sx in (-1, 1): X = sx * w / 2; raw([(X - .3, y0, z0 + .3), (X + .3, y0, z0 + .3), (X + .3, y0 + .9, z0), (X - .3, y0 + .9, z0), (X + .3, y1 + .9, z1), (X - .3, y1 + .9, z1), (X + .3, y1, z1), (X - .3, y1, z1)], [(0, 1, 2, 3), (3, 2, 4, 5), (1, 6, 4, 2), (7, 0, 3, 5)], W1)
def small(x, z):   # ปรางค์ทิศ
    tower(P12, [(6.4, 2.5, 0), (7.4, 2.5, W2), (7.4, 2.15, W3), (9.0, 1.95, W1), (9.0, 2.2, CER[0]), (9.5, 2.2, W1), (9.5, 1.6, W2), (12.2, 1.5, W1), (12.2, 1.9, W3), (12.8, 1.9, CER[2]), (12.8, 1.65, W2)], x, z); spire(x, cob(P12, 12.8, 1.65, 7.4, 4, x, z, False), z, .5)
    for N, U in SIDES: gem((x + N[0] * 1.62, 10.9, z + N[2] * 1.62), N, .5, '#7a4a34/0')
for sx in (-1, 1):
    for sz in (-1, 1): small(sx * 11.4, sz * 11.4)
def gable(z0, z1, hw, ye, yr, m, edge, up=.9, front=True):
    """หลังคาจั่วซ้อนชั้น กระเบื้องส้มขอบเขียว"""
    for s in (-1, 1):
        a, b, c, d = (s * hw, ye, z1), (s * hw, ye, z0), (0, yr, z0), (0, yr, z1); q = [a, b, c, d] if s > 0 else [b, a, d, c]; Q(*q, edge); l = lambda u, v, o=.05: (s * (hw * (1 - v)) + s * o, ye + (yr - ye) * v + o, z1 + (z0 - z1) * u); e = 1.1 / (z1 - z0); q = [l(e, .16), l(1 - e, .16), l(1 - e, .9), l(e, .9)]; Q(*(q if s > 0 else [q[1], q[0], q[3], q[2]]), m)
    if front:
        raw([(-hw + .5, ye + .15, z1 - .25), (hw - .5, ye + .15, z1 - .25), (0, yr - .3, z1 - .25)], [(0, 1, 2)], '#9c2a22/0'); raw([(-hw * .5, ye + .4, z1 - .2), (hw * .5, ye + .4, z1 - .2), (0, yr - (yr - ye) * .42, z1 - .2)], [(0, 1, 2)], GOLD)
        for s in (-1, 1): p = [(s * (hw + .15), ye - .1, z1 + .05), (0, yr + .15, z1 + .05), (0, yr - .4, z1 + .05), (s * (hw - .35), ye - .1, z1 + .05)]; Q(*(p if s > 0 else p[::-1]), GOLD); worm([(s * hw, ye, z1), (s * (hw + .45), ye + .15, z1), (s * (hw + .6), ye + .75, z1)], [.16, .14, .02], GOLD, 3, 1, 1)
        worm([(0, yr, z1 - .1), (0, yr + .9, z1 + .5), (0, yr + 1.5, z1 + .3), (0, yr + 2.3, z1 + .7)], [.2, .16, .11, .02], GOLD, 3, 1, 1)
new('viharn')   # วิหารหลังคาซ้อนสามชั้น หน้าจั่วหันลงแม่น้ำ
B(0, 0, 0, 12.4, 1.3, 25, W2, 'flrt'); B(0, 1.3, -.4, 8.4, 4.8, 20, W1, 'flr')
for i in range(6):
    for s in (-1, 1): z = -8.6 + i * 3.3; B(s * 4.25, 2.2, z, .14, 2.6, 1.3, '#b98a34/8', 'lrf'); C(s * 5.5, 1.3, z + 1.6, .3, 4.0, W1, 5, cap=False)
for x in (-5.5, -2.0, 2.0, 5.5): C(x, 1.3, 11.4, .34, 4.4 if abs(x) > 3 else 5.0, W1, 6, cap=False); C(x, 5.0 if abs(x) > 3 else 5.6, 11.4, .42, .4, GOLD, 6)
B(0, 1.3, 9.62, 1.9, 3.7, .1, '#a8342a/8', 'f'); [B(s * 2.7, 2.2, 9.62, 1.2, 2.4, .1, '#b98a34/8', 'f') for s in (-1, 1)]
for s in (-1, 1):
    p = [(s * 6.7, 5.0, 12.4), (s * 6.7, 5.0, -11), (s * 4.0, 6.9, -11), (s * 4.0, 6.9, 12.4)]; Q(*(p if s > 0 else [p[1], p[0], p[3], p[2]]), GRT); p = [(s * 6.35, 5.3, 11.5), (s * 6.35, 5.3, -10), (s * 4.2, 6.82, -10), (s * 4.2, 6.82, 11.5)]; Q(*(p if s > 0 else [p[1], p[0], p[3], p[2]]), ORN); raw([(s * 6.7, 5.0, 12.4), (s * 4.0, 6.9, 12.4), (s * 4.0, 5.0, 12.4)], [(0, 1, 2) if s > 0 else (2, 1, 0)], W1)
gable(-11.4, 12.7, 4.5, 6.5, 10.6, ORN, GRT); gable(-8.6, 9.4, 4.1, 8.0, 12.2, ORN, GRT); gable(-5.6, 6.0, 3.7, 9.5, 13.6, ORN, GRT)
new('sala')   # ศาลาท่าน้ำ
B(0, 0, 0, 4.8, .5, 4.8, W2, 'flrt'); [C(x, .5, z, .16, 2.7, W1, 4, cap=False) for x in (-1.9, 1.9) for z in (-1.9, 1.9)]
for y, w, h, t in ((3.1, 6.2, 1.2, .62), (4.1, 4.2, 1.3, .5), (5.2, 2.4, 1.5, .1)): B(0, y, 0, w, .16, w, GRT, 'flr'); B(0, y + .14, 0, w, h, w, ORN, 'flr', t)
C(0, 6.6, 0, .16, 2.0, GOLD, 4, .05, cap=False)

# ---------- ชิงช้าสวรรค์: ล้อหมุนรอบแกน z จุดหมุนอยู่ที่ 0 ----------
WR_, NC = 17.5, 16
BULB = ['#ff4f6a/2', '#ffd23f/2', '#46e0b4/2', '#5ab4ff/2']
new('wheel')
def pol(r, a, z): return (cos(a) * r, sin(a) * r, z)
for s in (-1, 1):
    for i in range(32): rod(pol(WR_, i / 32 * TAU, s * 1.0), pol(WR_, (i + 1) / 32 * TAU, s * 1.0), .2, WHITE, 3)
    for i in range(16): rod(pol(WR_ * .56, i / 16 * TAU, s * .9), pol(WR_ * .56, (i + 1) / 16 * TAU, s * .9), .12, '#e2e6f0/0', 3)
    for i in range(16): rod(pol(1.0, i / 16 * TAU, s * 1.25), pol(WR_, i / 16 * TAU, s * 1.0), .09, '#e2e6f0/0', 3)
for i in range(16): a = i / 16 * TAU; rod(pol(WR_, a, -1), pol(WR_, a, 1), .14, WHITE, 3); rod(pol(WR_, a, 1), pol(WR_ * .56, a + pi / 16, .9), .06, '#c4cad8/0', 3)
for i in range(16):   # หลอดไฟสี
    a = i / 16 * TAU
    for j, r in enumerate((.2, .34, .48, .64, .8)): x, y, z = pol(WR_ * r, a, 1.35 - r * .2); raw([(x - .4, y, z), (x, y - .4, z), (x + .4, y, z), (x, y + .4, z)], [(0, 1, 2, 3)], BULB[(i + j) % 4])
for i in range(32):   # วงไฟรอบล้อ
    a, b = (i + .06) / 32 * TAU, (i + .94) / 32 * TAU; raw([pol(WR_ - .42, a, 1.24), pol(WR_ + .42, a, 1.24), pol(WR_ + .42, b, 1.24), pol(WR_ - .42, b, 1.24)], [(0, 1, 2, 3)], BULB[i // 2 % 4])
C(0, 0, -1.6, 1.25, 3.2, '#e8455c/8', 10, axis='z'); raw([(cos(i / 10 * TAU) * (2.6 if i % 2 else 1.0), sin(i / 10 * TAU) * (2.6 if i % 2 else 1.0), 1.7) for i in range(10)], [tuple(range(10))], '#ffd23f/2')
new('cabin')   # กระเช้า แขวนจากจุดหมุน เกมย้อมสี
C(0, -2.75, 0, .8, 1.1, '#ffffff/9', 7, 1.4, cap=False); C(0, -1.72, 0, 1.0, .03, '#ffe9b0/2', 7); [rod((cos(a) * .98, -1.7, sin(a) * .98), (cos(a) * .98, -.75, sin(a) * .98), .07, WHITE, 3) for a in (.78, 2.87, 4.97)]; C(0, -.8, 0, 1.4, .66, '#ffffff/9', 7, .1, cap=False)
new('wheel_leg')   # ขาตั้งกับลานขึ้นชิงช้า พื้นอยู่ y 0 แกนล้ออยู่ y 20.8
for s in (-1, 1):
    for q in (-1, 1): rod((q * 9.2, 0, s * 4.2), (q * .5, 20.8, s * 2.1), .55, '#f4f5f8/8', 4, .38)
    rod((-5.6, 8.6, s * 3.3), (5.6, 8.6, s * 3.3), .24, '#f4f5f8/8', 4); C(0, 20.8, s * 2.1 - .5, .95, 1.0, '#ffd23f/8', 8, axis='z')
    for q in (-1, 1): [raw([(X - .28, Y, Z), (X, Y - .28, Z), (X + .28, Y, Z), (X, Y + .28, Z)], [(0, 1, 2, 3)], BULB[i % 4]) for i, (X, Y, Z) in enumerate((q * (9.2 - 8.7 * t), 20.8 * t, 4.2 - 2.1 * t + .6) for t in (.08, .2, .32, .44, .56, .68, .8, .92))] if s > 0 else None
B(0, -2.6, 0, 26, 3.3, 13, '#d4cdbd/0', 'flrt'); B(0, .7, 1, 9, 1.1, 5, '#e8455c/0', 'flrt')
for x, m in ((-10.6, '#5ab4ff/0'), (10.6, '#ffd23f/0')): B(x, .7, 3.4, 3.4, 2.6, 2.8, WHITE, 'flr'); B(x, 1.6, 4.85, 2.4, 1.1, .06, AMBER, 'f'); B(x, 3.3, 3.4, 4.2, 1.5, 3.6, m, 'flr', .1); C(x, 4.8, 3.4, .05, 1.4, GOLD, 3, cap=False)
for i in range(9): x = -12 + i * 3; C(x, .7, 6.3, .07, 1.1, WHITE, 3, cap=False)
B(0, 1.6, 6.3, 24, .1, .1, WHITE, 'ft')

# ---------- เรือ: หัวเรือไปทาง +x ผิวน้ำอยู่ที่ y 0  เกมย้อมสีลายด้วยผิว 5 ----------
FOAM, WOOD, WOOD2, WOOD3, SKIN = '#cfe5e0/0', '#9a6236/0', '#74452a/0', '#b98450/0', '#c98e62/0'
def hull(st, rows, lip=None):
    """ลำเรือ st = [(x, ครึ่งกว้างใต้น้ำ, ครึ่งกว้างกราบ, y ล่าง, y กราบ)] จากท้ายไปหัว  rows = [(จากสัดส่วน, ถึง, สี)]"""
    p = lambda q, t, s: (q[0], q[3] + (q[4] - q[3]) * t, s * (q[1] + (q[2] - q[1]) * t ** .7))
    for t0, t1, m in rows:
        for s in (1, -1): sheet([[p(q, t, s) for q in (st if s > 0 else st[::-1])] for t in (t0, t1)], m)
        a = st[0]; Q(p(a, t0, -1), p(a, t0, 1), p(a, t1, 1), p(a, t1, -1), m)
    if lip:
        for s in (1, -1): r = [[(q[0], q[4] + .02, s * max(0, q[2] - d)) for q in st] for d in (.0, .16)]; sheet(r if s > 0 else r[::-1], lip)
def deck(st, y, m, inset=.05): sheet([[(q[0], y if y is not None else q[4] - .05, s * max(0, q[2] - inset)) for q in st] for s in (1, -1)], m)
def dude(x, y, z, m, yaw=0, h=.62, hat=None):
    """ผู้โดยสารไกลๆ: ลำตัวกับหัว"""
    with at(x, y, z, yaw=yaw): B(0, 0, 0, .34, h, .46, m, 'fblr', .8); B(0, h, 0, .27, .3, .25, SKIN, 'fblr'); B(-.03, h + .2, 0, .3, .13, .29, hat or '#2a2226/0', 'fblrt')
def tyre(x, y, z, r=.38, yaw=0, n=9):
    """ยางกันกระแทก แขวนหันไปทาง +z"""
    with at(x, y, z, yaw=yaw):
        a = [i / n * TAU for i in range(n)]; raw([(cos(t) * r * k, sin(t) * r * k, d) for k, d in ((1, 0), (1, .2), (.52, .24)) for t in a], [(j * n + i, j * n + (i + 1) % n, j * n + n + (i + 1) % n, j * n + n + i) for j in (0, 1) for i in range(n)], '#23242b/0'); raw([(cos(t) * r * .52, sin(t) * r * .52, .06) for t in a], [tuple(range(n))], '#4a4c58/0')
new('ferry')   # เรือโดยสาร ยาว 20
FH = [(-10, 1.55, 1.75, -.4, 1.0), (-6, 1.95, 2.1, -.4, .95), (3, 1.9, 2.1, -.4, 1.0), (7, 1.15, 1.7, -.4, 1.25), (9.3, .35, .95, -.4, 1.6), (10.4, .02, .12, -.2, 1.85)]
hull(FH, [(0, .42, '#a8352c/0'), (.42, .8, WHITE), (.8, 1, '#ffffff/5')], WHITE); deck(FH, None, '#8d6a4a/0', .16)
for s in (1, -1):
    B(-1.6, 1.0, s * 1.85, 13.6, .62, .1, WHITE, 'fbt'); B(-1.6, 1.34, s * 1.91, 13.6, .14, .02, '#ffffff/5', 'f' if s > 0 else 'b')
    for i in range(6): B(-8.3 + i * 2.69, 1.6, s * 1.85, .13, 1.15, .1, WHITE, 'fblr')
with at(-1.5, 2.75, 0): sheet([[(x, 0, 2.2), ] for x in (0,)] and [[(-7.3, 0, 2.25), (7.6, 0, 2.25)], [(-7.3, .3, 1.7), (7.6, .3, 1.7)], [(-7.3, .42, 0), (7.6, .42, 0)], [(-7.3, .3, -1.7), (7.6, .3, -1.7)], [(-7.3, 0, -2.25), (7.6, 0, -2.25)]], '#ffffff/5', smooth=True); Q((-7.3, 0, 2.25), (-7.3, 0, -2.25), (7.6, 0, -2.25), (7.6, 0, 2.25), '#dfe4ea/0'); [raw([(X, 0, 2.25), (X, .3, 1.7), (X, .42, 0), (X, .3, -1.7), (X, 0, -2.25)], [(4, 3, 2, 1, 0) if X > 0 else (0, 1, 2, 3, 4)], WHITE) for X in (-7.3, 7.6)]
B(5.3, 1.05, 0, 1.5, 1.05, 2.5, WHITE, 'fblr'); B(5.3, 2.1, 0, 1.5, .72, 2.5, '#28303f/10', 'fblr'); B(5.4, 2.8, 0, 2.3, .14, 3.0, WHITE, 'fblrt'); B(6.2, 2.98, 0, .3, .2, .5, '#ffe9b0/4', 'fblrt'); rod((4.7, 2.9, 0), (4.7, 4.5, 0), .05, WHITE, 3)
for i in range(6): X = -7.6 + i * 1.92; B(X - .5, 1.0, 0, .12, .8, 3.2, '#c98a4a/0', 'lrt')
for x, z, m in ((-7.4, .9, '#f25c7a/0'), (-7.3, -.7, '#ffc94a/0'), (-5.5, 1.0, '#5aa9e8/0'), (-5.4, -1.1, '#f4f5f8/0'), (-3.5, .2, '#3aa58f/0'), (-1.7, 1.1, '#e06a3a/0'), (-1.5, -.8, '#5aa9e8/0'), (.4, .8, '#ffc94a/0'), (.5, -1.0, '#f25c7a/0'), (2.3, .1, '#f4f5f8/0')): dude(x, 1.25, z, m)
dude(5.3, 1.75, .2, '#2f4bd8/0'); [rod((-9.6, 1.0, z), (-9.6, 1.85, z), .04, WHITE, 3) for z in (-1.5, 0, 1.5)]; B(-9.6, 1.85, 0, .08, .07, 3.1, WHITE, 'fblrt'); rod((-9.8, 1.0, 0), (-9.8, 3.2, 0), .035, WHITE, 3); Q((-9.8, 2.5, 0), (-10.9, 2.45, .15), (-10.9, 3.1, .15), (-9.8, 3.15, 0), '#f2762e/0', True)
def wake(L, w, bow, tail=9):
    """ฟองน้ำ: คลื่นหัวเรือ ข้างลำ และรอยท้าย วางบนผิวน้ำ"""
    for s in (1, -1): r = [[(bow, .05, s * .1), (bow - L * .22, .05, s * (w + .35)), (bow - L * .6, .05, s * (w + 1.0))], [(bow - .3, .05, 0), (bow - L * .26, .05, s * (w - .15)), (bow - L * .56, .05, s * (w + .62))]]; sheet(r if s > 0 else r[::-1], FOAM)
    x = bow - L; sheet([[(x - tail, .04, .15), (x - tail * .45, .045, w * .75), (x + .4, .05, w * .7)], [(x - tail, .04, -.15), (x - tail * .45, .045, -w * .75), (x + .4, .05, -w * .7)]], FOAM)
new('ferry_w'); wake(20.4, 1.9, 10.5)
new('barge')   # เรือกระแชงบรรทุกของ ยาว 18
BH = [(-9, 1.7, 2.1, -.3, 1.5), (-7.4, 2.5, 2.75, -.4, 1.15), (0, 2.75, 2.95, -.4, .95), (6.6, 2.45, 2.75, -.4, 1.25), (9, 1.2, 1.7, -.2, 1.9)]
hull(BH, [(0, .55, WOOD2), (.55, .82, WOOD), (.82, 1, '#ffffff/5')], '#d8b483/0'); deck(BH, None, WOOD, .16); q = BH[-1]; Q((9, -.2, 1.2), (9, -.2, -1.2), (9, 1.9, -1.7), (9, 1.9, 1.7), WOOD2)
A = [(cos(a) * 2.35, 1.05 + sin(a) * 1.75) for a in (0, .42, .95, pi / 2, pi - .95, pi - .42, pi)]; sheet([[(x, y, z) for x in (-4.6, 6.4)] for z, y in A], '#4f7f63/0', smooth=True); raw([(6.4, y, z) for z, y in A], [tuple(range(7))[::-1]], '#3f6a52/0'); raw([(-4.6, y, z) for z, y in A], [tuple(range(7))], '#3f6a52/0')
for x in (-2.4, .9, 4.2): sheet([[(x + d, y * 1.015, z * 1.015) for d in (-.1, .1)] for z, y in A], '#d8c9a0/0')
B(-6.6, 1.1, 0, 2.6, 1.7, 3.4, '#5aa9a0/0', 'fblr'); B(-6.6, 2.8, 0, 3.2, .16, 4.0, '#c96a48/0', 'fblrtu'); [B(-6.6, 1.75, s * 1.71, .9, .7, .03, AMBER, 'f' if s > 0 else 'b') for s in (1, -1)]; B(-5.28, 1.2, .5, .04, 1.4, .8, WOOD2, 'r')
rod((-8.6, 1.5, 0), (-8.6, 3.0, 0), .04, WHITE, 3); rod((-8.6, 2.9, 0), (-8.0, 2.8, 1.2), .02, WHITE, 3)
new('barge_w'); wake(18, 2.6, 9.3, 5)
new('tug')   # เรือโยง ยาว 9
TH = [(-4.4, 1.15, 1.35, -.3, .85), (-2.4, 1.5, 1.65, -.4, .8), (1.4, 1.4, 1.65, -.4, 1.05), (3.6, .6, 1.05, -.3, 1.5), (4.7, .02, .14, 0, 1.95)]
hull(TH, [(0, .45, '#8f2f28/0'), (.45, .8, '#2b5a86/0'), (.8, 1, WHITE)], '#e0b070/0'); deck(TH, None, WOOD3, .14)
B(.2, .85, 0, 3.7, 1.65, 2.1, WHITE, 'fblr'); B(.2, 2.5, 0, 4.3, .12, 2.6, '#f07a3c/0', 'fblrtu'); B(.9, 2.62, 0, 1.9, 1.35, 1.75, WHITE, 'fblr'); B(.9, 3.15, 0, 1.94, .6, 1.79, '#28303f/10', 'fblr'); B(.95, 3.97, 0, 2.4, .12, 2.2, '#f07a3c/0', 'fblrtu'); C(-1.3, 2.6, 0, .3, 1.35, '#2a2d3a/0', 7); C(-1.3, 3.4, 0, .32, .25, '#f2b230/0', 7, cap=False)
for s in (1, -1):
    for x in (-.8, .6): B(x, 1.4, s * 1.06, .8, .6, .03, AMBER, 'f' if s > 0 else 'b')
    for x in (-2.6, -.9, .8): tyre(x, .62, s * 1.6, .36, 0 if s > 0 else pi, 7)
rod((1.2, 4.0, 0), (1.2, 5.1, 0), .04, WHITE, 3); S(1.2, 5.15, 0, .2, .2, .2, '#ff4f4f/4', 4, 3); C(-3.4, .8, 0, .22, .6, '#2a2d3a/0', 6); dude(-2.6, .82, .5, '#f07a4a/0', h=.8); rod((-3.4, 1.3, 0), (-9.6, 1.5, 0), .05, '#d8c9a0/0', 3)
new('tug_w'); wake(9.2, 1.5, 4.9, 5)
new('longtail')   # เรือหางยาว ยาว 12
LH = [(-5.2, .5, .72, -.18, .55), (-3.4, .66, .84, -.25, .5), (.6, .66, .85, -.25, .55), (3.2, .4, .66, -.2, .82), (4.9, .14, .36, .05, 1.45), (6.1, .02, .07, .85, 2.3)]
hull(LH, [(0, .5, WOOD2), (.5, .82, WOOD), (.82, 1, '#ffffff/5')], WOOD3); deck(LH, .22, WOOD3, .1)
for i in range(5): B(-2.4 + i * 1.15, .3, 0, .3, .26, 1.3, '#ffffff/5' if i % 2 else WOOD3, 'lrt')
A = [(cos(a) * .92, 1.95 + sin(a) * .34) for a in (0, .7, pi / 2, pi - .7, pi)]
for i in range(6): sheet([[(x, y, z) for x in (-3.0 + i * .95, -3.0 + (i + 1) * .95)] for z, y in A], '#ffffff/5' if i % 2 else WHITE, smooth=True)
sheet([[(x, y - .03, z) for x in (-3.0, 2.7)] for z, y in A[::-1]], '#e9dcc0/0'); [rod((x, .5, s * .8), (x, 1.96, s * .9), .035, STEEL, 3) for x in (-2.9, -.2, 2.6) for s in (1, -1)]
for i, m in enumerate(('#ff4f7a/0', '#ffd23f/0', '#46c48a/0')): x = 5.05 + i * .2; t = .32 - i * .07; C(x - .12, 1.42 + i * .2, 0, t, .2, m, 6, .9, axis='x', bot=True)   # ผ้าสามสีหัวเรือ
rod((5.35, 1.55, .16), (5.2, .95, .26), .05, '#ff4f7a/0', 3); rod((5.3, 1.55, -.16), (5.1, 1.0, -.24), .05, '#ffd23f/0', 3)
B(-4.7, 1.0, 0, .75, .45, .5, '#3f7a55/8', 'fblrtu'); C(-4.85, 1.45, 0, .17, .2, '#c3c9d6/8', 6); rod((-4.6, .5, 0), (-4.6, 1.0, 0), .08, STEEL, 4); rod((-5.0, 1.2, 0), (-9.6, -.1, 0), .05, STEEL, 4); rod((-4.4, 1.25, 0), (-3.5, 1.35, .1), .04, STEEL, 3); C(-9.7, -.1, 0, .22, .1, STEEL, 5, axis='x')
with at(-3.7, .45, 0): B(0, 0, 0, .34, .5, .4, '#39405c/0', 'fblr'); B(0, .5, 0, .36, .62, .5, '#3f7fd6/0', 'fblrt', .9); B(0, 1.14, 0, .25, .28, .24, SKIN, 'fblr'); C(0, 1.36, 0, .4, .24, '#e0c080/0', 7, .1); rod((.1, .98, .2), (.35, .85, .1), .06, '#3f7fd6/0', 3)
dude(-1.0, .55, .25, '#f25c7a/0'); dude(1.3, .55, -.2, '#ffc94a/0'); dude(1.25, .55, .35, '#f4f5f8/0')
new('longtail_w'); wake(11, .8, 4.6, 7)

# ---------- ท่าน้ำ: ขอบตลิ่งอยู่ที่ z 0 น้ำอยู่ทาง +z ผิวน้ำ y -1.5  พื้นยกสูงกว่าราวริมน้ำของเมืองที่พาดผ่าน ----------
DY = 1.26
def planks(x0, x1, z0, z1, y, n, a=WOOD3, b=WOOD):
    """พื้นกระดานเรียงตามแกน x"""
    w = (x1 - x0) / n
    for i in range(n): Q((x0 + i * w, y, z1), (x0 + (i + 1) * w - .02, y, z1), (x0 + (i + 1) * w - .02, y, z0), (x0 + i * w, y, z0), a if i % 2 else b)
def rail(a, b, n, m=WHITE, h=.95, y=DY):
    """ราวไม้ จาก a ถึง b (x, z) มี n ช่อง"""
    A, Bv = Vector((a[0], y, a[1])), Vector((b[0], y, b[1]))
    for i in range(n + 1): p = A.lerp(Bv, i / n); rod(p, p + Vector((0, h, 0)), .06, m, 4)
    for q in (.5, h - .03): rod(A + Vector((0, q, 0)), Bv + Vector((0, q, 0)), .045, m, 4)
def steps(x, z0, w, y, n, d=.32, m=WOOD3):
    """บันไดขึ้นจากพื้น 0 ถึง y ปลายบนอยู่ที่ z0 ลาดลงไปทาง -z"""
    for i in range(n): h = y * (n - i) / (n + 1); z = z0 - d * i; B(x, h - .1, z - d / 2, w, .1, d + .04, m if i % 2 else WOOD, 'btlr'); Q((x + w / 2, 0, z - d), (x - w / 2, 0, z - d), (x - w / 2, h, z - d), (x + w / 2, h, z - d), WOOD2)
    for s in (1, -1): slab([(-.0, 0), (d * n, 0), (d * n, .16), (0, y)], 0, .08, WHITE) if False else raw([(x + s * w / 2, 0, z0), (x + s * w / 2, 0, z0 - d * n - .1), (x + s * w / 2, y / (n + 1) + .12, z0 - d * n - .1), (x + s * w / 2, y + .12, z0)], [(0, 1, 2, 3), (3, 2, 1, 0)], WHITE); rod((x + s * w / 2, y / (n + 1), z0 - d * n), (x + s * w / 2, y / (n + 1) + .95, z0 - d * n), .06, WHITE, 4); rod((x + s * w / 2, y / (n + 1) + .92, z0 - d * n), (x + s * w / 2, y + .92, z0), .045, WHITE, 4)
def ring_buoy(x, y, z, r=.42):
    n = 12
    for i in range(n): a, b = i / n * TAU, (i + 1) / n * TAU; raw([(x + cos(t) * r * k, y + sin(t) * r * k, z + d) for t, k, d in ((a, .56, .03), (a, .8, .12), (a, 1, .03), (b, .56, .03), (b, .8, .12), (b, 1, .03))], [(1, 0, 3, 4), (2, 1, 4, 5)], '#f2762e/0' if i // 1 % 3 else WHITE)
new('pier_canal')   # ท่าเรือคลองใส
PX, PZ0, PZ1 = 4.7, -2.95, 1.55
planks(-PX, PX, PZ0, PZ1, DY, 17); B(0, DY - .34, (PZ0 + PZ1) / 2, PX * 2 + .1, .33, PZ1 - PZ0 + .1, WHITE, 'fblr'); B(0, -.1, PZ0 + .12, PX * 2 - .2, DY - .24, .1, '#3f8f86/0', 'b')
for x in (-4.4, -1.5, 1.5, 4.4): B(x, -2.4, 1.3, .3, DY + 2.1, .3, WOOD2, 'fblr')
for s in (1, -1): Q((s * (PX - .1), -.1, PZ0 + .1) if s < 0 else (s * (PX - .1), -.1, .1), (s * (PX - .1), -.1, .1) if s < 0 else (s * (PX - .1), -.1, PZ0 + .1), (s * (PX - .1), DY - .3, .1) if s < 0 else (s * (PX - .1), DY - .3, PZ0 + .1), (s * (PX - .1), DY - .3, PZ0 + .1) if s < 0 else (s * (PX - .1), DY - .3, .1), '#3f8f86/0')
steps(0, PZ0, 3.0, DY, 5)
for x in (-4.45, 4.45):
    for z in (-2.7, 1.3): B(x, DY, z, .22, 2.75, .22, WHITE, 'fblr'); B(x, DY, z, .34, .4, .34, '#3f8f86/0', 'fblrt')
for z in (-2.7, 1.3): B(1.7 if z < 0 else 1.35, DY, z, .2, 2.75, .2, WHITE, 'fblr'); B(-1.7 if z < 0 else -1.35, DY, z, .2, 2.75, .2, WHITE, 'fblr')
B(0, DY + 2.7, -2.7, 9.4, .2, .16, WHITE, 'fbu'); B(0, DY + 2.7, 1.3, 9.4, .2, .16, WHITE, 'fbu'); EY = DY + 2.72
RX, RZ, RC, HR = 5.5, 3.05, -.7, 1.75   # หลังคาปั้นหยา ลอนเมทัลชีท
for s in (1, -1):
    n = 14; X = [RX * (i / n * 2 - 1) for i in range(n + 1)]
    with at(0, EY, RC, mz=s < 0): sheet([[(x * (1 if t == 0 else (RX - 2.0) / RX), t * HR + (.07 if i % 2 else 0), RZ * (1 - t) + .02) for i, x in enumerate(X)] for t in (0, 1)], '#2f9a8c/8'); sheet([[(x, -.17, RZ + .03) for x in (-RX, RX)], [(x, .06, RZ + .03) for x in (-RX, RX)]], WHITE)
    with at(0, EY, RC, mx=s < 0): raw([(RX, 0, RZ), (RX, 0, -RZ), (RX - 2.0, HR, 0)], [(0, 1, 2)], '#278577/8'); Q((RX + .02, -.17, RZ), (RX + .02, -.17, -RZ), (RX + .02, .06, -RZ), (RX + .02, .06, RZ), WHITE); rod((RX, .04, RZ), (RX - 2, HR + .05, 0), .1, WHITE, 4); rod((RX, .04, -RZ), (RX - 2, HR + .05, 0), .1, WHITE, 4)
    for i in range(18): x = -RX + (i + .5) * RX / 9; z = RC + s * (RZ + .03); a, b, c = (x - .3, EY - .16, z), (x + .3, EY - .16, z), (x, EY - .44, z); raw([a, c, b] if s > 0 else [a, b, c], [(0, 1, 2)], WHITE)   # ไม้ฉลุชายคา
B(0, EY + HR - .04, RC, 7.1, .2, .26, WHITE, 'fbtlr'); Q((-RX, EY, RC - RZ), (RX, EY, RC - RZ), (RX, EY, RC + RZ), (-RX, EY, RC + RZ), '#e9e2d3/0')
B(0, EY + .08, RC - RZ + .12, 5.5, .98, .12, '#1f4f8a/0', 'fblrt'); B(0, EY + .08, RC + RZ - .12, 5.5, .98, .12, '#1f4f8a/0', 'fblrt'); [rod((x, EY + .4, RC + s * (RZ - .2)), (x, EY + .9, RC + s * (RZ - 1.6)), .05, WHITE, 3) for x in (-2, 2) for s in (1, -1)]
for a, b, n in (((-4.45, -2.7), (-1.7, -2.7), 2), ((1.7, -2.7), (4.45, -2.7), 2), ((-4.45, -2.7), (-4.45, 1.3), 3), ((4.45, -2.7), (4.45, 1.3), 3), ((-4.45, 1.3), (-1.35, 1.3), 2)): rail(a, b, n)
for x0, x1 in ((-4.1, -1.9), (1.9, 4.1)): B((x0 + x1) / 2, DY + .4, -2.2, x1 - x0, .09, .5, WOOD3, 'fblrtu'); B((x0 + x1) / 2, DY + .75, -2.5, x1 - x0, .35, .07, WOOD3, 'fbt'); [B(x, DY, -2.2, .1, .4, .44, WHITE, 'fblr') for x in (x0 + .2, x1 - .2)]
ring_buoy(-1.7, DY + 1.35, -2.82); 
with at(-1.7, 0, -2.6, yaw=pi): ring_buoy(0, DY + 1.35, 0.22)
ring_buoy(4.45, DY + 1.3, 1.44, .4); [tyre(x, .35, 1.6, .4) for x in (-3.9, -2.4, 3.6)]
B(0, EY - .16, RC, .9, .12, .3, '#ffe9b0/2', 'fblru')
for i in range(5): B(1.35 + .1, DY - .5 - i * .42, 1.75 + i * .02, .01, .01, .01, WOOD, '')
for i in range(5): h = DY - .42 * (i + 1); B(2.0 + i * .34, h - .08, 2.15, .42, .08, 1.05, WOOD3 if i % 2 else WOOD, 'fblrt')   # บันไดลงโป๊ะ
Q((1.7, DY, 2.68), (3.75, DY - 2.2, 2.68), (3.75, DY - 1.95, 2.68), (1.7, DY + .02, 2.68), WHITE, True)
B(-.4, -1.62, 2.35, 8.2, .52, 1.45, '#d6d0c0/0', 'fblr'); planks(-4.5, 3.7, 1.63, 3.07, -1.1, 9); B(-.4, -1.22, 3.08, 8.2, .12, .05, '#ffc94a/0', 'f'); [tyre(x, -1.2, 3.05, .3) for x in (-3.6, -1.2, 1.2)]
new('pier_river')   # ท่าโป๊ะริมแม่น้ำ
planks(-1.7, 1.7, -2.6, 1.4, DY, 6); B(0, DY - .3, -.6, 3.5, .29, 4.1, WHITE, 'fblr'); B(0, -.1, -2.5, 3.2, DY - .2, .1, '#3f78b8/0', 'b'); [Q((s * 1.6, -.1, -2.5), (s * 1.6, -.1, 0), (s * 1.6, DY - .3, 0), (s * 1.6, DY - .3, -2.5), '#3f78b8/0', True) for s in (1, -1)]; steps(0, -2.6, 2.6, DY, 5)
for x in (-1.6, 1.6): B(x, -3, 1.1, .28, DY + 2.7, .28, WOOD2, 'fblr'); B(x, DY, -2.45, .2, 2.55, .2, WHITE, 'fblr')
B(0, DY + 2.5, -2.45, 5.0, .9, .14, '#1f4f8a/0', 'fblrtu'); [B(x, DY + 2.5, -2.45, .1, .9, .2, WHITE, 'fblrt') for x in (-2.5, 2.5)]
rail((-1.6, -2.45), (-1.6, 1.2), 3); rail((1.6, -2.45), (1.6, 1.2), 3)
G0, G1 = Vector((0, DY, 1.3)), Vector((0, -.62, 9.6))   # สะพานลูกคลื่นลงโป๊ะ
for i in range(9): a, b = G0.lerp(G1, i / 9), G0.lerp(G1, (i + 1) / 9); Q((-1.15, a.y, a.z), (-1.15, b.y, b.z), (1.15, b.y, b.z), (1.15, a.y, a.z), '#a9b2c2/0' if i % 2 else '#97a1b3/0')
for s in (1, -1):
    for y0, r in ((-.12, .1), (.95, .06), (.45, .035)): rod((s * 1.18, G0.y + y0, G0.z), (s * 1.18, G1.y + y0, G1.z), r, '#3f78b8/0', 4)
    for i in range(7): p = G0.lerp(G1, i / 6); rod((s * 1.18, p.y - .1, p.z), (s * 1.18, p.y + .95, p.z), .04, '#3f78b8/0', 3)
B(0, -1.75, 12.6, 14, 1.05, 6.4, '#5f6b7c/0', 'fblr'); planks(-7, 7, 9.4, 15.8, -.7, 14); B(0, -.95, 12.6, 14.1, .24, 6.5, '#ffc94a/0', 'fblr')
for i in range(-6, 7, 2): B(i, -.95, 15.86, .9, .24, .02, DARK, 'f'); 
for x in (-7.2, 7.2):
    for z in (10.2, 15.0): C(x, -3, z, .3, 5.4, WOOD2, 7, cap=False); C(x, 2.4, z, .36, .35, WHITE, 7, .4)
for a, b, n in (((-6.8, 9.6), (-1.4, 9.6), 3), ((1.4, 9.6), (6.8, 9.6), 3), ((-6.8, 9.6), (-6.8, 15.6), 3), ((6.8, 9.6), (6.8, 15.6), 3), ((-6.8, 15.6), (-3.6, 15.6), 2), ((3.6, 15.6), (6.8, 15.6), 2)): rail(a, b, n, y=-.7)
for x in (-6.4, 6.4): rod((x, -.7, 9.9), (x, 2.7, 9.9), .07, WHITE, 5); S(x, 2.9, 9.9, .46, .46, .46, '#ffe9b0/2', 7, 4)
[tyre(x, -1.05, 15.8, .42, 0, 8) for x in (-5.1, -1.7, 1.7, 5.1)]; ring_buoy(-5.1, -.05, 9.66); B(4.6, -.7, 13.6, 2.4, .42, .5, WOOD3, 'fblrt'); B(-4.6, -.7, 13.6, 2.4, .42, .5, WOOD3, 'fblrt')

# ---------- ลานคอนเสิร์ต: เวทีหน้าเข้าหาคนดู (+z) ----------
def truss(a, b, w, m, step=1.0, faces=(0, 1, 2, 3)):
    """โครงถัก: ท่อมุมสี่เส้นกับลายซิกแซก"""
    a, b = Vector(a), Vector(b); L = (b - a).length; t = (b - a).normalized(); u = t.cross(Vector((0, 0, 1)) if abs(t.z) < .9 else Vector((0, 1, 0))).normalized(); v = t.cross(u); K = [(1, 1), (1, -1), (-1, -1), (-1, 1)]; p = lambda i, s: a + t * s + (u * K[i % 4][0] + v * K[i % 4][1]) * w / 2; n = max(2, round(L / step))
    for i in range(4): rod(p(i, 0), p(i, L), w * .1, m, 3)
    for i in faces:
        N = (u * (K[i][0] + K[(i + 1) % 4][0]) + v * (K[i][1] + K[(i + 1) % 4][1])).normalized()
        for k in range(n): c, d = p(i + k % 2, L * k / n), p(i + (k + 1) % 2, L * (k + 1) / n); q = (d - c).normalized().cross(N) * w * .06; Q(c - q, c + q, d + q, d - q, m)
new('stage')
MET = '#aeb4c2/0'
B(0, 0, 0, 14, 1.3, 8.4, '#2c3044/0', 'fblr'); Q((-7, 1.3, 4.2), (7, 1.3, 4.2), (7, 1.3, -4.2), (-7, 1.3, -4.2), '#4a4f68/0'); B(0, 1.1, 4.22, 14, .14, .05, '#ff4f9a/4', 'ft')
for i in range(7): x = -6 + i * 2; raw([(x - .86, .12, 4.23), (x + .86, .12, 4.23), (x + .86, 1.0, 4.23), (x - .86, 1.0, 4.23)], [(0, 1, 2, 3)], ('#f25c7a/0', '#ffc94a/0', '#3fb8a8/0', '#5a7af0/0')[i % 4]); raw([(x - .86, .12, 4.24), (x + .3, .12, 4.24), (x - .86, 1.0, 4.24)], [(0, 1, 2)], WHITE)
for s in (1, -1):
    for i in range(4): B(s * (7.3 + i * .34), 0, 2.2, .36, 1.12 - i * .28, 1.6, '#4a4f68/0', 'fbt' + ('r' if s > 0 else 'l'))
    for z in (3.9, -3.9): truss((s * 7.35, 0, z), (s * 7.35, 8.5, z), .5, MET, 1.06); B(s * 7.35, 0, z, 1.1, .16, 1.1, '#4a4c58/0', 'fblrt')
    truss((s * 7.35, 8.5, -3.9), (s * 7.35, 8.5, 3.9), .46, MET, 1.1, (0, 1, 2, 3)); Q((s * 7.05, 1.3, -3.7), (s * 7.05, 1.3, 3.4), (s * 7.05, 8.2, 3.4), (s * 7.05, 8.2, -3.7), '#23263a/0', True)
truss((-7.6, 8.5, 3.9), (7.6, 8.5, 3.9), .56, MET, 1.08); truss((-7.6, 8.5, -3.9), (7.6, 8.5, -3.9), .5, MET, 1.3, (0, 2)); truss((-7.1, 7.3, .4), (7.1, 7.3, .4), .36, MET, 1.2, (0, 3))
CV = [(-4.9, 8.85), (-2.6, 9.75), (0, 10.05), (2.8, 9.75), (5.3, 8.85)]   # หลังคาผ้าใบโค้ง ปลายยื่นไปหน้า
sheet([[(x, y, z) for x in (-8.2, -2.75, 2.75, 8.2)] for z, y in CV[::-1]], '#3a3f8f/0', smooth=True); sheet([[(x, y - .04, z) for x in (-8.2, 8.2)] for z, y in CV], '#23263a/0', smooth=True)
for s in (1, -1): raw([(s * 8.2, y, z) for z, y in CV], [(4, 3, 2, 1, 0) if s < 0 else (0, 1, 2, 3, 4)], '#4a50b0/0'); sheet([[(s * (4.4 + d), y + .03, z) for d in ((-.35, .35))] for z, y in CV[::-1]], '#ff6f9a/0', smooth=True)
Q((-8.2, 8.5, 5.32), (8.2, 8.5, 5.32), (8.2, 8.95, 5.32), (-8.2, 8.95, 5.32), '#ff6f9a/0')
B(0, 1.3, -3.6, 14, 7.0, .16, '#1b1d2c/0', 'f'); B(0, 2.55, -3.44, 9.7, 5.1, .2, '#2c3044/0', 'flrtu')   # ฉากหลังกับกรอบจอ 9.3 x 4.7
for s in (1, -1):   # ป้ายข้างจอ ลายผลมะม่วงแบบเรขาคณิต
    X = s * 5.85; Q((X - .8, 2.55, -3.4), (X + .8, 2.55, -3.4), (X + .8, 7.65, -3.4), (X - .8, 7.65, -3.4), '#ffc94a/2' if s < 0 else '#ff6f9a/2')
    for i in range(3): y = 3.5 + i * 1.6; raw([(X + cos(a) * .52 * (1 + .25 * cos(a - .9)), y + sin(a) * .6, -3.38) for a in (j / 9 * TAU for j in range(9))], [tuple(range(9))], '#ff8f2e/2' if s < 0 else '#ffd23f/2'); raw([(X + .1, y + .55, -3.37), (X + .62, y + .72, -3.37), (X + .3, y + .86, -3.37)], [(0, 1, 2)], '#3fb87a/2')
COL = ['#ff4f9a/2', '#ffd23f/2', '#46e0d0/2', '#8a7aff/2']
for z, y, n in ((4.15, 8.05, 8), (.55, 6.95, 7)):
    for i in range(n):
        x = -6.2 + i * 12.4 / (n - 1)
        with at(x, y, z, pitch=.7 if z > 1 else .95): C(0, 0, -.2, .17, .42, '#1e2029/0', 5, 1.15, False, 'z'); C(0, 0, .2, .2, .02, COL[i % 4], 6, axis='z')
B(0, 1.3, -1.7, 3.2, .4, 2.4, '#6a4a8a/0', 'flrt'); C(0, 2.12, -.95, .46, .5, '#e8455c/8', 9, axis='z'); C(0, 2.12, -.44, .42, .02, WHITE, 9, axis='z'); [C(x, 2.45, z, .27, .28, '#e8455c/8', 7) for x, z in ((-.42, -1.2), (.42, -1.2), (-.95, -1.7))]; [C(x, y, z, .5, .04, '#f2b230/8', 8, .3) for x, y, z in ((-1.05, 3.1, -1.2), (1.05, 3.2, -1.3))]; [rod((x, 1.7, z), (x, y, z), .025, MET, 3) for x, y, z in ((-1.05, 3.1, -1.2), (1.05, 3.2, -1.3))]
for x, w, h in ((-3.7, 1.5, 1.5), (3.7, 1.5, 1.5), (-5.5, 1.3, 1.0), (5.5, 1.3, 1.0)): B(x, 1.3, -1.9, w, h, .7, '#1e2029/0', 'flrt'); B(x, 1.42, -1.54, w - .2, h - .4, .02, '#5a4a3a/0', 'f'); B(x, 1.3 + h - .22, -1.54, w - .2, .1, .02, '#e8e2d0/0', 'f')
for x, z in ((0, 2.6), (-3.2, 2.2), (3.2, 2.2)): C(x, 1.3, z, .3, .05, DARK, 7); rod((x, 1.3, z), (x, 2.85, z), .03, MET, 3); rod((x, 2.8, z), (x, 2.95, z + .4), .025, MET, 3); S(x, 2.97, z + .46, .15, .15, .22, '#1e2029/0', 5, 3); B(x, 1.31, z + .85, .8, .32, .5, '#1e2029/0', 'fblrt', 1, .4)
new('speaker')   # หอลำโพง
B(0, 0, 0, 2.4, .3, 1.8, '#4a4c58/0', 'fblrt'); truss((0, .3, -.5), (0, 8.2, -.5), .6, MET, 1.13); truss((0, 8.0, -.8), (0, 8.0, 1.3), .4, MET, .9)
for i in range(3): B((i - 1) * .02, .3 + i * .78, .35, 1.7, .74, .9, '#23252f/0', 'fblrt'); [C(x, .67 + i * .78, .81, .3, .02, '#4a4c58/0', 8, axis='z') for x in (-.42, .42)]
for i in range(8):   # แถวลำโพงแขวนโค้ง
    a = .02 + i * i * .009; y = 7.4 - i * .47; z = 1.0 - i * i * .008
    with at(0, y, z, pitch=a): B(0, -.4, 0, 1.9, .42, .7, '#23252f/0', 'fblr' + ('t' if i == 0 else 'u' if i == 7 else '')); B(0, -.34, .355, 1.74, .3, .01, '#565a6c/0', 'f')
new('barrier')   # แผงกั้นคนดู ยาว 2.3
rods([(-1.12, .12, 0), (-1.12, 1.1, 0), (1.12, 1.1, 0), (1.12, .12, 0)], .035, '#c3c9d6/8', 4); rod((-1.12, .25, 0), (1.12, .25, 0), .03, '#c3c9d6/8', 3); [Q((x - .025, .25, 0), (x + .025, .25, 0), (x + .025, 1.1, 0), (x - .025, 1.1, 0), '#c3c9d6/8', True) for x in (-.8, -.48, -.16, .16, .48, .8)]; [B(x, 0, 0, .08, .06, .8, '#8d95a6/0', 'fblrt') for x in (-.9, .9)]
B(0, .55, 0, 1.5, .4, .04, '#ffffff/5', 'fb')
new('flag')   # ธงขนนก สูง 4.4
C(0, 0, 0, .34, .12, DARK, 7); rod((0, .1, 0), (0, 4.2, 0), .035, WHITE, 3); sheet([[(0, y, 0), (w * .55, y - .05, .09), (w, y - .12, -.05)] for y, w in ((1.0, .62), (1.9, .86), (2.9, .92), (3.7, .74), (4.3, .22))], '#ffffff/5', True); sheet([[(.02, y, .02), (w * .5, y - .05, .1)] for y, w in ((1.9, .86), (2.3, .9))], WHITE)
new('booth')   # เต็นท์คุมเสียง
[rod((x, 0, z), (x, 2.5, z), .05, WHITE, 4) for x in (-1.7, 1.7) for z in (-1.4, 1.4)]; [sheet([[(a, 2.45, b), (c, 2.45, d)], [(0, 3.7, 0), (0, 3.7, 0)]], m) for a, b, c, d, m in ((-1.9, 1.6, 1.9, 1.6, '#ffffff/5'), (1.9, 1.6, 1.9, -1.6, WHITE), (1.9, -1.6, -1.9, -1.6, '#ffffff/5'), (-1.9, -1.6, -1.9, 1.6, WHITE))]; B(0, 2.2, 0, 3.8, .27, 3.2, '#ffffff/5', 'fblr'); Q((-1.9, 2.44, -1.6), (1.9, 2.44, -1.6), (1.9, 2.44, 1.6), (-1.9, 2.44, 1.6), '#e4e6ee/0'); B(0, 0, .7, 3.0, .9, .8, '#2a2d3a/0', 'fblrt'); B(0, .9, .7, 2.2, .14, .7, '#4a4c58/0', 'fblrt', 1, .8); [B(x, 1.05, .6, .3, .02, .4, m, 't') for x, m in ((-.7, '#46e0d0/4'), (-.3, '#ffd23f/4'), (.1, '#ff4f9a/4'), (.5, '#46e0d0/4'))]; B(.7, 1.04, .35, .7, .45, .05, '#8fd0ff/2', 'fb')

# ---------- สนามใต้ทางยกระดับ ----------
new('takraw')   # เสากับตาข่าย กว้าง 6.1 สูง 1.55 วางตามแกน x
for s in (1, -1): rod((s * 3.05, 0, 0), (s * 3.05, 1.62, 0), .055, '#ffc94a/8', 6); B(s * 3.05, 0, 0, .5, .08, .5, DARK, 'fblrt')
def band(y, h, m): Q((-3.05, y, .01), (3.05, y, .01), (3.05, y + h, .01), (-3.05, y + h, .01), m); Q((3.05, y, -.01), (-3.05, y, -.01), (-3.05, y + h, -.01), (3.05, y + h, -.01), m)
band(1.48, .07, WHITE); band(.82, .04, WHITE); [band(.98 + i * .17, .018, '#c8ced8/0') for i in range(3)]; [Q((x - .012, .84, 0), (x + .012, .84, 0), (x + .012, 1.5, 0), (x - .012, 1.5, 0), '#c8ced8/0', True) for x in (-2.7 + i * .36 for i in range(16))]
new('hoop')   # แป้นบาส หันไปทาง +z
rod((0, 0, -.9), (0, 3.4, -.9), .12, '#3f78b8/8', 6); rod((0, 3.1, -.9), (0, 3.3, -.05), .07, '#3f78b8/8', 4); rod((0, 2.5, -.9), (0, 3.0, -.05), .05, '#3f78b8/8', 4); B(0, 0, -.9, .8, .3, .8, '#ffc94a/0', 'fblrt'); B(0, 2.8, 0, 1.8, 1.1, .06, WHITE, 'fblrtu'); B(0, 2.95, .035, .62, .48, .01, '#e8455c/0', 'f'); B(0, 3.01, .045, .5, .36, .01, WHITE, 'f')
n = 9; raw([(cos(i / n * TAU) * r, y, .3 + sin(i / n * TAU) * r) for r, y in ((.25, 3.0), (.25, 3.05), (.15, 2.6)) for i in range(n)], [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, i % n + 0, i) for i in range(0)] + [q for i in range(n) for q in ((i, 2 * n + i, 2 * n + (i + 1) % n, (i + 1) % n), (i, (i + 1) % n, 2 * n + (i + 1) % n, 2 * n + i)) if i % 2 == 0], '#f07a3c/0')
new('fence')   # รั้วตาข่าย ยาว 3.2 สูง 2.6
rod((-1.6, 0, 0), (-1.6, 2.7, 0), .06, '#2f8f7a/8', 5); [rod((-1.6, y, 0), (1.6, y, 0), .035, '#2f8f7a/8', 3) for y in (.12, 2.6)]
for i in range(8):
    for s in (1, -1): a = -1.6 + i * .4; t = min(2.45, (3.2 - (i * .4)) * 1.0) if s > 0 else min(2.45, i * .4 + .0); p, q = (a, .12, 0), (a + s * t, .12 + t, 0); d = .018; t > .2 and Q((p[0] - d, p[1], 0), (p[0] + d, p[1], 0), (q[0] + d, q[1], 0), (q[0] - d, q[1], 0), '#7fc4b4/0', True)

# ---------- บ้านเรือนฝั่งตรงข้าม: เห็นไกลกว่าร้อยเมตร มีเฉพาะหน้าที่หันลงแม่น้ำ  ผิว 5 = สีผนัง 9 = สีหลังคา ----------
WIN, DOOR = '#4b5a72/0', '#3a3d4c/0'
def win(x, y, z, w, h, m=WIN): Q((x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y + h, z), (x - w / 2, y + h, z), m)
new('fs_shop')   # ห้องแถวสามห้อง
for i, (h, m) in enumerate(((7.6, '#ffffff/5'), (9.4, '#f2e3c4/0'), (8.2, '#ffffff/5'))):
    x = -4.4 + i * 4.4; B(x, 0, -4, 4.4, h, 8, m, 'flrt'); B(x, h, -.15, 4.4, .55, .3, '#efe6d6/0', 'ft'); win(x, .3, .05, 3.7, 2.3, '#ffcf8a/2' if i % 2 else DOOR); Q((x - 2.1, 2.7, 1.5), (x + 2.1, 2.7, 1.5), (x + 2.1, 3.3, .05), (x - 2.1, 3.3, .05), ('#d8463f/0', '#3f8f86/0', '#f2b230/0')[i])
    for j in range(2 if h < 9 else 3):
        for q in (-1, 1): win(x + q * 1.05, 4.0 + j * 1.95, .05, 1.1, 1.25, '#ffd58a/2' if (i + j + q) % 3 == 0 else WIN)
new('fs_ware')   # โกดังริมน้ำ
raw([(-7, 0, 0), (7, 0, 0), (7, 5.6, 0), (0, 8.8, 0), (-7, 5.6, 0)], [(0, 1, 2, 3, 4)], '#ffffff/5'); Q((-7, 0, -12), (-7, 0, 0), (-7, 5.6, 0), (-7, 5.6, -12), '#ffffff/5'); Q((7, 0, 0), (7, 0, -12), (7, 5.6, -12), (7, 5.6, 0), '#ffffff/5')
Q((-7.5, 5.4, .7), (0, 8.95, .7), (0, 8.95, -12), (-7.5, 5.4, -12), '#ffffff/9'); Q((0, 8.95, .7), (7.5, 5.4, .7), (7.5, 5.4, -12), (0, 8.95, -12), '#ffffff/9'); [Q((-7.5 if s < 0 else 0, 5.1 if s < 0 else 8.65, .72), (0 if s < 0 else 7.5, 8.65 if s < 0 else 5.1, .72), (0 if s < 0 else 7.5, 8.95 if s < 0 else 5.4, .72), (-7.5 if s < 0 else 0, 5.4 if s < 0 else 8.95, .72), '#efe6d6/0') for s in (-1, 1)]
win(0, 0, .06, 5.0, 4.2, DOOR); win(0, .2, .1, 2.3, 3.9, '#7a8496/0'); [win(x, 2.4, .06, 1.5, 1.3) for x in (-4.9, 4.9)]; win(0, 5.6, .06, 2.0, 1.2, '#ffd58a/2'); B(0, -.1, 1.4, 14, .9, 2.8, '#b3a993/0', 'flrt')
new('fs_stilt')   # บ้านไม้ริมน้ำ ใต้ถุนเสา พื้นบ้านอยู่ y 1.1
[B(x, -3, z, .3, 4.1, .3, WOOD2, 'flr') for x in (-3.8, 0, 3.8) for z in (3.4,)]; B(0, .95, 0, 8.4, .28, 7.4, WOOD, 'flrt'); B(-.6, 1.2, -.8, 6.4, 2.9, 5.2, '#ffffff/5', 'flr'); win(-2.2, 1.25, 1.85, 1.1, 2.2, WOOD2); win(.2, 2.0, 1.85, 1.3, 1.2, '#ffd58a/2'); win(1.9, 2.0, 1.85, .9, 1.2)
R = [(-4.6, 3.7, 3.2), (4.0, 3.7, 3.2), (3.4, 5.9, -.8), (-4.0, 5.9, -.8)]; Q(*R, '#ffffff/9'); raw([(4.0, 3.7, 3.2), (4.0, 3.7, -4.4), (3.4, 5.9, -.8)], [(0, 1, 2)], '#ffffff/9'); raw([(-4.6, 3.7, -4.4), (-4.6, 3.7, 3.2), (-4.0, 5.9, -.8)], [(0, 1, 2)], '#ffffff/9'); [B(x, 1.2, 3.3, .14, 2.5, .14, WHITE, 'flr') for x in (-4.0, -.3, 3.6)]; B(-.2, 1.9, 3.3, 7.6, .1, .1, WHITE, 'ft'); Q((3.0, -1.6, 4.4), (3.9, -1.6, 4.4), (3.9, 1.1, 3.7), (3.0, 1.1, 3.7), WOOD3)
new('fs_mid')   # อพาร์ตเมนต์ สูง 1 หน่วย เกมยืดตามจำนวนชั้น
B(0, 0, -5, 12, 1, 10, '#ffffff/1', 'flr'); B(0, 1, -5, 12, .01, 10, '#cfc9bd/0', 't')

new('fan')   # คนดูคอนเสิร์ต ชูมือ หันไปทาง +z
for q in (-1, 1): B(q * .13, 0, 0, .2, .84, .22, '#39405c/0', 'fblr', .95); rod((q * .24, 1.36, 0), (q * .42, 1.62, .1), .065, SKIN, 3); rod((q * .42, 1.62, .1), (q * .34, 2.02, .16), .055, SKIN, 3, .045)
C(0, .8, 0, .25, .66, '#ffffff/5', 6, .82); S(0, 1.63, .01, .27, .33, .29, SKIN, 6, 4); S(0, 1.7, -.03, .32, .28, .33, '#2a2226/0', 6, 4)
flush(); save('land')

"""ชิ้นส่วนที่มอเตอร์ไซค์ทุกทรงใช้ร่วมกัน (build_cub / build_scoot / build_classic)
ทุกตัวใช้ sub=0 แล้วใส่จุดตามแนวโค้งเอง จึงคุมจำนวนสามเหลี่ยมได้"""
from lib import *
COL['second'] = 'f2efe4'   # สีลายที่ผู้เล่นเลือก ใช้กับฝาข้างรถคลาสสิก

def spline(tab, step=3):
    """แทรกค่าระหว่างแถวของตาราง (ทุกคอลัมน์) ให้โค้งผ่านทุกแถว"""
    p = [[2 * a - b for a, b in zip(tab[0], tab[1])]] + [list(t) for t in tab] + [[2 * a - b for a, b in zip(tab[-1], tab[-2])]]; out = []
    for i in range(1, len(p) - 2):
        for s in range(step):
            t = s / step; out.append([.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(*p[i - 1:i + 3])])
    return out + [list(tab[-1])]
def look(tab, x):
    """อ่านตาราง (คอลัมน์แรกเรียงจากน้อยไปมาก) แบบเส้นตรง"""
    if x <= tab[0][0]: return tab[0][1:]
    for a, b in zip(tab, tab[1:]):
        if x <= b[0]: f = (x - a[0]) / (b[0] - a[0]); return [p + (q - p) * f for p, q in zip(a[1:], b[1:])]
    return tab[-1][1:]
def hull(name, tab, mat, n=20, step=3, x=0, sharp=42):
    """ก้อนลำตัวจากหน้าตัดตามแนว z แถวละ (z, y, กว้าง, สูง, e)"""
    return grid(name, [ring(x, y, z, max(w, .001), max(h, .001), n=n, e=e) for z, y, w, h, e in spline(tab, step)], mat, sharp=sharp)
def side(tab, y, z, lift=0, step=3):
    """ระยะ x ของผิว hull ที่ความสูง y ตำแหน่ง z"""
    c, w, h, e = look(spline(tab, step), z); q = min(1, abs(2 * (y - c) / h)); return w / 2 * (1 - q ** e) ** (1 / e) + lift
def sheet(name, rows, mat, out, sharp=50):
    """ผิวบางด้านเดียว หันไปทาง out"""
    o = grid(name, rows, mat, wrap=False, sharp=sharp); me = o.data; d = P(*out)
    if sum(p.normal.dot(d) * p.area for p in me.polygons) < 0: me.flip_normals()
    return o
def bean(name, c, s, mat, e=2.6, yaw=0, pitch=0, n=12):
    """ก้อนมนเล็ก ใช้กับไฟ ถูกกว่า pod ครึ่งหนึ่ง"""
    x, y, z = c; w, h, d = s; rows = []; cp, sp, cy, sy = math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw)
    for f, g in ((-.5, .4), (-.4, .76), (-.15, .97), (.15, .97), (.4, .76), (.5, .4)):
        row = []
        for X, Y, Z in ring(0, 0, f * d, w * g, h * g, n=n, e=e):
            Y, Z = Y * cp - Z * sp, Y * sp + Z * cp; row.append((x + X * cy + Z * sy, y + Y, z - X * sy + Z * cy))
        rows.append(row)
    return grid(name, rows, mat, sharp=60)
def disc(name, prof, c, d, mat, n=20, sharp=40):
    """หมุนหน้าตัด (ระยะตามแกน, รัศมี) รอบแกนทิศ d"""
    c = Vector(c); d = Vector(d).normalized(); u = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))).normalized(); v = d.cross(u)
    return grid(name, [[tuple(c + d * a + (u * math.cos(i / n * TAU) + v * math.sin(i / n * TAU)) * max(r, .0004)) for i in range(n)] for a, r in prof], mat, sharp=sharp)
def decal(name, line, at, mat, out, lift=(-.002, .006, .009, .01, .01), scale=(1, .95, .7, .4, 0), step=2):
    """แผ่นแนบผิวตามเส้นรอบรูป line = [(a, b)] และ at(a, b, lift) = จุดบนผิว"""
    n = len(line); q = []
    for i in range(n):
        A_, B_, C_, D_ = (line[(i + k) % n] for k in (-1, 0, 1, 2))
        for j in range(step): t = j / step; q.append([.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(A_, B_, C_, D_)])
    m = [sum(p[k] for p in q) / len(q) for k in (0, 1)]; o = grid(name, [[at(m[0] + (a - m[0]) * f, m[1] + (b - m[1]) * f, l) for a, b in q] for f, l in zip(scale, lift)], mat, caps=False, sharp=50); me = o.data
    if sum(p.normal.dot(P(*out)) * p.area for p in me.polygons) < 0: me.flip_normals()
    return o
def face(name, pts, mat, out):
    """แผ่นเดี่ยวหันไปทาง out"""
    o = obj(name, pts, [tuple(range(len(pts)))], mat)
    if o.data.polygons[0].normal.dot(P(*out)) < 0: o.data.flip_normals()
    return o
def dot(name, c, r, mat, d=1, n=6): return face(name, [(c[0], c[1] + math.sin(i / n * TAU) * r, c[2] + math.cos(i / n * TAU) * r) for i in range(n)], mat, (d, 0, 0))

def fender(name, z0, R, w, a0, a1, mat, n=14, lip=.035, m=9, crest=.006):
    rows = []
    for i in range(n + 1):
        u = i / n; a = a0 + (a1 - a0) * u; end = min(1, min(u, 1 - u) * 6 + .25) ** .5; W = w * (.78 + .22 * math.sin(math.pi * min(1, u + .1))) * (.55 + .45 * end); row = []
        for j in range(m):
            v = j / (m - 1) * 2 - 1; q = R - lip * abs(v) ** 2.6 + crest * math.exp(-(v / .25) ** 2); row.append((v * W / 2, WR + math.sin(a) * q, z0 + math.cos(a) * q))
        rows.append(row)
    return grid(name, rows, mat, wrap=False, thick=.009, sharp=70)

def shock(s, a, b, r=.027, spring='spring', turns=7, body='dark', cover=None):
    """โช้กหลังสปริงเกลียว a = หูล่าง b = หูบน cover = วัสดุปลอกครอบครึ่งบน"""
    a, b = Vector(a), Vector(b); d = b - a; top = .55 if cover else .93; m = turns * 7
    tube(f'แกนโช้ก{s}', [a, a + d * .5], .02, body, n=8, step=1); tube(f'ก้านโช้ก{s}', [a + d * .45, b], .011, 'chrome', n=8, step=1)
    for t in (.24, .93): tube(f'ถ้วยสปริง{s}{t}', [a + d * t, a + d * (t + .025)], r + .006, 'alloy', n=12, step=1)
    ax = d.normalized(); u = ax.cross(Vector((1, 0, 0))).normalized(); v = ax.cross(u); tt = turns * (top - .26) / .67; m = int(tt * 7)
    tube(f'สปริง{s}', [a + d * (.26 + (top - .26) * i / m) + u * math.cos(i / 7 * TAU) * r + v * math.sin(i / 7 * TAU) * r for i in range(m + 1)], .0052, spring, n=4, step=1)
    if cover: disc(f'ปลอกโช้ก{s}', [(0, r + .004), (.004, r + .007), (d.length * .4, r + .007), (d.length * .43, r)], a + d * .52, d, cover, n=14)
    tube(f'หูโช้ก{s}', [a - Vector((s * .02, 0, 0)), a + Vector((s * .022, 0, 0))], .021, 'dark', n=10, step=1)

def controls(s, bar='dark', grip='rubber', cable=((.19, 1.01, HEAD - .075), (.1, .9, HEAD - .055), (.085, .72, HEAD - .06), (.092, .46, ZF + .05))):
    """แฮนด์ ปลอก มือเบรก ก้านกระจก สายเบรก ตำแหน่งมือเท่ากันทุกทรง"""
    tube(f'แฮนด์{s}', [(s * .02, .985, HEAD), (s * .13, .99, HEAD), (s * .22, 1.02, HEAD + .025), (s * .29, 1.03, HEAD + .058), (s * .365, 1.018, HEAD + .092)], .0115, bar, step=2)
    tube(f'ปลอกแฮนด์{s}', [(s * .268, 1.032, HEAD + .047), (s * .28, 1.032, HEAD + .052), (s * .365, 1.018, HEAD + .092), (s * .372, 1.017, HEAD + .095)], [.024, .0185, .0185, .023], grip, n=12, step=1)
    block(f'สวิตช์{s}', (s * .247, 1.03, HEAD + .036), (.045, .04, .042), 'dark', .009, yaw=-s * .45)
    tube(f'มือเบรก{s}', [(s * .235, 1.028, HEAD + .012), (s * .275, 1.02, HEAD - .012), (s * .33, 1.01, HEAD + .012), (s * .375, 1.0, HEAD + .042)], [.008, .0065, .006, .007], 'chrome', n=6, step=2)
    tube(f'ก้านกระจก{s}', [(s * .235, 1.045, HEAD + .025), (s * .245, 1.11, HEAD + .005), (s * .285, 1.18, HEAD - .002), (s * .3, 1.205, HEAD)], .0065, bar, n=6, step=2)
    tube(f'สายเบรก{s}', [(s * .235, 1.02, HEAD + .01)] + [(s * x, y, z) for x, y, z in cable], .004, 'rubber', n=4, step=3)
def mirror(s, w=.13, h=.082, e=3, back='dark', n=16):
    grid(f'หลังกระจก{s}', [ring(s * .318, 1.236, HEAD + z, w * q, h * q, n=n, e=e) for z, q in ((-.024, .45), (-.018, .78), (-.008, .95), (.006, 1), (.012, .94))], back, sharp=50)
    grid(f'กระจก{s}', [ring(s * .318, 1.236, HEAD + .010, w * .87, h * .83, n=n, e=e), ring(s * .318, 1.236, HEAD + .0145, w * .85, h * .81, n=n, e=e)], 'mirror')

def plate(arm=((0, .585, .872), (.06, .12, .012), -.32)):
    block('ขายึดป้าย', *arm[:2], 'dark', .003, pitch=arm[2]); block('กรอบป้าย', (0, .5, .912), (.212, .162, .008), 'dark', .004, pitch=-.32); block('ป้ายทะเบียน', (0, .5015, .917), (.2, .15, .008), 'plate', .003, pitch=-.32)
    for i, (x, y, w, h) in enumerate([(-.045, .032, .05, .03), (.03, .032, .07, .03), (0, -.025, .13, .04)]): block(f'ตัวป้าย{i}', (x, .5015 + y * .95, .9225 - y * .315 + .0002), (w, h, .003), 'ink', 0, pitch=-.32)
def stand(): tube('ขาตั้ง', [(-.09, .26, .1), (-.13, .15, .13), (-.18, .03, .17)], [.012, .01, .01], 'metal', step=2, n=6); block('ตีนขาตั้ง', (-.185, .028, .175), (.05, .012, .05), 'metal', .004)

# ---------------------------------------------------------------- ล้อ
def hoop(name, prof, mat, out, n=32, sharp=60):
    """วงแหวนเปิดด้านที่มองไม่เห็น out = 1 หันออกจากแกน, -1 หันเข้าหาดุม"""
    o = grid(name, [[(x, math.sin(i / n * TAU) * r, math.cos(i / n * TAU) * r) for i in range(n)] for x, r in prof], mat, caps=False, sharp=sharp); me = o.data
    if sum(p.normal.dot(Vector((0, p.center.y, p.center.z)).normalized()) * p.area for p in me.polygons) * out < 0: me.flip_normals()
    return o
def tyre(prof, tread, n=32):
    """ยาง: prof = ครึ่งหน้าตัดจากขอบในถึงกลางดอก [(ครึ่งกว้าง, รัศมี)] tread = มุมของดอกยาง [(ครึ่งกว้าง, รัศมี, มุม)]"""
    hoop('ยาง', [(-x, r) for x, r in prof] + [(x, r) for x, r in prof[::-1] if x], 'rubber', 1, n=n)
    for i in range(24):
        a = i / 24 * TAU
        for s in (-1, 1): face(f'ดอกยาง{i}{s}', [(s * x, math.sin(t + a) * r, math.cos(t + a) * r) for x, r, t in tread], 'ink', (0, math.sin(a), math.cos(a)))
def rotor(x=.046, r=.1, n=24):
    lathe('จานเบรก', [(x, r * .66), (x + .0035, r * .66), (x + .0035, r), (x, r)], (0, 0, 0), 'disc', n=n, closed=True)
    for i in range(5): a = i / 5 * TAU; tube(f'ขาจาน{i}', [(x + .001, math.sin(a) * .03, math.cos(a) * .03), (x + .001, math.sin(a + .35) * r * .7, math.cos(a + .35) * r * .7)], .006, 'dark', n=4, step=1)
    for i in range(12): a = i / 12 * TAU; dot(f'รูจาน{i}', (x + .004, math.sin(a) * r * .83, math.cos(a) * r * .83), .0055, 'ink')
def arm(name, path, mat='rim', n=8, e=3.4):
    """ก้านล้อแม็ก: path = [(รัศมี, มุม, กว้างตามแกน, หนา)]"""
    rows = []
    for r, t, w, h in path:
        c, s = math.cos(t), math.sin(t); rows.append([(X, s * r + c * Y, c * r - s * Y) for X, Y, _ in ring(0, 0, 0, w, h, n=n, e=e)])
    return grid(name, rows, mat, sharp=50)
def wires(R=.182, n=36, x=.032, r=.0024):
    for i in range(n):
        a = i / n * TAU; b = a + (.55 if i % 2 else -.55); q = x if i % 4 < 2 else -x
        tube(f'ซี่{i}', [(q, math.sin(b) * .042, math.cos(b) * .042), (0, math.sin(a) * R, math.cos(a) * R)], r, 'chrome', n=3, step=1)

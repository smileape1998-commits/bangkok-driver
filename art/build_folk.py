"""คนในเมือง: ชิ้นส่วนแต่งตัว (หัว ผม เสื้อ กางเกง ของติดตัว ของในมือ) กับท่าเคลื่อนไหว
หนึ่งคอลเลกชัน = หนึ่งชิ้น ต่อท้าย _1 = ระยะกลาง _2 = ระยะไกล  เกมหยิบมาประกอบเป็นคนตามสูตรใน src/world/folk.js
วัสดุ skin hair top low acc shoe = เกมย้อมสีรายคน ต่อท้าย *เลข = เข้มอ่อน เช่น top*.8  ที่เหลือเขียนสีตรงๆ แบบ '#rrggbb/ผิว'
คนหันหน้า +z กางแขนเฉียงลง โครงกระดูกและน้ำหนักผิวอยู่ใน rig.py ท่าอยู่ใน folk_clips.py
ใช้: blender -b -P art/build_folk.py แล้ว blender -b art/folk.blend -P art/export.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, math
import numpy as np
import lib
from lib import part, mat, COL, P, TAU, save, HERE
from rig import *
from soft import *
COL.update(skin='d9a078', hair='2a2024', top='5aa9e8', low='39405c', acc='ffc94a', shoe='f1f2f6'); BASE = ('skin', 'hair', 'top', 'low', 'acc', 'shoe')
def matt(n):
    """วัสดุย้อมสีแบบเข้มอ่อน: 'top*.8' """
    if '*' in n and n not in COL:
        a, k = n.split('*'); h = COL[a]; k = float(k); COL[n] = ''.join('%02x' % min(255, int(int(h[i:i + 2], 16) * k)) for i in (0, 2, 4))
    return mat(n)
LV = ('', '_1', '_2'); ARMO = None; part('พักงาน')
PARTN = ''
def begin(name): global PARTN, GROW; PARTN = name; GROW = name.split('_')[0] in ('head', 'hair', 'hat', 'face')

# ---------------------------------------------------------------- หุ่นเปล่า ใช้คำนวณเงาในร่องตัว
def dummy(p):
    q = mir(p); h = q - HC
    return uni(.04, ell(h, (0, .01, -.004), (.084, .116, .1)), cone(q, (0, 1.47, -.012), (0, 1.33, -.024), .05, .054), ell(q, (0, 1.24, -.008), (.142, .15, .09)), ell(q, (0, .98, -.004), (.128, .15, .09)), cone(q, (.05, 1.335, -.02), SH, .045, .05), chain(q, [SH, EL, WR, WR + ARM * .13], [.045, .036, .026, .022]), chain(q, [HIP, KN, AN], [.082, .055, .04]), ell(q, (.098, .035, .05), (.04, .035, .11)))
def tone_of(V, N, k=.62, extra=None):
    """ความเข้มจากร่องและซอก (AO) คืน (N, 3)"""
    o = np.zeros(len(V))
    for s, w in ((.022, .25), (.05, .35), (.1, .4)): o += w * np.clip(1 - dummy(V + N * s) / s, 0, 1.3)
    t = np.repeat((1 - k * np.clip(o, 0, 1) ** 1.15)[:, None], 3, 1); return t * extra(V, N) if extra else t
GROW = False; REC = []   # กำลังปั้นหัว: ปั้นขนาดจริงแล้วขยายตอนวาง / REC = ชิ้นที่ปั้นเสร็จ รอสร้างเป็นวัตถุ
def put(lv, name, V, T, N, m, w, tone=None):
    """จดชิ้นงานในระดับ lv: m = ชื่อวัสดุ หรือ ฟังก์ชัน(กึ่งกลางหน้า) -> รายชื่อ  w = ฟังก์ชันน้ำหนัก"""
    V = A(V, float); N = A(N, float); T = A(T, int).reshape(-1, 3); ms = m if isinstance(m, list) else m(V[T].mean(1)) if callable(m) else [m] * len(T); t = np.ones((len(V), 4)); t[:, :3] = tone_of(V, N) if tone is None else tone(V, N) if callable(tone) else tone; J, W = top4(w(V))
    REC.append((PARTN + LV[lv], name, big(V) if GROW else V, T, N, list(ms), t, J, W))
def real(r):
    """สร้างวัตถุจริงใน Blender จากที่จดไว้"""
    c, name, V, T, N, ms, t, J, W = r; me = bpy.data.meshes.new(name); me.from_pydata([P(*v) for v in V], [], T.tolist()); names = list(dict.fromkeys(ms))
    for n in names: me.materials.append(matt(n))
    me.polygons.foreach_set('material_index', [names.index(x) for x in ms]); me.polygons.foreach_set('use_smooth', [True] * len(T)); me.normals_split_custom_set_from_vertices([P(*n) for n in N]); me.color_attributes.new('tone', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', t.ravel()); o = bpy.data.objects.new(name, me); bpy.data.collections[c].objects.link(o)
    for b in np.unique(J[W > 0]):
        g = o.vertex_groups.new(name=NAMES[b]); w = (W * (J == b)).sum(1)
        for x in np.unique(np.round(w[w > 0], 3)): g.add(np.nonzero(np.abs(w - x) < .0006)[0].tolist(), float(x), 'REPLACE')
    if ARMO: o.modifiers.new('โครง', 'ARMATURE').object = ARMO
def skin(name, f, lo, hi, tris, m, w, h=.009, cuts=(), drop=None, sym=True, keep=None, tone=None, trim=(), pre=()):
    """ปั้นจากสนามแล้วเก็บสามระดับ tris = (ใกล้, กลาง, ไกล) 0 = ไม่มีในระดับนั้น"""
    for i, n in enumerate(tris):
        if n: V, T, N = sculpt(f, lo, hi, n, h * (1, 1.25, 1.5)[i], cuts if i < 2 else (), drop, sym, keep, trim, pre); put(i, name, V, T, N, m, w, tone)
def both(fn):
    for s in (1, -1): fn(s)

# ---------------------------------------------------------------- หัว
HD = dict(m=dict(w=1.02, jaw=.072, chin=.024, neck=.053, ear=1.05, nose=1.1), f=dict(w=.985, jaw=.0655, chin=.0205, neck=.043, ear=.95, nose=.86), u=dict(w=1.05, jaw=.078, chin=.029, neck=.058, ear=1.12, nose=1.25), a=dict(w=1.03, jaw=.075, chin=.022, neck=.05, ear=1, nose=1), g=dict(w=.98, jaw=.066, chin=.02, neck=.042, ear=1.1, nose=1))
def face(p, w=1, jaw=.07, chin=.02, neck=.05, ear=1, nose=1, open=False):
    q = mir(p) - HC; q[:, 0] /= w; d = uni(.05, ell(q, (0, .03, -.014), (.088, .1, .106)), ell(q, (0, -.039, .02), (jaw, .078, .076))); d = sm(d, ell(q, (.038, -.036, .056), (.034, .031, .027)), .03)
    d = sm(d, ell(q, (0, -.1015, .063), (chin, .015, .02)), .034); d = sM(d, -ell(q, (.036, .008, .114), (.027, .017, .022)), .022)
    d = sm(d, cone(q, (0, .0, .092), (0, -.024, .1065 + .003 * nose), .0055, .0098 * nose), .015); d = sm(d, ell(q, (.0085 * nose, -.03, .097), (.0075 * nose, .0062, .0085)), .008); d = sm(d, ell(q, (0, -.068, .087), (.021, .011, .01)), .014)
    e = ell(q, (.0905, -.014, -.01), (.0115 * ear, .031 * ear, .02 * ear)); e = sM(e, -ell(q, (.1015, -.01, .001), (.0065, .019 * ear, .0105)), .006); d = sm(d, e, .009)
    return sm(sm(d, cone(q, (0, -.08, -.02), (0, -.25, -.032), neck, neck * 1.13), .035), ell(q, (0, -.212, -.03), (.066, .026, .052)), .04) * w
def blush(k):
    def f(V, N):
        q = mir(V) - HC; a = np.exp(-((q[:, 0] - .05) / .021) ** 2 - ((q[:, 1] + .034) / .015) ** 2) * (q[:, 2] > 0) * k; e = np.exp(-((q[:, 0] - .1) / .012) ** 2 - ((q[:, 1] + .014) / .03) ** 2) * .1; return 1 - (a + e)[:, None] * A([.01, .2, .15]) - np.exp(-(q[:, 0] / .02) ** 2 - ((q[:, 1] + .028) / .014) ** 2)[:, None] * (q[:, 2] > .09)[:, None] * A([.0, .06, .05])
    return f
def patch(lv, name, f, c, edge, m, bone, lift=.0012, dome=0., n=12, inner=(.55,), rot=0):
    """แผ่นแปะหน้า: edge(มุม) -> (dx, dy) จากจุดกลาง c = (x, y) เทียบ HC"""
    rows = []; cr, sr = math.cos(rot), math.sin(rot)
    for r in (1,) + tuple(inner) + (0,):
        for i in range(n if r else 1): dx, dy = edge(i / n * TAU) if r else (0, 0); dx, dy = dx * r, dy * r; rows.append((HC[0] + c[0] + dx * cr - dy * sr, HC[1] + c[1] + dx * sr + dy * cr, HC[2] + .2, r))
    R = A(rows); V = march(f, R[:, :3], (0, 0, -1)); N = grad(f, V, .004); N /= np.linalg.norm(N, axis=1)[:, None]; V = V + N * (lift + dome * (1 - R[:, 3] ** 2))[:, None]; T = []; L = len(inner)
    if dome: ct = V[-1]; N = N * .7 + (V - ct) * 14 * (dome / .003); N /= np.linalg.norm(N, axis=1)[:, None]
    for k in range(L):
        for i in range(n): j = (i + 1) % n; a, b, c2, d = k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i; T += [(a, b, c2), (a, c2, d)]
    for i in range(n): T.append((L * n + i, L * n + (i + 1) % n, (L + 1) * n))
    return put(lv, name, V, T, N, m, w_one(bone), 1.)
def stroke(lv, name, f, pts, wid, m, bone, lift=.002, step=4):
    """เส้นแปะหน้า: คิ้ว ขนตา ปาก pts = (x, y) เทียบ HC wid = ความหนาแต่ละจุด"""
    q = lib.smooth([(x, y, 0) for x, y in pts], step) if step > 1 else [Vector((x, y, 0)) for x, y in pts]; L = len(q); W = np.interp(np.linspace(0, len(pts) - 1, L), range(len(pts)), wid); a = []
    for i, v in enumerate(q): t = (q[min(L - 1, i + 1)] - q[max(0, i - 1)]).normalized(); a += [(v.x - t.y * W[i] / 2, v.y + t.x * W[i] / 2), (v.x + t.y * W[i] / 2, v.y - t.x * W[i] / 2)]
    V = march(f, [(HC[0] + x, HC[1] + y, HC[2] + .2) for x, y in a], (0, 0, -1)); N = grad(f, V, .004); N /= np.linalg.norm(N, axis=1)[:, None]; T = []
    for i in range(L - 1): a0 = i * 2; T += [(a0, a0 + 1, a0 + 3), (a0, a0 + 3, a0 + 2)]
    V = V + N * lift; n = np.cross(V[T[0][1]] - V[T[0][0]], V[T[0][2]] - V[T[0][0]]); T = T if n[2] > 0 else [(c, b, a) for a, b, c in T]; return put(lv, name, V, T, N, m, w_one(bone), 1.)
EYE = (.0365, .006)
def eyes(f, fem=False, old=False, rx=.0185, ry=.0145, iris='#3b2116/0', brow=1., browy=.034, tilt=0., lash=1.):
    for s in (1, -1):
        c = (s * EYE[0], EYE[1]); up = 1.08 if fem else .95; al = lambda a: (rx * math.cos(a), ry * math.sin(a) * (up if math.sin(a) > 0 else .86) * (1 - .22 * math.cos(a) ** 2) + s * math.cos(a) * (.0022 if fem else .0004) * (-1 if old else 1))
        patch(0, f'ตาขาว{s}', f, c, al, '#fdfaf6/0', 'lids', .0008, .0016, 14, (.6,)); ci = (c[0] - s * .0012, c[1] + .0002); ir = .0122 if fem else .0112; patch(0, f'ตาดำ{s}', f, ci, lambda a: (ir * math.cos(a), ir * 1.1 * math.sin(a)), iris, 'lids', .0032, .0006, 12, ()); patch(0, f'รูม่านตา{s}', f, (ci[0], ci[1] + .0006), lambda a: (.0062 * math.cos(a), .0072 * math.sin(a)), '#120a0a/0', 'lids', .0042, 0, 8, ())
        patch(0, f'แววตา{s}', f, (ci[0] + .0042, ci[1] + .0052), lambda a: (.0031 * math.cos(a), .0034 * math.sin(a)), '#ffffff/4', 'lids', .0052, 0, 6, ()); patch(0, f'แววตาเล็ก{s}', f, (ci[0] - .0042, ci[1] - .0052), lambda a: (.0016 * math.cos(a), .0016 * math.sin(a)), '#f3e6da/4', 'lids', .0052, 0, 5, ())
        A0 = [math.radians(x) for x in (188, 155, 115, 75, 35, 6)]; pt = []
        for a in A0: x = rx * math.cos(a) * 1.04; y = al(a if s > 0 else math.pi - a)[1] + .0006; pt.append((c[0] + s * x, c[1] + y))
        if fem: pt.append((c[0] + s * rx * 1.26, c[1] + .0052 + tilt))
        stroke(0, f'ขนตา{s}', f, pt, [v * lash for v in ([.0012, .0034, .0048, .005, .0048, .0042, .0008] if fem else [.001, .0026, .0034, .0034, .003, .0012])], '#1d1214/0', 'lids', .0036, 2)
        b = [(-.0185, -.0012), (-.006, .0026), (.009, .0022), (.0215, -.0052)] if not old else [(-.019, -.001), (-.004, .002), (.01, -.001), (.021, -.0075)]; stroke(0, f'คิ้ว{s}', f, [(c[0] + s * x, browy + y) for x, y in b], [v * brow for v in ((.0036, .0054, .005, .0014) if fem else (.0048, .0074, .0068, .0022))], 'hair*.9', 'head', .0022, 2)
        patch(1, f'ตา{s}', f, c, lambda a: (rx * .86 * math.cos(a), ry * 1.02 * math.sin(a)), '#2a1a18/0', 'lids', .003, 0, 6, ()); stroke(1, f'คิ้ว{s}', f, [(c[0] + s * x, browy + y) for x, y in (b[0], b[1], b[3])], [.006 * brow, .0085 * brow, .004], 'hair*.9', 'head', .004, 1)
def mouth(f, kind='smile', col='#a8483f/0', wide=.0205):
    y = -.0675; c = {'smile': [(-wide, .0052), (-wide * .55, -.0012), (0, -.0034), (wide * .55, -.0012), (wide, .0052)], 'calm': [(-wide * .9, .0006), (-wide * .4, -.0006), (0, -.0012), (wide * .4, -.0006), (wide * .9, .0006)], 'grin': [(-wide * 1.12, .006), (-wide * .6, -.0022), (0, -.0056), (wide * .6, -.0022), (wide * 1.12, .006)]}[kind]
    w = {'smile': [.0012, .0044, .0058, .0044, .0012], 'calm': [.001, .004, .005, .004, .001], 'grin': [.001, .0098, .0128, .0098, .001]}[kind]; pts = [(a, b + y) for a, b in c]; stroke(0, 'ปาก', f, pts, w, col, 'mouth', .0022, 2)
    if kind == 'grin': stroke(0, 'ฟัน', f, [(a * .82, b + y + .0032) for a, b in c], [.0006, .0036, .0046, .0036, .0006], '#fffaf2/0', 'mouth', .0032, 2)
    stroke(1, 'ปาก', f, [pts[0], pts[2], pts[4]], [.003, .0066 if kind != 'grin' else .011, .003], col, 'mouth', .0036, 1)
def head(name, kind, tint=.9, **ex):
    begin('head_' + name); k = dict(HD[kind], **ex); f = lambda p: face(p, **k); lo, hi = HC + A([-.12, -.215, -.14]), HC + A([.12, .15, .14]); kp = lambda V: np.where((V[:, 2] > HC[2] + .03) & (V[:, 1] > HC[1] - .13), 1, .25)
    skin('หน้า', f, lo, hi, (880, 180, 70), 'skin', w_head, .0072, drop=lambda c: c[:, 1] < 1.345, keep=kp, tone=lambda V, N: tone_of(V, N, .5, blush(tint))); return f

# ---------------------------------------------------------------- ผม
def scalp(q, g=0): return ell(q, (0, .032, -.017), (.0945 + g, .1035 + g, .1125 + g))
def line_(q, up=0): return lin(q[:, 2], [-.13, -.08, -.03, -.013, .012, .04, .07, .13], [-.092, -.088, -.05, -.002, .002, .036 + up, .06 + up, .066 + up]) - q[:, 1]   # แนวไรผมคนผมสั้น
def groove(d, u, k=.0022, f=150): return d + k * np.sin(u * f)
def lock(q, pts, rr, k=.01): return chain(q, pts, rr, k)
def hair(name, f, lo, hi, tris=(680, 130, 46), m='hair', w=w_head, h=.0085, sym=False, tone=None, **k):
    """ผม: สนาม f ใช้พิกัดเทียบกลางหัว"""
    skin('ผม', lambda p: f(p - HC), HC + A(lo), HC + A(hi), tris, m, w, h, sym=sym, tone=tone or (lambda V, N: tone_of(V, N, .45, lambda V, N: (1 - .16 * np.clip(-N[:, 1], 0, 1) + .1 * np.clip(N[:, 1], 0, 1))[:, None] * np.ones(3))), **k)
def w_tail(y0, y1, bone='tail'):
    """ผมยาว: โคนติดหัว ปลายแกว่ง y เทียบกลางหัว"""
    def f(p): W = blank(p); t = ramp(-(p[:, 1] - HC[1]), -y0, -y1); W[:, IX['head']] = 1 - t; W[:, IX[bone]] = t; return W
    return f
def side_short(q, g=0.): return sM(scalp(mir(q), g - .003), line_(mir(q)), .012)
def on_sc(a, e, g=0.):
    """จุดบนหนังหัว: a = ทิศรอบหัว (0 หน้า + ซ้ายคน) e = มุมเงย องศา g = ลอยจากหนังหัว"""
    a, e = math.radians(a), math.radians(e); return (math.sin(a) * math.cos(e) * (.0945 + g), .032 + math.sin(e) * (.1035 + g), -.017 + math.cos(a) * math.cos(e) * (.1125 + g))
def H_short(q):
    d = side_short(q)
    for i in range(6): z = -.075 + i * .03; d = sm(d, lock(q, [(-.052, .088 + .012 * (i > 2), z), (-.004, .125 + .004 * i, z + .012), (.052, .112 + .002 * i, z + .02), (.084, .062, z + .02)], [.02, .0235, .021, .011]), .011)
    for x0, x1, y1 in ((-.045, -.01, .112), (-.02, .028, .114), (.01, .062, .1)): d = sm(d, lock(q, [(x0, .1, .055), ((x0 + x1) / 2, .13, .084), (x1, y1, .1)], [.02, .02, .008]), .009)
    return d
def H_crop(q): d = side_short(q, .001); d = sm(d, ell(q, (0, .07, -.004), (.078, .06, .094)), .02); return d + .0024 * np.sin(q[:, 0] * 190) * np.sin(q[:, 2] * 170 + q[:, 0] * 60) * ramp(q[:, 1], .04, .08)
def H_fringe(q):
    d = sM(scalp(mir(q), .004), line_(mir(q)) - .01, .012)
    for a, e in ((98, -24), (124, -34), (152, -40), (180, -42), (208, -40), (236, -34), (262, -24)): d = sm(d, lock(q, [on_sc(a, 76), on_sc(a - 5, 40, .009), on_sc(a, 4, .01), on_sc(a + 4, e, .0)], [.022, .028, .025, .006]), .007)
    for a, e, b in ((-82, -27, -4), (-60, -9, -7), (-38, 0, -8), (-15, 7, -7), (10, 3, 8), (33, -3, 9), (57, -11, 7), (82, -28, 4)): d = sm(d, lock(q, [on_sc(8 + a * .25, 82, .004), on_sc(a * .72, 56, .011), on_sc(a * .95, 30, .012), on_sc(a + b, e, .007)], [.02, .0245, .0195, .003]), .0038)
    return d
def H_old(q): d = sM(scalp(mir(q), .003), line_(mir(q)), .006); return sM(d, -uni(.03, ell(q, (0, .17, .03), (.074, .14, .16)), ell(q, (0, .1, .1), (.082, .1, .09))), .004)
def H_under(q): return sM(side_short(q), q[:, 1] - .058, .006)
def shell(q, low, rx=.108, rz=.106, curl=.012, win=.058, top=.05):
    """ผมยาวคลุมหู: low = ปลายผม win = ครึ่งความกว้างของช่องหน้า"""
    m = mir(q); y = q[:, 1]; k = 1 + curl * 6 * np.exp(-((y - low - .03) / .03) ** 2); cy = (np.sqrt((m[:, 0] / (rx * k)) ** 2 + ((q[:, 2] + .014) / (rz * k)) ** 2) - 1) * rx; d = sM(uni(.02, ell(q, (0, .03, -.014), (rx, .108, rz)), np.maximum(cy, y - .03)), low - y, .02)
    hole = np.maximum(np.maximum(m[:, 0] - (win + .02 * ramp(-y, 0, .1)), y - top), .02 - q[:, 2]); return sM(d, -hole, .016)
def H_bob(q):
    d = shell(q, -.112, win=.06, top=.075)
    for a in (-50, -25, 0, 25, 50): d = sm(d, lock(q, [on_sc(a * .4, 80, .002), on_sc(a * .8, 52, .007), on_sc(a, 27, .009), on_sc(a, 5 - abs(a) * .13, .008)], [.022, .0265, .0245, .0095]), .005)
    return d
def H_long(q):
    d = shell(q, -.105, rx=.104, win=.062, top=.07, curl=.0); b = np.maximum(sup(q, (0, -.15, -.078), (.098 , .2, .046), 3.2), q[:, 1] - .02); d = sm(d, b, .03); d = groove(d, q[:, 0], .0024, 230)
    for s in (-1, 1): d = sm(d, lock(q, [on_sc(s * 14, 80, .002), on_sc(s * 34, 52, .006), on_sc(s * 56, 24, .008), (s * .096, -.03, .034), (s * .098, -.13, .012)], [.02, .0225, .0205, .017, .008]), .01)
    return d
def H_low(q): return sM(np.maximum(H_long(q), q[:, 1] - .05), q[:, 1] - .044, .01)
def H_pony(q):
    m = mir(q); d = sM(scalp(m, .001), line_(m) - .004, .012); d = groove(d, np.arctan2(q[:, 1] - .06, np.abs(q[:, 0]) + .02) * .1, .0016, 240)
    for a, e in ((-64, -20), (-42, -3), (-20, 5), (4, 7), (28, 3), (50, -8), (68, -22)): d = sm(d, lock(q, [on_sc(-14 + a * .4, 76, .0), on_sc(-6 + a * .8, 46, .004), on_sc(a, e, .005)], [.018, .019, .0042]), .0055)
    return d
def H_tail(q): return groove(lock(q, [(0, .07, -.118), (0, .072, -.158), (0, .02, -.196), (0, -.07, -.196), (0, -.16, -.172), (0, -.215, -.15)], [.02, .029, .038, .036, .025, .005], .02), np.arctan2(q[:, 0], q[:, 2] + .18) * .1, .0022, 60)
def H_perm(q):
    d = scalp(q, .004); n = 64; d = np.maximum(d, line_(mir(q)) - .006)
    for i in range(n):
        y = 1 - (i + .5) / n * 1.62; r = math.sqrt(1 - y * y); a = i * 2.39996; c = A([math.cos(a) * r * .1, .032 + y * .108, -.017 + math.sin(a) * r * .118]); front = c[2] > .035
        if c[1] < (.058 if front else -.012 if c[2] > -.03 else -.085): continue
        d = sm(d, np.linalg.norm(q - c, axis=1) - (.0285 if i % 3 else .033), .006)
    return d
def H_bun(q):
    m = mir(q); d = sM(scalp(m, .0), line_(m) - .002, .012); d = groove(d, np.arctan2(q[:, 1] + .02, q[:, 2] + .14) * .1, .0016, 260); b = ell(q, (0, .0, -.146), (.046, .044, .036)); a = np.arctan2(q[:, 1], q[:, 0]); r = np.hypot(q[:, 0], q[:, 1]); return sm(d, b + .0022 * np.sin(a * 2 + r * 260), .008)

def w_top(p):
    """เสื้อปล่อยชาย: ชายเสื้อขยับตามต้นขาเหมือนกางเกง"""
    W = w_body(p); t = (1 - ramp(p[:, 1], .77, .915)) * W[:, IX['hips']]; l = ramp(p[:, 0], -.09, .09); W[:, IX['hips']] -= t; W[:, IX['thiL']] = t * l; W[:, IX['thiR']] = t * (1 - l); return W

# ---------------------------------------------------------------- แขน มือ
PALM = unit(np.cross(ARM, Z))   # ทิศที่ฝ่ามือหัน
def along(q): return (q - SH) @ ARM
def hand(q):
    u = q - WR; l = np.stack([u @ ARM, u @ PALM, u[:, 2]], 1); d = rbox(l, (.045, .001, .001), (.088, .027, .072), .0125); d = sm(d, ell(l, (.03, .008, .026), (.03, .014, .018)), .012)
    for z, L, r in ((.0272, .068, .0098), (.0092, .076, .0102), (-.0088, .071, .0098), (-.0258, .055, .0088)): b = (.083 + L * .5, .006, z * 1.04); d = sm(d, chain(l, [(.08, 0, z), b, (b[0] + L * .38, .026, z * 1.02)], [r, r * .97, r * .8], .004), .0065)
    d = sm(d, chain(l, [(.014, .008, .026), (.046, .015, .05), (.078, .023, .056)], [.0145, .0118, .0092], .006), .013); return sm(d, cone(q, WR - ARM * .04, WR + ARM * .014, .0275, .0262), .022)
def arm_(q, s=1.): return sm(chain(q, [SH, EL, WR], [.047 * s, .0375 * s, .0268 * s], .03), ell((q - EL) @ frame(ARM, Z), (.062, .004, .004), (.075, .036 * s, .037 * s)), .03)
def arms(u0, s=1., tris=(470, 96, 34), end=None):
    """แขนเปลือยกับมือ ตั้งแต่ระยะ u0 จากไหล่ end = ปลายแขนเสื้อ ส่วนที่อยู่ในแขนเสื้อผอมลงเพื่อไม่ให้ทะลุผ้า"""
    for k in (1, -1):
        f = lambda p: (lambda q: sm(arm_(q, s), hand(q), .008) + .011 * ramp((end or u0) + .001 - along(q), 0, .018))(p * A([k, 1, 1])); a, b = SH + ARM * (u0 - .03), WR + ARM * .19; lo = np.minimum(a, b) - .07; hi = np.maximum(a, b) + .07; lo, hi = (lo, hi) if k > 0 else (A([-hi[0], lo[1], lo[2]]), A([-lo[0], hi[1], hi[2]]))
        skin(f'แขน{k}', f, lo, hi, [n // 2 for n in tris], 'skin', w_limb, .0075, sym=False, trim=[lambda p: u0 - along(p * A([k, 1, 1]))], keep=lambda V: np.where(along(V * A([k, 1, 1])) > .445, 1, .2))

# ---------------------------------------------------------------- เสื้อ
def loft2(p, ys, rx, rz, cz=0.):
    """ทรงกระบอกวงรีที่ขนาดเปลี่ยนตามความสูง"""
    a, b = smo(p[:, 1], ys, rx), smo(p[:, 1], ys, rz); return (np.sqrt((p[:, 0] / a) ** 2 + ((p[:, 2] - (lin(p[:, 1], ys, cz) if np.ndim(cz) else cz)) / b) ** 2) - 1) * np.minimum(a, b)
SMO = {}
def smo(v, xs, ys):
    k = (tuple(xs), tuple(ys))
    if k not in SMO: f = spline(list(zip(map(float, xs), map(float, ys))), 1, False); g = np.linspace(xs[0], xs[-1], 160); SMO[k] = g, [f(x) for x in g]
    return np.interp(v, *SMO[k])
TUCK = ([.9, .98, 1.06, 1.16, 1.25, 1.32, 1.4], [.121, .121, .124, .135, .138, .108, .046], [.086, .085, .087, .097, .1, .077, .044]); LOOSE = ([.8, .88, .96, 1.06, 1.16, 1.25, 1.32, 1.4], [.174, .171, .161, .15, .149, .146, .115, .048], [.13, .127, .117, .106, .106, .104, .08, .045])
SLIM = ([.9, .98, 1.06, 1.16, 1.25, 1.32, 1.4], [.12, .117, .112, .121, .127, .1, .042], [.085, .081, .08, .088, .091, .07, .039])
def trunk(q, prof, sh=.056, bust=0., belly=0.):
    d = loft2(q, *prof, cz=-.008); d = sm(d, cone(q, (.022, 1.338, -.024), SH + A([-.016, -.012, 0]), sh - .012, sh), .04); d = sm(d, cone(q, (.026, 1.392, -.026), SH + A([-.014, .012, -.002]), sh - .02, sh - .007), .034)
    if bust: d = sm(d, ell(q, (.05, 1.212, .058), (.055, .056, .046 * bust)), .05)
    if belly: d = sm(d, ell(q, (0, 1.02, .034), (.13 * belly, .125, .1 * belly)), .06)
    return d
def sleeve(q, u1, r0, r1): return np.maximum(cone(q, SH - ARM * .02, SH + ARM * (u1 + .03), r0, r1), along(q) - u1 - .03)   # ยาวเลยปลายแขนไว้ให้ตัด
def crumple(q, d, k=1.):
    """รอยย่นที่รักแร้ เอว และข้อศอก"""
    return d + fold(q, (.135, 1.2, .05), (.55, .8, .1), .046, .0052 * k, (.06, .075, .07)) + fold(q, (.13, 1.2, -.07), (.5, .85, 0), .05, .005 * k, (.06, .08, .06)) + fold(q, (.09, 1.0, .06), (.35, 1, .2), .058, .0042 * k, (.1, .07, .08), (.4, 0, 0)) + fold(q, (.07, .98, -.08), (-.3, 1, 0), .054, .004 * k, (.1, .06, .06))
def sheet(lv, name, rows, m, w, wrap=False, two=False, tone=None, flip=False, cell=None):
    """แผ่นจากตารางจุด rows[i][j] normal เฉลี่ยจากหน้ารอบๆ two = มีหน้าหลังด้วย  cell(i, j) = วัสดุรายช่อง"""
    R = A(rows, float); r, c = R.shape[:2]; V = R.reshape(-1, 3); T = []; m = [cell(i, j) for i in range(r - 1) for j in range(c if wrap else c - 1) for _ in (0, 1)] if cell else m
    for i in range(r - 1):
        for j in range(c if wrap else c - 1): k = (j + 1) % c; a, b, d, e = i * c + j, i * c + k, (i + 1) * c + k, (i + 1) * c + j; T += [(a, b, d), (a, d, e)]
    if flip: T = [t[::-1] for t in T]
    N = np.zeros_like(V); F = A([np.cross(V[b] - V[a], V[c] - V[a]) for a, b, c in T])
    for t, n in zip(T, F): N[list(t)] += n
    N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]; o = put(lv, name, V, T, N, m, w, tone)
    if two: put(lv, name + 'หลัง', V, [t[::-1] for t in T], -N, m, w, tone)
    return o
def rib(name, m, f, R=.066, r=.0085, n=(18, 9, 0), w=w_body):
    """ห่วงผ้ารอบคอ วางตามผิวเสื้อ f"""
    for lv, k in enumerate(n):
        if k: s = (6, 4, 3)[lv]; A_ = [j / k * TAU for j in range(k)]; Y = [rim(f, R + .002, a, r * .25) for a in A_]; sheet(lv, name, [[(math.sin(a) * (R + r * math.cos(b)), y + r * math.sin(b), -.024 + math.cos(a) * (R + r * math.cos(b))) for a, y in zip(A_, Y)] for b in [i / s * TAU for i in range(s + 1)]], m, w, True, tone=.98)
def collar(f, m='top*1.08', r=.0665, open=.16, point=.03, up=.02, n=(20, 9, 0)):
    """ปกเชิ้ต: สันปกโค้งรอบคอ ปลายแหลมด้านหน้า"""
    for lv, k in enumerate(n):
        if not k: continue
        rows = [[], [], [], []]
        for j in range(k + 1):
            a = open + (TAU - 2 * open) * j / k; s, c = math.sin(a), math.cos(a); fr = float(ramp(c, .35, .97)); yt = rim(f, r + .004, a) + up * (.3 + .7 * float(ramp(min(a, TAU - a), open, open + .5)))
            for row, dr, dy in ((0, -.003, -.026), (1, .0, .0), (2, .009, -.012)): R = r + dr; rows[row].append((s * R, yt + dy, -.024 + c * R))
            R = r + .02 + .006 * fr; q = A([s * R * (1 + .12 * fr), yt - .034 - point * fr, -.024 + c * R]); q = snap(f, q, .005); rows[3].append(tuple(q))
        sheet(lv, 'ปกเสื้อ', rows, m, w_body, two=lv == 0)
def snap(f, p, lift=.004, n=6):
    """ดูดจุดมาแนบผิว f ที่ระยะ lift"""
    p = np.atleast_2d(A(p, float)); g = lambda x: f(mir(x))
    for _ in range(n): G = grad(g, p); p = p - (g(p) - lift)[:, None] * G / np.maximum((G * G).sum(1), .2)[:, None]
    return p[0] if len(p) == 1 else p
def on(lv, name, f, c, edge, m, w, lift=.0015, n=10, inner=(), dome=0., back=False):
    """แผ่นแปะบนเสื้อ c = (x, y) พิกัดจริง"""
    rows = [(c[0] + edge(i / n * TAU)[0] * r, c[1] + edge(i / n * TAU)[1] * r, r) for r in (1,) + tuple(inner) for i in range(n)] + [(c[0], c[1], 0)]; R = A(rows); s = -1 if back else 1; V = march(f, np.stack([R[:, 0], R[:, 1], np.full(len(R), .4 * s)], 1), (0, 0, -s)); N = grad(f, V, .004); N /= np.linalg.norm(N, axis=1)[:, None]; V = V + N * (lift + dome * (1 - R[:, 2] ** 2))[:, None]; T = []; L = len(inner)
    for k in range(L):
        for i in range(n): j = (i + 1) % n; a, b, c2, d = k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i; T += [(a, b, c2), (a, c2, d)]
    for i in range(n): T.append((L * n + i, L * n + (i + 1) % n, (L + 1) * n))
    return put(lv, name, V, [t[::s] for t in T], N, m, w)
def strip(lv, name, f, pts, wid, m, w, lift=.002, step=3, back=False):
    """เส้นแปะบนเสื้อ"""
    q = lib.smooth([(x, y, 0) for x, y in pts], step) if step > 1 else [Vector((x, y, 0)) for x, y in pts]; L = len(q); W = np.interp(np.linspace(0, len(pts) - 1, L), range(len(pts)), wid if np.ndim(wid) else [wid] * len(pts)); a = []; s = -1 if back else 1
    for i, v in enumerate(q): t = (q[min(L - 1, i + 1)] - q[max(0, i - 1)]).normalized(); a += [(v.x - t.y * W[i] / 2, v.y + t.x * W[i] / 2), (v.x + t.y * W[i] / 2, v.y - t.x * W[i] / 2)]
    V = march(f, [(x, y, .4 * s) for x, y in a], (0, 0, -s)); N = grad(f, V, .004); N /= np.linalg.norm(N, axis=1)[:, None]; T = []
    for i in range(L - 1): a0 = i * 2; T += [(a0, a0 + 1, a0 + 3), (a0, a0 + 3, a0 + 2)]
    n = np.cross(V[T[0][1]] - V[T[0][0]], V[T[0][2]] - V[T[0][0]]); T = T if n[2] * s > 0 else [(c, b, a) for a, b, c in T]; return put(lv, name, V + N * lift, T, N, m, w)
def panel(lv, name, f, c, w_, h_, m, w, lift=.003, nx=6, ny=3, cut=.12, taper=0.):
    """แผ่นสี่เหลี่ยมมุมมนแปะบนเสื้อ แบ่งเป็นช่องจึงโค้งตามตัว"""
    P_ = [(c[0] + w_ / 2 * u * (1 - taper * (v + 1) / 2) * (1 - cut * (abs(v) == 1)), c[1] + h_ / 2 * v * (1 - cut * (abs(u) == 1)), .4) for v in np.linspace(-1, 1, ny + 1) for u in np.linspace(-1, 1, nx + 1)]; V = march(f, P_, (0, 0, -1)); N = grad(f, V, .004); N /= np.linalg.norm(N, axis=1)[:, None]; n = nx + 1; T = []
    for i in range(ny):
        for j in range(nx): a = i * n + j; T += [(a, a + 1, a + n + 1), (a, a + n + 1, a + n)]
    return put(lv, name, V + N * lift, T, N, m, w)
box_ = lambda w, h, e=5: (lambda a: (math.copysign(abs(math.cos(a)) ** (2 / e), math.cos(a)) * w / 2, math.copysign(abs(math.sin(a)) ** (2 / e), math.sin(a)) * h / 2)); disc_ = lambda r: (lambda a: (math.cos(a) * r, math.sin(a) * r))
TOPB = ((-.5, .78, -.2), (.5, 1.44, .22))
def armline(p): return np.linalg.norm((p - SH) - along(p)[:, None] * ARM, axis=1)
def cuff_(u1): return lambda p: (lambda q: np.where(armline(q) < .12, along(q) - u1, -.1))(mir(p))
def neck_(R=.066): return lambda p: np.where(p[:, 1] > 1.26, R - np.hypot(p[:, 0], p[:, 2] + .024), -.1)   # วงคอเสื้อ
def rim(f, R, a, lift=0.): return float(march(lambda p: f(mir(p)), (math.sin(a) * R, 1.52, -.024 + math.cos(a) * R), (0, -1, 0))[0][1]) + lift   # ความสูงของผิวเสื้อที่วงคอ
def cloth(name, f, hem, m='top', tris=(900, 210, 74), u1=None, cuts=(), w=w_top, h=.0095, sym=True, keep=None, tone=None, seam=.9, neck=None):
    """เสื้อหนึ่งตัว: ชายเสื้อที่ hem ปลายแขนที่ u1 (สนาม f ต้องยาวเลยออกไป) seam = ความเข้มของตะเข็บชาย"""
    g = lambda p: np.maximum(f(mir(p)), hem - .03 - p[:, 1]); a, b = A(TOPB[0]), A(TOPB[1]); a[1] = hem - .05; b[0] = -a[0]; low = lambda p: hem - p[:, 1]; tr = [low, neck or neck_()]; cs = list(cuts); sm_ = [lambda p: hem + .013 - p[:, 1]]
    if u1 is not None: a[0] = -(SH[0] + ARM[0] * u1 + .12); b[0] = -a[0]; a[1] = min(a[1], SH[1] + ARM[1] * u1 - .11); tr.append(cuff_(u1)); sm_.append(cuff_(u1 - .013))
    kp = keep or (lambda V: (lambda q: np.clip(.3 + .8 * np.exp(-((along(q) - u1) / .022) ** 2) * (armline(q) < .1) if u1 is not None else np.full(len(V), .3), 0, 1))(mir(V))); mm = m if callable(m) else (lambda c: [m] * len(c)); mt = (lambda c: [x + f'*{seam}' if '*' not in x and x[0] != '#' and e else x for x, e in zip(mm(c), np.max([q(c) for q in sm_], 0) > 0)]) if seam else mm
    skin(name, g, a, b, tris, mt, w, h, cuts=cs + (sm_ if seam else []), sym=sym, keep=kp, tone=tone, trim=tr); return g

def T_tee(name='tee', stripe=False):
    begin('top_' + name); f = lambda q: crumple(q, sm(trunk(q, LOOSE, .05), sleeve(q, .185, .058, .07), .045)); g = cloth('เสื้อ', f, .842, u1=.185, cuts=lines(1.085, 1.155, 1.172, 1.186) if stripe else (), m=(lambda c: ['acc' if within(y, (1.085, 1.155), (1.172, 1.186)) and abs(x) < .165 - .1 * max(0, y - 1.1) else 'top' for x, y, z in c]) if stripe else 'top'); rib('ขอบคอ', 'top*.84', f); arms(.15, end=.185); return g
def T_blouse():
    begin('top_blouse'); f = lambda q: crumple(q, sm(trunk(q, SLIM, .044, .95), sleeve(q, .14, .049, .06), .038), .8); g = cloth('เสื้อ', f, .955, u1=.14, neck=neck_(.054)); collar(f, r=.0545, point=.022, up=.017); arms(.112, .88, end=.14)
    strip(0, 'สาบ', g, [(0, 1.352), (0, 1.2), (0, 1.0)], .014, 'top*.93', w_body, .002, 3); [on(0, f'กระดุม{i}', g, (0, 1.325 - i * .062), disc_(.0045), '#c9ccd6/0', w_body, .0045, 6) for i in range(5)]; return g

# ---------------------------------------------------------------- ช่วงล่าง
def bare(q, s=1.): return uni(.03, chain(q, [HIP, KN, AN], [.077 * s, .05 * s, .032 * s], .03), ell(q, (.097, .35, -.024), (.042 * s, .1, .043 * s)))
def sneaker(q):
    c = q - A([.1, 0, 0]); a = math.radians(6); c = np.stack([c[:, 0] * math.cos(a) - c[:, 2] * math.sin(a), c[:, 1], c[:, 0] * math.sin(a) + c[:, 2] * math.cos(a)], 1); up = uni(.03, ell(c, (0, .044, -.03), (.041, .05, .05)), ell(c, (0, .036, .088), (.0435, .037, .078)), cone(c, (0, .06, .02), (0, .098, -.018), .036, .04)); w = .043 + .005 * np.cos((c[:, 2] - .1) * 16)
    d2 = np.hypot(c[:, 0] / w * .045, np.maximum(np.abs(c[:, 2] - .048) - .083, 0)) - .045; return sm(up, sM(d2, np.abs(c[:, 1] - .012) - .0125, .006), .005)
def shoes(kind='sneaker', tris=(330, 80, 26)):
    if kind == 'sneaker':
        for k in (1, -1): cut = lambda p: p[:, 1] - .0265; skin(f'รองเท้า{k}', lambda p: np.maximum(sneaker(p * A([k, 1, 1])), p[:, 1] - .108), (.03 if k > 0 else -.175, -.01, -.1), (.175 if k > 0 else -.03, .125, .2), [n // 2 for n in tris], lambda c: ['#f3f1ea/0' if y < .0265 else 'shoe' for y in c[:, 1]], w_legs, .0085, cuts=[cut], sym=False, drop=lambda c: c[:, 1] > .104)
def slack(q, r, hem, prof=([.8, .87, .93, 1.0], [.15, .15, .142, .131], [.108, .107, .1, .092]), bag=0.):
    d = np.maximum(loft2(q, *prof, cz=-.006), .83 - q[:, 1]); d = sm(d, ell(q, (.058, .872, -.05), (.066, .068, .054)), .04); leg = chain(q, [(.078, .845, -.004), (.086, .7, .004), KN + A([.002, 0, 0]), (.1, hem, -.012)], [min(r[0], .084), r[0] - .006, r[1], r[2]], .03); d = sm(d, leg, .03)
    d = d + fold(q, KN + A([0, .03, .05]), (0, 1, .25), .05, .005, (.07, .09, .06)) + fold(q, KN + A([0, -.01, -.05]), (.2, 1, -.1), .042, .0065, (.07, .08, .05)) + fold(q, (.1, hem + .06, .01), (.15, 1, .1), .036, .0055, (.08, .055, .08)) + fold(q, (.05, .84, .08), (.75, .6, 0), .04, .005, (.07, .05, .05)); return np.maximum(sM(d, q[:, 1] - 1.002, .024), hem - .03 - q[:, 1])
SOFT = lambda V, N: tone_of(V, N, .38)
LID = lambda c: (c[:, 1] > .985) & (np.hypot(c[:, 0] / 1.32, c[:, 2]) < .072)   # ฝาด้านในเอว ไม่มีใครเห็น
def L_pants(name, r=(.09, .067, .06), hem=.07, m='low', shoe='sneaker', belt=None, cuff=None, cuts=(), tris=(720, 180, 66)):
    begin('low_' + name); f = lambda p: slack(mir(p), r, hem); ends = [lambda p: hem - p[:, 1]]; sew = lambda p: hem + .02 - p[:, 1]; skin('กางเกง', f, (-.24, hem - .06, -.2), (.24, 1.06, .2), tris, m if callable(m) or m[0] == '#' else lambda c: [m + ('*.88' if e else '') for e in sew(c) > 0], w_legs, .0095, cuts=list(cuts) + [sew], trim=ends, drop=LID, tone=SOFT); shoes(shoe); return f
def L_skirt(name, ys, rx, rz, pleat=0, m='low', cuts=(), tris=(460, 130, 50), shoe='sneaker', leg=True, amp=.045, low=.35, split=.12, cz=-.006):
    begin('low_' + name); y0 = ys[0]
    def f(p):
        d = loft2(p, ys, rx, rz, cz)
        if pleat: a = np.arctan2(p[:, 0], p[:, 2]); t = (a / TAU * pleat) % 1; k = ramp(-p[:, 1], -.93, -.72); d = d - amp * k * (np.abs(t * 2 - 1) - .5) * .35
        return np.maximum(sM(d, p[:, 1] - 1.002, .024), y0 - .03 - p[:, 1])
    skin('กระโปรง', f, (-.3, y0 - .06, -.27), (.3, 1.06, .27), tris, m, lambda p: w_skirt(p, low, split), .0095, cuts=cuts, sym=not pleat, trim=[lambda p: y0 - p[:, 1]], drop=LID)
    for lv, n in ((0, 14), (1, 10), (2, 7)): k = .985; yc = y0 + .012; a_, b_ = (float(smo(A([yc]), ys, r)[0]) for r in (rx, rz)); sheet(lv, 'ใต้กระโปรง', [[(math.sin(t) * a_ * s * k, yc, cz + math.cos(t) * b_ * s * k) for t in [i / n * TAU for i in range(n)]] for s in (1, .001)], 'low*.5', lambda p: w_skirt(p, low, split), True, tone=1., flip=True)   # ปิดใต้กระโปรงไว้เสมอ
    if leg: g = lambda p: bare(mir(p), .93) + .016 * ramp(p[:, 1], y0 - .03, y0 + .02); skin('ขา', g, (-.2, .04, -.13), (.2, y0 + .12, .13), (300, 80, 26), 'skin', w_legs, .009, trim=[lambda p: p[:, 1] - y0 - .06, lambda p: .06 - p[:, 1]], tone=lambda V, N: tone_of(V, N, .34))
    shoes(shoe); return f

# ================================================================ ตู้เสื้อผ้า
def lines(*ys): return [(lambda v: lambda p: v - p[:, 1])(y) for y in ys]   # เส้นตัดแนวนอนหลายระดับ (ตัดทีละเส้น ขอบลายจึงคม)
def within(y, *bs): return any(a < y < b for a, b in bs)
def long_arm(q, r, u1=.447, k=.02): return np.maximum(chain(q, [SH - ARM * .02, EL, WR + ARM * .03], r, k), along(q) - u1 - .03)
def elbow(q, d, k=1.): return d + fold(q, EL + A([-.02, .02, .03]), ARM, .042, .0055 * k, (.07, .08, .07)) + fold(q, SH + ARM * .4, ARM, .036, .0045 * k, (.07, .07, .07), (.2, 0, .3))
def T_stripe(): T_tee('stripe', True)
def T_polo():
    begin('top_polo'); f = lambda q: crumple(q, sm(trunk(q, LOOSE, .05), sleeve(q, .175, .055, .066), .045), .8); g = cloth('เสื้อ', f, .845, u1=.175, seam=.82); collar(f, 'acc', r=.0665, point=.028); arms(.145, end=.175)
    strip(0, 'สาบ', g, [(0, 1.345), (0, 1.28), (0, 1.22)], .024, 'top*.9', w_body, .002, 2); [on(0, f'กระดุม{i}', g, (0, 1.32 - i * .042), disc_(.0045), '#f3f1ea/0', w_body, .0045, 6) for i in range(2)]
def T_shirt():
    begin('top_shirt'); f = lambda q: elbow(q, crumple(q, sm(trunk(q, TUCK, .05), long_arm(q, [.053, .046, .035]), .042), .9)); g = cloth('เสื้อ', f, .95, u1=.445, cuts=[lambda p: .402 - along(mir(p))], m=lambda c: ['top*1.06' if (al > .402) & (r < .09) else 'top' for al, r in zip(along(mir(c)), armline(mir(c)))], tris=(1050, 240, 76), seam=None, w=w_body)
    collar(f, r=.0665); arms(.425, end=.445); strip(0, 'สาบ', g, [(0, 1.345), (0, 1.2), (0, 1.0)], .022, 'top*.93', w_body, .0018, 3); [on(0, f'กระดุม{i}', g, (0, 1.315 - i * .064), disc_(.005), '#d5d7df/0', w_body, .0042, 6) for i in range(5)]
    panel(0, 'กระเป๋า', g, (.066, 1.196), .066, .072, 'top*.94', w_body, .003, 3, 3); strip(0, 'ปากกระเป๋า', g, [(.034, 1.226), (.098, 1.226)], .007, 'top*.8', w_body, .0035, 1)
def T_blouse2():
    begin('top_office'); f = lambda q: elbow(q, crumple(q, sm(trunk(q, SLIM, .043, .95), long_arm(q, [.046, .041, .031], .3), .036), .7), .5); g = cloth('เสื้อ', f, .955, u1=.3, neck=neck_(.054), w=w_body); collar(f, r=.0545, point=.02, up=.016); arms(.275, .88, end=.3)
    strip(0, 'สาบ', g, [(0, 1.35), (0, 1.2), (0, 1.0)], .014, 'top*.92', w_body, .0018, 3); [on(0, f'กระดุม{i}', g, (0, 1.32 - i * .06), disc_(.0045), '#c9ccd6/0', w_body, .0042, 6) for i in range(5)]
def T_hoodie():
    begin('top_hoodie'); PR = (LOOSE[0], [v + .008 for v in LOOSE[1]], [v + .008 for v in LOOSE[2]]); hd = lambda q: sM(ell(q, (0, 1.345, -.082), (.108, .07, .062)), -ell(q, (0, 1.4, -.05), (.078, .05, .05)), .02)
    f = lambda q: elbow(q, crumple(q, sm(sm(trunk(q, PR, .056), long_arm(q, [.062, .055, .043]), .045), hd(q), .02), 1.1), 1.2); m = lambda c: ['top*.82' if e else 'top' for e in (c[:, 1] < .885) | ((along(mir(c)) > .418) & (armline(mir(c)) < .1))]
    g = cloth('เสื้อ', f, .84, u1=.452, cuts=[lambda p: .885 - p[:, 1], lambda p: np.where(armline(mir(p)) < .12, along(mir(p)) - .418, -.1)], m=m, tris=(1150, 260, 80), seam=None, neck=neck_(.07)); rib('ขอบคอ', 'top*.86', f, .07, .012); arms(.43, end=.452)
    panel(0, 'กระเป๋าหน้า', g, (0, .985), .22, .125, 'top*.88', w_top, .006, 8, 4, .06, .3); both(lambda s: strip(0, f'เชือก{s}', g, [(s * .026, 1.335), (s * .032, 1.28), (s * .03, 1.2)], .0075, '#f3f1ea/0', w_body, .006, 3))
def armhole(c, r): return lambda p: (lambda q: np.minimum(ell(q, c, r), np.where(q[:, 1] > .9, .012 - (q - A([.15, 1.2, 0])) @ A([.94, .342, 0]), .1) - 9 * (along(q) > .3) * (armline(q) < .12)))(mir(p))   # < 0 = พ้นรูแขนเสื้อออกไป
def T_tank():
    begin('top_tank'); PR = ([.8, .88, .96, 1.06, 1.16, 1.25, 1.32, 1.4], [.166, .168, .162, .154, .15, .146, .114, .05], [.126, .128, .124, .116, .108, .104, .08, .046]); f0 = lambda q: trunk(q, PR, .053, belly=1.06); hole = armhole((.182, 1.262, -.012), (.066, .112, .14)); neck = lambda p: (lambda q: np.maximum(np.hypot(q[:, 0], (q[:, 1] - 1.392) * .74) - .082, 1.2 - q[:, 1]))(p)
    f = lambda q: sm(sm(f0(q), arm_(q, 1.1), .045), hand(q), .01) - .004 * ((hole(q) > 0) & (neck(q) > 0)); g = lambda p: np.maximum(f(mir(p)), .81 - p[:, 1]); isc = lambda c: (hole(c) > 0) & (neck(c) > 0); hem = lambda p: .842 - p[:, 1]
    skin('ตัวกับแขน', g, (-.6, .79, -.22), (.6, 1.44, .24), (1500, 330, 104), lambda c: [('top*.86' if (min(h, n) < .012 or y < .856) else 'top') if h > 0 and n > 0 else 'skin' for h, n, y in zip(hole(c), neck(c), c[:, 1])], w_top, .0095, cuts=[hole, neck, lambda p: hole(p) - .012, lambda p: neck(p) - .012], trim=[hem, neck_(.052)], keep=lambda V: np.where(along(mir(V)) > .44, 1, .25), tone=SOFT)
def T_granny():
    begin('top_granny'); PR = ([.8, .88, .96, 1.06, 1.16, 1.25, 1.32, 1.4], [.182, .176, .166, .155, .149, .14, .105, .045], [.14, .136, .126, .114, .11, .1, .074, .041]); hole = armhole((.17, 1.262, -.012), (.058, .098, .13)); neck = lambda p: np.maximum(sup(p, (0, 1.37, -.0), (.078, .088, .3), 3), 1.2 - p[:, 1])
    f = lambda q: sm(sm(trunk(q, PR, .043, .8), arm_(q, .98), .04), hand(q), .01) - .005 * ((hole(q) > 0) & (neck(q) > 0)); g = lambda p: np.maximum(f(mir(p)), .8 - p[:, 1]) + .003 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 22) * ramp(-p[:, 1], -1.1, -.9); fr = lambda c: np.minimum(np.where(hole(c) > 0, hole(c), 9), np.where(neck(c) > 0, neck(c), 9))
    skin('ตัวกับแขน', g, (-.6, .77, -.24), (.6, 1.44, .22), (1500, 330, 104), lambda c: ['skin' if h < 0 or n < 0 else 'acc' if e < .012 else 'top' for h, n, e in zip(hole(c), neck(c), fr(c))], w_top, .0095, cuts=[hole, neck, lambda p: hole(p) - .012, lambda p: neck(p) - .012], trim=[lambda p: .82 - p[:, 1], neck_(.044)], keep=lambda V: np.where(along(mir(V)) > .44, 1, .25), sym=False, tone=SOFT)
    [on(0, f'กระดุม{i}', g, (0, 1.24 - i * .062), disc_(.0055), 'acc', w_top, .003, 6) for i in range(6)]; R = np.random.default_rng(4); [on(0, f'ดอก{i}', g, (x, y), disc_(.0095), 'acc', w_top, .002, 5) for i, (x, y) in enumerate([(-.075, 1.18), (.07, 1.15), (-.045, 1.1), (.105, 1.06), (-.11, 1.05), (.045, 1.03), (-.07, .99), (.1, .96), (-.12, .93), (.05, .92), (-.05, .88), (.12, .87)])]
def T_dress():
    begin('top_dress'); neck = lambda p: np.maximum(np.hypot(p[:, 0], (p[:, 1] - 1.385) * .82) - .076, 1.2 - p[:, 1]); f = lambda q: crumple(q, sm(trunk(q, SLIM, .043, .95), sleeve(q, .1, .049, .064), .036), .6); g = cloth('เสื้อ', f, .955, u1=.1, neck=neck_(.046), cuts=[neck, lambda p: neck(p) - .01], m=lambda c: ['skin' if n < 0 else 'top*.86' if n < .01 else 'top' for n in neck(c)], w=w_body); arms(.075, .88, end=.1)
def T_apron(name='apron', base=True):
    begin('top_' + name); f = lambda q: crumple(q, sm(trunk(q, LOOSE, .05), sleeve(q, .185, .056, .069), .045)); g = cloth('เสื้อ', f, .842, u1=.185); rib('ขอบคอ', 'top*.84', f); arms(.15, end=.185); ys, hw = [1.262, 1.2, 1.12, 1.06, 1.03, .95, .85, .72, .6], [30, 34, 40, 72, 96, 97, 92, 84, 78]
    RX = lambda y: smo(A([y]), [.55, .7, .84, .95, 1.06, 1.16, 1.27], [.196, .196, .194, .176, .161, .158, .153])[0]; RZ = lambda y: smo(A([y]), [.55, .7, .84, .95, 1.06, 1.16, 1.27], [.168, .163, .15, .134, .121, .118, .113])[0]; wa = lambda p: np.where((p[:, 1] > .95)[:, None], w_body(p), w_skirt(p, .15))
    for lv, (nr, nc) in enumerate(((9, 13), (5, 7), (3, 5))): Y = np.interp(np.linspace(0, 8, nr), range(9), ys); H = np.interp(np.linspace(0, 8, nr), range(9), hw); sheet(lv, 'ผ้ากันเปื้อน', [[(math.sin(math.radians(t * h)) * RX(y), y, -.006 + math.cos(math.radians(t * h)) * RZ(y) + .004) for t in np.linspace(-1, 1, nc)] for y, h in zip(Y, H)], 'acc', wa, flip=True, two=lv == 0)
    panel(0, 'กระเป๋า', lambda p: loft2(p, [.7, .95, 1.06], [.196, .176, .161], [.163, .134, .121], -.002), (0, .9), .18, .125, 'acc*.85', wa, .004, 8, 3)
    loop = [snap(f, q, .004) for q in [(.072, 1.262, .13), (.078, 1.32, .09), (.078, 1.4, .03), (.076, 1.41, -.03), (.06, 1.38, -.08), (0, 1.34, -.1)]]; pts = loop + [q * A([-1, 1, 1]) for q in loop[-2::-1]]; ribbon(0, 'สายคล้อง', f, pts, .017, 'acc*.85', w_body); ribbon(0, 'สายเอว', f, [snap(f, (math.sin(a) * .2, 1.035, math.cos(a) * .2), .006) for a in np.linspace(math.radians(96), math.radians(264), 11)], .016, 'acc*.85', w_body)
    for s in (1, -1): ribbon(0, f'โบ{s}', f, [snap(f, (s * x, y, -.2), l) for x, y, l in ((.004, 1.035, .01), (.035, 1.056, .018), (.056, 1.034, .012), (.03, 1.02, .016), (.004, 1.033, .01))], .013, 'acc*.8', w_body); ribbon(0, f'หางโบ{s}', f, [snap(f, (s * x, y, -.2), .008) for x, y in ((.004, 1.03), (.018, .98), (.026, .92))], .014, 'acc*.8', w_body)
def ribbon(lv, name, f, pts, wid, m, w, n=None, cols=1, cell=None):
    """ริบบิ้นแนบผิว f: ผืนตั้งฉากกับแนวเส้น แบ่งขวาง cols ช่อง"""
    p = A([tuple(v) for v in lib.smooth([tuple(q) for q in pts], 2)], float) if n is None else A(pts, float); L = len(p); rows = [[] for _ in range(cols + 1)]; G = grad(lambda x: f(mir(x)), p, .004); G /= np.linalg.norm(G, axis=1)[:, None]
    for i in range(L):
        t = unit(p[min(L - 1, i + 1)] - p[max(0, i - 1)]); u = unit(np.cross(G[i], t)) * wid / 2
        for k in range(cols + 1): rows[k].append(p[i] + u * (1 - 2 * k / cols))
    a, b, c = A(rows[0][0]), A(rows[0][1]), A(rows[1][1]); return sheet(lv, name, rows, m, w, cell=cell, flip=np.cross(b - a, c - a) @ G[0] < 0)
def T_vest():
    """เสื้อแขนยาวทับด้วยเสื้อกั๊ก: วินมอเตอร์ไซค์ หรือเจ้าหน้าที่ (แถบสะท้อนแสง)"""
    begin('top_vest'); f = lambda q: elbow(q, crumple(q, sm(trunk(q, LOOSE, .05), long_arm(q, [.055, .048, .037]), .045))); g = cloth('เสื้อ', f, .845, u1=.445, tris=(820, 200, 72), seam=None); collar(f, r=.0665); arms(.425, end=.445); PV = (LOOSE[0], [v + .013 for v in LOOSE[1]], [v + .013 for v in LOOSE[2]])
    v = lambda q: trunk(q, PV, .062); hole = lambda p: (lambda q: ell(q, (.193, 1.27, -.012), (.082, .15, .17)))(mir(p)); wide = lambda p: .017 + .3 * np.maximum(p[:, 1] - 1.13, 0); gap = lambda p: np.where(p[:, 2] > 0, wide(p) - np.abs(p[:, 0]), -.1); edge = [(lambda s: lambda p: np.where(p[:, 2] > 0, wide(p) - s * p[:, 0], -.1))(s) for s in (1, -1)]; V1 = [(lambda v: lambda p: np.where(p[:, 1] > 1.1, np.abs(p[:, 0]) - v, .1))(v) for v in (.076, .108)]
    skin('กั๊ก', lambda p: np.maximum(v(mir(p)), .84 - p[:, 1]), (-.3, .82, -.22), (.3, 1.44, .24), (760, 160, 56), lambda c: ['#eef2ea/8' if within(y, (.985, 1.025), (1.085, 1.125)) or y > 1.125 and .076 < abs(x) < .108 else 'acc' for x, y, z in c], w_top, .0095, cuts=lines(.985, 1.025, 1.085, 1.125) + V1, pre=edge, trim=[lambda p: .87 - p[:, 1], neck_(.08), lambda p: -hole(p), gap], sym=False)

# ---------------------------------------------------------------- ช่วงล่าง
def leg_in(p): return mir(p)
def L_jeans(): L_pants('jeans', (.09, .067, .059), .07, m=lambda c: ['low*1.45' if y < .098 else 'low' for y in c[:, 1]], cuts=[lambda p: .098 - p[:, 1]], shoe=None)
def L_slacks(): L_pants('slacks', (.094, .072, .067), .052, m=lambda c: ['#2b2126/8' if .957 < y < .988 else 'low' for y in c[:, 1]], cuts=lines(.957, .988), shoe=None); on(0, 'หัวเข็มขัด', lambda p: slack(mir(p), (.094, .072, .067), .052), (0, .972), box_(.036, .026), '#c9b06a/8', w_legs, .004, 8)
def L_track(): L_pants('track', (.091, .073, .062), .062, m=lambda c: ['acc' if -.02 < z < .008 and abs(x) > (.1 if y < .8 else .11) else 'low' for x, y, z in c], cuts=[(lambda v: lambda p: np.where(np.abs(p[:, 0]) > .095, p[:, 2] - v, .1))(v) for v in (-.02, .008)], shoe=None)
def L_shorts():
    begin('low_shorts'); f = lambda p: slack(mir(p), (.099, .092, .08), .46); hem = .5; skin('กางเกง', f, (-.24, .42, -.2), (.24, 1.06, .2), (520, 140, 56), lambda c: ['low*.86' if y < hem + .018 else 'low' for y in c[:, 1]], w_legs, .0095, cuts=[lambda p: hem + .018 - p[:, 1]], trim=[lambda p: hem - p[:, 1]], drop=LID, tone=SOFT); calves(hem + .27)
def calves(y1, s=1., tris=(320, 80, 26)): g = lambda p: bare(mir(p), s); skin('ขา', g, (-.2, .04, -.13), (.2, y1 + .06, .13), tris, 'skin', w_legs, .009, trim=[lambda p: p[:, 1] - y1, lambda p: .075 - p[:, 1]], tone=lambda V, N: tone_of(V, N, .3))
def L_pleat(): L_skirt('pleat', [.44, .6, .8, .9, 1.0], [.205, .19, .163, .148, .131], [.17, .155, .125, .107, .092], pleat=18, shoe=None)
def L_pencil(): L_skirt('pencil', [.5, .62, .75, .86, .93, 1.0], [.134, .146, .157, .16, .149, .13], [.102, .114, .125, .125, .108, .09], shoe=None, low=0, split=.05)
def L_aline(): L_skirt('aline', [.5, .65, .8, .9, 1.0], [.238, .208, .174, .149, .126], [.198, .17, .136, .11, .088], pleat=9, amp=.09, shoe=None)
def L_sarong(): L_skirt('sarong', [.1, .3, .55, .75, .87, 1.0], [.137, .143, .15, .157, .158, .133], [.114, .12, .126, .13, .125, .094], shoe=None, leg=False, low=.92, m=lambda c: ['acc' if within(y, (.15, .235), (.255, .272)) else 'low' for y in c[:, 1]], cuts=lines(.15, .235, .255, .272))
def L_baggy():
    B = ((.285, .335), (.36, .378), (.59, .64), (.665, .683)); f = lambda p: (lambda q: np.maximum(sM(sm(sm(np.maximum(loft2(q, [.7, .8, .87, .93, 1.0], [.165, .16, .152, .142, .131], [.125, .116, .108, .1, .092], cz=-.006), .72 - q[:, 1]), chain(q, [(.076, .85, -.004), (.094, .66, .002), KN + A([.01, .02, 0]), (.102, .17, -.012), (.1, .07, -.012)], [.084, .098, .087, .076, .042], .03), .035), ell(q, (.06, .872, -.05), (.07, .07, .055)), .04), q[:, 1] - 1.002, .024), .05 - q[:, 1]) + fold(q, (.1, .2, .02), (.2, 1, .2), .05, .007, (.1, .1, .1)) + fold(q, (.1, .55, .06), (.5, 1, 0), .07, .006, (.1, .2, .1)))(mir(p))
    begin('low_baggy'); skin('กางเกง', f, (-.26, .03, -.2), (.26, 1.06, .2), (760, 180, 66), lambda c: ['acc' if within(y, *B) else 'low*.8' if y < .108 else 'low' for y in c[:, 1]], w_legs, .0095, cuts=lines(.108, *[y for b in B for y in b]), trim=[lambda p: .078 - p[:, 1]], drop=LID, tone=SOFT)

# ---------------------------------------------------------------- รองเท้า
def foot_(c): d = uni(.03, ell(c, (0, .043, -.03), (.034, .043, .042)), ell(c, (0, .03, .06), (.038, .026, .075)), cone(c, (0, .06, -.012), (0, .135, -.016), .036, .032)); return sM(d, .006 - c[:, 1], .006) + .0016 * np.cos(c[:, 0] * 330) * ramp(c[:, 2], .085, .115)
def turned(q, a=6): c = q - A([.1, 0, 0]); a = math.radians(a); return np.stack([c[:, 0] * math.cos(a) - c[:, 2] * math.sin(a), c[:, 1], c[:, 0] * math.sin(a) + c[:, 2] * math.cos(a)], 1)
def slab(c, y0, y1, w=.043, z0=-.076, z1=.137, r=.004): W = w + .0045 * np.cos((c[:, 2] - .11) * 16); d2 = np.hypot(c[:, 0] / W * w, np.maximum(np.abs(c[:, 2] - (z0 + z1) / 2) - (z1 - z0) / 2 + w, 0)) - w; return sM(d2, np.abs(c[:, 1] - (y0 + y1) / 2) - (y1 - y0) / 2, r)
def pair(name, f, m, tris, cuts=(), top=.108, h=.008):
    for k in (1, -1): kk = A([k, 1, 1]); skin(f'{name}{k}', lambda p: f(turned(p * kk)), (.03 if k > 0 else -.175, -.01, -.1), (.175 if k > 0 else -.03, top + .04, .19), [n // 2 for n in tris], (lambda c: m(turned(c * kk))) if callable(m) else m, w_legs, h, cuts=[(lambda g: lambda p: g(turned(p * kk)))(g) for g in cuts], sym=False, trim=[lambda p: p[:, 1] - top])
def S_sneaker(): begin('shoe_sneaker'); up = lambda c: uni(.03, ell(c, (0, .044, -.03), (.04, .05, .046)), ell(c, (0, .036, .066), (.0425, .037, .07)), cone(c, (0, .06, .012), (0, .11, -.016), .036, .041)); cut = lambda c: c[:, 1] - .0265; pair('ผ้าใบ', lambda c: sm(up(c), slab(c, -.001, .026, .0445), .005), lambda c: ['#f3f1ea/0' if y < .0265 else 'shoe*.8' if abs(x) < .013 and .02 < z < .085 and y > .05 else 'shoe' for x, y, z in c], (460, 90, 28), [cut])
def S_leather(): begin('shoe_leather'); up = lambda c: uni(.028, ell(c, (0, .042, -.03), (.036, .045, .044)), ell(c, (0, .032, .075), (.037, .029, .076)), cone(c, (0, .055, .0), (0, .1, -.016), .034, .036)); pair('หนัง', lambda c: sm(up(c), slab(c, -.001, .018, .04, -.074, .15), .004), lambda c: ['#17151a/0' if y < .0185 else 'shoe' for y in c[:, 1]], (360, 80, 26), [lambda c: c[:, 1] - .0185], .1)
def S_sandal():
    begin('shoe_sandal'); pair('เท้า', lambda c: foot_(c - A([0, .014, 0])), 'skin', (420, 80, 24), top=.12); pair('พื้นแตะ', lambda c: slab(c, -.001, .0195, .044, -.078, .142), lambda c: ['shoe*.7' if y < .012 else 'shoe' for y in c[:, 1]], (150, 40, 0), h=.009); ft = lambda p: foot_(turned(p) - A([0, .014, 0]))
    for s in (1, -1):
        for z in (1, -1): ribbon(0, f'หู{s}{z}', ft, [snap(ft, q, .004) * A([s, 1, 1]) for q in ((.1 + z * .042, .034, .03), (.1 + z * .03 + .006, .06, .055), (.108, .056, .09))], .013, 'shoe*.7', w_legs, 1)
def S_flat(): begin('shoe_flat'); lid = lambda c: np.where((c[:, 2] > -.03) & (c[:, 2] < .085), c[:, 1] - .036 - .9 * np.abs(c[:, 0]) - .55 * np.maximum(c[:, 2] - .05, 0), c[:, 1] - .058); pair('เท้า', lambda c: foot_(c - A([0, .008, 0])), lambda c: ['shoe' if d < 0 else 'skin' for d in lid(c)], (460, 90, 26), [lid], .12); pair('พื้น', lambda c: np.minimum(slab(c, .004, .015, .037, -.07, .132), rbox(c, (0, .008, -.052), (.05, .018, .036), .004)), '#1b181c/0', (110, 30, 0), h=.009)

# ================================================================ ของติดตัว หมวก และของในมือ
def turn(lv, name, c, ax, prof, m, w, n=10, ref=None, squash=1., two=False, cell=None):
    """หมุนหน้าตัด [(ระยะตามแกน, รัศมี)] รอบแกน ax ที่จุด c"""
    ax = unit(A(ax, float)); u = unit(np.cross(ax, A(ref, float) if ref is not None else (Z if abs(ax[2]) < .8 else X))); v = np.cross(ax, u); c = A(c, float); return sheet(lv, name, [[c + ax * d + (u * math.cos(i / n * TAU) + v * math.sin(i / n * TAU) * squash) * max(r, 1e-5) for i in range(n)] for d, r in prof], m, w, True, two, 1., flip=prof[-1][0] < prof[0][0], cell=cell)
def rod(lv, name, pts, r, m, w, n=5, step=1):
    q = [A(tuple(v)) for v in lib.smooth([tuple(p) for p in pts], step)] if step > 1 else [A(p, float) for p in pts]; L = len(q); R = np.interp(np.linspace(0, len(pts) - 1, L), range(len(pts)), r if np.ndim(r) else [r] * len(pts)); rows = []; u = None
    for i, p in enumerate(q): t = unit(q[min(L - 1, i + 1)] - q[max(0, i - 1)]); u = unit(np.cross(t, Y if abs(t[1]) < .9 else X)) if u is None else unit(u - t * (u @ t)); v = np.cross(t, u); rows.append([p + (u * math.cos(j / n * TAU) + v * math.sin(j / n * TAU)) * R[i] for j in range(n)])
    return sheet(lv, name, [[q[0]] * n] + rows + [[q[-1]] * n], m, w, True, tone=1.)
def brick(lv, name, c, ax, s, m, w):
    """กล่อง: ax = แกนสามทิศ s = ขนาด"""
    c = A(c, float); a, b, d = [unit(A(v, float)) * k / 2 for v, k in zip(ax, s)]
    for n, u, v in ((a, b, d), (-a, d, b), (b, d, a), (-b, a, d), (d, a, b), (-d, b, a)): V = [c + n + u * x + v * y for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; put(lv, name, V, [(0, 1, 2), (0, 2, 3)], [unit(n)] * 4, m, w, 1.)
hq = lambda x, y, z: HC + A([x, y, z])   # จุดเทียบกลางหัว
HEADW = w_one('head')
def on_face(f, x, y, lift): v = march(f, hq(x, y, .2), (0, 0, -1))[0]; n = unit(grad(f, v[None], .004)[0]); return v + n * lift
def F_glasses(name='glasses', m='#2a2a33/8', rx=.0255, ry=.0215, lens=None):
    begin('face_' + name); f = lambda p: face(p, **HD['m'])
    for s in (1, -1):
        z = max(on_face(f, s * x, .004, 0)[2] for x in (.02, .036, .05)) + .012; c = hq(s * .0365, .004, 0); c[2] = z; g = lambda a, k=1.: (c[0] + math.copysign(abs(math.cos(a)) ** .8, math.cos(a)) * rx * k, c[1] + math.copysign(abs(math.sin(a)) ** .8, math.sin(a)) * ry * k, z - abs(math.cos(a)) * .003 * (math.cos(a) * s > 0) * 3)
        for lv, n in ((0, 14), (1, 8)): sheet(lv, f'กรอบ{s}', [[g(j / n * TAU, k) for j in range(n)] for k in (1.09, .93)], m, HEADW, True, True, 1.)
        if lens: sheet(0, f'เลนส์{s}', [[g(j / 12 * TAU, k) for j in range(12)] for k in (1., .5, .001)], lens, HEADW, True, tone=1.); sheet(1, f'เลนส์{s}', [[g(j / 8 * TAU, k) for j in range(8)] for k in (1., .001)], lens, HEADW, True, tone=1.)
        rod(0, f'ขา{s}', [(c[0] + s * rx * 1.04, c[1] + .006, z - .008), hq(s * .083, .008, .03), hq(s * .0925, .008, -.012)], .0028, m, HEADW, 4)
    rod(0, 'สะพาน', [hq(-.011, .009, 0) * (1, 1, 0) + (0, 0, z), hq(0, .0125, 0) * (1, 1, 0) + (0, 0, z + .002), hq(.011, .009, 0) * (1, 1, 0) + (0, 0, z)], .0026, m, HEADW, 4)
def F_shades(): F_glasses('shades', '#1c1c24/8', .0275, .0225, '#20242e/10')
def F_mask():
    begin('face_mask'); f = lambda p: face(p, **HD['f']); rg = lambda p: (lambda q: np.maximum(np.maximum(q[:, 1] + .02 + 1.6 * np.maximum(q[:, 0] - .01, 0) ** 1.35, -.116 - q[:, 1] + .3 * q[:, 0]), np.maximum(.012 - q[:, 2], q[:, 0] - .069)))(mir(p) - HC); g = lambda p: f(p) - .009 - .006 * np.exp(-((mir(p) - HC - A([0, -.05, .1])) / A([.035, .035, .04])) ** 2).prod(1)
    skin('แมสก์', g, HC + A([-.1, -.14, -.02]), HC + A([.1, .02, .14]), (300, 90, 34), '#c7dfec/0', HEADW, .0075, trim=[rg]); [strip_f(f'จีบ{i}', g, [(-.05, y - .006), (0, y), (.05, y - .006)], .0035, '#a9c8d9/0') for i, y in enumerate((-.045, -.068))]; both(lambda s: rod(0, f'สาย{s}', [on_face(g, s * .064, -.034, .0), hq(s * .08, -.018, .03), hq(s * .094, .004, -.004)], .0016, '#eef4f8/0', HEADW, 3)); both(lambda s: rod(0, f'สายล่าง{s}', [on_face(g, s * .06, -.082, .0), hq(s * .078, -.062, .024), hq(s * .092, -.04, -.004)], .0016, '#eef4f8/0', HEADW, 3))
def strip_f(name, f, pts, wid, m): stroke(0, name, f, pts, [wid] * len(pts), m, 'head', .002, 2)
def F_phones():
    begin('face_phones'); [rod(lv, 'ก้านหูฟัง', [hq(math.cos(a) * .1035, .012 + math.sin(a) * .131, -.01) for a in np.linspace(.12, math.pi - .12, n)], .0075, '#23252f/8', HEADW, k) for lv, n, k in ((0, 9, 5), (1, 6, 3))]
    for s in (1, -1): [turn(lv, f'ฟองน้ำ{s}', hq(s * .094, -.008, -.008), (s, 0, 0), [(0, .026), (.004, .035), (.017, .036), (.019, .031), (.031, .026), (.033, 0)], '', HEADW, n, cell=lambda i, j: 'acc' if i > 2 else '#1d1f28/0') for lv, n in ((0, 14), (1, 8))]
def F_stache(): begin('face_stache'); f = lambda p: (lambda q: sm(chain(q, [(.002, -.0535, .1), (.017, -.0565, .0975), (.032, -.066, .084)], [.0062, .0072, .002], .004), cone(q, (0, -.0535, .0985), (.004, -.054, .1), .006, .006), .004))(mir(p) - HC); skin('หนวด', f, hq(-.05, -.09, .06), hq(.05, -.03, .13), (90, 26, 0), 'hair*.9', HEADW, .004)
def X_pack():
    begin('x_pack'); f = lambda p: sm(rbox(p, (0, 1.165, -.172), (.27, .37, .14), .05), rbox(p, (0, 1.075, -.238), (.205, .17, .06), .025), .008); cut = lambda p: np.maximum(np.abs(p[:, 0]) - .1025, np.abs(p[:, 1] - 1.075) - .085); zip_ = lines(1.258, 1.267)
    skin('เป้', f, (-.17, .95, -.3), (.17, 1.38, -.07), (440, 120, 44), lambda c: ['acc*.8' if k < 0 and z < -.225 else '#2a2c36/0' if y < 0 and z < -.1 else 'acc' for k, y, z in zip(cut(c), [-within(y, (1.258, 1.267)) for y in c[:, 1]], c[:, 2])], w_one('chest'), .01, cuts=zip_, sym=True, tone=lambda V, N: np.ones((len(V), 3)) * (1 - .25 * np.clip(N[:, 2], 0, 1))[:, None])
    t = lambda q: trunk(q, LOOSE, .056); both(lambda s: [ribbon(lv, f'สายเป้{s}', t, [snap(t, q, .008) * A([s, 1, 1]) for q in ((.085, 1.34, -.1), (.09, 1.38, -.03), (.092, 1.33, .06), (.1, 1.22, .09), (.128, 1.09, .06), (.14, 1.04, -.03), (.13, 1.03, -.1))], .036, 'acc*.72', w_body, n) for lv, n in ((0, None), (1, 1))]); rod(0, 'หูเป้', [(-.03, 1.345, -.16), (0, 1.385, -.165), (.03, 1.345, -.16)], .006, 'acc*.72', w_one('chest'), 4, 2)
def X_sling():
    begin('x_sling'); W2 = w_one('hips', 'spine'); skin('กระเป๋าคาด', lambda p: rbox(p, (-.152, .955, .098), (.2, .15, .075), .028), (-.3, .85, .02), (0, 1.06, .17), (170, 60, 24), lambda c: ['acc*.78' if y < .982 else 'acc' for y in c[:, 1]], W2, .009, cuts=[lambda p: .982 - p[:, 1]], sym=False, tone=lambda V, N: np.ones((len(V), 3))); t = lambda q: trunk(q, LOOSE, .056); sg = lambda q, l: snap(t, A(q) * A([1 if q[0] >= 0 else -1, 1, 1]), l) * A([1 if q[0] >= 0 else -1, 1, 1])
    for lv, n in ((0, None), (1, 1)): ribbon(lv, 'สายคาด', t, [sg(q, .007) for q in ((-.15, 1.0, .1), (-.1, 1.08, .12), (-.03, 1.19, .12), (.035, 1.3, .09), (.068, 1.38, .0), (.06, 1.33, -.09), (.0, 1.2, -.12), (-.08, 1.08, -.12), (-.15, 1.0, -.07), (-.17, .98, .02))], .026, 'acc*.7', w_body, n)
def X_lanyard():
    begin('x_lanyard'); t = lambda p: trunk(mir(p), LOOSE, .05); both(lambda s: strip(0, f'สายคล้องบัตร{s}', t, [(s * .058, 1.352), (s * .036, 1.25), (0, 1.13)], .011, 'acc', w_body, .004, 3)); panel(0, 'บัตร', t, (0, 1.083), .066, .092, '#f7f8fa/8', w_body, .007, 2, 2, .05); panel(0, 'รูป', t, (0, 1.096), .034, .038, '#8fb4d8/0', w_body, .0085, 2, 1, 0); panel(0, 'แถบบัตร', t, (0, 1.054), .05, .012, 'acc', w_body, .0085, 2, 1, 0); panel(1, 'บัตร', t, (0, 1.083), .07, .095, '#f7f8fa/8', w_body, .008, 2, 1, 0)
def X_cloth():
    begin('x_cloth'); t = lambda q: trunk(q, LOOSE, .056); ck = lambda i, j: '#f3ead8/0' if i % 3 == 1 and j % 3 == 1 else 'acc' if i % 3 != 1 and j % 3 != 1 else 'acc*.62'
    for lv, n, k in ((0, 16, 6), (1, 8, 4)): sheet(lv, 'ผ้าขาวม้า', [[(math.sin(a) * (.074 + .021 * math.cos(b)), rim(t, .076, a, .013) + .02 * math.sin(b), -.026 + math.cos(a) * (.074 + .021 * math.cos(b))) for a in [j / n * TAU for j in range(n)]] for b in [i / k * TAU for i in range(k + 1)]], '', w_body, True, cell=ck)
    both(lambda s: ribbon(0, f'ชายผ้า{s}', t, [snap(t, q, .012) * A([s, 1, 1]) for q in ((.058, 1.35, .06), (.07, 1.27, .1), (.078, 1.18, .11), (.084, 1.09 + s * .02, .11))], .074, '', w_body, cols=4, cell=ck)); both(lambda s: ribbon(1, f'ชายผ้า{s}', t, [snap(t, q, .012) * A([s, 1, 1]) for q in ((.058, 1.35, .06), (.07, 1.24, .1), (.084, 1.09, .11))], .074, 'acc*.8', w_body, 1))
def C_cap():
    begin('hat_cap'); f = lambda p: (lambda q: ell(q, (0, .042, -.013), (.1015, .104, .1175)))(p - HC); skin('หมวก', f, hq(-.13, .02, -.15), hq(.13, .17, .13), (300, 80, 34), 'acc', HEADW, .009, trim=[lambda p: .046 - (p - HC)[:, 1] - .12 * (p - HC)[:, 2]]); turn(0, 'กระดุมบน', hq(0, .144, -.013), Y, [(0, .009), (.005, .008), (.007, 0)], 'acc*.8', HEADW, 7)
    for lv, (nr, nc) in enumerate(((4, 13), (3, 7), (2, 5))): sheet(lv, 'ปีกหมวก', [[hq(math.sin(a) * (.1 + .006 * r), .052 - .012 * r * r - .034 * (abs(a) / 1.05) ** 2 * (.35 + .65 * r) + .004, -.013 + math.cos(a) * (.114 + .078 * r * (1 - .35 * (abs(a) / 1.05) ** 3))) for a in np.linspace(-1.05, 1.05, nc)] for r in np.linspace(0, 1, nr)], 'acc*.8', HEADW, two=True)
    for i in range(3): a = i * math.pi / 3 + .52; stroke_on(f'ตะเข็บ{i}', f, [hq(math.cos(a) * math.cos(b) * .13, .042 + math.sin(b) * .13, -.013 + math.sin(a) * math.cos(b) * .14) for b in np.linspace(.12, math.pi - .12, 9)], .0035, 'acc*.82')
def stroke_on(name, f, pts, wid, m):
    V = []
    for p in pts: q = A(p, float)[None]; [q := q - f(q)[:, None] * grad(f, q) / max(.2, float((grad(f, q) ** 2).sum())) for _ in range(6)]; V.append(q[0] + unit(grad(f, q)[0]) * .0015)
    rows = [[], []]
    for i, p in enumerate(V): t = unit(V[min(len(V) - 1, i + 1)] - V[max(0, i - 1)]); u = unit(np.cross(unit(grad(f, p[None])[0]), t)) * wid / 2; rows[0].append(p + u); rows[1].append(p - u)
    sheet(0, name, rows, m, HEADW)
def brimmed(name, prof, m, zk=1.12, n=(20, 11, 8), under=None):
    begin('hat_' + name); [sheet(lv, 'หมวก', [[hq(math.sin(a) * r, y, -.012 + math.cos(a) * r * (zk if r < .13 else 1 + (zk - 1) * .13 / r)) for a in [j / k * TAU for j in range(k)]] for r, y in prof], m, HEADW, True, tone=1., flip=True) for lv, k in enumerate(n)]; i = next(i for i, (r, y) in enumerate(prof) if r > .1); [sheet(lv, 'ใต้ปีก', [[hq(math.sin(a) * r, y - .002, -.012 + math.cos(a) * r * (zk if r < .13 else 1 + (zk - 1) * .13 / r)) for a in [j / k * TAU for j in range(k)]] for r, y in prof[i:]], under, HEADW, True, tone=.8) for lv, k in enumerate(n[:2])]
def C_bucket(): brimmed('bucket', [(.001, .164), (.05, .163), (.082, .153), (.096, .13), (.103, .084), (.106, .064), (.13, .044), (.152, .028)], lambda c: ['acc*.82' if .064 < y < .08 else 'acc' for y in (c - HC)[:, 1]], under='acc*.6')
def C_ngob(): brimmed('ngob', [(.001, .2), (.035, .198), (.066, .184), (.09, .152), (.104, .116), (.114, .104), (.15, .08), (.19, .056), (.225, .038), (.23, .031)], lambda c: ['#b98f4c/0' if .106 < y < .114 or y < .036 else '#dfc083/0' if int((math.atan2(x, z) + 9) * 3.2) % 2 else '#d3b06c/0' for x, y, z in c - HC], 1.04, under='#a98548/0')
def C_wrap():
    begin('hat_wrap'); g = lambda p: (lambda q: scalp(q, .008))(p - HC); skin('ผ้าโพก', g, hq(-.13, .0, -.16), hq(.13, .13, .13), (260, 70, 28), 'acc', HEADW, .009, tone=lambda V, N: (1 - .3 * np.exp(-(((V - HC)[:, 1] - .058 - .1 * (V - HC)[:, 2]) / .006) ** 2))[:, None] * np.ones(3), trim=[lambda p: (p - HC)[:, 1] - .088 - .1 * (p - HC)[:, 2], lambda p: .03 - (p - HC)[:, 1] + .25 * (p - HC)[:, 2]]); both(lambda s: rod(0, f'ปมผ้า{s}', [hq(0, .02, -.128), hq(s * .02, .008, -.15), hq(s * .034, -.03, -.152)], [.012, .012, .005], 'acc*.86', HEADW, 5))
# ---------------------------------------------------------------- ของในมือ: a ตามนิ้ว n ออกจากฝ่ามือ t ไปทางนิ้วโป้ง
def GR(k): m = A([k, 1, 1]); return (lambda a, n, t: WR * m + ARM * m * a + PALM * m * n + Z * t), (ARM * m, PALM * m, Z), w_one('han' + ('L' if k > 0 else 'R'))
def P_phone():
    begin('p_phone'); H, ax, w = GR(-1); [brick(lv, 'โทรศัพท์', H(.098, .027, .006), ax, (.15, .009, .073), '#20222c/8', w) for lv in (0, 1)]; [brick(lv, 'จอ', H(.098, .0322, .006), ax, (.136, .0012, .064), '#cfe6ff/4', w) for lv in (0, 1)]; brick(0, 'หัวจอ', H(.15, .0332, .006), ax, (.018, .0008, .06), '#4a7be8/4', w); brick(0, 'ปุ่มจอ', H(.052, .0332, .006), ax, (.016, .0008, .05), '#ffb53d/4', w)
def P_cup():
    begin('p_cup'); H, ax, w = GR(-1); c = H(.066, .044, 0)
    for lv, n in ((0, 12), (1, 7)): turn(lv, 'แก้ว', c, Z, [(-.052, 0), (-.052, .029), (.062, .0385)], '#d98544/8', w, n); turn(lv, 'ครีม', c, Z, [(.03, .0365), (.063, .0395)], '#f3dfc6/8', w, n); turn(lv, 'ฝา', c, Z, [(.062, .041), (.068, .0415), (.09, .03), (.1, .012), (.101, 0)], '#f2f6fa/8', w, n); rod(lv, 'หลอด', [c + A([0, 0, .07]), c + A([.006, 0, .15])], .0045, '#e8455c/0', w, 4)
def P_bag():
    begin('p_bag'); H, ax, w = GR(-1); both(lambda s: rod(0, f'หูถุง{s}', [H(.075, .02, s * .006), H(.115, .02, s * .03), H(.15, .02, s * .034)], .0035, '#f0f3f6/0', w, 3)); f = lambda p: (lambda l: sm(ell(l, (.225, .02, 0), (.078, .042, .062)), cone(l, (.14, .02, 0), (.19, .02, 0), .022, .04), .03) + .003 * np.sin(l[:, 2] * 160 + l[:, 0] * 60))((lambda u: np.stack([u @ ax[0], u @ ax[1], u[:, 2]], 1))(p - WR * A([-1, 1, 1]))); c = H(.22, .02, 0); lv = lambda p: (p - WR * A([-1, 1, 1])) @ ax[0] - .205
    skin('ถุงแกง', f, c - .13, c + .13, (170, 56, 20), lambda q: ['#e2843c/8' if d > 0 else '#eef2f5/8' for d in lv(q)], w, .009, cuts=[lv], sym=False, tone=lambda V, N: np.ones((len(V), 3)))
def P_umbrella():
    begin('p_umbrella'); H, ax, w = GR(-1); top = .66; [rod(lv, 'ก้านร่ม', [H(.062, .022, -.1), H(.062, .022, top)], .007, '#5a5e6c/8', w, n) for lv, n in ((0, 5), (1, 3))]; rod(0, 'ด้ามร่ม', [H(.062, .022, -.03), H(.062, .022, -.12), H(.062, .034, -.15), H(.062, .058, -.145), H(.062, .062, -.125)], .011, '#7a4a30/0', w, 5, 2); c = H(.062, .022, 0)
    for lv, (n, ks) in enumerate(((8, (0, .3, .62, .86, 1)), (8, (0, .55, 1)), (6, (0, 1)))):
        R = lambda k, a: (.52 * k) * (1 - .06 * (k == 1) * (1 + math.cos(a * n)) / 2 * 0); rows = [[c + A([math.cos(a) * .52 * k, math.sin(a) * .52 * k, top + .01 - .2 * k ** 2.1]) for a in [j / n * TAU for j in range(n)]] for k in ks]; mt = lambda q: ['acc' if int((math.atan2(y - c[1], x - c[0]) / TAU + 1) * n) % 2 else 'acc*.84' for x, y, z in q]; sheet(lv, 'ผ้าร่ม', rows, mt, w, True, tone=1.); sheet(lv, 'ใต้ร่ม', [[p - A([0, 0, .004]) for p in r] for r in rows], 'acc*.62', w, True, flip=True, tone=1.)
    rod(0, 'ยอดร่ม', [H(.062, .022, top), H(.062, .022, top + .05)], [.008, .003], '#5a5e6c/8', w, 4)
def P_broom():
    begin('p_broom'); H, ax, w = GR(-1); [rod(lv, 'ด้ามไม้กวาด', [H(.062, .024, .32), H(.062, .024, -.78)], .011, '#c08a4a/0', w, n) for lv, n in ((0, 6), (1, 3))]; c = H(.062, .024, -.78); e = X
    for lv, k in ((0, 7), (1, 3)): sheet(lv, 'ดอกหญ้า', [[c + e * u * wd + ax[1] * th + Z * d for u in np.linspace(-1, 1, k)] for d, wd, th in ((.06, .016, .014), (-.04, .045, .02), (-.2, .13, .016), (-.3, .165, .006))], lambda q: ['#cfa860/0' if z > c[2] - .16 else '#e2c385/0' for z in q[:, 2]], w, two=False, tone=1.); sheet(lv, 'ดอกหญ้าหลัง', [[c + e * u * wd - ax[1] * th + Z * d for u in np.linspace(-1, 1, k)] for d, wd, th in ((.06, .016, .014), (-.04, .045, .02), (-.2, .13, .016), (-.3, .165, .006))], lambda q: ['#cfa860/0' if z > c[2] - .16 else '#e2c385/0' for z in q[:, 2]], w, flip=True, tone=1.)
    turn(0, 'เชือกมัด', c, -Z, [(.0, .024), (.02, .031), (.04, .044)], '#c8433c/0', w, 8, squash=.6)
def P_ladle(): begin('p_ladle'); H, ax, w = GR(-1); [rod(lv, 'ด้ามทัพพี', [H(.05, .024, .02), H(.09, .026, .0), H(.33, .085, 0)], .0055, '#c3c9d6/8', w, n) for lv, n in ((0, 5), (1, 3))]; turn(0, 'กระบวย', H(.352, .098, 0), ax[1], [(.03, .001), (.026, .026), (.0, .044)], '#c3c9d6/8', w, 9, two=True); turn(1, 'กระบวย', H(.352, .098, 0), ax[1], [(.03, .001), (.0, .044)], '#c3c9d6/8', w, 6, two=True)
def P_spat(): begin('p_spat'); H, ax, w = GR(-1); [rod(lv, 'ด้ามตะหลิว', [H(.03, .024, .02), H(.09, .026, .0), H(.31, .06, 0)], .006, '#7a5136/0', w, n) for lv, n in ((0, 5), (1, 3))]; [brick(lv, 'ใบตะหลิว', H(.35, .068, 0), (unit(ax[0] + ax[1] * .18), unit(ax[1] - ax[0] * .18), Z), (.095, .005, .085), '#c3c9d6/8', w) for lv in (0, 1)]
def P_tongs():
    begin('p_tongs'); H, ax, w = GR(-1); both(lambda s: rod(0, f'ที่คีบ{s}', [H(.03, .024, 0), H(.12, .026 + s * .016, 0), H(.3, .034 + s * .012, 0)], .005, '#c3c9d6/8', w, 4)); rod(1, 'ที่คีบ', [H(.03, .024, 0), H(.3, .034, 0)], .008, '#c3c9d6/8', w, 3); [rod(lv, 'หมูปิ้ง', [H(.29, .034, -.05), H(.31, .036, .0), H(.29, .034, .05)], [.012, .018, .012], '#a4522c/0', w, 5) for lv in (0, 1)]
def P_knife(): begin('p_knife'); H, ax, w = GR(-1); [brick(lv, 'ด้ามมีด', H(.062, .024, -.03), (Z, ax[1], ax[0]), (.12, .022, .028), '#5a3a28/0', w) for lv in (0, 1)]; [brick(lv, 'ใบมีด', H(.08, .024, .115), (Z, ax[1], ax[0]), (.17, .004, .085), '#d3d8e2/8', w) for lv in (0, 1)]
def P_bowl():
    begin('p_bowl'); H, ax, w = GR(1); c = H(.065, .018, 0)
    for lv, n in ((0, 14), (1, 8)): turn(lv, 'ชาม', c, ax[1], [(0, .001), (0, .032), (.012, .034), (.03, .056), (.058, .076)], lambda q: ['#3f7fd6/8' if d > .047 else '#f5f6f9/8' for d in (q - c) @ ax[1]], w, n, two=True); turn(lv, 'น้ำซุป', c, ax[1], [(.047, .067), (.049, .04), (.05, .001)], '#d9a05a/8', w, n)
    R = np.random.default_rng(2); [rod(0, f'เส้น{i}', [c + ax[1] * .052 + ax[0] * math.cos(a) * .04 + Z * math.sin(a) * .04, c + ax[1] * .062 + ax[0] * math.cos(a + 1) * .02 + Z * math.sin(a + 1) * .02, c + ax[1] * .052 + ax[0] * math.cos(a + 2.4) * .04 + Z * math.sin(a + 2.4) * .04], .006, '#fbf3dc/0', w, 3, 2) for i, a in enumerate((0, 2.1, 4.2))]; [brick(0, f'ผัก{i}', c + ax[1] * .06 + ax[0] * x + Z * z, ax, (.022, .006, .014), '#5fa648/0', w) for i, (x, z) in enumerate(((.03, .01), (-.02, .03)))]
def P_chop(): begin('p_chop'); H, ax, w = GR(-1); both(lambda s: rod(0, f'ตะเกียบ{s}', [H(.03, .022, .02 + s * .004), H(.22, .06, .006 + s * .006)], [.0042, .0026], '#c8433c/0', w, 4)); rod(1, 'ตะเกียบ', [H(.03, .022, .02), H(.22, .06, .006)], .006, '#c8433c/0', w, 3)
def P_fan():
    begin('p_fan'); H, ax, w = GR(-1); rod(0, 'ด้ามพัด', [H(.02, .022, 0), H(.15, .024, 0)], .007, '#a9743c/0', w, 5); c = H(.235, .026, 0); [sheet(lv, 'ใบพัด', [[c + ax[1] * .003 * (1 - r) + (ax[0] * math.cos(j / n * TAU) + Z * math.sin(j / n * TAU) * 1.06) * .105 * r for j in range(n)] for r in (.001, .82, 1)], lambda q: ['acc' if np.linalg.norm(v - c) > .088 else '#e6cb8f/0' for v in q], w, True, True, 1.) for lv, n in ((0, 14), (1, 8))]
def P_wand(): begin('p_wand'); H, ax, w = GR(-1); [(rod(lv, 'ด้ามกระบอง', [H(.02, .024, 0), H(.13, .026, 0)], .015, '#23252f/0', w, n), rod(lv, 'ไฟกระบอง', [H(.13, .026, 0), H(.42, .034, 0)], .018, '#ff5a3c/4', w, n)) for lv, n in ((0, 7), (1, 4))]; rod(2, 'ไฟกระบอง', [H(.1, .026, 0), H(.42, .034, 0)], .022, '#ff5a3c/4', w, 3)
def P_camera(): begin('p_camera'); H, ax, w = GR(-1); c = H(.085, .05, .0); [brick(lv, 'กล้อง', c, (Z, ax[0], ax[1]), (.075, .125, .05), '#262833/8', w) for lv in (0, 1)]; [turn(lv, 'เลนส์', c - Z * .035, -Z, [(0, .031), (.05, .029), (.05, .022), (.044, .001)], '#3a3d4a/10', w, n) for lv, n in ((0, 12), (1, 6))]
def P_rag(): begin('p_rag'); H, ax, w = GR(-1); skin('ผ้าเช็ด', lambda p: (lambda l: rbox(l, (.1, .02, 0), (.12, .022, .09), .01) + .006 * np.sin(l[:, 0] * 90 + l[:, 2] * 60))((lambda u: np.stack([u @ ax[0], u @ ax[1], u[:, 2]], 1))(p - WR * A([-1, 1, 1]))), H(.1, .02, 0) - .11, H(.1, .02, 0) + .11, (90, 34, 0), 'acc', w, .01, sym=False, tone=lambda V, N: np.ones((len(V), 3)))
def P_wrench(): begin('p_wrench'); H, ax, w = GR(-1); [rod(lv, 'ประแจ', [H(.062, .024, -.07), H(.062, .024, .17)], .008, '#c3c9d6/8', w, n) for lv, n in ((0, 5), (1, 3))]; both(lambda s: rod(0, f'ปากประแจ{s}', [H(.062, .024, .165), H(.062 + s * .02, .024, .18), H(.062 + s * .016, .024, .21)], .0075, '#c3c9d6/8', w, 4))
def P_sticks(): begin('p_sticks'); both(lambda k: (lambda H, ax, w: [rod(lv, f'ไม้กลอง{k}', [H(.03, .022, .02), H(.34, .05, 0)], [.007, .005], '#d9b57a/0', w, n) for lv, n in ((0, 5), (1, 3))])(*GR(k)))
def P_mic(): begin('p_mic'); H, ax, w = GR(-1); [(rod(lv, 'ด้ามไมค์', [H(.062, .024, -.07), H(.062, .024, .085)], [.0125, .0165], '#20222c/8', w, n), turn(lv, 'หัวไมค์', H(.062, .024, .085), Z, [(0, .017), (.014, .026), (.032, .024), (.044, .001)], '#aab0be/8', w, n)) for lv, n in ((0, 9), (1, 5))]
def P_helmet():
    """หมวกกันน็อกคนซ้อน สวมทับผม"""
    begin('p_helmet'); f = lambda p: (lambda q: ell(q, (0, .038, -.014), (.128, .138, .15)))(p - HC); low = lambda p: (lambda q: .022 + .16 * (q[:, 2] - .02) * (q[:, 2] > .02) - .5 * np.clip(-q[:, 2], 0, .13) - q[:, 1])(p - HC); mid = lambda p: np.abs((p - HC)[:, 0]) - .017
    skin('หมวกกันน็อก', f, hq(-.145, -.08, -.18), hq(.145, .2, .155), (420, 110, 40), lambda c: ['#2445cf/8' if m < 0 and y > .06 else '#eef0f5/8' for m, y in zip(mid(c), (c - HC)[:, 1])], HEADW, .01, trim=[low], cuts=[mid])
    n = 26; edge = lambda a, k=1.: (lambda x, z: hq(x, .022 + .16 * (z - .02) * (z > .02) - .5 * min(max(-z, 0), .13), z))(math.sin(a) * .1265 * k, -.014 + math.cos(a) * .1475 * k); [rod(lv, 'ขอบหมวก', [edge(a) for a in np.linspace(0, TAU, m)], .006, '#23252f/0', HEADW, 4) for lv, m in ((0, 23), (1, 11))]
    sheet(0, 'กะบังหมวก', [[hq(math.sin(a) * (.119 + .012 * r), .034 + .012 * r - .02 * (abs(a) / .9) ** 2, -.014 + math.cos(a) * (.146 + .05 * r * (1 - .4 * (abs(a) / .9) ** 3))) for a in np.linspace(-.9, .9, 9)] for r in (0, .5, 1)], '#23252f/8', HEADW, two=True); both(lambda s: rod(0, f'สายรัดคาง{s}', [hq(s * .108, .0, -.005), hq(s * .083, -.07, .03), hq(0, -.128, .055)], .0045, '#23252f/0', HEADW, 4))
def P_ball(): begin('p_ball'); w = w_one('hips'); c = A([0, .1, 0]); [turn(lv, 'ตะกร้อ', c, Y, [(math.sin(t) * .1, max(.001, math.cos(t) * .1)) for t in np.linspace(-math.pi / 2, math.pi / 2, m)], lambda q: ['#e0a83c/0' if int((math.atan2(z, x) + 9) * 1.6 + y * 22) % 2 else '#c07a2c/0' for x, y, z in q - c], w, n) for lv, n, m in ((0, 12, 8), (1, 8, 5), (2, 5, 4))]
def P_guitar():
    begin('p_guitar'); w = w_one('chest'); O = A([-.03, 1.03, .165]); u = unit(A([.93, .36, .02])); v = unit(np.cross(Z, u)); n_ = np.cross(u, v); L = lambda p: (lambda q: np.stack([q @ u, q @ v, q @ n_], 1))(p - O); at = lambda a, b, c: O + u * a + v * b + n_ * c
    def f(p): l = L(p); d2 = uni(.05, np.linalg.norm((l[:, :2] - A([-.1, 0])) / 1, axis=1) - .128, np.linalg.norm(l[:, :2] - A([.095, 0]), axis=1) - .098); return sM(d2, np.abs(l[:, 2]) - .042, .012)
    skin('ตัวกีตาร์', f, O - A([.3, .22, .12]), O + A([.27, .24, .12]), (260, 80, 30), lambda c: ['#7a4424/8' if abs(z) < .03 else '#d2843c/8' for z in L(c)[:, 2]], w, .011, cuts=[lambda p: L(p)[:, 2] - .03], sym=False, tone=lambda V, N: np.ones((len(V), 3))); [brick(lv, 'คอกีตาร์', at(.37, 0, .044), (u, v, n_), (.4, .044, .02), '#4a2c1c/0', w) for lv in (0, 1)]; [brick(lv, 'หัวกีตาร์', at(.61, 0, .04), (u, v, n_), (.11, .062, .016), '#2b1c16/0', w) for lv in (0, 1)]; turn(0, 'รูเสียง', at(.035, 0, .0425), n_, [(.0, .038), (.002, .036), (.0022, .001)], '#1d1310/0', w, 12); brick(0, 'สะพานสาย', at(-.11, 0, .046), (u, v, n_), (.022, .09, .01), '#2b1c16/0', w); brick(0, 'สาย', at(.22, 0, .057), (u, v, n_), (.68, .018, .001), '#e8dcc0/8', w); t = lambda q: trunk(q, LOOSE, .056); ribbon(0, 'สายสะพาย', t, [snap(t, q, .012) for q in ((.13, 1.2, .09), (.09, 1.33, .06), (.075, 1.38, -.02), (.05, 1.32, -.1))], .036, 'acc', w_body)
def P_paper():
    begin('p_paper'); w = w_one('chest'); c = A([0, 1.13, .34])
    for lv in (0, 1):
        rows = [[c + A([x, y - .02, -abs(x) * .32 + .1 * y]) for x in (-.29, -.15, 0, .15, .29)] for y in (.17, 0, -.2)]; sheet(lv, 'หนังสือพิมพ์', rows, '#eeece4/0', w, two=True, tone=1.)
        if not lv: [brick(0, f'พาดหัว{i}', c + A([x, y, -abs(x) * .32 + .1 * y + .004]), (unit(A([1, 0, -.32 if x > 0 else .32])), Y, Z), (wd, h, .002), m, w) for i, (x, y, wd, h, m) in enumerate(((-.145, .1, .2, .035, '#3a3d4a/0'), (.145, .1, .2, .035, '#c8433c/0'), (-.145, -.02, .2, .12, '#b9b8b4/0'), (.145, .0, .2, .09, '#a9b4c4/0'), (.145, -.12, .2, .05, '#c6c5c0/0')))]

# ================================================================ รายการทั้งหมด
def H_(name, f, lo=(-.15, -.17, -.17), hi=(.15, .18, .16), **k): return lambda: (begin('hair_' + name), hair(name, f, lo, hi, **k))
def w_long(p): W = blank(p); t = ramp(-(p[:, 1] - HC[1]), .1, .3); W[:, IX['head']] = 1 - t; W[:, IX['chest']] = t * .62; W[:, IX['tail']] = t * .38; return W
def head_(name, kind, tint, fn): return lambda: fn(head(name, kind, tint))
def wrinkle(f, k=1.): both(lambda s: (stroke(0, f'ร่องแก้ม{s}', f, [(s * .021, -.04), (s * .031, -.056), (s * .031, -.072)], [.001, .0028 * k, .0008], 'skin*.78', 'head', .0012, 2), stroke(0, f'ใต้ตา{s}', f, [(s * .024, -.0135), (s * .037, -.0165), (s * .05, -.0125)], [.0006, .0022 * k, .0006], 'skin*.82', 'head', .0012, 2)))
PARTS = dict(
    head_f=head_('f', 'f', 1., lambda f: (eyes(f, fem=True), mouth(f, 'smile', '#c25a55/0'))),
    head_f2=head_('f2', 'f', .8, lambda f: (eyes(f, fem=True, rx=.0175, ry=.0128, iris='#2c1a14/0', lash=.8, brow=1.15), mouth(f, 'calm', '#b8584f/0', .019))),
    head_m=head_('m', 'm', .5, lambda f: (eyes(f, ry=.0138), mouth(f, 'smile', '#a4564a/0'))),
    head_m2=head_('m2', 'm', .4, lambda f: (eyes(f, rx=.0175, ry=.012, brow=1.25, browy=.031, iris='#2c1a14/0'), mouth(f, 'calm', '#9a5145/0'))),
    head_u=head_('u', 'u', .6, lambda f: (eyes(f, old=True, rx=.0165, ry=.0112, brow=1.35, browy=.032), mouth(f, 'grin', '#8c3f38/0', .021), wrinkle(f))),
    head_a=head_('a', 'a', 1.1, lambda f: (eyes(f, fem=True, rx=.0172, ry=.0122, lash=.85, brow=.9, browy=.035), mouth(f, 'grin', '#b0463f/0', .02))),
    head_g=head_('g', 'g', .8, lambda f: (eyes(f, old=True, rx=.0155, ry=.0098, brow=.7, browy=.033), mouth(f, 'smile', '#a85a50/0', .018), wrinkle(f, 1.4))),
    hair_fringe=H_('fringe', H_fringe), hair_short=H_('short', H_short), hair_crop=H_('crop', H_crop, tris=(420, 100, 40)), hair_old=H_('old', H_old, tris=(320, 90, 36)), hair_under=H_('under', H_under, tris=(260, 70, 30)), hair_bob=H_('bob', H_bob, tris=(860, 150, 48)),
    hair_long=H_('long', H_long, (-.16, -.38, -.2), (.16, .18, .16), w=w_long, tris=(900, 170, 56)), hair_low=H_('low', H_low, (-.16, -.38, -.2), (.16, .1, .16), w=w_long, tris=(620, 130, 46)), hair_pony=H_('pony', H_pony, tris=(620, 130, 44)), hair_perm=H_('perm', H_perm, (-.17, -.16, -.19), (.17, .2, .18), tris=(1100, 190, 56), h=.0075), hair_bun=H_('bun', H_bun, (-.15, -.15, -.22), (.15, .18, .15), tris=(560, 130, 46)),
    hair_tail=lambda: (begin('hair_tail'), hair('tail', H_tail, (-.08, -.25, -.26), (.08, .14, -.09), w=w_tail(.06, -.1), tris=(260, 70, 26)), turn(0, 'ยางรัดผม', hq(0, .072, -.124), (0, .05, -1), [(-.01, .022), (-.006, .03), (.006, .031), (.011, .022)], 'acc', HEADW, 9)),
    top_tee=T_tee, top_stripe=T_stripe, top_polo=T_polo, top_blouse=T_blouse, top_shirt=T_shirt, top_office=T_blouse2, top_hoodie=T_hoodie, top_tank=T_tank, top_granny=T_granny, top_dress=T_dress, top_apron=T_apron, top_vest=T_vest,
    low_jeans=L_jeans, low_slacks=L_slacks, low_track=L_track, low_shorts=L_shorts, low_pleat=L_pleat, low_pencil=L_pencil, low_aline=L_aline, low_sarong=L_sarong, low_baggy=L_baggy, shoe_sneaker=S_sneaker, shoe_leather=S_leather, shoe_sandal=S_sandal, shoe_flat=S_flat,
    face_glasses=F_glasses, face_shades=F_shades, face_mask=F_mask, face_phones=F_phones, face_stache=F_stache, hat_cap=C_cap, hat_bucket=C_bucket, hat_ngob=C_ngob, hat_wrap=C_wrap, x_pack=X_pack, x_sling=X_sling, x_lanyard=X_lanyard, x_cloth=X_cloth,
    p_phone=P_phone, p_cup=P_cup, p_bag=P_bag, p_umbrella=P_umbrella, p_broom=P_broom, p_ladle=P_ladle, p_spat=P_spat, p_tongs=P_tongs, p_knife=P_knife, p_bowl=P_bowl, p_chop=P_chop, p_fan=P_fan, p_wand=P_wand, p_camera=P_camera, p_rag=P_rag, p_wrench=P_wrench, p_sticks=P_sticks, p_guitar=P_guitar, p_paper=P_paper, p_mic=P_mic, p_helmet=P_helmet, p_ball=P_ball)
SLOW = ('top_', 'low_', 'hair_perm', 'shoe_', 'head_')

def work(names, out):
    """ปั้นหลายชิ้นในโปรเซสเดียว แล้วเก็บเป็นไฟล์"""
    import pickle, time
    for n in names:
        REC.clear(); t = time.time(); PARTS[n](); pickle.dump(REC, open(os.path.join(out, n + '.pkl'), 'wb')); print('ปั้น', n, sum(len(r[4]) for r in REC if r[0] == n), round(time.time() - t, 1), flush=True)
def main():
    """แบ่งงานให้ Blender หลายตัวช่วยกันปั้น แล้วรวมเป็น folk.blend  FOLK_CACHE = โฟลเดอร์เก็บชิ้นที่ปั้นแล้ว, ONLY = ปั้นใหม่เฉพาะชิ้นที่ชื่อขึ้นต้นด้วยคำเหล่านี้"""
    global ARMO
    import pickle, subprocess, tempfile, shutil
    arg = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if arg: return work(arg[1:], arg[0])
    keep = os.environ.get('FOLK_CACHE'); out = keep or tempfile.mkdtemp(); only = [x for x in os.environ.get('ONLY', '').split(',') if x]; todo = [n for n in PARTS if (any(n.startswith(x) for x in only) if only else True) or not os.path.exists(os.path.join(out, n + '.pkl'))]; todo.sort(key=lambda n: not n.startswith(SLOW)); K = min(5, len(todo))
    ps = [subprocess.Popen([bpy.app.binary_path, '-b', '--python-exit-code', '1', '-P', os.path.abspath(__file__), '--', out, *todo[i::K]], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True) for i in range(K)]
    for p in ps:
        t = p.communicate()[0]; print('\n'.join(l for l in t.splitlines() if l.startswith('ปั้น')))
        if p.returncode: print(t[-2500:]); sys.exit('ปั้นไม่สำเร็จ')
    bpy.data.collections.remove(bpy.data.collections['พักงาน']); ARMO = armature(); lay = 0
    for n in PARTS:
        for s in LV: bpy.context.scene.collection.children.link(bpy.data.collections.new(n + s))
        for r in pickle.load(open(os.path.join(out, n + '.pkl'), 'rb')): real(r)
    for n in PARTS:
        for s in LV:
            c = bpy.data.collections[n + s]
            if not c.objects: bpy.data.collections.remove(c)
    if not keep: shutil.rmtree(out)
    import folk_clips; bake(ARMO, list(Clip.ALL.values())); save('folk'); print('ท่า', len(Clip.ALL))
if __name__ == '__main__': main()

"""ปั้นผิวนุ่ม (หน้า ผม ผ้า มือ) จากสนามระยะทาง (SDF) แล้วลดสามเหลี่ยมตามงบ normal คำนวณจากสนามตรงๆ จึงเนียนแม้สามเหลี่ยมน้อย
พิกัดเกม: x ข้าง, y สูง, z หน้าหลัง เมตร จุดเป็น numpy (N, 3)"""
import bpy, bmesh, math
import numpy as np
from mathutils import Vector
import lib
from lib import P, TAU
A = np.array

# ---------------------------------------------------------------- สนามระยะทาง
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
    """รอยย่น: คลื่นตามแกน ax รอบจุด c จางที่รัศมี rad"""
    q = p - A(c); ax = A(ax, float); ax /= np.linalg.norm(ax); u = q @ ax + (q * A(skew)).sum(1); w = np.exp(-((q / A(rad)) ** 2).sum(1)); return amp * np.sin(u / lam * TAU) * w
def mir(p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return q
def lin(v, xs, ys): return np.interp(v, xs, ys)
def ramp(v, a, b): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------------------------------------------------------------- สนาม -> ตาข่าย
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
        a = np.take(neg, range(S[d] - 1), d); b = np.take(neg, range(1, S[d]), d); I = np.argwhere(a != b); e, g = (d + 1) % 3, (d + 2) % 3
        I = I[(I[:, e] > 0) & (I[:, g] > 0) & (I[:, e] < S[e] - 1) & (I[:, g] < S[g] - 1)]; w = a[I[:, 0], I[:, 1], I[:, 2]]; q = []
        for u, v in ((1, 1), (0, 1), (0, 0), (1, 0)): c = I.copy(); c[:, e] -= u; c[:, g] -= v; q.append(ids[c[:, 0], c[:, 1], c[:, 2]])
        q = np.stack(q, 1); q[~w] = q[~w][:, ::-1]; Q += q.tolist()
    return V, Q
def settle(f, V, n=3):
    for _ in range(n): g = grad(f, V); V = V - np.clip(f(V), -.004, .004)[:, None] * g / np.maximum((g * g).sum(1), .2)[:, None]
    return V
def sculpt(f, lo, hi, tris, h=.01, cuts=(), drop=None, sym=True, keep=None, trim=(), pre=()):
    """คืน (จุด, สามเหลี่ยม, normal) ของผิว f = 0 ให้เหลือราว tris สามเหลี่ยม
    cuts = เส้นตะเข็บที่ g(p) = 0 ให้ขอบสีคม  trim = ตัดทิ้งส่วนที่ g(p) > 0 ให้ชายผ้าคม  pre = กรีดนำก่อนตัด (ช่องที่แคบกว่าสามเหลี่ยม)  drop(กึ่งกลางหน้า) = ส่วนที่ตัดทิ้ง  keep(จุด) = 0..1 ส่วนที่ต้องเก็บรายละเอียดไว้มากกว่า"""
    V, Q = nets(f, lo, hi, h); V = settle(f, V); me = bpy.data.meshes.new('ปั้น'); me.from_pydata(V.tolist(), [], Q); bm = bmesh.new(); bm.from_mesh(me)
    if drop: c = A([x.calc_center_median() for x in bm.faces]); bad = drop(c); bmesh.ops.delete(bm, geom=[x for x, b in zip(list(bm.faces), bad) if b], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces); n = len(bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('ปั้น', me); lib.group.objects.link(o)
    m = o.modifiers.new('ลด', 'DECIMATE'); m.ratio = min(1, tris / n); m.use_symmetry = sym; m.symmetry_axis = 'X'
    if keep is not None:
        g = o.vertex_groups.new(name='เก็บ'); w = np.clip(keep(A([v.co[:] for v in me.vertices])), 0, 1)
        for i, x in enumerate(w): g.add([i], float(1 - .82 * x), 'REPLACE')
        m.vertex_group = 'เก็บ'; m.vertex_group_factor = 1
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    V = A([v.co[:] for v in e.vertices]); T = [tuple(t.vertices) for t in e.loop_triangles]; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    rim = {}
    for t in T:
        for a, b in ((0, 1), (1, 2), (2, 0)): k = tuple(sorted((t[a], t[b]))); rim[k] = rim.get(k, 0) + 1
    free = np.ones(len(V), bool); free[[i for k, c in rim.items() if c == 1 for i in k]] = False
    V[free] = settle(f, V, 2)[free]
    K = np.zeros(len(V), bool)
    for g in pre: V, T, K = slit(V, T, g, f, K)
    for g in trim: V, T, K = slit(V, T, g, f, K); d = g(A([V[list(t)].mean(0) for t in T])); T = [t for t, x in zip(T, d) if x <= 0]
    for g in cuts: V, T, K = slit(V, T, g, f, K)
    if trim or drop: use = np.unique(A(T).ravel()); new = np.full(len(V), -1); new[use] = np.arange(len(use)); V = V[use]; T = [tuple(int(new[i]) for i in t) for t in T]
    N = grad(f, V, .0025); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-6)[:, None]; return V, T, N
def slit(V, T, g, f, K):
    """ตัดสามเหลี่ยมตามเส้น g = 0 จุดที่ใกล้เส้นถูกดูดเข้าหาเส้นก่อน กันเศษเรียว  K = จุดที่อยู่บนรอยตัดก่อนหน้าแล้ว ห้ามขยับ"""
    d = g(V); G = grad(g, V); N = grad(f, V); G = G - N * ((G * N).sum(1) / np.maximum((N * N).sum(1), 1e-6))[:, None]; s = -d[:, None] * G / np.maximum((G * G).sum(1), 1e-6)[:, None]; E = np.full(len(V), 9.)
    for t in T:
        for a, b in ((0, 1), (1, 2), (2, 0)): l = np.linalg.norm(V[t[a]] - V[t[b]]); E[t[a]] = min(E[t[a]], l); E[t[b]] = min(E[t[b]], l)
    near = np.linalg.norm(s, axis=1) < E * .3; near &= ((G * G).sum(1) > 1e-3) & ~K; V = V.copy(); V[near] += s[near]; d = g(V); d[near | (np.abs(d) < 1e-5)] = 0; V = list(V); out = []; memo = {}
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
    V = A(V); return V, out, np.concatenate([K | near, np.ones(len(V) - len(K), bool)])
def march(f, o, d, n=60, far=.6):
    """ยิงเส้นจาก o ตามทิศ d หาผิว f = 0 ใช้แปะตา ปาก กระดุม ให้แนบผิว"""
    o = np.atleast_2d(A(o, float)); d = A(d, float); d = np.broadcast_to(d / np.linalg.norm(d, axis=-1, keepdims=True), o.shape); t = np.zeros(len(o))
    for _ in range(n): t = np.minimum(t + f(o + d * t[:, None]) * .8, far)
    return o + d * t[:, None]

"""ชุดเครื่องมือปั้นที่ทุก build_*.py ใช้ร่วมกัน
พิกัดเดียวกับเกม: x ขวา, y สูง, -z หน้า หน่วยเมตร (P() แปลงเป็นแกนของ Blender)
วัสดุ: ชื่อใน COL หรือเขียน '#rrggbb/ผิว' ได้เลย เลขผิวดูหัวไฟล์ src/world/glsl.js"""
import bpy, math, os, re
from mathutils import Vector
import bmesh
HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True)
WR, ZF, ZB, HEAD = .295, -.64, .6, -.45
TAU = math.tau
P = lambda x, y, z: Vector((x, -z, y))

COL = dict(paint='e8315b', paint_shield='e8315b', paint_tail='e8315b', dark='1e2029', matte='26282f', rubber='1a1b21', seat='23242c',
           piping='4a4e5c', chrome='c8cdd8', metal='4a4e5c', alloy='8e94a3', spring='d8463f', amber='ff9d2a', lamp='fff7de', lens='dfe6f2',
           tail='d81f1f', plate='f4f5f8', ink='23252f', mirror='dfe6f2', rim='d3d8e4', disc='b9bfcc', glass='28303f')
SHINY = {'chrome', 'mirror', 'rim', 'disc', 'alloy', 'metal'}
MAT = {}
def mat(n):
    """คืนวัสดุตามชื่อ สร้างให้ถ้ายังไม่มี"""
    if n in MAT: return MAT[n]
    h = n[1:7] if n[0] == '#' else COL[n]; shiny = n in SHINY or n.endswith('/11')
    m = MAT[n] = bpy.data.materials.new(n); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    m.diffuse_color = (*[v ** 2.2 for v in c], 1); m.metallic = .9 if shiny else 0; m.roughness = .3
    return m

MAT_ = mat   # พารามิเตอร์ชื่อ mat ในฟังก์ชันข้างล่างบังชื่อนี้
group = None
def part(name):
    global group
    group = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(group); return group

def obj(name, verts, faces, mat, sub=0, bevel=0, thick=0, sharp=35):
    me = bpy.data.meshes.new(name); me.from_pydata([P(*v) for v in verts], [], faces); me.materials.append(MAT_(mat))
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    if not sub: me.set_sharp_from_angle(angle=math.radians(sharp))
    o = bpy.data.objects.new(name, me); group.objects.link(o)
    if thick: m = o.modifiers.new('หนา', 'SOLIDIFY'); m.thickness = thick; m.offset = 0
    if bevel: m = o.modifiers.new('ลบเหลี่ยม', 'BEVEL'); m.width = bevel; m.segments = 1; m.limit_method = 'ANGLE'; m.harden_normals = True
    if sub: m = o.modifiers.new('ผิวโค้ง', 'SUBSURF'); m.levels = m.render_levels = sub
    return o

def grid(name, rows, mat, wrap=True, caps=True, **k):
    R, C = len(rows), len(rows[0]); f = []
    for i in range(R - 1):
        for j in range(C if wrap else C - 1):
            q = (j + 1) % C; f.append((i * C + j, i * C + q, (i + 1) * C + q, (i + 1) * C + j))
    if wrap and caps: f += [tuple(range(C)), tuple(range((R - 1) * C, R * C))]
    return obj(name, [p for r in rows for p in r], f, mat, **k)

pw = lambda v, e: math.copysign(abs(v) ** (2 / e), v)
def ring(x, y, z, w, h, n=12, e=2.7, plane='z', tilt=0):
    out = []
    for i in range(n):
        a = (i + .5) / n * TAU; X, Y = pw(math.cos(a), e) * w / 2, pw(math.sin(a), e) * h / 2
        out.append((x + X, y + Y, z + Y * tilt) if plane == 'z' else (x + X, y + Y * tilt, z + Y))
    return out
def loft(name, rings, mat, sub=1, **k): return grid(name, rings, mat, sub=sub, **k)

def smooth(pts, step):
    """เส้นโค้งผ่านทุกจุด"""
    if step < 2: return [Vector(p) for p in pts]
    p = [Vector(q) for q in pts]; p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]; out = []
    for i in range(1, len(p) - 2):
        for s in range(step):
            t = s / step; a, b, c, d = p[i - 1:i + 3]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]
def tube(name, pts, r, mat, n=8, step=4, **k):
    q = smooth(pts, step); L = len(q); rr = r if isinstance(r, (list, tuple)) else [r] * len(pts); rows = []; u = None
    for i, p in enumerate(q):
        t = (q[min(L - 1, i + 1)] - q[max(0, i - 1)]).normalized()
        u = (u - t * u.dot(t)).normalized() if u else t.cross(Vector((0, 1, 0)) if abs(t.y) < .9 else Vector((0, 0, 1))).normalized()
        v = t.cross(u); f = i / (L - 1) * (len(pts) - 1); a = min(int(f), len(pts) - 2); R = rr[a] + (rr[a + 1] - rr[a]) * (f - a)
        rows.append([tuple(p + u * math.cos(j / n * TAU) * R + v * math.sin(j / n * TAU) * R) for j in range(n)])
    return grid(name, rows, mat, sharp=50, **k)
def lathe(name, prof, c, mat, n=24, axis='x', closed=False, **k):
    """หมุนหน้าตัด (ระยะตามแกน, รัศมี)"""
    x, y, z = c; rows = []
    for a, r in prof + (prof[:1] if closed else []):
        rows.append([(x + a, y + math.sin(i / n * TAU) * r, z + math.cos(i / n * TAU) * r) if axis == 'x' else (x + math.cos(i / n * TAU) * r, y + math.sin(i / n * TAU) * r, z + a) for i in range(n)])
    return grid(name, rows, mat, caps=not closed, **k)
def block(name, c, s, mat, bevel=.008, pitch=0, yaw=0):
    v = []; cp, sp, cy, sy = math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw)
    for x in (-.5, .5):
        for y in (-.5, .5):
            for z in (-.5, .5):
                X, Y, Z = x * s[0], y * s[1], z * s[2]; Y, Z = Y * cp - Z * sp, Y * sp + Z * cp; X, Z = X * cy + Z * sy, -X * sy + Z * cy; v.append((c[0] + X, c[1] + Y, c[2] + Z))
    return obj(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, bevel=bevel)
def pod(name, c, s, mat, e=2.6, yaw=0, pitch=0, n=8):
    """ก้อนมน ใช้กับไฟและฝาครอบเล็ก"""
    x, y, z = c; w, h, d = s; rows = []; cp, sp, cy, sy = math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw)
    for f, g in ((-.5, .5), (-.4, .86), (0, 1), (.4, .86), (.5, .5)):
        row = []
        for X, Y, Z in ring(0, 0, f * d, w * g, h * g, n=n, e=e):
            Y, Z = Y * cp - Z * sp, Y * sp + Z * cp; row.append((x + X * cy + Z * sy, y + Y, z - X * sy + Z * cy))
        rows.append(row)
    return grid(name, rows, mat, sub=1)

def borrow(src, names, m):
    """ยกชิ้นจาก .blend อีกไฟล์มาไว้ในชิ้นปัจจุบัน  m = เมทริกซ์วางใหม่ (แกน Blender)"""
    old, cols, mats = set(bpy.data.objects), set(bpy.data.collections), set(bpy.data.materials)
    with bpy.data.libraries.load(os.path.join(HERE, src + '.blend')) as (_, b): b.collections = list(names)
    for q in set(bpy.data.materials) - mats: q.name = '~' + re.sub(r'(\*[\d.]+)?(\.\d{3})?$', '', q.name)   # 'hair*.9.001' -> 'hair'
    for c in b.collections:
        for o in [o for o in c.objects if o.type == 'MESH']:
            me = o.data.copy(); me.transform(m @ o.matrix_world); bm = bmesh.new(); bm.from_mesh(me)
            if bm.verts.layers.deform.active: bm.verts.layers.deform.remove(bm.verts.layers.deform.active)
            bm.to_mesh(me); bm.free()
            for a in list(me.color_attributes): me.color_attributes.remove(a)
            for i, q in enumerate(me.materials): me.materials[i] = MAT_(re.sub(r'\.\d{3}$', '', q.name[1:]))
            group.objects.link(bpy.data.objects.new(o.name.split('.')[0] + ' ' + c.name, me))
    for o in set(bpy.data.objects) - old:
        if o.name not in group.objects: bpy.data.objects.remove(o)
    for c in set(bpy.data.collections) - cols: bpy.data.collections.remove(c)
    bpy.ops.outliner.orphans_purge(do_recursive=True)
def save(name): bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, name + '.blend'), compress=True)

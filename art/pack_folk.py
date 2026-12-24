"""ส่งออก folk.blend: ชิ้นส่วนที่มีน้ำหนักข้อต่อ + ท่าทั้งหมด เป็นไฟล์ย่อพิเศษในซอง GLB (ราวหนึ่งในสามของ GLB ปกติ) อ่านโดย src/world/folk.js
export.py เรียกให้เองเมื่อไฟล์มีโครงกระดูกชื่อ 'โครง'
ผิว: เดินทีละสามเหลี่ยมที่ติดกัน จุดใหม่ทำนายจากสามเหลี่ยมก่อนหน้าแล้วเก็บแค่ส่วนต่าง แต่ละชนิดข้อมูลแยกเป็นแถวยาวของตัวเอง gzip จึงบีบได้ดี
ท่า: หมุนของแต่ละข้อเทียบแม่ในแกนเกม (ท่าตั้งต้น = ไม่หมุน) เก็บ x y z ละเอียด 1/2047 (w เป็นบวกเสมอ) ข้อที่นิ่งทั้งท่าเก็บครั้งเดียว ตามด้วยตำแหน่งสะโพก (0.25 มม.) แยกไบต์ต่ำกับสูง"""
import bpy, json, struct, os
import numpy as np
from mathutils import Matrix
MOVE = 19; C = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))   # Blender -> เกม
def meshes(dg):
    out = {}
    for c in bpy.context.scene.collection.children:
        G = {}
        for o in c.objects:
            if o.type != 'MESH': continue
            for m in o.modifiers: m.show_viewport = m.type != 'ARMATURE'
            e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); n = len(me.vertices); co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[:, [0, 2, 1]] * (1, 1, -1); nr = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get('vector', nr); nr = nr.reshape(-1, 3)[:, [0, 2, 1]] * (1, 1, -1)
            t = me.color_attributes.get('tone'); tn = np.ones(n * 4); t and t.data.foreach_get('color', tn); tn = tn.reshape(-1, 4)[:, :3]; J = np.zeros((n, 4), int); W = np.zeros((n, 4)); names = [IX[g.name] for g in o.vertex_groups]
            for i, v in enumerate(me.vertices):
                g = sorted(((x.weight, names[x.group]) for x in v.groups if x.weight > 0), reverse=True)[:4]
                for k, (w, b) in enumerate(g): J[i, k] = b; W[i, k] = w
            q = W / np.maximum(W.sum(1, keepdims=True), 1e-9) * 255; W = np.floor(q + .5).astype(int); W[:, 0] += 255 - W.sum(1)
            for t in me.loop_triangles: G.setdefault(o.material_slots[t.material_index].material.name, []).append((co[list(t.vertices)], nr[list(t.loops)], tn[list(t.vertices)], J[list(t.vertices)], W[list(t.vertices)]))
            e.to_mesh_clear()
        if G: out[c.name] = G
    return out
def clips(o):
    out = []; data = []; sc = bpy.context.scene; o.animation_data_create()
    for a in sorted((a for a in bpy.data.actions if a.get('n')), key=lambda a: a.name):
        o.animation_data.action = a
        if hasattr(o.animation_data, 'action_slot') and a.slots: o.animation_data.action_slot = a.slots[0]
        Q = []; H = []
        for i in range(a['n']):
            sc.frame_set(i); R = {}; q = []
            for b in NAMES[:MOVE]: pb = o.pose.bones[b]; D = pb.matrix @ pb.bone.matrix_local.inverted(); R[b] = C @ D.to_3x3() @ C.transposed(); p = pb.parent; L = (R[p.name].transposed() @ R[b] if p else R[b]).to_quaternion().normalized(); L = L if L.w >= 0 else -L; q.append((L.x, L.y, L.z))
            Q.append(q); h = o.pose.bones['hips']; H.append(C @ (h.matrix.translation - h.bone.matrix_local.translation))
        Q = np.round(np.array(Q) * 2047).astype(int); H = np.round(np.array(H) * 4000).astype(int); dyn = [b for b in range(MOVE) if (np.ptp(Q[:, b], 0) > 3).any()]; still = [b for b in range(MOVE) if b not in dyn]
        rec = {'name': a.name, 'n': a['n'], 'T': round(a['T'], 4), 'loop': bool(a['loop']), 'dyn': dyn, 'at': sum(map(len, data)), **{k: (v if isinstance(v, (int, float, str)) else list(v)) for k, v in a.items() if k not in ('n', 'T', 'loop', 'fps')}}
        data.append(Q[0][still].ravel()); D = np.concatenate([Q[:, dyn].reshape(len(Q), -1), H], 1); D[1:] -= D[:-1].copy(); data.append(D.T.ravel()); out.append(rec)   # เก็บผลต่างทีละเฟรม เรียงตามช่อง บีบได้ดีกว่า
    return out, np.concatenate(data) if data else np.zeros(0, int)
STEP = 2500   # ขั้นต่อเมตร (0.4 มม.)
def walk(T):
    """เรียงสามเหลี่ยมให้ใบถัดไปติดกับใบก่อน และหมุนให้จุดเก่ามาก่อนจุดใหม่ คืนสามเหลี่ยมที่เลขจุดเรียงตามการใช้ครั้งแรก กับลำดับจุดเดิม"""
    E = {}; n = len(T)
    for i, t in enumerate(T):
        for a, b in ((0, 1), (1, 2), (2, 0)): E.setdefault((min(t[a], t[b]), max(t[a], t[b])), []).append(i)
    nb = [[j for a, b in ((0, 1), (1, 2), (2, 0)) for j in E[(min(t[a], t[b]), max(t[a], t[b]))] if j != i] for i, t in enumerate(T)]; done = [False] * n; new = {}; out = []; stack = []; nxt = 0
    def visit(i):
        done[i] = True; t = list(T[i]); k = [x not in new for x in t]
        while k[0] and not all(k) or (not k[2] and k[1]): t = t[1:] + t[:1]; k = k[1:] + k[:1]
        for x in t: new.setdefault(x, len(new))
        out.append([new[x] for x in t]); stack.append(i)
    while len(out) < n:
        while stack:
            c = [j for j in nb[stack[-1]] if not done[j]]
            if c: break
            stack.pop()
        else:
            while done[nxt]: nxt += 1
            visit(nxt); continue
        visit(min(c, key=lambda j: (sum(x not in new for x in T[j]), sum(not done[q] for q in nb[j]))))
    return out, sorted(new, key=new.get)
def octa(n):
    n = n / np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9); xy = n[:, :2].copy(); neg = n[:, 2] < 0; f = (1 - np.abs(xy[:, ::-1])) * np.where(xy >= 0, 1, -1); xy[neg] = f[neg]; return np.clip(np.round((xy * .5 + .5) * 126), 0, 126).astype(int)
def export(out):
    global NAMES, IX
    from rig import NAMES; IX = {n: i for i, n in enumerate(NAMES)}; o = bpy.data.objects['โครง']; M = meshes(bpy.context.evaluated_depsgraph_get())
    for c in bpy.context.scene.collection.children: c.hide_viewport = True
    cl, an = clips(o); mats = []; parts = {}; idx = []; wide = []; pos = []; nor = []; ton = []; jnt = []; wgt = []; total = 0
    for name, G in M.items():
        L = parts[name] = []
        for m in sorted(G):
            X = [np.concatenate([t[i] for t in G[m]]) for i in range(5)]; W = np.floor(X[4] / 255 * 15 + .5).astype(int); W[:, 0] += 15 - W.sum(1); J = np.where(W > 0, X[3], 0); q = np.concatenate([np.round(X[0] * STEP), octa(X[1]), np.clip(np.round(X[2] * 25.5), 0, 31), J, W], 1).astype(int); u, inv = np.unique(q, axis=0, return_inverse=True); tri = inv.reshape(-1, 3); tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
            if not len(tri): continue
            T, order = walk(tri.tolist()); u = u[order]; hi = 0; P = u[:, :3]; last = (0, 0, 0); prev = None; d = []
            for t in T:
                for k, i in enumerate(t):
                    c = hi - i; idx.append(min(c, 255)); c >= 255 and wide.append(c)
                    if c == 0:
                        if k == 2 and prev and t[0] in prev and t[1] in prev: o3 = [x for x in prev if x not in (t[0], t[1])][0]; g = P[t[0]] + P[t[1]] - P[o3]
                        elif k == 2: g = (P[t[0]] + P[t[1]]) // 2
                        elif k == 1: g = P[t[0]]
                        else: g = P[hi - 1] if hi else np.zeros(3, int)
                        d.append(P[i] - g); hi += 1
                prev = t
            if m not in mats: mats.append(m)
            L.append([mats.index(m), len(u), len(T)]); total += len(T); pos.append(np.array(d)); D = lambda a, k: np.diff(a, axis=0, prepend=0) % k; nor.append(D(u[:, 3:5], 128)); ton.append(D(u[:, 5:8], 32)); jnt.append(u[:, 8:12]); wgt.append(u[:, 12:16])
        print('PART', name, sum(x[2] for x in L))
    Zz = lambda p: np.where(p >= 0, p * 2, -p * 2 - 1); two = lambda p: [(p & 255).astype('u1').tobytes(), (p >> 8).astype('u1').tobytes()]; p = Zz(np.concatenate(pos)).T.ravel(); F = lambda L: np.concatenate(L).T.ravel().astype('u1').tobytes(); streams = [np.array(idx, 'u1').tobytes(), np.array(wide, '<u2').tobytes(), *two(p), F(nor), F(ton), F(jnt), F(wgt), *two(Zz(an))]; blob = bytearray(); at = []
    for x in streams: blob += b'\0' * (-len(blob) % 4); at.append([len(blob), len(x)]); blob += x
    blob += b'\0' * (-len(blob) % 4); B = o.data.bones; bones = [[n, NAMES.index(B[n].parent.name) if B[n].parent else -1, *[round(v, 5) for v in C @ B[n].head_local]] for n in NAMES]
    j = json.dumps({'asset': {'version': '2.0'}, 'folk': {'step': STEP, 'mats': mats, 'parts': parts, 'bones': bones, 'clips': cl, 'at': at}}, separators=(',', ':'), ensure_ascii=False).encode(); j += b' ' * (-len(j) % 4)
    open(out, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob); import gzip; z = lambda x: len(gzip.compress(x, 9)); print('รวม', total, 'สามเหลี่ยม', sum(map(len, pos)), 'จุด', len(cl), 'ท่า SIZE', os.path.getsize(out), 'gz', z(open(out, 'rb').read()), dict(zip(('json', 'ลำดับ', 'ยาว', 'ตำแหน่งต่ำ', 'ตำแหน่งสูง', 'normal', 'เงา', 'ข้อ', 'น้ำหนัก', 'ท่าต่ำ', 'ท่าสูง'), [z(j)] + [z(x) for x in streams])))

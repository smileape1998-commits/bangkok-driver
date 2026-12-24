"""ย่อ GLB ให้โหลดเร็วบนมือถือ (เล็กลงราวครึ่งหนึ่ง): ตำแหน่ง = uint16 ตามขนาดของไฟล์นั้น, normal = uint8, ตัด JSON ที่เกมไม่ใช้
extras.pack = [จำนวนขั้นต่อเมตร, ค่าต่ำสุด] อ่านโดย src/world/kit3d.js  export.py เรียกให้เองทุกครั้ง หรือสั่งเอง: python3 art/pack.py ชื่อไฟล์"""
import json, os, struct, sys
from array import array

def pack(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); base = 28 + n
    if g.get('extras'): return print('ย่อแล้ว', f)
    def get(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}[a['componentType']]; o = base + v.get('byteOffset', 0) + a.get('byteOffset', 0); r = array(t); r.frombytes(b[o:o + r.itemsize * a['count'] * (3 if a['type'] == 'VEC3' else 1)]); return r
    blob = bytearray(); acc = []; seen = {}
    def put(data, ct, kind):
        raw = data.tobytes(); c = len(data) // (3 if kind == 'VEC3' else 1)
        if raw not in seen:
            while len(blob) % data.itemsize: blob.append(0)
            at = blob.find(raw) if ct == 5123 and kind == 'SCALAR' else -1   # ลำดับจุดของแผ่นสี่เหลี่ยมซ้ำกันเกือบหมด ใช้ร่วมกันได้
            while at > 0 and at % 2: at = blob.find(raw, at + 1)
            if at < 0: at = len(blob); blob.extend(raw)
            seen[raw] = at
        acc.append({'bufferView': 0, 'byteOffset': seen[raw], 'componentType': ct, 'count': c, 'type': kind}); return len(acc) - 1
    prims = sorted(((len(get(p['indices'])), id(p), p) for m in g['meshes'] for p in m['primitives']), reverse=True); P = {id(p): get(p['attributes']['POSITION']) for _, _, p in prims}
    lo = min(min(a) for a in P.values()); hi = max(max(a) for a in P.values()); k = int(65535 / (hi - lo + 1e-6)); k = min(k, 20000)
    for _, _, p in prims:
        I = get(p['indices']); big = max(I) > 65535; p['indices'] = put(array('I' if big else 'H', I), 5125 if big else 5123, 'SCALAR')
        p['attributes'] = {'POSITION': put(array('H', [min(65535, max(0, round((v - lo) * k))) for v in P[id(p)]]), 5123, 'VEC3'), 'NORMAL': put(array('B', [min(254, max(0, round(v * 127) + 127)) for v in get(p['attributes']['NORMAL'])]), 5121, 'VEC3')}; p.pop('mode', None)
    while len(blob) % 4: blob.append(0)
    out = {'asset': {'version': '2.0'}, 'extras': {'pack': [k, lo]}, 'nodes': [{'mesh': o['mesh'], 'name': o['name']} for o in g['nodes'] if 'mesh' in o], 'meshes': [{'primitives': m['primitives']} for m in g['meshes']], 'materials': [{'name': m['name']} for m in g['materials']], 'accessors': acc, 'bufferViews': [{'buffer': 0, 'byteLength': len(blob)}], 'buffers': [{'byteLength': len(blob)}]}
    j = json.dumps(out, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob); print('PACK', len(b), '->', os.path.getsize(f), 'ละเอียด', round(1000 / k, 3), 'มม.')

if __name__ == '__main__': pack(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets', sys.argv[-1] + '.glb'))

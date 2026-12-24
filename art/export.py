"""ส่งออก .blend เป็น GLB ให้เกม: หนึ่งคอลเลกชัน = หนึ่งชิ้นที่ขยับได้ ชื่อวัสดุคือสิ่งที่เกมใช้เลือกสี (src/world/kit3d.js)
ไม่แก้ไฟล์ .blend  ใช้: blender -b art/cub.blend -P art/export.py"""
import bpy, bmesh, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import pack
src = bpy.data.filepath; out = os.path.join(os.path.dirname(src), '..', 'src', 'assets', os.path.splitext(os.path.basename(src))[0] + '.glb')
if 'โครง' in bpy.data.objects: import pack_folk; pack_folk.export(out); sys.exit()   # คนที่มีโครงกระดูก
dg = bpy.context.evaluated_depsgraph_get(); done = []
for c in list(bpy.context.scene.collection.children):
    made = []
    for o in [o for o in c.objects if o.type in {'MESH', 'CURVE'}]:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); me.transform(o.matrix_world); n = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(n); made.append(n)
    bpy.ops.object.select_all(action='DESELECT')
    for n in made: n.select_set(True)
    bpy.context.view_layer.objects.active = made[0]; bpy.ops.object.join(); j = bpy.context.view_layer.objects.active; j.name = 'part_' + c.name; done.append(j)
    j.data.calc_loop_triangles(); print('PART', c.name, len(j.data.loop_triangles), 'tris')
bpy.ops.object.select_all(action='DESELECT')
for j in done: j.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_texcoords=False, export_normals=True, export_animations=False, export_apply=False)
pack.pack(out); print('SIZE', os.path.getsize(out))

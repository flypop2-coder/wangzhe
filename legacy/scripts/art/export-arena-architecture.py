"""Export authored modular architecture. Never save disposable export changes."""
import bpy, json, math, hashlib
from pathlib import Path
from mathutils import Vector, Matrix

root = Path(__file__).resolve().parents[2]
out = root/'output/arena-paths-055'; out.mkdir(parents=True,exist_ok=True)
assert Path(bpy.data.filepath).name == 'architecture-library.blend'
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
assert len(meshes) == 8
groups = {name:[o for o in meshes if o.get('arena_asset') == name]
          for name in ('road-a','road-b','road-junction','wall-module','wall-pillar')}
assert [len(g) for g in groups.values()] == [2,2,1,2,1]
for image in bpy.data.images:
    if image.type == 'IMAGE' and max(image.size) > 1024:
        factor = 1024/max(image.size); image.scale(round(image.size[0]*factor),round(image.size[1]*factor))
report = []
for name, objects in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True); obj.matrix_world = Matrix.Translation(-Vector(obj['export_offset'])) @ obj.matrix_world
    bpy.context.view_layer.update()
    points = [o.matrix_world @ v.co for o in objects for v in o.data.vertices]
    minimum = [min(p[i] for p in points) for i in range(3)]
    maximum = [max(p[i] for p in points) for i in range(3)]
    assert abs(minimum[2]) < .002, (name,minimum)
    if name in ('road-a','road-b'): assert maximum[0] < 4.15 and maximum[1] < 1.95 and maximum[2] < .24
    if name == 'road-junction': assert maximum[0] < 4.21 and maximum[1] < 4.21 and maximum[2] < .24
    if name == 'wall-module': assert maximum[0] <= 2.201 and maximum[1] <= 4.001 and maximum[2] < 2.39
    if name == 'wall-pillar': assert max(math.hypot(p.x,p.y) for p in points) < 1.51 and maximum[2] < 3.35
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects)>1: bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active; obj.name = name
    path = root/'android/app/src/main/assets/arena'/(name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_apply=True,
        export_materials='EXPORT',export_extras=True,export_animations=False,export_cameras=False,export_lights=False)
    obj.data.calc_loop_triangles()
    report.append({'asset':name,'source_objects':len(objects),'triangles':len(obj.data.loop_triangles),
        'bounds_blender':[minimum,maximum],'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
(out/'export-report.json').write_text(json.dumps(report,indent=2))
print('PASS: five modular GLBs exported from authored meshes; source library unchanged')

"""Export existing artist meshes to four runtime GLBs without saving the master."""
import bpy, json, math, hashlib
from pathlib import Path
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[2]
destination = root / 'android/app/src/main/assets/arena'
(root / 'output/arena-core-054').mkdir(parents=True, exist_ok=True)
assert Path(bpy.data.filepath).name == 'core-master.blend'
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
assert len(meshes) == 15 and all(o.name.startswith('Core.') for o in meshes)
groups = {name: [o for o in meshes if o['arena_asset'] == name]
          for name in ('core', 'core-runes', 'core-crystal', 'core-orbit')}
assert [len(v) for v in groups.values()] == [6, 2, 5, 2]
report = []
for name, objects in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
        obj.matrix_world = Matrix.Translation(-Vector(obj.get('export_offset', [0, 0, 0]))) @ obj.matrix_world
    bpy.context.view_layer.update()
    vertices = [o.matrix_world @ v.co for o in objects for v in o.data.vertices]
    minimum = [min(v[i] for v in vertices) for i in range(3)]
    maximum = [max(v[i] for v in vertices) for i in range(3)]
    radius = max(math.hypot(v.x, v.y) for v in vertices)
    # Fit the legacy core's 5.3-unit stone footprint and the existing health bar.
    if name == 'core': assert radius <= 5.3 and abs(minimum[2]) < .001 and maximum[2] < 5.1
    if name == 'core-crystal': assert abs(minimum[2]) < .002 and 5.6 < maximum[2] < 5.8
    if name == 'core-orbit': assert radius < 3.2 and minimum[2] > -1.4 and maximum[2] < 1.4
    if name in ('core-runes', 'core-orbit'):
        mat = bpy.data.materials['Core.TeamRune']
        next(n for n in mat.node_tree.nodes if n.type == 'EMISSION').inputs['Color'].default_value = (1, 1, 1, 1)
    if name == 'core-crystal':
        bpy.data.materials['Core.EnergyCrystal'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
    bpy.context.view_layer.objects.active = objects[0]
    # These joins affect only this disposable export scene. The .blend keeps
    # every independent component available for further graphical editing.
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active; obj.name = name
    path = destination / (name + '.glb')
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True,
        export_apply=True, export_materials='EXPORT', export_extras=True,
        export_animations=False, export_cameras=False, export_lights=False)
    obj.data.calc_loop_triangles()
    report.append({'asset': name, 'source_objects': len(objects),
        'triangles': len(obj.data.loop_triangles), 'bounds_blender': [minimum, maximum],
        'radius': radius, 'bytes': path.stat().st_size,
        'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
(root / 'output/arena-core-054/export-report.json').write_text(json.dumps(report, indent=2))
print('PASS: four Blender core resources exported; editable source unchanged')

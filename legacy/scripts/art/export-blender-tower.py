"""Export the existing GUI-authored tower master; never save export mutations."""
import bpy, json, math, hashlib
from pathlib import Path
from mathutils import Matrix, Vector
root = Path(__file__).resolve().parents[2]
destination = root / 'android/app/src/main/assets/arena'
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.get('arena_asset')]
assert len(meshes) == 16, 'Load the reviewed tower-master.blend first'
groups = {name: [o for o in meshes if o['arena_asset'] == name]
          for name in ('tower', 'tower-runes', 'tower-crystal')}
assert [len(v) for v in groups.values()] == [10, 5, 1]
report = []
for name, objects in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
        offset = obj.get('export_offset', [0, 0, 0])
        obj.matrix_world = Matrix.Translation(-Vector(offset)) @ obj.matrix_world
    bpy.context.view_layer.update()
    vertices = [o.matrix_world @ v.co for o in objects for v in o.data.vertices]
    minimum = [min(v[i] for v in vertices) for i in range(3)]
    maximum = [max(v[i] for v in vertices) for i in range(3)]
    radius = max(math.hypot(v.x, v.y) for v in vertices)
    if name == 'tower':
        assert radius <= 3.5 and minimum[2] >= -.001 and maximum[2] < 7.6, (radius, minimum, maximum)
    if name == 'tower-crystal':
        assert abs(minimum[2]) < .001 and 2.85 < maximum[2] < 2.95, (minimum, maximum)
    # Runtime supplies the faction colors. The authored frame/stone/jade keep
    # their original material factors, while these two resources export white.
    if name == 'tower-runes':
        mat = bpy.data.materials['Tower.TeamRune']
        next(n for n in mat.node_tree.nodes if n.type == 'EMISSION').inputs['Color'].default_value = (1, 1, 1, 1)
    if name == 'tower-crystal':
        bpy.data.materials['Tower.EnergyCrystal'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1, 1, 1, 1)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        # Consolidate only the export copy to reduce per-tower renderables. The
        # master retains all individual editable components and material slots.
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name; obj['arena_asset'] = name
    path = destination / (name + '.glb')
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True,
        export_apply=True, export_materials='EXPORT', export_extras=True,
        export_animations=False, export_cameras=False, export_lights=False)
    obj.data.calc_loop_triangles()
    report.append({'asset': name, 'source_objects': len(objects),
        'triangles': len(obj.data.loop_triangles), 'bounds_blender': [minimum, maximum],
        'radius': radius, 'bytes': path.stat().st_size,
        'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
(root / 'output/arena-tower-053/export-report.json').write_text(json.dumps(report, indent=2))
print('PASS: three Blender tower assets exported; editable master unchanged')

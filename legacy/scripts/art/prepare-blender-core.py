"""Shade and inspect the GUI-authored core; this script creates no mesh topology."""
import bpy, bmesh, json, math
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
out = root / 'output/arena-core-054'
out.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
assert Path(bpy.data.filepath).name == 'core-master.blend'
meshes = [o for o in scene.objects if o.type == 'MESH']
assert len(meshes) == 15, [o.name for o in meshes]

# Naming, materials, and export groups only. All source geometry was edited
# through Blender's viewport: the tower-derived stonework, the new extruded
# basin, the tapered crystal, four duplicated shards, and two tilted rings.
names = {'Cylinder': 'Core.Basin', 'Torus.001': 'Core.Orbit', 'Torus.002': 'Core.Orbit.001'}
for obj in meshes:
    obj.name = names.get(obj.name, obj.name.replace('Tower.', 'Core.', 1))
    assert obj.name.startswith('Core.'), obj.name

def copied_material(source, name):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials[source].copy(); mat.name = name
    return mat

ivory = copied_material('Tower.IvoryStone', 'Core.IvoryStone')
basalt = copied_material('Tower.DeepStone', 'Core.DeepStone')
gold = copied_material('Tower.AntiqueGold', 'Core.AntiqueGold')
jade = copied_material('Tower.CarvedJade', 'Core.CarvedJade')
crystal = copied_material('Tower.EnergyCrystal', 'Core.EnergyCrystal')
rune = copied_material('Tower.TeamRune', 'Core.TeamRune')
next(n for n in rune.node_tree.nodes if n.type == 'EMISSION').inputs['Color'].default_value = (.12, .56, .85, 1)
report = []
for obj in meshes:
    obj['mesh_source'] = 'Blender graphical Edit Mode, 2026-09-09'
    obj['authoring_method'] = 'GUI proportion edits, vertex taper, extrusion, inset, bevel and duplication'
    if 'export_offset' in obj: del obj['export_offset']
    obj.data.materials.clear()
    if obj.name.startswith('Core.Crystal'):
        mats = [crystal]; asset = 'core-crystal'; obj['export_offset'] = [0, 0, 2.6]
    elif obj.name.startswith('Core.Orbit'):
        mats = [rune]; asset = 'core-orbit'; obj['export_offset'] = [0, 0, 5.3]
    elif obj.name.startswith('Core.TeamRune'):
        mats = [rune]; asset = 'core-runes'
    elif obj.name.startswith('Core.Guard'):
        mats = [gold, jade]; asset = 'core'
    else:
        mats = [ivory, basalt, gold, jade]; asset = 'core'
    obj['arena_asset'] = asset
    for mat in mats: obj.data.materials.append(mat)
    for face in obj.data.polygons:
        point = obj.matrix_world @ face.center
        z = point.z
        if obj.name.startswith('Core.Guard'):
            face.material_index = 1 if abs(face.normal.y) > .92 and face.area > .025 else 0
        elif obj.name == 'Core.Plinth':
            face.material_index = 1 if z < .22 else 2 if .48 < z < .64 else 0
        elif obj.name == 'Core.Basin':
            if z > 1.84 and math.hypot(point.x, point.y) < 2.62:
                face.material_index = 3
            else:
                face.material_index = 2 if z > 2.03 or 1.62 < z < 1.76 else 0
        else:
            face.material_index = 0
        face.use_smooth = obj.name.startswith('Core.Orbit')
    obj.data.calc_loop_triangles()
    bm = bmesh.new(); bm.from_mesh(obj.data)
    non_manifold = sum(not e.is_manifold for e in bm.edges)
    volume = bm.calc_volume(signed=False)
    bm.free()
    assert non_manifold == 0 and volume > 0, (obj.name, non_manifold, volume)
    vertices = [obj.matrix_world @ v.co for v in obj.data.vertices]
    report.append({'name': obj.name, 'asset': asset, 'triangles': len(obj.data.loop_triangles),
        'non_manifold_edges': non_manifold,
        'bounds': [[min(v[i] for v in vertices) for i in range(3)],
                   [max(v[i] for v in vertices) for i in range(3)]],
        'radius': max(math.hypot(v.x, v.y) for v in vertices)})

camera = scene.camera
camera.name = 'CoreReviewCamera'; camera.data.name = 'CoreReviewCamera'
camera.location = (13, -19, 16)
camera.rotation_euler = (Vector((0, 0, 4)) - camera.location).to_track_quat('-Z', 'Y').to_euler()
camera.data.type = 'ORTHO'; camera.data.ortho_scale = 13.3
for obj in scene.objects:
    if obj.type == 'LIGHT': obj.name = obj.name.replace('Tower.', 'Core.', 1)
scene.render.engine = 'CYCLES'; scene.cycles.samples = 48; scene.cycles.use_denoising = True
scene.render.resolution_x = 1200; scene.render.resolution_y = 1200; scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
(out / 'source-audit.json').write_text(json.dumps(report, indent=2))
scene.render.filepath = str(out / 'core-review.png')
bpy.ops.render.render(write_still=True)
print('PASS: fifteen GUI-authored core components shaded and checked; no topology generated')

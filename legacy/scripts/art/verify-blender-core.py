"""Import actual exported GLBs and inspect blue/red palettes at runtime transforms."""
import bpy, json, struct, math
from pathlib import Path
from mathutils import Matrix

root = Path(__file__).resolve().parents[2]
(root / 'output/arena-core-054').mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
for obj in scene.objects:
    if obj.type == 'MESH': obj.hide_render = True
report = []; imported = {}
for name in ('core', 'core-runes', 'core-crystal', 'core-orbit'):
    path = root / 'android/app/src/main/assets/arena' / (name + '.glb')
    data = path.read_bytes(); size = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20 + size])
    assert len(gltf['meshes']) == 1, name
    assert all(m.get('alphaMode', 'OPAQUE') == 'OPAQUE' for m in gltf['materials']), name
    if name in ('core-runes', 'core-orbit'):
        assert all('KHR_materials_unlit' in m.get('extensions', {}) for m in gltf['materials']), name
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    assert len(objects) == 1 and objects[0].parent is None, name
    obj = objects[0]
    points = [obj.matrix_world @ v.co for v in obj.data.vertices]
    radius = max(math.hypot(v.x, v.y) for v in points)
    minimum = min(v.z for v in points); maximum = max(v.z for v in points)
    if name == 'core': assert radius <= 5.3 and abs(minimum) < .001 and maximum < 5.1
    if name == 'core-crystal': assert abs(minimum) < .002 and 5.6 < maximum < 5.8
    if name == 'core-orbit': assert radius < 3.2 and minimum > -1.4 and maximum < 1.4
    height = {'core': .25, 'core-runes': .25, 'core-crystal': 2.85, 'core-orbit': 5.55}[name]
    obj.matrix_world = Matrix.Translation((0, 0, height)) @ obj.matrix_world
    imported[name] = obj
    report.append({'asset': name, 'radius': radius, 'height_range': [minimum, maximum],
        'materials': len(gltf['materials']), 'primitives': len(gltf['meshes'][0]['primitives'])})

def linear(value):
    c = value / 255
    return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4

def tint(obj, rgb):
    color = tuple(linear((rgb >> shift) & 255) for shift in (16, 8, 0)) + (1,)
    for mat in obj.data.materials:
        changed = False
        for node in mat.node_tree.nodes:
            if node.type == 'BSDF_PRINCIPLED':
                node.inputs['Base Color'].default_value = color; changed = True
            elif node.type == 'EMISSION':
                node.inputs['Color'].default_value = color; changed = True
        assert changed, mat.name

for team, rune, crystal in [('blue', 0x6bd6ff, 0x80e3ff), ('red', 0xff6c58, 0xff7c71)]:
    for name in ('core-runes', 'core-orbit'): tint(imported[name], rune)
    tint(imported['core-crystal'], crystal)
    scene.render.filepath = str(root / 'output/arena-core-054' / ('core-glb-' + team + '.png'))
    bpy.ops.render.render(write_still=True)
(root / 'output/arena-core-054/glb-verification.json').write_text(json.dumps(report, indent=2))
print('PASS: actual core GLBs reimported, bounded, opaque and rendered in both faction colors')

"""Read back actual runtime GLBs and render them with the Blender review camera."""
import bpy, json, struct
from pathlib import Path
root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
originals = [o for o in scene.objects if o.get('arena_asset')]
report = []
for original in originals:
    name = original['arena_asset']
    data = (root / 'android/app/src/main/assets/arena' / (name + '.glb')).read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20+length])
    modes = [m.get('alphaMode', 'OPAQUE') for m in gltf['materials']]
    assert all(m in ('OPAQUE', 'MASK') for m in modes), (name, modes)
    assert all('uri' not in image for image in gltf.get('images', [])), name
    original.hide_render = True
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(root / 'android/app/src/main/assets/arena' / (name + '.glb')))
    meshes = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    assert len(meshes) == 1, name
    obj = meshes[0]
    assert abs(obj.dimensions.z - original['game_height']) < .001, (name, obj.dimensions)
    obj.location = original.location.copy()
    report.append({'asset': name, 'embedded_images': len(gltf.get('images', [])), 'alpha_modes': modes,
                   'height': obj.dimensions.z})
scene.render.filepath = str(root / 'output/arena-nature-052/nature-glb-roundtrip.png')
bpy.ops.render.render(write_still=True)
(root / 'output/arena-nature-052/glb-verification.json').write_text(json.dumps(report, indent=2))
print('PASS: eight exported GLBs import at intended scale with embedded textures and opaque/masked materials')

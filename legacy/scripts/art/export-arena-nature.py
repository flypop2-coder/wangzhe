"""Export edited Blender nature meshes, preserving their authored topology.

Run with nature-library.blend loaded. Display positions are removed only for
runtime exports. The editable master and its full-size textures are not saved.
"""
import bpy, json
from pathlib import Path

root = Path(__file__).resolve().parents[2]
destination = root / 'android/app/src/main/assets/arena'
assets = [o for o in bpy.context.scene.objects if o.get('arena_asset')]
if len(assets) != 8:
    raise RuntimeError('Expected the eight reviewed artist-authored nature assets')
for image in bpy.data.images:
    width, height = image.size
    if image.type == 'IMAGE' and max(width, height) > 1024:
        scale = 1024 / max(width, height)
        image.scale(round(width*scale), round(height*scale))
report = []
for obj in assets:
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True); bpy.context.view_layer.objects.active = obj
    display = obj.location.copy(); obj.location = (0, 0, 0)
    bpy.context.view_layer.update()
    name = obj['arena_asset']
    bpy.ops.export_scene.gltf(filepath=str(destination / (name + '.glb')),
        export_format='GLB', use_selection=True, export_apply=True,
        export_animations=False, export_materials='EXPORT', export_extras=True,
        export_cameras=False, export_lights=False)
    obj.data.calc_loop_triangles()
    report.append({'asset': name, 'source': obj['source_model'],
        'author': obj['author'], 'license': obj['license'],
        'dimensions_blender': list(obj.dimensions),
        'triangles': len(obj.data.loop_triangles),
        'bytes': (destination / (name + '.glb')).stat().st_size})
    obj.location = display
(root / 'output/arena-nature-052/export-report.json').write_text(json.dumps(report, indent=2))
print('Exported', len(report), 'artist-authored nature assets; master left unchanged')

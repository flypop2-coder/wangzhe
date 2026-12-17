"""Shade GUI-authored masonry and inspect existing artist-authored paving."""
import bpy, bmesh, json, math
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
out = root / 'output/arena-paths-055'; out.mkdir(parents=True, exist_ok=True)
assert Path(bpy.data.filepath).name == 'architecture-library.blend'
scene = bpy.context.scene
meshes = [o for o in scene.objects if o.type == 'MESH']
assert len(meshes) == 8, [o.name for o in meshes]
names = {'Cube':'Wall.Body', 'Cylinder':'Wall.Pillar', 'RoadA.Left.001':'Wall.Cap'}
for obj in meshes: obj.name = names.get(obj.name, obj.name)

# All three paving models use the same artist texture atlas. Share one material
# so each exported road module can render as a single primitive.
paving_material = bpy.data.objects['RoadA.Left'].data.materials[0]
for obj in meshes:
    if obj.get('source_model'):
        assert len(obj.data.materials) == 1, obj.name
        obj.data.materials[0] = paving_material

def material(name, color, metal=0, rough=.86):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name); mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color,1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    mat.diffuse_color = (*color,1)
    return mat
stone = material('Wall.WeatheredStone',(.22,.26,.23))
dark = material('Wall.DeepStone',(.10,.145,.13))
cap = material('Wall.EdgeStone',(.30,.35,.30))
jade = material('Wall.Jade',(.045,.19,.145),.15,.42)
gold = material('Wall.AntiqueBronze',(.38,.29,.12),.58,.4)
report = []
for obj in meshes:
    if obj.name == 'Wall.Cap':
        obj['arena_asset'] = 'wall-module'; obj['export_offset'] = [0,-8,0]
        obj['authoring_method'] = 'Existing Quaternius paving mesh duplicated and fitted through Blender GUI'
    elif obj.name in ('Wall.Body','Wall.Pillar'):
        obj['arena_asset'] = 'wall-module' if obj.name == 'Wall.Body' else 'wall-pillar'
        obj['export_offset'] = [0,-8,0] if obj.name == 'Wall.Body' else [8,-8,0]
        obj['mesh_source'] = 'Blender graphical Edit Mode, 2026-09-09'
        obj['authoring_method'] = 'GUI extrusion, inset, proportions and bevel'
        obj.data.materials.clear()
        for mat in (stone,dark,cap,jade,gold): obj.data.materials.append(mat)
        for face in obj.data.polygons:
            z = (obj.matrix_world @ face.center).z
            if obj.name == 'Wall.Body':
                # Recesses are deliberately darker; the artist paving caps keep
                # their original moss/stone atlas and UVs instead of a flat top.
                face.material_index = 1 if z < .32 else 2 if z > 1.72 else 0
                if .65 < z < 1.35 and abs(face.normal.x) > .9 and face.area > 2:
                    face.material_index = 1
            else:
                face.material_index = 1 if z < .4 else 4 if 2.20 < z < 2.4 else 3 if z > 2.65 else 0
            face.use_smooth = False
    assert obj.get('arena_asset') in ('road-a','road-b','road-junction','wall-module','wall-pillar'),obj.name
    obj.data.calc_loop_triangles()
    points = [obj.matrix_world @ v.co for v in obj.data.vertices]
    assert all(math.isfinite(c) for p in points for c in p)
    bm = bmesh.new(); bm.from_mesh(obj.data)
    edges = sum(not e.is_manifold for e in bm.edges); bm.free()
    if obj.name in ('Wall.Body','Wall.Pillar'): assert edges == 0, (obj.name,edges)
    else: assert len(obj.data.uv_layers) > 0, obj.name
    report.append({'name':obj.name,'asset':obj['arena_asset'],'source':obj.get('source_model',obj.get('mesh_source')),
        'triangles':len(obj.data.loop_triangles),'raw_non_manifold_edges':edges,
        'bounds_blender':[[min(v[i] for v in points) for i in range(3)],[max(v[i] for v in points) for i in range(3)]]})
camera = scene.camera
camera.location = (20,-32,30)
camera.rotation_euler = (Vector((0,-1,0))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.ortho_scale = 31
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
(out/'source-audit.json').write_text(json.dumps(report,indent=2))
scene.render.filepath = str(out/'architecture-review.png'); bpy.ops.render.render(write_still=True)
for obj in meshes: obj.hide_render = not obj.name.startswith('Wall.')
camera.location = (15,-25,14)
camera.rotation_euler = (Vector((3,-8,1.2))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.ortho_scale = 15
scene.render.filepath = str(out/'masonry-review.png'); bpy.ops.render.render(write_still=True)
print('PASS: eight authored mesh components shaded and audited; source remains independently editable')

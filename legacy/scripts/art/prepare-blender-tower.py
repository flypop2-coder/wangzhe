"""Shade and stage the tower mesh authored in Blender's graphical Edit Mode.

No mesh topology is created here. Geometry must already exist in tower-master.
"""
import bpy, bmesh, json, math
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
meshes = [o for o in scene.objects if o.type == 'MESH']
assert len(meshes) == 16, [o.name for o in meshes]
assert all(o.name.startswith('Tower.') for o in meshes)

def material(name, color, metal, roughness):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = roughness
    mat.diffuse_color = (*color, 1)
    return mat

ivory = material('Tower.IvoryStone', (.52, .55, .49), .04, .72)
basalt = material('Tower.DeepStone', (.12, .21, .20), .10, .82)
gold = material('Tower.AntiqueGold', (.64, .40, .12), .78, .30)
jade = material('Tower.CarvedJade', (.018, .22, .18), .27, .31)
glass = material('Tower.EnergyCrystal', (.23, .72, .88), .38, .17)
rune = bpy.data.materials.get('Tower.TeamRune') or bpy.data.materials.new('Tower.TeamRune')
rune.use_nodes = True
rune.node_tree.nodes.clear()
output = rune.node_tree.nodes.new('ShaderNodeOutputMaterial')
emission = rune.node_tree.nodes.new('ShaderNodeEmission')
emission.inputs['Color'].default_value = (.10, .64, 1, 1)
emission.inputs['Strength'].default_value = 1
# Blender 4.5's glTF exporter recognizes this camera-ray setup as
# KHR_materials_unlit. A bare Emission shader instead exports a black PBR
# base plus white emission, which prevents the runtime faction tint working.
light_path = rune.node_tree.nodes.new('ShaderNodeLightPath')
mix = rune.node_tree.nodes.new('ShaderNodeMixShader')
transparent = rune.node_tree.nodes.new('ShaderNodeBsdfTransparent')
rune.node_tree.links.new(light_path.outputs['Is Camera Ray'], mix.inputs[0])
rune.node_tree.links.new(transparent.outputs[0], mix.inputs[1])
rune.node_tree.links.new(emission.outputs[0], mix.inputs[2])
rune.node_tree.links.new(mix.outputs[0], output.inputs['Surface'])
rune.diffuse_color = (.10, .64, 1, 1)

report = []
for obj in meshes:
    obj['mesh_source'] = 'Blender graphical Edit Mode, 2026-09-09'
    obj['authoring_method'] = 'GUI extrusion, inset, bevel and object duplication'
    obj.data.materials.clear()
    if obj.name.startswith('Tower.TeamRune'):
        mats = [rune]; obj['arena_asset'] = 'tower-runes'
    elif obj.name == 'Tower.Crystal':
        mats = [glass]; obj['arena_asset'] = 'tower-crystal'
        obj['export_offset'] = [0, 0, 5.8]
    elif obj.name.startswith('Tower.Frame'):
        mats = [gold]; obj['arena_asset'] = 'tower'
    elif obj.name.startswith('Tower.Guard'):
        mats = [gold, jade]; obj['arena_asset'] = 'tower'
    else:
        mats = [ivory, basalt, gold]; obj['arena_asset'] = 'tower'
    for mat in mats:
        obj.data.materials.append(mat)
    for face in obj.data.polygons:
        z = (obj.matrix_world @ face.center).z
        if obj.name.startswith('Tower.Guard'):
            face.material_index = 1 if abs(face.normal.y) > .92 and face.area > .025 else 0
        elif obj.name == 'Tower.Plinth':
            face.material_index = 1 if z < .22 else 2 if .48 < z < .64 else 0
        elif obj.name == 'Tower.Column':
            face.material_index = 2 if face.center.z > 1.83 else 0
        else:
            face.material_index = 0
        # Keep the authored facets; bevels already provide soft edge highlights.
        face.use_smooth = False
    obj.data.calc_loop_triangles()
    bounds = [obj.matrix_world @ v.co for v in obj.data.vertices]
    bm = bmesh.new(); bm.from_mesh(obj.data)
    boundary_edges = sum(not e.is_manifold for e in bm.edges)
    bm.free()
    assert boundary_edges == 0, (obj.name, boundary_edges)
    report.append({'name': obj.name, 'asset': obj['arena_asset'],
        'triangles': len(obj.data.loop_triangles), 'non_manifold_edges': boundary_edges,
        'bounds': [[min(v[i] for v in bounds) for i in range(3)],
                   [max(v[i] for v in bounds) for i in range(3)]],
        'location': list(obj.location), 'rotation': list(obj.rotation_euler)})

def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat('-Z', 'Y').to_euler()
if 'TowerReviewCamera' not in bpy.data.objects:
    camera = bpy.data.cameras.new('TowerReviewCamera')
    obj = bpy.data.objects.new('TowerReviewCamera', camera); scene.collection.objects.link(obj)
    obj.location = (11, -17, 11); aim(obj, (0, 0, 4))
    camera.type = 'ORTHO'; camera.ortho_scale = 11
    scene.camera = obj
    for name, location, color, energy, size in [
        ('Tower.Key', (4, -8, 13), (1, .88, .69), 1800, 7),
        ('Tower.Fill', (-8, -3, 7), (.51, .77, 1), 1250, 9),
        ('Tower.Rim', (2, 7, 10), (.65, 1, .93), 2000, 6),
    ]:
        light = bpy.data.lights.new(name, 'AREA')
        light.energy = energy; light.size = size; light.color = color
        obj = bpy.data.objects.new(name, light); scene.collection.objects.link(obj)
        obj.location = location; aim(obj, (0, 0, 3.5))
world = bpy.data.worlds.get('Tower.ReviewWorld') or bpy.data.worlds.new('Tower.ReviewWorld')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.085, .13, .17, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = .6
scene.world = world
scene.render.engine = 'CYCLES'; scene.cycles.samples = 48; scene.cycles.use_denoising = True
scene.render.resolution_x = 1200; scene.render.resolution_y = 1200
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
(root / 'output/arena-tower-053/source-audit.json').write_text(json.dumps(report, indent=2))
scene.render.filepath = str(root / 'output/arena-tower-053/tower-review.png')
bpy.ops.render.render(write_still=True)
print('PASS: shaded sixteen GUI-authored tower components; no new topology generated')

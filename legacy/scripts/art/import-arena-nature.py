"""Prepare artist-authored Quaternius meshes in an editable Blender library.

Only imports, scales, shades and organizes existing models; no mesh topology is
generated. Run once from a factory-startup Blender session. Subsequent edits
belong in nature-library.blend; export-arena-nature.py reads that master.
"""
import bpy
from pathlib import Path
from mathutils import Vector, Matrix

root = Path(__file__).resolve().parents[2]
source = root / 'assets/arena/source/quaternius-stylized-nature-standard/glTF'
master = root / 'assets/arena/blender/nature-library.blend'
if master.exists():
    raise RuntimeError('Master already exists; edit it in Blender instead of replacing it')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
specs = [
    ('tree-canopy', 'CommonTree_1', 8.8, (-8, 3, 0)),
    ('tree-pine', 'Pine_2', 10.0, (0, 5, 0)),
    ('rock-ridge', 'Rock_Medium_1', 2.6, (7, 4, 0)),
    ('rock-moss', 'Rock_Medium_3', 2.4, (10, 1, 0)),
    ('bush-leafy', 'Bush_Common', 1.7, (-7, -2, 0)),
    ('grass-tall', 'Grass_Wispy_Tall', 2.0, (-2, -2, 0)),
    ('fern', 'Fern_1', .95, (2, -2, 0)),
    ('flowers', 'Flower_3_Group', 1.1, (6, -2, 0)),
]
for name, filename, height, display in specs:
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(source / (filename + '.gltf')))
    meshes = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    if len(meshes) != 1:
        raise RuntimeError('Expected one authored mesh for ' + filename)
    obj = meshes[0]
    bounds = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    scale = height / (max(v.z for v in bounds) - min(v.z for v in bounds))
    obj.matrix_world = (Matrix.Translation((0, 0, -min(v.z for v in bounds)*scale))
                        @ Matrix.Diagonal((scale, scale, scale, 1)) @ obj.matrix_world)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.name = name
    obj['arena_asset'] = name
    obj['source_model'] = filename + '.gltf'
    obj['author'] = 'Quaternius'
    obj['license'] = 'CC0-1.0'
    obj['source_url'] = 'https://quaternius.com/packs/stylizednaturemegakit.html'
    obj['game_height'] = height
    obj.location = display

for mat in bpy.data.materials:
    if not mat.use_nodes:
        continue
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next((n for n in nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if shader is None:
        continue
    shader.inputs['Metallic'].default_value = 0
    shader.inputs['Roughness'].default_value = .88
    shader.inputs['Specular IOR Level'].default_value = .22
    # Solid bark and stones do not need cutout shaders. Leaves retain the
    # author's texture alpha, expressed as a mask for mobile depth/shadows.
    alpha = shader.inputs['Alpha']
    if mat.name.startswith(('Bark', 'Rocks', 'Grass')):
        for link in list(alpha.links):
            links.remove(link)
        alpha.default_value = 1
    elif alpha.links and alpha.links[0].from_node.type != 'MATH':
        source_socket = alpha.links[0].from_socket
        mask = nodes.new('ShaderNodeMath')
        mask.name = 'MobileLeafMask'
        mask.operation = 'GREATER_THAN'
        mask.inputs[1].default_value = .25
        links.new(source_socket, mask.inputs[0])
        links.new(mask.outputs[0], alpha)

world = bpy.data.worlds.new('Jade forest review')
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.10, .17, .20, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = .55
scene.world = world
def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat('-Z', 'Y').to_euler()
key = bpy.data.lights.new('Warm daylight', 'AREA')
key.energy = 2300; key.shape = 'DISK'; key.size = 14
lamp = bpy.data.objects.new('Warm daylight', key); scene.collection.objects.link(lamp)
lamp.location = (1, -8, 15); aim(lamp, (0, 0, 3))
fill = bpy.data.lights.new('Soft sky', 'AREA'); fill.energy = 1600; fill.size = 11
lamp = bpy.data.objects.new('Soft sky', fill); scene.collection.objects.link(lamp)
lamp.location = (-10, 6, 11); aim(lamp, (0, 0, 3))
camera = bpy.data.cameras.new('NatureReviewCamera')
obj = bpy.data.objects.new('NatureReviewCamera', camera); scene.collection.objects.link(obj)
obj.location = (17, -32, 20); aim(obj, (0, 1, 4))
camera.type = 'ORTHO'; camera.ortho_scale = 27
scene.camera = obj
scene.render.engine = 'CYCLES'; scene.cycles.samples = 32
scene.render.resolution_x = 1600; scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene['authoring_note'] = 'Imported artist-authored CC0 Quaternius topology; Blender material and scale adaptation.'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(master))
scene.render.filepath = str(root / 'output/arena-nature-052/nature-library-review.png')
bpy.ops.render.render(write_still=True)

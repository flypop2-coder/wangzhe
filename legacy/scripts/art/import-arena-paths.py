"""Create an editable library from existing CC0 artist-authored paving meshes.

Only import, transform, shade and arrange the source models. No mesh topology
is generated here. Graphical wall authoring continues in this library.
"""
import bpy
from pathlib import Path
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[2]
source = root / 'assets/arena/source/quaternius-stylized-nature-standard/glTF'
master = root / 'assets/arena/blender/architecture-library.blend'
out = root / 'output/arena-paths-055'; out.mkdir(parents=True, exist_ok=True)
assert not master.exists(), 'Edit the existing library rather than replacing it'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
specs = [
    ('RoadA.Left', 'road-a', 'RockPath_Square_Wide', (-2.12, 0), (4.04, 3.88, .23), (-6, 0, 0)),
    ('RoadA.Right', 'road-a', 'RockPath_Square_Small_3', (2.12, 0), (4.04, 3.88, .23), (-6, 0, 0)),
    ('RoadB.Left', 'road-b', 'RockPath_Square_Small_3', (-2.12, 0), (4.04, 3.88, .23), (6, 0, 0)),
    ('RoadB.Right', 'road-b', 'RockPath_Square_Wide', (2.12, 0), (4.04, 3.88, .23), (6, 0, 0)),
    ('Road.Junction', 'road-junction', 'RockPath_Round_Wide', (0, 0), (8.4, 8.4, .23), (0, 10, 0)),
]
for name, asset, filename, center, size, display in specs:
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(source / (filename + '.gltf')))
    objects = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    assert len(objects) == 1, filename
    obj = objects[0]
    points = [obj.matrix_world @ v.co for v in obj.data.vertices]
    minimum = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    maximum = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    scale = [size[i] / (maximum[i]-minimum[i]) for i in range(3)]
    pivot = Vector(((minimum.x+maximum.x)/2, (minimum.y+maximum.y)/2, minimum.z))
    obj.matrix_world = Matrix.Diagonal((*scale, 1)) @ Matrix.Translation(-pivot) @ obj.matrix_world
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.name = name
    obj.location = (center[0]+display[0], center[1]+display[1], display[2])
    obj['arena_asset'] = asset; obj['export_offset'] = list(display)
    obj['source_model'] = filename+'.gltf'; obj['author'] = 'Quaternius'; obj['license'] = 'CC0-1.0'
    obj['source_url'] = 'https://quaternius.com/packs/stylizednaturemegakit.html'
    obj['authoring_method'] = 'Artist-authored topology; Blender scale, material and modular layout adaptation'

for mat in bpy.data.materials:
    if not mat.use_nodes: continue
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Metallic'].default_value = 0
    shader.inputs['Roughness'].default_value = .88
    shader.inputs['Specular IOR Level'].default_value = .25
    for link in list(shader.inputs['Alpha'].links): mat.node_tree.links.remove(link)
    shader.inputs['Alpha'].default_value = 1

def aim(obj, point):
    obj.rotation_euler = (Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()
world = bpy.data.worlds.new('Ruined roads daylight'); world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.12,.17,.20,1)
world.node_tree.nodes['Background'].inputs[1].default_value = .7; scene.world = world
for name, position, energy in [('Paths.Key',(3,-10,16),2500),('Paths.Fill',(-8,12,14),1800)]:
    light = bpy.data.lights.new(name,'AREA'); light.energy = energy; light.size = 12
    obj = bpy.data.objects.new(name,light); scene.collection.objects.link(obj); obj.location = position; aim(obj,(0,4,0))
camera = bpy.data.cameras.new('ArchitectureReviewCamera'); camera.type = 'ORTHO'; camera.ortho_scale = 25
obj = bpy.data.objects.new('ArchitectureReviewCamera',camera); scene.collection.objects.link(obj)
obj.location = (13,-20,25); aim(obj,(0,3,0)); scene.camera = obj
scene.render.engine = 'CYCLES'; scene.cycles.samples = 32; scene.cycles.use_denoising = True
scene.render.resolution_x = 1400; scene.render.resolution_y = 1100; scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=str(master))
scene.render.filepath = str(out/'paving-review.png'); bpy.ops.render.render(write_still=True)
print('PASS: imported five paving components from three authored CC0 meshes; no new topology created')

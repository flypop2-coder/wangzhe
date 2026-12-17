"""Import authored MakeHuman assets through Blender's official MPFB extension.

This prepares an editable character project. It does not generate hero geometry
from primitives and must never overwrite a master that has been edited in Blender.
Subsequent shape, clothing, material and animation work belongs in the .blend file.
"""
from pathlib import Path
import bpy, json, sys
from mathutils import Vector, Quaternion
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

ROOT = Path(__file__).resolve().parents[2]
LIB = Path(LocationService.get_user_data())
DEST = ROOT / 'assets/heroes/blender'
DEST.mkdir(parents=True, exist_ok=True)
name = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'lingxiao'
assert name in ('lingxiao', 'yueli', 'chiyan')
master = DEST / f'{name}-master.blend'
if master.exists():
    raise FileExistsError(f'Edit the existing Blender master instead of regenerating it: {master}')

bpy.ops.wm.read_factory_settings(use_empty=True)
macro = TargetService.get_default_macro_info_dict()
macro.update(gender=0 if name == 'yueli' else 1, age=.35,
             height=.58, proportions=.67, muscle=.40 if name == 'yueli' else .70,
             weight=.43 if name == 'yueli' else .48)
macro['race'] = dict(asian=.9, caucasian=.1, african=0)
body = HumanService.create_human(macro_detail_dict=macro)
body.name = f'{name}.Body'
rig = HumanService.add_builtin_rig(body, 'game_engine', import_weights=True)
rig.name = f'{name}.Rig'
skin = 'young_asian_female' if name == 'yueli' else 'young_asian_male'
HumanService.set_character_skin(str(LIB / 'skins' / skin / (skin + '.mhmat')), body, skin_type='MAKESKIN')
sources = []

def attach(relative, kind='Clothes'):
    path = LIB / relative
    obj = HumanService.add_mhclo_asset(str(path), body, asset_type=kind,
                                     subdiv_levels=0, material_type='MAKESKIN')
    sources.append({'member': relative, 'object': obj.name})
    return obj

attach('eyes/high-poly/high-poly.mhclo', 'Eyes')
attach('eyebrows/eyebrow001/eyebrow001.mhclo', 'Eyebrows')
attach('eyelashes/eyelashes01/eyelashes01.mhclo', 'Eyelashes')
hair = 'long01' if name == 'yueli' else 'ponytail01'
attach(f'hair/{hair}/{hair}.mhclo', 'Hair')
if name == 'yueli':
    attach('clothes/mindfront_kimono/mindfront_kimono.mhclo')
    attach('clothes/shoes02/shoes02.mhclo')
elif name == 'chiyan':
    attach('clothes/matcreator_mc-scifi-armor_guardian/matcreator_mc-scifi-armor_guardian.mhclo')
else:
    for piece in ('tunic', 'pants', 'boots'):
        folder = f'rehmanpolanski_viking_{piece}'
        attach(f'clothes/{folder}/{folder}.mhclo')

for obj in list(bpy.context.scene.objects):
    if obj.type == 'MESH':
        for face in obj.data.polygons:
            face.use_smooth = True
scene = bpy.context.scene
scene['authoring_workflow'] = 'Blender / MPFB authored mesh import; edit this master in Blender'
scene['asset_sources'] = json.dumps(sources)
scene['required_actions'] = 'Entrance, Idle, Walk, Attack'
scene['production_status'] = 'Imported anatomy and clothing foundation; costume refinement and animation pending'
scene.render.fps = 30
scene.frame_start, scene.frame_end = 1, 90

# Studio setup is only for evaluating the imported character, not game geometry.
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.render.resolution_x, scene.render.resolution_y = 1000, 1200
scene.render.resolution_percentage = 100
world = bpy.data.worlds.new('Studio'); world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (.07, .10, .16, 1)
scene.world = world
for location, energy, color in [((-2,-3,4),350,(1,.86,.72)), ((3,-1,3),180,(.65,.81,1)), ((0,3,3),400,(.5,.75,1))]:
    data = bpy.data.lights.new('Softbox', 'AREA'); data.energy = energy; data.size = 3; data.color = color
    obj = bpy.data.objects.new('Softbox', data); scene.collection.objects.link(obj); obj.location = location
    obj.rotation_euler = (Vector((0,0,1)) - obj.location).to_track_quat('-Z','Y').to_euler()
camera_data = bpy.data.cameras.new('ReviewCamera')
camera = bpy.data.objects.new('ReviewCamera', camera_data); scene.collection.objects.link(camera)
camera.location = (2.0, -5.0, 1.65)
camera.rotation_euler = (Vector((0,0,1.0))-camera.location).to_track_quat('-Z','Y').to_euler()
camera_data.type = 'ORTHO'; camera_data.ortho_scale = 2.35; scene.camera = camera
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_rotation = Quaternion((1,0,0),1.5707963)
            area.spaces.active.region_3d.view_location = (0,0,1)
            area.spaces.active.region_3d.view_distance = 3.1
            area.spaces.active.shading.type = 'MATERIAL'
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(master))
scene.render.filepath = str(ROOT / 'output/hero-refinement' / f'{name}-blender-foundation.png')
bpy.ops.render.render(write_still=True)
print('BLENDER_MASTER', master, 'bones', len(rig.data.bones), 'authored_meshes', len(sources)+1)

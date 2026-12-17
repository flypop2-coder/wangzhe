"""Transfer an existing Blender-authored action between compatible MPFB rigs.

Imports missing authored clothes/equipment, and saves the character for further
Blender editing. No hero surfaces or primitive geometry are generated here.
"""
from pathlib import Path
import bpy,sys
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

root=Path(__file__).resolve().parents[2]
name=sys.argv[sys.argv.index('--')+1]
scene=bpy.context.scene;body=bpy.data.objects[name+'.Body'];rig=bpy.data.objects[name+'.Rig']
library=Path(LocationService.get_user_data())
if bpy.context.object and bpy.context.object.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
scene.frame_set(1)

def add(folder):
    if any(folder in obj.name for obj in bpy.data.objects):return
    return HumanService.add_mhclo_asset(str(library/'clothes'/folder/(folder+'.mhclo')),body,
        subdiv_levels=0,material_type='MAKESKIN')

if name=='chiyan':
    add('rehmanpolanski_viking_tunic');add('rehmanpolanski_viking_pants')
add('culturalibre_magic_sceptre' if name=='yueli' else 'joepal_crude_sword')
if not rig.animation_data or not rig.animation_data.action:
    source=root/'assets/heroes/blender/lingxiao-master.blend'
    with bpy.data.libraries.load(str(source),link=False) as (available,requested):
        requested.actions=[a for a in available.actions if 'RigAction' in a or a=='Entrance'][:1]
    if not requested.actions:raise RuntimeError('No authored entrance action in reference Blender master')
    rig.animation_data_create();rig.animation_data.action=requested.actions[0]
    if requested.actions[0].slots:rig.animation_data.action_slot=requested.actions[0].slots[0]
rig.animation_data.action.name='Entrance'
rig.animation_data.action.use_fake_user=True
scene['animation_source']='Retargeted from Blender UI-authored lingxiao entrance; further hero-specific polish pending'
# Imported weapon meshes must follow the hand rigidly rather than the fingers.
for obj in scene.objects:
    if obj.type=='MESH' and any(s in obj.name for s in ('crude_sword','magic_sceptre')):
        obj.vertex_groups.clear();group=obj.vertex_groups.new(name='hand_r');group.add(list(range(len(obj.data.vertices))),1,'REPLACE')
scene.frame_set(90)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print('Retargeted existing action',name)

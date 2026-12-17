"""Export an existing Blender master to glTF for the native showcase.

Reads the Blender meshes, UV maps, masks, skin weights and animation. The master
remains editable and is never overwritten by this export utility.
"""
import bpy,json,sys
from pathlib import Path

root=Path(__file__).resolve().parents[2]
name=sys.argv[sys.argv.index('--')+1]
rig=bpy.data.objects[name+'.Rig']
scene=bpy.context.scene
if not rig.animation_data or not rig.animation_data.action:
    raise RuntimeError('Author an entrance action in the Blender master before exporting')
entrance=bpy.data.actions.get('Entrance')
if entrance is None:
    entrance=rig.animation_data.action
    if entrance.name in ('Walk','Attack','Idle'):
        raise RuntimeError('Missing Entrance action; do not rename the currently edited locomotion action')
entrance.name='Entrance'
entrance.use_fake_user=True
rig.animation_data.action=entrance
if entrance.slots:rig.animation_data.action_slot=entrance.slots[0]
# A separate held pose allows the runtime to stop the entrance without looping it.
scene.frame_set(90)
idle_pose={bone.name:(bone.location.copy(),bone.rotation_euler.copy(),bone.rotation_quaternion.copy(),bone.scale.copy()) for bone in rig.pose.bones}
idle=bpy.data.actions.get('Idle')
if idle is None:
    idle=bpy.data.actions.new('Idle');idle.use_fake_user=True
    rig.animation_data.action=idle
    for frame in (1,60):
        scene.frame_set(frame)
        for bone in rig.pose.bones:
            bone.location,bone.rotation_euler,bone.rotation_quaternion,bone.scale=idle_pose[bone.name]
            bone.keyframe_insert(data_path='location',frame=frame)
            bone.keyframe_insert(data_path='rotation_quaternion' if bone.rotation_mode=='QUATERNION' else 'rotation_euler',frame=frame)
            bone.keyframe_insert(data_path='scale',frame=frame)
rig.animation_data.action=entrance
if entrance.slots:rig.animation_data.action_slot=entrance.slots[0]
scene.frame_set(1)
bpy.ops.object.mode_set(mode='OBJECT')
# glTF without morph targets must receive the evaluated character shape. Merely
# disabling morph export uses the unmodified basis and separates skin from clothes.
for obj in list(scene.objects):
    if obj.type=='MESH' and obj.data.shape_keys:
        bpy.ops.object.select_all(action='DESELECT');obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
bpy.ops.object.select_all(action='DESELECT')
objects=[]
for obj in scene.objects:
    if obj.type in ('MESH','ARMATURE') or obj.get('vfx_attachment',False):
        obj.select_set(True);objects.append(obj)
bpy.context.view_layer.objects.active=rig
# Keep the full-resolution source images in the master. The Android export does
# not need 4K undersuit maps, which otherwise multiply GPU memory across heroes.
resized=[]
for image in bpy.data.images:
    width,height=image.size
    limit=1024 if image.name.startswith('MC-SkinSuit_2022') else 2048
    if image.type=='IMAGE' and max(width,height)>limit:
        factor=limit/max(width,height)
        image.scale(max(1,round(width*factor)),max(1,round(height*factor)))
        resized.append((image.name,[width,height],list(image.size)))
dest=root/'android/app/src/main/assets/heroes';dest.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(dest/(name+'.glb')),export_format='GLB',
    use_selection=True,export_apply=True,export_animations=True,
    export_animation_mode='ACTIONS',export_skins=True,export_morph=False,
    export_all_influences=False,export_materials='EXPORT',export_cameras=False,
    export_lights=False,export_force_sampling=True,export_frame_range=False)
report={'hero':name,'source':bpy.data.filepath,'bones':len(rig.data.bones),
        'mesh_objects':len([o for o in objects if o.type=='MESH']),
        'actions':[(a.name,list(a.frame_range)) for a in bpy.data.actions],
        'mobile_texture_resizes':resized,
        'bytes':(dest/(name+'.glb')).stat().st_size}
(root/'output/hero-refinement'/(name+'-export.json')).write_text(json.dumps(report,indent=2))
print('EXPORTED',json.dumps(report))

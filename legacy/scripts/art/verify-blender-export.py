"""Render the actual exported GLB after importing it back into Blender."""
from pathlib import Path
import argparse,bpy,sys,json

root=Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser()
parser.add_argument('hero')
parser.add_argument('--output')
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
name=args.hero
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'android/app/src/main/assets/heroes'/(name+'.glb')))
rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
assert len(rigs)==1 and len(rigs[0].data.bones)>=53
assert len(bpy.data.actions)>=2
for rig in rigs:
    if rig.animation_data:
        for track in rig.animation_data.nla_tracks:track.mute=True
        idle=next(a for a in bpy.data.actions if a.name.startswith('Idle'))
        rig.animation_data.action=idle
        if idle.slots:rig.animation_data.action_slot=idle.slots[0]
with bpy.data.libraries.load(str(root/'assets/heroes/blender'/(name+'-master.blend')),link=False) as (available,requested):
    requested.objects=[n for n in available.objects if n.startswith('Softbox') or n=='ReviewCamera']
    requested.worlds=available.worlds[:1]
for obj in requested.objects:bpy.context.collection.objects.link(obj)
scene=bpy.context.scene;scene.world=requested.worlds[0];scene.camera=bpy.data.objects['ReviewCamera'];scene.frame_set(1)
scene.render.engine='CYCLES';scene.cycles.samples=32
scene.render.resolution_x,scene.render.resolution_y=900,1100
scene.render.resolution_percentage=100
output=Path(args.output).resolve() if args.output else root/'output/hero-refinement'/(name+'-glb-roundtrip.png')
output.parent.mkdir(parents=True,exist_ok=True)
scene.render.filepath=str(output)
bpy.ops.render.render(write_still=True)
print('PASS glTF roundtrip',name,'bones',len(rigs[0].data.bones),'actions',[(a.name,list(a.frame_range)) for a in bpy.data.actions])

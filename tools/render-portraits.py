import bpy,math,argparse,sys
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1];out=root/'douyin-mini-game/assets/portraits';out.mkdir(exist_ok=True)
parser=argparse.ArgumentParser();parser.add_argument('--hero',choices=['niulai','naiwa','kangaroo','sentinel'])
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
for name in ([args.hero] if args.hero else ['niulai','naiwa','kangaroo','sentinel']):
 bpy.ops.wm.open_mainfile(filepath=str(root/'art/models'/f'{name}.blend'))
 for label in ('ClosedL','ClosedR'):
  for part in bpy.data.objects[label].children:part.hide_render=True
 scene=bpy.context.scene;scene.render.use_stamp_filename=False;scene.render.engine='CYCLES';scene.cycles.samples=20;scene.cycles.use_denoising=True;scene.render.film_transparent=True
 scene.render.resolution_x=256;scene.render.resolution_y=288;scene.render.resolution_percentage=100
 scene.world.color=(.22,.24,.28)
 for pos,power,size,color in [((4,-5,7),650,5,(1,.85,.65)),((-4,-3,4),450,4,(.55,.75,1)),((2,3,6),850,3,(.65,.85,1))]:
  bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.data.color=color;o.rotation_euler=(Vector((0,0,2))-o.location).to_track_quat('-Z','Y').to_euler()
 height, width = {'niulai':(2.769,3.57),'naiwa':(2.741,3.026),'kangaroo':(3.009,3.31),'sentinel':(3.204,3.565)}[name]
 bpy.ops.object.camera_add(location=(1.97,-10,3.58));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,height))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=width;scene.camera=cam
 scene.view_settings.view_transform='AgX';scene.render.image_settings.file_format='PNG';scene.render.filepath=str(out/(name+'.png'));bpy.ops.render.render(write_still=True)

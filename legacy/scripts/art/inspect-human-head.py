import bpy,math
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
v=[];f=[];g=''
for l in (root/'assets/source/makehuman/base.obj').read_text().splitlines():
 if l.startswith('v '):v.append(tuple(map(float,l.split()[1:4])))
 elif l.startswith('g '):g=l[2:]
 elif l.startswith('f ') and g=='body':
  indices=[int(x.split('/')[0])-1 for x in l.split()[1:]]
  if min(v[i][1] for i in indices)>5.7:f.append(indices)
ids=sorted({i for face in f for i in face});remap={i:k for k,i in enumerate(ids)}
bpy.ops.wm.read_factory_settings(use_empty=True)
mesh=bpy.data.meshes.new('AnatomicalFace');mesh.from_pydata([(v[i][0]*.43,-(v[i][2]-.54)*.43,(v[i][1]-6)*.43+5.05) for i in ids],[],[[remap[i] for i in face] for face in f]);mesh.update()
obj=bpy.data.objects.new('Face',mesh);bpy.context.collection.objects.link(obj)
for p in mesh.polygons:p.use_smooth=True
mat=bpy.data.materials.new('Skin');mat.diffuse_color=(.65,.40,.26,1);obj.data.materials.append(mat)
for x in [-.3077,.3077]:
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=.125,location=(x*.43,-(1.2453-.54)*.43,(7.2842-6)*.43+5.05));eye=bpy.context.object;eye.data.materials.append(bpy.data.materials.new('Eye'))
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=32;scene.render.resolution_x=800;scene.render.resolution_y=850;scene.render.resolution_percentage=100
world=bpy.data.worlds.new('Studio');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.13,.17,.22,1);scene.world=world
for loc,power,size,col in [((-2,-4,8),500,3,(1,.85,.67)),((3,-2,6),250,3,(.62,.77,1)),((1,3,7),600,2,(.53,.80,1))]:
 light=bpy.data.lights.new('Softbox','AREA');light.energy=power;light.shape='DISK';light.size=size;light.color=col;o=bpy.data.objects.new('Softbox',light);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,5.6))-o.location).to_track_quat('-Z','Y').to_euler()
camdata=bpy.data.cameras.new('Camera');cam=bpy.data.objects.new('Camera',camdata);bpy.context.collection.objects.link(cam);cam.location=(1.1,-3.4,5.7);cam.rotation_euler=(Vector((0,0,5.5))-cam.location).to_track_quat('-Z','Y').to_euler();camdata.type='ORTHO';camdata.ortho_scale=1.6;scene.camera=cam
scene.render.filepath=str(root/'output/hero-refinement/head-base.png');bpy.ops.render.render(write_still=True)

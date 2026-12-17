"""Bake stone shading and export the wall authored through Blender's mesh UI.
No topology is created here. The GUI source, including its bevel, stays editable.
"""
import bpy, bmesh, json, math, hashlib
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
out=root/'output/valley-walls-061';out.mkdir(parents=True,exist_ok=True)
assert Path(bpy.data.filepath).name=='valley-ruins.blend'
obj=next(o for o in bpy.context.scene.objects if o.type=='MESH')
if obj.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
bm=bmesh.new();bm.from_mesh(obj.data)
assert len(bm.verts)==170, 'Expected the manually edited 170 vertex crescent'
assert all(e.is_manifold for e in bm.edges), 'Seal the wall end faces in Blender before export'
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(obj.data);bm.free()
obj.name='Ruin.Crescent';obj['arena_asset']='ruin-crescent';obj['authoring_method']='Blender GUI: inset annulus, extruded ledges, open half, sealed ends, lowered broken edges, bevel modifier'
obj['authored_date']='2026-09-09';obj['reference']='USB training screenshots 25 and 27; independently authored geometry'
bpy.context.view_layer.objects.active=obj;obj.select_set(True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.025);bpy.ops.object.mode_set(mode='OBJECT')
mat=bpy.data.materials.new('Ruin.BakedWeatheredStone');mat.use_nodes=True;obj.data.materials.clear();obj.data.materials.append(mat)
n=mat.node_tree.nodes;l=mat.node_tree.links;n.clear()
output=n.new('ShaderNodeOutputMaterial');bs=n.new('ShaderNodeBsdfPrincipled');bs.inputs['Roughness'].default_value=.86
coord=n.new('ShaderNodeTexCoord');noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=7;noise.inputs['Detail'].default_value=4;l.new(coord.outputs['Generated'],noise.inputs['Vector'])
ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.23;ramp.color_ramp.elements[0].color=(.14,.23,.26,1);ramp.color_ramp.elements[1].position=.79;ramp.color_ramp.elements[1].color=(.34,.43,.42,1);l.new(noise.outputs['Fac'],ramp.inputs[0])
height=n.new('ShaderNodeSeparateXYZ');l.new(coord.outputs['Generated'],height.inputs[0]);moss=n.new('ShaderNodeMath');moss.operation='MULTIPLY';l.new(height.outputs['Z'],moss.inputs[0]);l.new(noise.outputs['Fac'],moss.inputs[1]);mix=n.new('ShaderNodeMixRGB');mix.blend_type='MIX';l.new(moss.outputs[0],mix.inputs[0]);l.new(ramp.outputs['Color'],mix.inputs[1]);mix.inputs[2].default_value=(.13,.24,.15,1)
emission=n.new('ShaderNodeEmission');l.new(mix.outputs[0],emission.inputs[0]);l.new(emission.outputs[0],output.inputs[0])
image=bpy.data.images.new('RuinStone_BaseColor',1024,1024);tex=n.new('ShaderNodeTexImage');tex.image=image;n.active=tex
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=16;scene.render.bake.margin=8
bpy.ops.object.bake(type='EMIT');image.filepath_raw=str(out/'ruin-stone-basecolor.png');image.file_format='PNG';image.save();image.pack()
l.new(tex.outputs['Color'],bs.inputs['Base Color']);l.new(bs.outputs[0],output.inputs[0])
# Keep only exportable surface nodes. The baked map records the procedural paint.
for node in list(n):
    if node not in (output,bs,tex):n.remove(node)
# Stone faces vary at each sculpted step; all remain a single primitive.
for face in obj.data.polygons:face.use_smooth=False
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/arena/blender/valley-ruins.blend'))
path=root/'android/app/src/main/assets/arena/ruin-crescent.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_apply=True,export_animations=False,export_cameras=False,export_lights=False,export_materials='EXPORT',export_extras=True)
eval_obj=obj.evaluated_get(bpy.context.evaluated_depsgraph_get());mesh=eval_obj.to_mesh();mesh.calc_loop_triangles();report={'source':'assets/arena/blender/valley-ruins.blend','raw_vertices':170,'raw_non_manifold_edges':0,'triangles':len(mesh.loop_triangles),'dimensions_blender':list(eval_obj.dimensions),'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()};eval_obj.to_mesh_clear()
(out/'ruin-export-report.json').write_text(json.dumps(report,indent=2))
world=bpy.data.worlds.new('ReviewWorld');scene.world=world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.14,.18,.22,1);world.node_tree.nodes['Background'].inputs[1].default_value=.8
for name,loc,power,size in [('Key',(-8,-10,13),1700,8),('Fill',(5,9,10),1200,7)]:
    data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=size;light=bpy.data.objects.new(name,data);scene.collection.objects.link(light);light.location=loc;light.rotation_euler=(Vector((2,0,2))-light.location).to_track_quat('-Z','Y').to_euler()
data=bpy.data.cameras.new('ReviewCamera');camera=bpy.data.objects.new('ReviewCamera',data);scene.collection.objects.link(camera);camera.location=(-12,-15,13);camera.rotation_euler=(Vector((2,0,1.6))-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.type='ORTHO';camera.data.ortho_scale=16;scene.camera=camera
scene.render.resolution_x=1200;scene.render.resolution_y=900;scene.render.resolution_percentage=100;scene.render.filepath=str(out/'ruin-review.png');bpy.ops.render.render(write_still=True)
print('PASS: GUI-authored crescent sealed, shaded, exported and rendered',flush=True)

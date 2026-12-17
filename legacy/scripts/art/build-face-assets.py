"""Bake anatomically modeled, vertex-painted head/eye meshes for the native hero renderer.
Uses CC0 MakeHuman data, preserving provenance in assets/source/makehuman.
"""
import bpy,math,struct,json
import numpy as np
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2];SRC=ROOT/'assets/source/makehuman';DEST=ROOT/'android/app/src/main/assets/models';DEST.mkdir(parents=True,exist_ok=True)

def read_obj(path,head=False):
    vertices=[];uvs=[];faces=[];g=''
    for line in path.read_text().splitlines():
        if line.startswith('v '):vertices.append(tuple(map(float,line.split()[1:4])))
        elif line.startswith('vt '):uvs.append(tuple(map(float,line.split()[1:3])))
        elif line.startswith('g '):g=line[2:]
        elif line.startswith('f ') and (not head or g=='body'):
            face=[tuple(int(x)-1 for x in item.split('/')[:2]) for item in line.split()[1:]]
            if not head or min(vertices[v][1] for v,t in face)>5.7:faces.append(face)
    return vertices,uvs,faces
base,uv,faces=read_obj(SRC/'base.obj',True)
# MHCLO weights fit the authored eyes to the exact source base mesh instead of guessing the eyeball location.
eyes,eye_uv,eye_faces=read_obj(SRC/'high-poly.obj');weights=[];active=False;scales=[1,1,1]
for line in (SRC/'high-poly.mhclo').read_text().splitlines():
    parts=line.split()
    if not parts or parts[0].startswith('#'):continue
    if parts[0] in ('x_scale','y_scale','z_scale'):
        axis={'x_scale':0,'y_scale':1,'z_scale':2}[parts[0]];scales[axis]=abs(base[int(parts[1])][axis]-base[int(parts[2])][axis])/float(parts[3])
    if parts[0]=='verts':active=True;continue
    if active and len(parts)==9:
        ids=list(map(int,parts[:3]));w=list(map(float,parts[3:6]));offset=list(map(float,parts[6:]));weights.append(tuple(sum(base[idx][a]*factor for idx,factor in zip(ids,w))+offset[a]*scales[a] for a in range(3)))
    elif active and not parts[0][0].isdigit():break
assert len(weights)==len(eyes),(len(weights),len(eyes));eyes=weights

# A single opaque corneal surface gives consistent eyes in both OpenGL ES and glTF.
# Map the forward hemisphere to the authored iris disc; the rear hemisphere stays inside the head.
eyes=[];eye_uv=[];eye_faces=[]
for cx in [-.3077,.3077]:
    start=len(eyes);radius=.15
    for j in range(21):
        lat=-math.pi/2+j*math.pi/20
        for i in range(33):
            lon=i*2*math.pi/32;dx=math.cos(lat)*math.sin(lon);dy=math.sin(lat);dz=math.cos(lat)*math.cos(lon)
            eyes.append((cx+radius*dx,7.2842+radius*dy,1.245+radius*dz));eye_uv.append((.707+.255*dx,.704+.255*dy))
    for j in range(20):
        for i in range(32):
            ids=[start+j*33+i,start+j*33+i+1,start+(j+1)*33+i+1,start+(j+1)*33+i]
            eye_faces.append([(i,i) for i in ids])

def make_object(vertices,uvs,faces,name,texture,subdivide=False):
    ids=sorted({v for face in faces for v,t in face});index={v:i for i,v in enumerate(ids)}
    coords=[(vertices[i][0]*.43,-(vertices[i][2]-.54)*.43,(vertices[i][1]-6)*.43+5.05) for i in ids]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(coords,[],[[index[v] for v,t in face] for face in faces]);mesh.update()
    layer=mesh.uv_layers.new(name='UVMap')
    for polygon,face in zip(mesh.polygons,faces):
        polygon.use_smooth=True
        for li,entry in zip(polygon.loop_indices,face):layer.data[li].uv=uvs[entry[1]]
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    if subdivide:
        modifier=obj.modifiers.new('FaceSurfaceRefinement','SUBSURF');modifier.levels=1;modifier.render_levels=1
        bpy.context.view_layer.objects.active=obj;bpy.ops.object.modifier_apply(modifier=modifier.name)
    material=bpy.data.materials.new(name+'Material');material.use_nodes=True;shader=material.node_tree.nodes.get('Principled BSDF');shader.inputs['Roughness'].default_value=.55
    image=bpy.data.images.load(str(texture),check_existing=True);node=material.node_tree.nodes.new('ShaderNodeTexImage');node.image=image;material.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color']);obj.data.materials.append(material)
    return obj,image

def bake(obj,image,shine):
    mesh=obj.data;mesh.calc_loop_triangles();pixels=np.asarray(image.pixels[:],dtype=np.float32).reshape(image.size[1],image.size[0],4);h,w=pixels.shape[:2]
    values=[]
    for tri in mesh.loop_triangles:
        for vi,li in zip(tri.vertices,tri.loops):
            vertex=mesh.vertices[vi];u,v=mesh.uv_layers.active.data[li].uv;x=float(u%1)*(w-1);y=float(v%1)*(h-1);x0=int(x);y0=int(y);fx=x-x0;fy=y-y0
            color=(pixels[y0,x0]*(1-fx)+pixels[y0,min(w-1,x0+1)]*fx)*(1-fy)+(pixels[min(h-1,y0+1),x0]*(1-fx)+pixels[min(h-1,y0+1),min(w-1,x0+1)]*fx)*fy
            # Preserve texture color in the native renderer's existing display-space palette.
            rgb=np.clip(color[:3],0,1)
            p=vertex.co;n=vertex.normal
            values.extend([p.x,p.z,-p.y,n.x,n.z,-n.y,*[round(float(c)*255)/255 for c in rgb],shine])
    return values

report=[]
for style,name in enumerate(['lingxiao','yueli','chiyan']):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    skin=SRC/('young_lightskinned_female_diffuse3.png' if style==1 else 'young_lightskinned_male_diffuse3.png')
    face,img=make_object(base,uv,faces,'AnatomicalHead',skin,True)
    eye_obj,eye_img=make_object(eyes,eye_uv,eye_faces,'Eyes',SRC/('bluegreen_eye.png' if style<2 else 'brown_eye.png'),False)
    values=bake(face,img,.16)+bake(eye_obj,eye_img,.68)
    dest=DEST/f'face-{name}.mesh';dest.write_bytes(b'QH01'+struct.pack('<I',len(values)//10)+np.asarray(values,dtype='<f4').tobytes())
    report.append({'hero':name,'vertices':len(values)//10,'bytes':dest.stat().st_size})
    print('Baked',report[-1],flush=True)
    if style==0:
        scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=40;scene.render.resolution_x=800;scene.render.resolution_y=900;scene.render.resolution_percentage=100
        world=bpy.data.worlds.new('Studio');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.08,.12,.16,1);scene.world=world
        for loc,power,size,col in [((-2,-4,8),450,3,(1,.86,.72)),((3,-2,6),250,3,(.65,.8,1)),((1,3,7),500,2,(.55,.8,1))]:
            light=bpy.data.lights.new('Softbox','AREA');light.energy=power;light.shape='DISK';light.size=size;light.color=col;o=bpy.data.objects.new('Softbox',light);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector((0,0,5.6))-o.location).to_track_quat('-Z','Y').to_euler()
        camdata=bpy.data.cameras.new('Camera');cam=bpy.data.objects.new('Camera',camdata);bpy.context.collection.objects.link(cam);cam.location=(.8,-3.4,5.65);cam.rotation_euler=(Vector((0,0,5.5))-cam.location).to_track_quat('-Z','Y').to_euler();camdata.type='ORTHO';camdata.ortho_scale=1.55;scene.camera=cam
        scene.render.filepath=str(ROOT/'output/hero-refinement/textured-head.png');bpy.ops.render.render(write_still=True)
(ROOT/'output/hero-refinement/face-build.json').write_text(json.dumps(report,indent=2))

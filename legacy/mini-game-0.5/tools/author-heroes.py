"""Create editable Blender hero masters and lightweight, articulated GLB meshes.
Run: Blender --background --python tools/author-heroes.py
Coordinates passed to helpers use the runtime's Y-up convention.
"""
import bpy, math, random, json, argparse, sys
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'douyin-mini-game/assets/models';OUT.mkdir(parents=True,exist_ok=True)
MASTER=ROOT/'art/models';MASTER.mkdir(parents=True,exist_ok=True)
CUSTARD = (.031, .515, .318)
BELLY_CREAM = (.98, .69, .33)
FINGERTIP_OCHRE = (.86, .36, .054)

def vec(p):return Vector((p[0],-p[2],p[1]))
def material(name,color,rough=.5,metal=0,emission=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=rough;bs.inputs['Metallic'].default_value=metal
 if emission:bs.inputs['Emission Color'].default_value=(*color,1);bs.inputs['Emission Strength'].default_value=emission
 return m

def attach(o,parent):
 if parent:o.parent=parent;o.matrix_parent_inverse=parent.matrix_world.inverted()
 return o

def group(name,pos=(0,0,0),parent=None):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.location=vec(pos);bpy.context.view_layer.update();attach(o,parent);return o

def finish(o,name,mat,parent):
 o.name=name;o.data.materials.append(mat)
 for p in o.data.polygons:p.use_smooth=True
 bpy.context.view_layer.update();return attach(o,parent)

def ell(name,pos,scale,mat,parent=None,seg=24,rings=16):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,location=vec(pos));o=bpy.context.object;o.scale=(scale[0],scale[2],scale[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);return finish(o,name,mat,parent)

def box(name,pos,size,mat,parent,bevel=.06):
 bpy.ops.mesh.primitive_cube_add(size=1,location=vec(pos));o=bpy.context.object;o.scale=(size[0],size[2],size[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('Forged rounded edges','BEVEL');mod.width=bevel;mod.segments=3;bpy.ops.object.modifier_apply(modifier=mod.name)
 mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');bpy.ops.object.modifier_apply(modifier=mod.name)
 return finish(o,name,mat,parent)

def loft(name,rings,mat,parent=None,segments=32,sub=1):
 verts=[];faces=[]
 for h,rx,rz,depth in rings:
  for j in range(segments):
   a=2*math.pi*j/segments;verts.append(vec((rx*math.cos(a),h,depth+rz*math.sin(a))))
 for i in range(len(rings)-1):
  for j in range(segments):faces.append((i*segments+j,(i+1)*segments+j,(i+1)*segments+(j+1)%segments,i*segments+(j+1)%segments))
 faces.append(tuple(range(segments)));faces.append(tuple((len(rings)-1)*segments+j for j in reversed(range(segments))))
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);bpy.context.view_layer.objects.active=o;o.select_set(True)
 if sub:
  mod=o.modifiers.new('Sculpt smoothing','SUBSURF');mod.levels=sub;bpy.ops.object.modifier_apply(modifier=mod.name)
 # UVs allow the runtime's small repeating pore/fur normal texture.
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(island_margin=.02);bpy.ops.object.mode_set(mode='OBJECT')
 return finish(o,name,mat,parent)

def tube(name,points,radii,mat,parent=None,sides=12,smooth=0):
 verts=[];faces=[]
 pts=[Vector(p) for p in points]
 for i,p in enumerate(pts):
  tangent=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized();side=tangent.cross(Vector((0,0,1)))
  if side.length<.01:side=tangent.cross(Vector((0,1,0)))
  side.normalize();up=tangent.cross(side).normalized()
  for j in range(sides):
   a=j/sides*2*math.pi;v=p+radii[i]*(side*math.cos(a)+up*math.sin(a));verts.append(vec(v))
 for i in range(len(pts)-1):
  for j in range(sides):faces.append((i*sides+j,i*sides+(j+1)%sides,(i+1)*sides+(j+1)%sides,(i+1)*sides+j))
 faces.extend([tuple(range(sides-1,-1,-1)),tuple((len(pts)-1)*sides+j for j in range(sides))]);me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
 if smooth:
  bpy.context.view_layer.objects.active=o;o.select_set(True);mod=o.modifiers.new('Soft limb contours','SUBSURF');mod.levels=smooth;bpy.ops.object.modifier_apply(modifier=mod.name)
 return finish(o,name,mat,parent)

def smoothstep(t):
 t = min(1, max(0, t))
 return t * t * (3 - 2 * t)

def mix_color(a, b, t):
 return tuple(start + (end-start)*t for start, end in zip(a, b))

def painted_material(name, roughness):
 mat = material(name, (1, 1, 1), roughness)
 node = mat.node_tree.nodes.new('ShaderNodeVertexColor')
 node.layer_name = 'SkinTone'
 mat.node_tree.links.new(node.outputs['Color'], mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
 return mat

def paint_vertices(obj, mat, palette):
 mesh = obj.data
 mesh.materials.clear()
 mesh.materials.append(mat)
 colors = mesh.color_attributes.new(name='SkinTone', type='BYTE_COLOR', domain='POINT')
 for dst, rgb in zip(colors.data, palette):
  dst.color = (*rgb, 1)

def belly_tint(obj):
 mat = painted_material('Skin_CustardTint', .48)
 mat['skinColor'] = CUSTARD
 mat['bellyColor'] = BELLY_CREAM
 mat['bellyOval'] = [1.16, 1.91, 1.01]  # width radius, center height, height radius
 width, center, height = mat['bellyOval']
 palette = []
 for vertex in obj.data.vertices:
  x, back, y = vertex.co
  edge = 1 - (x/width)**2 - ((y-center)/height)**2
  t = smoothstep((edge+.075)/.15) * smoothstep((-back-.45)/.15)
  palette.append(mix_color(CUSTARD, BELLY_CREAM, t))
 paint_vertices(obj, mat, palette)
 # Render the same analytic oval in the Blender master as in the game. The GLB
 # also carries vertex colors for viewers that only support standard glTF.
 nodes, link = mat.node_tree.nodes, mat.node_tree.links.new
 coords = nodes.new('ShaderNodeTexCoord')
 coords.object = obj
 coords.location = (-850, 0)
 oval = nodes.new('ShaderNodeVectorMath')
 oval.operation = 'MULTIPLY_ADD'
 oval.location = (-650, 100)
 oval.inputs[1].default_value = (1/width, 0, 1/height)
 oval.inputs[2].default_value = (0, 0, -center/height)
 link(coords.outputs['Object'], oval.inputs[0])
 radius = nodes.new('ShaderNodeVectorMath')
 radius.operation = 'DOT_PRODUCT'
 radius.location = (-450, 100)
 for socket in (radius.inputs[0], radius.inputs[1]):
  link(oval.outputs['Vector'], socket)
 axes = nodes.new('ShaderNodeSeparateXYZ')
 axes.location = (-450, -120)
 link(coords.outputs['Object'], axes.inputs['Vector'])
 mask = nodes.new('ShaderNodeMath')
 mask.operation = 'MULTIPLY'
 mask.location = (-30, 130)
 for index, (value, low, high) in enumerate(((radius.outputs['Value'], .925, 1.075),
                                             (axes.outputs['Y'], -.60, -.45))):
  fade = nodes.new('ShaderNodeMapRange')
  fade.location = (-250, 180-index*260)
  fade.interpolation_type = 'SMOOTHSTEP'
  fade.inputs['From Min'].default_value = low
  fade.inputs['From Max'].default_value = high
  fade.inputs['To Min'].default_value = 1
  fade.inputs['To Max'].default_value = 0
  link(value, fade.inputs['Value'])
  link(fade.outputs['Result'], mask.inputs[index])
 blend = nodes.new('ShaderNodeMixRGB')
 blend.location = (150, 130)
 blend.inputs[1].default_value = (*CUSTARD,1)
 blend.inputs[2].default_value = (*BELLY_CREAM,1)
 link(mask.outputs[0], blend.inputs[0])
 surface = nodes.get('Principled BSDF')
 surface.location = (360, 120)
 nodes.get('Material Output').location = (680, 120)
 link(blend.outputs['Color'], surface.inputs['Base Color'])

def skin_front(torso, x, height):
 # The loft is at the origin. Sample its smoothed front surface in model coordinates.
 hit, location, _, _ = torso.ray_cast(vec((x, height, 3)), vec((0, 0, -1)))
 if not hit:
  raise ValueError(f'No skin at x={x}, height={height}')
 return -location.y

def naiwa_face(torso, head, white, mouth):
 # Each eye is a shallow curved cap conforming to the head, with one continuous highlight.
 segments = 36
 pupil = (.008, .013, .012)
 rings = [
  (.51, pupil), (.54, (.99,.81,.29)), (.57, (.94,.66,.12)),
  (.62, (.89,.46,.042)), (.89, (.56,.218,.022)), (.96, (.21,.058,.022)),
  (1.0, (.29,.19,.035)), (1.055, CUSTARD)
 ]
 verts, faces, palette = [], [], []
 for sign in (-1, 1):
  cx, cy = sign*.30, 3.74
  center = len(verts)
  verts.append(vec((cx, cy, skin_front(torso, cx, cy)+.063)))
  palette.append(pupil)
  for ring_index, (radius, color) in enumerate(rings):
   start = len(verts)
   for i in range(segments):
    angle = math.tau*i/segments
    x = cx + .182*radius*math.cos(angle)
    y = cy + .159*radius*math.sin(angle)
    depth = skin_front(torso, x, y) + .004 + .059*max(0, 1-radius*radius)
    verts.append(vec((x, y, depth)))
    palette.append(color)
    a, b = start+i, start+(i+1)%segments
    faces.append((center,a,b) if ring_index==0 else (a-segments,a,b,b-segments))
  x, y = cx-.034, cy+.052
  ell('Eye glint', (x,y,skin_front(torso,x,y)+.056), (.017,.019,.011), white, head, 12, 8)
 mesh = bpy.data.meshes.new('Eye surface')
 mesh.from_pydata(verts, [], faces)
 mesh.update()
 eye = bpy.data.objects.new('Eyes', mesh)
 bpy.context.collection.objects.link(eye)
 mat = painted_material('Eye_Naiwa', .23)
 finish(eye, 'Eyes', mat, head)
 paint_vertices(eye, mat, palette)
 smile = []
 for x in (-.22, -.15, 0, .15, .22):
  y = 3.365 + .013*(x/.22)**2
  smile.append((x,y,skin_front(torso,x,y)+.005))
 tube('Mouth crease', smile, [.003,.011,.014,.011,.003], mouth, head, 10, 1)

def naiwa_limb_tint(obj, mat, is_arm):
 palette = []
 for vertex in obj.data.vertices:
  x, back, height = obj.matrix_world @ vertex.co
  depth = -back
  if is_arm:
   t = smoothstep((1.16-abs(x))/.57) * smoothstep((depth-.98)/.28)
  else:
   t = smoothstep((depth+.1)/.79) * smoothstep((.44-height)/.30)
  palette.append(mix_color(CUSTARD, FINGERTIP_OCHRE, t))
 paint_vertices(obj, mat, palette)

def ring(name, pos, radius, width, mat, parent, *, front=False, oval=1, sides=28):
 bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=width, major_segments=sides, minor_segments=7, location=vec(pos))
 obj = bpy.context.object
 if front:
  obj.rotation_euler.x = math.pi/2
 obj.scale.y = oval
 return finish(obj, name, mat, parent)

def shell(name, at, rings, mat, parent, sides=12, smooth=0):
 obj = loft(name, rings, mat, parent, sides, smooth)
 obj.location.x += at
 return obj

def badge(name, center, w, h, depth, mat, parent):
 x,y,z = center
 vertices = [(x-w,y,z),(x,y+h,z),(x+w,y,z),(x,y-h,z),(x,y,z+depth),(x,y,z-depth)]
 faces = [(i,4,(i+1)%4) for i in range(4)] + [(i,(i+1)%4,5) for i in range(4)]
 mesh = bpy.data.meshes.new(name)
 mesh.from_pydata([vec(v) for v in vertices], [], faces)
 mesh.update()
 obj=bpy.data.objects.new(name,mesh)
 bpy.context.collection.objects.link(obj)
 finish(obj,name,mat,parent)
 for f in mesh.polygons:f.use_smooth=False
 return obj

def oval(name, pos, size, mat, parent, tilt=0, detail=16):
 obj = ell(name,pos,size,mat,parent,detail,10)
 obj.rotation_euler.y = tilt
 return obj

def palette():
 return {
  'ivory':material('Porcelain',(.95,.77,.47),.45),
  'gold':material('Gold',(.78,.39,.082),.28,.78),
  'trim':material('Gold_Edge',(.98,.69,.25),.23,.73),
  'ink':material('Ink',(.009,.016,.025),.36,.24),
  'blue':material('Lapis',(.024,.08,.15),.29,.6),
  'cloth':material('Vermilion',(.55,.027,.013),.66),
  'hide':material('Saddle',(.15,.05,.022),.62),
  'aqua':material('Jade',(.012,.32,.32),.23,.32),
  'spark':material('Heartlight',(.074,.69,.98),.19,.2,1.7),
  'white':material('Eye_White',(.99,.97,.85),.2),
  'iris':material('Iris_Amber',(.36,.125,.013),.22),
  'black':material('Eye_Black',(.008,.004,.006),.12)
 }

def amber_eye(head, c, sign, x, y, z, size):
 def layer(name, offset, scale, mat, shift=0, rise=0):
  oval(name,(sign*(x+shift*size),y+rise*size,z+offset*size),
       tuple(v*size for v in scale),c[mat],head,-sign*.12)
 layer('Liner',-.08,(1.09,.94,.54),'ink')
 layer('Sclera',0,(1,.83,.52),'white')
 layer('Amber',.36,(.65,.78,.27),'iris',-.08)
 layer('Pupil',.55,(.40,.58,.16),'black',-.11)
 layer('Glint',.71,(.13,.16,.04),'white',-.22,.27)

def bull(root, body, c):
 fur=material('Fur_Auburn',(.37,.095,.023),.83)
 locks=material('Fur_Mahogany',(.115,.026,.012),.88)
 velvet=material('Fur_Honey',(.77,.31,.047),.76)
 muzzle=material('Skin_Muzzle',(.47,.235,.115),.57)
 hoof=material('Hoof',(.047,.023,.017),.38)
 horn=material('Horn',(.78,.54,.24),.29,.08)
 gold,trim,blue=c['gold'],c['trim'],c['blue']
 loft('Yoke',[(.65,.44,.34,0),(1,.73,.5,0),(1.48,.92,.58,-.03),
              (1.96,1.14,.57,-.08),(2.26,.99,.48,-.09),(2.45,.55,.40,0)],fur,body,24,1)
 loft('Tunic',[(.79,.74,.53,0),(1.08,.80,.59,0),(1.71,.93,.62,0),(2.18,1.12,.6,0),(2.3,.76,.47,0)],blue,body,18,1)
 ring('Sash',(0,1.22,0),.835,.11,c['hide'],body,oval=.73)
 for y in (1.13,1.31):
  ring('Waist hem',(0,y,0),.837,.027,gold,body,oval=.76)
 badge('Buckle',(0,1.22,.723),.27,.24,.09,trim,body)
 badge('Inset',(0,1.22,.807),.143,.143,.035,c['aqua'],body)
 head=group('Head',(0,2.57,.04),body)
 loft('Broad skull',[(2.20,.40,.32,.16),(2.48,.70,.49,.1),(2.93,.82,.59,.08),
                     (3.24,.77,.51,0),(3.47,.52,.41,-.06),(3.55,.11,.15,0)],fur,head,28,1)
 oval('Chin',(0,2.39,.68),(.5,.215,.27),velvet,head)
 ell('Muzzle',(0,2.575,.726),(.59,.31,.35),muzzle,head)
 for sign,label in [(-1,'L'),(1,'R')]:
  s=sign
  oval('Nostril',(s*.225,2.63,1.04),(.084,.058,.027),hoof,head,s*.30)
  oval('Cheek',(s*.55,2.795,.4),(.23,.22,.19),velvet,head)
  oval('Ear',(s*.925,3.04,-.058),(.4,.185,.145),fur,head,s*.27)
  oval('Ear velvet',(s*1.015,3.04,.062),(.228,.106,.042),muzzle,head,s*.27)
  tube('Horn',[(s*.53,3.24,-.1),(s*.86,3.30,-.10),(s*1.22,3.49,-.14),(s*1.37,3.80,-.11),(s*1.34,4.04,.045),(s*1.21,4.24,.16)],
       [.235,.203,.145,.104,.057,.002],horn,head,14,1)
  for i in range(2):
   t=i*.096
   tube('Horn ferrule',[(s*(.78+t),3.29+.42*t,-.1),(s*(.84+t),3.314+.42*t,-.1)],
        [.222-.17*t,.217-.17*t],gold,head,18)
  amber_eye(head,c,s,.358,3.006,.569,.17)
  tube('Scowl',[(s*.125,3.095,.646),(s*.292,3.176,.67),(s*.53,3.204,.523),(s*.67,3.228,.39)],[.035,.077,.073,.008],locks,head,10,1)
  for j in range(3):
   x=.61+j*.047
   tube('Ruff',[(s*x,2.97-j*.075,.22),(s*(x+.17),2.71-j*.08,.25),(s*(x+.19),2.5-j*.092,.26)],
        [.12,.14,.006],locks if j%2==0 else fur,head,9,1)
  tube('Harness inlay',[(s*.88,2.15,.37),(s*.64,1.99,.51),(s*.36,1.73,.616),(s*.09,1.63,.652)],
       [.052,.043,.045,.057],trim,body)
  for i in range(3):
   oval('Stud',(s*(.34+i*.13),1.56+i*.115,.585-i*.036),(.043,.043,.042),gold,body,0,10)
  arm=group('Arm'+label,(s*1.0,2.04,0),root)
  tube('Arm',[(s*.98,2.16,-.04),(s*1.147,1.86,.035),(s*1.264,1.34,.22),(s*1.29,1.02,.394)],
       [.27,.332,.28,.19],fur,arm,16,1)
  oval('Pauldron',(s*1.006,2.104,-.016),(.53,.261,.53),gold,arm)
  oval('Pauldron crown',(s*1.004,2.17,-.026),(.495,.245,.50),blue,arm)
  badge('Pauldrons crest',(s*1.11,2.198,.445),.19,.21,.08,trim,arm)
  shell('Cuff',s*1.248,[(1.06,.28,.285,.373),(1.19,.338,.32,.32),(1.52,.313,.322,.19)],blue,arm,14)
  for y,z,r in [(1.09,.37,.303),(1.44,.226,.318)]:
   ring('Cuff border',(s*1.25,y,z),r,.043,gold,arm,sides=16)
  for t in (-1,1):
   oval('Cloven hand',(s*1.28+t*.14,.94,.465),(.18,.232,.24),hoof,arm)
  leg=group('Leg'+label,(s*.442,.97,0),root)
  oval('Hock',(s*.487,.658,-.008),(.372,.481,.36),fur,leg)
  ring('Anklet',(s*.502,.411,.04),.29,.051,gold,leg,sides=16)
  for t in (-1,1):oval('Cloven hoof',(s*.51+t*.156,.199,.14),(.191,.205,.395),hoof,leg)
 for j in range(-3,4):
  x=j*.138
  tube('Forelock',[(x,3.41,-.15),(x-.05,3.69-abs(x)*.24,.15),(x+.08,3.434,.57),(x+.16,3.287+abs(x)*.16,.62-abs(x)*.3)],
       [.13,.18,.11,.004],locks if j%2 else fur,head,9,1)
 tube('Grin',[(-.38,2.425,.946),(0,2.373,.991),(.29,2.435,.972),(.41,2.51,.973)],[.008,.017,.018,.005],hoof,head)
 ring('Nose ring',(0,2.532,1.075),.121,.025,trim,head,front=True)
 for y,depth,r in [(2.172,.05,.795),(2.108,.04,.881),(2.023,.06,.856)]:
  ring('Scarf',(0,y,depth),r,.091,c['cloth'],body,oval=.835)
 badge('Sash clasp',(0,1.874,.733),.177,.21,.06,gold,body)
 tail=group('Tail',(0,1.12,-.422),body)
 tube('Tail',[(0,1.12,-.422),(-.33,1,-.739),(-.97,.795,-.931),(-1.38,1.08,-.965)],[.071,.047,.046,.032],fur,tail,10,1)
 tube('Switch',[(-1.36,1.034,-.954),(-1.485,1.209,-.97),(-1.56,1.418,-1)],[.075,.127,.01],locks,tail,10,1)


def lotus_collar(body, head, c):
 leaf=material('Waterlily',(.017,.202,.129),.48)
 lime=material('Leaf tips',(.172,.57,.104),.51)
 blush=material('Coral',(.91,.175,.082),.56)
 for i in range(11):
  a=math.tau*i/11
  pos=(math.sin(a)*.705,3.02+.027*math.cos(a*3),math.cos(a)*.56-.04)
  petal=oval('Lotus collar',pos,(.34,.093,.396),leaf if i%2 else lime,body)
  petal.rotation_euler.z=a
  petal.rotation_euler.x=-.28
 for sign in (-1,1):
  for j in range(3):
   x=sign*(.275+j*.085)
   oval('Dew freckles',(x,3.50+.018*(j%2),.435-.057*j),(.039,.032,.024),blush,head,0,10)
  oval('Brow mound',(sign*.30,3.877,.08),(.29,.23,.27),c['aqua'],head)
 for j in range(3):
  a=(j-1)*.64
  petal = oval('Lotus bud',(-.405+math.sin(a)*.1,4.073+math.cos(a)*.095,-.04),(.078,.222,.12),blush if j!=1 else c['ivory'],head,a)
 for y,z,r,mat in [(2.844,.745,.16,c['gold']),(2.84,.88,.071,c['aqua'])]:
  oval('Dew bell',(0,y,z),(r,r,r),mat,body)
 ring('Bell lip',(0,2.782,.749),.145,.018,c['trim'],body,sides=18)
 for j in range(6):
  t=j/5
  oval('Dorsal spots',(.18*math.sin(j*1.4),1.7+t*.75,-.876+.141*t*t),(.13,.067,.029),lime,body,0,10)

def courier(root,body,c):
 tawny=material('Fur_Ochre',(.64,.20,.035),.75)
 chest=material('Fur_Cream',(.92,.663,.358),.78)
 shade=material('Fur_Cocoa',(.133,.044,.018),.76)
 salmon=material('Ear_Rose',(.67,.203,.129),.59)
 gold,leather=c['gold'],c['hide']
 loft('Athletic torso',[(.66,.39,.37,-.25),(.88,.614,.49,-.081),(1.43,.61,.452,-.01),(1.85,.446,.365,.01),(2.03,.492,.385,.054),(2.27,.326,.29,.093),(2.44,.292,.254,.125)],tawny,body,24)
 oval('Chest bib',(0,1.64,.396),(.387,.5,.11),chest,body)
 head=group('Head',(0,2.402,.118),body)
 loft('Skull',[(2.24,.25,.302,.19),(2.44,.61,.45,.219),(2.80,.622,.46,.127),(3.124,.487,.324,.085),(3.18,.134,.2,.06)],tawny,head,24)
 oval('Nasal bridge',(0,2.622,.609),(.247,.21,.31),tawny,head)
 for sign,label in [(-1,'L'),(1,'R')]:
  s=sign
  # Rim and ear inset share the same tapered cant.
  ear=group('Ear'+label,(s*.291,3.021,.009),head)
  for mat,r,z in [(tawny,.221,-.065),(chest,.163,.055),(salmon,.112,.124)]:
   oval('Long pinna',(s*.458,3.652,z),(r,.704 if mat==tawny else .582,.16 if mat==tawny else .078),mat,ear,s*.246,20)
  oval('Cheek marking',(s*.31,2.623,.555),(.21,.088,.046),chest,head,-s*.32)
  oval('Whisker pad',(s*.138,2.493,.723),(.215,.149,.243),chest,head)
  for j in range(3):oval('Freckle',(s*(.181+j*.037),2.477+(j%2)*.033,.952-j*.02),(.012,.013,.01),shade,head,0,8)
  amber_eye(head,c,s,.308,2.818,.529,.132)
  tube('Eyebrow',[(s*.196,2.968,.556),(s*.33,3.011,.504),(s*.47,2.947,.408)],[.022,.034,.013],shade,head,9,1)
  oval('Goggle brass',(s*.204,3.105,.378),(.214,.147,.093),gold,head,s*.123)
  oval('Goggle glass',(s*.204,3.105,.428),(.18,.113,.073),c['aqua'],head,s*.123)
  oval('Goggle glint',(s*.202-.047,3.153,.49),(.048,.018,.012),c['white'],head,.34,10)
  arm=group('Arm'+label,(s*.475,1.982,.067),root)
  tube('Forearm',[(s*.45,2.059,.073),(s*.64,1.911,.052),(s*.732,1.585,.136),(s*.648,1.53,.462),(s*.579,1.677,.59)],[.145,.217,.17,.134,.122],tawny,arm,14,1)
  oval('Cuff',(s*.658,1.57,.435),(.189,.166,.119),c['aqua'],arm)
  ring('Glove trim',(s*.641,1.62,.496),.152,.032,gold,arm,front=True,sides=16)
  oval('Glove',(s*.586,1.742,.612),(.192,.215,.187),leather,arm)
  for j in range(3):
   oval('Knuckle',(s*(.48+j*.104),1.762,.751),(.063,.093,.069),shade,arm,0,10)
  leg=group('Leg'+label,(s*.442,.977,-.103),root)
  oval('Thigh',(s*.482,.875,.003),(.361,.552,.433),tawny,leg,s*.117)
  tube('Hock',[(s*.539,.91,.1),(s*.586,.576,-.142),(s*.596,.41,-.285),(s*.567,.202,-.079)],[.222,.221,.162,.118],tawny,leg,14,1)
  ring('Ankle scarf',(s*.562,.28,-.125),.147,.052,c['aqua'],leg,sides=16)
  oval('Long hind foot',(s*.554,.153,.235),(.223,.157,.561),shade,leg)
  for j in range(3):oval('Toe',(s*(.432+j*.119),.139,.655-j*.036),(.075,.084,.194),leather,leg,0,12)
 oval('Nose',(0,2.602,.935),(.166,.099,.079),c['black'],head)
 tube('Smile',[(-.225,2.414,.881),(0,2.391,.901),(.247,2.444,.893)],[.008,.017,.008],shade,head)
 ring('Goggle strap',(0,3.073,.082),.461,.056,leather,head,oval=.655)
 for y in (2.129,2.218,2.284):ring('Scarf',(0,y,.081),.387,.091,c['cloth'],body,oval=.939)
 scarf=group('Sash',(-.25,2.149,-.212),body)
 for j in range(2):
  tube('Wind ribbons',[(-.22,2.16,-.19),(-.63,2.313,-.42),(-.859,2.114-j*.24,-.59),(-1.26+j*.14,2.37-j*.362,-.78)],
       [.063,.105,.111,.012],c['cloth'],scarf,10,1)
 tube('Cross strap',[(-.44,2.082,.261),(-.229,1.892,.465),(.114,1.524,.527),(.48,1.13,.295)],[.065,.066,.064,.055],leather,body)
 oval('Belly pouch',(0,1.134,.393),(.472,.352,.193),chest,body)
 box('Satchel',(.15,1.238,.56),(.744,.463,.259),leather,body,.083)
 box('Flap',(.15,1.33,.674),(.733,.218,.098),c['aqua'],body,.043)
 badge('Seal',(.15,1.255,.742),.090,.101,.027,gold,body)
 box('Pack',(0,1.696,-.525),(.91,.936,.458),leather,body,.096)
 for s in (-1,1):box('Pack strap',(s*.281,1.696,-.753),(.082,.86,.053),gold,body,.026)
 tail=group('Tail',(0,.942,-.39),body)
 tube('Balancing tail',[(0,.942,-.37),(-.08,.618,-.967),(-.611,.324,-1.645),(-1.356,.334,-1.897),(-1.876,.622,-1.78),(-2.081,.987,-1.389)],[.325,.294,.218,.141,.079,.012],tawny,tail,16,1)

def sentinel(root, body, c):
 ink, blue, gold, trim = c['ink'], c['blue'], c['gold'], c['trim']
 steel = material('Blacksteel',(.056,.125,.216),.29,.77)
 cape = material('Indigo',(.065,.029,.194),.59)
 glow = material('Stormglass',(.068,.695,1),.19,.3,2.4)
 violet = material('Aurora',(.366,.112,.919),.17,.45,1.16)
 shell('Cuirass',0,[(1.16,.53,.39,0),(1.68,.537,.392,0),(2.121,.643,.44,0),(2.565,.938,.515,0),(2.848,.966,.434,-.055),(3,.485,.302,-.08)],steel,body,14)
 shell('Tabard',0,[(.562,.862,.532,-.172),(1.095,.755,.457,-.124),(1.58,.64,.387,0)],cape,body,14)
 for j in range(3):
  y=1.696+j*.177
  shell('Tassets',0,[(y,.557+j*.05,.436+j*.02,0),(y+.188,.603+j*.05,.491+j*.019,0)],blue,body,10)
  ring('Lamellar edge',(0,y,.016),.56+j*.048,.022,gold,body,oval=.801,sides=10)
 ring('Belt',(0,1.559,0),.611,.105,ink,body,oval=.735,sides=16)
 badge('Sash knot',(0,1.536,.501),.214,.214,.072,trim,body)
 badge('Sash stone',(0,1.536,.588),.125,.138,.057,violet,body)
 head=group('Head',(0,3.363,0),body)
 shell('Helm',0,[(2.9,.248,.24,.062),(3.12,.372,.381,.068),(3.557,.433,.438,0),(3.812,.375,.385,-.063),(3.98,.13,.123,-.076)],ink,head,12)
 shell('Crown',0,[(3.586,.469,.46,-.02),(3.841,.408,.386,-.04),(4,.301,.284,-.086),(4.076,.097,.159,-.088)],blue,head,12)
 ring('Helmet rim',(0,3.586,-.015),.465,.036,gold,head,oval=.987,sides=12)
 # Short swept-back silk crest with split tips and a luminous central crystal.
 crest=group('Crest',(0,4.02,-.075),head)
 for j in range(-2,3):
  dx=j*.086
  tube('Plume',[(0,3.96,-.055),(dx,4.352,-.177),(dx*1.23,4.394,-.603),(dx*1.7,4.029,-1.081),(dx*2,3.648+j*.065,-1.341)],
       [.085,.132,.144,.069,.003],cape if abs(j)!=1 else violet,crest,8,1)
 badge('Forehead',(0,3.669,.461),.171,.367,.111,gold,head)
 badge('Celestial eye',(0,3.727,.563),.074,.157,.039,glow,head)
 badge('Beak',(0,3.251,.476),.245,.341,.136,steel,head)
 badge('Face guard',(0,3.212,.576),.069,.257,.057,trim,head)
 badge('Aegis',(0,2.53,.541),.456,.506,.143,gold,body)
 badge('Aegis inset',(0,2.549,.635),.345,.408,.123,ink,body)
 badge('Aegis gem',(0,2.554,.747),.192,.268,.088,glow,body)
 for s,label in [(-1,'L'),(1,'R')]:
  tube('Visor light',[(s*.034,3.407,.469),(s*.17,3.435,.482),(s*.335,3.511,.343)],[.016,.039,.011],glow,head,8)
  tube('Temple wing',[(s*.27,3.345,.32),(s*.463,3.585,.139),(s*.618,3.892,-.099),(s*.621,4.121,-.3)],[.082,.11,.06,.001],trim,head,8,1)
  badge('Cheek guard',(s*.251,3.259,.386),.163,.286,.057,blue,head)
  for j in range(3):
   z=.436-j*.007
   tube('Chest inlay',[(s*.124,2.22+j*.135,.552),(s*.52,2.424+j*.123,z),(s*.89,2.64+j*.115,.274)],[.036,.042,.017],gold if j!=1 else violet,body,8)
  arm=group('Arm'+label,(s*.985,2.701,0),root)
  tube('Padded sleeve',[(s*.933,2.86,-.031),(s*1.155,2.544,-.075),(s*1.21,2.08,.044),(s*1.297,1.487,.305)],[.263,.314,.23,.197],ink,arm,14,1)
  for j in range(3):
   y=2.416+j*.19
   w=.428+j*.057
   shell('Mantle',s*(1.099-j*.058),[(y,w,.463,0),(y+.127,w*.927,.445,0),(y+.29,w*.44,.226,-.03)],blue if j!=1 else steel,arm,10)
   ring('Mantle piping',(s*(1.099-j*.058),y,0),w,.035,gold,arm,oval=.462/w,sides=10)
  badge('Shoulder rune',(s*1.045,2.888,.437),.136,.189,.082,violet,arm)
  shell('Bracer',s*1.27,[(1.391,.302,.292,.346),(1.715,.351,.369,.252),(2.072,.376,.368,.163),(2.18,.281,.3,.132)],steel,arm,10)
  for y,z,r in [(2.071,.155,.38),(1.45,.325,.318)]:
   ring('Bracer rim',(s*1.27,y,z),r,.046,gold,arm,sides=10)
  badge('Bracer inset',(s*1.269,1.771,.61),.208,.303,.09,ink,arm)
  badge('Bracer lightning',(s*1.269,1.771,.688),.113,.228,.038,glow,arm)
  box('Fist',(s*1.289,1.309,.408),(.53,.518,.506),blue,arm,.117)
  for j in range(4):
   box('Knuckle',(s*(1.078+j*.136),1.264,.619),(.125,.25,.184),gold if j in (0,3) else steel,arm,.049)
  leg=group('Leg'+label,(s*.413,1.391,-.026),root)
  oval('Thigh',(s*.439,1.063,.035),(.34,.536,.325),ink,leg)
  shell('Greave',s*.471,[(.146,.257,.27,.059),(.547,.285,.334,.017),(.849,.312,.304,.03)],steel,leg,10)
  badge('Knee',(s*.475,.786,.351),.237,.336,.116,gold,leg)
  badge('Knee inset',(s*.475,.8,.439),.139,.214,.061,blue,leg)
  box('Sole',(s*.485,.143,.161),(.573,.282,.91),ink,leg,.091)
  box('Toe plate',(s*.485,.235,.391),(.556,.239,.527),blue,leg,.087)
  ring('Ankle rim',(s*.46,.331,.063),.272,.034,gold,leg,sides=12)

def make(style):
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.object.select_all(action='SELECT')
 bpy.ops.object.delete(use_global=False)
 root=group('HeroRoot')
 body=group('Body',parent=root)
 c=palette()
 if style==0:
  bull(root,body,c)
 elif style==2:
  courier(root,body,c)
 elif style==3:
  sentinel(root,body,c)
 else:
  nai=material('Skin_Custard', CUSTARD,.47)
  white=c['white']
  mouth=c['ink']
  profile = [
   (.82,.30,.33,.05), (1.03,.85,.72,.16), (1.38,1.28,1.02,.22),
   (1.82,1.48,1.16,.25), (2.25,1.40,1.03,.19), (2.65,1.19,.83,.08),
   (3.03,.88,.62,-.04), (3.24,.69,.50,-.09), (3.38,.64,.535,.005),
   (3.50,.65,.53,-.045), (3.67,.66,.53,-.06), (3.94,.55,.44,-.05),
   (4.10,.30,.28,-.04), (4.14,.02,.02,-.04)
  ]
  pear = loft('Pear body', profile, nai, body, 44, 1)
  belly_tint(pear)
  head=group('Head',(0,3.62,0),body)
  naiwa_face(pear, head, white, mouth)
  limb_skin = painted_material('Skin_CustardLimbs', .48)
  lotus_collar(body,head,c)
  for sign,label in [(-1,'L'),(1,'R')]:
   # Relaxed forearms wrap around the belly; the fingers rest on its surface.
   arm = group('Arm'+label, (sign*1.03,2.66,.02), root)
   wrist = (sign*.97,1.86,skin_front(pear,sign*.97,1.86)+.05)
   arm_path = [(sign*1.03,2.66,.02), (sign*1.28,2.36,.20),
               (sign*1.40,2.08,.45), (sign*1.22,1.90,.89), wrist]
   tube('Resting arm', arm_path, [.24,.28,.24,.20,.17], nai, arm, 14, 1)
   palm = ell('Palm',(sign*.92,1.85,skin_front(pear,sign*.92,1.85)+.056),
              (.225,.243,.108),nai,arm)
   palm.rotation_euler.z = sign*.54
   for j in range(4):
    h = 2.025-j*.119
    finger = []
    for x, height in [(.94,h), (.80,h-.008), (.67,h-.024), (.62,h-.032)]:
     finger.append((sign*x, height, skin_front(pear,sign*x,height)+.040))
    tube('Finger', finger, [.073,.063,.052,.015], nai, arm)
    ell('Fingertip',finger[-1],(.076,.063,.048),nai,arm,12,8)
   thumb = [(sign*x, h, skin_front(pear,sign*x,h)+.06)
            for x,h in [(1.02,2.00),(.97,2.10),(.88,2.16),(.84,2.155)]]
   tube('Thumb',thumb,[.083,.077,.060,.022],nai,arm)
   leg=group('Leg'+label,(sign*.64,1.24,-.04),root)
   ell('Thigh',(sign*.64,.98,-.02),(.42,.59,.40),nai,leg)
   ell('Calf',(sign*.68,.48,.01),(.23,.40,.27),nai,leg)
   ell('Foot',(sign*.68,.16,.22),(.35,.18,.51),nai,leg)
   for j in range(3):ell('Toe',(sign*(.47+j*.20),.13,.57),(.129,.126,.264),nai,leg,16,10)

 # Merge primitives by material under each articulation node to reduce draw calls.
 for parent in [o for o in bpy.context.scene.objects if o.type=='EMPTY']:
  groups={}
  for o in list(parent.children):
   if o.type=='MESH':groups.setdefault(o.active_material.name,[]).append(o)
  for mat,objects in groups.items():
   if len(objects)<2:continue
   bpy.ops.object.select_all(action='DESELECT')
   for o in objects:o.select_set(True)
   bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();bpy.context.object.name=parent.name+'_'+mat
   if style==1 and parent.name.startswith(('Arm','Leg')) and mat.startswith('Skin_Custard'):
    obj=bpy.context.object
    remesh=obj.modifiers.new('Continuous organic limb','REMESH');remesh.mode='VOXEL';remesh.voxel_size=.022;remesh.use_smooth_shade=True;bpy.ops.object.modifier_apply(modifier=remesh.name)
    smooth=obj.modifiers.new('Relax anatomy','SMOOTH');smooth.factor=.65;smooth.iterations=3;bpy.ops.object.modifier_apply(modifier=smooth.name)
    dec=obj.modifiers.new('Mobile topology','DECIMATE');dec.ratio=.20;bpy.ops.object.modifier_apply(modifier=dec.name)
    if style==1:
     naiwa_limb_tint(obj, limb_skin, parent.name.startswith('Arm'))

 name=['niulai','naiwa','kangaroo','sentinel'][style]
 bpy.ops.wm.save_as_mainfile(filepath=str(MASTER/(name+'.blend')))
 if style==1:
  tree = pear.active_material.node_tree
  baked = next(node for node in tree.nodes if node.type=='VERTEX_COLOR')
  tree.links.new(baked.outputs['Color'], tree.nodes['Principled BSDF'].inputs['Base Color'])
 bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=style==1)
 print('EXPORTED',name,(OUT/(name+'.glb')).stat().st_size)
parser=argparse.ArgumentParser();parser.add_argument('--hero',choices=['niulai','naiwa','kangaroo','sentinel'])
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
for i in (range(4) if not args.hero else [['niulai','naiwa','kangaroo','sentinel'].index(args.hero)]):make(i)


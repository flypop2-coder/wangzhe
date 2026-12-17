"""Create editable Blender hero masters and lightweight, articulated GLB meshes.
Run: Blender --background --python tools/author-heroes.py
Coordinates passed to helpers use the runtime's Y-up convention.
"""
import bpy, math, argparse, sys
from math import sin, cos, tau, pi, sqrt, exp
from bisect import bisect_right
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'douyin-mini-game/assets/models';OUT.mkdir(parents=True,exist_ok=True)
MASTER=ROOT/'art/models';MASTER.mkdir(parents=True,exist_ok=True)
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

def ring(name, pos, radius, width, mat, parent, *, front=False, oval=1, sides=28):
 bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=width, major_segments=sides, minor_segments=7, location=vec(pos))
 obj = bpy.context.object
 if front:
  obj.rotation_euler.x = math.pi/2
 obj.scale.y = oval
 return finish(obj, name, mat, parent)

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


SIDES = ((-1,'L'),(1,'R'))
NAMES = ('niulai','naiwa','kangaroo','sentinel')

def gradient(a,b,t): return mix_color(a,b,smoothstep(t))
def sat(t): return min(1,max(0,t))
def gauss(t): return exp(-t*t)

def mesh(name,pts,faces,mat,parent,colors=None):
 data=bpy.data.meshes.new(name)
 data.from_pydata([vec(p) for p in pts],[],faces)
 data.update()
 o=bpy.data.objects.new(name,data)
 bpy.context.collection.objects.link(o)
 finish(o,name,mat,parent)
 if colors:paint_vertices(o,mat,colors)
 return o

def bands(count,n,along=False,closed=True):
 faces=[]
 for k in range(count-1):
  for j in range(n):
   a=k*n+j;b=k*n+(j+1)%n
   face=(a,a+n,b+n,b)
   faces.append(face[::-1] if along else face)
 if closed:
  lo=tuple(range(n));hi=tuple((count-1)*n+j for j in range(n-1,-1,-1))
  faces.extend([lo[::-1],hi[::-1]] if along else [lo,hi])
 return faces

def spline(x,ys):
 """Shape-preserving interpolation. Lips, freckles and palms use the same
 surface evaluation as the underlying face or torso."""
 def slope(i):
  a,b=ys[i],ys[i+1]
  return [(b[j]-a[j])/(x[i+1]-x[i]) for j in range(len(a))]
 m=[slope(i) for i in range(len(x)-1)]
 slopes=[m[0]]
 for left,right in zip(m,m[1:]):
  slopes.append([2*l*r/(l+r) if l*r>0 else 0 for l,r in zip(left,right)])
 slopes.append(m[-1])
 def at(y):
  i=max(0,min(len(m)-1,bisect_right(x,y)-1))
  dx=x[i+1]-x[i];t=sat((y-x[i])/dx);s=1-t
  return tuple(l*s*s*(1+2*t)+r*t*t*(1+2*s)+dx*t*s*(p*s-q*t)
    for l,r,p,q in zip(ys[i],ys[i+1],slopes[i],slopes[i+1]))
 return at

def sculpt(name,rings,mat,parent,*,tint=None,relief=None,sides=36,steps=3,power=2):
 """Horizontal cross sections: y, x radius, z radius, z centre, optional x centre."""
 heights=[v[0] for v in rings]
 profile=spline(heights,[(*v[1:4],v[4] if len(v)>4 else 0) for v in rings])
 def front(x,h):
  w,r,cz,cx=profile(h)
  c=max(0,1-abs((x-cx)/w)**power)**(1/power)
  return cz+r*c+(relief(x,h)*c*c if relief else 0)
 samples=[a+(b-a)*i/steps for a,b in zip(heights,heights[1:]) for i in range(steps)]+[heights[-1]]
 pts=[];paint=[]
 for h in samples:
  w,r,cz,cx=profile(h)
  for j in range(sides):
   a=tau*j/sides
   x=cx+w*math.copysign(abs(cos(a))**(2/power),cos(a))
   z=cz+r*math.copysign(abs(sin(a))**(2/power),sin(a))
   if relief and sin(a)>0:z=front(x,h)
   pts.append((x,h,z))
   if tint:paint.append(tint(x,h,z))
 mesh(name,pts,bands(len(samples),sides),mat,parent,paint)
 return front

def trail(name,path,radii,mat,parent,*,n=12,steps=3,flat=1,tint=None):
 """Parallel transport the local frame, including on tails that turn back."""
 pts=[];colors=[]
 knots=[0.]
 for a,b in zip(path,path[1:]):knots.append(knots[-1]+(Vector(b)-Vector(a)).length)
 curve=spline(knots,[(*p,r) for p,r in zip(path,radii)])
 samples=[curve(a+(b-a)*i/steps) for a,b in zip(knots,knots[1:]) for i in range(steps)]+[curve(knots[-1])]
 centers=[Vector(v[:3]) for v in samples]
 side=None
 for i,p in enumerate(centers):
  t=i/(len(centers)-1)
  axis=(centers[min(i+1,len(centers)-1)]-centers[max(i-1,0)]).normalized()
  if side is None:
   side=axis.cross(Vector((0,0,1)))
   if side.length<.01:side=axis.cross(Vector((0,1,0)))
  side=(side-axis*side.dot(axis)).normalized()
  up=axis.cross(side).normalized()
  for j in range(n):
   a=tau*j/n
   v=p+samples[i][3]*(cos(a)*side+flat*sin(a)*up)
   pts.append(v)
   if tint:colors.append(tint(t,a))
 return mesh(name,pts,bands(len(centers),n,True),mat,parent,colors)

def line(name,points,r,mat,parent,**kw):
 return trail(name,points,[r]*len(points),mat,parent,n=8,**kw)

def curvepatch(name,front,parent,mat,mid,high,low,width,*,x0=0,bias=.02,swell=.012,tint=None,samples=28,rows=6):
 """Closed curves projected onto the anterior surface: t runs left to right."""
 pts=[];faces=[];colors=[]
 for i in range(samples+1):
  t=2*i/samples-1;x=x0+width*t
  for j in range(rows+1):
   a=j/rows;y=mid+(1-a)*low(t)+a*high(t)
   z=front(x,y)+bias+swell*(1-t*t)*sin(pi*a)
   pts.append((x,y,z))
   if tint:colors.append(tint(t,a))
   if i and j:
    q=len(pts)-1
    faces.append((q-rows-2,q-1,q,q-rows-1))
 return mesh(name,pts,faces,mat,parent,colors)

def make_eyes(head,c,s,label,center,size,*,iris=(.21,.095,.03),ratio=.78,look=0,aspect=1,lid=None,close_on=None):
 x,y,z=center
 eye=group('Eye'+label,center,head)
 oval('Waterline',(x,y,z-.025),(size*1.038,size*aspect*1.038,size*.615),c.get('eyeRing',c['ink']),eye,detail=24)
 ell('Eye sclera',center,(size,size*aspect,size*.8),c['white'],eye,24,14)
 # Annular iris with a limbal ring, streaks and two catchlights.
 pts=[(x+size*look,y,z+size*.931)];colors=[(.004,.003,.008)];faces=[]
 n=28;iris_mat=c['irisPaint']
 for k,(radius,col) in enumerate([(0.54,(.002,.003,.006)),(.566,tuple(v*1.17 for v in iris)),(.83,iris),(.94,(.012,.009,.013)),(1,(.007,.004,.01))]):
  for j in range(n):
   a=tau*j/n;xx=look+radius*ratio*cos(a);yy=radius*ratio*sin(a)
   zz=.8*sqrt(max(.013,1-xx*xx-yy*yy))+.017+.114*(1-radius*radius)
   pts.append((x+size*xx,y+size*yy*aspect,z+size*zz))
   v=1 if k==0 else (.92-.42*sin(a)+.19*sin(19*a))
   colors.append(tuple(f*v for f in col))
   p=1+k*n+j;q=1+k*n+(j+1)%n
   faces.append((0,p,q) if k==0 else (p-n,p,q,q-n))
 mesh('Glassy iris',pts,faces,iris_mat,eye,colors)
 for u,v,r in [(-.245,.29,.14),(.22,-.19,.056)]:
  xx=look+u*ratio;yy=v*ratio
  zz=.8*sqrt(1-xx*xx-yy*yy)+.129
  oval('Catchlight',(x+xx*size,y+yy*size*aspect,z+zz*size),(size*r,size*r*1.21,size*.054),c['glint'],eye,detail=10)
 if lid:
  mat,h=lid
  def depth(px,py):
   xx=(px-x)/size;yy=(py-y)/(aspect*size)
   return z+size*(.851*sqrt(max(0,1.055-xx*xx-yy*yy))+.158*max(0,1.-xx*xx-yy*yy))
  low=lambda t:size*aspect*(h+.142*s*t)*sqrt(max(0,1-t*t))
  curvepatch('Lidded brow',depth,eye,mat,y,lambda t:size*aspect*1.035*sqrt(max(0,1-t*t)),low,size*1.015,x0=x,bias=.004,samples=24)
  path=[]
  for j in range(13):
   t=(j-6)/6;px=x+size*t;py=y+low(t)
   path.append((px,py,depth(px,py)+.01))
  line('Lid rim',path,.018,c['ink'],eye,steps=1)
 # A smile crease on the skin replaces the whole eyeball for closed expressions.
 closed=group('Closed'+label,center,head)
 arc=[]
 for j in range(17):
  t=(j-8)/8
  px=x+t*size*.88;py=y+(.303-.455*t*t)*size*aspect
  arc.append((px,py,close_on(px,py)+.024))
 trail('Laugh crease',arc,[.008+size*.094*sqrt(sin(i*pi/16)) for i in range(17)],
       c['ink'],closed,steps=1,n=9,flat=.79)
 return eye

def laughing_mouth(head,c,front,cy,width,rise,opening):
 # A curved, deep coloured smile. The rig can move lips independently of eyes.
 mouth=group('Laugh',(0,cy,front(0,cy)),head)
 above=lambda t:rise*t*t+.17*opening*(1-t*t)**.58
 below=lambda t:rise*t*t-.8*opening*(1-t*t)**.70
 curvepatch('Mouth interior',front,mouth,c['mouth'],cy,above,below,width,
            tint=lambda t,u:gradient((.28,.018,.041),(.031,.002,.008),u*1.95),bias=.028)
 def edge(name,func,r,mat):
  path=[]
  for j in range(25):
   t=(j-12)/12;x=width*t;y=cy+func(t);path.append((x,y,front(x,y)+.039))
  trail(name,path,[r*(.55+.45*sin(j*pi/24)) for j in range(25)],mat,mouth,n=8,steps=1)
 edge('Smile rim',above,.025,c['lip'])
 edge('Chin rim',below,.031,c['lip'])
 lo=lambda t:below(t*.76)+.018
 top=lambda t:lo(t)+opening*(.37-.04*gauss(t*6))*sqrt(max(0,1-t*t))
 curvepatch('Tongue',front,mouth,c['tongue'],cy,top,lo,width*.76,bias=.052,swell=.022,samples=24)
 return mouth


def calf(root,body,c):
 # A chunky, piebald highland calf with a folded ear and a hay stem.
 copper=(.539,.138,.027);honey=(.944,.423,.064);milk=(.969,.782,.469)
 chestnut=material('Fur_Toffee',(.434,.098,.018),.82)
 caramel=material('Fur_Amber',(.792,.275,.033),.8)
 dark=material('Espresso',(.068,.017,.011),.7)
 hoof=material('Split hoof',(.047,.021,.017),.401)
 hair=painted_material('Fur_Russet',.88)
 pink=material('Velvet',(.62,.148,.111),.58)
 brass=c['gold'];ivory=c['ivory']
 def piebald(x,h,z):
  col=gradient(copper,honey,(z+.38)*.993)
  # Irregular cream bib with a scalloped border and a patch on the flank.
  d=(x/.59)**2+((h-1.56)/.81)**2+.068*sin(x*22+h*5)
  return gradient(col,milk,3.8*(1-d)*sat(4*z)+
   4*(1-((x-.638)/.509)**2-((h-1.29)/.44)**2)*sat(-z*3))
 sculpt('Deep barrel chest',[
  (.551,.34,.361,-.063),(.66,.727,.532,-.071),(.977,.974,.742,-.032),
  (1.379,1.034,.826,.024),(1.71,.972,.771,.014),(1.962,.851,.686,-.016),
  (2.24,.621,.583,-.021),(2.37,.418,.441,-.019)
 ],hair,body,tint=piebald,sides=40,steps=4)
 # A soft folded scarf with an old, hand-cast cowbell.
 teal=material('Petrol bandana',(.007,.146,.162),.69)
 light=material('Sea silk',(.045,.624,.558),.48)
 sculpt('Kerchief',[(1.885,.699,.696,.068),(2.028,1.011,.833,.073),(2.211,.971,.798,.039),(2.336,.668,.64,.017)],teal,body,sides=32)
 ring('Seam',(0,2.045,.074),1.016,.033,light,body,oval=.821)
 line('Loop strap',[(0,2.158,.678),(0,2.049,.954),(0,1.962,.928)],.069,c['hide'],body)
 bell=group('Bell',(0,1.976,.938),body)
 ring('Clasp',(0,1.918,.936),.121,.036,brass,bell,front=True,sides=16)
 sculpt('Cowbell',[(1.463,.291,.207,.949),(1.534,.301,.222,.949),(1.639,.245,.178,.949),(1.801,.192,.154,.949),(1.854,.111,.102,.949)],brass,bell,sides=20,power=3.5)
 ring('Bell rim',(0,1.49,.949),.302,.032,c['trim'],bell,oval=.706,sides=16)
 oval('Clapper',(0,1.441,.949),(.089,.097,.079),dark,bell)
 head=group('Head',(0,2.391,.042),body)
 def markings(x,y,z):
  col=gradient(copper,honey,(y-2.063)*.618+z*.31)
  stripe=abs(x-.108*sin(6*y))+gauss((y-3.2)/.147)*.068
  col=gradient(col,milk,(.305-stripe-gauss((y-2.938)/.344)*.197)*12*sat(z*2.4))
  return gradient(col,(.39,.094,.021),gauss((x+.5)/.372)*gauss((y-2.846)/.395)*sat(z*2))
 skull=sculpt('Round cheeked head',[
  (2.011,.396,.446,.134),(2.141,.828,.69,.139),(2.409,1.089,.829,.111),
  (2.679,1.19,.897,.084),(3.041,1.16,.79,.019),(3.461,1.026,.753,.011),
  (3.698,.74,.57,-.021),(3.819,.308,.283,-.028),(3.848,.028,.02,-.03)
 ],hair,head,tint=markings,sides=44,steps=4,relief=lambda x,y:.183*gauss((abs(x)-.784)/.324)*gauss((y-2.669)/.292))
 muzzle=painted_material('Velour nose',.55)
 snout=sculpt('Broad soft muzzle',[
  (1.978,.145,.102,.781),(2.023,.528,.416,.817),(2.144,.799,.526,.818),
  (2.387,.883,.614,.841),(2.593,.81,.55,.826),(2.733,.519,.391,.759),(2.775,.14,.152,.731)
 ],muzzle,head,tint=lambda x,y,z:gradient((.541,.179,.084),(.991,.565,.353),(y-1.99)*1.38+z*.204),
  sides=40,steps=4,power=2.496,relief=lambda x,y:-.103*gauss((abs(x)-.378)/.169)*gauss((y-2.481)/.094))
 smile=[]
 for i in range(19):
  t=(i-9)/9;x=.651*t;h=2.176+.071*t*t+.069*t
  smile.append((x,h,snout(x,h)+.016))
 trail('Crooked grin',smile,[.004+.022*sin(i*pi/18) for i in range(19)],c['lip'],head,n=9,steps=1)
 for s,label in SIDES:
  arm=group('Arm'+label,(s*.865,1.788,.011),body)
  trail('Bent foreleg',[(s*.754,1.827,-.016),(s*1.052,1.708,.133),(s*1.197,1.428,.357),
        (s*1.053,1.297,.67),(s*.892,1.24,.825)],[.241,.331,.268,.226,.185],hair,arm,n=16,
        tint=lambda t,a:gradient(copper,honey,.5+.36*sin(a)-.38*t))
  for i in (-1,1):
   oval('Split forehoof',(s*(.831+i*.117),1.214,.956-i*.035),(.133,.22,.207),hoof,arm,.091*s)
  leg=group('Leg'+label,(s*.565,.991,0),root)
  sculpt('Stocky hind leg',[
    (.181,.216,.207,.036,s*.61),(.356,.249,.278,.029,s*.627),
    (.597,.331,.329,.011,s*.616),(.848,.394,.427,-.028,s*.578),
    (1.112,.294,.276,.021,s*.497)
   ],hair,leg,tint=lambda x,y,z:gradient(milk,copper,(y-.428)*5),sides=20)
  for i in (-1,1):
   o=oval('Hind hoof',(s*(.606+i*.157),.193,.139),(.176,.226,.35),hoof,leg,.067*i*s)
   o.rotation_euler.z=.079*i*s
  # Wide ears hang below the horn line.
  ear=group('Ear'+label,(s*.986,3.06,-.006),head)
  path=[(s*.831,3.148,.016),(s*1.176,3.156,.04),(s*1.51,3.079,.093),(s*1.702,2.95,.084),(s*1.853,2.756,.056)]
  trail('Droopy ear',path,[.116,.252,.257,.179,.011],hair,ear,flat=.581,n=16,
        tint=lambda t,a:gradient(honey,copper,t))
  trail('Inner ear',[(x,y-.021,z+.096) for x,y,z in path[1:4]]+[(s*1.757,2.882,.163)],
        [.028,.156,.112,.01],pink,ear,flat=.37)
  horn=[(s*.721,3.44,-.087),(s*1.028,3.561,-.102),(s*1.238,3.707,-.083),
        (s*1.293,3.91,.053),(s*1.219,4.074,.188)]
  trail('Horn',horn,[.238,.238,.198,.108,.005],c['horn'],head,n=20,steps=5,
        tint=lambda t,a:gradient((.187,.074,.025),(.952,.808,.516),t*1.43))
  make_eyes(head,c,s,label,(s*.478,2.969,.805),.312,look=-.171,iris=(.424,.171,.027),
            ratio=.717,aspect=1.075,lid=(caramel,.35 if s<0 else .068),close_on=skull)
  h=3.442 if s<0 else 3.404
  trail('Brow',[(s*.213,h-.061,.752),(s*.434,h,.778),(s*.635,h+.011,.693),(s*.824,h-.087,.536)],
        [.038,.064,.06,.009],dark,head,flat=.651)
  x=s*.378;y=2.481
  curvepatch('Nostril',snout,head,dark,y,lambda t:.063*sqrt(1-t*t)-.052*s*t,
             lambda t:-.064*sqrt(1-t*t)-.052*s*t,.108,x0=x,samples=16,rows=4)
  for j in range(3):
   x=s*(.535+.078*j);y=2.365+.046*(j%2)
   oval('Freckles',(x,y,snout(x,y)+.006),(.029,.026,.021),pink,head,detail=10)
  for i in range(3):
   trail('Tuft of cheek fur',[(s*.971,2.829-.141*i,.096),(s*1.138,2.723-.164*i,.156),
    (s*(1.349-i*.055),2.63-.21*i,.161)],[.148,.171,.006],caramel,head)
 # A lifted central cowlick, irregular tufts and a blade of grass.
 for j in range(6):
  x=-.636+j*.245;z=.355-.163*abs(x)
  trail('Forelock',[(x-.076,3.63,z),(x+.006,3.838+.051*cos(j*2),z+.081),
    (x+.116,3.773,z+.209),(x+.182,3.591+.084*sin(j*3),z+.413)],
    [.174,.198,.165,.006],caramel if j%3 else chestnut,head,n=13,flat=.65)
 trail('Cowlick',[(-.171,3.692,.163),(-.189,3.957,.169),(-.018,4.092,.308),(.162,4.018,.398)],
         [.199,.171,.082,.008],caramel,head,n=14)
 blade=material('Meadow',(.16,.419,.034),.64)
 stalk=group('Stalk',(.559,2.281,1.29),head)
 line('Hay stem',[(.509,2.268,1.332),(.822,2.359,1.39),(1.11,2.437,1.357),(1.356,2.43,1.33)],.015,blade,stalk)
 trail('Hay blade',[(.907,2.38,1.37),(1.096,2.502,1.326),(1.326,2.481,1.316),(1.475,2.37,1.308)],
  [.013,.066,.046,.003],blade,stalk,n=8,flat=.191)
 tail=group('Tail',(0,1.276,-.71),body)
 trail('Switch',[(0,1.276,-.69),(-.481,1.136,-.91),(-1.04,.748,-.78),(-1.285,.823,-.71)], [.086,.064,.041,.061],chestnut,tail)
 trail('Brush',[(-1.266,.806,-.717),(-1.42,.928,-.68),(-1.53,1.175,-.655)],[.061,.14,.005],dark,tail)


def frog(root,body,c):
 # A rain frog with a marbled turquoise back and a very low centre of mass.
 sea=(.018,.365,.254);lime=(.789,.803,.078);sun=(1.,.477,.034);cream=(1.,.761,.282)
 bodyMat=painted_material('Rainfrog_Satin',.43)
 dark=material('Emerald skin',(.006,.135,.121),.37)
 c['eyeRing']=dark
 cheeks=material('Peach',(.989,.246,.072),.51)
 pad=material('Amber grip',(.985,.417,.048),.39)
 def skin(x,y,z):
  v=gradient(sea,lime,(z+.447)/.984)
  a=(x/1.255)**2+((y-1.44)/1.24)**2
  v=gradient(v,sun,(1.18-a)*3.7*sat((z-.43)*3))
  v=gradient(v,cream,(.93-a)*1.52*sat((z-.32)*3))
  if z<-.28:
   # Broad parallel bands track the curve of the spine as it rounds the hips.
   band=.433+.251*cos((y-1.303)*2.128)
   v=gradient(v,(.045,.538,.369),gauss((abs(x)-band)/.293)*sat((-z-.244)*2))
   v=gradient(v,(.011,.275,.234),gauss(x/.224)*sat((-z-.244)*2))
  return v
 torso=sculpt('Singing belly',[
  (.27,.18,.24,.01),(.32,.65,.64,.024),(.47,1.13,.983,.089),
  (.82,1.526,1.26,.17),(1.27,1.71,1.37,.238),(1.62,1.69,1.34,.231),
  (1.98,1.49,1.126,.17),(2.28,1.18,.87,.065),(2.51,.926,.643,.021),
  (2.69,.72,.568,.065),(2.82,.28,.27,.077)
 ],bodyMat,body,tint=skin,sides=64,steps=5,relief=lambda x,y:-.069*gauss(x/.163)*gauss((y-1.169)/.071))
 head=group('Head',(0,2.47,.095),body)
 def faceTint(x,y,z):
  a=gradient(lime,sea,(y-2.63)*1.4-z*.13)
  a=gradient(a,(.918,.955,.373),gauss((y-2.83)/.278)*sat(z*1.8))
  return gradient(a,cream,sat((2.705-y)*4)*sat((z-.15)*4))
 face=sculpt('Wide smiling face',[
  (2.396,.436,.511,.183),(2.52,.89,.737,.188),(2.76,1.114,.866,.183),
  (2.96,1.15,.853,.155),(3.13,1.071,.813,.113),(3.32,.945,.695,.062),
  (3.479,.67,.548,.03),(3.53,.224,.26,.007),(3.545,.026,.033,-.01)
 ],bodyMat,head,tint=faceTint,sides=48,steps=4,power=2.32,
 relief=lambda x,y:.102*gauss((abs(x)-.767)/.28)*gauss((y-2.861)/.29))
 laughing_mouth(head,c,face,2.845,.775,.121,.419)
 for s,label in SIDES:
  # The orbital mound wraps around the back of the eye and meets the cranium.
  ridge=sculpt('Eye ridge',[
   (3.05,.31,.36,.25,s*.62),(3.37,.51,.522,.25,s*.624),
   (3.641,.437,.417,.258,s*.633),(3.846,.228,.251,.248,s*.65),
   (3.899,.04,.08,.251,s*.661)
  ],bodyMat,head,tint=lambda x,y,z:gradient(sea,(.269,.758,.226),sat(z+.36*y-1.11)),sides=24)
  make_eyes(head,c,s,label,(s*.619,3.415,.684),.397,ratio=.787,look=-.108*s,iris=(.118,.419,.131),aspect=.998,close_on=lambda x,h:max(face(x,h),ridge(x,h)))
  x=s*.154;y=3.096
  oval('Breathing slit',(x,y,face(x,y)+.004),(.036,.021,.02),dark,head,s*.32,12)
  def ovalPatch(cx,cy,w,h,mat):
   cap=lambda t:h*sqrt(max(0,1-t*t))
   curvepatch('Cheek markings',face,head,mat,cy,cap,lambda t:-cap(t),w,x0=cx,bias=.019,swell=.007,samples=14,rows=3)
  ovalPatch(s*.894,2.912,.131,.078,cheeks)
  for j in range(3):
   x=s*(.78+.079*j);y=2.81-(j%2)*.042
   ovalPatch(x,y,.024,.023,dark)
  for j in range(4):
   t=j/3;px=s*(1.29-.312*t);py=1.869+.414*t;r=.062-.017*t
   cap=lambda v:r*sqrt(max(0,1-v*v))
   curvepatch('Dew freckles',torso,body,dark,py,cap,lambda v:-cap(v),r,x0=px,bias=.014,swell=.01,samples=10,rows=4)
  arm=group('Arm'+label,(s*1.215,2.243,.25),body)
  # Skinny folded elbows hang outside the belly, finger pads face the camera.
  path=[(s*.927,2.227,.175),(s*1.139,2.199,.284),(s*1.486,2.022,.387),(s*1.765,1.682,.575),
        (s*1.797,1.432,.688),(s*1.51,1.355,1.058),(s*1.145,1.503,1.292)]
  trail('Slender arm',path,[.127,.18,.172,.133,.157,.156,.115],bodyMat,arm,n=18,steps=4,
        tint=lambda t,a:gradient(sea,lime,t+.115*sin(a)))
  x=s*.997;y=1.495;z=torso(x,y)+.135
  palm=oval('Padded palm',(x,y,z),(.249,.188,.129),bodyMat,arm,.095*s)
  palm.rotation_euler.z=s*.52
  paint_vertices(palm,bodyMat,[lime for v in palm.data.vertices])
  for j,(px,py) in enumerate([(.827,1.777),(.592,1.571),(.599,1.355),(.754,1.195)]):
   end=(s*px,py,torso(s*px,py)+.085)
   mx=(1.022+px)*.5;my=1.491+(py-1.493)*.67
   tip=(s*mx,my,torso(s*mx,my)+.14)
   trail('Splayed finger',[(x,1.497+(py-1.49)*.22,z+.016),tip,end],[.086,.066,.05],bodyMat,arm,
         n=10,tint=lambda t,a:gradient(lime,(.938,.571,.093),t))
   oval('Round pads',end,(.09,.084,.063),pad,arm,0,12)
  leg=group('Leg'+label,(s*1.091,.91,-.14),root)
  # Folded thighs and short forefeet read as an amphibian in profile.
  haunch=ell('Folded haunch',(s*1.248,.763,-.061),(.594,.634,.76),bodyMat,leg,22,14)
  paint_vertices(haunch,bodyMat,[gradient(sea,lime,-v.co.y+.28) for v in haunch.data.vertices])
  trail('Ankle',[(s*1.374,.785,.272),(s*1.336,.435,-.135),(s*1.023,.214,.174),(s*1.006,.164,.618)],
   [.343,.295,.209,.155],bodyMat,leg,n=16,tint=lambda t,a:gradient(sea,lime,t))
  for j in range(3):
   u=j-1
   end=(s*(1.02+.35*u),.099,1.227-.121*u*u)
   trail('Wide web toe',[(s*1.018,.156,.471),(s*(1.022+.206*u),.131,.891),end],
    [.143,.111,.073],bodyMat,leg,n=10,tint=lambda t,a:gradient(lime,(1,.582,.06),t))
   oval('Toe pads',end,(.152,.095,.171),pad,leg,detail=12)


def courier(root,body,c):
 rust=(.602,.111,.026);orange=(.995,.354,.035);apricot=(1,.663,.201);vanilla=(1,.823,.527)
 velvet=painted_material('Fur_Apricot',.81)
 rose=material('Fur_Ear',(.649,.157,.127),.77)
 bun=material('Fur_Biscuit',(.947,.567,.16),.77)
 shoe=material('Fur_Coffee',(.224,.056,.027),.76)
 ivory=material('Fur_Cream',vanilla,.8)
 brow=material('Brow',(.106,.021,.013),.67)
 nose=material('Nose',(.038,.012,.015),.304)
 plum=material('Scarf',(.696,.026,.049),.53)
 coral=material('Scarf seam',(.988,.192,.034),.49)
 def fur(x,y,z):
  col=gradient(rust,orange,z+.41)
  bib=1-(x/.636)**2-((y-1.518)/.744)**2
  return gradient(col,vanilla,bib*2.32*sat(z*4))
 sculpt('Round courser',[
  (.442,.285,.346,-.198),(.539,.703,.614,-.119),(.93,.948,.795,-.079),
  (1.278,1.018,.832,-.044),(1.661,.917,.74,-.039),
  (1.993,.709,.569,-.008),(2.21,.564,.518,.057),(2.469,.427,.454,.058)
 ],velvet,body,tint=fur,sides=40,steps=4)
 head=group('Head',(0,2.331,.126),body)
 def tint(x,y,z):
  col=gradient(rust,orange,(z+.51)*.994)
  v=gauss((abs(x)-.658)/.422)*gauss((y-2.612)/.307)*sat((z+.27)*2.05)
  col=gradient(col,apricot,1.21*v)
  h=2.767-.126*cos(x*4.2)-.229*abs(x)
  return gradient(col,vanilla,(h-y)*7.3*sat(z*3))
 def cheeks(x,y):
  return .254*gauss((abs(x)-.758)/.351)*gauss((y-2.672)/.309)+.138*gauss(x/.381)*gauss((y-2.707)/.26)
 face=sculpt('Puffed cheeks',[
  (2.171,.183,.211,.212),(2.26,.542,.431,.19),(2.352,.865,.583,.189),
  (2.541,1.101,.725,.183),(2.721,1.116,.749,.176),(2.926,.954,.716,.143),
  (3.17,.824,.683,.121),(3.337,.654,.538,.042),(3.46,.362,.344,.061),
  (3.513,.036,.056,.04)
 ],velvet,head,tint=tint,relief=cheeks,sides=46,steps=4,power=2.26)
 laughing_mouth(head,c,face,2.538,.409,.111,.181)
 oval('Snub nose',(0,2.793,1.104),(.211,.134,.132),nose,head,detail=22)
 oval('Nose highlight',(-.065,2.872,1.197),(.048,.023,.018),c['white'],head,detail=12)
 tail=group('Tail',(0,.791,-.456),root)
 trail('Counterbalance',[(0,.871,-.393),(-.128,.678,-.833),(-.497,.352,-1.292),
       (-1.119,.254,-1.561),(-1.783,.359,-1.505),(-2.314,.702,-1.214),(-2.523,1.008,-.868)],
       [.43,.491,.322,.249,.167,.111,.011],velvet,tail,n=18,steps=5,
       tint=lambda t,a:gradient(gradient(rust,orange,.39+.49*cos(a)),vanilla,(t-.702)*5))
 scarf=group('Sash',(-.523,2.18,-.188),body)
 ring('Neck wrap',(0,2.127,.034),.648,.157,plum,body,oval=.893)
 ring('Piping',(0,2.081,.034),.778,.033,coral,body,oval=.914)
 oval('Knot',(-.629,2.119,-.078),(.22,.211,.184),plum,scarf)
 for j in range(2):
  trail('Scarf tail',[(-.611,2.141,-.123),(-1.034,2.17-j*.14,-.31),
    (-1.47,2.136-j*.211,-.449),(-1.938+.16*j,2.378-.386*j,-.532)],
    [.127,.139,.102,.009],plum if j else coral,scarf,n=10,flat=.243)
 for s,label in SIDES:
  ear=group('Ear'+label,(s*.418,3.302,.092),head)
  # The far ear tips over sideways, with a warm recessed bowl on the front.
  if s==1:
   p=[(.368,3.201,.073),(.509,3.584,.022),(.634,4.103,-.03),(.746,4.51,.026),(.779,4.716,.061)]
  else:
   p=[(-.352,3.212,.041),(-.49,3.604,.048),(-.743,4.128,-.042),(-1.019,4.328,.098),(-1.326,4.256,.219)]
  trail('Long ear',p,[.161,.253,.249,.142,.009],velvet,ear,n=18,steps=5,flat=.655,
        tint=lambda t,a:gradient(gradient(orange,rust,t),(.198,.039,.017),(t-.686)*3.6))
  q=[(x,y,z+d) for (x,y,z),d in zip(p,[.094,.14,.138,.099,.014])]
  trail('Rose bowl',q,[.037,.143,.158,.069,.002],rose,ear,n=14,steps=5,flat=.31)
  make_eyes(head,c,s,label,(s*.438,3.007,.783),.194,look=.191,aspect=1.22,ratio=.859,iris=(.33,.113,.022),close_on=face)
  trail('Little eyebrow',[(s*.299,3.295,.701),(s*.434,3.333-.029*s,.689),(s*.583,3.292-.056*s,.605)],
   [.023,.041,.009],brow,head)
  for j in range(3):
   x=s*(.616+.081*j);h=2.656+.056*(j%2)
   oval('Whisker pit',(x,h,face(x,h)),(.021,.022,.02),shoe,head,detail=10)
  leg=group('Leg'+label,(s*.672,1.082,-.162),root)
  sculpt('Powerful thigh',[
    (.209,.121,.134,-.212,s*.918),(.397,.323,.403,-.184,s*.984),
    (.811,.478,.664,.064,s*.963),(1.146,.457,.553,.165,s*.863),
    (1.412,.263,.332,.121,s*.712),(1.515,.04,.062,.102,s*.658)
   ],velvet,leg,tint=fur,sides=22)
  trail('Heel',[(s*.919,.583,-.096),(s*1.001,.272,-.437),(s*1.027,.152,.04),(s*1.044,.158,.616)],
        [.218,.189,.169,.149],shoe,leg,n=14,flat=.85)
  for j in (-1,0,1):
   trail('Long toes',[(s*1.033,.173,.351),(s*(1.064+.127*j),.146,.688),
      (s*(1.141+.178*j),.116,1.121-.115*j*j),(s*(1.176+.195*j),.109,1.217-.112*j*j)],
      [.126,.157,.091,.012],shoe,leg,n=12,flat=.892)
  arm=group('Arm'+label,(s*.69,1.849,.054),body)
  trail('Forearm',[(s*.661,1.769,.061),(s*.899,1.638,.268),(s*.955,1.379,.596),
    (s*.878,1.463,.823),(s*.774,1.513,.966)],[.183,.199,.187,.169,.129],velvet,arm,
     n=16,tint=lambda t,a:gradient(orange,rust,t))
  oval('Paw',(s*.739,1.432,.996),(.173,.174,.179),shoe,arm)
  for j in range(3):
   u=j-1
   oval('Finger',(s*(.729+u*.09),1.386-.043*u*u,1.124-.046*u*u),(.073,.102,.063),shoe,arm,.173*s)
 # The round belly pouch cradles a tiny passenger with its own head joint.
 sculpt('Belly pocket',[(.571,.136,.114,.441),(.742,.484,.354,.62),(.939,.662,.454,.648),
    (1.199,.736,.491,.677),(1.343,.74,.459,.671)],bun,body,sides=32)
 ring('Pouch lip',(0,1.352,.675),.731,.057,ivory,body,oval=.651)
 joey=group('Joey',(0,1.276,.895),body)
 oval('Passenger',(0,1.519,.893),(.403,.331,.286),bun,joey,detail=22)
 for s,label in SIDES:
  oval('Little ear',(s*.277,1.845,.861),(.092,.229,.099),bun,joey,s*.457)
  oval('Little inner ear',(s*.276,1.871,.931),(.054,.156,.034),rose,joey,s*.457)
  oval('Baby eyes',(s*.156,1.573,1.147),(.044,.063,.041),c['black'],joey,detail=12)
  oval('Shine',(s*.156-.01,1.592,1.185),(.014,.018,.011),c['glint'],joey,detail=10)
  oval('Small paws',(s*.287,1.359,1.117),(.102,.081,.101),ivory,joey,detail=12)
 oval('Snout',(0,1.463,1.149),(.163,.109,.097),ivory,joey)
 oval('Nose',(0,1.524,1.213),(.067,.042,.047),nose,joey,detail=12)


def warden(root,body,c):
 # Cloud drummer: uncovered face, swept moustache, indigo topknot and bronze drums.
 skin=painted_material('Warm terracotta',.58)
 cheek=(.691,.212,.083);tan=(.472,.149,.057)
 faceMat=material('Ochre',(.66,.214,.088),.51)
 hair=material('Fur_Indigo',(.017,.023,.058),.55)
 lock=material('Fur_Slate',(.049,.067,.115),.46)
 silk=material('Brocade',(.019,.051,.085),.65)
 red=material('Coral lacquer',(.527,.022,.019),.42,.16)
 jade=material('Kingfisher',(.018,.209,.22),.28,.38)
 steel=material('Sea steel',(.025,.075,.119),.31,.671)
 gold=c['gold'];edge=c['trim'];spark=c['spark']
 def warm(x,y,z):
  return gradient((.325,.083,.027),(.81,.344,.129),.377+.33*z+.36*gauss((y-3.58)/.52))
 sculpt('Vest',[(1.21,.633,.417,-.012),(1.55,.794,.537,.01),(1.822,.769,.546,-.01),
  (2.24,1.078,.683,.027),(2.543,1.218,.659,.031),(2.731,.947,.574,.024),
  (2.834,.59,.443,.042)],silk,body,sides=26,power=2.54)
 sculpt('Neck',[(2.396,.406,.399,.098),(2.759,.512,.486,.087),(3.193,.45,.413,.098)],skin,body,tint=warm,sides=20)
 # A crossed robe and a belt hold the thunder-god seal.
 for s,label in SIDES:
  trail('Lapel',[(s*.751,2.736,.274),(s*.593,2.585,.578),(s*.359,2.354,.733),
         (0,2.091,.718),(-s*.405,1.836,.497)],[.115,.157,.16,.151,.121],
        jade if s==1 else red,body,n=10,flat=.51)
  line('Gold piping',[(s*.65,2.686,.502),(s*.46,2.591,.67),(s*.237,2.332,.784),(0,2.193,.764)],.032,edge,body)
  for j in range(3):
   h=2.263-j*.169
   trail('Lamellar chest',[(s*.141,h-.071,.682-j*.032),(s*.578,h,.651-j*.049),
    (s*.922,h+.127,.384-j*.05)],[.026,.074,.028],gold if j%2==0 else jade,body,flat=.497)
 sculpt('Lacquer sash',[(1.428,.797,.596,.03),(1.486,.855,.647,.03),
  (1.696,.82,.621,.03),(1.726,.811,.61,.03)],red,body,sides=24)
 for y in (1.455,1.711):ring('Sash braid',(0,y,.028),.838,.024,gold,body,oval=.747)
 badge('Seal',(0,1.579,.698),.335,.302,.11,gold,body)
 badge('Jade inlay',(0,1.579,.791),.192,.19,.081,jade,body)
 badge('Storm heart',(0,1.579,.852),.078,.117,.049,spark,body)
 trail('Belt cloth',[(0,1.44,.605),(0,1.189,.695),(.067,.704,.64),(.138,.527,.47)],
       [.282,.295,.324,.291],silk,body,n=10,flat=.15)
 line('Belt trim',[(-.16,.671,.659),(.061,.549,.588),(.346,.618,.601)],.026,edge,body)
 sash=group('Sash',(-.684,1.581,-.094),body)
 for i in range(2):
  trail('Flying ribbon',[(-.66,1.558,-.157),(-1.016,1.51,-.309),
    (-1.28,1.143-i*.184,-.442),(-1.53,1.094-i*.188,-.491),(-1.963+i*.231,1.401-i*.538,-.614)],
    [.095,.135,.183,.119,.006],red if not i else jade,sash,n=10,flat=.275)
 # A floating thunder wheel with three small studded drums, visible from above.
 halo=group('Nimbus',(0,2.763,-.738),body)
 ring('Thunder wheel',(0,2.763,-.738),1.473,.091,gold,halo,front=True,sides=40)
 ring('Inner light',(0,2.763,-.719),1.381,.029,spark,halo,front=True,sides=40)
 for angle in (-1.012,1.012,pi):
  x=1.473*sin(angle);h=2.763+1.473*cos(angle)
  oval('Drum',(x,h,-.752),(.417,.417,.317),red,halo)
  for k in (-1,1):
   z=-.752+k*.194
   oval('Skin',(x,h,z),(.344,.344,.134),steel,halo)
   ring('Drum edge',(x,h,z+.023*k),.358,.054,gold,halo,front=True,sides=16)
   badge('Rune',(x,h,z+.139*k),.102,.177,.052,spark,halo)
   for j in range(6):
    a=tau*j/6
    oval('Rivet',(x+.262*cos(a),h+.262*sin(a),z+.094*k),(.034,.034,.038),edge,halo,detail=8)
 head=group('Head',(0,2.942,.059),body)
 def cheekbone(x,h):
  return .118*gauss((abs(x)-.511)/.26)*gauss((h-3.276)/.192)-.075*gauss((abs(x)-.301)/.185)*gauss((h-3.535)/.125)+.081*gauss(x/.303)*gauss((h-3.153)/.152)
 face=sculpt('Laughing guardian',[
  (2.617,.248,.31,.152),(2.751,.562,.481,.153),(2.952,.751,.584,.139),
  (3.181,.797,.617,.11),(3.354,.811,.626,.09),(3.584,.771,.623,.085),
  (3.874,.751,.574,.066),(4.046,.573,.431,.064),(4.133,.158,.185,.016)
 ],skin,head,tint=warm,sides=44,steps=4,power=2.651,relief=cheekbone)
 # Crown, temple locks and a tied brush of hair.
 sculpt('Hair cap',[(3.476,.749,.539,-.077),(3.774,.802,.597,-.061),(3.924,.781,.683,-.021),
  (4.151,.616,.594,-.038),(4.269,.33,.352,-.019),(4.292,.064,.068,-.045)],hair,head,sides=28)
 oval('Nape',(0,3.418,-.434),(.608,.532,.27),hair,head,detail=20)
 for i in range(5):
  x=.18*(i-2)
  trail('Swept hair',[(x,3.919,-.42),(x*1.32,3.601,-.57+.603*x*x),
        (x*1.24,3.244,-.621+.69*x*x),(x*.813,3.011,-.54+.69*x*x)],
        [.115,.123,.131,.016],lock if i%2 else hair,head,n=9,flat=.86)
 crest=group('Crest',(0,4.186,-.03),head)
 ring('Hair tie',(0,4.284,-.03),.298,.073,red,crest,sides=22)
 ring('Gold thread',(0,4.316,-.022),.304,.022,edge,crest,sides=22)
 for i in range(5):
  x=(i-2)*.088
  trail('Topknot',[(x,4.258,-.041),(x*1.076,4.478,-.088),(x*1.32+.099,4.678,-.23),
    (x*1.337+.209,4.727+.053*sin(i),-.437),(x*1.285+.289,4.412+.13*cos(i),-.681-.05*sin(i))], [.076,.147,.154,.109,.013],
    hair if i%2 else lock,crest,n=12)
 for s,label in SIDES:
  trail('Widows peak',[(0,3.855,.591),(s*.329,3.988,.573),(s*.589,3.968,.401),
    (s*.751,3.828,.165),(s*.852,3.993,-.061)],[.012,.132,.16,.135,.013],hair,head)
  oval('Ear',(s*.777,3.381,.028),(.188,.307,.177),faceMat,head,s*.23)
  oval('Outer ear',(s*.852,3.374,.181),(.076,.148,.032),c['hide'],head,s*.146,12)
  ring('Ear hoop',(s*.883,3.09,.114),.151,.04,edge,head,front=True,sides=18)
  trail('Sideburn',[(s*.698,3.791,.261),(s*.762,3.429,.215),(s*.73,3.131,.176),
    (s*.986,2.966,.01)],[.084,.088,.157,.007],hair,head)
  trail('Mandible beard',[(s*.751,3.194,.304),(s*.645,2.982,.408),
    (s*.38,2.737,.55),(s*.292,2.587,.438)],[.04,.111,.145,.013],hair,head)
  # The raised brow and sloping eyelids produce an asymmetrical grin.
  make_eyes(head,c,s,label,(s*.322,3.538,.651),.196,iris=(.031,.391,.502),ratio=.697,
    look=-.095*s,aspect=.819,lid=(faceMat,.378 if s==1 else .13),close_on=face)
  rise=.113 if s==1 else .036
  trail('Heavy expressive brows',[(s*.062,3.598,.757),(s*.168,3.656,.778),(s*.447,3.713+rise,.681),
        (s*.604,3.741+rise,.541),(s*.762,3.731+rise,.361)],
        [.018,.081,.096,.078,.009],hair,head,flat=.752)
  points=[]
  for x,h in [(.478,3.352),(.631,3.401),(.586,3.32),(.681,3.331),(.539,3.193)]:
   points.append((s*x,h,face(s*x,h)+.019))
  trail('Thunder mark',points,[.002,.027,.024,.021,.001],jade,head,n=7,steps=2)
 # Broad nose, dimpled cheeks, a toothy smile and forked whiskers.
 sculpt('Nose',[(3.214,.078,.075,.794),(3.275,.208,.149,.837),(3.339,.179,.141,.838),
    (3.482,.102,.075,.724),(3.712,.048,.03,.648)],skin,head,tint=warm,sides=22)
 smiling=lambda t:.053*t*t+.044*t+.022
 lower=lambda t:smiling(t)-.157*max(0,1-t*t)**.668
 curvepatch('Smile shade',face,head,c['lip'],3.069,smiling,lower,.475,bias=.029)
 curvepatch('Toothy smirk',face,head,c['white'],3.069,lambda t:smiling(t*.9)-.017,
            lambda t:smiling(t*.9)-.017-.073*sqrt(1-t*t),.427,bias=.052)
 for s,label in SIDES:
  oval('Ala',(s*.171,3.283,.788),(.097,.068,.087),faceMat,head)
  oval('Nostril',(s*.142,3.241,.844),(.042,.021,.023),c['hide'],head)
  trail('Whisker',[(s*.018,3.183,.839),(s*.238,3.19,.848),(s*.47,3.201,.787),
         (s*.726,3.242,.695),(s*.922,3.339,.593)],[.05,.079,.082,.054,.006],hair,head,n=14)
  for j in range(2):
   x=(.068+.177*j)*s
   trail('Beard',[(x,2.89,.681),(x*1.03,2.791,.713),(x*.873,2.674,.726),
      (x*.711,2.443+j*.127,.664)],[.041,.133,.125,.006],lock if j==0 else hair,head,n=12)
  leg=group('Leg'+label,(s*.479,1.274,-.092),root)
  sculpt('Wide trousers',[(.495,.246,.253,.061,s*.649),(.831,.397,.379,.06,s*.583),
    (1.114,.42,.451,.019,s*.52),(1.471,.351,.41,-.034,s*.43)],silk,leg,sides=18)
  sculpt('Greave',[(.162,.239,.271,.051,s*.651),(.426,.28,.286,.066,s*.628),
    (.712,.343,.344,.083,s*.632),(.835,.291,.325,.098,s*.597)],steel,leg,sides=16)
  ring('Binding',(s*.625,.736,.086),.33,.043,gold,leg,sides=16)
  badge('Knee guard',(s*.611,.747,.406),.178,.255,.084,jade,leg)
  box('Leather sole',(s*.653,.1,.177),(.654,.194,.942),c['ink'],leg,.083)
  oval('Boot',(s*.649,.226,.253),(.346,.217,.502),steel,leg)
  trail('Boot tip',[(s*.619,.219,.553),(s*.68,.238,.698),(s*.735,.343,.75)],
     [.147,.103,.02],gold,leg,flat=.774)
  arm=group('Arm'+label,(s*1.034,2.491,-.003),body)
  rise=.329 if s==1 else 0
  trail('Bicep',[(s*.973,2.499,0),(s*1.243,2.351,.069),(s*1.331,2.023,.16),
    (s*1.36,1.814,.273)],[.307,.426,.356,.269],skin,arm,n=18,tint=lambda t,a:gradient(tan,cheek,.57+.421*sin(a)))
  for i in range(3):
   h=2.329+i*.187;x=s*(1.324-.086*i)
   sculpt('Shoulder shell',[(h-.072,.492-i*.033,.509,.041,x),
       (h+.044,.466-i*.039,.473,.036,x),(h+.21,.263,.385,.032,x)],
       steel if i!=1 else jade,arm,sides=16,steps=2)
   ring('Shoulder edge',(x,h-.069,.04),.489-i*.033,.038,edge if i==2 else gold,arm,sides=16)
  badge('Lion guard',(s*1.255,2.544,.538),.245,.276,.165,gold,arm)
  badge('Glazed boss',(s*1.255,2.544,.661),.127,.163,.09,jade,arm)
  wrist=(1.214*s,1.467+rise,.78+rise*.62)
  path=[(s*1.334,1.924,.141),(s*1.391,1.735+rise*.33,.464),wrist]
  trail('Bracer',path,[.277,.357,.281],steel,arm,n=16)
  for i in (1,2):
   point=Vector(path[i]);dir=(point-Vector(path[i-1])).normalized()
   trail('Brass cuff',[point-dir*.053,point,point+dir*.047],[.358,.379,.351] if i==1 else [.29,.319,.292],gold,arm,n=14,steps=2)
  x,y,z=wrist;x-=.07*s;y-=.088;z+=.154
  oval('Knuckles',(x,y,z),(.343,.326,.296),faceMat,arm)
  for k in range(4):
   x0=x+s*(k-1.5)*.139
   oval('Curled fingers',(x0,y-.061+.024*k,z+.182-.024*(k-1.5)**2),
     (.099,.179,.129),faceMat,arm,s*.044,12)
  oval('Thumb',(x-s*.222,y+.129,z+.19),(.114,.193,.144),faceMat,arm,s*.841)


def make(style):
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.object.select_all(action='SELECT')
 bpy.ops.object.delete(use_global=False)
 root=group('HeroRoot');body=group('Body',(0,1.54,0),root)
 c=palette()
 c.update({
  'horn':painted_material('Horn',.45),
  'mouth':painted_material('Mouth glaze',.55),'irisPaint':painted_material('Iris stripes',.24),
  'lip':material('Lip crease',(.096,.017,.02),.59),
  'tongue':material('Tongue',(.919,.104,.165),.39),
  'glint':material('Eye gleam',(1,.989,.86),.13,0,.68)
 })
 (calf,frog,courier,warden)[style](root,body,c)
 # Keep each articulation separate, collapsing pieces that share its material.
 for parent in [o for o in bpy.context.scene.objects if o.type=='EMPTY']:
  groups={}
  for o in list(parent.children):
   if o.type=='MESH':groups.setdefault(o.active_material.name,[]).append(o)
  for mat,objects in groups.items():
   if len(objects)<2:continue
   bpy.ops.object.select_all(action='DESELECT')
   for o in objects:o.select_set(True)
   bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
   bpy.context.object.name=parent.name+'_'+mat
 name=NAMES[style]
 bpy.ops.wm.save_as_mainfile(filepath=str(MASTER/(name+'.blend')))
 bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_yup=True,
  export_animations=False,export_cameras=False,export_lights=False,export_texcoords=False)
 print('EXPORTED',name,(OUT/(name+'.glb')).stat().st_size)

parser=argparse.ArgumentParser()
parser.add_argument('--hero',choices=NAMES)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
for i in (range(4) if not args.hero else [NAMES.index(args.hero)]):make(i)

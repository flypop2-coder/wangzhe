"""Reimport actual modular exports, inspect geometry/textures, render a contact sheet."""
import bpy, json, struct, math
from pathlib import Path
from mathutils import Matrix

root = Path(__file__).resolve().parents[2]
out = root/'output/arena-paths-055'; out.mkdir(parents=True,exist_ok=True)
scene = bpy.context.scene
for obj in scene.objects:
    if obj.type == 'MESH': obj.hide_render = True
positions = {'road-a':(-6,0,0),'road-b':(6,0,0),'road-junction':(0,10,0),
             'wall-module':(0,-8,0),'wall-pillar':(8,-8,0)}
report=[]
for name, display in positions.items():
    path = root/'android/app/src/main/assets/arena'/(name+'.glb')
    data=path.read_bytes(); size=struct.unpack_from('<I',data,12)[0]
    gltf=json.loads(data[20:20+size]); assert len(gltf['meshes'])==1,name
    assert all(m.get('alphaMode','OPAQUE')=='OPAQUE' for m in gltf['materials']),name
    if name != 'wall-pillar':
        assert gltf.get('images') and all('bufferView' in i and 'uri' not in i for i in gltf['images']),name
    if name.startswith('road-'): assert len(gltf['meshes'][0]['primitives'])==1,name
    bpy.ops.object.select_all(action='DESELECT'); bpy.ops.import_scene.gltf(filepath=str(path))
    meshes=[o for o in bpy.context.selected_objects if o.type=='MESH']; assert len(meshes)==1,name
    obj=meshes[0]; points=[obj.matrix_world@v.co for v in obj.data.vertices]
    low=[min(p[i] for p in points) for i in range(3)]; high=[max(p[i] for p in points) for i in range(3)]
    assert abs(low[2])<.002,(name,low)
    if name in ('road-a','road-b'): assert high[0]<4.15 and high[1]<1.95 and high[2]<.24
    if name=='road-junction': assert high[0]<4.21 and high[1]<4.21 and high[2]<.24
    if name=='wall-module': assert high[0]<2.201 and high[1]<4.001 and high[2]<2.39
    if name=='wall-pillar': assert max(math.hypot(p.x,p.y) for p in points)<1.51 and high[2]<3.35
    obj.matrix_world=Matrix.Translation(display)@obj.matrix_world
    report.append({'asset':name,'bounds_blender':[low,high],'materials':len(gltf['materials']),
                   'primitives':len(gltf['meshes'][0]['primitives']),'embedded_images':len(gltf.get('images',[]))})
scene.render.filepath=str(out/'architecture-glb-roundtrip.png'); bpy.ops.render.render(write_still=True)
(out/'glb-verification.json').write_text(json.dumps(report,indent=2))
print('PASS: five actual GLBs reimported, dimension-checked, textured, opaque and rendered')

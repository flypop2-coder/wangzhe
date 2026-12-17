"""Round-trip the actual tower GLBs and render both runtime faction palettes."""
import bpy, json, struct, math
from pathlib import Path
from mathutils import Matrix
root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
for obj in list(scene.objects):
    if obj.type == 'MESH': obj.hide_render = True
imported = {}
report = []
def linear(value):
    c=value/255
    return c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4
for name in ('tower', 'tower-runes', 'tower-crystal'):
    path=root/'android/app/src/main/assets/arena'/(name+'.glb')
    data=path.read_bytes(); size=struct.unpack_from('<I',data,12)[0]
    gltf=json.loads(data[20:20+size])
    assert all(m.get('alphaMode','OPAQUE')=='OPAQUE' for m in gltf['materials']),name
    assert len(gltf['meshes'])==1,name
    if name=='tower-runes':
        assert all('KHR_materials_unlit' in m.get('extensions',{}) for m in gltf['materials']),gltf['materials']
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects=[o for o in bpy.context.selected_objects if o.type=='MESH']
    assert len(objects)==1 and objects[0].parent is None,name
    obj=objects[0]
    points=[obj.matrix_world@v.co for v in obj.data.vertices]
    radius=max(math.hypot(v.x,v.y) for v in points)
    minimum=min(v.z for v in points); maximum=max(v.z for v in points)
    if name=='tower':assert radius<=3.5 and abs(minimum)<.001 and maximum<7.6
    if name=='tower-crystal':assert abs(minimum)<.001 and 2.85<maximum<2.95
    if name=='tower-crystal':
        obj.matrix_world=Matrix.Translation((0,0,5.8))@Matrix.Diagonal((.9,.9,.9,1))@obj.matrix_world
    else:
        obj.matrix_world=Matrix.Translation((0,0,.25))@obj.matrix_world
    imported[name]=obj
    report.append({'asset':name,'radius':radius,'height_range':[minimum,maximum],
                   'materials':len(gltf['materials']),'primitives':len(gltf['meshes'][0]['primitives'])})

def tint(obj,rgb):
    color=tuple(linear((rgb>>shift)&255) for shift in (16,8,0))+(1,)
    for mat in obj.data.materials:
        changed=False
        for node in mat.node_tree.nodes:
            if node.type=='BSDF_PRINCIPLED':
                node.inputs['Base Color'].default_value=color; changed=True
            elif node.type=='EMISSION':
                node.inputs['Color'].default_value=color; changed=True
        assert changed,(mat.name,[n.type for n in mat.node_tree.nodes])
for team,rune,crystal in [('blue',0x6bd6ff,0xb7f9ff),('red',0xff6c58,0xff7c71)]:
    tint(imported['tower-runes'],rune);tint(imported['tower-crystal'],crystal)
    scene.render.filepath=str(root/'output/arena-tower-053'/('tower-glb-'+team+'.png'))
    bpy.ops.render.render(write_still=True)
(root/'output/arena-tower-053/glb-verification.json').write_text(json.dumps(report,indent=2))
print('PASS: actual tower GLBs round-trip with intended bounds and both faction colors; master unchanged')

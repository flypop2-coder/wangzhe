"""Shade/bind existing Blender UI-authored historical assets for export.

No character surface or prop topology is created here. Crown and scroll parts
must already exist in the corresponding master after graphical modeling.
"""
import bpy, sys
from pathlib import Path
from mathutils import Matrix, Vector
root=Path(__file__).resolve().parents[2]
name=sys.argv[sys.argv.index('--')+1]
scene=bpy.context.scene; scene.frame_set(90)
rig=bpy.data.objects[name+'.Rig']

def material(label,color,metal,rough):
    mat=bpy.data.materials.get(label) or bpy.data.materials.new(label)
    mat.use_nodes=True; shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    mat.diffuse_color=(*color,1)
    return mat

gold=material('Historical.AntiqueGold',(.65,.37,.095),.8,.34)
lacquer=material('Historical.BlackLacquer',(.008,.012,.016),.12,.68)
lacquer.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.18
jade=material('Historical.Jade',(.025,.25,.16),.18,.26)
paper=material('Historical.ScrollPaper',(.83,.74,.51),0,.82)
wood=material('Historical.ScrollWood',(.045,.017,.008),.02,.65)

def attach(old,label,mat,bone,placement=None):
    obj=bpy.data.objects.get(label) or bpy.data.objects.get(old)
    if obj is None: raise RuntimeError('Missing Blender-authored part: '+label)
    if obj.name == label: return obj
    obj.name=label
    world=obj.matrix_world.copy() if placement is None else placement@obj.matrix_world
    obj.parent=rig; obj.parent_type='BONE'; obj.parent_bone=bone
    bpy.context.view_layer.update(); obj.matrix_world=world
    obj.data.materials.clear();obj.data.materials.append(mat)
    obj['mesh_source']='Blender graphical Edit Mode, 2026-09-09'
    return obj

if name=='qinshihuang':
    attach('Cube','QinCrown.Cap',lacquer,'head')
    board=attach('Cube.001','QinCrown.Board',gold,'head')
    if lacquer.name not in board.data.materials:board.data.materials.append(lacquer)
    for face in board.data.polygons:
        face.material_index=int(abs(face.normal.z)>.95)
    attach('Cube.002','QinCrown.Jade',jade,'head')
    attach('Cylinder','QinCrown.Threads',gold,'head')
    attach('Icosphere','QinCrown.Beads',gold,'head')
elif name=='xiaohe':
    hand=rig.matrix_world@rig.pose.bones['hand_r'].matrix
    palm=hand@Vector((0,.055,-.015))
    tip=bpy.data.objects['VFX_WeaponTip'].matrix_world.translation.copy()
    direction=(tip-palm).normalized()
    placement=Matrix.Translation(palm)@direction.to_track_quat('Z','Y').to_matrix().to_4x4()
    for old,label,mat in [('Cylinder','XiaoheScroll.Paper',paper),('Cylinder.001','XiaoheScroll.Wood',wood),('Cylinder.002','XiaoheScroll.Caps',gold),('Cylinder.003','XiaoheScroll.Ribbon',jade),('Icosphere','XiaoheScroll.Clasp',gold)]:
        obj=attach(old,label,mat,'hand_r',placement)
        for face in obj.data.polygons:face.use_smooth=True

for obj in scene.objects:
    if obj.type != 'MESH':continue
    is_hair=any(s in obj.name.lower() for s in ('ponytail','short04','braid01','long01','eyebrow'))
    for mat in obj.data.materials:
        if not mat or not mat.use_nodes:continue
        nodes,links=mat.node_tree.nodes,mat.node_tree.links
        shader=next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
        if shader is None:continue
        alpha=shader.inputs['Alpha']
        if is_hair or 'high-poly' in obj.name:
            if not nodes.get('MobileAlphaMask') and alpha.links:
                source=alpha.links[0].from_socket
                mask=nodes.new('ShaderNodeMath');mask.name='MobileAlphaMask'
                mask.operation='GREATER_THAN';mask.inputs[1].default_value=.45
                links.new(source,mask.inputs[0]);links.new(mask.outputs[0],alpha)
        else:
            for link in list(alpha.links):links.remove(link)
            alpha.default_value=1
    if is_hair:
        for face in obj.data.polygons:face.use_smooth=True
        for mat in obj.data.materials:
            if not mat or not mat.use_nodes:continue
            shader=next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
            if shader is None:continue
            for socket_name,value in [('Roughness',.76),('Metallic',0),('Specular IOR Level',.20)]:
                socket=shader.inputs[socket_name]
                for link in list(socket.links):mat.node_tree.links.remove(link)
                socket.default_value=value
    if obj.name.startswith('QinCrown.'):
        for face in obj.data.polygons:face.use_smooth=obj.name.endswith(('Threads','Beads'))
scene['production_status']='Individual Blender MPFB face/body authoring complete for first playable version; costume/animation refinement continues'
scene['facial_authoring']='2026-09-09 Blender MPFB graphical modeling controls; separate face, nose, chin, brows and body proportions'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print('FINISHED_HISTORICAL_MATERIALS',name)

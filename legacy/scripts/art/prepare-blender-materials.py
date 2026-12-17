"""Set review palettes on imported Blender materials without generating geometry."""
from pathlib import Path
import bpy,sys
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

name=sys.argv[sys.argv.index('--')+1]
scene=bpy.context.scene
if bpy.context.object and bpy.context.object.mode!='OBJECT':bpy.ops.object.mode_set(mode='OBJECT')
if name=='chiyan':
    # The supplied Guardian asset contains gauntlets and boots, not a full suit.
    # Its forearm/leg shells intersect this tunic and trousers, so use one fitted outfit.
    for obj in list(scene.objects):
        if 'mc-scifi-armor_guardian' in obj.name:bpy.data.objects.remove(obj,do_unlink=True)
    folder='rehmanpolanski_viking_boots'
    if not any(folder in o.name for o in scene.objects):
        path=Path(LocationService.get_user_data())/'clothes'/folder/(folder+'.mhclo')
        HumanService.add_mhclo_asset(str(path),bpy.data.objects[name+'.Body'],subdiv_levels=0,material_type='MAKESKIN')
palette={'lingxiao':(.34,.64,1,1),'yueli':(.40,.47,1,1),'chiyan':(1,.32,.20,1)}[name]
for obj in scene.objects:
    if obj.type!='MESH':continue
    cutout=any(part in obj.name for part in ('ponytail01','long01','eyebrow','eyelash','high-poly'))
    for material in obj.data.materials:
        if not material.use_nodes:continue
        nodes=material.node_tree.nodes;links=material.node_tree.links
        shader=next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
        if not shader:continue
        alpha=shader.inputs['Alpha']
        if cutout:
            if 'high-poly' in obj.name and not alpha.links:
                eye_texture=next((n for n in nodes if n.type=='TEX_IMAGE' and n.image and 'eye' in n.image.name.lower()),None)
                if eye_texture:links.new(eye_texture.outputs['Alpha'],alpha)
            if not nodes.get('MobileAlphaMask') and alpha.links:
                mask=nodes.new('ShaderNodeMath');mask.name='MobileAlphaMask';mask.operation='GREATER_THAN';mask.inputs[1].default_value=.45
                links.new(alpha.links[0].from_socket,mask.inputs[0]);links.new(mask.outputs[0],alpha)
        else:
            for link in list(alpha.links):links.remove(link)
            alpha.default_value=1
for obj in scene.objects:
    if obj.type!='MESH' or not any(n in obj.name for n in ('viking_tunic','kimono')):continue
    for material in obj.data.materials:
        if not material.use_nodes:continue
        nodes=material.node_tree.nodes;links=material.node_tree.links
        shader=next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
        if not shader:continue
        socket=shader.inputs['Base Color']
        tint=nodes.get('HeroPalette')
        if tint and tint.type=='MIX_RGB':
            original=tint.inputs[1].links[0].from_socket if tint.inputs[1].links else None
            fallback=tint.inputs[1].default_value[:]
            nodes.remove(tint);tint=None
            if original:links.new(original,socket)
            else:socket.default_value=fallback
        if not tint:
            tint=nodes.new('ShaderNodeMix');tint.name='HeroPalette';tint.label='Hero fabric palette';tint.data_type='RGBA';tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1
            if socket.links:links.new(socket.links[0].from_socket,tint.inputs[6])
            else:tint.inputs[6].default_value=socket.default_value
            links.new(tint.outputs[2],socket)
        tint.inputs[7].default_value=palette
scene.frame_set(90)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print('Updated Blender review materials',name)

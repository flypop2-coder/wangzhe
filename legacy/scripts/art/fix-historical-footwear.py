"""Replace tall source boots that intersect the authored robe with low footwear."""
import bpy, sys
from pathlib import Path
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
name=sys.argv[sys.argv.index('--')+1]
assert name in ('xiaohe','qinshihuang')
body=bpy.data.objects[name+'.Body']
for obj in list(bpy.context.scene.objects):
    if 'viking_boots' in obj.name:
        HumanService.unload_mhclo_asset(body,obj)
if not any('shoes04' in obj.name for obj in bpy.context.scene.objects):
    path=Path(LocationService.get_user_data())/'clothes/shoes04/shoes04.mhclo'
    shoes=HumanService.add_mhclo_asset(str(path),body,subdiv_levels=0,material_type='MAKESKIN')
    for face in shoes.data.polygons:face.use_smooth=True
    for mat in shoes.data.materials:
        shader=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        for socket_name,value in [('Alpha',1),('Roughness',.8),('Metallic',0)]:
            socket=shader.inputs[socket_name]
            for link in list(socket.links):mat.node_tree.links.remove(link)
            socket.default_value=value
mat=bpy.data.materials.get('Historical.BlackLacquer')
if mat:
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Metallic'].default_value=.12
    shader.inputs['Roughness'].default_value=.68
    shader.inputs['Specular IOR Level'].default_value=.18
bpy.context.scene.frame_set(90)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print('FIXED_ROBE_FOOTWEAR',name)

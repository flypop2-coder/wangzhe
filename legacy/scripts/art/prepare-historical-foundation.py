"""Import authored costume/hair assets into independent historical hero studies.

Character anatomy is edited in Blender's MPFB modeling UI after this import.
This script does not author body/face geometry or set facial morph values.
"""
import bpy, sys
from pathlib import Path
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

root = Path(__file__).resolve().parents[2]
folder = root/'assets/heroes/blender'
lib = Path(LocationService.get_user_data())
name = sys.argv[sys.argv.index('--')+1]
specs = {
    'hanxin': ('hanxin', '韩信', 'ponytail01', '002', (.38,.61,.76,1)),
    'liubang': ('lingxiao', '刘邦', 'short04', '008', (.78,.49,.18,1)),
    'xiaohe': ('lingxiao', '萧何', 'braid01', '005', (.08,.38,.33,1)),
    'xiangyu': ('chiyan', '项羽', 'long01', '012', (.25,.19,.16,1)),
    'qinshihuang': ('lingxiao', '秦始皇', 'short04', '004', (.055,.065,.075,1)),
}
old, label, hair_name, brows, palette = specs[name]
dest = folder/(name+'-master.blend')
if name != 'hanxin' and dest.exists():
    raise FileExistsError('Refusing to overwrite an edited hero: '+str(dest))
scene = bpy.context.scene
rig = bpy.data.objects[old+'.Rig']
body = bpy.data.objects[old+'.Body']
rig.hide_set(False)
rig.name = name+'.Rig'
body.name = name+'.Body'
scene.frame_set(90)
for obj in list(scene.objects):
    if obj.name.startswith(old+'.'):
        obj.name = name + obj.name[len(old):]

def attach(relative, kind='Clothes'):
    return HumanService.add_mhclo_asset(str(lib/relative), body, asset_type=kind,
                                        subdiv_levels=0, material_type='MAKESKIN')

def tint_material(mat, color, roughness, metallic=None):
    if not mat or not mat.use_nodes:
        return
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next((n for n in nodes if n.type=='BSDF_PRINCIPLED'), None)
    if shader is None:
        return
    shader.inputs['Roughness'].default_value = roughness
    if metallic is not None:
        shader.inputs['Metallic'].default_value = metallic
    base = shader.inputs['Base Color']
    mix = nodes.get('HistoricalPalette')
    if mix is None:
        mix = nodes.new('ShaderNodeMix')
        mix.name = 'HistoricalPalette'
        mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        if base.links:
            source = base.links[0].from_socket
            previous = source.node
            if previous.type == 'MIX' and previous.data_type == 'RGBA' and previous.inputs[6].links:
                source = previous.inputs[6].links[0].from_socket
            links.new(source, mix.inputs[6])
        else:
            mix.inputs[6].default_value = base.default_value
        links.new(mix.outputs[2], base)
    mix.inputs[7].default_value = color
    mat.diffuse_color = color

for obj in list(scene.objects):
    if obj.type == 'MESH' and any(s in obj.name for s in ('eyebrow', 'eyelashes', 'ponytail01', 'long01', 'braid01', 'short04')):
        HumanService.unload_mhclo_asset(body, obj)
hair = attach(f'hair/{hair_name}/{hair_name}.mhclo', 'Hair')
brow = 'eyebrow'+brows
eyebrows = attach(f'eyebrows/{brow}/{brow}.mhclo', 'Eyebrows')
for obj in (hair, eyebrows):
    for mat in obj.data.materials:
        tint_material(mat, (.14,.12,.105,1) if name!='xiangyu' else (.1,.075,.055,1), .57, 0)

if name in ('xiaohe', 'qinshihuang'):
    for obj in list(scene.objects):
        if obj.type == 'MESH' and ('UnderArmor' in obj.name or 'PlateArmor' in obj.name):
            HumanService.unload_mhclo_asset(body, obj)
    robe = attach('clothes/donitz_monk_robe/donitz_monk_robe.mhclo')
    robe.name = name+'.Robe'
    for mat in robe.data.materials:
        tint_material(mat, palette, .8, 0)
    attach('clothes/rehmanpolanski_viking_boots/rehmanpolanski_viking_boots.mhclo')
    for obj in list(scene.objects):
        if obj.name.startswith('LingxiaoJian.') or obj.name == 'Plane':
            bpy.data.objects.remove(obj, do_unlink=True)
else:
    for obj in scene.objects:
        if 'PlateArmor' in obj.name:
            for mat in obj.data.materials:
                tint_material(mat, palette, .4, .65)

cape = bpy.data.objects.get('Plane')
if cape:
    cape.name = name+'.Mantle'
    matrix = cape.matrix_world.copy()
    cape.parent = rig; cape.parent_type = 'BONE'; cape.parent_bone = 'spine_03'
    bpy.context.view_layer.update(); cape.matrix_world = matrix
    mat = bpy.data.materials.new(name+'.CloudBrocade'); mat.use_nodes=True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.72
    texture = mat.node_tree.nodes.new('ShaderNodeTexImage')
    texture.image=bpy.data.images.load(str(root/'assets/heroes/textures/celestial-cloth-v1.png'))
    mat.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
    if name == 'liubang':
        tint_material(mat, (.65,.09,.055,1), .72, 0)
    cape.data.materials.clear(); cape.data.materials.append(mat)
    for face in cape.data.polygons: face.use_smooth=True

HumanService.refit(body)
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); bpy.context.view_layer.objects.active=body
scene['historical_hero']=label
scene['production_status']='Imported costume study; face and build require individual Blender UI authoring'
scene.frame_set(90)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(dest))
print('HISTORICAL_FOUNDATION', name, 'hair', hair_name, 'eyebrow', brows)

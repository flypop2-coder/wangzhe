"""Fit existing CC0 armor assets in a separate Blender review scene.

The current master is opened by Blender on the command line and remains intact.
This imports authored topology, UVs and skin weights; it creates no primitive
character geometry. Review the saved study before adopting an outfit.
"""
from pathlib import Path
import bpy, sys
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

root = Path(__file__).resolve().parents[2]
name = sys.argv[sys.argv.index('--') + 1]
assert name in ('lingxiao', 'chiyan')
scene = bpy.context.scene
if bpy.context.object and bpy.context.object.mode != 'OBJECT':
    bpy.ops.object.mode_set(mode='OBJECT')
scene.frame_set(90)
body = bpy.data.objects[name + '.Body']
library = Path(LocationService.get_user_data())
for obj in list(scene.objects):
    if obj.type == 'MESH' and 'rehmanpolanski_viking_' in obj.name:
        bpy.data.objects.remove(obj, do_unlink=True)
folders = ['matcreator_mc-skinsuit_2022',
           'matcreator_mc-scifi-armor_' + ('helios' if name == 'lingxiao' else 'jupiter7')]
for index, folder in enumerate(folders):
    obj = HumanService.add_mhclo_asset(str(library/'clothes'/folder/(folder+'.mhclo')),
                                     body, subdiv_levels=0, material_type='MAKESKIN')
    obj.name = name + ('.UnderArmor' if index == 0 else '.PlateArmor')
    obj['authored_asset_source'] = folder
    for material in obj.data.materials:
        material = material
        shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        for link in list(shader.inputs['Alpha'].links):
            material.node_tree.links.remove(link)
        shader.inputs['Alpha'].default_value = 1
        shader.inputs['Metallic'].default_value = .05 if index == 0 else .7
        shader.inputs['Roughness'].default_value = .7 if index == 0 else .33
        color = (.12, .19, .26, 1) if index == 0 else ((.38, .61, .76, 1) if name == 'lingxiao' else (.74, .29, .13, 1))
        base = shader.inputs['Base Color']
        if base.is_linked:
            source = base.links[0].from_socket
            material.node_tree.links.remove(base.links[0])
            tint = material.node_tree.nodes.new('ShaderNodeMix')
            tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs[0].default_value = 1
            tint.inputs[7].default_value = color
            material.node_tree.links.new(source, tint.inputs[6])
            material.node_tree.links.new(tint.outputs[2], base)
        else:
            base.default_value = color
scene['production_status'] = 'Separate armor fitting study; inspect geometry and animation before adoption'
scene.render.engine = 'CYCLES'; scene.cycles.samples = 24
scene.render.resolution_x, scene.render.resolution_y = 900, 1100
scene.render.resolution_percentage = 100
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/heroes/blender'/(name+'-armor-study.blend')))
scene.render.filepath = str(root/'output/hero-refinement'/(name+'-armor-study.png'))
bpy.ops.render.render(write_still=True)
print('ARMOR_STUDY', name, folders)

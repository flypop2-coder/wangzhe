"""Organize the Blender-authored sword/cape study for Han Xin facial editing.

Only material, parenting and scene metadata are processed here. The cape and
sword surfaces were made through Blender's graphical Edit Mode.
"""
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
rig = bpy.data.objects['lingxiao.Rig']
body = bpy.data.objects['lingxiao.Body']
rig.name = 'hanxin.Rig'
body.name = 'hanxin.Body'
cape = bpy.data.objects['Plane']
cape.name = 'Hanxin.CelestialMantle'
cape['mesh_source'] = 'Blender Edit Mode 2026-09-09: tapered quad grid, shaped drape and hem'
cape['production_status'] = 'Rigid spine attachment; cloth motion still requires authoring'
matrix = cape.matrix_world.copy()
cape.parent = rig
cape.parent_type = 'BONE'
cape.parent_bone = 'spine_03'
bpy.context.view_layer.update()
cape.matrix_world = matrix

mat = bpy.data.materials.new('Hanxin.IvoryCloudBrocade')
mat.use_nodes = True
shader = mat.node_tree.nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .72
shader.inputs['Sheen Weight'].default_value = .28
shader.inputs['Sheen Roughness'].default_value = .65
texture = mat.node_tree.nodes.new('ShaderNodeTexImage')
texture.image = bpy.data.images.load(str(root/'assets/heroes/textures/celestial-cloth-v1.png'))
mat.node_tree.links.new(texture.outputs['Color'], shader.inputs['Base Color'])
cape.data.materials.clear()
cape.data.materials.append(mat)
for face in cape.data.polygons:
    face.use_smooth = True
mat.diffuse_color = (.76, .79, .70, 1)
scene['historical_hero'] = '韩信'
scene['production_status'] = 'Costume study; distinct face and build pending Blender authoring'
scene.frame_set(90)
bpy.ops.object.select_all(action='DESELECT')
body.hide_set(False)
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/heroes/blender/hanxin-master.blend'))
print('HANXIN_STUDY', len(body.data.shape_keys.key_blocks), 'shape keys')
print('BONES', list(rig.data.bones.keys()))

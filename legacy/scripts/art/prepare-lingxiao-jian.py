"""Shade and attach the sword authored in Blender Edit Mode.

This utility reads the completed weapon surfaces from lingxiao-jian.blend. It
assigns materials and fits the existing asset to the authored hand pose; it does
not construct, extrude, or replace any mesh topology.
"""
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[2]
folder = root / 'assets/heroes/blender'
source = folder / 'lingxiao-jian.blend'
bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)

def material(name, color, metallic, roughness, emission=None):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    if emission:
        shader.inputs['Emission Color'].default_value = (*emission, 1)
        shader.inputs['Emission Strength'].default_value = .4
    mat.diffuse_color = (*color, 1)
    return mat

steel = material('Jian.SilverSteel', (.64, .78, .84), .88, .25)
blue_steel = material('Jian.BlueSteelFacet', (.18, .39, .47), .8, .28)
gold = material('Jian.ChampagneGold', (.83, .52, .17), .85, .29)
grip = material('Jian.TealGrip', (.015, .085, .10), .08, .66)
wrap = material('Jian.GripBands', (.028, .13, .15), .18, .53)
jade = material('Jian.LuminousJade', (.012, .28, .35), .38, .19, (0, .38, .5))
parts = [
    ('LingxiaoJian.Blade', 'Blade', steel), ('Cube', 'Guard', gold),
    ('Cylinder', 'Grip', grip), ('Cylinder.001', 'Collars', gold),
    ('Icosphere', 'Jade', jade), ('Icosphere.001', 'Bezel', gold),
    ('Icosphere.002', 'Pommel', gold),
]
names = []
for old_name, role, mat in parts:
    name = 'LingxiaoJian.' + role
    obj = bpy.data.objects.get(name) or bpy.data.objects.get(old_name)
    assert obj is not None and obj.type == 'MESH', name
    obj.name = name
    obj['mesh_source'] = '2026-09-09: Blender Edit Mode modeling, extrusion and beveling'
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.material_index = 0
        face.use_smooth = role in ('Grip', 'Collars', 'Bezel', 'Pommel')
    if role == 'Blade':
        obj.data.materials.append(blue_steel)
        for face in obj.data.polygons:
            face.material_index = int(face.center.x > .001)
    if role == 'Grip':
        obj.data.materials.append(wrap)
        for face in obj.data.polygons:
            face.material_index = int((face.center.z-.03)/(.22/9)) % 2
    names.append(name)
bpy.context.scene['authoring'] = 'Sword created through Blender UI; material and attachment processing only in helper'
bpy.ops.wm.save_as_mainfile(filepath=str(source))

# Fit into a separate review master first. Keep the accepted master untouched.
bpy.ops.wm.open_mainfile(filepath=str(folder/'lingxiao-master.blend'), load_ui=False, use_scripts=False)
scene = bpy.context.scene
rig = bpy.data.objects['lingxiao.Rig']
rig.animation_data.action = bpy.data.actions['Entrance']
if rig.animation_data.action.slots:
    rig.animation_data.action_slot = rig.animation_data.action.slots[0]
scene.frame_set(90)
hand = rig.matrix_world @ rig.pose.bones['hand_r'].matrix
palm = hand @ Vector((0, .055, -.015))
old_tip = bpy.data.objects['VFX_WeaponTip'].matrix_world.translation.copy()
direction = (old_tip-palm).normalized()
rotation = direction.to_track_quat('Z', 'Y').to_matrix().to_4x4()
placement = Matrix.Translation(palm) @ rotation @ Matrix.Scale(.82, 4) @ Matrix.Translation((0, 0, -.14))
for obj in list(scene.objects):
    if obj.type == 'MESH' and ('crude_sword' in obj.name or obj.name.startswith('LingxiaoJian.')):
        bpy.data.objects.remove(obj, do_unlink=True)
with bpy.data.libraries.load(str(source), link=False) as (_, requested):
    requested.objects = names
for obj in requested.objects:
    scene.collection.objects.link(obj)
    authored_transform = obj.matrix_world.copy()
    obj.parent = rig
    obj.parent_type = 'BONE'
    obj.parent_bone = 'hand_r'
    bpy.context.view_layer.update()
    obj.matrix_world = placement @ authored_transform
marker = bpy.data.objects['VFX_WeaponTip']
bpy.context.view_layer.update()
marker.matrix_world = Matrix.Translation(placement @ Vector((0, 0, 1.22)))
marker['vfx_attachment'] = True
scene['production_status'] = 'Lingxiao long-sword fitting study; inspect before adoption'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'lingxiao-lookdev.blend'))
print('PREPARED_JIAN', names, 'palm', tuple(palm), 'tip', tuple(marker.matrix_world.translation))

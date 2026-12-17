"""Prepare materials, bone attachments and exports of authored Blender meshes.

The spear mesh is made in Blender Edit Mode and read from chiyan-spear.blend.
This utility fits that existing asset to the hand and adds non-rendering effect
attachment markers. It never constructs a hero or weapon surface.
"""
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[2]
folder = root / "assets/heroes/blender"
spear_source = folder / "chiyan-spear.blend"
bpy.ops.wm.open_mainfile(filepath=str(spear_source), load_ui=False, use_scripts=False)
spear = bpy.data.objects["ChiyanSpear"]
assert len(spear.data.vertices) > 100, "Missing authored spear topology"
spear.data.materials.clear()
for title, color, metal, rough in (
        ("Spear.CharredGrip", (.07, .012, .018, 1), .35, .42),
        ("Spear.GoldCollars", (.8, .45, .12, 1), 1, .22),
        ("Spear.EmberBlade", (.5, .07, .022, 1), .75, .25)):
    material = bpy.data.materials.get(title) or bpy.data.materials.new(title)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = color
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    if title.endswith("EmberBlade"):
        shader.inputs["Emission Color"].default_value = (.45, .025, .002, 1)
        shader.inputs["Emission Strength"].default_value = .45
    material.diffuse_color = color
    spear.data.materials.append(material)
for face in spear.data.polygons:
    points = [spear.data.vertices[i].co for i in face.vertices]
    z = sum(v.z for v in points) / len(points)
    radius = max((v.x*v.x+v.y*v.y)**.5 for v in points)
    height = max(v.z for v in points)-min(v.z for v in points)
    face.material_index = 2 if z > 1.615 else 1 if z > 1.49 or (radius > .023 and height < .035) else 0
    face.use_smooth = z < 1.49
bpy.ops.wm.save_as_mainfile(filepath=str(spear_source))

for name in ("lingxiao", "yueli", "chiyan"):
    master = folder / (name + "-master.blend")
    bpy.ops.wm.open_mainfile(filepath=str(master), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    scene.frame_set(90)
    rig = bpy.data.objects[name + ".Rig"]
    if name == "chiyan":
        # Replace only this character's previous placeholder weapon.
        for obj in list(scene.objects):
            if "crude_sword" in obj.name or obj.name == "chiyan.BlenderSpear":
                bpy.data.objects.remove(obj, do_unlink=True)
        with bpy.data.libraries.load(str(spear_source), link=False) as (_, requested):
            requested.objects = ["ChiyanSpear"]
        weapon = requested.objects[0]
        scene.collection.objects.link(weapon)
        weapon.name = "chiyan.BlenderSpear"
        hand = rig.matrix_world @ rig.pose.bones["hand_r"].matrix
        palm = hand @ Vector((0, .055, -.015))
        placement = Matrix.Translation(palm - Vector((0, 0, .9*.88))) @ Matrix.Scale(.88, 4)
        weapon.parent = rig
        weapon.parent_type = "BONE"
        weapon.parent_bone = "hand_r"
        bpy.context.view_layer.update()
        weapon.matrix_world = placement
        bpy.context.view_layer.update()
        assert (weapon.matrix_world.translation - placement.translation).length < .001
        weapon["mesh_source"] = "chiyan-spear.blend; authored in Blender Edit Mode"
    else:
        weapon = next(obj for obj in scene.objects if obj.type == "MESH"
                      and ("crude_sword" in obj.name or "magic_sceptre" in obj.name))
    bpy.context.view_layer.update()
    evaluated = weapon.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = evaluated.to_mesh()
    tip = max((evaluated.matrix_world @ v.co for v in mesh.vertices), key=lambda v: v.z)
    evaluated.to_mesh_clear()
    marker = bpy.data.objects.get("VFX_WeaponTip")
    if marker is None:
        marker = bpy.data.objects.new("VFX_WeaponTip", None)
        scene.collection.objects.link(marker)
    marker.parent = rig
    marker.parent_type = "BONE"
    marker.parent_bone = "hand_r"
    marker.empty_display_type = "SPHERE"
    marker.empty_display_size = .025
    marker["vfx_attachment"] = True
    bpy.context.view_layer.update()
    marker.matrix_world = Matrix.Translation(tip)
    bpy.context.view_layer.update()
    assert (marker.matrix_world.translation-tip).length < .001
    scene["showcase_vfx"] = "Bone-attached weapon tip and hand-projected casting effects"
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(master))
    print("PREPARED_SHOWCASE", name, "tip", list(tip))

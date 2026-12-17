"""Retarget the hand pose authored in Blender's Pose Mode to compatible rigs.

This copies the existing finger pose; it does not generate character geometry or
invent an animation. Weapons are rigidly weighted to the palm so curled fingers
cannot bend a blade. Run after saving the reference master in Blender.
"""
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[2]
source = root / "assets/heroes/blender/lingxiao-master.blend"
bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
bpy.context.scene.frame_set(1)
reference = bpy.data.objects["lingxiao.Rig"]
grip = {b.name: tuple(b.rotation_euler) for b in reference.pose.bones
        if b.name.startswith(("index_", "middle_", "ring_", "pinky_", "thumb_"))
        and b.name.endswith("_r")}
assert len(grip) == 15
assert abs(grip["index_01_r"][0]) > .5, "Reference has no authored finger curl"

for name in ("lingxiao", "yueli", "chiyan"):
    master = root / "assets/heroes/blender" / (name + "-master.blend")
    if name != "lingxiao":
        bpy.ops.wm.open_mainfile(filepath=str(master), load_ui=False, use_scripts=False)
    scene = bpy.context.scene
    rig = bpy.data.objects[name + ".Rig"]
    assert rig.animation_data and rig.animation_data.action
    if name != "lingxiao":
        for frame in (1, 30, 90):
            scene.frame_set(frame)
            for bone_name, rotation in grip.items():
                bone = rig.pose.bones[bone_name]
                assert bone.rotation_mode == "XYZ"
                bone.rotation_euler = rotation
                bone.keyframe_insert(data_path="rotation_euler", frame=frame)
    for obj in scene.objects:
        if obj.type == "MESH" and any(s in obj.name for s in ("crude_sword", "magic_sceptre")):
            obj.vertex_groups.clear()
            palm = obj.vertex_groups.new(name="hand_r")
            palm.add(list(range(len(obj.data.vertices))), 1, "REPLACE")
    scene["grip_source"] = "Finger rotations authored in lingxiao-master.blend using Blender Pose Mode"
    scene.frame_set(90)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(master))
    print("RETARGETED_GRIP", name)

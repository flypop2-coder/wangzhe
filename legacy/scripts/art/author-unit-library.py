"""Author the battlefield unit library (minion and jungle beast) in Blender.

Both units are built from primitive parts in a single editable master file and
are then rigged with a simple bone hierarchy. Idle, Walk and Attack actions are
keyed procedurally from the bone hierarchy, so the runtime can drive them the
same way it drives the authored heroes.
"""
import bpy
import math
from mathutils import Vector, Euler

OUT = []
RIGS = {}


# --------------------------------------------------------------------------
# helpers
# --------------------------------------------------------------------------
def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.armatures, bpy.data.actions,
                  bpy.data.objects, bpy.data.materials):
        for item in list(block):
            if item.users == 0:
                block.remove(item)
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)


def material(name, color, metallic=0.0, roughness=0.55, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if emission is not None:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emission_strength
    return mat


def place(obj, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    obj.location = loc
    obj.rotation_euler = Euler(rot, 'XYZ')
    obj.scale = scale
    return obj


def box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    place(obj, loc, rot)
    if bevel > 0.0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
        apply_modifiers(obj)
    obj.data.materials.append(mat)
    return obj


def cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=16, radius2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=radius,
                                    radius2=radius if radius2 is None else radius2,
                                    depth=depth)
    obj = bpy.context.object
    obj.name = name
    place(obj, loc, rot)
    obj.data.materials.append(mat)
    return obj


def sphere(name, loc, scale, mat, verts=16, rings=10):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=verts, ring_count=rings)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    place(obj, loc)
    obj.data.materials.append(mat)
    return obj


def torus(name, loc, major, minor, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=20, minor_segments=8)
    obj = bpy.context.object
    obj.name = name
    place(obj, loc, rot)
    obj.data.materials.append(mat)
    return obj


def apply_modifiers(obj):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')


def join(objects, name):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    return obj


# --------------------------------------------------------------------------
# armature construction
# --------------------------------------------------------------------------
def build_bones(name, spec):
    """spec: list of (bone_name, parent, head, tail) in armature space."""
    data = bpy.data.armatures.new(name)
    arm = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    created = {}
    for bone, parent, head, tail in spec:
        b = data.edit_bones.new(bone)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = created[parent]
            b.use_connect = False
        created[bone] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm, created


def bind(mesh, arm, bone_names):
    bpy.ops.object.select_all(action='DESELECT')
    mesh.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    # Guarantee every bone carries weight so no limb stays rigid.
    groups = {g.name: g for g in mesh.vertex_groups}
    for bone in bone_names:
        if bone not in groups:
            mesh.vertex_groups.new(name=bone)


def key(pbone, frame, loc=None, rot=None, scale=None):
    if loc is not None:
        pbone.location = Vector(loc)
        pbone.keyframe_insert('location', frame=frame)
    if rot is not None:
        pbone.rotation_mode = 'XYZ'
        pbone.rotation_euler = Euler(rot, 'XYZ')
        pbone.keyframe_insert('rotation_euler', frame=frame)
    if scale is not None:
        pbone.scale = Vector(scale)
        pbone.keyframe_insert('scale', frame=frame)


def set_action(rig, action):
    """Assign an action to the rig, creating the slotted-action plumbing."""
    if rig.animation_data is None:
        rig.animation_data_create()
    slots = getattr(action, 'slots', None)
    rig.animation_data.action = action
    if slots is not None and len(slots):
        # Match the slot to this armature; a leftover slot from another rig
        # would silently drop every keyed bone.
        chosen = None
        for slot in slots:
            if rig.name in slot.name_display:
                chosen = slot
                break
        if chosen is None:
            try:
                chosen = slots.new(id_type='OBJECT', name=rig.name)
            except TypeError:
                chosen = slots.new('OBJECT', rig.name)
        rig.animation_data.action_slot = chosen


def new_action(name, rig=None):
    """Create a fresh action; Blender 4.5 actions carry their own bone slots."""
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    if rig is not None and getattr(action, 'slots', None) is not None:
        try:
            action.slots.new(id_type='OBJECT', name=rig.name)
        except TypeError:
            action.slots.new('OBJECT', rig.name)
    return action


def smooth_curves(action, interpolation='BEZIER'):
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    for point in curve.keyframe_points:
                        point.interpolation = interpolation
                    curve.update()


def clear_pose(rig):
    for bone in rig.pose.bones:
        bone.location = Vector((0, 0, 0))
        bone.rotation_mode = 'XYZ'
        bone.rotation_euler = Euler((0, 0, 0))
        bone.scale = Vector((1, 1, 1))


# --------------------------------------------------------------------------
# MINION
# --------------------------------------------------------------------------
def author_minion():
    clear()
    steel = material('Unit.Steel', (0.30, 0.34, 0.40), metallic=0.85, roughness=0.34)
    dark = material('Unit.DarkSteel', (0.11, 0.13, 0.17), metallic=0.75, roughness=0.48)
    cloth = material('Unit.Cloth', (0.42, 0.09, 0.10), metallic=0.0, roughness=0.82)
    leather = material('Unit.Leather', (0.19, 0.14, 0.10), metallic=0.0, roughness=0.75)
    gold = material('Unit.Gold', (0.86, 0.66, 0.28), metallic=0.9, roughness=0.28)
    skin = material('Unit.Skin', (0.55, 0.42, 0.34), metallic=0.0, roughness=0.6)
    glow = material('Unit.EyeGlow', (0.10, 0.55, 0.85), metallic=0.0, roughness=0.4,
                    emission=(0.20, 0.72, 1.0), emission_strength=4.0)
    blade = material('Unit.Blade', (0.62, 0.72, 0.80), metallic=0.95, roughness=0.18)

    parts = []
    # legs
    for side, sx in (('l', -1), ('r', 1)):
        parts.append(box('Boot', (sx * 0.16, 0.00, 0.09), (0.20, 0.30, 0.18), leather))
        parts.append(box('Greave', (sx * 0.16, 0.00, 0.36), (0.19, 0.22, 0.42), steel, bevel=0.03))
        parts.append(box('Knee', (sx * 0.16, 0.005, 0.58), (0.22, 0.24, 0.14), gold, bevel=0.03))
        parts.append(box('Thigh', (sx * 0.16, 0.00, 0.75), (0.22, 0.24, 0.34), cloth, bevel=0.04))
    # torso
    parts.append(box('Waist', (0, 0, 1.00), (0.44, 0.28, 0.20), leather, bevel=0.04))
    parts.append(box('Belt', (0, 0, 1.09), (0.48, 0.31, 0.09), gold, bevel=0.02))
    parts.append(box('Chest', (0, 0, 1.30), (0.50, 0.30, 0.44), steel, bevel=0.06))
    parts.append(box('ChestTrim', (0, -0.16, 1.30), (0.30, 0.06, 0.36), gold, bevel=0.02))
    parts.append(box('Tabard', (0, -0.17, 0.95), (0.22, 0.05, 0.52), cloth, bevel=0.02))
    parts.append(box('Cape', (0, 0.20, 1.15), (0.46, 0.08, 0.66), cloth, bevel=0.04))
    # shoulders
    for side, sx in (('l', -1), ('r', 1)):
        parts.append(sphere('Pauldron', (sx * 0.30, 0.0, 1.47), (0.17, 0.20, 0.16), gold))
        parts.append(box('PauldrTrim', (sx * 0.33, 0.0, 1.38), (0.20, 0.26, 0.07), dark, bevel=0.02))
    # arms
    for side, sx in (('l', -1), ('r', 1)):
        parts.append(box('UpperArm', (sx * 0.33, 0.0, 1.22), (0.16, 0.17, 0.28), cloth, bevel=0.03))
        parts.append(box('Bracer', (sx * 0.34, -0.01, 1.02), (0.17, 0.18, 0.22), steel, bevel=0.03))
        parts.append(box('Hand', (sx * 0.34, -0.01, 0.88), (0.13, 0.14, 0.14), skin, bevel=0.03))
    # head
    parts.append(box('Neck', (0, 0, 1.53), (0.13, 0.13, 0.10), skin))
    parts.append(sphere('Head', (0, 0, 1.68), (0.135, 0.125, 0.155), skin))
    parts.append(sphere('Helm', (0, 0.01, 1.72), (0.155, 0.145, 0.155), steel))
    parts.append(box('HelmBrim', (0, -0.02, 1.66), (0.30, 0.28, 0.05), dark, bevel=0.015))
    parts.append(cyl('HelmFin', (0, 0.04, 1.90), 0.035, 0.26, gold, rot=(0.18, 0, 0), verts=10))
    parts.append(box('Visor', (0, -0.115, 1.70), (0.19, 0.05, 0.045), dark, bevel=0.01))
    for sx in (-0.055, 0.055):
        parts.append(sphere('Eye', (sx, -0.135, 1.70), (0.022, 0.02, 0.022), glow))
    parts.append(box('Mask', (0, -0.10, 1.60), (0.14, 0.07, 0.12), steel, bevel=0.02))
    # spear in the right hand
    parts.append(cyl('Shaft', (0.34, -0.02, 1.35), 0.028, 2.10, leather, verts=10))
    parts.append(cyl('SpearTip', (0.34, -0.02, 2.46), 0.055, 0.34, blade, verts=12, radius2=0.005))
    parts.append(torus('SpearRing', (0.34, -0.02, 2.30), 0.055, 0.018, gold))
    parts.append(cyl('SpearTassel', (0.34, -0.02, 2.22), 0.05, 0.14, cloth, verts=10))

    mesh = join(parts, 'Minion')

    spec = [
        ('root', None, (0, 0, 0), (0, 0, 0.25)),
        ('hips', 'root', (0, 0, 0.95), (0, 0, 1.08)),
        ('spine', 'hips', (0, 0, 1.08), (0, 0, 1.32)),
        ('chest', 'spine', (0, 0, 1.32), (0, 0, 1.50)),
        ('neck', 'chest', (0, 0, 1.50), (0, 0, 1.60)),
        ('head', 'neck', (0, 0, 1.60), (0, 0, 1.80)),
        ('shoulder_l', 'chest', (0.08, 0, 1.46), (0.26, 0, 1.46)),
        ('shoulder_r', 'chest', (-0.08, 0, 1.46), (-0.26, 0, 1.46)),
        ('upperarm_l', 'shoulder_l', (0.26, 0, 1.46), (0.33, 0, 1.24)),
        ('upperarm_r', 'shoulder_r', (-0.26, 0, 1.46), (-0.33, 0, 1.24)),
        ('lowerarm_l', 'upperarm_l', (0.33, 0, 1.24), (0.34, 0, 1.03)),
        ('lowerarm_r', 'upperarm_r', (-0.33, 0, 1.24), (-0.34, 0, 1.03)),
        ('hand_l', 'lowerarm_l', (0.34, 0, 1.03), (0.34, 0, 0.90)),
        ('hand_r', 'lowerarm_r', (-0.34, 0, 1.03), (-0.34, 0, 0.90)),
        ('thigh_l', 'hips', (0.11, 0, 0.92), (0.14, 0, 0.62)),
        ('thigh_r', 'hips', (-0.11, 0, 0.92), (-0.14, 0, 0.62)),
        ('calf_l', 'thigh_l', (0.14, 0, 0.62), (0.15, 0, 0.24)),
        ('calf_r', 'thigh_r', (-0.14, 0, 0.62), (-0.15, 0, 0.24)),
        ('foot_l', 'calf_l', (0.15, 0, 0.24), (0.15, -0.10, 0.06)),
        ('foot_r', 'calf_r', (-0.15, 0, 0.24), (-0.15, -0.10, 0.06)),
    ]
    arm, _ = build_bones('Minion.Rig', spec)
    bind(mesh, arm, [b[0] for b in spec])
    return mesh, arm, spec


def animate_minion(arm):
    rig = arm
    scene = bpy.context.scene
    scene.render.fps = 30

    # ---- Idle -----------------------------------------------------------
    action = new_action('Idle', rig)
    set_action(rig, action)
    clear_pose(rig)
    for frame in range(1, 61):
        t = (frame - 1) / 30.0
        breathe = math.sin(t * 1.9)
        sway = math.sin(t * 0.95)
        p = rig.pose.bones
        p['root'].location = (0, 0, 0.006 * breathe)
        p['spine'].rotation_euler = (0.02 * breathe, 0, 0.015 * sway)
        p['chest'].rotation_euler = (0.015 * breathe, 0.03 * sway, 0)
        p['head'].rotation_euler = (-0.03 * breathe, 0.10 * sway, 0.02 * sway)
        p['shoulder_l'].rotation_euler = (0, 0, 0.10 + 0.03 * breathe)
        p['shoulder_r'].rotation_euler = (0, 0, -0.10 - 0.03 * breathe)
        p['upperarm_l'].rotation_euler = (0.06 * breathe, 0, 0.16)
        p['upperarm_r'].rotation_euler = (0.10 * breathe, 0, -0.22)
        p['lowerarm_r'].rotation_euler = (0.28, 0, 0)
        p['hand_r'].rotation_euler = (0, 0, -0.16)
        for bone in rig.pose.bones:
            bone.keyframe_insert('location', frame=frame)
            bone.keyframe_insert('rotation_euler', frame=frame)
    smooth_curves(action)
    action['loop'] = True

    # ---- Walk -----------------------------------------------------------
    action = new_action('Walk', rig)
    set_action(rig, action)
    clear_pose(rig)
    for frame in range(1, 32):
        t = (frame - 1) / 30.0
        phase = t / (31.0 / 30.0) * math.tau
        step = math.sin(phase)
        lift_l = max(0.0, math.sin(phase))
        lift_r = max(0.0, -math.sin(phase))
        p = rig.pose.bones
        p['root'].location = (0, 0, 0.03 * abs(math.cos(phase)))
        p['hips'].rotation_euler = (0, 0.05 * step, 0)
        p['chest'].rotation_euler = (0.04, -0.06 * step, 0)
        p['head'].rotation_euler = (-0.04, -0.08 * step, 0)
        p['thigh_l'].rotation_euler = (step * 0.62, 0, 0.03)
        p['thigh_r'].rotation_euler = (-step * 0.62, 0, -0.03)
        p['calf_l'].rotation_euler = (-lift_l * 1.05, 0, 0)
        p['calf_r'].rotation_euler = (-lift_r * 1.05, 0, 0)
        p['foot_l'].rotation_euler = (lift_l * 0.45, 0, 0)
        p['foot_r'].rotation_euler = (lift_r * 0.45, 0, 0)
        p['shoulder_l'].rotation_euler = (0, 0, 0.12 - step * 0.12)
        p['shoulder_r'].rotation_euler = (0, 0, -0.12 + step * 0.12)
        p['upperarm_l'].rotation_euler = (0, 0, 0.18 - step * 0.42)
        p['upperarm_r'].rotation_euler = (0, 0, -0.20 + step * 0.24)
        p['lowerarm_l'].rotation_euler = (0.30 + step * 0.16, 0, 0)
        p['lowerarm_r'].rotation_euler = (0.30, 0, 0)
        for bone in rig.pose.bones:
            bone.keyframe_insert('location', frame=frame)
            bone.keyframe_insert('rotation_euler', frame=frame)
    smooth_curves(action)
    action['loop'] = True

    # ---- Attack (spear thrust) -----------------------------------------
    action = new_action('Attack', rig)
    set_action(rig, action)
    clear_pose(rig)
    keys = [
        # frame, spine pitch, chest yaw, right shoulder yaw, right elbow, root z
        (1, 0.00, 0.00, 0.00, 0.30, 0.00),
        (8, -0.16, 0.55, 0.85, 1.35, -0.04),
        (14, 0.14, -0.30, -0.55, 0.55, 0.03),
        (19, 0.05, -0.10, -0.18, 0.42, 0.01),
        (24, 0.00, 0.00, 0.00, 0.30, 0.00),
    ]
    for frame, pitch, yaw, shoulder, elbow, dz in keys:
        p = rig.pose.bones
        p['root'].location = (0, 0, dz)
        p['spine'].rotation_euler = (pitch, yaw * 0.35, 0)
        p['chest'].rotation_euler = (pitch * 0.6, yaw * 0.45, 0)
        p['head'].rotation_euler = (-pitch * 0.5, yaw * 0.3, 0)
        p['shoulder_r'].rotation_euler = (0, 0, -0.12 + shoulder * 0.3)
        p['upperarm_r'].rotation_euler = (0.10, 0, -0.22 + shoulder)
        p['lowerarm_r'].rotation_euler = (elbow, 0, 0)
        p['hand_r'].rotation_euler = (0, 0, -0.16)
        p['upperarm_l'].rotation_euler = (0, 0, 0.30 - shoulder * 0.5)
        p['lowerarm_l'].rotation_euler = (0.45 + shoulder * 0.3, 0, 0)
        p['thigh_l'].rotation_euler = (0.10 - shoulder * 0.25, 0, 0)
        p['thigh_r'].rotation_euler = (-0.10 + shoulder * 0.25, 0, 0)
        p['calf_l'].rotation_euler = (-0.18 - shoulder * 0.2, 0, 0)
        p['calf_r'].rotation_euler = (-0.18 + shoulder * 0.2, 0, 0)
        for bone in rig.pose.bones:
            bone.keyframe_insert('location', frame=frame)
            bone.keyframe_insert('rotation_euler', frame=frame)
    smooth_curves(action)
    action['loop'] = False


# --------------------------------------------------------------------------
# JUNGLE BEAST
# --------------------------------------------------------------------------
def author_beast():
    clear()
    hide = material('Beast.Hide', (0.24, 0.30, 0.26), metallic=0.0, roughness=0.85)
    ridge = material('Beast.Ridge', (0.11, 0.14, 0.13), metallic=0.1, roughness=0.7)
    belly = material('Beast.Belly', (0.42, 0.40, 0.33), metallic=0.0, roughness=0.8)
    horn = material('Beast.Horn', (0.72, 0.66, 0.50), metallic=0.2, roughness=0.45)
    claw = material('Beast.Claw', (0.16, 0.15, 0.14), metallic=0.35, roughness=0.4)
    eye = material('Beast.Eye', (1.0, 0.55, 0.16), metallic=0.0, roughness=0.3,
                   emission=(1.0, 0.45, 0.10), emission_strength=6.0)

    parts = []
    # torso
    parts.append(sphere('Body', (0, 0, 1.05), (0.62, 0.92, 0.56), hide, 20, 12))
    parts.append(sphere('Belly', (0, -0.06, 0.92), (0.48, 0.72, 0.40), belly, 16, 10))
    parts.append(sphere('Hump', (0, 0.28, 1.24), (0.44, 0.40, 0.36), ridge, 16, 10))
    for i in range(5):
        t = i / 4.0
        parts.append(cyl('SpineSpike', (0, 0.30 + t * 0.52, 1.44 + 0.10 * math.sin(t * 3.14)),
                         0.045, 0.28 - 0.07 * t, horn, rot=(-0.35 + t * 0.4, 0, 0), verts=8, radius2=0.008))
    # neck and head
    parts.append(cyl('Neck', (0, 0.66, 1.24), 0.26, 0.52, hide, rot=(0.85, 0, 0), verts=14, radius2=0.21))
    parts.append(sphere('Skull', (0, 1.00, 1.42), (0.27, 0.30, 0.25), hide, 16, 10))
    parts.append(sphere('Muzzle', (0, 1.22, 1.32), (0.19, 0.20, 0.16), belly, 14, 8))
    parts.append(box('Jaw', (0, 1.24, 1.24), (0.26, 0.26, 0.10), ridge, bevel=0.03))
    for i in range(5):
        parts.append(cyl('Tooth', (0.15 - i * 0.075, 1.32, 1.20), 0.016, 0.09, horn,
                         rot=(3.14, 0, 0), verts=6, radius2=0.002))
    for side, sx in (('l', -1), ('r', 1)):
        parts.append(cyl('Horn', (sx * 0.17, 0.98, 1.62), 0.055, 0.44, horn,
                         rot=(-0.5, sx * 0.45, 0), verts=10, radius2=0.012))
        parts.append(sphere('Eye', (sx * 0.15, 1.16, 1.48), (0.045, 0.04, 0.045), eye))
    # tail
    parts.append(cyl('Tail1', (0, -0.78, 1.12), 0.11, 0.46, hide, rot=(1.35, 0, 0), verts=12, radius2=0.085))
    parts.append(cyl('Tail2', (0, -1.02, 1.36), 0.085, 0.40, hide, rot=(1.75, 0, 0), verts=12, radius2=0.05))
    parts.append(cyl('TailSpike', (0, -1.16, 1.58), 0.05, 0.30, horn, rot=(2.1, 0, 0), verts=8, radius2=0.008))
    # legs
    for sx, sy, name in ((-0.36, 0.44, 'FL'), (0.36, 0.44, 'FR'), (-0.36, -0.44, 'BL'), (0.36, -0.44, 'BR')):
        parts.append(sphere('Haunch', (sx, sy, 1.06), (0.19, 0.22, 0.22), hide, 12, 8))
        parts.append(cyl('Leg' + name, (sx, sy, 0.62), 0.10, 0.60, hide, verts=10, radius2=0.075))
        parts.append(box('Paw' + name, (sx, sy - 0.03, 0.20), (0.19, 0.26, 0.14), ridge, bevel=0.03))
        for c in range(3):
            parts.append(cyl('Claw', (sx - 0.06 + c * 0.06, sy - 0.13, 0.15), 0.018, 0.10, claw,
                             rot=(1.9, 0, 0), verts=6, radius2=0.003))

    mesh = join(parts, 'Beast')

    spec = [
        ('root', None, (0, 0, 0), (0, 0, 0.25)),
        ('hips', 'root', (0, -0.40, 1.08), (0, 0.10, 1.10)),
        ('spine', 'hips', (0, 0.10, 1.10), (0, 0.55, 1.24)),
        ('chest', 'spine', (0, 0.55, 1.24), (0, 0.86, 1.34)),
        ('neck', 'chest', (0, 0.86, 1.34), (0, 1.06, 1.44)),
        ('head', 'neck', (0, 1.06, 1.44), (0, 1.30, 1.46)),
        ('jaw', 'head', (0, 1.16, 1.30), (0, 1.28, 1.26)),
        ('tail1', 'hips', (0, -0.72, 1.10), (0, -0.98, 1.30)),
        ('tail2', 'tail1', (0, -0.98, 1.30), (0, -1.16, 1.54)),
        ('thigh_fl', 'hips', (-0.36, 0.44, 1.06), (-0.36, 0.44, 0.42)),
        ('thigh_fr', 'hips', (0.36, 0.44, 1.06), (0.36, 0.44, 0.42)),
        ('thigh_bl', 'hips', (-0.36, -0.44, 1.06), (-0.36, -0.44, 0.42)),
        ('thigh_br', 'hips', (0.36, -0.44, 1.06), (0.36, -0.44, 0.42)),
        ('calf_fl', 'thigh_fl', (-0.36, 0.44, 0.42), (-0.36, 0.44, 0.16)),
        ('calf_fr', 'thigh_fr', (0.36, 0.44, 0.42), (0.36, 0.44, 0.16)),
        ('calf_bl', 'thigh_bl', (-0.36, -0.44, 0.42), (-0.36, -0.44, 0.16)),
        ('calf_br', 'thigh_br', (0.36, -0.44, 0.42), (0.36, -0.44, 0.16)),
        ('foot_fl', 'calf_fl', (-0.36, 0.44, 0.16), (-0.36, 0.36, 0.06)),
        ('foot_fr', 'calf_fr', (0.36, 0.44, 0.16), (0.36, 0.36, 0.06)),
        ('foot_bl', 'calf_bl', (-0.36, -0.44, 0.16), (-0.36, -0.52, 0.06)),
        ('foot_br', 'calf_br', (0.36, -0.44, 0.16), (0.36, -0.52, 0.06)),
    ]
    arm, _ = build_bones('Beast.Rig', spec)
    bind(mesh, arm, [b[0] for b in spec])
    return mesh, arm, spec


def animate_beast(arm):
    rig = arm
    scene = bpy.context.scene
    scene.render.fps = 30

    action = new_action('Idle', rig)
    set_action(rig, action)
    clear_pose(rig)
    for frame in range(1, 61):
        t = (frame - 1) / 30.0
        breathe = math.sin(t * 1.5)
        p = rig.pose.bones
        p['root'].location = (0, 0, 0.012 * breathe)
        p['spine'].rotation_euler = (0.02 * breathe, 0.05 * math.sin(t * 0.8), 0)
        p['chest'].rotation_euler = (0.02 * breathe, 0.06 * math.sin(t * 0.8), 0)
        p['neck'].rotation_euler = (-0.05 * breathe, 0.08 * math.sin(t * 1.1), 0)
        p['head'].rotation_euler = (0.04 * breathe, 0.12 * math.sin(t * 1.1), 0.03 * math.sin(t * 0.7))
        p['jaw'].rotation_euler = (0.06 + 0.05 * breathe, 0, 0)
        p['tail1'].rotation_euler = (0, 0.12 * math.sin(t * 1.3), 0)
        p['tail2'].rotation_euler = (0, 0.16 * math.sin(t * 1.3 - 0.5), 0)
        for bone in rig.pose.bones:
            bone.keyframe_insert('location', frame=frame)
            bone.keyframe_insert('rotation_euler', frame=frame)
    smooth_curves(action)
    action['loop'] = True

    action = new_action('Walk', rig)
    set_action(rig, action)
    clear_pose(rig)
    for frame in range(1, 32):
        phase = (frame - 1) / 31.0 * math.tau
        step = math.sin(phase)
        lift = [max(0.0, math.sin(phase + off)) for off in (0.0, 3.14159, 3.14159, 0.0)]
        p = rig.pose.bones
        p['root'].location = (0, 0, 0.035 * abs(math.cos(phase)))
        p['hips'].rotation_euler = (0, 0.06 * step, 0)
        p['spine'].rotation_euler = (0.03, -0.05 * step, 0)
        p['neck'].rotation_euler = (-0.06, -0.06 * step, 0)
        p['head'].rotation_euler = (0.03, -0.10 * step, 0)
        p['tail1'].rotation_euler = (0, 0.16 * step, 0)
        p['tail2'].rotation_euler = (0, 0.20 * step, 0)
        names = ('thigh_fl', 'thigh_fr', 'thigh_bl', 'thigh_br')
        calves = ('calf_fl', 'calf_fr', 'calf_bl', 'calf_br')
        feet = ('foot_fl', 'foot_fr', 'foot_bl', 'foot_br')
        for i in range(4):
            p[names[i]].rotation_euler = (lift[i] * 0.55 * (1 if i < 2 else -1), 0, 0)
            p[calves[i]].rotation_euler = (-lift[i] * 0.75, 0, 0)
            p[feet[i]].rotation_euler = (lift[i] * 0.35, 0, 0)
        for bone in rig.pose.bones:
            bone.keyframe_insert('location', frame=frame)
            bone.keyframe_insert('rotation_euler', frame=frame)
    smooth_curves(action)
    action['loop'] = True

    action = new_action('Attack', rig)
    set_action(rig, action)
    clear_pose(rig)
    keys = [
        (1, 0.00, 0.00, 0.00, 0.00),
        (7, -0.22, 0.30, 0.10, 0.45),
        (13, 0.30, -0.16, -0.16, 0.05),
        (19, 0.12, -0.06, -0.06, 0.02),
        (24, 0.00, 0.00, 0.00, 0.00),
    ]
    for frame, pitch, lunge, head, jaw in keys:
        p = rig.pose.bones
        p['root'].location = (0, lunge * 0.30, -abs(lunge) * 0.10)
        p['spine'].rotation_euler = (pitch, 0, 0)
        p['chest'].rotation_euler = (pitch * 0.7, 0, 0)
        p['neck'].rotation_euler = (-pitch * 0.8, head * 0.4, 0)
        p['head'].rotation_euler = (pitch * 0.4, head, 0)
        p['jaw'].rotation_euler = (0.08 + jaw * 0.6, 0, 0)
        p['tail1'].rotation_euler = (0, 0.18 + pitch * 0.4, 0)
        p['tail2'].rotation_euler = (0, 0.22 + pitch * 0.5, 0)
        for i in range(4):
            names = ('thigh_fl', 'thigh_fr', 'thigh_bl', 'thigh_br')
            calves = ('calf_fl', 'calf_fr', 'calf_bl', 'calf_br')
            front = i < 2
            p[names[i]].rotation_euler = ((0.22 if front else -0.22) + pitch * 0.2, 0, 0)
            p[calves[i]].rotation_euler = (-0.30 - abs(pitch) * 0.3, 0, 0)
        for bone in rig.pose.bones:
            bone.keyframe_insert('location', frame=frame)
            bone.keyframe_insert('rotation_euler', frame=frame)
    smooth_curves(action)
    action['loop'] = False


# --------------------------------------------------------------------------
# export
# --------------------------------------------------------------------------
def export_unit(name, mesh, arm, destination):
    scene = bpy.context.scene
    scene.frame_set(1)
    bpy.ops.object.select_all(action='DESELECT')
    mesh.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    path = destination / (name + '.glb')
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB',
                              use_selection=True, export_apply=True,
                              export_animations=True, export_animation_mode='ACTIONS',
                              export_skins=True, export_morph=False,
                              export_materials='EXPORT', export_cameras=False,
                              export_lights=False, export_force_sampling=True,
                              export_frame_range=False, export_extras=True)
    mesh.data.calc_loop_triangles()
    return {
        'asset': name,
        'triangles': len(mesh.data.loop_triangles),
        'vertices': len(mesh.data.vertices),
        'bones': len(arm.data.bones),
        'animations': [(a.name, list(a.frame_range)) for a in bpy.data.actions],
        'bytes': path.stat().st_size,
    }


def main():
    import json
    from pathlib import Path
    root = Path(__file__).resolve().parents[2]
    destination = root / 'android/app/src/main/assets/arena'
    destination.mkdir(parents=True, exist_ok=True)
    master_dir = root / 'assets/arena/blender'
    master_dir.mkdir(parents=True, exist_ok=True)

    report = []
    # Each unit is authored into its own master file so the two rigs keep
    # their own Idle / Walk / Attack action names without Blender renaming
    # them to "Idle.001" and breaking the runtime lookup.
    mesh, arm, _ = author_minion()
    animate_minion(arm)
    report.append(export_unit('minion', mesh, arm, destination))
    bpy.ops.wm.save_as_mainfile(filepath=str(master_dir / 'unit-minion.blend'))

    mesh, arm, _ = author_beast()
    animate_beast(arm)
    report.append(export_unit('beast', mesh, arm, destination))
    bpy.ops.wm.save_as_mainfile(filepath=str(master_dir / 'unit-beast.blend'))

    out = root / 'output/unit-library-070'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'export-report.json').write_text(json.dumps(report, indent=2))
    print('PASS: unit library exported')
    for item in report:
        print(item)


if __name__ == '__main__':
    main()

"""Render selected authored poses with the review camera already in a master."""
import argparse
import sys
from pathlib import Path
import bpy
from mathutils import Vector

parser = argparse.ArgumentParser()
parser.add_argument('--output', required=True)
parser.add_argument('--frames', nargs='+', type=int, default=[90])
parser.add_argument('--portrait', action='store_true')
args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
output = Path(args.output).resolve()
output.parent.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.camera = bpy.data.objects['ReviewCamera']
scene.render.engine = 'CYCLES'
scene.cycles.samples = 32
scene.render.resolution_x, scene.render.resolution_y = 900, 1100
scene.render.resolution_percentage = 100
for frame in args.frames:
    scene.frame_set(frame)
    if args.portrait:
        rig = next(o for o in scene.objects if o.type == 'ARMATURE')
        head = rig.pose.bones['head']
        center = rig.matrix_world @ head.matrix @ Vector((0, head.length*.55, 0))
        center.z -= .10
        scene.camera.location = center + Vector((.13, -3, .02))
        scene.camera.rotation_euler = (center-scene.camera.location).to_track_quat('-Z','Y').to_euler()
        scene.camera.data.type = 'ORTHO'
        scene.camera.data.ortho_scale = .43
    scene.render.filepath = str(output) + '-frame-' + str(frame) + '.png'
    bpy.ops.render.render(write_still=True)
    print('RENDERED_REVIEW', scene.render.filepath, flush=True)

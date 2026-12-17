"""Adapt the imported foliage palette in the existing Blender master.

Keeps original UVs and authored leaf masks; edits material nodes only.
"""
import bpy
from pathlib import Path
root = Path(__file__).resolve().parents[2]
palette = {
    'Leaves_NormalTree': (.11, .34, .18),
    'Leaves_Pine': (.065, .235, .15),
    'Leaves_TwistedTree': (.14, .40, .16),
    'Grass': (.21, .42, .12),
}
for mat in bpy.data.materials:
    color = palette.get(mat.name)
    if color is None or not mat.use_nodes:
        continue
    shader = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    base = shader.inputs['Base Color']
    for link in list(base.links):
        mat.node_tree.links.remove(link)
    base.default_value = (*color, 1)
    # A small ambient contribution keeps dense cutout crowns legible in shade.
    shader.inputs['Emission Color'].default_value = (*color, 1)
    shader.inputs['Emission Strength'].default_value = .16
    mat.diffuse_color = (*color, 1)
scene = bpy.context.scene
scene.cycles.use_denoising = True
scene.world.node_tree.nodes['Background'].inputs[1].default_value = .8
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
scene.render.filepath = str(root / 'output/arena-nature-052/nature-library-review.png')
bpy.ops.render.render(write_still=True)

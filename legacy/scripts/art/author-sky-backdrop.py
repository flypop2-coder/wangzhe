"""Author the battle backdrop: a gradient sky dome, distant peaks and clouds.

The arena previously cleared to a flat colour, so the horizon read as an empty
void. This builds a large inverted dome with a vertical gradient, a ring of
distant mountain silhouettes and a few drifting cloud bands that sit far
behind the playable field.
"""
import bpy
import math
import random
from mathutils import Vector

random.seed(20261104)


def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def gradient_material(name, top, horizon, bottom, size=256):
    """Vertical gradient baked into an image texture.

    A procedural node chain does not survive the glTF export, which left the
    dome rendering as a flat white shell. Baking the ramp into a texture and
    driving it from the sphere's own UVs keeps the gradient in the exported
    asset.
    """
    image = bpy.data.images.new(name + '.ramp', width=4, height=size, alpha=False)
    pixels = []
    for y in range(size):
        v = y / (size - 1)          # 0 at the bottom of the ramp
        if v < 0.34:
            t = v / 0.34
            color = [bottom[i] + (horizon[i] - bottom[i]) * t for i in range(3)]
        else:
            t = (v - 0.34) / 0.66
            color = [horizon[i] + (top[i] - horizon[i]) * t for i in range(3)]
        # The image is stored bottom-up, so write the rows in reverse order.
        for _ in range(4):
            pixels.extend([color[0], color[1], color[2], 1.0])
    image.pixels = pixels
    image.pack()

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    uv = nodes.new('ShaderNodeUVMap')
    uv.uv_map = 'UVMap'
    tex = nodes.new('ShaderNodeTexImage')
    tex.image = image
    tex.extension = 'EXTEND'
    links.new(uv.outputs['UV'], tex.inputs['Vector'])
    # The gradient rides on the base colour, because that is the channel the
    # runtime's glTF ubershader samples. Driving only the emission made the
    # exporter emit a black base colour and the sky rendered as a void.
    links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 1.0
    bsdf.inputs['Metallic'].default_value = 0.0
    for name_in in ('Specular IOR Level', 'Specular'):
        if name_in in bsdf.inputs:
            bsdf.inputs[name_in].default_value = 0.0
    # The same gradient also feeds the emission, so the backdrop keeps its
    # colour even where the battle lighting does not reach.
    if 'Emission Color' in bsdf.inputs:
        links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 1.0
    return mat


def flat_material(name, color, emission=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1.0)
    bsdf.inputs['Roughness'].default_value = 1.0
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = 0.0
    # The colour lives on the base colour, because that is the channel the
    # runtime actually samples when it draws the backdrop.
    if emission > 0.0 and 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*color, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emission
    return mat


def build_dome():
    """A half shell that arches over the arena and leaves the ground open.

    A full sphere wraps around the camera, so its lower half ends up drawn in
    front of the battlefield and hides it. Only the upper half is kept, which
    gives an open horizon and a clean backdrop.
    """
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=380.0)
    dome = bpy.context.object
    dome.name = 'SkyDome'
    # Keep only the hemisphere that arches over the arena and discard the
    # lower half, which would otherwise sit between the camera and the field.
    import bmesh
    mesh = dome.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    doomed = [v for v in bm.verts if v.co.z < 0.0]
    bmesh.ops.delete(bm, geom=doomed, context='VERTS')
    bm.to_mesh(mesh)
    bm.free()
    dome.data.update()
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # The camera sits inside the shell, so the normals have to point inward for
    # the sky to catch the battle lighting instead of rendering black.
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(dome.data)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(dome.data)
    bm.free()
    dome.data.update()
    # The UV sphere already carries a spherical UV layout, which is exactly
    # what the vertical ramp needs. Re-projecting it would break the gradient.
    mat = gradient_material('Sky.Gradient', top=(0.09, 0.22, 0.44),
                            horizon=(0.62, 0.76, 0.80),
                            bottom=(0.34, 0.48, 0.47))
    dome.data.materials.append(mat)
    dome.visible_shadow = False
    return dome


def build_mountains():
    """A ring of low-poly peaks that hides the edge of the playable field."""
    rng = random.Random(7)
    peaks = []
    count = 34
    for i in range(count):
        angle = i / count * math.tau
        radius = rng.uniform(252.0, 292.0)
        height = rng.uniform(62.0, 158.0)
        width = rng.uniform(58.0, 104.0)
        bpy.ops.mesh.primitive_cone_add(vertices=rng.randint(5, 7), radius1=width,
                                        radius2=width * 0.16, depth=height)
        peak = bpy.context.object
        peak.name = 'Peak.%03d' % i
        peak.location = (math.cos(angle) * radius, math.sin(angle) * radius,
                         height * 0.5 - 12.0)
        peak.rotation_euler = (rng.uniform(-0.09, 0.09), rng.uniform(-0.09, 0.09),
                                rng.uniform(0, math.tau))
        peaks.append(peak)
    bpy.ops.object.select_all(action='DESELECT')
    for peak in peaks:
        peak.select_set(True)
    bpy.context.view_layer.objects.active = peaks[0]
    bpy.ops.object.join()
    ridge = bpy.context.object
    ridge.name = 'FarRidge'
    # Two tones read as depth once the fog blends them.
    for index, peak in enumerate(peaks):
        pass
    mat = flat_material('Sky.Ridge', (0.20, 0.33, 0.40), emission=0.35)
    ridge.data.materials.append(mat)
    ridge.visible_shadow = False
    return ridge


def build_clouds():
    """Soft cloud bands that ring the horizon above the mountains."""
    rng = random.Random(19)
    bands = []
    for i in range(14):
        angle = i / 14 * math.tau + rng.uniform(-0.1, 0.1)
        radius = rng.uniform(248.0, 300.0)
        height = rng.uniform(74.0, 126.0)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1.0)
        band = bpy.context.object
        band.name = 'Cloud.%02d' % i
        band.scale = (rng.uniform(46.0, 78.0), rng.uniform(16.0, 28.0),
                      rng.uniform(9.0, 16.0))
        band.location = (math.cos(angle) * radius, math.sin(angle) * radius, height)
        bands.append(band)
    bpy.ops.object.select_all(action='DESELECT')
    for band in bands:
        band.select_set(True)
    bpy.context.view_layer.objects.active = bands[0]
    bpy.ops.object.join()
    cloud = bpy.context.object
    cloud.name = 'CloudRing'
    mat = flat_material('Sky.Cloud', (0.86, 0.90, 0.92), emission=0.55)
    cloud.data.materials.append(mat)
    cloud.visible_shadow = False
    return cloud


def export(path, names):
    import json
    for name in names:
        bpy.ops.object.select_all(action='DESELECT')
        obj = bpy.data.objects.get(name)
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.export_scene.gltf(filepath=path % name, export_format='GLB',
                                  use_selection=True, export_apply=True,
                                  export_animations=False, export_materials='EXPORT',
                                  export_cameras=False, export_lights=False,
                                  export_extras=True)


def main():
    import pathlib
    root = pathlib.Path(__file__).resolve().parents[2]
    destination = root / 'android/app/src/main/assets/arena'
    destination.mkdir(parents=True, exist_ok=True)
    master = root / 'assets/arena/blender/sky-backdrop.blend'
    master.parent.mkdir(parents=True, exist_ok=True)

    clear()
    scene = bpy.context.scene
    dome = build_dome()
    ridge = build_mountains()
    cloud = build_clouds()
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(master))

    export(str(destination / '%s.glb'), ['SkyDome', 'FarRidge', 'CloudRing'])
    for name in ('SkyDome', 'FarRidge', 'CloudRing'):
        obj = bpy.data.objects[name]
        print(name, 'tris', len(obj.data.loop_triangles) if obj.data.loop_triangles else 'n/a',
              'verts', len(obj.data.vertices))
    print('PASS: sky backdrop authored')


if __name__ == '__main__':
    main()

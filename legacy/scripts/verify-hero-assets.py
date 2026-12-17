import bpy
import json
from pathlib import Path

root=Path(__file__).resolve().parents[1]
report=[]
for name in ('lingxiao','yueli','chiyan'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root/'assets/heroes'/f'{name}.glb'))
    objects=[obj for obj in bpy.data.objects if obj.type=='MESH']
    assert len(objects)==6, (name,len(objects))
    assert len(bpy.data.actions)>0, name
    vertices=sum(len(obj.data.vertices) for obj in objects)
    assert vertices>5000, (name,vertices)
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'assets/heroes'/f'{name}.blend'))
    report.append({'hero':name,'mesh_parts':len(objects),'vertices_in_blender':vertices,'animation_actions':len(bpy.data.actions)})
(root/'output/device-visual-qa/model-validation.json').write_text(json.dumps(report,indent=2))
print('PASS:',json.dumps(report))

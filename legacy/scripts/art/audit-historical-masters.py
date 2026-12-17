"""Read Blender-authored shapes and rig bounds for review; no source writes."""
import argparse, bpy, json, hashlib, sys
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser()
parser.add_argument('--output', default=str(root/'output/hero-refinement/2026-09-09/historical-masters-audit.json'))
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
reports=[]
for name in ('hanxin','liubang','xiaohe','xiangyu','qinshihuang'):
    bpy.ops.wm.open_mainfile(filepath=str(root/'assets/heroes/blender'/(name+'-master.blend')), load_ui=False, use_scripts=False)
    scene=bpy.context.scene; scene.frame_set(90)
    body=bpy.data.objects[name+'.Body']; rig=bpy.data.objects[name+'.Rig']
    targets={k.name:round(k.value,4) for k in body.data.shape_keys.key_blocks if k.value and not k.name.startswith('$')}
    evaluated=body.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh=evaluated.to_mesh()
    points=[tuple(evaluated.matrix_world@v.co) for v in mesh.vertices]
    geometry_hash=hashlib.sha256(repr(points).encode()).hexdigest()
    bounds=[[min(p[a] for p in points),max(p[a] for p in points)] for a in range(3)]
    evaluated.to_mesh_clear()
    reports.append(dict(hero=name,targets=targets,geometry_sha256=geometry_hash,bounds=bounds,
        head=list(rig.matrix_world@rig.pose.bones['head'].head),
        head_tail=list(rig.matrix_world@rig.pose.bones['head'].tail),
        bones=len(rig.data.bones),actions=[a.name for a in bpy.data.actions]))
out=Path(args.output).resolve()
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps(reports,ensure_ascii=False,indent=2))
print(out)

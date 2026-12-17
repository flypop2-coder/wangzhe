"""Import an authored equipment mesh into an existing Blender character master."""
from pathlib import Path
import bpy, sys
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

root=Path(__file__).resolve().parents[2]
name=sys.argv[sys.argv.index('--')+1]
body=bpy.data.objects[name+'.Body']
equipment='culturalibre_magic_sceptre' if name=='yueli' else 'joepal_crude_sword'
if any(equipment in obj.name for obj in bpy.data.objects):
    raise RuntimeError('Equipment is already present; edit it in Blender')
path=Path(LocationService.get_user_data())/'clothes'/equipment/(equipment+'.mhclo')
bpy.context.scene.frame_set(90)
obj=HumanService.add_mhclo_asset(str(path),body,subdiv_levels=0,material_type='MAKESKIN')
obj['source_asset']=str(path)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath)
print('Imported equipment',obj.name)

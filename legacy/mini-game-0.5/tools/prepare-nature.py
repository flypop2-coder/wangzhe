"""Repackage existing CC0 Quaternius assets with external mobile-sized textures.
External PNGs use tt.createImage; no Blob / object URL APIs are needed on device.
"""
import json,struct,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1];src=root/'legacy/android/app/src/main/assets/arena';out=root/'douyin-mini-game/assets/nature';out.mkdir(exist_ok=True)
for name in ['tree-canopy','road-a','grass-tall']:
 raw=(src/(name+'.glb')).read_bytes();length=struct.unpack_from('<I',raw,12)[0];data=json.loads(raw[20:20+length]);binary=raw[28+length:]
 image_views=set()
 for i,im in enumerate(data.get('images',[])):
  vi=im.pop('bufferView');image_views.add(vi);view=data['bufferViews'][vi];b=binary[view.get('byteOffset',0):view.get('byteOffset',0)+view['byteLength']]
  file=out/(name+'-'+str(i)+'.png');file.write_bytes(b);im['uri']='assets/nature/'+file.name;im.pop('mimeType',None)
  subprocess.run(['sips','-Z','512' if name=='road-a' else '256',str(file)],check=True,capture_output=True)
 remap={};views=[];newbin=bytearray()
 for i,v in enumerate(data['bufferViews']):
  if i in image_views:continue
  remap[i]=len(views);start=v.get('byteOffset',0);chunk=binary[start:start+v['byteLength']];v['byteOffset']=len(newbin);newbin.extend(chunk)
  while len(newbin)%4:newbin.append(0)
  views.append(v)
 for acc in data.get('accessors',[]):
  if 'bufferView' in acc:acc['bufferView']=remap[acc['bufferView']]
 data['bufferViews']=views;data['buffers'][0]['byteLength']=len(newbin);j=json.dumps(data,separators=(',',':')).encode();j+=b' ' *((-len(j))%4)
 result=struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(newbin))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(newbin),0x004e4942)+newbin
 (out/(name+'.glb')).write_bytes(result);print(name,len(result))

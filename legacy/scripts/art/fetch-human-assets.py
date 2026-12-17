"""Retrieve a small selection of CC0 MakeHuman assets using verified ZIP byte ranges."""
from pathlib import Path
import struct,subprocess,zlib,json,sys
ROOT=Path(__file__).resolve().parents[2]
URL='https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip'
tail_path=ROOT/'output/hero-refinement/makehuman-archive-tail.bin';total=280737770
tail_path.parent.mkdir(parents=True,exist_ok=True)
if not tail_path.exists():
 subprocess.run(['/usr/bin/curl','-fsSL','--connect-timeout','15','--max-time','120','--max-filesize','140000','-r',f'{total-131072}-{total-1}',URL,'-o',str(tail_path)],check=True)
tail=tail_path.read_bytes()
eocd=struct.unpack_from('<4s4H2IH',tail,tail.rfind(b'PK\x05\x06'));pos=eocd[6]-(total-len(tail));entries={}
while tail[pos:pos+4]==b'PK\x01\x02':
 h=struct.unpack_from('<4s6H3I5H2I',tail,pos);name=tail[pos+46:pos+46+h[10]].decode();entries[name]=h;pos+=46+h[10]+h[11]+h[12]
names=['skins/young_asian_male/young_lightskinned_male_diffuse3.png','skins/young_asian_female/young_lightskinned_female_diffuse3.png','skins/young_asian_male/young_asian_male.mhmat','skins/young_asian_female/young_asian_female.mhmat','eyes/high-poly/high-poly.obj','eyes/high-poly/high-poly.mhclo','eyes/materials/bluegreen_eye.png','eyes/materials/brown_eye.png']
if '--hair' in sys.argv:
 names=[f'hair/{style}/{style}{suffix}' for style in ['ponytail01','long01','short02'] for suffix in ['.obj','.mhclo','.mhmat','_diffuse.png']]
folder=ROOT/'assets/source/makehuman';folder.mkdir(parents=True,exist_ok=True)
manifest_path=folder/'selection-provenance.json'
manifest=json.loads(manifest_path.read_text()) if manifest_path.exists() else []
records={item['member']:item for item in manifest}
for name in names:
 h=entries[name];dest=folder/Path(name).name
 records[name]={'source_archive':URL,'member':name,'local':dest.name,'crc32':h[7]}
 if dest.exists() and len(dest.read_bytes())==h[9] and zlib.crc32(dest.read_bytes())==h[7]:print('Verified cache',name,flush=True);continue
 offset=h[-1];end=offset+h[8]+4096;temp=ROOT/'output/hero-refinement/asset-range.bin'
 subprocess.run(['/usr/bin/curl','-fsSL','--connect-timeout','15','--max-time','120','--max-filesize',str(h[8]+10000),'-r',f'{offset}-{end}',URL,'-o',str(temp)],check=True)
 chunk=temp.read_bytes();assert chunk[:4]==b'PK\x03\x04';nl,el=struct.unpack_from('<HH',chunk,26);assert chunk[30:30+nl].decode()==name
 data=chunk[30+nl+el:30+nl+el+h[8]];data=zlib.decompress(data,-15) if h[4]==8 else data
 assert len(data)==h[9] and zlib.crc32(data)==h[7]
 dest.write_bytes(data);print('Verified',name,len(data),flush=True)
 manifest_path.write_text(json.dumps(list(records.values()),indent=2))
manifest_path.write_text(json.dumps(list(records.values()),indent=2))

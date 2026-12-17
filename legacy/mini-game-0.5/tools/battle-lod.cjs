// Bake secondary index buffers offline. Runtime still reads one GLB per asset.
// Run after tools/prepare-nature.py and tools/author-heroes.py.
const {MeshoptSimplifier: simplify}=require('../douyin-mini-game/node_modules/meshoptimizer');
const fs=require('node:fs'),path=require('node:path');
const assets=path.resolve(__dirname,'../douyin-mini-game/assets');
function bake(file,ratio,error){
 const raw=fs.readFileSync(file),start=raw.readUInt32LE(12)+20;
 const doc=JSON.parse(raw.toString('utf8',20,start)),bin=raw.subarray(start+8);
 const parts=[bin];let bytes=bin.length,before=0,after=0;
 const access=id=>{
  const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
  if(v.byteStride)throw Error('Expected planar attributes');
  const type=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
  return new type(bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*(a.type==='VEC3'?3:1));
 };
 for(const mesh of doc.meshes)for(const p of mesh.primitives){
  if(p.extras?.battleIndex!=null)return;
  const verts=access(p.attributes.POSITION),indices=access(p.indices);
  before+=indices.length;
  if(indices.length<=96){after+=indices.length;continue;}
  const target=Math.max(72,Math.floor(indices.length*ratio/3)*3);
  const [reduced]=simplify.simplify(new Uint32Array(indices),verts,3,target,error,['Prune']);
  if(!reduced.length||reduced.length>=indices.length*.97){after+=indices.length;continue;}
  after+=reduced.length;
  const data=new Uint16Array(reduced);
  if(reduced.some(v=>v>65535))throw Error('16-bit limit');
  const chunk=Buffer.alloc((data.byteLength+3)&~3);
  Buffer.from(data.buffer).copy(chunk);parts.push(chunk);
  const view=doc.bufferViews.push({buffer:0,byteOffset:bytes,byteLength:data.byteLength,target:34963})-1;
  bytes+=chunk.length;
  const id=doc.accessors.push({bufferView:view,componentType:5123,count:data.length,type:'SCALAR'})-1;
  p.extras={...p.extras,battleIndex:id};
 }
 doc.buffers[0].byteLength=bytes;
 const json=Buffer.from(JSON.stringify(doc)),padded=Buffer.alloc((json.length+3)&~3,32);json.copy(padded);
 const prefix=Buffer.from(raw.subarray(0,20)),suffix=Buffer.from(raw.subarray(start,start+8));
 prefix.writeUInt32LE(28+padded.length+bytes,8);prefix.writeUInt32LE(padded.length,12);suffix.writeUInt32LE(bytes,0);
 fs.writeFileSync(file,Buffer.concat([prefix,padded,suffix,...parts]));
 console.log(path.basename(file),before/3,'->',after/3);
}
simplify.ready.then(()=>{
 for(const name of require('../douyin-mini-game/src/characters').roster.map(h=>h.id))bake(path.join(assets,'models',name+'.glb'),.24,.029);
 for(const [name,ratio,err] of [['tree-canopy',.19,.1],['grass-tall',.16,.06]])bake(path.join(assets,'nature',name+'.glb'),ratio,err);
});

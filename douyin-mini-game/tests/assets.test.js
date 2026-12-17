const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
function glb(file){const b=fs.readFileSync(file);assert.equal(b.readUInt32LE(0),0x46546c67);assert.equal(b.readUInt32LE(8),b.length);return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());}
test('every hero GLB has an articulated head and four limbs, and mobile-sized geometry',()=>{
 for(const name of require('../src/characters').roster.map(h=>h.id)){const file=path.join(root,'assets/models',name+'.glb'),data=glb(file);for(const bone of ['Head','Body','ArmL','ArmR','LegL','LegR'])assert.ok(data.nodes.some(n=>n.name===bone),name+': '+bone);assert.ok(fs.statSync(file).size<1200000);assert.ok(data.meshes.length>5);}
});
test('nature textures are external package files, with valid buffer references',()=>{
 for(const name of ['tree-canopy','road-a','grass-tall']){const data=glb(path.join(root,'assets/nature',name+'.glb'));for(const im of data.images||[]){assert.ok(im.uri&&!im.bufferView);assert.ok(fs.existsSync(path.join(root,im.uri)),im.uri);}for(const a of data.accessors){if(a.bufferView!==undefined)assert.ok(data.bufferViews[a.bufferView]);}}
});

test('battle index buffers reference existing vertices and fit their GLB ranges',()=>{
 const names=require('../src/characters').roster.map(h=>'models/'+h.id).concat(['nature/tree-canopy','nature/grass-tall']);
 for(const name of names){
  const filename=path.join(root,'assets',name+'.glb'),doc=glb(filename),b=fs.readFileSync(filename),start=b.readUInt32LE(12)+28;
  let full=0,low=0;
  for(const mesh of doc.meshes)for(const p of mesh.primitives){
   const count=doc.accessors[p.indices].count,idx=p.extras?.battleIndex;full+=count;
   if(idx===undefined){low+=count;continue;}
   const accessor=doc.accessors[idx],view=doc.bufferViews[accessor.bufferView],positions=doc.accessors[p.attributes.POSITION].count;
   assert.equal(accessor.componentType,5123);assert.equal(accessor.count%3,0);assert.equal(view.byteLength,accessor.count*2);
   assert.ok(start+view.byteOffset+view.byteLength<=b.length);
   const a=new Uint16Array(b.buffer,b.byteOffset+start+view.byteOffset,accessor.count);
   assert.ok(a.every(i=>i<positions));low+=a.length;
  }
  assert.ok(low>0&&low<full*.62,name+' should use a lower-detail battle mesh');
 }
});

test('both eye states and hero-specific joints ship in the exported models',()=>{
 const details={niulai:['Bell','Stalk','Tail'],naiwa:['Laugh'],kangaroo:['Joey','Tail','EarL','EarR'],sentinel:['Crest','Nimbus']};
 for(const [id,parts] of Object.entries(details)){
  const hero=glb(path.join(root,'assets/models',id+'.glb'));
  const joint=name=>hero.nodes.find(n=>n.name===name);
  for(const name of ['EyeL','EyeR','ClosedL','ClosedR',...parts]){
   const node=joint(name);
   assert.ok(node?.children?.length,id+' lacks '+name);
   if(/^(Eye|Closed)/.test(name))assert.ok(joint('Head').children.includes(hero.nodes.indexOf(node)));
  }
 }
});

import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

async function loadDetail(gltf,scenery=false){
 const pending=[];
 gltf.scene.traverse(obj=>{
  if(!obj.isMesh)return;
  const g=obj.geometry,id=g.userData.battleIndex;
  if(id==null)return;
  pending.push(gltf.parser.getDependency('accessor',id).then(index=>{
   if(scenery)g.setIndex(index);
   else g.userData.battle=index;
  }));
 });
 await Promise.all(pending);
 return gltf.scene;
}

export class ArtLibrary {
 constructor(platform){this.platform=platform;this.models=[];this.textures={};this.done=0;this.total=0;this.nature={};this.errors=[];}
 async binary(path){
  if(this.platform.readBinary)return this.platform.readBinary(path);
  if(this.platform.getFileSystemManager)return new Promise((resolve,reject)=>this.platform.getFileSystemManager().readFile({filePath:path,success:r=>resolve(r.data),fail:reject}));
  throw new Error('Platform readBinary is unavailable');
 }
 texture(path,repeat=1,normal=false){return new Promise((resolve,reject)=>{
  const image=this.platform.createImage();image.onload=()=>{const tex=new THREE.Texture(image);tex.colorSpace=normal?THREE.NoColorSpace:THREE.SRGBColorSpace;if(repeat){tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(repeat,repeat);tex.anisotropy=4;}
   else {tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter;tex.magFilter=THREE.LinearFilter;}tex.needsUpdate=true;resolve(tex);};image.onerror=()=>reject(new Error('Unable to load '+path));image.src=path;
 });}
 async load(){
  const manager=new THREE.LoadingManager();
  manager.addHandler(/\.(png|jpe?g)$/i,{load:(path,ok,progress,fail)=>{const image=this.platform.createImage(),texture=new THREE.Texture(image);image.onload=()=>{texture.needsUpdate=true;ok(texture);};image.onerror=()=>fail(new Error('Unable to load '+path));image.src=path;return texture;}});
  const names=['niulai','naiwa','kangaroo','sentinel'],loader=new GLTFLoader(manager);
  const jobs=names.map(async(name,i)=>{const binary=await this.binary('assets/models/'+name+'.glb');const gltf=await new Promise((resolve,reject)=>loader.parse(binary,'',resolve,reject));this.models[i]=await loadDetail(gltf);this.done++;});
  for(const asset of ['leafy_grass','mossy_rock','courtyard'])for(const channel of ['color','normal'])jobs.push((async()=>{this.textures[asset+'-'+channel]=await this.texture('assets/textures/'+asset+'-'+channel+'.jpg',1,channel==='normal');this.done++;})());
  jobs.push((async()=>{this.textures.sky=await this.texture('assets/textures/cloud-court.jpg',0);this.done++;})());
  for(const name of ['tree-canopy','road-a','grass-tall'])jobs.push((async()=>{const binary=await this.binary('assets/nature/'+name+'.glb');const gltf=await new Promise((resolve,reject)=>loader.parse(binary,'',resolve,reject));this.nature[name]=await loadDetail(gltf,true);this.done++;})());
  this.total=jobs.length;
  const results=await Promise.allSettled(jobs);this.errors=results.filter(r=>r.status==='rejected').map(r=>String(r.reason));if(this.errors.length)throw new Error(this.errors.join('; '));return this;
 }
}

import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {ArtLibrary} from './assets3d.mjs';
import field from './field.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildBattlefield,batch} from './terrain3d.mjs';
import {CombatFX,AimMarker} from './combat-fx.mjs';

// At battle distance one vertex-coloured mesh per joint retains the rig and
// avoids re-submitting every buckle, gemstone and seam on each of ten heroes.
function battleRig(source) {
 const rig=source.clone(true);
 const material=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.13,roughness:.57,envMapIntensity:.5});
 const parents=[];
 rig.traverse(n=>{if(n.children.some(ch=>ch.isMesh))parents.push(n);});
 for(const parent of parents){
  const parts=[];
  for(const o of [...parent.children]){
   if(!o.isMesh)continue;
   o.updateMatrix();
   const g=o.geometry.clone().applyMatrix4(o.matrix),base=o.material.color;
   if(o.geometry.userData.battle)g.setIndex(o.geometry.userData.battle);
   const color=g.attributes.color,values=new Float32Array(g.attributes.position.count*3);
   for(let i=0;i<g.attributes.position.count;i++){
    values[3*i]=base.r*(color?color.getX(i):1);
    values[3*i+1]=base.g*(color?color.getY(i):1);
    values[3*i+2]=base.b*(color?color.getZ(i):1);
   }
   for(const k of Object.keys(g.attributes))if(!['position','normal'].includes(k))g.deleteAttribute(k);
   g.setAttribute('color',new THREE.BufferAttribute(values,3));
   parts.push(g.index?g.toNonIndexed():g);parent.remove(o);
  }
  const merged=mergeGeometries(parts);
  parent.add(new THREE.Mesh(merged,material));
  parts.forEach(g=>g.dispose());
 }
 return rig;
}
function softShadow(){
 const pixels=new Uint8Array(64*64*4);
 for(let i=0;i<4096;i++){
  const d=((i%64-31.5)**2+(Math.floor(i/64)-31.5)**2)/1024;
  pixels[i*4+3]=Math.round(170*Math.max(0,1-d)**2);
 }
 const map=new THREE.DataTexture(pixels,64,64);map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
 return new THREE.MeshBasicMaterial({map,depthWrite:false,transparent:true,toneMapped:false});
}

export class Arena3D {
 constructor(canvas,hud,platform){
  this.canvas=canvas;this.hud=hud;this.objects=new Map();this.materials=new Map();this.readyState=false;this.error=null;this.effects=[];this.lastMatch=null;this.sceneryBatches=[];this.cullCenter=null;
  if(!canvas.addEventListener)canvas.addEventListener=()=>{};
  if(!canvas.removeEventListener)canvas.removeEventListener=()=>{};
  const context=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,stencil:false});
  if(!context)throw new Error('无法创建 WebGL 画布');
  this.renderer=new THREE.WebGLRenderer({canvas,context,antialias:true});
  this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
  this.renderer.autoClear=false;this.renderer.info.autoReset=false;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.scene=new THREE.Scene();this.battleSky=new THREE.Color('#587f87');this.scene.background=this.battleSky;this.scene.fog=new THREE.FogExp2('#698b88',.009);
  this.camera=new THREE.PerspectiveCamera(42,1,.15,300);
  this.ambient=new THREE.HemisphereLight('#c2e8ff','#4b5334',1.25);this.scene.add(this.ambient);
  this.sun=new THREE.DirectionalLight('#fff1d4',2.8);this.sun.position.set(-20,35,18);this.sun.castShadow=true;this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.camera.left=-28;this.sun.shadow.camera.right=28;this.sun.shadow.camera.top=28;this.sun.shadow.camera.bottom=-28;this.sun.shadow.camera.far=120;this.sun.shadow.bias=-.0004;this.sun.shadow.normalBias=.06;this.scene.add(this.sun,this.sun.target);
  this.rim=new THREE.DirectionalLight('#73d9f6',1.25);this.rim.position.set(8,7,-10);this.scene.add(this.rim);
  this.rebuildEnvironment();canvas.addEventListener('webglcontextrestored',()=>this.rebuildEnvironment());
  this.geo={sphere:new THREE.SphereGeometry(1,20,12),box:new THREE.BoxGeometry(1,1,1),cone:new THREE.ConeGeometry(1,1,10),cylinder:new THREE.CylinderGeometry(1,1,1,24),gem:new THREE.OctahedronGeometry(1),slab:new THREE.CylinderGeometry(1,1,1,6),rock:new THREE.IcosahedronGeometry(1,1)};
  this.geo.orbit=new THREE.TorusGeometry(1,.026,6,40);
  const rockPos=this.geo.rock.attributes.position;for(let i=0;i<rockPos.count;i++){const x=rockPos.getX(i),y=rockPos.getY(i),z=rockPos.getZ(i),n=1+.11*Math.sin(x*17+y*11+z*7);rockPos.setXYZ(i,x*n,y*n,z*n);}this.geo.rock.computeVertexNormals();
  this.geo.blades=new THREE.BufferGeometry();const verts=[];for(let j=0;j<5;j++){const a=j*2.4,x=Math.sin(a)*.35,z=Math.cos(a)*.35;verts.push(x-.12,0,z,x+.12,0,z,x+Math.sin(a)*.25,.7+(j%3)*.25,z+.12);}this.geo.blades.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));this.geo.blades.computeVertexNormals();
  this.world=new THREE.Group();this.scene.add(this.world);this.units=new THREE.Group();this.world.add(this.units);
  this.fx=new CombatFX(this.world);this.aimMarker=new AimMarker(this.world);this.aim=null;
  this.gallery=new THREE.Group();this.scene.add(this.gallery);this.galleryHeroes=[];this.geo.shadow=new THREE.PlaneGeometry(1,1);this.minions=[];this.towers=[];this.shadowMat=softShadow();
  this.hpGeo=new THREE.PlaneGeometry(2.5,.16);this.hpBg=new THREE.MeshBasicMaterial({color:'#101d23',depthTest:false});this.hpMats=['#39cfff','#ff5668','#63f593'].map(color=>new THREE.MeshBasicMaterial({color,depthTest:false,toneMapped:false}));
  this.overlayScene=new THREE.Scene();this.overlayCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  this.hudTexture=new THREE.CanvasTexture(hud);this.hudTexture.generateMipmaps=false;this.hudTexture.minFilter=THREE.LinearFilter;this.hudTexture.colorSpace=THREE.SRGBColorSpace;
  this.overlayScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({map:this.hudTexture,transparent:true,depthTest:false,depthWrite:false,toneMapped:false})));
  this.playerRing=new THREE.Mesh(new THREE.RingGeometry(1.05,1.13,48),new THREE.MeshBasicMaterial({color:'#d4faf1',transparent:true,opacity:.8,side:THREE.DoubleSide}));this.playerRing.rotation.x=-Math.PI/2;this.world.add(this.playerRing);
  this.warning=new THREE.Mesh(new THREE.RingGeometry(18.36,18.5,96),new THREE.MeshBasicMaterial({color:'#ff765d',transparent:true,opacity:.61,depthWrite:false,side:THREE.DoubleSide}));
  this.warning.rotation.x=-Math.PI/2;this.world.add(this.warning);
  this.recall=new THREE.Mesh(new THREE.TorusGeometry(1.9,.092,6,48),new THREE.MeshBasicMaterial({color:'#5eedff',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));
  this.recall.rotation.x=Math.PI/2;this.world.add(this.recall);
  this.art=new ArtLibrary(platform);this.ready=this.art.load().then(()=>{
   this.prepareMaterials();this.makeStage();this.rigs=this.art.models.map(battleRig);buildBattlefield(this,this.art.textures);
   this.galleryHeroes=this.art.models.map((_,i)=>{const h=this.hero(i);h.scale.setScalar([1.665,1.755,1.461,1.419][i]);h.traverse(o=>{if(o.isMesh)o.castShadow=true;});this.gallery.add(h);return h;});this.readyState=true;
  }).catch(error=>{this.error=String(error);console.error(error);});
 }
 rebuildEnvironment(){if(this.environment)this.environment.dispose();const pmrem=new THREE.PMREMGenerator(this.renderer),room=new RoomEnvironment();this.environment=pmrem.fromScene(room,.035);this.scene.environment=this.environment.texture;pmrem.dispose();room.dispose();}
 material(key,options){if(!this.materials.has(key))this.materials.set(key,new THREE.MeshStandardMaterial(options||{color:key,roughness:.78,envMapIntensity:.45}));return this.materials.get(key);}
 mesh(parent,shape,color,pos=[0,0,0],scale=[1,1,1]){const m=new THREE.Mesh(this.geo[shape],typeof color==='string'?this.material(color):color);m.position.set(...pos);m.scale.set(...scale);m.receiveShadow=true;parent.add(m);return m;}
 prepareMaterials(){
  const bytes=new Uint8Array(64*64*4);let seed=124;for(let i=0;i<64*64;i++){seed=(seed*1664525+1013904223)>>>0;const v=90+(seed%100);bytes.set([v,v,v,255],i*4);}const bump=new THREE.DataTexture(bytes,64,64);bump.wrapS=bump.wrapT=THREE.RepeatWrapping;bump.repeat.set(12,12);bump.needsUpdate=true;this.skinTexture=bump;
  const seen=new Set();for(const model of this.art.models)model.traverse(o=>{if(!o.isMesh)return;o.receiveShadow=true;
   const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats){if(seen.has(m))continue;seen.add(m);m.envMapIntensity=.65;if(/Fur/.test(m.name)){m.roughness=.87;
    // Local-space fibres keep a consistent grain on sculpted parts without UVs.
    m.onBeforeCompile=shader=>{
     shader.uniforms.grain={value:bump};
     shader.vertexShader='varying vec3 furP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n furP=position;');
     shader.fragmentShader='uniform sampler2D grain; varying vec3 furP;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=vec2(furP.x+.46*furP.z,furP.y-.37*furP.z);
      float fibre=texture2D(grain,p*vec2(1.57,.43)).r-.54;
      float fluff=texture2D(grain,p*.229).r-.54;
      diffuseColor.rgb*=1.+fibre*.56+fluff*.29;
     `);
    };
    m.customProgramCacheKey=()=> 'soft-fur';
   }
   if(/Eye|Iris/.test(m.name))m.envMapIntensity=1.4;if(/Gold/.test(m.name))m.envMapIntensity=1.05;}
  });
 }
 hero(style,battle=false){
  const h=(battle?this.rigs:this.art.models)[style].clone(true);const root=new THREE.Group();root.add(h);
  const joint=name=>h.getObjectByName(name);
  const pair=name=>['L','R'].map(s=>joint(name+s));
  root.userData={style,model:h,body:joint('Body'),head:joint('Head'),arms:pair('Arm'),legs:pair('Leg'),
   tail:joint('Tail'),ears:pair('Ear'),eyes:pair('Eye'),closed:pair('Closed'),sash:joint('Sash'),crest:joint('Crest'),
   bell:joint('Bell'),stalk:joint('Stalk'),laugh:joint('Laugh'),joey:joint('Joey'),nimbus:joint('Nimbus')};
  return root;
 }
 makeStage(){
  const t=this.art.textures;
  const slate=this.material('stage-slate',{color:'#496579',roughness:.59,metalness:.22,map:t['courtyard-color'],normalMap:t['courtyard-normal'],normalScale:new THREE.Vector2(.34,.34)});
  const bronze=this.material('bronze',{color:'#bb7a39',roughness:.32,metalness:.76});
  const gold=this.material('gold-filigree',{color:'#ffc56c',roughness:.31,metalness:.61});
  const jade=this.material('jade',{color:'#1ba3a5',roughness:.18,metalness:.45,emissive:'#32dfdf',emissiveIntensity:.65});
  const stand=new THREE.Group();this.gallery.add(stand);
  this.mesh(stand,'cylinder','#102938',[0,-.76,0],[6.35,1,6.35]);
  this.mesh(stand,'cylinder',bronze,[0,-.38,0],[6.19,.3,6.19]);
  this.mesh(stand,'cylinder',slate,[0,-.18,0],[6.02,.34,6.02]);
  const trim=(radius,width,mat)=>{
   const m=new THREE.Mesh(new THREE.TorusGeometry(radius,width,6,96),mat);
   m.rotation.x=Math.PI/2;m.position.y=.002;stand.add(m);
  };
  trim(5.95,.06,gold);trim(5.75,.036,jade);trim(5.55,.03,bronze);
  trim(4.63,.044,gold);trim(4.5,.02,gold);trim(3.28,.021,bronze);
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16,dx=Math.sin(a),dz=Math.cos(a);
   const place=(r,w,l,mat,offset=0)=>{
    const m=this.mesh(stand,'box',mat,[dx*r,.018,dz*r],[w,.021,l]);m.rotation.y=a+offset;
   };
   if(i%4===0){
    place(5,.59,.59,gold,Math.PI/4);
    const m=this.mesh(stand,'gem',jade,[dx*5,.07,dz*5],[.24,.12,.32]);m.rotation.y=a;
    place(3.9,.05,.83,gold);
   }else{
    place(5.1,.043,.48,bronze,.32);
    place(5.1,.043,.48,gold,-.32);
   }
  }
  batch(stand);
  this.mesh(this.gallery,'shadow',this.shadowMat,[0,.064,0],[6.3,4.45,1]).rotation.x=-Math.PI/2;
  const dust=new Float32Array(100*3);
  for(let i=0;i<100;i++){dust[i*3]=Math.sin(i*8)*9;dust[i*3+1]=(i%11)*.65;dust[i*3+2]=Math.cos(i*5)*6-2;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(dust,3));
  this.dust=new THREE.Points(g,new THREE.PointsMaterial({color:'#ffe6ad',size:.057,transparent:true,opacity:.9,depthWrite:false,toneMapped:false}));
  this.gallery.add(this.dust);
 }
 tower(u){
  const g=new THREE.Group(),core=u.kind==='core',r=core?2.45:1.35,c=u.team?'#ff4366':'#30ceff';
  const key=u.team*2+Number(core);
  if(this.towers[key])g.add(this.towers[key].clone());
  else {
  const stone=this.material('#a3b4ac'),gold=this.material('architecture-gold',{color:'#ffc471',metalness:.65,roughness:.35}),dark=this.material('#243f59');
  this.mesh(g,'cylinder',dark,[0,.15,0],[r*1.4,.3,r*1.4]);this.mesh(g,'cylinder',stone,[0,.4,0],[r*1.2,.2,r*1.2]);this.mesh(g,'cylinder',dark,[0,.9,0],[r,.8,r]);this.mesh(g,'cylinder',gold,[0,1.3,0],[r*1.03,.12,r*1.03]);
  this.mesh(g,'cylinder',stone,[0,1.65,0],[r*.8,.6,r*.8]);
  const inlay=this.material('team-'+u.team,{color:c,emissive:c,emissiveIntensity:.5});
  for(let i=0;i<6;i++){
   const t=i*Math.PI/3,x=Math.sin(t)*r*.95,z=Math.cos(t)*r*.95;
   this.mesh(g,'slab',dark,[x,1.83,z],[.35,1.61,.38]).rotation.y=t;
   this.mesh(g,'slab',gold,[x,2.56,z],[.39,.13,.4]);
   this.mesh(g,'gem',gold,[x,2.95,z],[.34,.73,.34]);
   this.mesh(g,'gem',inlay,[x*1.23,1.83,z*1.23],[.145,.61,.145]);
  }
  this.mesh(g,'cylinder',inlay,[0,1.16,0],[r*1.05,.11,r*1.05]);
  batch(g);this.towers[key]=g.clone();
  }
  const gold=this.material('architecture-gold');
  const crystalMat=this.material('crystal-'+u.team,{color:c,emissive:c,emissiveIntensity:.68,metalness:.25,roughness:.18});g.userData.crystal=this.mesh(g,'gem',crystalMat,[0,core?3.8:3.0,0],[r*.6,r*1.05,r*.6]);
  const orbit=new THREE.Mesh(this.geo.orbit,gold);orbit.scale.setScalar(r*.85);orbit.rotation.x=1.15;orbit.position.y=core?3.8:3;g.add(orbit);g.userData.orbit=orbit;return g;
 }
 unit(u){
  let g;if(u.kind==='hero')g=this.hero(u.style,true);else if(u.kind==='minion'){
   if(!this.minions[u.team]){
    g=new THREE.Group();const c=u.team?'#cb3856':'#1a93e7',rim='#e0bb72';
   this.mesh(g,'slab',c,[0,.71,0],[.49,.79,.45]);
   this.mesh(g,'slab',rim,[0,.53,0],[.51,.085,.46]);
   this.mesh(g,'sphere','#152d3e',[0,1.18,0],[.345,.36,.32]);
   const helmet=this.mesh(g,'sphere',c,[0,1.33,0],[.42,.37,.42]);
   this.mesh(g,'box','#9afaf4',[0,1.16,.327],[.32,.061,.071]);
   this.mesh(g,'slab',rim,[0,1.78,0],[.11,.33,.21]);
   this.mesh(g,'box',rim,[-.42,.86,.24],[.42,.61,.14]);
   this.mesh(g,'gem',c,[-.43,.91,.33],[.14,.27,.1]);
   this.mesh(g,'box','#d9d5bb',[.43,.93,.17],[.083,.99,.087]);

    g.remove(helmet);const rig=battleRig(g);helmet.name='Helmet';rig.add(helmet);this.minions[u.team]=rig;
   }
   g=this.minions[u.team].clone(true);g.userData.helmet=g.getObjectByName('Helmet');
  }else g=this.tower(u);
  g.traverse(o=>{if(o.isMesh){o.receiveShadow=true;o.castShadow=u.kind!=='hero'?u.kind!=='minion':!!u.player;}});
  const hp=new THREE.Group(),bg=new THREE.Mesh(this.hpGeo,this.hpBg),fill=new THREE.Mesh(this.hpGeo,this.hpMats[u.player?2:u.team]);bg.renderOrder=100;fill.renderOrder=101;fill.position.z=.01;fill.scale.y=.7;hp.add(bg,fill);
  // Account for the camera tilt and the rear edge of the eyes, ears and crest.
  hp.position.y=u.kind==='core'?7:u.kind==='tower'?5:u.kind==='hero'?[5.94,5.91,6.04,6.22][u.style]:2.15;
  hp.scale.setScalar(u.kind==='minion'?.56:u.player?1.4:u.kind==='core'?1.85:1.15);g.add(hp);
  if(u.kind==='hero'||u.kind==='minion'){
   g.rotation.y=u.team?-1.06:2.05;
   const r=u.kind==='hero'?3.73:1.94;
   const shadow=this.mesh(g,'shadow',this.shadowMat,[0,.045,0],[r,r*.92,1]);
   shadow.rotation.x=-Math.PI/2;g.userData.shadow=shadow;
  }g.userData.hp=hp;g.userData.fill=fill;this.units.add(g);return g;
 }
 react(time=Date.now()/1000){this.reactionAt=time;}
 animate(g,time,moving,strike,home=false,hurt=0){
  const d=g.userData;if(!d.body)return;
  const calf=d.style===0,frog=d.style===1,roo=d.style===2;
  const t=home?THREE.MathUtils.clamp((time-(this.reactionAt??-10))/1.32,0,1):0;
  const react=t>0&&t<1?Math.sin(Math.PI*t):0;
  const beat=react*Math.sin(t*8*Math.PI);
  const breathe=Math.sin(time*2.36),stride=moving?Math.sin(time*10.6):0;
  // Paired hind legs spring together, hooves and boots alternate.
  const bound=(roo||frog)&&moving?Math.max(0,Math.sin(time*9.4)):0;
  const hop=roo?react*Math.max(0,Math.sin(t*3*Math.PI)):0;
  const giggle=frog?(beat*.83+Math.sin(time*6)*.15):0;
  d.model.position.y=bound*(roo?.56:.26)+(roo||frog?0:stride*stride*.078)+hop*.62;
  d.body.scale.y=1+breathe*(frog?.016:.009)-strike*.048+.051*giggle+bound*.037;
  d.body.scale.x=1+.012*breathe*(frog?1:.24)-.026*giggle;
  d.body.scale.z=1+.012*breathe-.034*giggle;
  d.body.rotation.x=.059*Number(moving)+.182*strike-hurt*.18+react*(frog?-.14:calf?.154:-.092);
  d.body.rotation.y=calf?beat*.107:roo?.084*react:-.094*strike;
  d.legs.forEach((leg,i)=>{
   leg.rotation.x=(roo||frog?(-.38*bound-.311*hop):stride*(i?-.35:.35))-strike*(i?.111:-.129);
  });
  d.arms.forEach((arm,i)=>{
   const turn=i?1:-1,swing=frog?.028:roo?.168:.27;
   arm.rotation.x=stride*turn*swing-strike*(frog?.49:i?1.09:.49)-hop*.51-giggle*.082;
   if(d.style===3)arm.rotation.x-=react*(i?.81:.24);
   arm.rotation.z=turn*(.022*breathe+strike*.116+giggle*.027+react*(roo?.203:.061));
  });
  d.head.rotation.y=home?Math.sin(time*.72)*(frog?.064:.127)+(calf?.211*beat:.091*react):0;
  d.head.rotation.x=.026*breathe-.067*strike+(calf?.192*react:0)-.134*giggle-.093*hop;
  d.head.rotation.z=home?(roo?.066:calf?-.061:0)+.021*Math.sin(time*1.82)+react*(roo?.163:-.072):0;
  // Facial pivots live under the head. A nod also carries eyes and lips.
  const blink=Math.max(0,1-Math.abs((time+d.style*.67)%4.8-3.81)/.083);
  d.eyes.forEach((eye,i)=>{
   const squint=frog?react*.85:calf&&i?react*.94:0;
   const close=Math.max(blink,squint);
   eye.visible=close<.57;
   d.closed[i].visible=!eye.visible;
   eye.scale.y=1-close*.67;
   eye.scale.z=1-close*.4;
  });
  if(d.laugh)d.laugh.scale.y=1+giggle*.117+.064*react;
  if(d.tail){
   d.tail.rotation.y=Math.sin(time*2.47)*(roo?.077:.163);
   d.tail.rotation.x=roo?.044*bound:-.073*stride;
  }
  if(d.bell)d.bell.rotation.z=stride*.21+beat*.401+.067*breathe;
  if(d.stalk)d.stalk.rotation.z=.116*Math.sin(3.62*time)+beat*.256;
  if(d.joey){
   d.joey.rotation.z=.094*Math.sin(3.1*time)-.13*react;
   d.joey.rotation.y=.202*Math.sin(time*1.4);
   d.joey.scale.y=1+.044*breathe+.17*hop-.21*bound;
  }
  if(d.sash)d.sash.rotation.x=(moving?.34:0)+.15*Math.sin(time*3.7);
  if(d.crest)d.crest.rotation.z=.093*Math.sin(time*3.2)+stride*.13;
  if(d.nimbus)d.nimbus.rotation.z=.046*Math.sin(time*2.3)+Math.PI*2*(t*t*(3-2*t));
  d.ears.forEach((ear,i)=>{
   if(!ear)return;
   ear.rotation.x=.071*Math.sin(time*2+i)+.21*stride;
   ear.rotation.z=(i?1:-1)*(.023*breathe+beat*.137+hop*.164);
  });
 }
 resize(w,h,dpr){this.renderer.setPixelRatio(Math.min(dpr,1.5));this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
 aimDirection(dx,dy){
  // Project the screen drag onto the floor using the current camera basis.
  const right=new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld,1);
  const x=right.x*dx-up.x*dy,z=right.z*dx-up.z*dy/Math.max(.25,up.z*up.z);const n=Math.hypot(x,z)||1;return {x:x/n,y:z/n};
 }
 feedback(events,match){if(this.fxMatch!==match){this.fx.reset();this.fxMatch=match;}this.fx.ingest(events,match);}
 project(x,y,z=4){const p=new THREE.Vector3(x/10,z,y/10).project(this.camera);return {x:(p.x+1)/2,y:(1-p.y)/2,visible:p.z>-1&&p.z<1};}
 render(match,screen,selected,time){
  const home=screen==='home';this.world.visible=!home&&this.readyState;this.gallery.visible=home;
  if(home){
   this.scene.background=this.art.textures.sky||this.battleSky;this.scene.fog.density=0;this.ambient.intensity=1.25;this.sun.intensity=2.14;this.rim.color.set('#ffcb78');this.sun.position.set(-8,14,10);this.sun.target.position.set(0,2,0);this.rim.intensity=1.8;
   this.camera.position.set(4.9,5.97,13.05);this.camera.lookAt(1.11*this.camera.aspect,3.42,0);
   if(this.dust){this.dust.rotation.y=time*.038;this.dust.position.y=.39*Math.sin(time*.52);}
   const sky=this.art.textures.sky;
   if(sky){const ratio=sky.image.width/sky.image.height,aspect=this.camera.aspect;sky.repeat.set(Math.min(1,aspect/ratio),Math.min(1,ratio/aspect));sky.offset.set((1-sky.repeat.x)*.5,(1-sky.repeat.y)*.5);}
   this.galleryHeroes.forEach((g,i)=>{g.visible=i===selected;if(g.visible){g.rotation.y=(this.heroYaw||0)+[.19,.315,.195,.153][i]+Math.sin(time*.35)*.093;this.animate(g,time,false,false,true);}});
  }else if(this.readyState&&match){
   this.scene.background=this.battleSky;this.sun.intensity=2.01;this.ambient.intensity=1.4;this.rim.color.set('#73d9f6');this.scene.fog.color.set('#6d8c89');this.scene.fog.density=.009;this.rim.intensity=1.25;
   if(match!==this.lastMatch){for(const g of this.objects.values())this.units.remove(g);this.objects.clear();if(this.fxMatch!==match)this.fx.reset();this.lastMatch=match;this.target=new THREE.Vector3(match.player.x/10,0,match.player.y/10);}
   const p=match.player,cast=this.fx.special;
   const s=this.aim||(cast&&time-cast.time<.54?cast:null);let tx=p.x/10,tz=p.y/10;
   if(s&&!s.cancelled){const x=s.shape==='cone'?s.fromX+s.dx*s.range:s.x,y=s.shape==='cone'?s.fromY+s.dy*s.range:s.y;tx+=(x/10-tx)*.38;tz+=(y/10-tz)*.38;}
   this.target.lerp(new THREE.Vector3(Math.max(10,Math.min(110,tx)),0,Math.max(9,Math.min(63,tz))),.16);const t=this.target;
   this.cameraZoom=THREE.MathUtils.lerp(this.cameraZoom||1,s&&!s.cancelled?1.14:1,.14);this.camera.position.set(t.x,28*this.cameraZoom,t.z+21*this.cameraZoom);this.camera.lookAt(t.x,0,t.z-1);this.camera.updateMatrixWorld();this.sun.position.set(t.x-18,35,t.z+16);this.sun.target.position.set(t.x,0,t.z);
   if(!this.cullCenter||this.cullCenter.distanceTo(t)>1||Math.abs((this.cullZoom||1)-this.cameraZoom)>.015){
    this.cullCenter=t.clone();this.cullZoom=this.cameraZoom;const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix,this.camera.matrixWorldInverse));
    for(const {mesh,list,matrices,radius=5,height=2,tree} of this.sceneryBatches){let count=0;list.forEach((p,i)=>{if(tree&&Math.abs(p.x-match.player.x/10)<3.7&&p.z-match.player.y/10>-2&&p.z-match.player.y/10<8) return;if(Math.hypot(p.x-t.x,p.z-t.z)<42&&frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(p.x,height,p.z),radius)))mesh.setMatrixAt(count++,matrices[i]);});mesh.count=count;mesh.instanceMatrix.needsUpdate=true;mesh.boundingSphere=null;}
   }
   this.playerRing.position.set(p.x/10,.6,p.y/10);
   this.playerRing.scale.setScalar([1.47,1.82,1.61,1.67][p.style]);
   this.playerRing.visible=p.hp>0;if(this.waterMaterial)this.waterMaterial.uniforms.time.value=time;
   this.recall.visible=match.recalling>0;
   this.recall.position.set(p.x/10,.68+(match.recalling%1)*3.9,p.y/10);
   this.warning.visible=false;let closest=288;
   for(const u of match.units)if(u.team!==p.team&&u.hp>0&&(u.kind==='tower'||u.kind==='core')){
    const distance=Math.hypot(u.x-p.x,u.y-p.y);
    if(distance<closest){
     closest=distance;this.warning.visible=true;this.warning.position.set(u.x/10,.69,u.y/10);
     this.warning.material.color.set(distance<=185?'#ff4758':'#ffbd69');
     this.warning.material.opacity=distance<=185?.79+.2*Math.sin(10*time):.44;
    }
   }
   const alive=new Set();
   for(const u of match.units){
    alive.add(u.id);
    let g=this.objects.get(u.id);
    if(!g){g=this.unit(u);this.objects.set(u.id,g);}
    g.visible=u.hp>0;if(!g.visible)continue;
    const d=g.userData;
    let x=u.x/10,z=u.y/10,leap=0;
    if(u.dash&&u.dash.start+u.dash.duration>time){
     const phase=(time-u.dash.start)/u.dash.duration;
     x+=(u.dash.x/10-x)*(1-phase)**2;z+=(u.dash.y/10-z)*(1-phase)**2;
     leap=Math.sin(Math.PI*phase)*(u.style===2?2.25:.36);
    }
    const dx=x-(d.x??x),dz=z-(d.z??z),moving=Math.hypot(dx,dz)>.006;
    d.x=x;d.z=z;
    const floor=field.ground(x,z);
    if(u.kind==='hero'||u.kind==='minion'){
     const elapsed=time-(u.strikeAt??-1),cast=time-(u.castUntil??-1)+.5;
     const strike=Math.max(elapsed<.31?Math.sin(elapsed*Math.PI/.31):0,cast<.5?Math.sin(cast*Math.PI*2):0);
     const yaw=(strike>0&&u.facing)?Math.atan2(u.facing.x,u.facing.y):moving?Math.atan2(dx,dz):g.rotation.y;
     const delta=yaw-g.rotation.y;
     g.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(strike>0?.84:.55);
     g.position.set(x,floor+leap,z);
     d.shadow.position.y=.048-leap;
     if(u.kind==='hero')this.animate(g,time,moving,strike,false,Math.max(0,(u.hitUntil||0)-time)/.17);
     else d.helmet.position.y=1.33+Math.sin(time*9+u.id)*.044;
     if(u.player)this.playerRing.position.set(x,Math.max(.38,floor+.057),z);
    }else{
     g.position.set(x,floor-.11,z);
     d.crystal.rotation.y=time*.8;d.crystal.position.y=(u.kind==='core'?4.01:3.35)+Math.sin(time*2.3+u.id)*.14;
     d.orbit.rotation.z=time*.4;
    }
    d.hp.quaternion.copy(this.camera.quaternion).premultiply(g.quaternion.clone().invert());
    d.fill.scale.x=Math.max(.001,u.hp/u.maxHp)*.965;
    d.fill.position.x=1.25*(d.fill.scale.x-.965);
    d.hp.visible=u.kind!=='minion'||u.hp<u.maxHp;
   }
   for(const [id,g] of this.objects)if(!alive.has(id)){this.units.remove(g);this.objects.delete(id);}
   this.fx.update(time,match);this.aimMarker.show(this.aim);
  }
  this.renderer.info.reset();this.renderer.clear();this.renderer.render(this.scene,this.camera);this.renderer.clearDepth();this.hudTexture.needsUpdate=true;this.renderer.render(this.overlayScene,this.overlayCamera);
 }
 stats(){return {renderer:'Three.js WebGL',ready:this.readyState,loaded:this.art.done,errors:this.art.errors,calls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,geometries:this.renderer.info.memory.geometries};}
}

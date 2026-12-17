import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import field from './field.js';
const paths=[[[9,63],[9,9],[111,9]],[[9,63],[60,36],[111,9]],[[9,63],[111,63],[111,9]]];
const seeded=(()=>{let n=12345;return()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};})();

export function buildBattlefield(a,textures){
 // Only static terrain belongs in the geometry batch. Unit markers move every frame.
 const world=new THREE.Group();
 world.name='Terrain';
 a.world.add(world);
 const roadPlacements=[];
 const grass=a.material('terrain',{color:'#609c87',roughness:.94,map:textures['leafy_grass-color'],normalMap:textures['leafy_grass-normal'],normalScale:new THREE.Vector2(.11,.11)});
 grass.map.repeat.set(13,9);grass.normalMap.repeat.set(13,9);
 grass.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 terrainXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n terrainXZ = position.xz;');
  shader.fragmentShader='varying vec2 terrainXZ;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=terrainXZ;
    float cloud=sin(.24*p.x+sin(.3*p.y))+cos(.17*p.y+sin(.12*p.x))+.4*sin(p.x*.7+p.y*.4);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.053,.084,.04),.38);
    diffuseColor.rgb*=mix(vec3(.42,.71,.90),vec3(1.42,1.29,.96),smoothstep(-2.,2.,cloud));
    diffuseColor.rgb+=vec3(.009,.052,.036);
  `);
 };
 const rock=a.material('mossrock',{color:'#9aab96',roughness:.92,map:textures['mossy_rock-color'],normalMap:textures['mossy_rock-normal'],normalScale:new THREE.Vector2(.7,.7)});
 const ground=a.mesh(world,'box',grass,[60,-.65,36],[142,1.3,94]);ground.receiveShadow=true;
 a.mesh(world,'box','#283b38',[60,-2.5,36],[146,3,98]);
 // Decorative paving is broken into differently shaped, bevel-edged slabs.
 for(const path of paths)for(let j=1;j<path.length;j++){
  const from=path[j-1],to=path[j],length=Math.hypot(to[0]-from[0],to[1]-from[1]),yaw=Math.atan2(to[0]-from[0],to[1]-from[1]);
  a.mesh(world,'box','#4a5b52',[(from[0]+to[0])/2,.04,(from[1]+to[1])/2],[5.8,.12,length]).rotation.y=yaw;
  for(let t=2.5;t<length;t+=5.5)roadPlacements.push({x:from[0]+(to[0]-from[0])*t/length,z:from[1]+(to[1]-from[1])*t/length,yaw:yaw+Math.PI/2,s:1});

 }
 placeAsset(a.art.nature['road-a'],roadPlacements,[5.6,.16,5.4],.16);
 // The same cross-sections drive water, bridge feet and footstep sounds.
 const ribbon=(extra,height)=>{
  const verts=[],uv=[],indices=[];
  for(let i=0;i<=128;i++){
   const z=i*.75-12,center=field.riverX(z),w=field.width(z)*1.414+extra;
   for(const side of [-1,1]){verts.push(center+side*w,height,z);uv.push((side+1)/2,i/8);}
   if(i<128){const k=i*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
 };
 const shore=new THREE.Mesh(ribbon(1.08,.166),a.material('shore',{color:'#ccbc91',roughness:.95,map:textures['mossy_rock-color']}));
 shore.receiveShadow=true;world.add(shore);
 a.waterMaterial=new THREE.ShaderMaterial({
  uniforms:{time:{value:0},normals:{value:textures['mossy_rock-normal']}},
  vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`precision highp float;
   varying vec2 vUv;
   uniform float time;
   uniform sampler2D normals;
   void main(){
    vec2 uv=vUv;
    float flow=time*.071;
    vec2 n=texture2D(normals,uv*.85-vec2(.04*flow,flow)).xy-.5;
    vec2 m=texture2D(normals,uv.yx*1.53+vec2(flow*.43,flow*.14)+n*.24).yx-.5;
    float wave=sin(uv.y*20.+n.y*4.-flow*39.)*.018+n.y*.097;
    float shoal=smoothstep(.23,1.,abs(2.*uv.x-1.)+wave);
    vec3 color=mix(vec3(.045,.34,.46),vec3(.266,.742,.693),shoal);
    float caustic=1.-smoothstep(.0,.032,abs(n.x+m.y+wave));
    color+=vec3(.24,.72,.76)*(caustic*.115+.34*(n.y+m.y));
    color+=smoothstep(.3,.52,n.x+n.y+m.y)*.56;
    color+=smoothstep(.936,1.04,abs(2.*uv.x-1.)+wave*2.)*vec3(.46,.34,.27);
    gl_FragColor=vec4(color,1.);
   }`,
  side:THREE.DoubleSide
 });
 world.add(new THREE.Mesh(ribbon(0,.22),a.waterMaterial));
 const stone=a.material('courtyard',{color:'#cbd2ca',roughness:.77,map:textures['courtyard-color'],normalMap:textures['courtyard-normal'],normalScale:new THREE.Vector2(.46,.46)});
 const trim=a.material('gilt-stone',{color:'#dfb16b',roughness:.49,metalness:.48});
 for(const [x,z,yaw] of field.crossings){
  const place=(shape,mat,u,v,y,s)=>{
   const o=a.mesh(world,shape,mat,[x+Math.sin(yaw)*u+Math.cos(yaw)*v,y,z+Math.cos(yaw)*u-Math.sin(yaw)*v],s);
   o.rotation.y=yaw;return o;
  };
  for(let i=-6;i<=6;i++){
   const h=field.deck(i);
   place('box',i%2?'#839fa1':'#97adac',i,0,h-.128,[6.65,.25,.983]);
   for(const sign of [-1,1]){
    const k=3.26*sign;
    place('box','#334e5c',i,k,h+.045,[.42,.31,1.03]);
    place('box',trim,i,k,h+.23,[.102,.061,1.01]);
    if(i%3===0){
     place('slab','#436270',i,k,h+.46,[.34,1.12,.34]);
     place('slab',trim,i,k,h+1,[.44,.14,.44]);
     place('gem','#f9ce72',i,k,h+1.29,[.21,.33,.21]);
    }
   }
  }
 }
 // Dense broadleaf canopy clusters and boulders, instanced for mobile rendering.
 const trees=[],stones=[],grassTufts=[];
 for(let i=0;i<207;i++){
  const x=5+seeded()*110,z=5+seeded()*62;
  if(Math.abs(z-(67.76-x*.529))<5.5||Math.abs(x-9)<5||Math.abs(z-9)<5||Math.abs(x-111)<5||Math.abs(z-63)<5||Math.abs(x-field.riverX(z))<7)continue;
  if(Math.hypot(x-9,z-63)<13||Math.hypot(x-111,z-9)<13)continue;
  trees.push({x,z,s:.56+seeded()*.54});stones.push({x:x+2,z:z-1,s:.7+seeded()*.8});
  for(let j=0;j<6;j++)grassTufts.push({x:x+(seeded()-.5)*5,z:z+(seeded()-.5)*5,s:.5+seeded()*.7});
 }
 const flowers=[];
 for(let i=0;i<170;i++){
  const z=seeded()*77,sign=i%2?1:-1,x=field.riverX(z)+sign*(field.width(z)*1.414+.55*seeded());
  if(field.ground(x,z)>.25)continue;
  stones.push({x,z,s:.19+.33*seeded()});
  grassTufts.push({x:x+sign*.54,z,s:.39+seeded()*.92});
  if(i%4===0)for(let j=0;j<4;j++)flowers.push({x:x+seeded()*.9,z:z+seeded()*.88,s:seeded()*.086+.089});
 }
 for(let i=0;i<grassTufts.length;i+=13){
  const p=grassTufts[i];for(let j=0;j<6;j++)flowers.push({x:p.x+seeded()*1.4,z:p.z+seeded()*1.35,s:seeded()*.13+.082});
 }
 for(let i=0;i<54;i++){
  const tx=seeded()*124-2,tz=seeded()*74-1;
  const x=i%2===0?tx:(i%4===1?-.8:120.8),z=i%2===0?(i%4===2?73.5:-1.5):tz;
  trees.push({x,z,s:.64+seeded()*.44});
  stones.push({x:x+1.38,z:z-1.09,s:1.1+seeded()});
 }
 const instance=(geometry,material,list,transform)=>{const mesh=new THREE.InstancedMesh(geometry,material,list.length);const d=new THREE.Object3D();list.forEach((p,i)=>{transform(d,p,i);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);});mesh.castShadow=true;mesh.receiveShadow=true;world.add(mesh);a.sceneryBatches.push({mesh,list,matrices:list.map((_,i)=>{const m=new THREE.Matrix4();mesh.getMatrixAt(i,m);return m;})});return mesh;};
 // Soft projected canopy/contact shadows cost a single instanced draw.
 const soft=instance(a.geo.shadow,a.shadowMat,trees.concat(stones),(d,p,i)=>{
  const tree=i<trees.length,r=p.s*(tree?9.8:3.91);
  d.position.set(p.x+(tree?1.04:0),.04,p.z-(tree?1.21:0));d.scale.set(r,r*.89,1);d.rotation.x=-Math.PI/2;
 });
 soft.castShadow=soft.receiveShadow=false;
 placeAsset(a.art.nature['tree-canopy'],trees,[5.7,5.9,5.7],0);
 const flowerBatch=instance(a.geo.gem,a.material('bloom',{color:'#ffcb6c',emissive:'#d25c13',emissiveIntensity:.28}),flowers,(d,p,i)=>{
  d.position.set(p.x,.37+p.s,p.z);d.scale.set(p.s,p.s*.92,p.s);d.rotation.y=i;
 });
 flowerBatch.castShadow=false;
 instance(a.geo.rock,rock,stones,(d,p,i)=>{d.position.set(p.x,.65*p.s,p.z);d.scale.set(1.3*p.s,.9*p.s,p.s);d.rotation.set(i*.5,i*.7,i*.1);});
 placeAsset(a.art.nature['grass-tall'],grassTufts,[1.0,1.0,1.0],.08);

 function placeAsset(model,list,dimensions,y){
  model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const normalize=new THREE.Matrix4().makeScale(dimensions[0]/size.x,dimensions[1]/size.y,dimensions[2]/size.z).multiply(new THREE.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z));
  model.traverse(mesh=>{if(!mesh.isMesh)return;const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld).applyMatrix4(normalize);const material=mesh.material;material.envMapIntensity=.35;material.roughness=.85;if(model===a.art.nature['road-a'])material.color.multiply(new THREE.Color('#b4c7c4'));if(model===a.art.nature['tree-canopy'])material.color.multiply(new THREE.Color('#b1e9a5'));
   const batch=new THREE.InstancedMesh(geometry,material,list.length),dummy=new THREE.Object3D();list.forEach((p,i)=>{dummy.position.set(p.x,y,p.z);dummy.rotation.set(0,p.yaw===undefined?i*1.71:p.yaw,0);dummy.scale.setScalar(p.s);dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);if(model===a.art.nature['tree-canopy'])batch.setColorAt(i,new THREE.Color(['#ffffc4','#d2ffeb','#ffdf90','#9ddacf','#f5ee91'][i%5]));});batch.castShadow=false;batch.receiveShadow=true;world.add(batch);a.sceneryBatches.push({mesh:batch,list,tree:model===a.art.nature['tree-canopy'],radius:model===a.art.nature['grass-tall']?1.5:6,height:dimensions[1]/2,matrices:list.map((_,i)=>{const m=new THREE.Matrix4();batch.getMatrixAt(i,m);return m;})});
  });
 }
 // Ancient broken walls divide the jungle pockets without filling the lanes.
 for(const [x,z,yaw] of [[25,30,.2],[43,51,-.4],[78,21,-.4],[96,43,.2]]){
  for(let i=-2;i<=2;i++){
   const xx=x+Math.cos(yaw)*i*2,zz=z+Math.sin(yaw)*i*2;
   a.mesh(world,'box',rock,[xx,.9,zz],[1.9,1.8,1.1]).rotation.y=-yaw;
   a.mesh(world,'slab','#91a08b',[xx,1.9,zz],[1.2,.18,.8]).rotation.y=-yaw;
  }
  for(const sign of [-1,1]){a.mesh(world,'cylinder',rock,[x+Math.cos(yaw)*sign*5,1.7,z+Math.sin(yaw)*sign*5],[1,3.4,1]);a.mesh(world,'slab','#b4baa0',[x+Math.cos(yaw)*sign*5,3.5,z+Math.sin(yaw)*sign*5],[1.2,.3,1.2]);}
 }
 for(let team=0;team<2;team++){
  const x=team?111:9,z=team?9:63;a.mesh(world,'cylinder','#687e77',[x,.15,z],[8,.5,8]);a.mesh(world,'cylinder',stone,[x,.43,z],[6.9,.18,6.9]);
  const ring=new THREE.Mesh(new THREE.RingGeometry(5.8,6,64),a.material('baseGlow'+team,{color:team?'#ec8b94':'#8ce8df',emissive:team?'#591d30':'#154e62',emissiveIntensity:1,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(x,.54,z);world.add(ring);
  for(let i=0;i<8;i++){const t=i*Math.PI/4;const slab=a.mesh(world,'box','#b3b599',[x+Math.sin(t)*7.1,.55,z+Math.cos(t)*7.1],[2.3,.2,.6]);slab.rotation.y=t;}
 }
 // The surrounding ridges hide the former floating rectangular board edges.
 for(let i=0;i<34;i++){const t=i/34*Math.PI*2,x=60+Math.sin(t)*83,z=36+Math.cos(t)*62;const m=a.mesh(world,'rock',rock,[x,3,z],[7+seeded()*5,7+seeded()*8,7+seeded()*5]);m.rotation.y=t;}
 batch(world);
}
export function batch(world){
 const groups=new Map();world.updateMatrixWorld(true);
 for(const m of [...world.children])if(m.isMesh&&!m.isInstancedMesh&&!m.material.isShaderMaterial){const list=groups.get(m.material)||[];const g=m.geometry.clone().applyMatrix4(m.matrix);if(!g.attributes.uv)g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));list.push(g);groups.set(m.material,list);world.remove(m);}
 for(const [material,list] of groups){const g=mergeGeometries(list.map(x=>x.index?x.toNonIndexed():x));if(g){const m=new THREE.Mesh(g,material);m.receiveShadow=true;m.castShadow=false;world.add(m);}list.forEach(g=>g.dispose());}
}

import * as THREE from 'three';

// Strips use shared dynamic buffers. A screenful of projectiles, sparks and
// branching lightning takes two draws without depending on native line widths.
class LightTrails {
 constructor(parent){
  this.pos=new THREE.BufferAttribute(new Float32Array(896*18),3).setUsage(THREE.DynamicDrawUsage);
  this.rgb=new THREE.BufferAttribute(new Float32Array(896*18),3).setUsage(THREE.DynamicDrawUsage);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',this.pos);geo.setAttribute('color',this.rgb);
  const material=new THREE.MeshBasicMaterial({vertexColors:true,depthWrite:false,transparent:true,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false});
  this.mesh=new THREE.Mesh(geo,material);this.mesh.frustumCulled=false;parent.add(this.mesh);this.count=0;
  this.tint=new THREE.Color();
 }
 strip(x,y,z,X,Y,Z,width,color,alpha){
  if(this.count+6>this.pos.count)return;
  const dx=X-x,dz=Z-z,dy=Y-y,vertical=Math.abs(dy)>Math.hypot(dx,dz);
  const f=width/(Math.hypot(dx,dz)||1);
  const u=vertical?width:-dz*f,v=vertical?0:dx*f;
  const c=this.tint.set(color).multiplyScalar(alpha);
  for(let i=0;i<6;i++){
   const sign=i===0||i===2||i===4?1:-1,atEnd=i===2||i>=4;
   this.pos.setXYZ(this.count,(atEnd?X:x)+sign*u,atEnd?Y:y,(atEnd?Z:z)+sign*v);
   this.rgb.setXYZ(this.count++,c.r,c.g,c.b);
  }
 }
 draw(time,match,cast){
  this.count=0;
  for(const shot of match.shots){
   const t=Math.min(1,(time-shot.start)/shot.duration),u=shot.target;
   const x=shot.x/10,z=shot.y/10,dx=u.x/10-x,dz=u.y/10-z;
   const color=shot.source.team?'#ff536a':'#4fcbff';
   const h=shot.structure?4.1:shot.source.kind==='minion'?1.45:2.3;
   const end=u.kind==='minion'?1.05:2.13;
   const height=k=>h+(end-h)*k+Math.sin(Math.PI*k)*(shot.structure?1.56:.64);
   for(let j=0;j<5;j++){
    const a=Math.max(0,t-.083*j),b=Math.max(0,a-.083);
    if(a<=0)break;
    const w=(shot.structure?.27:.119)*(1-j*.15);
    this.strip(x+dx*a,height(a),z+dz*a,x+dx*b,height(b),z+dz*b,w,color,.63-j*.105);
    this.strip(x+dx*a,height(a),z+dz*a,x+dx*b,height(b),z+dz*b,w*.37,'#ffeece',.95-j*.17);
   }
  }
  if(cast&&time<cast.time+.86){
   const x=cast.x/10,z=cast.y/10,r=cast.r/10,progress=(time-cast.time)/.86;
   const fade=1-progress;
   if(cast.style===0||cast.style===3){
    const bolt=cast.style===3;
    for(let j=0;j<9;j++){
     const angle=j*2.39996;
     const size=r*(.4+.54*(j%3)/2);
     const px=Math.cos(angle)*size,pz=Math.sin(angle)*size;
     const ht=bolt?9+Math.cos(angle)*4:0;
     const cx=bolt?x+px*.73:x,cz=bolt?z+pz*.73:z;
     let ax=cx,ay=.77,az=cz;
     for(let i=1;i<=9;i++){
      const t=i/9,offset=Math.sin(i*24+j*19+(bolt?Math.floor(progress*18):0))*.59;
      const bx=bolt?cx+offset+1.3*t:x+px*t-offset*.47;
      const bz=bolt?cz+offset*.48:z+pz*t+offset*.47,by=.77+ht*t;
      this.strip(ax,ay,az,bx,by,bz,bolt?.21:.17,bolt?'#7154ff':'#f9620d',.58*fade);
      this.strip(ax,ay,az,bx,by,bz,bolt?.067:.052,bolt?'#c2eeff':'#ffc44f',1.8*fade);
      ax=bx;ay=by;az=bz;
     }
    }
   }else if(cast.style===1){
    // Eight looping petals unfurl with the wave.
    const radius=r*(.64+.33*Math.sin(progress*1.57));
    let ax=x,az=z;
    for(let j=1;j<=128;j++){
     const a=j*Math.PI/64,k=Math.abs(Math.sin(4*a))*radius;
     const bx=x+Math.cos(a)*k,bz=z+Math.sin(a)*k;
     this.strip(ax,.84,az,bx,.84,bz,.096,'#64ffd7',fade*1.35);ax=bx;az=bz;
    }
   }else{
    for(let i=0;i<13;i++){
     const a=2.4*i,rad=r*(.35+(i%4)*.16),cx=x+Math.sin(a)*rad,cz=z+Math.cos(a)*rad;
     const h=Math.max(.8,10-32*progress+(i%5));
     this.strip(cx+1.2,h,cz-.45,cx,.8,cz,.104,'#ffcc77',fade);
    }
   }
  }
  this.pos.needsUpdate=this.rgb.needsUpdate=true;this.mesh.geometry.setDrawRange(0,this.count);
 }
}

class Debris {
 constructor(parent){
  this.mesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1),new THREE.MeshStandardMaterial({roughness:.59}),48);
  this.mesh.frustumCulled=false;this.mesh.count=0;this.tmp=new THREE.Object3D();parent.add(this.mesh);
 }
 draw(time,cast){
  const b=this.mesh;b.count=0;
  if(!cast||time-cast.time>1.17)return;
  const {x,y,style,r}=cast,col=['#b67035','#7ffee5','#ff9a34','#b5b3ff'][style];
  for(let i=0;i<48;i++){
   const t=time-cast.time-(i%4)*.045;if(t<=0)continue;
   const d=this.tmp,angle=i*2.39996,rad=r*.1*(.055+.081*(i%7)+.44*t);
   const h=.78+(5+i%8)*t-12*t*t;if(h<.49)continue;
   d.position.set(x*.1+Math.cos(angle)*rad,h,y*.1+Math.sin(angle)*rad);
   d.rotation.set(t*(i%8),angle,t*5+angle);
   const size=(.1+(i%5)*.085)*(1-t*.59);
   d.scale.set(size,size*(style===1?.67:1.7),size*.83);
   d.updateMatrix();b.setMatrixAt(b.count,d.matrix);b.setColorAt(b.count++,new THREE.Color(i%3?col:'#ffeeac'));
  }
  if(b.count){b.instanceMatrix.needsUpdate=true;b.instanceColor.needsUpdate=true;}
 }
}

// Fixed pools: combat never allocates a new GPU geometry or texture.
export class CombatFX {
 constructor(parent){
  this.group=new THREE.Group();parent.add(this.group);this.particles=[];this.rings=[];this.beams=[];this.clock=0;
  this.trails=new LightTrails(this.group);this.debris=new Debris(this.group);this.special=null;
  this.max=240;this.positions=new Float32Array(this.max*3);this.colors=new Float32Array(this.max*3);this.sizes=new Float32Array(this.max);this.alphas=new Float32Array(this.max);
  const g=new THREE.BufferGeometry();for(const [name,array,size] of [['position',this.positions,3],['color',this.colors,3],['size',this.sizes,1],['alpha',this.alphas,1]])g.setAttribute(name,new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,toneMapped:false,
   vertexShader:'attribute float size; attribute float alpha; varying vec3 vColor; varying float vAlpha; void main(){vColor=color;vAlpha=alpha;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*400./-p.z,1.,64.);gl_Position=projectionMatrix*p;}',
   fragmentShader:'varying vec3 vColor; varying float vAlpha;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.5);gl_FragColor=vec4(vColor,a*vAlpha);}'
  });this.points=new THREE.Points(g,m);this.points.frustumCulled=false;this.group.add(this.points);
  const ringGeo=new THREE.RingGeometry(.94,1,64),arcGeo=new THREE.RingGeometry(.7,1,32,1,0,1.3);
  for(let i=0;i<24;i++){const material=new THREE.MeshBasicMaterial({color:'#ffde9e',transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});const mesh=new THREE.Mesh(i<16?ringGeo:arcGeo,material);mesh.rotation.x=-Math.PI/2;mesh.visible=false;this.group.add(mesh);this.rings.push({mesh,life:0,max:1,r:1,arc:i>=16});}
  const beamGeo=new THREE.CylinderGeometry(.08,.22,1,8,1,true);for(let i=0;i<8;i++){const mesh=new THREE.Mesh(beamGeo,new THREE.MeshBasicMaterial({color:'#c498ff',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false}));mesh.visible=false;this.group.add(mesh);this.beams.push({mesh,life:0});}
 }
 reset(){this.special=null;this.particles=[];for(const r of [...this.rings,...this.beams]){r.life=0;r.mesh.visible=false;}this.clock=0;}
 burst(x,y,color,count=18,power=1){
  const c=new THREE.Color(color);for(let i=0;i<count;i++){if(this.particles.length>=this.max)this.particles.shift();const a=i*2.399963+this.clock*4,s=(.6+(i%5)*.23)*power;this.particles.push({x:x/10,y:1+(i%3)*.2,z:y/10,vx:Math.cos(a)*s,vy:(1.5+i%4)*power,vz:Math.sin(a)*s,life:.45+(i%6)*.09,max:.45+(i%6)*.09,size:.5+(i%3)*.22,color:c});}
 }
 ring(x,y,r,color,life=.6,arc=false,angle=0){const item=this.rings.filter(v=>v.arc===arc).sort((a,b)=>a.life-b.life)[0];Object.assign(item,{life,max:life,r:r/10});item.mesh.position.set(x/10,.67,y/10);item.mesh.rotation.z=angle;item.mesh.material.color.set(color);}
 ingest(events,match){
  for(const e of events){if(Number.isFinite(e.x)&&Math.hypot(e.x-match.player.x,e.y-match.player.y)>470)continue;
   if(e.type==='attack'&&e.kind==='hero')this.ring(e.x,e.y,Math.min(92,Math.hypot(e.x-e.toX,e.y-e.toY)),e.player?'#ffebbc':e.team?'#ff7e81':'#62caff',.23,true,Math.atan2(e.y-e.toY,e.toX-e.x)-.65);
   if(e.type==='hit'){this.burst(e.x,e.y,e.victimPlayer?'#ffa494':e.style===3?'#caaaef':'#ffdf9b',e.player?14:4,e.player?1.2:.5);}
   if(e.type==='skill'){
    const color=e.color;this.ring(e.x,e.y,e.r||e.range,color,.65,e.shape==='cone',Math.atan2(-e.dy,e.dx)-.65);
    this.burst(e.x,e.y,color,42,3);if(e.shape==='dash')for(let i=0;i<6;i++)this.burst(e.fromX+(e.x-e.fromX)*i/6,e.fromY+(e.y-e.fromY)*i/6,color,5,1);
    if(e.index===1){this.special=e;this.ring(e.x,e.y,e.r*.7,'#fff1d3',.85);this.burst(e.x,e.y,'#fff1d3',16,5);
     if(e.style===3){
      for(let i=0;i<5;i++){
       const beam=this.beams[i],a=i*Math.PI/2,dist=i===4?0:e.r*.037;
       beam.life=.61-i*.052;beam.mesh.position.set(e.x/10+Math.cos(a)*dist,6,e.y/10+Math.sin(a)*dist);
       beam.mesh.scale.set(1,11,1);beam.mesh.material.color.set(i%2?'#8bbcff':'#b48cff');
      }
     }
     if(e.style===1)for(let i=0;i<3;i++)this.ring(e.x,e.y,e.r*(.35+i*.2),'#7affdf',.5+i*.2);
    }
   }
   if(e.type==='heal'){this.ring(e.x,e.y,60,'#8cffba',.9);this.burst(e.x,e.y,'#9affb8',26,1);}
   if(e.type==='death')this.burst(e.x,e.y,e.kind==='core'?'#f7d99c':'#b6d9ee',e.kind==='core'?80:18,3);
  }
 }
 update(time,match){
  this.trails.draw(time,match,this.special);this.debris.draw(time,this.special);
  const dt=Math.min(.05,Math.max(0,time-this.clock));this.clock=time;
  this.particles=this.particles.filter(p=>(p.life-=dt)>0);this.particles.forEach((p,i)=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=7*dt;this.positions.set([p.x,Math.max(.65,p.y),p.z],i*3);this.colors.set([p.color.r,p.color.g,p.color.b],i*3);this.sizes[i]=p.size;this.alphas[i]=p.life/p.max;});
  for(const a of Object.values(this.points.geometry.attributes))a.needsUpdate=true;this.points.geometry.setDrawRange(0,this.particles.length);
  for(const r of this.rings){r.life=Math.max(0,r.life-dt);r.mesh.visible=r.life>0;if(!r.life)continue;const t=1-r.life/r.max;r.mesh.scale.setScalar(r.r*(.23+.77*(1-(1-t)**2)));r.mesh.material.opacity=(1-t)*.8;}
  for(const beam of this.beams){beam.life=Math.max(0,beam.life-dt);beam.mesh.visible=beam.life>0;beam.mesh.material.opacity=Math.min(.8,beam.life*2);beam.mesh.scale.x=beam.mesh.scale.z=.5+beam.life*2;}
 }
}

export class AimMarker {
 constructor(parent){
  this.group=new THREE.Group();parent.add(this.group);this.group.visible=false;
  this.edge=new THREE.MeshBasicMaterial({color:'#80e9ff',transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false,toneMapped:false});
  this.fill=this.edge.clone();this.fill.opacity=.13;
  const flat=(g,m)=>{const mesh=new THREE.Mesh(g,m);mesh.rotation.x=-Math.PI/2;this.group.add(mesh);return mesh;};
  this.range=flat(new THREE.RingGeometry(.994,1,96),this.edge);this.target=flat(new THREE.RingGeometry(.975,1,64),this.edge);this.disk=flat(new THREE.CircleGeometry(1,64),this.fill);
  this.caps=[flat(new THREE.CircleGeometry(1,36,Math.PI,Math.PI),this.fill),flat(new THREE.RingGeometry(.975,1,36,1,Math.PI,Math.PI),this.edge)];
  this.coneEdge=flat(new THREE.RingGeometry(.988,1,36,1,-.65,1.3),this.edge);
  this.path=flat(new THREE.PlaneGeometry(1,1),this.fill);this.pathEdge=flat(new THREE.PlaneGeometry(.08,1),this.edge);
  const cone=new THREE.BufferGeometry(),v=[];for(let i=0;i<32;i++){const a=-.65+i*1.3/32,b=-.65+(i+1)*1.3/32;v.push(0,0,0,Math.sin(a),0,Math.cos(a),Math.sin(b),0,Math.cos(b));}cone.setAttribute('position',new THREE.Float32BufferAttribute(v,3));this.cone=new THREE.Mesh(cone,this.fill);this.group.add(this.cone);
  const arrow=new THREE.BufferGeometry();arrow.setAttribute('position',new THREE.Float32BufferAttribute([0,0,1,-.45,0,-.3,.45,0,-.3],3));this.arrow=new THREE.Mesh(arrow,this.edge);this.group.add(this.arrow);
 }
 show(s){this.group.visible=!!s;if(!s)return;this.edge.color.set(s.cancelled?'#ff7e86':'#8af0ff');this.fill.color.copy(this.edge.color);const from=new THREE.Vector3(s.fromX/10,.72,s.fromY/10),to=new THREE.Vector3(s.x/10,.72,s.y/10),yaw=Math.atan2(s.dx,s.dy);
  for(const mesh of this.group.children)mesh.visible=false;
  this.range.visible=true;this.range.position.copy(from);this.range.scale.setScalar(s.range/10);
  if(s.shape==='cone'){this.cone.visible=true;this.cone.position.copy(from);this.cone.rotation.y=yaw;this.cone.scale.setScalar(s.range/10);this.coneEdge.visible=true;this.coneEdge.position.copy(from);this.coneEdge.rotation.z=Math.atan2(-s.dy,s.dx);this.coneEdge.scale.setScalar(s.range/10);}
  else{this.target.visible=this.disk.visible=true;this.target.position.copy(to);this.disk.position.copy(to);this.target.scale.setScalar(s.r/10);this.disk.scale.setScalar(s.r/10);}
  if(s.shape==='dash'){const len=from.distanceTo(to);for(const mesh of [this.path,this.pathEdge]){mesh.visible=true;mesh.position.copy(from).lerp(to,.5);mesh.rotation.z=yaw;mesh.scale.set(s.r/5,len,1);}this.pathEdge.scale.x=1;for(const cap of this.caps){cap.visible=true;cap.position.copy(from);cap.rotation.z=yaw+Math.PI;cap.scale.setScalar(s.r/10);}}
  this.arrow.visible=true;this.arrow.position.copy(s.shape!=='cone'?to:from.clone().add(new THREE.Vector3(s.dx,0,s.dy).multiplyScalar(s.range/10)));this.arrow.rotation.y=yaw;this.arrow.scale.setScalar(1);
 }
}

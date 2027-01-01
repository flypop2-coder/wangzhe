/* Pure simulation: no DOM, native bindings, networking or rendering dependency. */
(function(root){
const {roster}=typeof module!=='undefined'?require('./characters'):root.MobaCharacters;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const skillColors=['#ffd875','#4dfed3','#ffac64','#c294ff'];
const segmentDistance=(u,a,b)=>{const x=b.x-a.x,y=b.y-a.y,t=clamp(((u.x-a.x)*x+(u.y-a.y)*y)/(x*x+y*y||1),0,1);return Math.hypot(u.x-a.x-t*x,u.y-a.y-t*y);};
function insideSkill(u,s){
 if(s.shape==='dash')return segmentDistance(u,{x:s.fromX,y:s.fromY},s)<=s.r;
 if(s.shape==='cone'){const x=u.x-s.fromX,y=u.y-s.fromY,d=Math.hypot(x,y);return d<=s.range&&(d<25||(x*s.dx+y*s.dy)/d>=Math.cos(s.angle));}
 return distance(u,s)<=s.r;
}
const lanes=[[[90,630],[90,90],[1110,90]],[[90,630],[600,360],[1110,90]],[[90,630],[1110,630],[1110,90]]];
class Match {
 constructor(hero=0){
  this.time=0;this.wave=0;this.recalling=0;this.units=[];this.shots=[];this.effects=[];this.events=[];this.score=[0,0];this.winner=null;this.gold=300;this.upgrades=0;this.cooldowns=[0,0,0];this.nextId=0;
  for(let team=0;team<2;team++){
   this.add('core',team,team?1110:90,team?90:630,0);
   for(let lane=0;lane<3;lane++){
    const p=lanes[lane][1];this.add('tower',team,team?1110+(p[0]-1110)*.56:90+(p[0]-90)*.56,team?90+(p[1]-90)*.56:630+(p[1]-630)*.56,lane);
   }
   const spawns=[[120,600,1],[78,552,0],[180,651,2],[188,564,1],[120,514,0]];
   for(const [x,y,lane] of spawns)this.add('hero',team,team?1200-x:x,team?720-y:y,lane);
  }
  this.player=this.units.find(u=>u.kind==='hero');this.player.player=true;this.player.style=hero;
  let index=hero+1;for(const u of this.units)if(u.kind==='hero'){u.style=u.player?hero:(index++%4);const h=roster[u.style];u.hp=u.maxHp=h.hp;u.speed=h.speed;u.attack=h.attack;}
 }
 add(kind,team,x,y,lane){const hp={core:2400,tower:1000,hero:600,minion:140}[kind];const u={id:this.nextId++,kind,team,x,y,lane,hp,maxHp:hp,cd:0,respawn:0,step:0};this.units.push(u);return u;}
 emit(type,data={}){if(this.events.length>=128)this.events.shift();this.events.push({type,time:this.time,...data});}
 drainEvents(){const events=this.events;this.events=[];return events;}
 damage(u,n,source){if(u.hp<=0)return;if(u.player)this.recalling=0;const amount=Math.min(u.hp,n);u.hp=Math.max(0,u.hp-n);u.hitUntil=this.time+.17;this.emit('hit',{victimStyle:u.style,sourceKind:source?.kind,x:u.x,y:u.y,id:u.id,amount,player:!!source?.player,victimPlayer:!!u.player,style:source?.style,kind:u.kind});if(u.hp)return;
  this.emit('death',{x:u.x,y:u.y,id:u.id,kind:u.kind,player:!!u.player});
  if(u.kind==='core')this.winner=1-u.team;
  if(u.kind==='hero'){this.score[1-u.team]++;u.respawn=7;}
  if(u.team===1)this.gold+=u.kind==='hero'?100:u.kind==='minion'?20:120;
 }
 skillPreview(index,aim){
  if(index!==0&&index!==1)return null;const p=this.player,style=p.style;
  const shape=index===1?'circle':style===0||style===2?'dash':'cone';
  const range=index===1?[180,245,260,220][style]:[120,240,190,180][style];
  const r=index===1?[105,145,115,155][style]:[90,0,85,0][style];
  const target=this.units.filter(u=>u.hp>0&&u.team!==p.team).sort((a,b)=>distance(a,p)-distance(b,p))[0];
  let dx=target?target.x-p.x:1,dy=target?target.y-p.y:-1,strength=target?Math.min(1,distance(p,target)/range):0;
  if(aim&&Number.isFinite(aim.x)&&Number.isFinite(aim.y)&&Math.hypot(aim.x,aim.y)>.001){dx=aim.x;dy=aim.y;strength=Number.isFinite(aim.strength)?clamp(aim.strength,0,1):1;}
  const len=Math.hypot(dx,dy)||1;dx/=len;dy/=len;
  const travel=shape==='cone'?0:range*(shape==='dash'?1:strength);
  return {index,style,shape,range,r,angle:.65,fromX:p.x,fromY:p.y,x:clamp(p.x+dx*travel,35,1165),y:clamp(p.y+dy*travel,35,685),dx,dy,color:skillColors[style]};
 }
 skill(index,aim){const p=this.player;if(!Number.isInteger(index)||index<0||index>2||this.winner!==null||p.hp<=0||this.cooldowns[index]>0||this.time<(p.castUntil||0))return false;
  this.recalling=0;this.cooldowns[index]=[5,9,12][index];const style=p.style;
  p.castUntil=this.time+.5;p.castIndex=index;
  if(index===2){p.hp=Math.min(p.maxHp,p.hp+240);this.emit('heal',{x:p.x,y:p.y,player:true});}
  else {const s=this.skillPreview(index,aim);p.facing={x:s.dx,y:s.dy};this.emit('skill',{...s,player:true});
   if(s.shape==='dash'){p.dash={x:s.fromX,y:s.fromY,start:this.time,duration:style===2?.24:.16};p.x=s.x;p.y=s.y;}
   this.effects.push({x:s.x,y:s.y,r:s.r||s.range,life:.6,team:0,color:s.color});
   for(const u of this.units)if(u.team!==p.team&&u.hp>0&&insideSkill(u,s))this.damage(u,index===0?140:style===3?320:220,p);
  }
  return true;
 }
 recall(){if(this.winner!==null||this.player.hp<=0||this.recalling)return false;this.recalling=.001;this.emit('recall',{x:this.player.x,y:this.player.y,player:true});return true;}
 buy(){if(this.gold<300||this.upgrades>=5||this.winner!==null)return false;this.gold-=300;this.upgrades++;this.emit('buy',{player:true});return true;}
 attack(u,target,distance){
  const hero=u.kind==='hero',structure=u.kind==='tower'||u.kind==='core';
  u.facing={x:(target.x-u.x)/(distance||1),y:(target.y-u.y)/(distance||1)};
  const duration=distance<25?0:structure?.12+distance/540:hero?.126:.17;
  const amount=(hero?u.attack:structure?65:12)+(u.player?this.upgrades*12:0);
  u.strikeAt=this.time;u.cd=hero?.55:.95;
  this.emit('attack',{x:u.x,y:u.y,toX:target.x,toY:target.y,player:!!u.player,team:u.team,style:u.style,kind:u.kind});
  if(!duration)this.damage(target,amount,u);
  else this.shots.push({x:u.x,y:u.y,source:u,target,amount,start:this.time,duration,structure});
 }
 advanceShots(){
  // The hit event drives damage numbers, sound and sparks on the same frame.
  this.shots=this.shots.filter(shot=>{
   if(shot.target.hp<=0||this.winner!==null)return false;
   if(this.time-shot.start<shot.duration)return true;
   this.damage(shot.target,shot.amount,shot.source);
   return false;
  });
 }
 tick(dt,input={}){if(this.winner!==null)return;dt=clamp(dt,0,.05);this.time+=dt;this.wave-=dt;this.advanceShots();
  if(this.winner!==null)return;
  if(this.recalling){if(input.x||input.y||input.attack||this.player.hp<=0)this.recalling=0;else if((this.recalling+=dt)>=3){this.player.x=120;this.player.y=600;this.recalling=0;}}
  if(this.wave<=0){this.wave=9;for(let team=0;team<2;team++)for(let lane=0;lane<3;lane++)for(let i=0;i<3;i++){
    const x=[90,140,151][lane]-[0,21,24][lane]*i,y=[569,603,630][lane]+[24,11,0][lane]*i;
    this.add('minion',team,team?1200-x:x,team?720-y:y,lane);
   }}
  this.cooldowns=this.cooldowns.map(v=>Math.max(0,v-dt));this.effects=this.effects.filter(e=>(e.life-=dt)>0);
  for(const u of this.units){
   if(u.hp<=0){if(u.kind==='hero'&&(u.respawn-=dt)<=0){u.hp=u.maxHp;u.x=u.team?1080:120;u.y=u.team?120:600;u.step=0;}continue;}
   u.cd=Math.max(0,u.cd-dt);const mobile=u.kind==='hero'||u.kind==='minion';const range=mobile?(u.kind==='hero'?95:48):185;
   let target=null,near=Infinity;
   for(const v of this.units)if(v.team!==u.team&&v.hp>0){const d=distance(u,v);if(d<near){near=d;target=v;}}
   if(target&&near<range&&u.cd===0&&(!u.player||input.attack)){
    this.attack(u,target,near);
   }
   if(this.winner!==null)break;
   if(!mobile)continue;
   let dx=0,dy=0;
   if(u.player){dx=input.x||0;dy=input.y||0;}else if(near>range*.85){
    if(near<230){dx=target.x-u.x;dy=target.y-u.y;}
    else {const path=u.team?[...lanes[u.lane]].reverse():lanes[u.lane];let p=path[Math.min(u.step+1,2)];if(Math.hypot(p[0]-u.x,p[1]-u.y)<25){u.step=Math.min(1,u.step+1);p=path[u.step+1];}dx=p[0]-u.x;dy=p[1]-u.y;}
   }
   // Keep platoons legible instead of letting all allies occupy one point.
   if(!u.player){
    const mag=Math.hypot(dx,dy)||1;dx/=mag;dy/=mag;
    for(const v of this.units){
     if(v===u||v.team!==u.team||!v.hp)continue;
     const space=(v.kind==='minion'?9:v.kind==='hero'?17:22)+(u.kind==='minion'?9:17);
     const vx=u.x-v.x,vy=u.y-v.y;
     if(Math.abs(vx)>=space||Math.abs(vy)>=space)continue;
     const d=Math.hypot(vx,vy);
     if(d===0){dx+=u.id<v.id?-1:1;continue;}
     if(d<space){const f=(1-d/space)*1.67/d;dx+=vx*f;dy+=vy*f;}
    }
   }
   const len=Math.hypot(dx,dy);if(len){const speed=u.kind==='hero'?u.speed:58;u.x=clamp(u.x+dx/Math.max(1,len)*speed*dt,35,1165);u.y=clamp(u.y+dy/Math.max(1,len)*speed*dt,35,685);}
   if(distance(u,{x:u.team?1110:90,y:u.team?90:630})<100)u.hp=Math.min(u.maxHp,u.hp+70*dt);
  }
  this.units=this.units.filter(u=>u.kind!=='minion'||u.hp>0);
 }
}
const api={Match,lanes,insideSkill};if(typeof module!=='undefined')module.exports=api;else root.MobaCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);

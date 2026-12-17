const {test}=require('node:test'),assert=require('node:assert/strict');
const {Match,insideSkill}=require('../src/core');
const {AudioBus,lengths}=require('../src/audio-bus');
const fs=require('node:fs'),path=require('node:path');

test('aimed skills use the same area as their preview, including map edges',()=>{
 for(let style=0;style<4;style++)for(let index=0;index<2;index++){
  const m=new Match(style);m.player.x=600;m.player.y=360;
  const preview=m.skillPreview(index,{x:1,y:0,strength:.7});
  const enemies=m.units.filter(u=>u.team===1);enemies.forEach((u,i)=>{u.x=470+i*54;u.y=360;});
  const before=enemies.map(u=>u.hp),expected=enemies.map(u=>insideSkill(u,preview));
  assert.equal(m.skill(index,{x:1,y:0,strength:.7}),true);
  enemies.forEach((u,i)=>assert.equal(u.hp<before[i],expected[i],`hero ${style} skill ${index} at ${u.x}`));
  if(preview.shape==='dash'){assert.equal(m.player.x,preview.x);assert.equal(m.player.y,preview.y);}
  m.cooldowns[index]=0;m.player.x=1150;m.player.y=680;const edge=m.skillPreview(index,{x:1,y:1,strength:1});m.skill(index,{x:1,y:1,strength:1});assert.ok(edge.x<=1165&&edge.y<=685);assert.ok(Number.isFinite(m.player.x+m.player.y));
 }
});
test('invalid skills cannot corrupt cooldowns and undrained events remain bounded',()=>{
 const m=new Match();for(const value of [-1,3,NaN,undefined,'1'])assert.equal(m.skill(value),false);
 assert.deepEqual(m.cooldowns,[0,0,0]);for(let i=0;i<500;i++)m.emit('hit',{amount:1});assert.equal(m.events.length,128);assert.equal(m.drainEvents().length,128);assert.equal(m.events.length,0);
});

test('native audio reuses at most eight voices, honors mute/hide and stops cancelled recall',()=>{
 const instances=[],stored={};const platform={getStorageSync:k=>stored[k],setStorageSync:(k,v)=>stored[k]=v,createInnerAudioContext(){const a={stopped:0,played:0,onPlay(fn){this.playing=fn;},onError(fn){this.error=fn;},stop(){this.stopped++;},play(){this.played++;this.playing();},destroy(){this.dead=true;}};instances.push(a);return a;}};
 const bus=new AudioBus(platform);Object.keys(lengths).forEach((name,i)=>bus.play(name,{time:i*.001,gap:0}));assert.equal(instances.length,8);assert.ok(bus.stats().started>0);
 bus.setEnabled(false);const count=bus.played;assert.equal(bus.play('impact'),false);assert.equal(bus.played,count);assert.equal(stored['yun-que-sound'],'off');assert.ok(instances.every(a=>a.stopped>0));
 bus.setEnabled(true);bus.suspend(true);assert.equal(bus.play('impact'),false);bus.suspend(false);bus.play('recall',{time:5});const recall=bus.voices.find(v=>v.name==='recall'),stops=recall.audio.stopped;bus.update({player:{x:0,y:0,hp:1},time:5,recalling:0});assert.ok(recall.audio.stopped>stops);
 bus.destroy();assert.ok(instances.every(a=>a.dead));
 for(const name of Object.keys(lengths)){const p=path.join(__dirname,'../assets/sounds',name+'.mp3');assert.ok(fs.statSync(p).size>1000,name);}
});

test('native multitouch aim releases to cast and cancellation/hide/resize never cast',()=>{
 const listeners={},gradient={addColorStop(){}},ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 const tt={createCanvas:()=>({getContext:()=>ctx}),getSystemInfoSync:()=>({windowWidth:1000,windowHeight:560}),getStorageSync:()=>0,setStorageSync(){}};
 for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize'])tt['on'+name]=f=>listeners[name]=f;
 global.requestAnimationFrame=()=>1;global.cancelAnimationFrame=()=>{};
 const app=require('../src/game').start(tt,{Arena3D:class{resize(){}render(){}}}),m=()=>app.getMatch();
 const touch=(id,x,y)=>({changedTouches:[{identifier:id,clientX:x,clientY:y}]});
 const button=id=>{app.loop.render();const b=app.getUI().buttons.find(b=>b.id===id);assert.ok(b,id);return {x:b.x+b.w/2,y:b.y+b.h/2};};
 const start=button('start');listeners.TouchStart(touch(1,start.x,start.y));app.loop.render();
 m().units=m().units.filter(u=>u.team===0);m().player.x=600;m().player.y=360;
 const b=button('skill:0'),stick=app.getUI().stick;
 listeners.TouchStart(touch(10,stick.x,stick.y));listeners.TouchMove(touch(10,stick.x+stick.r,stick.y));listeners.TouchStart(touch(20,b.x,b.y));listeners.TouchMove(touch(20,b.x+60,b.y));app.loop.update(.05);
 assert.ok(m().player.x>600);assert.equal(m().cooldowns[0],0);assert.equal(app.getUI().aim.id,20);
 listeners.TouchEnd(touch(10,stick.x+stick.r,stick.y));assert.equal(app.getUI().aim.id,20);const x=m().player.x;listeners.TouchEnd(touch(20,b.x+60,b.y));assert.ok(m().player.x>x+100);assert.equal(m().cooldowns[0],5);
 m().cooldowns[0]=0;button('skill:0');listeners.TouchStart(touch(30,b.x,b.y));const c=app.getUI().cancel;listeners.TouchMove(touch(30,c.x,c.y));listeners.TouchEnd(touch(30,c.x,c.y));assert.equal(m().cooldowns[0],0);
 for(const event of ['TouchCancel','WindowResize','Hide']){listeners.TouchStart(touch(40,b.x,b.y));if(event==='TouchCancel')listeners[event](touch(40,b.x+50,b.y));else listeners[event]();listeners.TouchEnd(touch(40,b.x+50,b.y));assert.equal(m().cooldowns[0],0);assert.equal(app.getUI().aim,null);}
 app.loop.stop();delete global.requestAnimationFrame;delete global.cancelAnimationFrame;
});

test('travel time separates the tower launch from a single hit on a moving target',()=>{
 const m=new Match(0),tower=m.units.find(v=>v.kind==='tower'&&v.team===1),p=m.player;
 m.units=[p,tower];m.wave=60;p.x=tower.x-130;p.y=tower.y;
 m.tick(.05);const launch=m.drainEvents();
 assert.deepEqual(launch.map(e=>e.type),['attack']);assert.equal(m.shots.length,1);
 const hp=p.hp,duration=m.shots[0].duration,arrival=m.time+duration;
 while(m.time+.05<arrival){m.tick(.05,{y:.5});assert.equal(p.hp,hp);}
 m.tick(.05);assert.equal(p.hp,hp-65);assert.equal(m.shots.length,0);
 const hits=m.drainEvents().filter(e=>e.type==='hit');assert.equal(hits.length,1);
 assert.equal(hits[0].y,p.y);assert.equal(hits[0].sourceKind,'tower');
});
test('a projectile cannot hit again after its target dies',()=>{
 const m=new Match(),p=m.player,tower=m.units.find(v=>v.kind==='tower'&&v.team===1);
 m.units=[p,tower];m.wave=60;p.x=tower.x-100;p.y=tower.y;
 m.tick(.05);assert.equal(m.shots.length,1);
 m.damage(p,10000);m.drainEvents();m.tick(.05);
 assert.equal(m.shots.length,0);assert.deepEqual(m.drainEvents(),[]);
});
test('walkable bridges align with the river and stay dry for all three lanes',()=>{
 const f=require('../src/field');
 for(const [x,z,yaw] of f.crossings){
  assert.equal(f.riverX(z),x);assert.equal(f.wet(x,z),false);
  for(let t=-6;t<=6;t++)assert.equal(f.ground(x+t*Math.sin(yaw),z+t*Math.cos(yaw)).toFixed(4),f.deck(t).toFixed(4));
 }
 assert.equal(f.wet(f.riverX(22),22),true);
});
test('river loop gets louder near water, splashes replace steps, mute stops the loop',()=>{
 const bus=new AudioBus({createInnerAudioContext:()=>({stop(){this.stopped=true;},play(){this.stopped=false;}})});
 const match=new Match();for(let i=0;i<32;i++)bus.update(match);
 const voice=bus.voices.find(v=>v.name==='river');assert.ok(voice.audio.loop);
 const far=voice.audio.volume;
 const p=match.player;p.x=440;p.y=220;
 for(let i=0;i<41;i++){p.x+=1;match.time+=.033;bus.update(match);}
 assert.ok(voice.audio.volume>far*2);
 assert.ok(bus.voices.some(v=>v.name==='splash'));assert.equal(bus.voices.filter(v=>v.name==='river').length,1);
 bus.setEnabled(false);assert.ok(voice.audio.stopped);
});

const {test}=require('node:test');const assert=require('node:assert/strict');
test('platform controls without DOM: simultaneous move/attack, cancellation, background pause',()=>{
 const listeners={},gradient={addColorStop(){}},ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 let canvasCount=0;const tt={createCanvas(){canvasCount++;return {width:960,height:540,getContext:()=>ctx};},getSystemInfoSync:()=>({windowWidth:960,windowHeight:540,pixelRatio:2}),getStorageSync:()=>0,setStorageSync:()=>{}};
 for(const event of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize'])tt['on'+event]=f=>listeners[event]=f;
 global.requestAnimationFrame=()=>1;global.cancelAnimationFrame=()=>{};
 const {start}=require('../src/game');const app=start(tt,{Arena3D:class{resize(){}render(){}}});assert.equal(canvasCount,6);
 const touch=(x,y,id=1)=>({changedTouches:[{identifier:id,clientX:x,clientY:y}]});
 const tap=id=>{const b=app.getUI().buttons.find(b=>b.id===id);assert.ok(b,id);listeners.TouchStart(touch(b.x+b.w/2,b.y+b.h/2));app.loop.render();};
 tap('start');assert.ok(app.getMatch());const stick=app.getUI().stick;
 const m=app.getMatch(),x=m.player.x;listeners.TouchStart(touch(stick.x,stick.y));listeners.TouchMove(touch(stick.x+stick.r,stick.y));app.loop.update(.05);assert.ok(m.player.x>x);
 const attack=app.getUI().buttons.find(b=>b.id==='attack');listeners.TouchStart(touch(attack.x+attack.w/2,attack.y+attack.h/2,2));
 const enemy=m.units.find(u=>u.team===1&&u.kind==='hero');enemy.x=m.player.x+20;enemy.y=m.player.y;const hp=enemy.hp;app.loop.update(.05);assert.ok(enemy.hp<hp);
 listeners.TouchCancel({changedTouches:[{identifier:1},{identifier:2}]});const after=m.player.x;app.loop.update(.05);assert.equal(m.player.x,after);
 listeners.Hide();assert.equal(app.loop.isStopped,true);listeners.Show();assert.equal(app.loop.isStopped,false);app.loop.stop();delete global.requestAnimationFrame;delete global.cancelAnimationFrame;
});

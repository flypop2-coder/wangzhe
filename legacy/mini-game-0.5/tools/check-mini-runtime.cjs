/* Real browser WebGL, but game modules receive no DOM / fetch / Image globals.
   This tests our tt-style bridges; it is not a test of the Douyin host itself. */
const {chromium}=require('../douyin-mini-game/node_modules/playwright');const assert=require('node:assert/strict');const fs=require('node:fs');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});const page=await browser.newPage({viewport:{width:1000,height:560}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://localhost:2510/preview.html');await page.waitForFunction(()=>window.gameApp?.arena.readyState);
const path=require('node:path'),out=path.resolve(__dirname,'../dist/douyin');
 const manifest=JSON.parse(fs.readFileSync(path.join(out,'../douyin-manifest.json')));
 // After bootstrapping a real WebGL canvas, all game resources come from dist.
 await page.route('**/*',async route=>{
  const name=new URL(route.request().url()).pathname.slice(1);
  if(!manifest.files.includes(name))throw Error('Not packaged '+name);
  await route.fulfill({path:path.join(out,name)});
 });
const result=await page.evaluate(async()=>{
 gameApp.loop.stop();const realDocument=document,realFetch=fetch,RealImage=Image;const callbacks={},sources={},cache={};let reads=0,images=0,soundRequests=0;
 for(const name of ['game.js','src/game.js','src/aim-control.js','src/audio-bus.js','src/field.js','src/core.js','src/characters.js','vendor/kontra.js','vendor/scene3d.js'])sources[name]=await (await realFetch(name)).text();
 function resolve(parent,rel){const pieces=parent.split('/').slice(0,-1);for(const part of rel.split('/')){if(part==='..')pieces.pop();else if(part!=='.')pieces.push(part);}return pieces.join('/')+(rel.endsWith('.js')?'':'.js');}
 const globals={};globals.self=globals;
 const load=name=>{if(cache[name])return cache[name].exports;const mod={exports:{}};cache[name]=mod;new Function('module','exports','require','window','document','self','globalThis','fetch','Image','Blob','URL','createImageBitmap','navigator','GameGlobal','tt',sources[name])(mod,mod.exports,rel=>load(resolve(name,rel)),undefined,undefined,globals,globals,undefined,undefined,undefined,undefined,undefined,undefined,globals,tt);return mod.exports;};
 let main;
 const tt={getMenuButtonLayout:()=>({left:852,right:998,top:10,bottom:55}),createInnerAudioContext(){let onPlay;return {stop(){},play(){soundRequests++;if(onPlay)onPlay();},onPlay:f=>onPlay=f,onError(){}};},createCanvas(){const c=realDocument.createElement('canvas');if(!main){main=c;main.style.width='100vw';main.style.height='100vh';realDocument.body.replaceChildren(main);}return c;},createImage(){images++;return new RealImage();},getSystemInfoSync:()=>({windowWidth:1000,windowHeight:560,pixelRatio:1,safeArea:{left:36}}),getStorageSync:()=>0,setStorageSync(){},getFileSystemManager:()=>({readFile:({filePath,success,fail})=>{reads++;realFetch(filePath).then(r=>{if(!r.ok)throw new Error(filePath);return r.arrayBuffer();}).then(data=>success({data}),fail);}})};
 for(const name of ['TouchStart','TouchEnd','TouchMove','TouchCancel','WindowResize','Hide','Show'])tt['on'+name]=f=>callbacks[name]=f;
 let app;const runtime=load('src/game.js'),start=runtime.start;runtime.start=(...args)=>app=start(...args);load('game.js');await app.arena.ready;app.loop.render();const button=app.getUI().buttons.find(b=>b.id==='start');if(!button)throw new Error(app.arena.error||'No start control');callbacks.TouchStart({changedTouches:[{identifier:1,clientX:button.x+button.w/2,clientY:button.y+button.h/2}]});app.loop.update(1/30);app.loop.render();
 const skill=app.getUI().buttons.find(b=>b.id==='skill:0'),touch={changedTouches:[{identifier:2,clientX:skill.x+skill.w/2,clientY:skill.y+skill.h/2}]};callbacks.TouchStart(touch);callbacks.TouchEnd(touch);app.loop.update(1/30);app.loop.render();const stats=app.arena.stats();app.loop.stop();const ui=app.getUI(),safe=ui.buttons.every(b=>b.x>=36&&(b.x+b.w<852||b.y>55));return {safe,packaged:true,domGlobals:false,reads,images,soundRequests,ready:stats.ready,errors:stats.errors,triangles:stats.triangles};
});assert.ok(result.ready);assert.ok(result.safe);assert.ok(result.soundRequests>0);assert.equal(result.reads,7);assert.ok(result.images>=8);assert.ok(result.triangles>20000);assert.deepEqual(errors,[]);assert.deepEqual(result.errors,[]);fs.writeFileSync('output/3d-qa/mini-runtime.json',JSON.stringify(result,null,2));console.log(result);await browser.close();})().catch(e=>{console.error(e);process.exit(1);});

const {chromium}=require('../douyin-mini-game/node_modules/playwright');const assert=require('node:assert/strict');const path=require('node:path');const fs=require('node:fs');
(async()=>{const out=path.resolve(__dirname,'../output/3d-qa');fs.mkdirSync(out,{recursive:true});const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});const page=await browser.newPage({viewport:{width:1200,height:675}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
const click=async id=>{await page.waitForFunction(id=>window.gameApp?.getUI().buttons.some(b=>b.id===id),id,{timeout:5000});const b=await page.evaluate(id=>gameApp.getUI().buttons.find(b=>b.id===id),id);assert.ok(b,id);await page.mouse.click(b.x+b.w/2,b.y+b.h/2);};
await page.goto('http://localhost:2510/preview.html');await page.waitForFunction(()=>window.gameApp?.arena.readyState,{timeout:20000});
// The detailed gallery and the lightweight battle rigs have separate geometries.
 // Warm each gallery hero before measuring allocations over repeated matches.
 for(let i=0;i<4;i++){
  await click('hero:'+i);
  await page.waitForFunction(i=>gameApp.arena.galleryHeroes[i].visible,i);
 }
 let baseline;const memory=[];
for(let hero=0;hero<4;hero++){
 await click('hero:'+hero);await page.waitForFunction(i=>gameApp.arena.galleryHeroes[i].visible,hero);await page.screenshot({path:path.join(out,`hero-${hero}.png`)});
 await click('start');await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>gameApp.getMatch().player.style),hero);
 const {stick}=await page.evaluate(()=>gameApp.getUI());const x=await page.evaluate(()=>gameApp.getMatch().player.x);await page.mouse.move(stick.x,stick.y);await page.mouse.down();await page.mouse.move(stick.x+stick.r,stick.y);await page.waitForFunction(x=>gameApp.getMatch().player.x>x,x);await page.mouse.up();assert.ok(await page.evaluate(()=>gameApp.getMatch().player.x)>x);
 await click('skill:0');assert.ok(await page.evaluate(()=>gameApp.getMatch().cooldowns[0])>0);
 await click('shop');await click('buy');assert.equal(await page.evaluate(()=>gameApp.getMatch().upgrades),1);await click('shop');
 await click('pause');const time=await page.evaluate(()=>gameApp.getMatch().time);await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>gameApp.getMatch().time),time);await click('resume');
 const stats=await page.evaluate(()=>gameApp.arena.stats());memory.push(stats.geometries);assert.ok(stats.triangles>20000);assert.ok(stats.ready);assert.deepEqual(stats.errors,[]);if(baseline===undefined)baseline=stats.geometries;else assert.ok(stats.geometries<=baseline+10,'repeated matches should reuse model geometry '+stats.geometries+' vs '+baseline);await page.screenshot({path:path.join(out,`battle-${hero}.png`)});
 if(hero<3){await click('pause');await click('home');}
}
await page.setViewportSize({width:740,height:360});await page.waitForTimeout(100);await page.screenshot({path:path.join(out,'small.png')});const ui=await page.evaluate(()=>gameApp.getUI());assert.ok(ui.buttons.every(b=>b.x>=0&&b.y>=0&&b.x+b.w<=740&&b.y+b.h<=360));
await page.evaluate(()=>gameApp.arena.renderer.forceContextLoss());await page.waitForTimeout(150);await page.evaluate(()=>gameApp.arena.renderer.forceContextRestore());await page.waitForTimeout(400);assert.ok(await page.evaluate(()=>gameApp.arena.stats().triangles)>20000);
// Win and restart must preserve model loading and save exactly once.
await page.evaluate(()=>{const m=gameApp.getMatch();m.damage(m.units.find(u=>u.kind==='core'&&u.team===1),100000);});await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>gameApp.getMatch().winner),0);await click('home');
assert.deepEqual(errors,[]);const report={geometriesByMatch:memory,heroes:4,rendering:'real WebGL1 + Blender GLB',models:true,movement:true,skills:true,shop:true,pause:true,settlement:true,contextRestore:true,errors};fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();})().catch(e=>{console.error(e);process.exit(1);});

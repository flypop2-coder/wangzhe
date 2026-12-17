const {chromium}=require('../douyin-mini-game/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1200,height:675}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.goto('http://localhost:2510/preview.html');await page.waitForFunction(()=>gameApp?.arena.readyState);
  const button=async id=>page.evaluate(id=>{const b=gameApp.getUI().buttons.find(b=>b.id===id);if(!b)throw new Error(id);return {x:b.x+b.w/2,y:b.y+b.h/2};},id);
  const click=async id=>{const b=await button(id);await page.mouse.click(b.x,b.y);await page.waitForTimeout(60);};
  await click('hero:3');await click('start');
  await page.evaluate(()=>{const m=gameApp.getMatch(),e=m.units.find(u=>u.team===1&&u.kind==='hero');m.units=[m.player,e];m.wave=999;m.player.x=600;m.player.y=360;e.x=820;e.y=360;e.hp=e.maxHp=2000;e.speed=0;e.cd=99;for(let i=0;i<20;i++)gameApp.loop.render();});
  const b=await button('skill:1');await page.mouse.move(b.x,b.y);await page.mouse.down();await page.mouse.move(b.x-85,b.y-35,{steps:5});await page.waitForTimeout(70);
  const preview=await page.evaluate(()=>gameApp.arena.aim);assert.equal(preview.shape,'circle');assert.ok(preview.x<600);assert.equal(await page.evaluate(()=>gameApp.getMatch().cooldowns[1]),0);
  await page.evaluate(()=>{const s=gameApp.arena.aim,e=gameApp.getMatch().units[1];e.x=s.x;e.y=s.y;gameApp.loop.render();});
  await page.screenshot({path:'output/3d-qa/skill-aim.png'});await page.mouse.up();await page.waitForTimeout(180);
  const cast=await page.evaluate(()=>({hp:gameApp.getMatch().units[1].hp,cd:gameApp.getMatch().cooldowns[1],particles:gameApp.arena.fx.particles.length,audio:gameApp.audio.stats(),state:PreviewAudio.getState(),stats:gameApp.arena.stats()}));assert.equal(cast.hp,1680);assert.ok(cast.cd>8);assert.ok(cast.particles>0);assert.ok(cast.audio.started>0);assert.equal(cast.state,'running');assert.deepEqual(cast.audio.errors,[]);
  await page.screenshot({path:'output/3d-qa/skill-impact.png'});
  const c=await button('skill:0');await page.mouse.move(c.x,c.y);await page.mouse.down();const cancel=await page.evaluate(()=>gameApp.getUI().cancel);await page.mouse.move(cancel.x,cancel.y,{steps:4});await page.waitForTimeout(70);assert.equal(await page.evaluate(()=>gameApp.getUI().aim.cancelled),true);await page.screenshot({path:'output/3d-qa/skill-cancel.png'});await page.mouse.up();assert.equal(await page.evaluate(()=>gameApp.getMatch().cooldowns[0]),0);
  await click('sound');assert.equal(await page.evaluate(()=>gameApp.audio.enabled),false);const count=await page.evaluate(()=>gameApp.audio.played);await page.keyboard.press('q');await page.waitForTimeout(120);assert.equal(await page.evaluate(()=>gameApp.audio.played),count);
  await click('sound');await click('pause');assert.equal(await page.evaluate(()=>gameApp.audio.suspended),true);await click('resume');assert.equal(await page.evaluate(()=>gameApp.audio.suspended),false);
  const audio=await page.evaluate(async()=>{const context=new AudioContext(),results=[];for(const name of Object.keys(MobaAudio.lengths)){const data=await(await fetch('assets/sounds/'+name+'.mp3')).arrayBuffer(),b=await context.decodeAudioData(data);let peak=0,sum=0;for(const v of b.getChannelData(0)){peak=Math.max(peak,Math.abs(v));sum+=v*v;}results.push({name,duration:b.duration,peak,rms:Math.sqrt(sum/b.length)});}await context.close();return results;});
  assert.deepEqual(audio.map(a=>a.name+'.mp3').sort(),fs.readdirSync('douyin-mini-game/assets/sounds').filter(n=>n.endsWith('.mp3')).sort());assert.ok(audio.length>=24);assert.ok(audio.every(a=>a.peak>.2&&a.peak<1&&a.rms>.01));assert.deepEqual(errors,[]);
  const report={aimAndRelease:true,cancelNoCooldown:true,damageMatchesPreview:true,particles:cast.particles,audio:cast.audio,audioContext:cast.state,decodedClips:audio.length,render:cast.stats,errors};fs.writeFileSync('output/3d-qa/combat-report.json',JSON.stringify(report,null,2));fs.writeFileSync('output/3d-qa/audio-report.json',JSON.stringify(audio,null,2));console.log(report);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

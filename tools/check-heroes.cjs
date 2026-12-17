/* Render actual game GLBs and exercise tap and drag controls.
 * --video additionally records the four rigs side by side with FFmpeg. */
const {chromium}=require('../douyin-mini-game/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const out=path.resolve(__dirname,'../output/model-06');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:640}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto('http://127.0.0.1:2510/preview.html');
  await page.waitForFunction(()=>window.gameApp?.arena.readyState);
  await page.evaluate(()=>{gameApp.loop.stop();gameApp.loop.render();});
  for(let i=0;i<4;i++){
   const b=await page.evaluate(i=>gameApp.getUI().buttons.find(b=>b.id==='hero:'+i),i);
   await page.mouse.click(b.x+b.w/2,b.y+b.h/2);await page.evaluate(()=>gameApp.loop.render());
   await page.mouse.move(570,332);await page.mouse.down();await page.mouse.move(665,335,{steps:4});await page.mouse.up();
   assert.equal(await page.evaluate(()=>gameApp.arena.reactionAt),undefined);
   assert.ok(await page.evaluate(()=>Math.abs(gameApp.arena.heroYaw-95*(560/640)*.012)<.015));
   await page.mouse.click(587,338);
   const result=await page.evaluate(i=>{
    const a=gameApp.arena,d=a.galleryHeroes[i].userData,tapped=Number.isFinite(a.reactionAt);
    a.reactionAt=0;a.heroYaw=0;a.render(null,'home',i,.65);
    const closed=d.closed.map(o=>o.visible);
    const action=gameApp.canvas.toDataURL('image/jpeg',.91).split(',')[1];
    a.render(null,'home',i,2.23);
    return {tapped,closed,open:d.eyes.every(o=>o.visible),action};
   },i);
   assert.ok(result.tapped&&result.open);
   if(i===1)assert.deepEqual(result.closed,[true,true]);
   fs.writeFileSync(path.join(out,'react-'+i+'.jpg'),Buffer.from(result.action,'base64'));
  }
  await page.evaluate(()=>{
   const a=gameApp.arena,{gallery,galleryHeroes:heroes,camera,renderer}=a;
   a.render(null,'home',0,0);a.reactionAt=undefined;
   const ground=gallery.children.find(g=>g.isGroup&&!heroes.includes(g));
   ground.scale.x=1.89;ground.scale.z=1.16;
   const pad=gallery.children.find(m=>m.material===a.shadowMat);
   const places=[-6.08,-2,2.09,6.02];
   heroes.forEach((g,i)=>{
    g.visible=true;g.position.x=places[i];g.scale.setScalar([.989,1.022,.891,.91][i]);
    const shadow=i?pad.clone():pad;shadow.position.x=places[i];shadow.scale.set(i===1?4.5:3.7,3.3,1);gallery.add(shadow);
   });
   camera.fov=18.9;camera.position.set(0,4.42,21.82);camera.lookAt(0,2.14,0);camera.updateProjectionMatrix();
   const width=gameApp.canvas.width,height=gameApp.canvas.height;
   const sheet=document.createElement('canvas');sheet.width=width;sheet.height=height;
   const ctx=sheet.getContext('2d');
   window.drawParty=(time,angle,pose,format)=>{
    a.reactionAt=pose===null?undefined:pose;
    heroes.forEach((g,i)=>{
     a.animate(g,time,false,0,true);g.rotation.y=Math.atan2(-places[i],camera.position.z)+angle;
    });
    renderer.info.reset();renderer.clear();renderer.render(a.scene,camera);ctx.drawImage(gameApp.canvas,0,0);
    const shade=ctx.createLinearGradient(0,height*.77,0,height);
    shade.addColorStop(0,'rgba(5,16,30,0)');shade.addColorStop(1,'rgba(4,14,26,.96)');
    ctx.fillStyle=shade;ctx.fillRect(0,height*.77,width,height*.23);
    ctx.fillStyle='#fff1c9';ctx.font='bold 30px "Songti SC",serif';ctx.textBaseline='middle';ctx.textAlign='center';
    heroes.forEach((g,i)=>{
     const v=g.position.clone().project(camera);
     ctx.fillText(MobaCharacters.roster[i].name,(v.x+1)*width/2,height*.887);
    });
    return sheet.toDataURL(format,.929).split(',')[1];
   };
  });
  const frame=async(t,yaw,pose=null,format='image/jpeg')=>Buffer.from(await page.evaluate(args=>window.drawParty(...args),[t,yaw,pose,format]),'base64');
  for(const [name,yaw,pose] of [['lineup',0,null],['side',-Math.PI/2,null],['back',Math.PI,null],['expressions',0,-.64]]){
   fs.writeFileSync(path.join(out,name+'.png'),await frame(0,yaw,pose,'image/png'));
  }
  if(process.argv.includes('--video')){
   const proc=spawn('ffmpeg',['-y','-v','error','-framerate','24','-f','image2pipe','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','18','-preset','veryfast','-movflags','+faststart',path.join(out,'turntable.mp4')],{stdio:['pipe','ignore','inherit']});
   for(let i=0;i<216;i++){
    const t=i/24,a=Math.max(0,Math.min(1,(t-.6)/6.45));
    const jpeg=await frame(t,Math.PI*2*a*a*(3-2*a),t>7?7.2:null);
    if(!proc.stdin.write(jpeg))await once(proc.stdin,'drain');
   }
   proc.stdin.end();const [code]=await once(proc,'close');assert.equal(code,0);
  }
  assert.deepEqual(errors,[]);console.log('Four models, tap reactions, drag rotation and pose checks passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

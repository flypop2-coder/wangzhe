/* A reproducible demonstration with arranged lane encounters. Capture the real
 * WebGL canvas and the game's Web Audio graph on the same 30 Hz simulation clock.
 * Frame rendering is offline, so the clip isn't a device benchmark.
 */
const {chromium}=require('../douyin-mini-game/node_modules/playwright');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../output/3d-qa');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'valley-demo-'));
fs.mkdirSync(dir,{recursive:true});
const fps=30,frames=129;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:960,height:540}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(seconds=>{
   window.demoTime=0;
   window.AudioContext=class extends OfflineAudioContext{
    constructor(){super(2,Math.round(seconds*44100),44100);window.audioRender=this;}
    get currentTime(){return window.demoTime;}
    resume(){return Promise.resolve();}
    createBufferSource(){
     const source=super.createBufferSource(),start=source.start.bind(source);
     source.start=()=>start(window.demoTime);
     return source;
    }
   };
  },frames*4/fps);
  await page.goto('http://127.0.0.1:2510/preview.html');await page.waitForFunction(()=>window.gameApp?.arena.readyState);
  await page.evaluate(()=>{
   const app=gameApp;app.loop.stop();window.refresh=()=>app.loop.render();
   window.touch=(role,id,x=0,y=0)=>{
    const b=app.getUI().buttons.find(o=>o.id===id);
    if(!b)throw Error('Missing '+id);
    listeners[role]({changedTouches:[{identifier:1,clientX:b.x+b.w/2+x,clientY:b.y+b.h/2+y}]});
   };
   window.tap=id=>{window.touch('start',id);window.refresh();};
   window.setUp=style=>{
    if(style){window.tap('pause');window.tap('home');}
    window.tap('hero:'+style);
   };
   window.fight=style=>{
    window.tap('start');
    const m=app.getMatch(),p=m.player,enemies=m.units.filter(u=>u.team===1&&u.kind==='hero');
    m.time=16;m.wave=9;
    const [x,y]=[[498,414],[893,630],[257,90],[545,390]][style];
    const vx=style===0||style===3?.89:1,vy=vx===1?0:-.46;
    p.x=x;p.y=y;
    for(let i=0;i<2;i++){
     const e=enemies[i];e.x=x+vx*(146+51*i);e.y=y+vy*(146+51*i)+(i===0?9:-17);
    }
    for(let i=0;i<3;i++)m.add('minion',1,x+vx*(118+25*i),y+vy*(118+25*i)+i*12,1);
    app.arena.target.set(x/10,0,y/10);
    app.arena.cameraZoom=1;
   };
  });
  for(let style=0;style<4;style++){
   await page.evaluate(i=>window.setUp(i),style);
   for(let frame=0;frame<frames;frame++){
    const index=style*frames+frame;
    const jpg=await page.evaluate(({index,style,frame})=>{
     window.demoTime=index/30;
     const app=window.gameApp;
     if(frame<30){
      app.arena.heroYaw=.43-frame*.019;
      app.arena.render(null,'home',style,window.demoTime);
     }else{
      if(frame===30)window.fight(style);
      if(frame===39)window.touch('start','skill:1');
      const dx=(style===2?41:36),dy=style===0||style===3?-14:0;
      if(frame>=40&&frame<57)window.touch('move','skill:1',dx*(frame-40)/16,dy*(frame-40)/16);
      if(frame===57)window.touch('end','skill:1',dx,dy);
      if(frame===80){window.touch('start','skill:0');window.touch('end','skill:0',65,dy*2);}
      if(frame===89)window.dispatchEvent(new KeyboardEvent('keydown',{key:' '}));
      if(frame===120)window.dispatchEvent(new KeyboardEvent('keyup',{key:' '}));
      app.loop.update(1/30);window.refresh();
     }
     return app.canvas.toDataURL('image/jpeg',.94).split(',')[1];
    },{index,style,frame});
    fs.writeFileSync(path.join(temp,String(index).padStart(4,'0')+'.jpg'),Buffer.from(jpg,'base64'));
   }
   const state=await page.evaluate(()=>({audio:gameApp.audio.stats(),hp:gameApp.getMatch().player.hp,cd:gameApp.getMatch().cooldowns}));
   console.log(style,state);
   assert.ok(state.cd[0]>0&&state.cd[1]>0&&state.hp>0);assert.deepEqual(state.audio.errors,[]);
  }
  const audio=await page.evaluate(async()=>{
   const b=await window.audioRender.startRendering(),left=b.getChannelData(0),right=b.getChannelData(1);
   const pcm=new Int16Array(b.length*2);
   let peak=0,power=0;
   for(let i=0;i<b.length;i++){
    const l=left[i],r=right[i];peak=Math.max(peak,Math.abs(l),Math.abs(r));power+=l*l+r*r;
    pcm[2*i]=Math.max(-32767,Math.min(32767,l*32767));pcm[2*i+1]=Math.max(-32767,Math.min(32767,r*32767));
   }
   let bytes=new Uint8Array(pcm.buffer),audio='';
   for(let j=0;j<bytes.length;j+=8192)audio+=String.fromCharCode(...bytes.subarray(j,j+8192));
   return {peak,rms:Math.sqrt(power/(2*b.length)),data:btoa(audio)};
  });
  console.log('Stereo',audio.peak,audio.rms,errors);assert.ok(audio.rms>.003&&audio.peak<1);assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(temp,'mix.pcm'),Buffer.from(audio.data,'base64'));
  execFileSync('ffmpeg',['-y','-v','error','-framerate',String(fps),'-i',path.join(temp,'%04d.jpg'),'-f','s16le','-ar','44100','-ac','2','-i',path.join(temp,'mix.pcm'),'-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','-c:a','aac','-b:a','160k',path.join(dir,'valley-demo.mp4')]);
  fs.rmSync(temp,{recursive:true,force:true});
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

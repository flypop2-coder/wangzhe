(function(root){
const {Match,lanes}=typeof module!=='undefined'?require('./core'):root.MobaCore;
const Characters=typeof module!=='undefined'?require('./characters'):root.MobaCharacters;
const Framework=typeof module!=='undefined'?require('../vendor/kontra'):root.MobaFramework;
const Scene3D=typeof module!=='undefined'?require('../vendor/scene3d'):root.Moba3D;
const {AimControl}=typeof module!=='undefined'?require('./aim-control'):root.MobaAim;
const {AudioBus}=typeof module!=='undefined'?require('./audio-bus'):root.MobaAudio;
function start(platform,options={}){
 const canvas=platform.createCanvas(),hud=platform.createCanvas(),ctx=hud.getContext('2d');
 const arena=new (options.Arena3D||Scene3D.Arena3D)(canvas,hud,platform);
 const aim=new AimControl(),audio=new AudioBus(platform);let numbers=[],hurtUntil=0;
 let menuY=16,inset=0;
 let width=0,height=0,dpr=1,scale=1,W=1000,H=560,match=null,paused=false,screen='home',record=0,settled=false,selected=0,loop,shop=false;
 const touches=new Map(),keys=new Set(),input={x:0,y:0,attack:false};let buttons=[],stick=null;
 const portraits=Characters.roster.map((h,i)=>{const c=platform.createCanvas();c.width=200;c.height=220;Characters.draw(c.getContext('2d'),i,100,115,165);if(platform.createImage){const im=platform.createImage();im.onload=()=>{portraits[i]=im;};im.src='assets/portraits/'+h.id+'.png';}return c;});
 try{record=Number(platform.getStorageSync('yun-que-wins'))||0;selected=Math.max(0,Math.min(3,Number(platform.getStorageSync('yun-que-hero'))||0));}catch(e){}
 function clearControls(){touches.clear();keys.clear();aim.clear();arena.aim=null;input.x=input.y=0;input.attack=false;}
 function resize(){const s=platform.getSystemInfoSync();width=s.windowWidth||s.screenWidth;height=s.windowHeight||s.screenHeight;dpr=Math.min(s.pixelRatio||1,1.5);scale=Math.min(width/1000,height/560);W=width/scale;H=height/scale;inset=Math.max(0,Math.min(84,(s.safeArea?.left||0)/scale-12));
  menuY=16;
  try{
   const capsule=platform.getMenuButtonLayout?.();
   if(capsule?.bottom>0)menuY=Math.min(120,Math.max(16,capsule.bottom/scale+9));
  }catch(e){}
  hud.width=Math.round(width*dpr);hud.height=Math.round(height*dpr);arena.resize(width,height,dpr);clearControls();}
 resize();if(platform.onWindowResize)platform.onWindowResize(resize);
 const text=(s,x,y,size=16,color='#ecede7',align='left',weight='normal')=>{ctx.fillStyle=color;ctx.font=`${weight} ${size}px sans-serif`;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,x,y);};
 const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
 function line(points,color,width=1){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
 function circle(x,y,r,fill,stroke,width=1){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
 function panel(x,y,w,h,opacity=.9){const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,`rgba(12,30,43,${opacity})`);g.addColorStop(1,`rgba(22,47,59,${opacity})`);box(x,y,w,h,g);ctx.strokeStyle='#71877f88';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);}
 function addButton(id,x,y,w,h,action,active=true,r=0){if(active)buttons.push({id,x,y,w,h,action,r});}
 function button(id,label,x,y,w,h,action,active=true,primary=false){
  const g=ctx.createLinearGradient(x,y,x,y+h);g.addColorStop(0,primary?'#c7af78':'#254e66');g.addColorStop(1,primary?'#83704a':'#183449');box(x,y,w,h,active?g:'#24333b');ctx.strokeStyle=primary?'#e4cf99':'#658b9a';ctx.lineWidth=1;ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  line([[x+6,y+6],[x+6,y+1],[x+16,y+1]],'#eee0b2');line([[x+w-6,y+h-6],[x+w-6,y+h-1],[x+w-16,y+h-1]],'#eee0b2');
  text(label,x+w/2,y+h/2,Math.min(18,(w-12)/Math.max(1,label.length)),active?(primary?'#152736':'#e8e7db'):'#83949b','center',primary?'bold':'normal');addButton(id,x,y,w,h,action,active);
 }
 function begin(){if(arena.readyState===false)return;if(platform.enterFullscreen)platform.enterFullscreen().catch(()=>{});match=new Match(selected);screen='battle';settled=false;paused=false;shop=false;clearControls();audio.reset();audio.suspend(false);numbers=[];hurtUntil=0;}
 function choose(i){selected=i;focus=0;arena.heroYaw=0;arena.reactionAt=undefined;try{platform.setStorageSync('yun-que-hero',i);}catch(e){}}
 function portrait(i,x,y,w,h){const im=portraits[i];ctx.drawImage(im,x,y,w,h);}
 function symbol(kind,x,y,r,color='#f5e5ba'){
  ctx.save();ctx.translate(x,y);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2;
  if(kind==='attack'){line([[-r*.4,r*.45],[r*.4,-r*.45]],color,4);line([[r*.4,-r*.45],[r*.1,-r*.36],[r*.32,-r*.12],[r*.4,-r*.45]],color,2);line([[-r*.5,r*.1],[-r*.13,r*.46]],color,3);}
  else if(kind==='heal'){box(-2,-r*.45,4,r*.9,color);box(-r*.45,-2,r*.9,4,color);}
  else if(kind==='recall'){ctx.beginPath();ctx.ellipse(0,r*.25,r*.5,r*.17,0,0,Math.PI*2);ctx.stroke();line([[0,r*.25],[0,-r*.42],[-r*.22,-r*.18],[0,-r*.42],[r*.22,-r*.18]],color,2);}
  else if(kind==='burst'){for(let i=0;i<4;i++){ctx.rotate(Math.PI/4);line([[0,-r*.55],[r*.14,-r*.15],[0,0],[-r*.14,-r*.15],[0,-r*.55]],color,2);}}
  else{for(let i=-1;i<=1;i++)line([[i*r*.22-r*.24,r*.35],[i*r*.22+r*.24,-r*.35],[i*r*.22+.02,-r*.27]],color,2);}
  ctx.restore();
 }
 let atlas=null,focus=0;
 if(platform.createImage){
  const image=platform.createImage();image.onload=()=>{atlas=image;};
  image.src='assets/textures/ability-atlas.jpg';
 }
 const gold='#f6d699',milk='#fff2d0',muted='#b0c8cc';
 function fade(x,y,w,h,stops,vertical=false){
  const g=ctx.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);
  for(const [t,color] of stops)g.addColorStop(t,color);box(x,y,w,h,g);
 }
 function polygon(points,fill,stroke,width=1){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
 }
 function diamond(x,y,d,c){polygon([[x,y-d],[x+d,y],[x,y+d],[x-d,y]],c);}
 function rule(x,y,w){
  line([[x,y],[x+w,y]],'#ecd49761');diamond(x,y,2.2,gold);diamond(x+w,y,2.2,gold);
 }
 function serif(label,x,y,size,c=milk,align='center'){
  ctx.save();ctx.font='bold '+size+'px "Songti SC","STSong","Noto Serif CJK SC",serif';
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=c;
  if(c!== '#372512'){ctx.shadowBlur=8;ctx.shadowColor='#081523ce';ctx.shadowOffsetY=3;}ctx.fillText(label,x,y);ctx.restore();
 }
 function medal(i,x,y,r,selected){
  const bg=ctx.createLinearGradient(x,y-r,x,y+r);
  bg.addColorStop(0,'#11202d');bg.addColorStop(1,selected?'#b48549':'#35596a');
  circle(x,y,r+3,'#061525bb',selected?'#ffdf88':'#82959c',selected?1.8:1);
  circle(x,y,r,bg);
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();
  portrait(i,x-r,y-r,2*r,r*2.25);ctx.restore();
  circle(x,y,r,'#00000000',selected?milk:'#dfe7df7a');
 }
 function skillIcon(i,x,y,r,highlight=false){
  ctx.save();ctx.shadowBlur=highlight?14:7;ctx.shadowColor=highlight?'#ffbe59':'#000a17dd';
  circle(x,y,r+3,'#0b1827',highlight?'#ffe5a3':'#dec895',highlight?1.85:1.15);ctx.restore();
  if(atlas){
   const cell=atlas.width/4;
   ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();
   ctx.drawImage(atlas,i%4*cell+2,Math.floor(i/4)*cell+2,cell-4,cell-4,x-r,y-r,2*r,2*r);ctx.restore();
  }else symbol(i===8?'attack':i===9?'heal':i===10?'recall':i%2?'burst':'dash',x,y,r);
  circle(x,y,r,'#00000000',highlight?'#fff0af':'#c6e7f0af',1);
 }
 function startButton(x,y,w,h){
  const ready=arena.readyState!==false,half=w*.5;
  const g=ctx.createLinearGradient(x,y,x,y+h);
  g.addColorStop(0,'#fff0b4');g.addColorStop(.49,'#f5cc7d');g.addColorStop(1,'#b87834');
  function outline(d){
   const l=x+d,r=x+w-d,b=y+h-d,t=y+d;
   return [[l+14,t],[r-14,t],[r,y+h/2],[r-14,b],[l+14,b],[l,y+h/2]];
  }
  polygon(outline(0),'#242b34',gold);polygon(outline(4),ready?g:'#223644','#ffefbd');
  if(ready){
   for(const sign of [-1,1]){
    const tip=x+half+sign*(half-28),mid=y+h/2;
    diamond(tip,mid,4,'#815629');line([[tip,mid],[tip-sign*(half-111),mid]],'#79481f99');
   }
   serif('开始对战',x+half,y+h/2,26,'#372512');
  }else text(arena.error?'资源载入失败':'正在载入  '+Math.round((arena.art?.done||0)/(arena.art?.total||14)*100)+'%',x+half,y+h/2,17,gold,'center');
  addButton('start',x,y,w,h,begin,ready);
 }
 function roundAction(id,label,x,y,r,kind,action,cd=0,total=1){
  const i=kind==='attack'?8:kind==='heal'?9:kind==='recall'?10:match.player.style*2+(kind==='burst'?1:0);
  const held=(kind==='attack'&&input.attack)||aim.active&&id==='skill:'+aim.active.index;
  skillIcon(i,x,y,held?r-2:r,held);
  if(cd>0){
   circle(x,y,r,'#08152b66');
   ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,cd/total));ctx.closePath();ctx.fillStyle='#06162cd6';ctx.fill();
   text(cd<1?cd.toFixed(1):String(Math.ceil(cd)),x,y,23,'#fff5da','center','bold');
  }
  ctx.save();ctx.shadowBlur=4;ctx.shadowColor='#061323';ctx.shadowOffsetY=1;
  text(label,x,y+r+15,13,'#fffae8','center','bold');ctx.restore();
  addButton(id,x-r,y-r,r*2,r*2,action,cd===0,r);
 }
 function homeHUD(){
  const h=Characters.roster[selected],cx=W*.802,w=Math.min(330,W*.31),x=cx-w/2;
  const top=(H-560)*.5;
  fade(0,0,W,H,[[0,'#071a30cd'],[.16,'#081a351a'],[.41,'#04162b00'],[.55,'#08192929'],[.685,'#081b32d6'],[.92,'#07172bfd'],[1,'#091c31f7']]);
  fade(0,0,W,H,[[0,'#03132944'],[.15,'#03132900'],[.68,'#03132900'],[1,'#021126ba']],true);
  ctx.save();ctx.translate(inset,0);
  serif('奶龙融耀',27,top+39,28,milk,'left');
  rule(29,top+64,107);
  line([[68,top+90],[68,top+497]],'#ffdc9988');diamond(68,top+90,4,gold);diamond(68,top+497,4,gold);
  Characters.roster.forEach((hero,i)=>{
   const cy=top+135+i*99,active=selected===i;
   if(active)polygon([[68,cy-43],[109,cy],[68,cy+42],[27,cy]],'#202330a8','#ffcf74',1.7);
   medal(i,68,cy,active?33:28,active);
   if(active)diamond(114,cy,4,gold);
   polygon([[36,cy+28],[100,cy+28],[94,cy+47],[42,cy+47]],active?'#79572d':'#0d2139',active?gold:'#98abb7');
   text(hero.name,68,cy+37,13,active?'#fff0be':'#d3e5e8','center','bold');
   addButton('hero:'+i,23+inset,cy-44,94,93,()=>choose(i));
  });
  ctx.restore();
  const center=.393*W;
  fade(center-100,H-51,200,30,[[0,'#03152a00'],[.29,'#041c31cc'],[.71,'#041c31cc'],[1,'#03152a00']]);
  text('轻点互动   ·   拖动旋转',center,H-36,13,'#fff0ce','center');
  const centerText=(s,y,size,color=milk,bold=false)=>text(s,cx,top+y,size,color,'center',bold?'bold':'normal');
  rule(x,top+49,w*.21);rule(x+w*.79,top+49,w*.21);
  centerText('云 阙 峡 谷   ·   5V5',49,13,gold,true);
  serif(h.name,cx,top+112,58);
  centerText(h.role,166,17,'#a4e5e2',true);
  centerText('「 '+h.quote+' 」',199,14,'#d7d9cf');
  const stats=[['生命',h.hp],['移速',h.speed],['攻击',h.attack]];
  rule(x,top+226,w);
  stats.forEach(([label,value],i)=>{
   const xx=x+w*(i+.5)/3;
   if(i)line([[x+w*i/3,top+240],[x+w*i/3,top+277]],'#e7c68d64');
   text(String(value),xx,top+251,22,milk,'center','bold');
   text(label,xx,top+274,12,muted,'center');
  });
  rule(x,top+295,w);
  h.skills.forEach((label,i)=>{
   const xx=x+w*(i+.5)/3,yy=top+346;
   skillIcon(i===2?9:selected*2+i,xx,yy,26,focus===i);
   text(label,xx,yy+45,14,focus===i?gold:'#d5e1e0','center',focus===i?'bold':'normal');
   addButton('detail:'+i,xx-43,yy-33,86,89,()=>{focus=i;});
  });
  const skillText=focus===0?['向前冲锋，对沿途敌人造成 140 伤害','扇形水浪，对前方敌人造成 140 伤害','跃向目标，对沿途敌人造成 140 伤害','掌风扫过扇形区域，造成 140 伤害'][selected]:
    focus===1?'指定区域，造成 '+(selected===3?320:220)+' 点范围伤害':'立即为自己恢复 240 点生命';
  centerText(skillText,425,13,'#d5e2e3');
  startButton(x,top+456,w,60);
  centerText('人机对战   ·   累计胜场  '+record,537,12,muted);
 }
 function minimap(){
  const x=16+inset,y=15,size=138,side=size-14;
  panel(x,y,size,size,.88);
  ctx.save();ctx.beginPath();ctx.rect(x+5,y+5,size-10,size-10);ctx.clip();
  box(x+5,y+5,size-10,size-10,'#11373a');
  const at=(u,v)=>[x+7+u/1200*side,y+7+v/720*side];
  line([at(230,0),at(600,360),at(970,720)],'#2c7894',10);
  for(const lane of lanes){const points=lane.map(p=>at(...p));line(points,'#62777a',5);line(points,'#bbb797',1);}
  for(const u of match.units)if(u.hp>0&&!u.player){
   const [a,b]=at(u.x,u.y),c=u.team?'#ff7783':'#66d5ff';
   if(u.kind==='hero')circle(a,b,3.6,c,'#061b2c',1);
   else if(u.kind==='minion')box(a-1,b-1,2,2,c);
   else diamond(a,b,u.kind==='core'?6:4,c);
  }
  const p=match.player,[px,py]=at(p.x,p.y);
  ctx.strokeStyle='#dbf4ff66';ctx.strokeRect(px-23,py-26,46,52);
  circle(px,py,5,'#ffdb7f','#602d13',1.4);ctx.restore();
 }
 function controls(){
  const r=53;stick={x:103+inset,y:H-102,r};circle(stick.x,stick.y,r,'#173a4a70','#8eaeb08c',2);circle(stick.x,stick.y,r-8,'#00000000','#688b9766');circle(stick.x+input.x*32,stick.y+input.y*32,23,'#7ea4ad99','#bfdbd9',1);
  const right=W-83,bottom=H-90;
  roundAction('attack','普攻',right,bottom,48,'attack','attack');
  const skills=Characters.roster[match.player.style].skills;
  roundAction('skill:0',skills[0],right-117,bottom+12,34,'dash',()=>match.skill(0),match.cooldowns[0],5);
  roundAction('skill:1',skills[1],right-45,bottom-112,37,'burst',()=>match.skill(1),match.cooldowns[1],9);
  roundAction('skill:2',skills[2],W*.52,H-55,25,'heal',()=>match.skill(2),match.cooldowns[2],12);
  roundAction('recall','回城',W*.44,H-55,25,'recall',()=>match.recall(),match.recalling?3-match.recalling:0,3);
 }
 const cancelZone=()=>({x:W-72,y:H-304,r:39});
 const aimVector=()=>aim.vector(arena.aimDirection?(x,y)=>arena.aimDirection(x,y):null);
 function updateAim(){const a=aim.active;if(a&&(match.player.hp<=0||match.cooldowns[a.index]>0||paused||match.winner!==null)){aim.clear();}arena.aim=aim.active?{...match.skillPreview(aim.active.index,aimVector()),cancelled:aim.active.cancelled}:null;}
 function aimHUD(){const a=aim.active;if(!a)return;const c=cancelZone(),color=a.cancelled?'#ff8c99':'#a3edff';
  circle(a.x,a.y,73,'#17466688',color,2);circle(a.x,a.y,52,'#00000000','#96d8ef66');
  const n=Math.max(1,Math.hypot(a.dx,a.dy)/52),x=a.x+a.dx/n,y=a.y+a.dy/n;line([[a.x,a.y],[x,y]],color,3);circle(x,y,22,'#78c8ea88',color,2);
  circle(c.x,c.y,c.r,a.cancelled?'#be3c51dd':'#361d37bb',a.cancelled?'#ffd5db':'#d58b9a',2);text('×',c.x,c.y-5,31,'#ffe0e5','center');text('取消施法',c.x,c.y+23,10,'#ffe0e5','center');
  panel(W/2-155,H-166,310,30,.85);text(a.cancelled?'松手取消 · 不消耗冷却':'拖动瞄准 · 松手释放',W/2,H-151,13,color,'center');
 }
 function hitHUD(){if(!arena.project)return;for(const n of numbers){const age=match.time-n.time;if(age>.85)continue;const p=arena.project(n.x,n.y,4+age*2);if(!p.visible)continue;ctx.save();ctx.globalAlpha=Math.min(1,(.85-age)*3);ctx.shadowColor='#10202a';ctx.shadowBlur=5;text(String(Math.round(n.amount)),p.x*W,p.y*H,n.victimPlayer?17:20,n.victimPlayer?'#ff9c92':'#ffde9d','center','bold');ctx.restore();}
  if(hurtUntil>match.time){ctx.strokeStyle=`rgba(225,74,70,${Math.min(.45,(hurtUntil-match.time)*1.4)})`;ctx.lineWidth=10;ctx.strokeRect(5,5,W-10,H-10);}
 }
 function battleHUD(){
  hitHUD();minimap();
  const p=match.player,hero=Characters.roster[p.style];
  ctx.save();ctx.translate(inset,0);
  fade(166,15,226,54,[[0,'#081a2dfd'],[.65,'#091b2dea'],[1,'#07152700']]);
  medal(p.style,192,42,23,true);
  text(hero.name,227,32,15,milk,'left','bold');
  text(Math.ceil(p.hp)+' / '+p.maxHp,352,33,12,'#d5f5ec','right');
  box(227,49,126,7,'#081829');box(227,49,126*p.hp/p.maxHp,7,'#72e2ac');
  ctx.restore();
  const cx=Math.max(W/2,485+inset);
  polygon([[cx-119,0],[cx+119,0],[cx+97,37],[cx-97,37]],'#061328e8','#917e58');
  text(String(match.score[0]),cx-76,18,22,'#72d9ff','center','bold');
  text(String(match.score[1]),cx+76,18,22,'#ff8989','center','bold');
  diamond(cx-45,18,2.5,gold);diamond(cx+45,18,2.5,gold);
  const clock=[Math.floor(match.time/60),Math.floor(match.time%60)].map(n=>String(n).padStart(2,'0')).join(':');
  text(clock,cx,18,15,milk,'center','bold');
  button('pause','Ⅱ',W-65,menuY,43,34,()=>{paused=true;clearControls();audio.suspend(true);});
  button('sound',audio.enabled?'音效 开':'音效 关',W-159,menuY,82,34,()=>audio.setEnabled(!audio.enabled));
  ctx.save();ctx.translate(inset,0);
  panel(16,159,138,41,.86);skillIcon(11,38,179,13);
  text(String(Math.floor(match.gold)),62,180,16,gold,'left','bold');
  text('装备',129,180,13,milk,'center');ctx.restore();addButton('shop',16+inset,159,138,41,()=>{shop=!shop;});
  if(match.time<4&&!aim.active){
   fade(cx-135,52,270,28,[[0,'#06132800'],[.3,'#061328c9'],[.7,'#061328c9'],[1,'#06132800']]);
   text('摧毁敌方水晶',cx,66,14,milk,'center');
  }
  controls();aimHUD();if(p.hp<=0)text(`${Math.ceil(p.respawn)} 秒后重返战场`,W/2,H*.43,26,'#ffe4ab','center');
  if(match.recalling){text('正在回城',W/2,H*.62,14,'#d2f7fb','center');box(W/2-70,H*.65,140*match.recalling/3,4,'#8ad7e5');}
  if(shop){panel(171+inset,77,266,163,.95);text('战刃 · 强化攻击',191+inset,102,20,'#e7d6a5');text(`每级普攻 +12 · 当前强化  ${match.upgrades}/5`,191+inset,139,12,'#c5d4d3');button('buy','购买 · 300金币',191+inset,172,226,42,()=>match.buy(),match.gold>=300&&match.upgrades<5);}
 }
 function renderHUD(){ctx.setTransform(dpr*scale,0,0,dpr*scale,0,0);ctx.clearRect(0,0,W,H);buttons=[];
  if(screen==='home')homeHUD();else battleHUD();
  if(screen==='battle'&&(paused||match.winner!==null)){
   box(0,0,W,H,'#061521d9');panel(W/2-220,H*.22,440,290,.93);text(match.winner===null?'对局暂停':match.winner===0?'胜 利':'再战一场',W/2,H*.22+55,38,'#ead3a0','center');text(match.winner===null?'峡谷正等你回来':'摧毁水晶 · 决胜峡谷',W/2,H*.22+109,15,'#adc7cc','center');buttons=[];
   button('resume',match.winner===null?'继续对局':'再来一局',W/2-145,H*.22+148,290,44,()=>{if(match.winner===null){paused=false;audio.suspend(false);}else begin();},true,true);
   button('home','返回英雄殿堂',W/2-145,H*.22+208,290,38,()=>{screen='home';clearControls();audio.reset();});
  }
 }
 function render(){if(match&&screen==='battle')updateAim();renderHUD();arena.render(match,screen,selected,match&&screen==='battle'?match.time:Date.now()/1000);}
 function point(t){return {x:(t.clientX===undefined?t.x:t.clientX)/scale,y:(t.clientY===undefined?t.y:t.clientY)/scale};}
 platform.onTouchStart(e=>{audio.unlock();for(const t of e.changedTouches){const p=point(t);const b=[...buttons].reverse().find(b=>b.r?Math.hypot(p.x-b.x-b.r,p.y-b.y-b.r)<=b.r:p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h);
  if(b){if(b.action==='attack')touches.set(t.identifier,{...p,role:'attack'});else if(b.id==='skill:0'||b.id==='skill:1'){if(match.player.hp>0)aim.begin(t.identifier,Number(b.id.slice(-1)),b.x+b.w/2,b.y+b.h/2);}else b.action();}
  else if(screen==='battle'&&!paused&&match.winner===null&&stick&&Math.hypot(p.x-stick.x,p.y-stick.y)<stick.r*1.8)touches.set(t.identifier,{...p,role:'move'});
  else if(screen==='home'&&p.x>W*.16&&p.x<W*.6&&p.y>45&&p.y<H-65)touches.set(t.identifier,{...p,role:'orbit',distance:0});
 }});
 function moveAim(t){if(aim.active?.id!==t.identifier)return;const p=point(t),c=cancelZone();if(Number.isFinite(p.x)&&Number.isFinite(p.y))aim.move(t.identifier,p,Math.hypot(p.x-c.x,p.y-c.y)<c.r);}
 platform.onTouchMove(e=>{for(const t of e.changedTouches){moveAim(t);const old=touches.get(t.identifier);if(old){const p=point(t);if(old.role==='orbit'){arena.heroYaw=(arena.heroYaw||0)+(p.x-old.x)*.012;old.distance+=Math.hypot(p.x-old.x,p.y-old.y);}Object.assign(old,p);}}});
 const end=(e,cancel=false)=>{for(const t of e.changedTouches){moveAim(t);const vector=aimVector(),a=aim.finish(t.identifier,cancel);if(a&&screen==='battle'&&!paused)match.skill(a.index,vector);const pointer=touches.get(t.identifier);if(!cancel&&screen==='home'&&pointer?.role==='orbit'&&pointer.distance<7)arena.react?.();touches.delete(t.identifier);}};platform.onTouchEnd(e=>end(e));if(platform.onTouchCancel)platform.onTouchCancel(e=>end(e,true));
 if(platform.onKeyDown)platform.onKeyDown(e=>{audio.unlock();const key=e.key.toLowerCase();keys.add(key);if(key==='escape'){aim.clear();arena.aim=null;}if(!e.repeat&&screen==='battle'&&!paused){const i=['q','e','r'].indexOf(key);if(i>=0&&!aim.active)match.skill(i);if(key==='b')match.recall();}});
 if(platform.onKeyUp)platform.onKeyUp(e=>keys.delete(e.key.toLowerCase()));
 if(platform.onHide)platform.onHide(()=>{paused=true;clearControls();audio.suspend(true);if(loop)loop.stop();});if(platform.onShow)platform.onShow(()=>{if(loop)loop.start();});
 function update(dt){input.x=(keys.has('d')?1:0)-(keys.has('a')?1:0);input.y=(keys.has('s')?1:0)-(keys.has('w')?1:0);input.attack=keys.has(' ');
  for(const p of touches.values()){if(p.role==='attack')input.attack=true;else if(p.role==='move'&&stick){const dx=(p.x-stick.x)/stick.r,dy=(p.y-stick.y)/stick.r,n=Math.max(1,Math.hypot(dx,dy));input.x=dx/n;input.y=dy/n;}}
  if(screen==='battle'&&!paused){match.tick(dt,input);const events=match.drainEvents();audio.events(events,match);audio.update(match);if(arena.feedback)arena.feedback(events,match);
   numbers=numbers.filter(n=>match.time-n.time<.85);for(const e of events)if(e.type==='hit'&&(e.player||e.victimPlayer)){numbers.push(e);if(e.victimPlayer)hurtUntil=match.time+.25;}numbers=numbers.slice(-24);
   if(match.winner!==null&&!settled){settled=true;clearControls();audio.stopAll();audio.play(match.winner===0?'victory':'defeat',{volume:.8,priority:3,time:match.time});if(match.winner===0){record++;try{platform.setStorageSync('yun-que-wins',record);}catch(e){}}}}
 }
 loop=Framework.GameLoop({fps:30,context:ctx,blur:true,clearCanvas:false,update,render});render();loop.start();return {canvas,getMatch:()=>match,loop,arena,audio,getUI:()=>({buttons:buttons.map(({id,x,y,w,h})=>({id,x:x*scale,y:y*scale,w:w*scale,h:h*scale})),stick:stick?{x:stick.x*scale,y:stick.y*scale,r:stick.r*scale}:null,aim:aim.active?{...aim.active}:null,cancel:{x:cancelZone().x*scale,y:cancelZone().y*scale,r:cancelZone().r*scale}})};
}
if(typeof module!=='undefined')module.exports={start};else root.MobaGame={start};
})(typeof globalThis!=='undefined'?globalThis:this);

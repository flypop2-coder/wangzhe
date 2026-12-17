(function(root){
const field=typeof module!=='undefined'?require('./field'):root.MobaField;
const lengths={swing:.38,impact:.5,'metal-hit':.72,'impact-b':.55,'stone-hit':.73,tower:.68,splash:.39,river:15,'step-a':.22,'step-b':.24,'niulai-charge':.85,'niulai-quake':1.35,'naiwa-hop':.85,'naiwa-wave':1.25,'kangaroo-jump':.85,'kangaroo-bomb':1.15,'sentinel-palm':.95,'sentinel-storm':2.38,heal:1.15,recall:3.2,buy:.6,collapse:1.85,victory:2.5,defeat:2.2};
const skills=[['niulai-charge','niulai-quake'],['naiwa-hop','naiwa-wave'],['kangaroo-jump','kangaroo-bomb'],['sentinel-palm','sentinel-storm']];
class AudioBus {
 constructor(platform){this.platform=platform;this.voices=[];this.enabled=true;this.suspended=false;this.last={};this.errors=[];this.played=0;this.started=0;this.step=0;this.hit=0;this.riverLevel=0;this.travel=0;this.position=null;try{this.enabled=platform.getStorageSync('yun-que-sound')!=='off';}catch(e){} }
 unlock(){if(this.platform.unlockAudio)this.platform.unlockAudio();}
 setEnabled(enabled){this.enabled=enabled;if(!enabled)this.stopAll();try{this.platform.setStorageSync('yun-que-sound',enabled?'on':'off');}catch(e){} }
 stopAll(){for(const v of this.voices){v.until=0;v.name='';try{v.audio.stop();}catch(e){}}this.last={};}
 suspend(value){this.suspended=value;if(value)this.stopAll();}
 stop(name){for(const v of this.voices)if(v.name===name){v.until=0;v.name='';try{v.audio.stop();}catch(e){}}}
 play(name,{volume=.55,priority=1,time=Date.now()/1000,gap=.045,pan=0,loop=false}={}){
  if(!lengths[name]||!this.enabled||this.suspended||!this.platform.createInnerAudioContext)return false;
  if(time-(this.last[name]??-Infinity)<gap)return false;
  let v=this.voices.find(v=>v.until<=time&&v.name===name)||this.voices.find(v=>v.until<=time);
  try{
   if(!v&&this.voices.length<8){const audio=this.platform.createInnerAudioContext();v={audio,until:0,name:'',priority:0};this.voices.push(v);if(audio.onPlay)audio.onPlay(()=>this.started++);if(audio.onError)audio.onError(e=>{v.until=0;if(this.errors.length<6)this.errors.push(String(e.errMsg||e.message||e));});}
   if(!v){v=this.voices.reduce((a,b)=>a.priority<b.priority||a.priority===b.priority&&a.until<b.until?a:b);if(v.priority>priority)return false;}
   if(v.name)v.audio.stop();v.audio.loop=loop;if('pan' in v.audio)v.audio.pan=Math.max(-.85,Math.min(.85,pan));v.audio.autoplay=false;v.audio.obeyMuteSwitch=true;v.audio.volume=Math.max(0,Math.min(1,volume*.78));
   if(v.name!==name)v.audio.src='assets/sounds/'+name+'.mp3';v.name=name;v.priority=priority;v.until=loop?Infinity:time+lengths[name]+.06;v.audio.play();this.last[name]=time;this.played++;return true;
  }catch(e){if(this.errors.length<6)this.errors.push(String(e));return false;}
 }
 events(events,match){
  for(const e of events){
   const {player:p,time}=match,d=Number.isFinite(e.x)?Math.hypot(e.x-p.x,e.y-p.y):0;
   if(d>395&&!e.player)continue;
   const near=Math.max(0,1-d/400)**1.4,pan=Number.isFinite(e.x)?(e.x-p.x)/255:0;
   if(e.type==='attack'){
    if(e.player)this.play('swing',{volume:.43,priority:2,time});
    if(e.kind==='tower'||e.kind==='core')this.play('tower',{volume:.55*near,priority:1,pan,time,gap:.12});
   }
   if(e.type==='hit'){
    const stone=e.kind==='tower'||e.kind==='core',armor=e.victimStyle===3||e.sourceKind==='tower'||e.sourceKind==='core';
    const sound=stone?'stone-hit':armor?'metal-hit':(this.hit++%2?'impact-b':'impact');
    const close=e.player||e.victimPlayer;
    this.play(sound,{volume:e.player?.65:e.victimPlayer?.46:near*.21,priority:close?2:0,time,pan,gap:close?.07:.15});
   }
   if(e.type==='skill')this.play(skills[e.style][e.index],{volume:e.player?.85:near*.53,priority:e.player?3:1,time,pan});
   if(e.type==='heal'||e.type==='buy'||e.type==='recall')this.play(e.type,{volume:.53,priority:2,time});
   if(e.type==='death'&&(e.player||e.kind==='tower'||e.kind==='core'))this.play('collapse',{volume:.71*near,priority:2,time,pan});
  }
 }
 update(match){
  if(!this.enabled||this.suspended||match.winner!=null)return;
  const {player:p,time}=match,x=p.x/10,z=p.y/10;
  const bank=field.riverX(z)-x,proximity=Math.max(0,1-Math.abs(bank)/34);
  const level=.018+.142*proximity*proximity;
  this.riverLevel+=(level-this.riverLevel)*.12;
  const river=this.voices.find(v=>v.name==='river'&&v.until===Infinity);
  if(!river)this.play('river',{time,volume:this.riverLevel,loop:true,priority:4,gap:2});
  else {
   river.audio.volume=this.riverLevel*.78;
   if('pan' in river.audio)river.audio.pan=Math.max(-.56,Math.min(.56,bank/22));
  }
  if(this.position){const d=Math.hypot(p.x-this.position.x,p.y-this.position.y);if(d<30)this.travel+=d;}
  this.position={x:p.x,y:p.y};
  if(p.hp>0&&this.travel>31){
   this.travel=0;
   const wet=field.wet(x,z);
   this.play(wet?'splash':this.step++%2?'step-a':'step-b',{volume:wet?.28:.17,priority:0,time,gap:.17});
  }
  if(!match.recalling)this.stop('recall');
 }
 reset(){this.stopAll();this.riverLevel=0;this.position=null;this.travel=0;}
 destroy(){this.stopAll();for(const v of this.voices)if(v.audio.destroy)v.audio.destroy();this.voices=[];}
 stats(){return {enabled:this.enabled,voices:this.voices.length,requested:this.played,started:this.started,errors:this.errors.slice()};}
}
if(typeof module!=='undefined')module.exports={AudioBus,lengths};else root.MobaAudio={AudioBus,lengths};
})(typeof globalThis!=='undefined'?globalThis:this);

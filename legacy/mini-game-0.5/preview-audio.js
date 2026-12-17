/* Preview only. The native build uses tt.createInnerAudioContext. */
(function(root){
 let context,bus;
 const buffers=new Map();
 function get(){
  if(!context){
   context=new (root.AudioContext||root.webkitAudioContext)();
   bus=context.createDynamicsCompressor();
   bus.threshold.value=-13;bus.knee.value=9;bus.ratio.value=4;
   bus.attack.value=.003;bus.release.value=.16;bus.connect(context.destination);
  }
  return context;
 }
 function decode(path){
  if(!buffers.has(path))buffers.set(path,fetch(path).then(r=>{
   if(!r.ok)throw new Error(path+' '+r.status);
   return r.arrayBuffer();
  }).then(bytes=>get().decodeAudioData(bytes)).catch(e=>{buffers.delete(path);throw e;}));
  return buffers.get(path);
 }
 root.PreviewAudio={
  unlockAudio(){
   try{get().resume().catch(()=>{});}catch(e){}
  },
  createInnerAudioContext(){
   let source,gain,pan,version=0,ended,playing,error,volume=1,position=0;
   const audio={src:'',loop:false,
    get volume(){return volume;},
    set volume(v){volume=v;if(gain)gain.gain.setTargetAtTime(v,context.currentTime,.03);},
    get pan(){return position;},
    set pan(v){position=v;if(pan)pan.pan.setTargetAtTime(v,context.currentTime,.03);},
    onEnded:f=>ended=f,onPlay:f=>playing=f,onError:f=>error=f,
    stop(){
     version++;
     if(source){
      const s=source,now=context.currentTime;
      gain.gain.cancelScheduledValues(now);gain.gain.setTargetAtTime(0,now,.004);
      try{s.stop(now+.021);}catch(e){}
      source=gain=pan=null;
     }
    },
    play(){
     const token=++version,path=audio.src;
     decode(path).then(buffer=>{
      if(token!==version)return;
      const ctx=get(),g=ctx.createGain(),s=ctx.createBufferSource(),p=ctx.createStereoPanner?.();
      gain=g;source=s;pan=p;g.gain.value=volume;
      if(p){p.pan.value=position;g.connect(p);p.connect(bus);}else g.connect(bus);
      s.buffer=buffer;s.loop=audio.loop;s.connect(g);
      s.onended=()=>{s.disconnect();g.disconnect();p?.disconnect();if(token===version){source=gain=pan=null;ended?.();}};
      s.start();playing?.();
     }).catch(e=>{if(token===version)error?.(e);});
    },destroy(){audio.stop();}
   };return audio;
  },getState:()=>context?.state||'uninitialized'
 };
})(window);

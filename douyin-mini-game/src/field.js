// Coordinates in scene metres. Simulation coordinates are 10 units per metre.
(function(root){
 const crossings=[[33,9,Math.PI/2],[60,36,Math.atan2(51,-27)],[87,63,Math.PI/2]];
 const riverX=z=>24+z+1.25*Math.sin((z-9)*Math.PI/13.5);
 const width=z=>3.05+.32*Math.sin(z*.71);
 function bridgeHeight(x,z){
  for(const [cx,cz,yaw] of crossings){
   if(Math.abs(x-cx)>8||Math.abs(z-cz)>8)continue;
   const along=(x-cx)*Math.sin(yaw)+(z-cz)*Math.cos(yaw);
   const side=(x-cx)*Math.cos(yaw)-(z-cz)*Math.sin(yaw);
   if(Math.abs(along)<6.6&&Math.abs(side)<3.4)return deck(along);
  }
  return 0;
 }
 const deck=along=>.33+.29*Math.cos(Math.PI*along/13.2);
 function ground(x,z){
  if(Math.min(Math.hypot(x-9,z-63),Math.hypot(x-111,z-9))<7.9)return .54;
  const bridge=bridgeHeight(x,z);if(bridge)return bridge;
  if(Math.min(Math.abs(z-9),Math.abs(z-63),Math.abs(x-9),Math.abs(x-111),Math.abs(51*z+27*x-3456)/Math.hypot(51,27))<2.93)return .32;
  if(Math.abs(x-riverX(z))<width(z)*1.414+1)return .23;
  return .03;
 }
 const wet=(x,z)=>Math.abs(x-riverX(z))<width(z)*1.414&&!bridgeHeight(x,z);
 const api={crossings,riverX,width,deck,ground,wet};
 if(typeof module!=='undefined')module.exports=api;else root.MobaField=api;
})(typeof globalThis!=='undefined'?globalThis:this);

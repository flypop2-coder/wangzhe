(function(root){
const roster=[
 {id:'niulai',name:'牛来',role:'坦克 · 横冲直撞',color:'#e6993b',hp:850,speed:100,attack:48,skills:['牛来了','草原震荡','嚼草回血'],quote:'你先别急，我刹不住！'},
 {id:'naiwa',name:'奶蛙',role:'法师 · 碧水回响',color:'#4fcca2',hp:570,speed:112,attack:42,skills:['碧波吐息','莲池回响','奶气续杯'],quote:'哈哈哈哈，根本停不下来！'},
 {id:'kangaroo',name:'袋鼠',role:'游侠 · 弹跳快送',color:'#f5a644',hp:620,speed:145,attack:40,skills:['弹射起步','包裹轰炸','能量补给'],quote:'您好，您的胜利正在派送！'},
 {id:'sentinel',name:'玄霆',role:'战士 · 雷动云霄',color:'#629ac8',hp:740,speed:98,attack:58,skills:['惊雷掌','九霄落雷','玄甲复苏'],quote:'听，云上的鼓声！'}
];
function draw(ctx,id,x,y,size,time=0){
 const h=roster[id%4];ctx.save();ctx.translate(x,y+Math.sin(time*4)*size*.018);ctx.scale(size/100,size/100);
 const ellipse=(x,y,rx,ry,c)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();};
 const poly=(pts,c)=>{ctx.beginPath();ctx.moveTo(...pts[0]);pts.slice(1).forEach(p=>ctx.lineTo(...p));ctx.closePath();ctx.fillStyle=c;ctx.fill();};
 ellipse(0,39,34,8,'#061e3655');
 if(id===0){ // russet bull: horns, muzzle, lopsided fringe
  ellipse(-21,30,10,12,'#684c36');ellipse(21,30,10,12,'#684c36');ellipse(0,8,31,31,h.color);
  ellipse(-32,-24,15,8,h.color);ellipse(32,-24,15,8,h.color);poly([[-26,-27],[-27,-49],[-12,-32]],'#faf0cb');poly([[26,-27],[27,-49],[12,-32]],'#faf0cb');
  ellipse(0,-20,29,24,h.color);poly([[-13,-41],[5,-46],[15,-34],[-4,-35]],'#754b32');ellipse(0,-7,23,14,'#f4d797');ellipse(-9,-5,3,4,'#57432f');ellipse(9,-5,3,4,'#57432f');
  ellipse(0,6,21,4,'#0a766f');ellipse(0,14,7,8,'#ffc453');
  poly([[14,1],[29,-4],[35,-3],[32,-7]],'#68b440');
 }else if(id===1){
  for(const s of [-1,1])ellipse(s*25,25,17,13,'#42ad77');
  ellipse(0,9,38,31,h.color);ellipse(0,12,32,26,'#ffe39b');
  ellipse(0,-20,28,16,'#d7e798');
  for(const s of [-1,1]){
   ellipse(s*14,-33,12,12,h.color);ellipse(s*14,-33,10,10,'#fffce3');
   ellipse(s*14,-33,8,8,'#6aa754');ellipse(s*14,-33,5,5,'#19253b');
   ellipse(s*14-2,-35,2,2,'white');ellipse(s*25,9,6,5,'#cadf69');
   ellipse(s*22,37,11,4,'#ffcf79');
  }
  ellipse(0,-18,17,7,'#442033');ellipse(0,-15,12,3,'#ef6579');
  ctx.restore();
  return;
 }else if(id===2){
  ellipse(-15,-42,7,21,h.color);ellipse(15,-42,7,21,h.color);ellipse(-15,-43,3,13,'#a86e43');ellipse(15,-43,3,13,'#a86e43');poly([[25,16],[49,39],[18,31]],h.color);
  ellipse(0,7,27,30,h.color);ellipse(0,-19,24,21,h.color);ellipse(0,17,17,14,'#ffe5a0');ellipse(0,-7,13,9,'#ffe5a0');ellipse(0,-12,5,3,'#352d3a');ellipse(-18,35,15,7,h.color);ellipse(18,35,15,7,h.color);
  ellipse(0,4,24,4,'#df3835');ellipse(0,15,10,8,'#f9cb81');
  for(const s of [-1,1]){ellipse(s*7,8,2,4,'#f4b76f');ellipse(s*4,15,1.6,1.9,'#231727');}
  ellipse(0,18,2,1,'#432015');
 }else{
  poly([[-35,-7],[35,-7],[25,34],[-25,34]],'#284263');
  poly([[-32,-5],[0,5],[32,-5],[24,7],[0,16],[-24,7]],'#e0b462');
  for(const s of [-1,1]){ellipse(s*27,-18,11,11,'#f6cb82');ellipse(s*27,-18,8,8,'#163c4d');}
  ellipse(0,-42,10,11,'#142030');ellipse(0,-18,23,24,'#16212e');
  ellipse(0,-17,20,16,'#d28c51');ellipse(0,-5,7,8,'#15243c');
  for(const s of [-1,1]){
   ellipse(s*8,-19,5,3,'#fff5d9');ellipse(s*8,-19,2,3,'#032338');
   poly([[0,-11],[s*26,-14],[s*13,-7],[0,-9]],'#121b2e');
  }
  ctx.restore();return;
 }
 // large expressive eyes shared across the caricature roster
 for(const sign of [-1,1]){ellipse(sign*10,-23,7,8,'#fff8e4');ellipse(sign*10+1,-22,3,4,'#273043');ellipse(sign*10+2,-24,1,1,'white');}
 ctx.restore();
}
const api={roster,draw};if(typeof module!=='undefined')module.exports=api;else root.MobaCharacters=api;
})(typeof globalThis!=='undefined'?globalThis:this);

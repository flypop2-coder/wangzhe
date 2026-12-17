(function(root){
const roster=[
 {id:'niulai',name:'牛来',role:'坦克 · 横冲直撞',color:'#bd6a38',hp:850,speed:100,attack:48,skills:['牛来了','草原震荡','嚼草回血'],quote:'你先别急，我刹不住！'},
 {id:'naiwa',name:'奶蛙',role:'法师 · 碧水回响',color:'#4fcca2',hp:570,speed:112,attack:42,skills:['碧波吐息','莲池回响','奶气续杯'],quote:'哈哈哈哈，根本停不下来！'},
 {id:'kangaroo',name:'袋鼠',role:'游侠 · 弹跳快送',color:'#df8435',hp:620,speed:145,attack:40,skills:['弹射起步','包裹轰炸','能量补给'],quote:'您好，您的胜利正在派送！'},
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
 }else if(id===1){
  for(const sign of [-1,1])ellipse(sign*13,35,9,6,'#a27936');
  ctx.beginPath();
  ctx.moveTo(0,-49);
  ctx.bezierCurveTo(15,-49,14,-30,21,-20);
  ctx.bezierCurveTo(39,2,42,32,0,33);
  ctx.bezierCurveTo(-42,32,-39,2,-21,-20);
  ctx.bezierCurveTo(-14,-30,-15,-49,0,-49);
  ctx.fillStyle='#4fcca2';ctx.fill();
  ellipse(0,9,24,19,'#f7d78e');
  for(const sign of [-1,1]){
   ellipse(sign*25,9,7,6,'#3fb596');
   ellipse(sign*7,-37,4.5,4.5,'#daa13c');
   ellipse(sign*7,-37,2.6,2.9,'#22251b');
   ellipse(sign*7-.8,-38,.8,.8,'#f8edd6');
  }
  ellipse(0,-30,4,.7,'#76592a');
  ctx.restore();
  return;
 }else if(id===2){
  ellipse(-15,-42,7,21,h.color);ellipse(15,-42,7,21,h.color);ellipse(-15,-43,3,13,'#a86e43');ellipse(15,-43,3,13,'#a86e43');poly([[25,16],[49,39],[18,31]],h.color);
  ellipse(0,7,27,30,h.color);ellipse(0,-19,24,21,h.color);ellipse(0,17,17,14,'#ffe5a0');ellipse(0,-7,13,9,'#ffe5a0');ellipse(0,-12,5,3,'#352d3a');ellipse(-18,35,15,7,h.color);ellipse(18,35,15,7,h.color);
  ctx.fillStyle='#905d31';ctx.fillRect(-13,8,26,17);ctx.fillStyle='#e9c77c';ctx.fillRect(-2,8,4,17);
 }else{
  poly([[-35,-7],[35,-7],[25,34],[-25,34]],'#284263');
  poly([[-32,-5],[0,5],[32,-5],[24,7],[0,16],[-24,7]],'#e0b462');
  ellipse(0,-22,24,27,'#183356');
  for(const s of [-1,1]){
   poly([[0,-24],[s*21,-26],[s*31,-43],[s*21,-20]],'#e9be71');
   poly([[s*3,-19],[s*18,-21],[s*10,-15]],'#66faff');
  }
  poly([[0,-47],[8,-26],[0,-8],[-8,-26]],'#ffd885');
  ctx.restore();return;
 }
 // large expressive eyes shared across the caricature roster
 for(const sign of [-1,1]){ellipse(sign*10,-23,7,8,'#fff8e4');ellipse(sign*10+1,-22,3,4,'#273043');ellipse(sign*10+2,-24,1,1,'white');}
 ctx.restore();
}
const api={roster,draw};if(typeof module!=='undefined')module.exports=api;else root.MobaCharacters=api;
})(typeof globalThis!=='undefined'?globalThis:this);

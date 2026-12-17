/* One pointer owns an aim. Movement and attack retain their own pointer IDs. */
(function(root){
class AimControl {
 constructor(){this.active=null;}
 begin(id,index,x,y){if(this.active)return false;this.active={id,index,x,y,dx:0,dy:0,cancelled:false};return true;}
 move(id,p,cancel){const a=this.active;if(!a||id!==a.id)return; a.dx=p.x-a.x;a.dy=p.y-a.y;a.cancelled=!!cancel;}
 vector(convert){const a=this.active;if(!a||Math.hypot(a.dx,a.dy)<8)return null;const v=convert?convert(a.dx,a.dy):{x:a.dx,y:a.dy};return {...v,strength:Math.min(1,Math.hypot(a.dx,a.dy)/76)};}
 finish(id,cancel=false){const a=this.active;if(!a||a.id!==id)return null;this.active=null;return cancel||a.cancelled?null:a;}
 clear(){this.active=null;}
}
if(typeof module!=='undefined')module.exports={AimControl};else root.MobaAim={AimControl};
})(typeof globalThis!=='undefined'?globalThis:this);

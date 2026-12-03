import { P } from './palette.js';
import { text } from '../data/index.js';
import { ellipse,poly,pickup,landmarkSprite } from './sprites.js';
import { foodAvailable, frenzyActive, frenzyFood } from '../sim/systems/frenzy.js';
import { sceneryItem } from './sea-facilities.js';
const TAU=Math.PI*2;
const WATER_FLOW=new Set(['current','reverseCurrent','upcurrent','downcurrent','weightCurrent','thermalVent','steam']);
function drawLightGrate(c,h,left,top,time){
 if(!h.active&&h.tellT<=0)return;
 const bottom=top+h.h;
 let beam='#ffd88c72';
 if(h.active){
  const field=c.createLinearGradient(0,top,0,bottom);
  field.addColorStop(0,'#ffcf7d55');
  field.addColorStop(.45,'#ff9e6126');
  field.addColorStop(1,'#ffb46a0b');
  c.fillStyle=field;c.beginPath();c.roundRect(left,top,h.w,h.h,8);c.fill();
  beam=c.createLinearGradient(0,top,0,bottom);
  beam.addColorStop(0,'#fff3c2');
  beam.addColorStop(.75,'#ffc381be');
  beam.addColorStop(1,'#ffc38136');
 }else c.setLineDash([5,9]);
 c.lineCap='round';
 for(let i=0;i<5;i++){
  const x=left+h.w*i/4;
  if(h.active){
   c.strokeStyle='#ffc57443';c.lineWidth=14;
   c.beginPath();c.moveTo(x,top);c.lineTo(x,bottom);c.stroke();
  }
  c.strokeStyle=beam;c.lineWidth=h.active?3.5:1.6;
  c.beginPath();c.moveTo(x,top+3);c.lineTo(x,bottom);c.stroke();
  c.globalAlpha=h.active?1:.6+.35*Math.sin(time*7+i*.5);
  c.fillStyle='#fff0bb';c.beginPath();c.arc(x,top,h.active?5:3.5,0,TAU);c.fill();
  c.globalAlpha=1;
 }
}
export function hazards(c,g,cam){
 const pal=g.level.palette;
 for(const h of g.entities.hazards){
  if(!cam.visible(h.x,h.y,Math.max(h.w,h.h)))continue;
  const color=h.tellT>0||h.active?P.fear:pal.mid,top=h.y-h.h/2,left=h.x-h.w/2;
  c.save();c.strokeStyle=P.ink;c.lineWidth=2;
  if(WATER_FLOW.has(h.kind)){
   if(h.kind==='thermalVent'||h.kind==='steam')poly(c,[[left,h.y+h.h/2],[left+h.w*.3,h.y+h.h/2-35],[left+h.w*.75,h.y+h.h/2-35],[left+h.w,h.y+h.h/2]],pal.mid);
   const horizontal=h.kind==='current'||h.kind==='reverseCurrent';
   const direction=h.kind==='reverseCurrent'||h.kind==='upcurrent'||h.kind==='thermalVent'||h.kind==='steam'?-1:1;
   c.globalAlpha=h.active?.54:.22;c.lineWidth=2;c.strokeStyle=h.tellT>0?P.fear:pal.hi;
   for(let i=0;i<8;i++){
    const t=(g.time*.35+i*.137)%1,offset=.19+(i%3)*.31,track=direction<0?1-t:t;
    const x=left+h.w*(horizontal?track:offset),y=top+h.h*(horizontal?offset:track);
    const dx=horizontal?direction:0,dy=horizontal?0:direction;
    c.beginPath();c.moveTo(x-dx*22,y-dy*22);c.lineTo(x,y);
    c.lineTo(x-dx*8+dy*5,y-dy*8-dx*5);c.moveTo(x,y);c.lineTo(x-dx*8-dy*5,y-dy*8+dx*5);c.stroke();
   }
  }else if(h.kind==='vortex'){
   c.strokeStyle=pal.hi;c.lineWidth=3;for(let i=1;i<=3;i++){c.beginPath();c.ellipse(h.x,h.y,h.w/2*i/3,h.h/2*i/3,g.time*.7+i,0,Math.PI*1.4);c.stroke();}
  }else if(h.kind==='swingingDoor'){
   const a=h.hinge||{x:h.x,y:top},b=h.tip||{x:h.x,y:top+h.h};
   c.translate(a.x,a.y);c.rotate(Math.atan2(b.x-a.x,b.y-a.y)*-1);c.fillStyle=pal.mid;c.fillRect(-h.w/2,0,h.w,h.h);c.strokeRect(-h.w/2,0,h.w,h.h);
   c.strokeStyle=pal.hi;c.beginPath();c.moveTo(-h.w*.3,20);c.lineTo(h.w*.3,h.h-20);c.stroke();
  }else if(h.kind==='fallingTimber'){
   if(h.tellT>0){c.strokeStyle=P.fear;c.setLineDash([6,6]);c.strokeRect(left,top,h.w,h.h);}
   c.fillStyle=pal.mid;c.fillRect(left,h.logY??top,h.w,28);c.strokeRect(left,h.logY??top,h.w,28);
  }else if(h.kind==='ricochetShards'){
   for(const s of h.shards||[])poly(c,[[s.x-s.r,s.y+s.r],[s.x,s.y-s.r],[s.x+s.r,s.y]],pal.hi);
  }else if(h.kind==='lightGrate'){
   drawLightGrate(c,h,left,top,g.time);
  }else if(h.kind==='echoRing'){
   c.strokeStyle=color;c.lineWidth=3;c.beginPath();c.arc(h.x,h.y,Math.max(1,h.ringRadius||15),0,TAU);c.stroke();
  }else if(h.kind==='lava'){
   poly(c,[[left,top+20],[left+h.w*.3,top],[left+h.w*.7,top+10],[left+h.w,top],[left+h.w,top+h.h],[left,top+h.h]],pal.hi);
  }else{
   c.globalAlpha=.6;c.fillStyle=pal.mid;c.fillRect(left,top,h.w,h.h);c.strokeRect(left,top,h.w,h.h);
  }c.restore();
 }
}
export function objectives(c,g,cam,time){
 const pal=g.level.palette,p=g.player,scene=g.scene;c.font='bold 12px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';c.fillStyle=P.bone;c.textAlign='center';
 if(scene.well&&cam.visible(scene.well.x,scene.well.y,80)){
  const w=scene.well;landmarkSprite(c,0,w.x,w.y+12,147);
  c.strokeStyle=P.dream;c.lineWidth=2;for(let i=0;i<2;i++){c.beginPath();c.ellipse(w.x,w.y-20-i*18,28+i*7,6,0,0,TAU);c.stroke();}
  if(Math.hypot(p.x-w.x,p.y-w.y)<220){c.fillStyle=P.bone;c.fillText(text('world.well'),w.x,w.y-75);}
 }
 if(scene.exit&&cam.visible(scene.exit.x,scene.exit.y,100)){
  const e=scene.exit,open=g.state!=='SURFACE'||g.riftOpen;
  c.save();c.translate(e.x,e.y);poly(c,[[0,-85],[35,-30],[14,5],[40,50],[0,88],[-33,45],[-18,-12],[-34,-55]],pal.base);
  c.strokeStyle=open?P.dream:pal.mid;c.lineWidth=3;c.beginPath();c.moveTo(0,-67);c.lineTo(-8,-15);c.lineTo(15,15);c.lineTo(-1,63);c.stroke();
  if(open){c.beginPath();c.ellipse(0,0,50+Math.sin(time*2)*3,90,0,0,TAU);c.stroke();}
  c.restore();if(Math.hypot(p.x-e.x,p.y-e.y)<230){c.fillStyle=P.bone;c.fillText(text(open?'world.riftOpen':'world.riftClosed'),e.x,e.y-110);}
 }
 const lamp=p.buffs.some(b=>b.key==='lamp');
 for(const f of g.entities.fragments){
  if(f.collected||!cam.visible(f.x,f.y,50))continue;
  const shown=!f.hidden||lamp||g.checkCondition(f.condition);
  c.save();c.globalAlpha=shown?1:.15;c.translate(f.x,f.y+Math.sin(time*2)*4);
  poly(c,[[-14,-20],[15,-20],[15,13],[7,21],[-14,21]],P.paper);
  c.strokeStyle=P.line;c.lineWidth=1;for(let i=0;i<3;i++){c.beginPath();c.moveTo(-7,-10+i*8);c.lineTo(8,-10+i*8);c.stroke();}c.restore();
 }
 for(const f of g.entities.melodies){if(f.collected||!cam.visible(f.x,f.y,50))continue;c.fillStyle=P.bone;c.font='32px serif';c.fillText('♫',f.x,f.y+Math.sin(time*3)*4);}
 for(const f of g.entities.pickups)if(!sceneryItem(f.key)&&cam.visible(f.x,f.y,40)){
  const gold=frenzyActive(g)&&frenzyFood(f)&&foodAvailable(p,f);
  pickup(c,f,pal,time,Math.hypot(p.x-f.x,p.y-f.y)<90&&!f.frenzyMeal,gold);
 }
 for(const s of scene.shortcuts||[]){
  if(!cam.visible(s.from.x,s.from.y,40))continue;c.strokeStyle=pal.hi;c.lineWidth=2;c.setLineDash([4,5]);c.beginPath();c.ellipse(s.from.x,s.from.y,28,40,0,0,TAU);c.stroke();c.setLineDash([]);
 }
 const souvenir=scene.souvenir;
 if(souvenir&&!g.stats.souvenir&&cam.visible(souvenir.x,souvenir.y,40)&&(lamp||Math.hypot(p.x-souvenir.x,p.y-souvenir.y)<150)){
  c.fillStyle=P.bone;c.strokeStyle=P.ink;c.lineWidth=2;c.fillRect(souvenir.x-14,souvenir.y-10,28,20);c.strokeRect(souvenir.x-14,souvenir.y-10,28,20);
 }
}

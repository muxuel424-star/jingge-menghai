import { ROOM_ART,cutBounds } from '../data/duel-rooms.js';
import { roomDeviceReady,roomDeviceReach } from '../sim/systems/duel-room.js';
import { floorAt } from '../sim/terrain.js';
import { drawCourt, drawKiln } from './room-court-kiln.js';
import { drawPrism, drawForge } from './room-prism-forge.js';
import { drawBoneHall } from './room-bone-hall.js';

const paintedRooms = [drawCourt, drawKiln, drawPrism, drawForge, drawBoneHall];
const sedimentColors = ['#b4b892','#bfdce4','#c7c1d7','#9cadac','#b3c2bc'];
const floorTrails = new WeakMap();

// A low pass disturbs the bed at the point the swimmer passed. The grains
// remain in world space when the swimmer turns, stops or leaves the frame.
function stirSediment(c,game,cam){
  const {scene,player:p,time}=game;
  let trail=floorTrails.get(scene);
  if(!trail){trail=[];floorTrails.set(scene,trail);}
  while(trail.length&&time-trail[0].at>1.14)trail.shift();
  const floor=floorAt(p.x,scene);
  const speed=Math.abs(p.vx),gap=floor-p.y-p.r;
  const last=trail.at(-1);
  if(gap>=-1&&gap<32&&speed>130&&(!last||time-last.at>.16&&Math.abs(p.x-last.x)>20)){
    trail.push({at:time,x:p.x,y:floor-2,dir:Math.sign(p.vx),lift:(1-Math.max(0,gap)/32)*Math.min(1,speed/330)});
  }
  c.save();
  c.fillStyle=sedimentColors[scene.roomIndex];
  for(const patch of trail){
    if(!cam.visible(patch.x,patch.y,80))continue;
    const age=(time-patch.at)/1.14;
    for(let i=0;i<7;i++){
      const phase=patch.x*.051+i*2.4;
      const u=age-i*.018;
      if(u<=0||u>=1)continue;
      const x=patch.x+Math.sin(phase)*12-patch.dir*u*(14+i*4);
      const y=patch.y-Math.sin(Math.PI*u*.83)*(8+26*patch.lift+i*1.7);
      c.globalAlpha=Math.sin(Math.PI*u)*(.20+.43*patch.lift);
      c.beginPath();c.ellipse(x,y,1.7+i%3*.7,.8+i%2*.45,Math.sin(phase+u*4),0,2*Math.PI);c.fill();
    }
  }
  c.restore();
}

const tau=2*Math.PI;
const style=[
  {rim:'#d7dca0',flare:'#ffce6f'},
  {rim:'#dfbfba',flare:'#ffaf7b'},
  {rim:'#c1baee',flare:'#e5baff'},
  {rim:'#b9c9bb',flare:'#ffb464'},
  {rim:'#e0cda7',flare:'#f6d384'},
];
const sourceCache=new WeakMap();
function paintedCut(image,index,key){
  let frames=sourceCache.get(image);
  if(!frames){frames=new Map();sourceCache.set(image,frames);}
  const id=index+key;
  if(frames.has(id))return frames.get(id);
  const points=ROOM_ART[index].cuts[key],box=cutBounds(points),sx=image.width,sy=image.height;
  const sprite=document.createElement('canvas');
  sprite.width=Math.ceil(box.w*sx)+2;sprite.height=Math.ceil(box.h*sy)+2;
  const ctx=sprite.getContext('2d');
  ctx.setTransform(sx,0,0,sy,1-box.x*sx,1-box.y*sy);
  ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.closePath();ctx.clip();
  ctx.drawImage(image,0,0,1,1);frames.set(id,sprite);return sprite;
}
// Small interactive devices use transparent sprites traced from their room art.
export function drawRoomCut(c,image,index,key,x,y,w,h,flip=false){
  if(!image||!ROOM_ART[index]?.cuts[key])return;
  const sprite=paintedCut(image,index,key);
  c.save();c.translate(x+(flip?w:0),y);if(flip)c.scale(-1,1);
  c.drawImage(sprite,1,1,sprite.width-2,sprite.height-2,0,0,w,h);c.restore();
}
function visible(cam,x,y,w,h){return cam.visible(x+w/2,y+h/2,Math.hypot(w,h)/2);}
function wash(c,x,y,r,color,alpha=.24){
  const bloom=c.createRadialGradient(x,y,1,x,y,r);bloom.addColorStop(0,color);bloom.addColorStop(1,color+'00');
  c.save();c.globalAlpha*=alpha;c.fillStyle=bloom;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
function stroke(c,points,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();
  c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.stroke();
}
function ring(c,x,y,rx,ry,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.stroke();
}
function shape(c,points,color){
  c.fillStyle=color;c.beginPath();for(const p of points)c.lineTo(...p);c.closePath();c.fill();
}
// Each painting is already at the world's native resolution. The camera alone
// determines the crop, including during a phase change or a reverse pan.
export function drawRoomWater(c,g,cam,time,image){
  if(!image)return;
  c.drawImage(image,0,0);
  if(g.scene.roomIndex===0)ringBell(c,image,g.boss.duel);
}

const bellMasks=new WeakMap();
function ringBell(c,image,duel){
  const age=duel.time-(duel.score?.bellAt??-20);
  if(age<0||age>=2.5)return;
  let bell=bellMasks.get(image);
  if(!bell){
    const points=ROOM_ART[0].cuts.bell,path=new Path2D();
    for(const [i,[u,v]] of points.entries()){
      const x=u*image.width,y=v*image.height;
      if(i===0)path.moveTo(x,y);else path.lineTo(x,y);
    }
    path.closePath();
    const [a,b]=points;
    bell={path,x:(a[0]+b[0])*image.width/2,y:a[1]*image.height};
    bellMasks.set(image,bell);
  }
  // Expose the facade behind the swinging bell only inside its original trace.
  c.save();c.clip(bell.path);
  c.drawImage(image,-ROOM_ART[0].movable.bell.patchOffsetX*image.width,0);
  c.restore();
  c.save();c.translate(bell.x,bell.y);c.rotate(Math.sin(age*10.7)*.21*Math.exp(-1.9*age));
  c.translate(-bell.x,-bell.y);c.clip(bell.path);c.drawImage(image,0,0);c.restore();
}

const boundaries=new WeakMap();
function roomBoundary(scene){
  let cached=boundaries.get(scene);
  if(cached)return cached;
  const line=new Path2D(),outside=new Path2D();
  const top=scene.roof,bottom=scene.floor;
  for(const [i,edge] of [top,bottom].entries()){
    const [x,y]=edge[0];
    line.moveTo(x,y);outside.moveTo(x,y);
    for(let j=1;j<edge.length;j++){
      const [ax,ay]=edge[j-1],[bx,by]=edge[j],dx=(bx-ax)/3;
      // Linear X and horizontal end tangents reproduce terrain.heightAt's smoothstep.
      line.bezierCurveTo(ax+dx,ay,bx-dx,by,bx,by);
      outside.bezierCurveTo(ax+dx,ay,bx-dx,by,bx,by);
    }
    const outerY=i?scene.height:0;
    outside.lineTo(scene.width,outerY);outside.lineTo(0,outerY);outside.closePath();
  }
  line.moveTo(0,top[0][1]);line.lineTo(0,bottom[0][1]);
  line.moveTo(scene.width,top.at(-1)[1]);line.lineTo(scene.width,bottom.at(-1)[1]);
  const ledges=scene.solids.map(solid=>{
    const path=new Path2D(),[first,...rest]=solid.points;
    path.moveTo(first.x,first.y);for(const q of rest)path.lineTo(q.x,q.y);path.closePath();
    return {solid,path};
  });
  const front=new Path2D(outside);
  for(const {path} of ledges)front.addPath(path);
  cached={line,outside,ledges,front};boundaries.set(scene,cached);
  return cached;
}

function showDevice(c,s,device,g,time,image){
  const {x,y,kind}=device,i=s.roomIndex,col=style[i];
  const use=g.boss?.roomDeviceUses?.[device.id],age=use?g.time-use.at:Infinity;
  const ready=roomDeviceReady(g,device),near=Math.hypot(x-g.player.x,y-g.player.y)<roomDeviceReach+g.player.r;
  const bob=Math.sin(time*2.1)*2;
  c.save();c.translate(x,y+bob);
  if(ready)wash(c,0,0,near?70:52,col.flare,near?.33:.19);
  c.globalAlpha=ready?1:.70;
  if(kind==='gong'){
    stroke(c,[[-35,28],[-30,-32],[28,-32],[35,28]],'#b38453',4);
    stroke(c,[[-30,-32],[29,-32]],'#eac38b',2);
    drawRoomCut(c,image,i,'bell',-20,-29,40,47);
  }else if(kind==='sluice'){
    drawRoomCut(c,image,i,'urn',-29,-23,58,54);
    for(let j=0;j<6;j++){const yy=-26-(time*20+j*11)%43;ring(c,Math.sin(j+time+yy*.1)*10,yy,2.3,3.6,'#b6f7ff9e',1);}
  }else if(kind==='lens'){
    for(let j=0;j<3;j++){c.save();c.rotate(time*.23+j*tau/3);drawRoomCut(c,image,i,'spire',4,-25,25,27);c.restore();}
    ring(c,0,0,28,28,'#d5b9ff',1.5);shape(c,[[0,-15],[11,0],[0,15],[-11,0]],'#d4eeff');
  }else if(kind==='press'){
    drawRoomCut(c,image,i,'plinth',-33,2,66,27);
    drawRoomCut(c,image,i,'stone',-21,-23+Math.sin(time*2)*2,42,25);
    for(const dx of [-29,29])stroke(c,[[dx,3],[dx,-25],[dx*.75,-31]],'#d6a16c',3);
  }else{
    drawRoomCut(c,image,i,'tusk',-35,-35,29,62);drawRoomCut(c,image,i,'tusk',6,-35,29,62,true);
    for(let j=0;j<3;j++)stroke(c,[[-20,-17+j*10],[0,-17+j*10+Math.sin(time*4+j)*1.2],[20,-17+j*10]],'#efd69a',1.4);
  }
  if(age<1.8){
    for(let j=0;j<3;j++){const u=(age-j*.16)/1.3;if(u>=0&&u<=1){c.globalAlpha=(1-u)*.85;ring(c,0,0,18+u*146,12+u*93,col.flare,3-u*2);}}
  }
  if(near&&ready){
    c.globalAlpha=1;c.fillStyle='#112b37';c.strokeStyle=col.flare;c.lineWidth=1.6;
    c.beginPath();c.roundRect(-12,-55,24,20,5);c.fill();c.stroke();
    c.fillStyle='#fff2d2';c.textAlign='center';c.font='bold 13px sans-serif';c.fillText(c.canvas.hudViewport?.touch?'点':'E',0,-40);
  }
  c.restore();
}
export function drawRoomArchitecture(c,g,cam,time,image,reduced=false){
  const scene=g.scene;
  if(image){
    c.save();
    c.scale(scene.width/960,scene.height/540);
    paintedRooms[scene.roomIndex](c,reduced?0:time,image);
    c.restore();
    if(!reduced)stirSediment(c,g,cam);
  }
  for(const device of g.scene.roomDevices){
    if(cam.visible(device.x,device.y,155))showDevice(c,g.scene,device,g,time,image);
  }
}

export function drawRoomForeground(c,g,cam,time,image){
  if(!image)return;
  const scene=g.scene,{line,outside,ledges,front}=roomBoundary(scene);
  c.save();
  // The wall and platform surfaces come from exactly the same pixels as the
  // backdrop. Masking in place lets a fin or a trail slip behind their lips.
  c.save();c.clip(front);c.drawImage(image,0,0);c.restore();
  c.fillStyle='rgba(9,20,31,.26)';c.fill(outside);
  c.strokeStyle='rgba(14,23,30,.55)';c.lineWidth=4;c.stroke(line);
  c.strokeStyle=style[scene.roomIndex].rim+'c0';c.lineWidth=1.5;c.stroke(line);
  for(const {solid,path} of ledges){
    if(!visible(cam,solid.x,solid.y,solid.w,solid.h))continue;
    c.strokeStyle='rgba(17,26,35,.56)';c.lineWidth=3.5;c.stroke(path);
    c.strokeStyle=style[scene.roomIndex].rim+'a6';c.lineWidth=1.2;c.stroke(path);
  }
  c.restore();
}

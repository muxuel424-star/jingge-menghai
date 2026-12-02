import { ROOM_ART,cutBounds } from '../data/duel-rooms.js';
import { floorAt,roofAt } from '../sim/terrain.js';
import { roomDeviceReady,roomDeviceReach } from '../sim/systems/duel-room.js';
import { VIEW } from '../data/render.js';

const tau=2*Math.PI;
const style=[
  {top:'#327f77',water:'#175d63',deep:'#102f40',rim:'#afb977',rock:'#384e45',black:'#223737',light:'#c3f9bd',flare:'#ffce6f'},
  {top:'#276275',water:'#184c61',deep:'#122f46',rim:'#d6a49b',rock:'#68474b',black:'#352e40',light:'#a9eafb',flare:'#ffaf7b'},
  {top:'#42778d',water:'#2c536c',deep:'#212941',rim:'#b0a2df',rock:'#555472',black:'#302e4f',light:'#a7faff',flare:'#e5baff'},
  {top:'#3f6570',water:'#244a57',deep:'#182d3c',rim:'#a7bdba',rock:'#485356',black:'#26343e',light:'#c1e8d7',flare:'#ffb464'},
  {top:'#325b74',water:'#173d58',deep:'#0d213a',rim:'#e0cda7',rock:'#8d8270',black:'#403f49',light:'#a2d5e8',flare:'#f6d384'},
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
// The image argument is the decoded full-resolution reference. Only pixels inside the
// traced object are copied; the tiny per-object surface is reused across every court.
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
// Keep the entire composition, then dissolve the periphery into the same water
// that fills the physical passage. No edge pixel is repeated outside the art.
let cachedArt, cachedPlate;
function courtPlate(image,id){
  if(image===cachedArt)return cachedPlate;
  const w=image.width,h=image.height;
  const plate=document.createElement('canvas');plate.width=w;plate.height=h;
  const ctx=plate.getContext('2d');
  ctx.drawImage(image,0,0);
  // The bell swings in world space. Restore the repeating facade behind its
  // traced outline before the fixture pass paints this bell at the hit target.
  const art=ROOM_ART[id];
  for(const [key,{patchOffsetX}] of Object.entries(art.movable??{})){
    const points=art.cuts[key],box=cutBounds(points),pad=Math.ceil(w*.005);
    const x=Math.floor(box.x*w)-pad,y=Math.floor(box.y*h)-pad;
    const patch=document.createElement('canvas');
    patch.width=Math.ceil(box.w*w)+2*pad;patch.height=Math.ceil(box.h*h)+2*pad;
    const mask=patch.getContext('2d');
    mask.beginPath();for(const [u,v] of points)mask.lineTo(u*w-x,v*h-y);mask.closePath();
    mask.lineWidth=pad;mask.shadowColor='#000';mask.shadowBlur=pad/2;mask.fill();mask.stroke();
    mask.shadowBlur=0;mask.globalCompositeOperation='source-in';
    mask.drawImage(image,-x-patchOffsetX*w,-y,w,h);
    ctx.drawImage(patch,x,y);
  }
  ctx.globalCompositeOperation='destination-in';
  for(const horizontal of [true,false]){
    const span=horizontal?plate.width:plate.height,edge=horizontal?.16:.19;
    const grad=ctx.createLinearGradient(0,0,horizontal?span:0,horizontal?0:span);
    for(const [stop,alpha] of [[0,0],[.25,.11],[.5,.5],[.75,.89],[1,1]]){
      grad.addColorStop(stop*edge,'rgba(0,0,0,'+alpha+')');
      grad.addColorStop(1-stop*edge,'rgba(0,0,0,'+alpha+')');
    }
    ctx.fillStyle=grad;ctx.fillRect(0,0,plate.width,plate.height);
  }
  cachedArt=image;cachedPlate=plate;return plate;
}
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const courtFades=new WeakMap();
export function drawCourtBackdrop(c,g,cam,image){
  if(!image?.width)return;
  const zones=g.scene.duelZones,distances=zones.map(z=>Math.hypot(
    Math.max(0,Math.abs(cam.x-z.x-z.w/2)-z.w/2),
    Math.max(0,Math.abs(cam.y-z.y-z.h/2)-z.h/2)));
  const nearest=distances.indexOf(Math.min(...distances));
  let fade=courtFades.get(g.scene);
  if(!fade){
    fade={next:nearest,at:g.time,from:zones.map((_,i)=>Number(i===nearest))};
    courtFades.set(g.scene,fade);
  }
  const t=smooth((g.time-fade.at)/.35);
  const mix=fade.from.map((w,i)=>w+(Number(i===fade.next)-w)*t);
  if(nearest!==fade.next){fade.from=mix;fade.next=nearest;fade.at=g.time;}
  const plate=courtPlate(image,g.scene.roomIndex);
  // Composite weighted plates over a shared water layer, including when
  // the swimmer reverses direction halfway through a 350 ms dissolve.
  let available=1;
  const alpha=mix.map((w,i)=>w*(1-smooth(distances[i]/460)));
  for(let i=alpha.length-1;i>=0;i--){
    const weight=alpha[i];alpha[i]=available>0?Math.min(1,weight/available):0;available-=weight;
  }
  c.save();
  for(const [i,z] of zones.entries()){
    if(alpha[i]<=0)continue;
    // The background stays in its own chamber. Parallax is a small world
    // offset, so the approach opens into water as the camera leaves a court.
    const dx=(cam.x-z.x-z.w/2)*.16,dy=(cam.y-z.y-z.h/2)*.16;
    c.globalAlpha=alpha[i];c.drawImage(plate,z.x+dx,z.y+dy,z.w,z.h);
  }
  c.restore();
}
export function drawRoomWater(c,g,cam,time,image){
  const s=g.scene,i=s.roomIndex;if(i==null)return;
  const col=style[i],hw=VIEW.w*.64/cam.scale,hh=VIEW.h*.68/cam.scale;
  const left=cam.x-hw,top=cam.y-hh;
  const water=c.createLinearGradient(0,0,0,s.height);
  water.addColorStop(0,col.top);water.addColorStop(.47,col.water);water.addColorStop(1,col.deep);
  c.save();c.fillStyle=water;c.fillRect(left,top,hw*2,hh*2);
  const gap=480;
  for(let k=Math.floor(left/gap)-1;k<=Math.ceil((left+hw*2)/gap)+1;k++){
    const x=k*gap+Math.sin(time*.31+k)*8;
    c.save();c.translate(x+80,top-55);c.rotate(.32);
    const light=c.createLinearGradient(-64,0,102,0);
    light.addColorStop(0,col.light+'00');light.addColorStop(.27,col.light+'09');light.addColorStop(.5,col.light+'19');light.addColorStop(.72,col.light+'0c');light.addColorStop(1,col.light+'00');
    c.fillStyle=light;c.fillRect(-64,0,166,hh*2+185);c.restore();
  }
  drawCourtBackdrop(c,g,cam,image);
  c.globalAlpha=.18;c.fillStyle=col.water;c.fillRect(left,top,hw*2,hh*2);
  // Small motes follow the water all the way between courts.
  c.fillStyle=col.light;
  const wrap=(v,n)=>((v%n)+n)%n;
  for(let j=0;j<39;j++){
    const x=left+wrap(j*373.3+Math.sin(j*91)*73+time*(4+j%4)-cam.x*.72,2*hw);
    const y=top+wrap(j*173.4+Math.cos(j*61)*133-time*(3+j%6)-cam.y*.74,2*hh);
    c.globalAlpha=.17+(j%6)*.045;c.fillRect(x,y,j%5===0?2.6:1.5,1.2);
  }
  c.restore();
}
function chain(c,x,top,bottom,sway,color,span=16){
  if(bottom<=top)return;
  const length=bottom-top;
  stroke(c,[[x,top],[x+sway*.7,top+length*.36],[x+sway*.6,top+length*.75],[x,bottom]],color,2);
  c.strokeStyle=color;c.lineWidth=1.5;c.beginPath();
  for(let yy=top+4,k=0;yy<bottom;yy+=span,k++){
    const xx=x+Math.sin((yy-top)/length*Math.PI)*sway;
    c.moveTo(xx+2.3,yy);c.ellipse(xx,yy,k%2?2.3:1.25,4,0,0,tau);
  }c.stroke();
}
function kelp(c,x,y,count,h,t){
  for(let i=0;i<count;i++){
    const k=i+1,scale=.65+.33*Math.sin(k*2.6),dx=(i-count/2)*8,hh=h*scale;
    const lean=Math.sin(t*.78+i)*9+dx*.45;
    c.fillStyle=i%2?'#496e54':'#729063';c.beginPath();
    c.moveTo(x+dx,y);c.bezierCurveTo(x+dx-12,y-hh*.3,x+dx+lean+13,y-hh*.7,x+dx+lean,y-hh);
    c.bezierCurveTo(x+dx+lean-4,y-hh*.8,x+dx+7,y-hh*.27,x+dx,y);c.fill();
    for(let n=0;n<3;n++){
      const u=(n+1)*.19,stemX=x+dx+lean*u,stemY=y-hh*u,side=(i+n)%2?1:-1;
      c.beginPath();c.moveTo(stemX,stemY);c.quadraticCurveTo(stemX+side*20,stemY-4,stemX+side*15,stemY-16);
      c.quadraticCurveTo(stemX+side*4,stemY-11,stemX,stemY);c.fill();
    }
  }
}
function moorings(c,s,solid,cam,time,image){
  const i=s.roomIndex,{x,y,w,h}=solid,cx=x+w*.5,top=roofAt(cx,s);
  // The thin suspension lines and chains recede behind the opaque hull.
  if(!visible(cam,x,top,w,y+h-top)||y>cam.y+VIEW.h*.56/cam.scale+105)return;
  c.save();c.globalAlpha=.7;
  const dropStart=Math.max(top,cam.y-VIEW.h*.72/cam.scale);
  if(i===0){
    for(const off of [.18,.81])chain(c,x+w*off,dropStart,y+h*.40,Math.sin(cx+.6*time)*4,'#63745a',18);
    if(solid.coverZone!=null){
      drawRoomCut(c,image,0,'beam',x-13,y+h*.62,w+28,13);
      stroke(c,[[x+8,y+h*.71],[cx,y+h+25],[x+w-4,y+h*.55]],'#876d4e',4);
    }
  }else if(i===1){
    for(const off of [.17,.82])chain(c,x+w*off,dropStart,y+h*.56,0,'#6a6c77',20);
    stroke(c,[[x+5,y+h*.49],[x+w*.16,y+h*.8],[cx,y+h+6],[x+w*.82,y+h*.82],[x+w-5,y+h*.48]],'#ba8975',3.5);
  }else if(i===2){
    for(const off of [.18,.76]){
      const start=x+w*off,end=y+h*off*.68;
      stroke(c,[[start-18,dropStart],[start,dropStart+(end-dropStart)*.5],[start,end]],'#abc7cb88',1.4);
      if(solid.coverZone!=null){
        drawRoomCut(c,image,2,'chime',start-7,end-36,15,39);
        stroke(c,[[start-4,end],[start-6,end+18]],'#b29ee6',1);
      }
    }
  }else if(i===3){
    for(const off of [.2,.82])chain(c,x+w*off,dropStart,y+h*.28,0,'#797f79',16);
    if(solid.coverZone!=null){
      drawRoomCut(c,image,3,'rail',x-9,y+h*.69,w+20,18);
      for(let k=0;k<3;k++)c.fillRect(x+22+k*13,y+h*.8,4,5);
    }
  }else if(solid.coverZone!=null){
    // The points of small fossil shelves are hung on a thin organ wire.
    chain(c,x+w*.62,dropStart,y+h*.15,3,'#977e6488',25);
  }
  c.restore();
}
function growth(c,s,solid,cam,t,image){
  if(!cam.visible(solid.x+solid.w*.5,solid.y,solid.w*.6+80))return;
  const {x,y,w,h}=solid,i=s.roomIndex;
  const p=solid.points.reduce((a,b)=>Math.abs(a.x-(x+w*.64))+a.y-y<Math.abs(b.x-(x+w*.64))+b.y-y?a:b);
  c.save();
  if(i===0)kelp(c,p.x,p.y+3,4,44,t);
  if(i===1){
    for(let j=0;j<4;j++){
      const u=(t*.08+j*.24)%1,xx=x+w*.42+Math.sin(j*3.75+u*6)*w*.21,yy=y+h+u*34;
      c.save();c.translate(xx,yy);c.rotate(u*.95+j);c.globalAlpha=.75*(1-u);
      shape(c,[[-3,-3],[5,-2],[5,1],[-2,4]],'#e5e9ed');stroke(c,[[-2,-1],[3,1]],'#5367a1',1.2);c.restore();
    }
  }else if(i===2){
    for(let j=0;j<3;j++)drawRoomCut(c,image,2,'spire',p.x+j*8-14,p.y-18-j%2*6,13+j%2*5,21+j%2*6,j%2);
  }else if(i===3){
    for(let j=0;j<6;j++){
      const u=(t*.26+j*.193)%1;c.globalAlpha=(1-u)*.65;c.fillStyle='#eeb382';
      c.fillRect(p.x+Math.sin(j*3+u*8)*9,p.y-9-u*38,1.8,2.8);
    }
  }else if(i===4)kelp(c,p.x,p.y+1,3,24,t);
  c.restore();
}
function bank(c,s,cam,upper){
  const p=style[s.roomIndex],hw=VIEW.w*.68/cam.scale;
  const left=Math.floor((cam.x-hw)/16)*16-128,right=Math.ceil((cam.x+hw)/16)*16+128;
  const sample=upper?roofAt:floorAt,sign=upper?-1:1,edge=[];
  for(let x=left;x<=right;x+=16)edge.push([x,sample(x,s)]);
  const outside=upper?-900:s.height+900;
  c.save();c.beginPath();for(const xy of edge)c.lineTo(...xy);c.lineTo(right,outside);c.lineTo(left,outside);c.closePath();
  c.fillStyle=p.black;c.fill();c.clip();
  // Follow the continuous terrain profile, including along sloped floors and roofs.
  stroke(c,edge,p.rock+'70',126);stroke(c,edge,p.rock,66);stroke(c,edge,p.rim+'94',18);
  for(let j=0;j<4;j++){
    const line=edge.map(([x,y])=>[x,y+sign*(j*8+Math.sin(x*.015+j)*2)]);
    stroke(c,line,j%2?p.black+'ac':p.rim+'a0',j===0?3:1.4);
  }
  c.restore();
}
function clipSolid(c,solid,col){
  c.fillStyle=col.rock;c.beginPath();for(const q of solid.points)c.lineTo(q.x,q.y);c.closePath();c.fill();
}
function route(c,s,cam,g){
  const ds=g.boss?.duel;if(!ds)return;
  const n=ds.travel?Math.min(2,(ds.zoneIndex??0)+1):ds.zoneIndex??0;
  const to=s.duelZones[n],from=s.duelZones[Math.max(0,n-1)];
  const points=g.boss.down?[[s.duelZones[2].x+480,s.duelZones[2].y+270],[s.portals[1].x,s.portals[1].y]]:
    ds.travel||ds.waiting?[[from.x+480,from.y+270],...to.approach.map(p=>[p.x,p.y])]:null;
  if(!points)return;
  c.save();c.lineWidth=2.2;c.strokeStyle=style[s.roomIndex].flare+'a8';
  for(let k=1;k<points.length;k++){
    const [ax,ay]=points[k-1],[bx,by]=points[k],dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
    if(len<1)continue;
    const a=Math.atan2(dy,dx);
    for(let d=50+(g.time*32)%145;d<len;d+=145){
      const x=ax+dx*d/len,y=ay+dy*d/len;
      if(!cam.visible(x,y,16))continue;
      c.save();c.translate(x,y);c.rotate(a);stroke(c,[[-7,-3],[0,0],[-7,3]],c.strokeStyle,2.1);c.restore();
    }
  }
  c.restore();
}
function showDevice(c,s,device,g,time,image){
  const {x,y,kind}=device,i=s.roomIndex,col=style[i];
  const use=g.boss?.roomDeviceUses?.[device.id],age=use?g.time-use.at:Infinity;
  const ready=roomDeviceReady(g,device),near=Math.hypot(x-g.player.x,y-g.player.y)<roomDeviceReach+g.player.r;
  const bob=Math.sin(time*2.1+device.zone)*2;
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
    c.fillStyle='#fff2d2';c.textAlign='center';c.font='bold 13px sans-serif';c.fillText('E',0,-40);
  }
  c.restore();
}
export function drawRoomArchitecture(c,g,cam,time,image){
  const s=g.scene;if(s.roomIndex==null)return;
  c.save();
  bank(c,s,cam,true);bank(c,s,cam,false);
  for(const solid of s.solids)moorings(c,s,solid,cam,time,image);
  route(c,s,cam,g);
  for(const device of s.roomDevices)if(cam.visible(device.x,device.y,155))showDevice(c,s,device,g,time,image);
  c.restore();
}
export function drawRoomForeground(c,g,cam,time,image){
  const s=g.scene,col=style[s.roomIndex];
  c.save();
  for(const solid of s.solids){
    if(!visible(cam,solid.x,solid.y,solid.w,solid.h))continue;
    clipSolid(c,solid,col);
    drawRoomCut(c,image,s.roomIndex,solid.cut,solid.x,solid.y,solid.w,solid.h,solid.flip);
    c.beginPath();for(const q of solid.points)c.lineTo(q.x,q.y);c.closePath();c.strokeStyle=col.rim+'84';c.lineWidth=1.8;c.stroke();
    growth(c,s,solid,cam,time,image);
  }
  c.restore();
}

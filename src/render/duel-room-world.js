import { ROOM_CUTS,cutBounds } from '../data/duel-rooms.js';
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
  const points=ROOM_CUTS[index][key],box=cutBounds(points),sx=image.width/640,sy=image.height/360;
  const sprite=document.createElement('canvas');
  sprite.width=Math.ceil(box.w*sx)+2;sprite.height=Math.ceil(box.h*sy)+2;
  const ctx=sprite.getContext('2d');
  ctx.setTransform(sx,0,0,sy,1-box.x*sx,1-box.y*sy);
  ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.closePath();ctx.clip();
  ctx.drawImage(image,0,0,640,360);frames.set(id,sprite);return sprite;
}
// The image argument is the decoded full-resolution reference. Only pixels inside the
// traced object are copied; the tiny per-object surface is reused across every court.
export function drawRoomCut(c,image,index,key,x,y,w,h,flip=false){
  if(!image||!ROOM_CUTS[index]?.[key])return;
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
function frame(c,x,y,w,h){
  c.strokeRect(x,y,w,h);c.strokeRect(x+4,y+4,w-8,h-8);
}
function bay(c){
  // Half-buried race lanes and the repeated gates of the viewing galleries.
  c.strokeStyle='#a3d4a280';c.lineWidth=2;
  for(let i=0;i<7;i++){
    c.beginPath();c.ellipse(0,115,208+i*43,35+i*17,-.10,0,tau);c.stroke();
  }
  for(let x=-390;x<=390;x+=130){
    const y=-90+Math.abs(x)*.125;
    shape(c,[[x-57,y],[x,y-25],[x+58,y],[x+53,y+5],[x-54,y+5]],'#173d40');
    c.fillStyle='#164042';c.fillRect(x-43,y+3,7,69);c.fillRect(x+36,y+3,7,69);
    c.strokeStyle='#8fc7a14d';frame(c,x-31,y+16,62,31);
  }
}
function kiln(c){
  // In section the kiln has a double firebrick shell with individual voussoirs.
  for(let i=0;i<3;i++){
    const rx=281+i*27,ry=130+i*18;
    ring(c,0,0,rx,ry,'#a47a7478',i===1?10:3);
    for(let j=i*.12;j<tau;j+=.183){
      stroke(c,[[Math.cos(j)*rx,Math.sin(j)*ry],[Math.cos(j)*(rx+22),Math.sin(j)*(ry+15)]],'#c09c8080',2);
    }
  }
  for(let i=-2;i<=2;i++){
    const x=i*64,y=75;
    c.fillStyle='#294554';c.beginPath();c.arc(x,y,15,Math.PI,0);c.lineTo(x+15,y+12);c.lineTo(x-15,y+12);c.fill();
    stroke(c,[[x-11,y+5],[x-4,y-3],[x+3,y+5],[x+9,y-2]],'#ffb8879c',2);
  }
}
function crystal(c){
  for(let i=0;i<5;i++){
    const x=i*115-250,y=50-i*24;
    const crystal=[[x,y],[x+28,y-78],[x+92,y-130],[x+83,y-74]];
    shape(c,crystal,'#649da81c');stroke(c,[...crystal,crystal[0]],'#a8dbe46d',1.7);
    stroke(c,[[x,y],[x+59,y-80],[x+92,y-130]],'#c8c5fc76',1);
  }
  for(let j=0;j<2;j++)for(let i=0;i<10;i++){
    const x=-370+i*77,y=90-i*13+j*26;
    stroke(c,[[x-60,y+15],[x+9,y-5],[x+22,y-14],[x+63,y-14]],'#b6abdc7b',1.5);
  }
}
function foundry(c){
  c.strokeStyle='#9bbcb970';c.lineWidth=2;
  for(let j=-175;j<210;j+=58){
    stroke(c,[[-340,j+54],[260,j-20]],'#bdceca58',1.6);
    stroke(c,[[j*1.5-30,-132],[j*1.7+100,150]],'#c2d5c957',1.6);
  }
  for(let k=0;k<3;k++){
    const dx=k*230-270;
    shape(c,[[dx,126],[dx-35,120],[dx-24,-70],[dx+88,-138],[dx+103,-119],[dx-1,-53]],'#233d467f');
    stroke(c,[[dx-22,21],[dx-15,-63],[dx+87,-127]],'#d8e1c66c',3);
    c.fillStyle='#d5a163';c.fillRect(dx-7,73,5,16);
  }
}
function bones(c){
  // Open rib cages recede down the nave in pairs.
  for(let i=0;i<5;i++){
    const x=-28+i*13,w=279-i*41,h=150-i*20;
    for(const f of [-1,1]){
      c.save();c.translate(x,0);c.scale(f,1);c.fillStyle='#9fb8b566';c.beginPath();
      c.moveTo(w*.73,h);c.bezierCurveTo(w*1.2,h*.0,w*.7,-h*.8,w*.22,-h);
      c.bezierCurveTo(w*.82,-h*.3,w*.99,h*.34,w*.60,h);c.closePath();c.fill();
      c.restore();
    }
  }
}
const rearArchitecture=[bay,kiln,crystal,foundry,bones];
export function drawRoomWater(c,g,cam,time){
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
  for(let n=0;n<s.duelZones.length;n++){
    const z=s.duelZones[n],cx=z.x+480,cy=z.y+270;
    const x=cx+(cam.x-cx)*.24,y=cy+(cam.y-cy)*.21;
    if(!visible(cam,x-590,y-290,1180,580))continue;
    wash(c,x,y-40,448,col.light,.18);c.save();c.translate(x,y);c.scale(1.15+(n%2)*.12,1.12);
    c.globalAlpha=i===4?.29:.46;rearArchitecture[i](c);c.restore();
  }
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
// Side elevations of the ruins are assembled from individual painted beams, ribs,
// vessels and roofs. Distant silhouettes drift more slowly than physical platforms.
const galleryParts=[
  [
    ['pier',-125,-54,272,445],['hall',93,108,350,203],['hall',499,103,378,203,1],['pier',840,-28,228,372,1],
    ['roof',240,322,335,75],['steps',-50,367,305,140,1],['steps',747,386,282,157],['beam',650,-12,354,43],
  ],[
    ['vault',-150,-102,1250,236],['pottery',-60,312,440,184],['pottery',686,300,321,177,1],
    ['bowl',313,403,346,113],['plate',735,-26,263,134,1],['urn',44,243,83,75],['bowl',-89,67,242,96],
  ],[
    ['gallery',-15,110,1010,283],['eave',-149,267,794,161],['rosette',800,-36,210,106,1],
    ['spire',350,-31,149,104],['arch',17,162,176,132],['eave',669,357,400,107,1],['spire',766,417,95,154,1],
  ],[
    ['frame',-92,35,559,159],['frame',472,24,549,138,1],['sluice',-47,137,181,272,1],
    ['sluice',809,128,228,271],['tower',144,240,90,133],['plinth',669,255,150,119],['rail',-46,413,535,65],['rail',529,425,480,45],
  ],[
    ['arch',-65,-30,219,573,1],['arch',790,-22,232,564],
    ['tusk',92,198,142,250],['tusk',699,200,137,215,1],['tusk',213,221,90,149],['tusk',617,223,83,141,1],
    ['root',-37,387,367,130],['crown',615,391,372,112],['crown',422,405,206,75],
  ],
];
function passages(c,s,cam,image){
  const parts=[
    [['pier',-170,-136,152,238],['beam',-71,-125,225,19],['steps',61,71,144,98]],
    [['vault',-195,-152,384,106],['pottery',-157,74,238,74],['urn',118,51,53,65]],
    [['gallery',-213,-99,425,127],['spire',-123,45,75,65],['chime',98,39,15,53]],
    [['frame',-202,-123,258,102],['sluice',86,-69,113,141],['rail',-197,83,220,26]],
    [['tusk',-135,-60,80,198],['tusk',64,-63,81,173,1],['root',-160,104,179,79]],
  ][s.roomIndex];
  for(const zone of s.duelZones.slice(1)){
    const p=zone.approach[0],x=p.x+(cam.x-p.x)*.29,y=p.y+(cam.y-p.y)*.24;
    if(!visible(cam,x-255,y-167,520,364))continue;
    c.save();c.globalAlpha=.35;
    for(const [key,dx,dy,w,h,flip] of parts)drawRoomCut(c,image,s.roomIndex,key,x+dx,y+dy,w,h,flip);
    c.restore();
  }
}
function drawGalleries(c,g,cam,image){
  if(!image)return;
  const s=g.scene,id=s.roomIndex;
  passages(c,s,cam,image);
  for(const [n,z] of s.duelZones.entries()){
    const cx=z.x+480,cy=z.y+270,dx=(cam.x-cx)*.31,dy=(cam.y-cy)*.28;
    if(!visible(cam,z.x-170+dx,z.y-170+dy,1300,880))continue;
    const mirror=n===1;
    c.save();c.translate(z.x+dx,z.y+dy);
    if(mirror){c.translate(960,0);c.scale(-1,1);}
    for(const [key,x,y,w,h,flip] of galleryParts[id]){
      const depth=(n===2&&(x>620||x<140))?1.27:1;
      const lift=n===0?0:n===1?(x%3===0?54:-36):(x>620?-62:39);
      c.globalAlpha=key==='hall'||key==='gallery'?.42:.53;
      drawRoomCut(c,image,id,key,x+(1-depth)*w*.5,y+lift,w*depth,h*depth,flip);
    }
    // A tinted veil places this tier behind active collision outlines.
    c.restore();
  }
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
const bankPatches=[
  [10,70,39,30],[69,10,50,28],[255,275,67,15],[102,122,70,46],[108,226,14,12],
];
function bank(c,s,cam,image,upper){
  const p=style[s.roomIndex],hw=VIEW.w*.66/cam.scale;
  const left=Math.floor((cam.x-hw)/32)*32-32,right=Math.ceil((cam.x+hw)/32)*32+32;
  const sample=upper?roofAt:floorAt,sign=upper?-1:1,edge=[];
  for(let x=left;x<=right;x+=16)edge.push([x,sample(x,s)]);
  const outside=upper?-900:s.height+900;
  c.save();c.beginPath();for(const xy of edge)c.lineTo(...xy);c.lineTo(right,outside);c.lineTo(left,outside);c.closePath();
  c.fillStyle=p.black;c.fill();c.clip();
  const patch=bankPatches[s.roomIndex];
  for(let x=left-16;x<right+64;x+=96){
    const y=sample(x+48,s);
    const grad=c.createLinearGradient(0,y-sign*17,0,y+sign*126);grad.addColorStop(0,p.rim);grad.addColorStop(.22,p.rock);grad.addColorStop(.88,p.black);
    c.fillStyle=grad;c.fillRect(x,Math.min(y-sign*24,y+sign*145),97,169);
    if(image){
      c.globalAlpha=.32;
      c.drawImage(image,patch[0]*image.width/640,patch[1]*image.height/360,patch[2]*image.width/640,patch[3]*image.height/360,x,Math.min(y-sign*15,y+sign*85),97,100);
      c.globalAlpha=1;
    }
  }
  for(let j=0;j<4;j++){
    const line=edge.map(([x,y])=>[x,y+sign*(j*8+Math.sin(x*.015+j)*2)]);
    stroke(c,line,j%2?p.black+'ac':p.rim+'a0',j===0?4:1.4);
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
  const col=style[s.roomIndex];
  c.save();
  drawGalleries(c,g,cam,image);
  bank(c,s,cam,image,true);bank(c,s,cam,image,false);
  for(const solid of s.solids){
    moorings(c,s,solid,cam,time,image);
    if(!visible(cam,solid.x,solid.y,solid.w,solid.h))continue;
    clipSolid(c,solid,col);
    drawRoomCut(c,image,s.roomIndex,solid.cut,solid.x,solid.y,solid.w,solid.h,solid.flip);
    c.beginPath();for(const q of solid.points)c.lineTo(q.x,q.y);c.closePath();c.strokeStyle=col.rim+'84';c.lineWidth=1.8;c.stroke();
    growth(c,s,solid,cam,time,image);
  }
  route(c,s,cam,g);
  for(const device of s.roomDevices)if(cam.visible(device.x,device.y,155))showDevice(c,s,device,g,time,image);
  c.restore();
}


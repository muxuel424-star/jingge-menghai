import shoreURL from '../../assets/side/atlas-surface.webp';
import passengerURL from '../../assets/side/atlas-cruise-passengers.webp';
import coastURL from '../../assets/side/sea-charts/surface-profiles.avif';
import coastFrames from '../../assets/side/sea-charts/surface-profiles.json';
import frames from '../../assets/side/atlas-surface.json';
import { paintSprite } from './habitat-art.js';
import { chewRing, goldImage, mealScale } from './frenzy.js';
import { frenzyActive } from '../sim/systems/frenzy.js';
import { fitsMouth } from '../sim/systems/feeding.js';
import {loadSky,drawCoastFeatures} from './sky.js';
import {paintedWaterline} from './biome/fx.js';

const TAU=Math.PI*2;
const wrap=(n,max)=>(n%max+max)%max;
const birdTypes=['gull','gull','tern','pelican','gull','tern','gull','pelican'];
const passengerFrames=[[63,3,129,241],[318,2,139,242],[572,5,133,238],
 [62,257,139,250],[332,257,95,252],[589,257,81,252]];

export async function loadSurfaceArt(loadImage){
  const [image,people,coasts,sky]=await Promise.all([loadImage(shoreURL),loadImage(passengerURL),loadImage(coastURL),loadSky(loadImage)]);
  goldImage(image);
  const art=Object.fromEntries(Object.entries(frames).map(([key,frame])=>[key,{image,...frame}]));
  art.sky=sky;
  art.passengers=passengerFrames.map(([x,y,w,h])=>({image:people,x,y,w,h}));
  art.coasts=coastFrames.flat().map(frame=>({image:coasts,...frame}));
  return art;
}

function passenger(c,art,x,y,height,time,dir,walk,react){
  const phase=time*8.7+x*.011,stride=walk?Math.sin(phase):0;
  const width=height*art.w/art.h, waist=height*.54;
  const bob=walk?Math.abs(Math.cos(phase))*height*.06:Math.sin(phase*.22)*height*.017;
  c.save();c.translate(x,y-bob-react*3);c.scale(dir,1);
  c.rotate(stride*.045+(walk?0:Math.sin(phase*.18)*.04)+react*.10);
  if(walk){
    c.save();c.beginPath();c.rect(-width,-waist,width*2,waist+4);c.clip();
    c.translate(0,-waist);c.scale(.72+.28*Math.abs(stride),1);
    c.transform(1,0,stride*.13,1,0,waist);paintSprite(c,art,0,0,width,height,true);c.restore();
    c.beginPath();c.rect(-width,-height-3,width*2,height-waist+.5);c.clip();
  }
  paintSprite(c,art,0,0,width,height,true);c.restore();
}

function cruise(c,cam,surface,x,y,time,shake=0){
  const {ship:art,passengers}=surface,width=662,height=width*art.h/art.w;
  if(!cam.visible(x,y,420))return;
  c.save();c.translate(x+(shake?Math.sin(time*52)*shake*9:0),y);
  if(shake)c.rotate(Math.sin(time*38)*shake*.05);
  c.strokeStyle='#e9fff2';c.globalAlpha=.43;c.lineWidth=1.5;
  for(let i=0;i<4;i++){
    const t=(time*.28+i*.24)%1;c.beginPath();c.ellipse(-175-t*170,-15+t*3,40+t*70,2+t*4,-.025,0,TAU);c.stroke();
  }
  c.globalAlpha=1;paintSprite(c,art,0,0,width,height,true);
  for(let i=0;i<4;i++){
    const span=i%2?218:289,speed=18+i*3,travel=span/speed,wait=1.7;
    const phase=wrap(time+(i*4.2),2*(travel+wait));
    const back=phase>=travel+wait,leg=phase%(travel+wait),walking=leg<travel;
    const distance=Math.min(travel,leg)*speed;
    const deckX=(i%2?-158:-219)+(back?span-distance:distance);
    const deckY=-height*(i%2?.702:.444);
    passenger(c,passengers[i],deckX,deckY,i%2?26:34,time+i,back?-1:1,walking,shake);
  }
  passenger(c,passengers[4],-126,-height*.444,35,time,1,false,shake);
  passenger(c,passengers[5],116,-height*.444,36,time,-1,false,shake);
  c.strokeStyle='#d3eaf2e6';c.lineWidth=1.25;
  for(const [left,right,deck] of [[-224,147,.444],[-168,109,.702]]){
    const base=-height*deck,rail=base-10;
    c.beginPath();c.moveTo(left,rail);c.lineTo(right,rail);
    for(let i=left;i<=right;i+=34){c.moveTo(i,rail);c.lineTo(i,base);}
    c.stroke();
  }
  c.restore();
}

function drawDrop(c,d,time,line){
  c.save();c.translate(d.x,d.y);
  const scale=mealScale(d);
  c.scale(scale,scale);
  const pulse=.75+.25*Math.sin(time*7+d.x*.05);
  if(d.kind==='crate'&&d.y<line-8){
    // Little parachute canopy above descending supply crates.
    c.strokeStyle='#fff7d6';c.lineWidth=1.4;
    c.beginPath();c.moveTo(-14,-24);c.lineTo(-4,-6);c.moveTo(14,-24);c.lineTo(4,-6);c.stroke();
    c.fillStyle='#ff9a62';c.beginPath();c.arc(0,-24,16,Math.PI,0);c.closePath();c.fill();
    c.strokeStyle='#172f4f';c.lineWidth=1.6;c.stroke();
  }
  const glow=c.createRadialGradient(0,0,2,0,0,d.r*1.8);
  glow.addColorStop(0,'#fff3a8cc');glow.addColorStop(1,'#ffd34d00');
  c.fillStyle=glow;c.beginPath();c.arc(0,0,d.r*1.8,0,TAU);c.fill();
  if(d.kind==='crate'){
    c.fillStyle='#ffd66b';c.strokeStyle='#3d2415';c.lineWidth=2;
    c.beginPath();c.roundRect(-12,-10,24,20,4);c.fill();c.stroke();
    c.fillStyle='#fff9dc';c.fillRect(-10,-2,20,4);
  }else{
    c.fillStyle='#ffe885';c.globalAlpha=.92*pulse;
    c.beginPath();c.arc(0,0,9,0,TAU);c.fill();
    c.strokeStyle='#fffef0';c.lineWidth=1.8;c.stroke();
  }
  c.restore();
}

export function drawSurfaceLife(c,g,cam,time,art){
  const {waterline:line,width}=g.scene;
  if(!cam.visible(cam.x,line,1600))return;
  const regions=Math.ceil(width/6100);
  if (g.scene.chart != null) {
    const region = g.scene.chart;
    if (region === 0) {
      for (const [fraction,w] of [[.035,780],[.182,480],[.972,640]]) {
        const x = width * fraction;
        const shore=paintedWaterline(g);
        if(cam.visible(x,line,w)){
          // The island remains fixed while the incoming tide covers its foot.
          c.save();c.beginPath();c.rect(x-w*.5,line-w,w,Math.max(0,w+shore-line+2));c.clip();
          paintSprite(c,art.beach,x,line+19,w,w*art.beach.h/art.beach.w,true);c.restore();
        }
      }
    } else {
      // Coast silhouettes are seen across the surface; the foreground waterline stays swimmable.
      const coast = art.coasts[region-1];
      const [fraction,w] = [[.059,850],[.585,560],[.48,450],[.068,360]][region-1];
      const x = width * fraction;
      if (cam.visible(x,line,w)) {
        c.save();
        c.beginPath();
        c.rect(x-w/2,line-w,w,w+2);
        c.clip();
        paintSprite(c,coast,x,line+6,w,w*coast.h/coast.w,true);
        c.restore();
      }
    }
  } else for(let i=0;i<regions;i++){
    const start=i*6100;
    const beachX=start+(i%2?890:405);
    if(cam.visible(beachX,line,500)){
      const w=i%2?720:670,h=w*art.beach.h/art.beach.w;
      c.save();c.translate(beachX,line+22);c.scale(i%2?-1:1,1);
      paintSprite(c,art.beach,0,0,w,h,true);c.restore();
    }
  }
  const sim=g.surface;
  if(sim){
    const golden=frenzyActive(g);
    drawCoastFeatures(c,g,cam,time,art);
    for(const ship of sim.ships)if(!ship.harbor)cruise(c,cam,art,ship.x,ship.y,time,ship.shake);
    for(const h of sim.helicopters){
      if(h.dead||!cam.visible(h.x,h.y,125))continue;
      const size=mealScale(h);
      c.save();c.translate(h.x,h.y);c.scale(h.dir*size,size);
      const body=art.helicopter,w=159,hgt=w*body.h/body.w;
      paintSprite(c,body,0,0,w,hgt,false,golden);
      c.fillStyle='#233954';c.fillRect(-1,-hgt*.68,3,hgt*.20);
      c.strokeStyle='#4d6c80';c.globalAlpha=.83;c.lineWidth=3;
      for(let blade=0;blade<2;blade++){
        const span=Math.cos(time*47+blade*1.5)*106;
        c.beginPath();c.moveTo(-span,-hgt*.68);c.lineTo(span,-hgt*.68+blade*2);c.stroke();
      }
      c.restore();
      chewRing(c,h,h.x,h.y);
      if(g.player.airborne&&!h.frenzyMeal&&Math.hypot(g.player.x-h.x,g.player.y-h.y)<142){
        c.save();c.fillStyle='#083347e9';c.beginPath();c.roundRect(h.x-28,h.y-66,56,23,6);c.fill();
        c.fillStyle='#fff2ba';c.textAlign='center';c.font='bold 13px "Microsoft YaHei",sans-serif';
        c.fillText(golden?'可吞食':'咬击',h.x,h.y-50);c.restore();
      }
    }
    for(const b of sim.birds){
      if(b.dead>0||b.sheltering||!cam.visible(b.x,b.y,60))continue;
      const sprite=art[b.type],wing=Math.sin(time*b.spec.wing+b.index*2.1),w=b.spec.width*mealScale(b);
      c.save();c.translate(b.x,b.y);c.scale(b.dir,1);c.rotate(wing*.11);
      paintSprite(c,sprite,0,0,w,w*sprite.h/sprite.w*(.78+wing*.23),false,golden&&fitsMouth(g.player,b,true));
      c.restore();
      chewRing(c,b,b.x,b.y);
    }
    for(const d of sim.drops){
      if(d.collected||!cam.visible(d.x,d.y,40))continue;
      drawDrop(c,d,time,line);
      chewRing(c,d,d.x,d.y);
    }
    return;
  }
  for(let i=0;i<regions;i++){
    const start=i*6100;
    const boatX=start+1305+Math.sin(time*.045+i)*690;
    cruise(c,cam,art,boatX,line+17+Math.sin(time*.9+i)*3,time,0);
    const lane=2800,travel=wrap(time*140+i*707+480,lane*2);
    const side=travel<lane?1:-1,cx=start+350+(side>0?travel:lane*2-travel);
    const cy=line-380-(i%3)*76+Math.sin(time*.8+i)*23;
    if(cam.visible(cx,cy,125)){
      c.save();c.translate(cx,cy);c.scale(side,1);
      const body=art.helicopter,w=159,h=w*body.h/body.w;
      paintSprite(c,body,0,0,w,h);
      c.fillStyle='#233954';c.fillRect(-1,-h*.68,3,h*.20);
      c.strokeStyle='#4d6c80';c.globalAlpha=.83;c.lineWidth=3;
      for(let blade=0;blade<2;blade++){
        const span=Math.cos(time*47+blade*1.5)*106;
        c.beginPath();c.moveTo(-span,-h*.68);c.lineTo(span,-h*.68+blade*2);c.stroke();
      }
      c.restore();
    }
    for(let j=0;j<birdTypes.length;j++){
      const type=birdTypes[j],sprite=art[type],range=2600+j%3*260;
      const t=wrap(time*(52+j%4*11)+j*193+i*401,range*2);
      const dir=t<range?1:-1,x=start+590+(dir>0?t:range*2-t);
      const y=line-(130+j%4*84)-Math.sin(time*.85+j*1.6)*28;
      if(!cam.visible(x,y,60))continue;
      const wing=Math.sin(time*(type==='pelican'?6.4:9.2)+j*2.1),w=type==='pelican'?53:type==='tern'?35:42;
      c.save();c.translate(x,y);c.scale(dir,1);c.rotate(wing*.11);
      paintSprite(c,sprite,0,0,w,w*sprite.h/sprite.w*(.78+wing*.23));c.restore();
    }
  }
}

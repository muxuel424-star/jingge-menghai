import { VIEW } from '../data/render.js';
import { paintSprite } from './habitat-art.js';
import { P, mix } from './palette.js';
import { drawExpeditionHUD } from './hud/draw.js';
import { paintedWaterline } from './biome/fx.js';
import { BIOMES, waterStops, worldUnitsPerMetre } from '../data/biomes.js';
import { drawShallowWater } from './biome/water.js';

const TAU=Math.PI*2;
const UI='"Microsoft YaHei UI","Microsoft YaHei",sans-serif';
const wrap=(n,w)=>(n%w+w)%w;
const clamp=(n)=>Math.max(0,Math.min(1,n));
const wave=(x,t)=>Math.sin(x*.026+t*2.25)*2.4+Math.sin(x*.009-t*1.15)*3.8;
const skyPalettes=[
 ['#367fb5','#ecf6d0','#ffe0a3'],['#5793aa','#e5f4df','#ffdfaf'],
 ['#5c62a1','#edcbd6','#ffe9b9'],['#765687','#f5aa8a','#ffe2a2'],['#466a93','#efc8a1','#ffeab0'],
];

const columnLights=['#d7f8a7','#ddc795','#c2a1ff','#ec9b68','#91a2ef'];
const rayImages=new Map();
function sunRay(region){
  if(rayImages.has(region))return rayImages.get(region);
  const strip=document.createElement('canvas');strip.width=96;strip.height=256;
  const ctx=strip.getContext('2d'),rgb=['255,248,182','229,207,147','211,175,254','138,193,164','146,154,227'][region];
  for(let y=0;y<strip.height;y++){
    const d=y/(strip.height-1),width=11+35*d,alpha=.19*(1-d)**1.8;
    const wash=ctx.createLinearGradient(48-width,0,48+width,0);
    wash.addColorStop(0,'rgba('+rgb+',0)');wash.addColorStop(.31,'rgba('+rgb+','+alpha*.71+')');
    wash.addColorStop(.47,'rgba('+rgb+','+alpha+')');wash.addColorStop(.81,'rgba('+rgb+','+alpha*.42+')');
    wash.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=wash;ctx.fillRect(0,y,strip.width,1);
  }
  rayImages.set(region,strip);return strip;
}

function chartLight(c,g,cam,line,time){
  const tones=BIOMES[g.scene.chart].waterColors;
  const fullDepth=(g.scene.height-g.scene.waterline)/worldUnitsPerMetre;
  const water=c.createLinearGradient(0,cam.screenY(g.scene.waterline),0,cam.screenY(g.scene.height));
  waterStops(fullDepth).forEach((depth,i)=>water.addColorStop(depth/fullDepth,tones[i]));
  c.fillStyle=water;c.fillRect(0,0,VIEW.w,VIEW.h);
  const reach=[430,170,230,135,110][g.scene.chart]*worldUnitsPerMetre;
  if(line+reach*cam.scale<0)return;
  const gap=1950;
  const left=cam.x-VIEW.w*.5/cam.scale,right=cam.x+VIEW.w*.5/cam.scale;
  const shaft=sunRay(g.scene.chart);
  for(let i=Math.floor((left-660)/gap);i<=Math.ceil((right+1150)/gap);i++){
    const lip=i*gap+Math.sin(i*39.7)*610+Math.sin(time*.15+i)*19;
    const x=cam.screenX(lip),z=cam.scale,len=reach*z;
    const slant=-(.20+.08*Math.sin(i*13.3))*len;
    for(let j=0;j<3;j++){
      const start=x+j*85*z, width=(j===1?74:211)*z;
      c.save();c.transform(1,0,slant/len,1,start,line);
      c.drawImage(shaft,-width*.5,0,width,len);c.restore();
    }
  }
}

function zoneWater(tones,x,fallback){
  if(!tones)return fallback;
  const right=tones.findIndex(tone=>x<=tone.x);
  if(right<1)return tones[right===0?0:tones.length-1];
  const a=tones[right-1],b=tones[right],t=(x-a.x)/(b.x-a.x),ease=t*t*(3-2*t);
  return {hi:mix(a.hi,b.hi,ease),base:mix(a.base,b.base,ease)};
}

export function openBackdrop(c,g,cam,time,atlas){
  const pal=g.level.palette,line=cam.screenY(paintedWaterline(g));
  const sea=zoneWater(g.scene.waterTones,cam.x,pal);
  const [skyTop,skyBottom,sunColor]=skyPalettes[g.level.level-1];
  const horizon=clamp(line/VIEW.h)*VIEW.h;
  if(line>0){
    const sky=c.createLinearGradient(0,Math.min(-30,line-460*cam.scale),0,Math.max(1,line));
    sky.addColorStop(0,skyTop);sky.addColorStop(1,skyBottom);
    c.fillStyle=sky;c.fillRect(0,0,VIEW.w,Math.min(VIEW.h,line+17));
    const sunX=740-Math.sin(cam.x*.00012)*110,sunY=line-330*cam.scale;
    const halo=c.createRadialGradient(sunX,sunY,12,sunX,sunY,116);
    halo.addColorStop(0,sunColor);halo.addColorStop(1,sunColor+'00');
    c.fillStyle=halo;c.fillRect(sunX-116,sunY-116,232,232);
    c.fillStyle=sunColor;c.beginPath();c.arc(sunX,sunY,19*cam.scale,0,TAU);c.fill();
    c.save();c.fillStyle=skyBottom;
    for(let i=0;i<11;i++){
      const x=wrap(i*181-cam.x*.036+time*(.8+i%3),VIEW.w+380)-180;
      const y=line-(85+(i*133)%660)*cam.scale,w=(45+(i*73)%180)*cam.scale;
      c.globalAlpha=.18+i%4*.075;
      c.beginPath();c.moveTo(x-w,y+6);
      c.bezierCurveTo(x-w*.72,y-10,x-w*.55,y-10,x-w*.36,y-8);
      c.bezierCurveTo(x-w*.22,y-25,x+w*.11,y-36,x+w*.37,y-11);
      c.bezierCurveTo(x+w*.64,y-15,x+w*.74,y-2,x+w,y+4);
      c.quadraticCurveTo(x+w*.29,y+14,x-w,y+6);c.fill();
    }
    c.restore();
  }
  if(line>VIEW.h+12)return;
  c.save();
  c.beginPath();c.moveTo(-12,Math.max(-30,line)+wave(-12+cam.x,time));
  for(let x=0;x<VIEW.w+20;x+=10)c.lineTo(x,Math.max(-30,line)+wave(x+cam.x,time));
  c.lineTo(VIEW.w+20,VIEW.h+20);c.lineTo(-12,VIEW.h+20);c.closePath();c.clip();
  const depth=Math.max(0,cam.y-g.scene.waterline);
  const tint=clamp(depth/(g.scene.height-g.scene.waterline));
  if(g.scene.chart!=null){
    chartLight(c,g,cam,line,time);
    drawShallowWater(c,g.scene.chart,cam,line,time,depth/worldUnitsPerMetre);
  }
  else{
    const water=c.createLinearGradient(0,horizon,0,Math.max(horizon+1,VIEW.h));
    water.addColorStop(0,mix(sea.hi,'#061326',.4+tint*.57));
    water.addColorStop(1,mix(sea.base,'#040b18',.17+tint*.54));
    c.fillStyle=water;c.fillRect(0,0,VIEW.w,VIEW.h);
  }
  const light=columnLights[g.region],sunlight=Math.exp(-depth/1250);
  const z=cam.scale,waterTop=Math.max(0,line),height=VIEW.h-waterTop;
  const flow=time*(g.region===3?1.7:.82);
  // Only suspended light drifts in parallax. Every visible passage is drawn later at world scale.
  for(let n=0;n<4;n++){
    const x=wrap(n*337-cam.x*.19*z+Math.sin(flow*.09+n)*27,VIEW.w+520)-260;
    const y=waterTop+wrap(n*173-cam.y*.105*z+Math.cos(flow*.13+n)*15,height+200)-100;
    c.save();c.translate(x,y);c.rotate(-.19+Math.sin(n*2.4)*.18);c.scale(3.5,1);
    const haze=c.createRadialGradient(0,0,0,0,0,106);
    haze.addColorStop(0,light+'25');haze.addColorStop(.64,light+'0b');haze.addColorStop(1,light+'00');
    c.fillStyle=haze;c.fillRect(-106,-106,212,212);c.restore();
  }
  if(sunlight>.02)for(let i=0;i<4;i++){
    const x=wrap(i*359-cam.x*.10*z+Math.sin(time*.24+i)*21,VIEW.w+360)-140;
    c.save();c.globalAlpha=(.22+.58*sunlight)*sunlight;c.translate(x,Math.max(-142,line-22));c.rotate(.26+Math.sin(i+time*.15)*.055);c.drawImage(atlas.beams[g.region],-150,0);c.restore();
  }
  for(let i=0;i<52;i++){
    const mid=i%3===0,drift=mid?.46:.19;
    const x=wrap(i*239.67-cam.x*drift*z+Math.sin(time*.32+i)*7,VIEW.w+16)-8;
    const y=waterTop+wrap(i*137.3-cam.y*drift*z+time*(g.region===3?-7:3)*(1+i%4),Math.max(1,height)+12)-6;
    c.fillStyle=i%5===0?light:sea.hi;c.globalAlpha=(mid?.34:.15)+(i%5===0?.13*Math.sin(time*1.4+i):0);
    c.beginPath();c.ellipse(x,y,mid?1.35:.84,mid?1.65:1,0,0,TAU);c.fill();
  }
  c.restore();
}

export function surfaceFoam(c,g,cam,time){
  const line=cam.screenY(paintedWaterline(g));
  if(line<-12||line>VIEW.h+12)return;
  c.save();
  for(let i=0;i<3;i++){
    c.beginPath();
    for(let x=0;x<=VIEW.w+6;x+=6){
      const amplitude={rain:1.7,fog:.72,storm:3.8}[g.surface?.weather]??1;
      const y=line+wave(x+cam.x+i*4,time)*amplitude+i*3.6;
      if(x===0)c.moveTo(x,y);else c.lineTo(x,y);
    }
    c.strokeStyle=i===0?'#edfff4':'#80f8ec';c.lineWidth=i===0?2.25:1;
    c.globalAlpha=i===0?.87:.35-i*.08;c.stroke();
  }
  c.restore();
}

export function oceanPortals(c,g,cam,time,art,doors){
  const target=g.doorTarget;
  for(const door of g.activePortals){
    const x=door.x,y=door.y;
    if(!cam.visible(x,y,185))continue;
    if(g.boss?.duel){
      const exit=door.kind==='exit',light=exit?'#b5ffcb':'#badfdd';
      c.save();c.translate(x,y);c.globalAlpha=target===door?1:exit?.85:.40;
      c.strokeStyle=light;c.lineWidth=3;c.beginPath();c.ellipse(0,0,29,45,0,0,TAU);c.stroke();
      c.fillStyle=light;c.font='bold 20px '+UI;c.textAlign='center';c.fillText(target===door?(c.canvas.hudViewport?.touch?'点':'E'):exit?'→':'←',0,7);c.restore();continue;
    }
    const boss=door.kind==='boss'&&g.region>=g.progress.clears;
    const chartDoor=door.kind==='boss'&&g.scene.chart!=null;
    const light=chartDoor?['#75f0d0','#a4d7ff','#e2a5ff','#ff9264','#ffdc8c'][g.region]:boss?'#56f1d9':door.kind==='retreat'?'#628eb0':'#a0fff2';
    const stone=art.structures.get(boss?'cavern':'bridge');
    const halo=c.createRadialGradient(x,y,20,x,y,167);
    halo.addColorStop(0,light+'69');halo.addColorStop(.52,light+'24');halo.addColorStop(1,light+'00');
    c.save();c.fillStyle=halo;c.fillRect(x-167,y-167,334,334);
    c.fillStyle='#102138';c.beginPath();c.ellipse(x,y,79,103,0,0,TAU);c.fill();
    if(chartDoor)c.drawImage(doors,g.region*288,0,288,278,x-142,y-131,284,274);
    else paintSprite(c,stone,x,y-9,295,295*stone.h/stone.w);
    c.strokeStyle=light;c.globalAlpha=.57+Math.sin(time*3.4)*.14;c.lineWidth=2;
    c.beginPath();if(!chartDoor){c.ellipse(x,y,54,79,0,0,TAU);c.stroke();}
    for(let i=0;i<13;i++){
      const angle=i*2.4+time*.48,orbit=30+i%4*7;
      c.fillStyle=light;c.beginPath();c.arc(x+Math.cos(angle)*orbit,y+Math.sin(angle)*(orbit+24),1.1+i%3*.55,0,TAU);c.fill();
    }
    if(target===door&&!g.transit){
      c.globalAlpha=1;c.fillStyle='#081c29';c.beginPath();c.roundRect(x-25,y+94,50,29,7);c.fill();
      c.fillStyle='#d8fff7';c.font='bold 13px '+UI;c.textAlign='center';c.fillText(c.canvas.hudViewport?.touch?'点按进入':'E  进',x,y+113);
    }
    c.restore();
  }
}

function drawThreatArrows(c,g,cam){
  const threats=g.habitat?.threats;
  if(!cam||!threats?.length||g.boss)return;
  const pad=28,shown=new Set();
  for(const f of threats){
    if(f.dead||shown.size>=4)continue;
    const sx=cam.screenX(f.x),sy=cam.screenY(f.y);
    if(sx>pad&&sx<VIEW.w-pad&&sy>pad&&sy<VIEW.h-pad)continue;
    shown.add(f.id);
    const cx=VIEW.w/2,cy=VIEW.h/2,ang=Math.atan2(sy-cy,sx-cx);
    const cos=Math.cos(ang),sin=Math.sin(ang);
    const tx=cos?((cos>0?VIEW.w-pad:pad)-cx)/cos:Infinity;
    const ty=sin?((sin>0?VIEW.h-pad:pad)-cy)/sin:Infinity;
    const dist=Math.min(Math.abs(tx),Math.abs(ty));
    const ax=cx+cos*dist,ay=cy+sin*dist;
    const pulse=.65+.35*Math.sin(g.time*14);
    c.save();c.translate(ax,ay);c.rotate(ang);c.globalAlpha=pulse;
    c.fillStyle=f.spec.guild==='giant'?'#ff4455':'#ff7a6b';
    c.strokeStyle='#1b0810';c.lineWidth=2;
    c.beginPath();c.moveTo(12,0);c.lineTo(-8,-8);c.lineTo(-4,0);c.lineTo(-8,8);c.closePath();
    c.fill();c.stroke();c.restore();
  }
}

function roomBearing(c,g,cam){
  const b=g.boss,d=b?.duel;
  if(!d||b.down&&b.defeatTimer>0)return;
  const target=b.down?g.activePortals[0]:b;
  if(!target)return;
  const sx=cam.screenX(target.x),sy=cam.screenY(target.y);
  if(sx>22&&sx<VIEW.w-22&&sy>22&&sy<VIEW.h-22)return;
  let aim=target;
  if(!b.down&&d.trail&&(d.travel||d.waiting)){
    // Indicate the next bend the swimmer can take, including U-shaped routes.
    const route=d.trail,end=d.travel?Math.min(route.length-1,d.travel.index+1):route.length-1;
    let closest=Infinity;
    for(let i=1;i<=end;i++){
      const a=route[i-1],z=route[i],dx=z.x-a.x,dy=z.y-a.y;
      const t=Math.max(0,Math.min(1,((g.player.x-a.x)*dx+(g.player.y-a.y)*dy)/(dx*dx+dy*dy||1)));
      const dist=Math.hypot(a.x+t*dx-g.player.x,a.y+t*dy-g.player.y);
      if(dist<=closest){
        closest=dist;aim=Math.hypot(z.x-g.player.x,z.y-g.player.y)<100&&i<end?route[i+1]:z;
      }
    }
  }
  const angle=Math.atan2(aim.y-g.player.y,aim.x-g.player.x);
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const edge=Math.min((VIEW.w/2-32)/Math.max(.001,Math.abs(dx)),(VIEW.h/2-84)/Math.max(.001,Math.abs(dy)));
  c.save();c.translate(VIEW.w/2+dx*edge,VIEW.h/2+dy*edge);c.rotate(angle);
  c.fillStyle='#0a1c29df';c.strokeStyle=b.down?'#98e7be':d.accent;c.lineWidth=1.8;
  c.beginPath();c.moveTo(12,0);c.lineTo(-4,-7);c.lineTo(-1,0);c.lineTo(-4,7);c.closePath();c.fill();c.stroke();c.restore();
}
export function expeditionHUD(c,g,cam,heroBounds){
  c.save();drawThreatArrows(c,g,cam);c.restore();
  g.hudTaskHotspot=drawExpeditionHUD(c,g,cam,heroBounds);
  if(cam)roomBearing(c,g,cam);
}

export function portalTransition(c,g,video){
  if(!g.transit)return;
  const progress=g.transit.time/g.transit.duration;
  if(g.transit.movie&&drawMovie(c,video,progress))return;
  const alpha=Math.sin(progress*Math.PI);
  c.save();c.globalAlpha=alpha;c.fillStyle='#071722';c.fillRect(0,0,VIEW.w,VIEW.h);
  const glow=c.createRadialGradient(VIEW.w/2,VIEW.h/2,4,VIEW.w/2,VIEW.h/2,165+progress*70);
  glow.addColorStop(0,'#267e8e');glow.addColorStop(1,'#07172200');c.fillStyle=glow;c.fillRect(0,0,VIEW.w,VIEW.h);
  c.strokeStyle='#a2fff0';c.lineWidth=2;const r=28+62*progress;
  c.beginPath();c.ellipse(VIEW.w/2,VIEW.h/2,r*.64,r,0,0,TAU);c.stroke();
  c.restore();
}

export function drawMovie(c,video,progress){
  if(!video||video.readyState<2||progress<0||progress>1)return false;
  c.save();c.globalAlpha=clamp(Math.min(progress,1-progress)*9);
  const scale=Math.max(VIEW.w/video.videoWidth,VIEW.h/video.videoHeight);
  const width=video.videoWidth*scale,height=video.videoHeight*scale;
  c.drawImage(video,(VIEW.w-width)/2,(VIEW.h-height)/2,width,height);c.restore();
  return true;
}

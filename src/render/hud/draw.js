import { VIEW } from '../../data/render.js';
import { bossBar } from '../../data/duel-beats.js';
import { floorAt } from '../../sim/terrain.js';
import { hudLayout,compassTarget } from './layout.js';
import { icon,nineSlice } from './skin.js';

const tau=Math.PI*2;
const family='"Microsoft YaHei UI",sans-serif';
const gold='#ffd66b',pearl='#f0fff7',ink='#102f39';
const compassCache=new WeakMap();
function text(c,str,x,y,size=12,color=pearl,align='left',max){
  c.font='bold '+size+'px '+family;c.textAlign=align;c.textBaseline='middle';c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#071d2bea';c.fillStyle=color;
  if(max){c.strokeText(str,x,y,max);c.fillText(str,x,y,max);}else{c.strokeText(str,x,y);c.fillText(str,x,y);}
}
function line(c,x,y,xx,yy,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke();
}
function cut(c,x,y,w,h){
  const d=Math.min(8,h/3);
  c.beginPath();c.moveTo(x+d,y);c.lineTo(x+w-d*1.4,y+.4);c.lineTo(x+w,y+h*.48);c.lineTo(x+w-d,y+h);
  c.lineTo(x+d,y+h-.4);c.lineTo(x,y+h*.53);c.closePath();
}
function bar(c,l){
  const {bar:b,colors}=l,x=b.x+b.shake,y=b.y;
  c.save();c.translate(x,y);cut(c,0,0,b.w,b.h);c.fillStyle=ink;c.fill();c.save();c.clip();
  const gh=c.createLinearGradient(0,0,0,b.h);gh.addColorStop(0,'#339f96');gh.addColorStop(.5,colors.food);gh.addColorStop(1,'#407f87');
  c.fillStyle=gh;c.fillRect(0,0,b.w*b.food,b.h);
  const loss=(1-b.hp)*b.w*.5;c.fillStyle=colors.health;c.fillRect(0,0,loss,b.h);c.fillRect(b.w-loss,0,loss,b.h);
  c.restore();
  c.strokeStyle=l.danger>.1?colors.danger:colors.tint;c.lineWidth=2;c.stroke();
  c.save();c.globalAlpha=.45;icon(c,'shell',-1,-2,b.w+2,b.h+4);c.restore();
  line(c,8,b.h-2,8+(b.w-16)*b.charge,b.h-2,colors.frenzy,2.5);
  text(c,'饱食 '+Math.ceil(b.food*100)+'   ♥ '+Math.ceil(b.hp*100),b.w/2,b.h/2,12,pearl,'center');
  text(c,b.frenzy?'狂吃中':'狂吃 '+Math.floor(b.charge*100)+'%',3,-9,12,gold);
  c.restore();
}
function abilityRings(c,l,g){
  for(const r of l.rings){
    c.save();c.translate(r.x,r.y);c.beginPath();c.arc(0,0,r.r,0,tau);c.fillStyle='#173944df';c.fill();
    c.beginPath();c.arc(0,0,r.r+1.8,0,tau);c.strokeStyle=l.colors.tint;c.lineWidth=1.5;c.stroke();
    c.save();c.globalAlpha=.62;icon(c,'ring',-r.r,-r.r,2*r.r);c.restore();
    c.strokeStyle=r.color;c.lineWidth=3;
    if(r.ready){c.shadowColor=r.color;c.shadowBlur=2+(1+Math.sin(g.time*tau))*2;}
    c.beginPath();c.arc(0,0,r.r,-Math.PI*.5,-Math.PI*.5+tau*r.fill);c.stroke();c.shadowBlur=0;
    const sz=r.r*1.32;
    if(!icon(c,['bite','dash','song','skill'][r.index],-sz/2,-sz/2,sz))text(c,r.label,0,0,12,r.color,'center');
    if(r.index===2)for(let i=0;i<4;i++){
      const a=Math.PI*(1.19+i*.2);c.fillStyle=i===Math.floor(l.beat*4)?'#f9eaff':'#706784';
      c.beginPath();c.arc(Math.cos(a)*(r.r+4),Math.sin(a)*(r.r+4),1.7,0,tau);c.fill();
    }
    if(!l.compact)text(c,r.label,0,-r.r-10,12,r.color,'center');
    c.restore();
  }
}
function depthRuler(c,l){
  const d=l.depth,x=d.x,y=d.top;line(c,x,y,x,y+d.h,'#183f4d',6);
  const [a,b]=d.danger;line(c,x,y+a*d.h,x,y+b*d.h,'#8e474d',6);
  for(let i=0;i<=10;i++){const py=y+i*d.h/10;line(c,x-(i%5===0?9:4),py,x+2,py,'#dbf8e4');}
  const here=y+d.at*d.h;line(c,x-10,here,x+4,here,'#b4fff1',2.6);icon(c,'needle',x-5,here-7,9,14);
  text(c,d.n+' m',x-15,here,12,pearl,'right');
}
function compass(c,l){
  const to=l.compass;if(!to||to.alpha<=0)return;
  const x=l.w/2,y=l.compact?34:51;c.save();c.globalAlpha=to.alpha;
  c.translate(x-(l.compact?18:50),y);c.save();c.rotate(to.angle);
  c.fillStyle='#f2d994';c.strokeStyle=ink;c.lineWidth=1.5;c.beginPath();c.moveTo(7,0);c.lineTo(-4,-4);c.lineTo(-2,0);c.lineTo(-4,4);c.closePath();c.fill();c.stroke();c.restore();
  text(c,l.compact?to.label:to.label+'  '+Math.round(to.distance/10)+' m',12,0,12,'#d4eee5','left',l.compact?46:150);c.restore();
}
function tideChart(c,g,x,y,w,h){
  const {scene,p}= {scene:g.scene,p:g.player},water=scene.waterline??0;
  const px=n=>x+w*n/scene.width,py=n=>y+h*Math.max(0,(n-water)/(scene.height-water||1));
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.fillStyle='#2b646b';c.fillRect(x,y,w,h);
  c.beginPath();c.moveTo(x,y+h);
  for(let i=0;i<=40;i++){const xx=scene.width*i/40;c.lineTo(px(xx),py(scene.floor?floorAt(xx,scene):scene.height*.91));}
  c.lineTo(x+w,y+h);c.closePath();c.fillStyle='#142c38';c.fill();c.strokeStyle='#849e8b';c.lineWidth=1.4;c.stroke();
  for(const m of g.biome?.landmarks??scene.chartLandmarks??[]){c.fillStyle='#9cd6ca';c.fillRect(px(m.x)-1,py(m.y)-1,3,3);}
  if(scene.gate){const {x:gx,y:gy}=scene.gate;iconDot(c,px(gx),py(gy),3.5,gold);}
  iconDot(c,px(p.x),py(p.y),3.6,'#fff7ed');c.restore();
}
function iconDot(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();c.strokeStyle='#183229';c.lineWidth=1;c.stroke();}
function tasks(c,l,g){
  const t=l.task,done=g.completedMissions?.length??0;
  if(!t.missions.length)return;
  cut(c,t.x,t.y,t.w,t.h);c.fillStyle='#14323bdc';c.fill();c.strokeStyle='#9bc1af';c.lineWidth=.8;c.stroke();
  text(c,'本海目标 '+t.done+'/'+t.total+(t.expanded?' ▴':' ▾'),t.x+t.w*.5,t.y+9,12,pearl,'center',t.w-5);
  if(!t.expanded){
    if(g.missionPopup&&g.time<g.missionPopup.until){
      const left=g.missionPopup.until-g.time;
      c.save();c.globalAlpha=Math.min(1,left*5,(2-left)*6);
      text(c,'✓ '+g.missionPopup.title,t.x+t.w-(1-c.globalAlpha)*16,t.y+32,12,gold,'right',l.compact?150:240);c.restore();
    }
    return;
  }
  const {x,y,w,h}=t.card;cut(c,x,y,w,h);c.fillStyle='#0b2b36f4';c.fill();c.strokeStyle='#c9ca99';c.stroke();
  c.save();c.globalAlpha=.12;nineSlice(c,'paper',x,y,w,h);c.restore();
  text(c,'航海图',x+12,y+15,14);text(c,'● 所在地  ◆ 首领门',x+w-10,y+15,12,gold,'right');
  const mapH=Math.min(85,Math.max(29,h-115));tideChart(c,g,x+12,y+29,w-24,mapH);
  const listY=y+mapH+42;
  for(const [i,m] of t.missions.entries()){
    text(c,m.title,x+14,listY+i*18,12,pearl,'left',w-93);
    text(c,Math.min(m.target,g.missionValue(m))+'/'+m.target,x+w-13,listY+i*18,12,gold,'right');
  }
  if(h>=198)text(c,'已完成 '+done+' 项',x+14,y+h-16,12,'#add6ca');
}
function boss(c,l,b){
  const d=b.duel;if(!d)return;
  const info=bossBar(d),w=Math.min(l.w*(l.compact?.44:.37),395),x=(l.w-w)/2,y=l.compact?12:18;
  const gap=4,sw=(w-gap*2)/3,ratio=b.hp/b.maxHp;
  for(let i=0;i<3;i++){const here=x+i*(sw+gap);cut(c,here,y,sw,8);c.fillStyle='#502b35';c.fill();c.save();c.clip();c.fillStyle='#ff998b';c.fillRect(here,y,sw*Math.max(0,Math.min(1,ratio*3-i)),8);c.restore();}
  if(d.travel||d.waiting){
    text(c,d.travel?'首领转移中':'追上首领',l.w/2,y+23,13,gold,'center',w);return;
  }
  if(info.beat==='charge'||info.beat==='tell'){
    for(let i=0;i<12;i++){const xx=x+w*(i+.5)/12;line(c,xx,y+9,xx,y+12,i/12<=info.progress?gold:'#49616a',2);}
  }
  const label=info.phaseRemaining>0?info.phaseLabel:info.name||'换位';
  text(c,label+(info.remaining>0?'  '+info.remaining.toFixed(1)+'s':''),l.w/2,y+23,13,gold,'center',w);
  text(c,d.tipT>0?d.tip:info.guide,l.w/2,y+40,12,pearl,'center',l.w*.61);
}
export function drawExpeditionHUD(c,g,cam,heroBounds){
  const {w=VIEW.w,h=VIEW.h,touch=false}=c.canvas.hudViewport??{};
  let scan=compassCache.get(g);
  if(!scan||scan.scene!==g.scene||g.time-scan.time>.2||scan.time>g.time){
    scan={scene:g.scene,time:g.time,target:compassTarget(g)};compassCache.set(g,scan);
  }
  const l=hudLayout(g,{w,h,touch,cam,target:scan.target,heroBounds});
  c.save();c.scale(VIEW.w/w,VIEW.h/h);
  if(l.vignette>0){const shade=c.createRadialGradient(w/2,h/2,h*.21,w/2,h/2,Math.hypot(w,h)*.51);
    shade.addColorStop(0,'#49001300');shade.addColorStop(1,'#ab1837');c.save();c.globalAlpha=l.vignette;c.fillStyle=shade;c.fillRect(0,0,w,h);c.restore();}
  const score=Math.floor(g.stats.score??0),m=l.margin;
  text(c,'◆ '+score.toLocaleString('en-US'),m,l.compact?13:24,l.compact?15:23,gold);
  text(c,'最高 '+Math.max(score,g.progress?.bestScore??0).toLocaleString('en-US'),m,l.compact?30:47,12,'#c3ded5');
  if(!g.boss){
    const area=l.title.text+(l.title.location&&!l.compact?' · '+l.title.location:'');
    text(c,area,w/2,l.title.y,l.compact?13:17,l.colors.tint,'center',w*.42);
    if(l.title.intro&&l.title.age>.03){
      const u=l.title.age/1.2;c.save();c.globalAlpha=Math.min(1,u*6,(1-u)*4);
      text(c,l.title.text+(l.title.location?' · '+l.title.location:''),w/2,h*.33+12*(1-u),l.compact?19:32,pearl,'center',w*.72);c.restore();
    }
    compass(c,l);
    const bio=g.biome,training=g.tutorial?.message;
    if(!l.task.expanded&&!(g.missionPopup?.until>g.time)){
      const tip=training||(bio?.tipUntil>g.time?bio.tip:bio?.landmarkUntil>g.time&&!l.title.intro?bio.landmarkTitle:'');
      if(tip)text(c,tip,w/2,l.compact?51:75,12,l.colors.tint,'center',w*(l.compact?.62:.54));
    }
  }else boss(c,l,g.boss);
  bar(c,l);abilityRings(c,l,g);
  if(l.airborne&&l.surface){
    const s=l.surface;
    text(c,'离水 '+Math.round(s.height??0)+'m · '+(s.airTime??0).toFixed(1)+'s',w-m,h*.43,12,pearl,'right');
    text(c,(s.weather??'')+'  氧 '+Math.round(s.oxygen??100)+'%',w-m,h*.43+17,12,'#9de4dd','right');
    text(c,(s.bearing<0?'← ':'')+(s.target??'')+(s.bearing>0?' →':''),w-m,h*.43+34,12,gold,'right');
  }else if(g.scene.openWater)depthRuler(c,l);
  if(l.coastNotice&&!l.task.expanded)text(c,l.coastNotice,w/2,h*(l.compact?.33:.24),12,gold,'center',w*.68);
  if(l.lowOxygen!==null){
    text(c,'↑ 上浮换气 · 氧 '+l.lowOxygen+'%',w-m,l.depth.top-17,12,l.lowOxygen<=10?'#ff9587':gold,'right');
  }
  if(l.combo.visible){
    const k=l.combo;c.save();c.translate(k.x,k.y);c.scale(k.scale,k.scale);c.globalAlpha=k.alpha;
    c.beginPath();c.roundRect(-k.w/2,-k.h/2,k.w,k.h,6);c.fillStyle='rgba(5,25,34,.42)';c.fill();
    text(c,'×'+k.n,0,-8,k.size,k.n>=24?'#ff8872':k.n>=10?gold:pearl,'center',k.w-10);
    text(c,'连击',0,k.h/2-11,12,'#b9e4dc','center');c.restore();
  }
  if(!g.boss)tasks(c,l,g);
  c.restore();return l.task;
}

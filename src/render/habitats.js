import { P, mix } from './palette.js';
import { ellipse } from './sprites.js';
import { paintSprite } from './habitat-art.js';
import { describeSolid } from './terrain-art.js';
import { floorAt } from '../sim/terrain.js';
import { canEatWild } from '../sim/systems/habitats.js';
import { frenzyActive } from '../sim/systems/frenzy.js';
import { chewRing, mealScale } from './frenzy.js';
import { drawWildPose, drawPreyHealth } from './wild-animation.js';
import { ChartDressing } from './chart-dressing.js';

const TAU=Math.PI*2;
const sway=(n)=>{const x=Math.sin(n*91.713)*43758.5453;return x-Math.floor(x);};
import { wildStretch } from '../data/wild-body.js';
const worldVariation={garden:110,kelp:215,cavern:140,wreck:155,trench:142,bridge:135};

import {wildlifeVisible} from '../sim/systems/darkness.js';
export class HabitatView {
 constructor(art){this.art=art;this.plans=new WeakMap();this.chartLife=new WeakMap();this.dressing=new ChartDressing(art);}
 plan(scene){
  let plan=this.plans.get(scene);if(plan)return plan;
  const solidEdges=scene.habitats?.length
   ?scene.solids.filter(s=>s.points&&!s.painted).flatMap((s,i)=>describeSolid(s,i).edges.filter(e=>e.ny>.62&&e.length>155))
   :[];
  plan=scene.habitats?.map((site,index)=>{
   const {tint,terrain}=site;
   const floraType=scene.theme==='sanctuary'&&terrain==='trench'?'bridge':terrain;
   const flora=this.art.flora.get(floraType),landmark=this.art.structures.get(terrain);
   const features=Array.from({length:17},(_,i)=>{
    const seed=(index+1)*523+i*131;
    const height=48+sway(seed+1)*worldVariation[terrain];
    return {x:site.x+(i-8)*138+(sway(seed)-.5)*80,y:site.y+155+sway(seed+2)*140,
      height,width:height*flora.w/flora.h,phase:sway(seed+4)*TAU,flip:i%2?-1:1,
      opacity:.18+sway(seed+5)*.31};
   });
   const ledges=[];
   const plant=(x,y,seed,angle)=>{
    if(x<site.from||x>=site.to||y<site.entryY-105)return;
    const height=48+sway(seed)*Math.min(120,worldVariation[terrain]*.68);
    ledges.push({x,y,height,width:height*flora.w/flora.h,angle,
      opacity:.62+sway(seed+13)*.21,flip:sway(seed+31)>.5?1:-1});
   };
   for(let i=-5;i<=5;i++){
    const seed=index*617+i*137,x=site.x+i*233+(sway(seed)-.5)*105;
    const slope=Math.atan2(floorAt(x+28,scene)-floorAt(x-28,scene),56);
    plant(x,floorAt(x,scene)+14,seed,slope*.58);
   }
   for(const {a,b,length} of solidEdges){
    const midpoint=(a.x+b.x)/2;
    if(midpoint<site.from||midpoint>=site.to)continue;
    const seed=Math.round(a.x*13+a.y*7);
    const count=Math.min(4,Math.ceil(length/320));
    const angle=Math.atan2(b.y-a.y,Math.abs(b.x-a.x))*Math.sign(b.x-a.x)*.58;
    for(let i=0;i<count;i++){
     const t=(i+.25+sway(seed+i)*.5)/count;
     plant(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t+13,seed+i*733,angle);
    }
   }
   return {site,features,ledges,flora,landmark,far:mix(tint.base,P.ink,.37),middle:mix(tint.mid,tint.base,.61)};
  })??[];
  this.plans.set(scene,plan);return plan;
 }
 behind(c,g,cam,time,reduced=false){
  this.dressing.draw(c,g.scene,cam,reduced?0:time);
  for(const p of g.scene.outcrops??[]){
   if(!cam.visible(p.x+p.w/2,p.y+p.h/2,Math.max(p.w,p.h)/2))continue;
   c.drawImage(this.art.outcrops[g.region],p.sx,0,p.sw,p.sh,p.x,p.y,p.w,p.h);
  }
  for(const site of g.scene.interiors??[]){
   if(site.chartRoom||!cam.visible(site.x,site.y,site.width?site.width/2:600))continue;
   if(site.prop){
    const visual=this.art.jade.get(site.prop);
    paintSprite(c,visual,site.x,site.y+site.artY,site.width,site.height);
    if(site.prop==='vents')this.ventPlumes(c,site,time);
    continue;
   }
   const art=this.art.structures.get(site.material);
   const mist=c.createRadialGradient(site.x,site.y,24,site.x,site.y,490);
   mist.addColorStop(0,g.level.palette.hi+'42');mist.addColorStop(1,g.level.palette.hi+'00');
   c.save();c.globalAlpha=g.scene.waterTones ? .25 : .46;paintSprite(c,art,site.x,site.y-35,1070,590);
   c.globalAlpha=1;c.fillStyle=mist;c.fillRect(site.x-490,site.y-490,980,980);
   c.fillStyle=g.level.palette.hi;
   for(let i=0;i<13;i++){
    const x=site.x-392+i*63,y=site.y+Math.sin(i*4.3+time*.8)*39;
    c.globalAlpha=.24+.24*Math.sin(time*1.7+i)**2;
    c.beginPath();c.arc(x,y,i%3+1.1,0,TAU);c.fill();
   }
   c.restore();
  }
  for(const p of this.plan(g.scene)){
   const s=p.site;
   if(!cam.visible(s.x,s.y,1600))continue;
   const span=s.to-s.from;
   c.save();
   if(!g.scene.openWater){
    c.globalAlpha=.44;c.fillStyle=p.far;
    c.beginPath();c.moveTo(s.from,s.entryY+290);
    c.bezierCurveTo(s.from+span*.17,s.entryY-265,s.x+span*.08,s.entryY+190,s.to,s.entryY-48);
    c.lineTo(s.to,g.scene.height+20);c.lineTo(s.from,g.scene.height+20);c.closePath();c.fill();
    c.globalAlpha=.25;c.fillStyle=p.middle;c.beginPath();c.moveTo(s.from,s.y+420);
    c.quadraticCurveTo(s.from+span*.18,s.y+96,s.x-280,s.y+360);
    c.quadraticCurveTo(s.x+620,s.y+126,s.to,s.y+580);
    c.lineTo(s.to,g.scene.height);c.lineTo(s.from,g.scene.height);c.closePath();c.fill();
   }

   // Large silhouettes are painted behind collision contours. The near
   // and far plants share the atlas but keep their own tint and motion.
   const width=s.terrain==='bridge'||s.terrain==='wreck'?760:640,height=width*p.landmark.h/p.landmark.w;
   const parallaxX=(cam.x-s.x)*.13,parallaxY=(cam.y-s.y)*.07;
   if(!g.scene.waterTones){
    c.globalAlpha=.34;
    paintSprite(c,p.landmark,s.x-205+parallaxX,s.y+265+parallaxY,width,height,true);
    c.globalAlpha=.13;
    paintSprite(c,p.landmark,s.x+790+parallaxX,s.y+160+parallaxY,width*.68,height*.68,true);
   }
   for(const f of g.scene.chart!=null?[]:p.features){
    if(!cam.visible(f.x,f.y-f.height*.5,f.height))continue;
    c.save();c.globalAlpha=f.opacity;c.translate(f.x,f.y);c.scale(f.flip,1);
    const bend=Math.sin(time*.83+f.phase)*(s.terrain==='kelp'?.095:.044);
    c.rotate(bend);
    paintSprite(c,p.flora,0,0,f.width,f.height,true);
    c.restore();
   }
   c.restore();
  }
 }
 ventPlumes(c,site,time){
  c.save();
  const stacks=[[-.33,-.33],[-.019,-.55],[.365,-.29]];
  for(let i=0;i<stacks.length;i++){
   const [fx,fy]=stacks[i],x=site.x+site.width*fx,base=site.y+site.height*fy;
   for(let j=0;j<9;j++){
    const progress=(time*.31+j*.127+i*.28)%1,r=9+progress*28;
    const ox=x+progress*progress*103+Math.sin(progress*8+j*1.2)*r*.58,y=base-progress*255;
    const mist=c.createRadialGradient(ox,y,0,ox,y,r);
    mist.addColorStop(0,progress<.28?'#ff9f5d9c':'#88687778');mist.addColorStop(1,'#894b4a00');
    c.globalAlpha=.8*(1-progress);c.fillStyle=mist;c.fillRect(ox-r,y-r,r*2,r*2);
   }
  }
  c.restore();
 }
 chartGrowth(scene){
  if(this.chartLife.has(scene))return this.chartLife.get(scene);
  const growth=[];
  function attach(x,y,normal,i){
   const seed=sway(i+scene.chart*939),height=(normal>0?84:63)+seed*(normal>0?174:118);
   growth.push({x,y:normal>0?y+11:y-10,h:height,w:height*292/248,top:normal>0,flip:seed<.5?-1:1,phase:seed*TAU});
  }
  for(const [n,solid] of scene.solids.entries()){
   if(solid.painted)continue;
   const outline=describeSolid(solid,n);
   for(const [j,edge] of outline.edges.entries()){
    if(solid.landmarkId&&edge.ny>0)continue;
    if(Math.abs(edge.ny)<.48||edge.length<390)continue;
    const count=Math.floor(edge.length/(620+230*sway(j+n)));
    for(let k=0;k<count;k++){
     const seed=n*500+j*39+k*3, f=(k+.22+.54*sway(seed))/count;
     attach(edge.a.x+(edge.b.x-edge.a.x)*f,edge.a.y+(edge.b.y-edge.a.y)*f,edge.ny,seed);
    }
   }
  }
  for(let x=270,i=0;x<scene.width;x+=510+sway(i+13)*370,i++)attach(x,floorAt(x,scene),1,14001+i);
  this.chartLife.set(scene,growth);return growth;
 }
 edges(c,g,cam,time){
  if(g.scene.chart!=null){
   const region=g.scene.chart,art=this.art.ledgeLife;
   for(const p of this.chartGrowth(g.scene)){
    if(!cam.visible(p.x,p.y,p.h+24))continue;
    c.save();c.translate(p.x,p.y);c.scale(p.flip,1);
    if(!p.top&&(region===0||region===1||region===4))c.rotate(Math.sin(time*.92+p.phase)*.032);
    c.drawImage(art,region*292,p.top?0:248,292,248,-p.w/2,p.top?-p.h:0,p.w,p.h);
    c.restore();
   }
  }
  for(const {site,flora,ledges} of this.plan(g.scene)){
   for(const p of ledges){
    if(!cam.visible(p.x,p.y-p.height*.5,p.height))continue;
    c.save();c.translate(p.x,p.y);c.globalAlpha=p.opacity;
    const bend=site.terrain==='kelp'?Math.sin(time*.84+p.x)*.045:0;
    c.rotate(p.angle+bend);c.scale(p.flip,1);
    paintSprite(c,flora,0,0,p.width,p.height,true);
    c.restore();
   }
  }
 }
 foreground(c,g,cam,time,alpha){
  const env=g.habitat;if(!env?.units.length)return;
  for(const f of env.units){
   if(f.dead||!cam.visible(f.x,f.y,f.r*2)||!wildlifeVisible(g,f))continue;
   const key=f.spec.artKey??f.key;
   const large=f.r>95?this.art.giants.get(key):null;
   const gold=Boolean(f.golden)||(frenzyActive(g)&&(Boolean(f.frenzyMeal)||canEatWild(g.player,f,true)));
   drawWild(c,f,g.scene.openWater?g.time:time,alpha,large??this.art.wildlife.get(key),gold);
  }
  for(const r of env.remains){
   if(!cam.visible(r.x,r.y,45))continue;
   c.save();
   if(r.edible){
    const glow=c.createRadialGradient(r.x,r.y,2,r.x,r.y,r.r*1.65);
    glow.addColorStop(0,'#ffe78acc');glow.addColorStop(1,'#ffd25e00');
    c.globalAlpha=Math.min(1,r.t*.65)*(.78+.22*Math.sin(time*7+r.x));
    c.fillStyle=glow;c.beginPath();c.arc(r.x,r.y,r.r*1.65,0,TAU);c.fill();
    ellipse(c,r.x,r.y,r.r*.72,r.r*.52,'#ffcf7c','#fff8dc');
   }else{
    c.globalAlpha=Math.min(1,r.t*.58);
    for(let i=0;i<6;i++){const a=i*2.4+time*.5,rad=r.r*.7+i;
     ellipse(c,r.x+Math.cos(a)*rad,r.y+Math.sin(a)*rad-(3-r.t)*7,2.2,1.6,r.color,null);}
   }
   c.restore();
  }
  for(const ink of env.ink){
   if(!cam.visible(ink.x,ink.y,82))continue;
   c.save();c.globalAlpha=.52*ink.t/2.2;
   for(let i=0;i<5;i++){const angle=i/5*TAU,r=(2.2-ink.t)*20,x=ink.x+Math.cos(angle)*r,y=ink.y+Math.sin(angle)*r*.72;
    ellipse(c,x,y,25+r*.3,15+r*.25,P.ink,null);}
   c.restore();
  }
 }
}

function drawWild(c,f,time,alpha,art,gold){
 const s=f.spec,r=f.r,a=f.phase+time*4;
 const x=f.prevX+(f.x-f.prevX)*alpha,y=f.prevY+(f.y-f.prevY)*alpha;
 c.save();c.translate(x,y);
 if(f.golden){
  const halo=c.createRadialGradient(0,0,r*.25,0,0,r*1.8);
  halo.addColorStop(0,'#ffe57f7a');halo.addColorStop(1,'#ffd24d00');
  c.fillStyle=halo;c.beginPath();c.arc(0,0,r*1.8,0,TAU);c.fill();
 }
 if(f.charmed>0){
  c.save();c.strokeStyle='#88ffe6';c.lineWidth=1.8;c.globalAlpha=.75+.2*Math.sin(time*8+f.phase);
  c.beginPath();c.arc(0,0,r+6,0,TAU);c.stroke();c.restore();
 }
 if(gold)chewRing(c,f,0,0);
 if(f.mode==='tell'){
  c.save();c.strokeStyle=P.fear;c.lineWidth=2.2;c.setLineDash([7,6]);c.globalAlpha=.92;
  c.beginPath();c.moveTo(0,0);c.lineTo(f.tellX-x,f.tellY-y);c.stroke();c.restore();
 }
 if(art){
  const max=r*wildStretch(s.form), scale=max*mealScale(f)/Math.max(art.w,art.h);
  if(s.damage)drawWildPose(c,f,art,art.w*scale,art.h*scale,time,gold);
  else{
   const pulse=Math.sin(a),angle=Math.max(-.32,Math.min(.32,f.vy/165));
   c.save();c.rotate(angle*f.dir+pulse*.045);c.scale(f.dir*(1+pulse*.036),1-pulse*.025);
   paintSprite(c,art,0,0,art.w*scale,art.h*scale,false,gold);c.restore();
  }
 }
 drawPreyHealth(c,f,time,true);
 c.restore();
}

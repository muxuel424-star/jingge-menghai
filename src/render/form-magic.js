import { FORMS } from '../data/forms.js';
import { cell } from './animation.js';
import combatURL from '../../assets/side/atlas-form-vfx.webp';
import astralURL from '../../assets/side/atlas-astral-vfx.webp';

const TAU=Math.PI*2;
const clamp=n=>Math.min(1,Math.max(0,n));
const ease=n=>1-(1-clamp(n))**3;
const heading=dir=>Math.atan2(dir.y,dir.x);
const combatKeys=['blade','coral','prism','anchor','shield','shard'];
const cold=['#d4fbff','#8bdcff','#bb9bff'];
const warm=['#fff3cc','#ffc463','#fb6845'];
const rainbow=['#d2ffff','#63f4ec','#af9cff','#ff96d1'];
const stars=['#f3d7ff','#a689ff','#6ad6ff','#ff8bea'];

function cropTile(tile){
  const {width,height}=tile;
  const {data}=tile.getContext('2d').getImageData(0,0,width,height);
  let left=width,right=-1,top=height,bottom=-1;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    if(data[(y*width+x)*4+3]<22)continue;
    left=Math.min(x,left);right=Math.max(x,right);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(right<0)return tile;
  left=Math.max(0,left-3);top=Math.max(0,top-3);
  const w=Math.min(width,right+4)-left,h=Math.min(height,bottom+4)-top;
  const result=document.createElement('canvas');result.width=w;result.height=h;
  result.getContext('2d').drawImage(tile,left,top,w,h,0,0,w,h);
  return result;
}

export async function loadFormEffects(load){
  const [combat,astral]=await Promise.all([load(combatURL),load(astralURL)]);
  const art=Object.fromEntries(combatKeys.map((key,i)=>[key,cropTile(cell(combat,i,3,2))]));
  art.vortex=cell(astral,0,2,1);
  art.nova=cell(astral,1,2,1);
  return art;
}

function stamp(c,art,x,y,width,{height=width*art.height/art.width,rotation=0,alpha=1,anchor=.5,light=false}={}){
  if(width<=0||height<=0||alpha<=0)return;
  c.save();c.translate(x,y);c.rotate(rotation);
  c.globalAlpha*=clamp(alpha);
  if(light)c.globalCompositeOperation='screen';
  c.drawImage(art,-width*anchor,-height/2,width,height);
  c.restore();
}

function haze(c,x,y,radius,color,amount){
  if(radius<=0||amount<=0)return;
  const glow=c.createRadialGradient(x,y,0,x,y,radius);
  glow.addColorStop(0,color+'ae');glow.addColorStop(.42,color+'46');glow.addColorStop(1,color+'00');
  c.save();c.globalAlpha*=clamp(amount);c.fillStyle=glow;
  c.fillRect(x-radius,y-radius,radius*2,radius*2);c.restore();
}

function streak(c,x,y,angle,length,width,color,alpha){
  if(alpha<=0||length<=0)return;
  const dx=Math.cos(angle),dy=Math.sin(angle),tx=x-dx*length,ty=y-dy*length;
  const fade=c.createLinearGradient(tx,ty,x,y);
  fade.addColorStop(0,color+'00');fade.addColorStop(.68,color+'ad');fade.addColorStop(1,color);
  c.save();c.globalAlpha*=clamp(alpha);c.fillStyle=fade;c.beginPath();c.moveTo(tx,ty);
  c.lineTo(x-dy*width,y+dx*width);c.lineTo(x+dx*width*1.6,y+dy*width*1.6);
  c.lineTo(x+dy*width,y-dx*width);c.closePath();c.fill();c.restore();
}

function sparks(c,x,y,t,{colors=cold,count=12,reach=80,angle=0,arc=TAU,weight=1.8}={}){
  const progress=ease(t),alpha=(1-clamp(t))**1.26;
  for(let i=0;i<count;i++){
    const a=angle+arc*((i*.61803)%1-.5),speed=.35+(i*17%27)/36;
    const d=reach*speed*progress;
    streak(c,x+Math.cos(a)*d,y+Math.sin(a)*d,a,(9+i%6*4)*(1-progress*.67),weight,colors[i%colors.length],alpha);
  }
}

function slash(c,cast,time,art,reduced){
  const trail=cast.trail??[];
  const rotation=time*(reduced?10:19);
  for(let i=0;i<trail.length;i++){
    const point=trail[i],k=(i+1)/trail.length;
    if(i%2===0||k>.9)stamp(c,art.blade,point.x,point.y,34+k*46,{rotation:rotation-(trail.length-i)*.28,alpha:k**2*.32,light:true});
  }
  const prior=trail.at(-4);
  if(prior){
    const a=Math.atan2(cast.y-prior.y,cast.x-prior.x);
    streak(c,cast.x,cast.y,a,Math.hypot(cast.y-prior.y,cast.x-prior.x)+24,6,'#b8e6ff',.78);
  }
  haze(c,cast.x,cast.y,67,'#819dff',.75);
  stamp(c,art.blade,cast.x,cast.y,Math.max(84,96+Math.cos(rotation)*10),{rotation});
}

function coralCharge(c,cast,x,y,art,time,reduced){
  const charge=clamp(cast.age/FORMS.coral.skill.charge),power=ease(charge);
  c.translate(x,y);c.rotate(heading(cast.dir));
  const muzzle=34+charge*12;
  stamp(c,art.coral,muzzle,1,112+power*83,{anchor:.04,height:39+power*13,alpha:.13+power*.24,light:true});
  haze(c,muzzle,0,37+charge*45,'#ff6339',.81);
  const speed=reduced?.9:2.7,count=reduced?8:16;
  for(let i=0;i<count;i++){
    const k=(time*speed+i*.137)%1,theta=i*2.399,dist=(1-k)*(95+charge*34);
    const px=muzzle+Math.cos(theta)*dist,py=Math.sin(theta)*dist*.59;
    streak(c,px,py,Math.atan2(-py,muzzle-px),11+i%4*6,1.2+i%3*.46,warm[i%warm.length],(.3+power*.61)*Math.sin(k*Math.PI));
  }
  streak(c,muzzle+22,0,0,32+power*24,2+power*5,'#fff3bd',.45+power*.5);
}

function dashRibbon(c,art,x,y,angle,length,alpha){
  c.save();c.translate(x,y);c.rotate(angle);
  stamp(c,art.prism,-34,6,length,{anchor:.94,height:57+length*.11,alpha,light:true});
  streak(c,-28,1,0,length*.84,2.6,'#dbfbff',alpha*.82);
  streak(c,-54,22,-.04,length*.76,1.4,'#f4a0ff',alpha*.77);
  c.restore();
}

function prismTrail(c,cast,x,y,art){
  const start=cast.trail?.[0];
  if(!start)return;
  const chain=cast.phase==='chain';
  const tip=chain?cast.ribbonEnd:{x,y};
  if(!tip)return;
  const length=62+Math.min(270,Math.hypot(tip.x-start.x,tip.y-start.y));
  dashRibbon(c,art,tip.x,tip.y,heading(cast.dir),length,chain?1-clamp(cast.age/.28):1);
}

function anchorThrow(c,cast,x,y,art,time){
  const dx=cast.x-x,dy=cast.y-y,gap=Math.hypot(dx,dy),a=Math.atan2(dy,dx),taut=cast.phase==='reel';
  c.translate(x,y);c.rotate(a);
  for(let i=13;i<gap;i+=15){
    const dip=taut?1+Math.sin(i/gap*Math.PI)*2:Math.sin(i/gap*Math.PI)*Math.min(20,gap/20);
    const metal=c.createLinearGradient(i-4,dip-5,i+4,dip+5);
    metal.addColorStop(0,'#fff1ac');metal.addColorStop(.38,'#f5bc58');metal.addColorStop(.72,'#704422');metal.addColorStop(1,'#e9a754');
    c.strokeStyle=metal;c.lineWidth=2.7;
    c.beginPath();c.ellipse(i,dip,9,i%2?4.1:2.1,Math.sin(time*4+i)*.15,0,TAU);c.stroke();
  }
  haze(c,gap,0,51,'#ffb34e',taut?.58:.7);
  stamp(c,art.anchor,gap,0,73,{rotation:Math.sin(time*10)*.095});
  streak(c,gap+28,-2,0,28,1.8,'#fff5b8',.68);
}

function parry(c,cast,x,y,art,reduced){
  const age=cast.age/FORMS.diamond.skill.window,grow=ease(age*5),fade=clamp((1-age)*4);
  c.translate(x,y);c.rotate(heading(cast.dir));
  const center=33+grow*20;
  haze(c,center,0,86,'#55a0ff',fade*.84);
  stamp(c,art.shield,center,0,52+grow*23,{height:98+grow*43,alpha:fade});
  sparks(c,center-3,0,age,{count:reduced?5:10,reach:61,angle:0,arc:3.1,weight:1.5});
}

function diamonds(c,cast,art){
  for(const shard of cast.shards){
    if(shard.dead)continue;
    const a=heading(shard.dir);
    haze(c,shard.x,shard.y,35,'#43b8ff',.63);
    stamp(c,art.shard,shard.x,shard.y,118,{height:32,anchor:.8,rotation:a});
  }
}

export function drawFormUnderlay(c,p,time,art,reduced=false){
  const cast=p.formCast;
  if(cast?.phase!=='vortex')return;
  const size=FORMS.astral.skill.radius*2.09*ease(cast.age/.34);
  const rate=reduced?.27:.73;
  haze(c,cast.x,cast.y,size*.62,'#6142ba',.55);
  stamp(c,art.vortex,cast.x,cast.y,size,{rotation:time*rate});
  stamp(c,art.vortex,cast.x,cast.y,size*.92,{rotation:-time*rate*.38+.91,alpha:.18,light:true});
}

function gravitySpirals(c,cast,time,reduced){
  const range=FORMS.astral.skill.radius*ease(cast.age/.34),count=reduced?13:27;
  const spin=reduced?1:2.25;
  for(let i=0;i<count;i++){
    const k=(cast.age*(.47+(i%5)*.04)+i*.269)%1;
    const r=(1-k)**1.12*range+9,a=i*2.39996+time*spin+k*5.5;
    const x=cast.x+Math.cos(a)*r,y=cast.y+Math.sin(a)*r;
    streak(c,x,y,a+1.82,6+k*24,.8+i%3*.52,stars[i%stars.length],Math.sin(k*Math.PI)*.92);
  }
  if(range>3){
    const radius=range*.145;
    const shadow=c.createRadialGradient(cast.x,cast.y,radius*.25,cast.x,cast.y,radius);
    shadow.addColorStop(0,'#060414f3');shadow.addColorStop(1,'#0f062000');
    c.fillStyle=shadow;c.fillRect(cast.x-radius,cast.y-radius,radius*2,radius*2);
  }
}

function blast(c,b,t,art,reduced){
  const run=b.size*(.32+.68*ease(t*3.5)),lift=b.strength??1;
  const reach=Math.max(1,run),alpha=(1-t)**.8;
  stamp(c,art.coral,14,0,reach,{height:reach*.61,anchor:.025,alpha});
  stamp(c,art.coral,-2,-1,reach*.82,{height:reach*.47,anchor:0,alpha:alpha*.39,light:true});
  haze(c,36,0,93*lift,'#ff7740',(1-t)**2*.85);
  sparks(c,33,0,t,{colors:warm,count:reduced?13:28,reach:reach*.95,angle:0,arc:1.46,weight:1.9});
}

function nova(c,b,t,art,reduced){
  const collapse=clamp(t/.18);
  if(collapse<1)stamp(c,art.vortex,0,0,b.size*2.09*(1-collapse**2),{
    rotation:collapse*(reduced?.3:.8),alpha:(1-collapse)*.82});
  const radius=b.size*(.23+ease(t*1.65)*1.07);
  const flash=(1-t)**1.5;
  const width=radius*2.04;
  stamp(c,art.nova,0,0,width,{rotation:b.angle+t*.65,alpha:flash});
  stamp(c,art.nova,0,0,width*.86,{rotation:-t*.67-.26,alpha:flash*.59,light:true});
  haze(c,0,0,radius*.76,'#9377fd',(.95-t)*.7);
  sparks(c,0,0,t,{colors:stars,count:reduced?15:36,reach:radius*1.29,weight:2});
}

function impact(c,b,art,reduced){
  const t=clamp(b.age/b.life),color=FORMS[b.key].color;
  c.save();c.translate(b.x,b.y);c.rotate(b.angle);
  if(b.phase==='blast')blast(c,b,t,art,reduced);
  else if(b.phase==='detonate')nova(c,b,t,art,reduced);
  else if(b.phase==='dashAfter')dashRibbon(c,art,0,0,0,b.size,(1-t)**1.5);
  else{
    const shimmer=(1-t)**1.27;
    haze(c,0,0,42+36*ease(t),color,shimmer*.75);
    if(b.phase==='slice'){
      stamp(c,art.blade,0,0,62+ease(t)*34,{height:42+ease(t)*22,rotation:3.77+t,alpha:shimmer,light:true});
    }else if(b.phase==='block'||b.phase==='shatter'){
      for(let i=0;i<(reduced?4:7);i++){
        const angle=i*2.39996+t*.7,radius=(20+i%4*13)*ease(t);
        stamp(c,art.shard,Math.cos(angle)*radius,Math.sin(angle)*radius,35+i%4*8,{height:12,rotation:angle,alpha:shimmer,light:true});
      }
    }else if(b.phase==='break'){
      stamp(c,art.prism,0,0,118+50*ease(t),{height:62,rotation:.8,alpha:shimmer,light:true});
    }
    sparks(c,0,0,t,{colors:b.key==='gold'?warm:b.key==='prism'?rainbow:b.key==='astral'?stars:cold,
      count:reduced?6:b.phase==='block'?20:13,reach:b.phase==='block'?112:69,weight:1.6});
  }
  c.restore();
}

export function drawFormMagic(c,p,x,y,time,art,reduced=false){
  const cast=p.formCast;
  if(cast){
    c.save();
    switch(cast.phase){
      case 'out': case 'back': slash(c,cast,time,art,reduced);break;
      case 'charge': coralCharge(c,cast,x,y,art,time,reduced);break;
      case 'dash': case 'chain': prismTrail(c,cast,x,y,art);break;
      case 'shoot': case 'reel': anchorThrow(c,cast,x,y,art,time);break;
      case 'guard': parry(c,cast,x,y,art,reduced);break;
      case 'shards': diamonds(c,cast,art);break;
      case 'vortex': gravitySpirals(c,cast,time,reduced);break;
    }
    c.restore();
  }
  for(const b of p.formBursts??[])impact(c,b,art,reduced);
}

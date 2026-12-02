import { ANIMATION as A } from '../data/render.js';
import { FORMS } from '../data/expedition.js';
import { TUNING as T } from '../data/tuning.js';
import paintedMotion from '../data/hero-cel-motion.json' with { type: 'json' };

const TAU=Math.PI*2;
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const smooth=v=>{const t=clamp(v);return t*t*(3-2*t);};
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}

export function cell(image,index,cols,rows){
 const w=image.width/cols,h=image.height/rows,c=canvas(w,h);
 c.getContext('2d').drawImage(image,index%cols*w,Math.floor(index/cols)*h,w,h,0,0,w,h);return c;
}

function opaqueCenter(source){
 const {width,height}=source,pixels=source.getContext('2d').getImageData(0,0,width,height).data;
 let left=width,right=-1;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  if(pixels[(y*width+x)*4+3]<32)continue;
  left=Math.min(left,x);right=Math.max(right,x);
 }
 return right<left?.5:(left+right+1)/(2*width);
}

function paintEatMouth(c,index,width){
 if(index<1||index>3)return;
 const opening=[0,6,15,7][index];
 c.save();c.translate(width*.476,width*.447);c.scale(width/A.width,width/A.width);
 c.fillStyle='#371a32';c.strokeStyle='#271c36';c.lineWidth=2;
 c.beginPath();c.moveTo(-10,-3);c.quadraticCurveTo(0,-7,10,-3);
 c.quadraticCurveTo(9,opening-1,0,opening);c.quadraticCurveTo(-9,opening-1,-10,-3);
 c.fill();c.stroke();
 if(index===2){c.fillStyle='#ef90a4';c.beginPath();c.ellipse(1,8,5,3,.1,0,TAU);c.fill();}
 c.restore();
}

function triangle(c,source,a,b,d){
 const cx=(a.x+b.x+d.x)/3,cy=(a.y+b.y+d.y)/3;
 c.save();c.beginPath();
 const points=[a,b,d];
 for(let i=0;i<points.length;i++){const p=points[i],x=cx+(p.x-cx)*1.018,y=cy+(p.y-cy)*1.018;i?c.lineTo(x,y):c.moveTo(x,y);}
 c.closePath();c.clip();
 const xx=(b.x-a.x)/(b.u-a.u),xy=(b.y-a.y)/(b.u-a.u),yx=(d.x-a.x)/(d.v-a.v),yy=(d.y-a.y)/(d.v-a.v);
 c.transform(xx,xy,yx,yy,a.x-xx*a.u-yx*a.v,a.y-xy*a.u-yy*a.v);c.drawImage(source,0,0);c.restore();
}

function cycle(image,def,key,width=A.width){
 const source=canvas(width,Math.round(image.height/image.width*width));
 const sc=source.getContext('2d');sc.imageSmoothingQuality='high';sc.drawImage(image,0,0,source.width,source.height);
 const margin=A.margin,frames=[],w=source.width,h=source.height;
 for(let f=0;f<def.samples;f++){
  const frame=canvas(w+margin*2,h+margin*2),c=frame.getContext('2d');
  const progress=f/(def.loop?def.samples:def.samples-1),phase=progress*TAU,grid=[];
  for(let y=0;y<=A.rows;y++){
   const row=[];
   for(let x=0;x<=A.cols;x++){
    const u=x/A.cols,v=y/A.rows,trailing=clamp((.8-u)/.8);
    const tail=Math.exp(-Math.pow((v-.65)/.28,2)),hair=Math.exp(-Math.pow((v-.24)/.3,2));
    // Integral temporal harmonics close perfectly at the cache seam.
    const root=Math.sin(phase-u*2)*.013,body=Math.sin(phase-u*3.5-.12)*.042;
    const tip=Math.sin(phase*2-u*4.8-.24)*.068;
    const head=Math.exp(-Math.pow((u-def.face[0])/(def.upright?.23:.15),2)-Math.pow((v-def.face[1])/(def.upright?.22:.15),2));
    const lock=1-head*(def.upright?.89:.83),power=def.power,hem=clamp((v-.55)/.35)*Math.sin(u*Math.PI)**2;
    let dx=(root+body+tip)*trailing*power*w*.3*lock;
    let dy=(body*tail+tip*hair)*trailing*power*h*lock+Math.sin(phase-u*3)*hem*power*h*.012;
    if(def.upright){
     const fringe=clamp((Math.abs(u-def.face[0])-.14)/.29),fluke=clamp((u-.56)/.38)*clamp((v-.46)/.37);
     dx+=fringe*Math.sin(phase+v*4)*w*.022*power*lock;
     dy+=power*lock*h*(fringe*.017*Math.cos(phase+u*5)+fluke*.076*Math.sin(phase-u*6));
    }
    const jaw=Math.exp(-Math.pow((u-def.face[0]-.05)/.1,2)-Math.pow((v-def.face[1]-.08)/.055,2));
    if(key==='sing')dy+=jaw*Math.sin(phase*2)*h*.009;
    if(key==='eat')dy+=jaw*Math.sin(progress*Math.PI)*h*.025;
    if(key==='bite')dy+=jaw*Math.sin(clamp(progress/.62)*Math.PI)*h*.013;
    const burst=key==='hurt'?Math.sin(progress*Math.PI)*.08:
      key==='eat'||key==='bite'?Math.sin(progress*Math.PI)*.1:0;
    const flex=def.upright?burst*lock:burst;
    row.push({u:u*w,v:v*h,x:margin+u*w+dx+flex*(u-.35)*w,y:margin+v*h+dy-flex*(v-.5)*h});
   }
   grid.push(row);
  }
  for(let y=0;y<A.rows;y++)for(let x=0;x<A.cols;x++){
   const a=grid[y][x],b=grid[y][x+1],d=grid[y+1][x],e=grid[y+1][x+1];triangle(c,source,a,b,d);triangle(c,source,e,d,b);
  }
  frames.push(frame);
 }
 const blend=canvas(w+margin*2,h+margin*2);
 return {frames,w,h,margin,loop:def.loop,duration:def.frames/def.fps,blend,blendContext:blend.getContext('2d'),
  offsetX:def.upright?0:(def.face[0]-A.face[0])*w*A.faceLock,
  offsetY:def.upright?0:(def.face[1]-A.face[1])*h*A.faceLock,upright:Boolean(def.upright)};
}

const finMotion={moon:1.18,coral:.56,prism:1.34,gold:.80,diamond:.44,astral:1.04};
export function prepareFormFrames(image,key){
 const out={};
 const width=image.width;
 for(const state of ['idle','swim','dash','bite','sing','hurt','eat','celebrate']){
  const def=A[state];
  const live={...def,face:[.50,.40],upright:true,power:def.power*finMotion[key]*1.45,samples:state==='swim'?14:8};
  out[state]=cycle(image,live,state,width);
  if(state==='dash')out.dash.steady=cycle(image,{...live,loop:true,power:live.power*.65},state,width);
 }
 return out;
}

export function prepareHeroFrames(sheets){
 const out={};
 for(const [key,image] of Object.entries(sheets)){
  const def=A[key],cols=key==='hurt'?2:key==='dash'||key==='bite'||key==='eat'?3:4,rows=Math.ceil(def.frames/cols),frames=[];
  const w=image.width/cols,h=image.height/rows;
  for(let i=0;i<def.frames;i++){
   let frame={image,x:i%cols*w,y:Math.floor(i/cols)*h};
   if(key==='eat'){
    const source=cell(image,i,cols,rows),paint=canvas(w,h),c=paint.getContext('2d');
    c.drawImage(source,Math.round((.5-opaqueCenter(source))*w),0);
    paintEatMouth(c,i,w);frame={image:paint,x:0,y:0};
   }
   frames.push(frame);
  }
  out[key]={frames,w,h,motion:paintedMotion[key],loop:def.loop,duration:def.frames/def.fps};
 }
 out.dash.steady=cycle(cell(sheets.dash,5,3,2),{...A.dash,samples:12,loop:true,power:.43},'dash',out.dash.w);
 return out;
}

/** Phase is cycles for looping clips and 0..1 progress for one-shot clips. */
export function framePosition(clip,phase){
 return clip.loop?((phase%1+1)%1)*clip.frames.length:clamp(phase)*(clip.frames.length-1);
}

function sample(clip,phase){
 const position=framePosition(clip,phase),first=Math.floor(position),fraction=position-first;
 const second=clip.loop?(first+1)%clip.frames.length:Math.min(first+1,clip.frames.length-1);
 if(fraction<.0001||first===second)return clip.frames[first];
 const c=clip.blendContext;
 c.clearRect(0,0,clip.blend.width,clip.blend.height);
 c.globalCompositeOperation='source-over';c.globalAlpha=1-fraction;c.drawImage(clip.frames[first],0,0);
 // Two premultiplied weights sum to one: this is local image interpolation,
 // never additive scene lighting. Source-over here would pulse opacity to .75.
 c.globalCompositeOperation='lighter';c.globalAlpha=fraction;c.drawImage(clip.frames[second],0,0);
 c.globalCompositeOperation='source-over';c.globalAlpha=1;
 return clip.blend;
}

// Include the current cel, squash, lean, camera and shake in the HUD clearance.
function screenRect(c,x,y,w,h){
 const m=c.getTransform(),cx=x+w/2,cy=y+h/2;
 const halfW=(Math.abs(m.a)*w+Math.abs(m.c)*h)/2,halfH=(Math.abs(m.b)*w+Math.abs(m.d)*h)/2;
 const px=m.a*cx+m.c*cy+m.e,py=m.b*cx+m.d*cy+m.f;
 return {left:(px-halfW)/c.canvas.width,right:(px+halfW)/c.canvas.width,
  top:(py-halfH)/c.canvas.height,bottom:(py+halfH)/c.canvas.height};
}

/** Shared continuous sampling for the hero and palace idle portrait. */
export function drawCycle(c,clip,phase,x,y,height,dir=1,opacity=1,measure=false){
 if(opacity<=0)return;
 if(clip.motion){
  const pos=framePosition(clip,phase),from=Math.floor(pos);
  const next=clip.loop?(from+1)%clip.frames.length:Math.min(from+1,clip.frames.length-1);
  const fraction=next===from?0:pos-from, incoming=fraction>=.5;
  const frame=clip.frames[incoming?next:from], offset=incoming?fraction-1:fraction;
  const [dx,dy,angle,magnification]=clip.motion[from],width=height*clip.w/clip.h;
  // Interpolate the registered movement of the ink. Eyes and teeth belong
  // to exactly one painted exposure even halfway between two different poses.
  c.save();c.translate(x,y);c.scale(dir,1);c.translate(dx*offset*width,dy*offset*height);
  c.rotate(angle*offset);const scale=magnification**offset;c.scale(scale,scale);
  c.globalAlpha*=opacity;c.imageSmoothingQuality='high';
  c.drawImage(frame.image,frame.x,frame.y,clip.w,clip.h,-width/2,-height/2,width,height);
  const bounds=measure?screenRect(c,-width/2,-height/2,width,height):null;
  c.restore();return bounds;
 }
 const frame=sample(clip,phase),scale=height/clip.h;
 const left=-(clip.w/2+clip.margin+(clip.offsetX||0))*scale,top=-(clip.h/2+clip.margin+(clip.offsetY||0))*scale;
 c.save();c.translate(x,y);c.scale(dir,1);c.globalAlpha*=opacity;
 const w=(clip.w+clip.margin*2)*scale,h=(clip.h+clip.margin*2)*scale;
 c.drawImage(frame,left,top,w,h);
 const bounds=measure?screenRect(c,left,top,w,h):null;
 c.restore();return bounds;
}

export class Animator {
 constructor(){
  this.state='idle';this.old=null;this.clock=0;this.oldClock=0;this.phase=0;this.oldPhase=0;
  this.fade=1;this.fadeDuration=A.fade;this.eat=0;this.hurt=0;this.celebrate=0;this.bite=0;this.lastBite=0;this.dashClock=0;this.pulse=0;
  this.speed=0;this.rate=A.idle.fps/A.idle.frames;this.tilt=0;this.facing=1;this.dir=1;
  this.turn=0;this.turnAge=A.turnHold;this.turnFrom=1;this.turnTo=1;this.time=0;
 }
 trigger(kind){
  if(kind==='pulse')this.pulse=.30;
  if(kind==='eat'&&this.eat===0)this.eat=A.eat.frames/A.eat.fps;
  if(kind==='hurt')this.hurt=A.hurt.frames/A.hurt.fps;
  if(kind==='evolve'||kind==='boss.down')this.celebrate=A.celebrate.frames/A.celebrate.fps;
 }
 step(p,dt){
  this.clock+=dt;this.time+=dt;
  this.pulse=Math.max(0,this.pulse-dt);
  const rush=p.dashing||Boolean(p.jetAssist);
  this.dashClock=rush?this.dashClock+dt:0;
  this.eat=Math.max(0,this.eat-dt);this.hurt=Math.max(0,this.hurt-dt);this.celebrate=Math.max(0,this.celebrate-dt);this.bite=Math.max(0,this.bite-dt);
  this.speed=damp(this.speed,Math.hypot(p.vx,p.vy),A.speedEase,dt);
  const swimming=this.state==='swim'?this.speed>A.swimExit:this.speed>A.swimEnter;
  const targetRate=p.singing?A.sing.fps/A.sing.frames:swimming?clamp(9+this.speed/80,9,14)/A.swim.frames:A.idle.fps/A.idle.frames;
  this.rate=damp(this.rate,targetRate,A.rateEase,dt);this.phase+=dt*this.rate;
  this.tilt=damp(this.tilt,clamp(p.vy/A.tiltSpeed,-A.maxTilt,A.maxTilt)*(p.dir||1),A.tiltEase,dt);
  if(p.biteId>this.lastBite){this.lastBite=p.biteId;this.bite=A.bite.frames/A.bite.fps;if(this.state==='bite')this.clock=0;}
  else if(p.biteId<this.lastBite){this.lastBite=p.biteId;this.bite=0;}
  const showEat=this.eat>0&&(rush||p.airborne||this.state==='eat'||this.speed<A.eatPoseSpeed);
  const state=this.hurt?'hurt':this.celebrate?'celebrate':this.bite>0?'bite':showEat?'eat':
   this.pulse>0?'sing':p.jetAssist?'dash':p.airborne?(p.vy< -180?'dash':'idle'):p.singing?'sing':p.dashing?'dash':swimming?'swim':'idle';
  if(state!==this.state){
   this.old=this.state;this.oldClock=this.clock;this.oldPhase=this.phase;this.state=state;
   this.clock=state==='dash'?this.dashClock:0;
   this.fade=0;this.fadeDuration=state==='hurt'?A.hurtFade:
    (rush&&(state==='eat'||this.old==='eat'))?.085:A.fade;
  }
  this.fade=clamp(this.fade+dt/this.fadeDuration);
  if(this.fade===1)this.old=null;
  const dir=p.dir||1;
  if(dir!==this.dir){this.dir=dir;this.turnFrom=this.facing;this.turnTo=dir;this.turnAge=0;}
  this.turnAge=Math.min(A.turnHold,this.turnAge+dt);
  const t=clamp(this.turnAge/(p.jetAssist ? .12 : A.turnHold));
  this.facing=this.turnFrom+(this.turnTo-this.turnFrom)*smooth(t);this.turn=Math.sin(t*Math.PI);
 }
 pose(c,cycles,state,clock,phase,height,opacity,measure){
  let clip=cycles[state],progress=clip.loop?phase:clock/clip.duration;
  if(state==='dash'&&clock>=clip.duration){clip=clip.steady||clip;progress=phase;}
  return drawCycle(c,clip,progress,0,0,height,1,opacity,measure);
 }
 draw(c,cycles,p,x,y){
  const height=p.form ? A.height[0]*p.r/T.player.radius : A.height[p.tier],blend=smooth(this.fade);
  const direction=Math.abs(this.facing)<A.minTurnWidth?Math.sign(this.facing||this.dir)*A.minTurnWidth:this.facing;
  const upright=cycles.idle.upright;
  const active=A[this.state],progress=clamp(this.clock/(active.frames/active.fps));
  const breathing=Math.sin(this.time*TAU*.72),tailLift=Math.sin(this.phase*TAU)*clamp(this.speed/230);
  let stretch=1,squash=1,bob=breathing*(this.state==='idle'?1.5:.55),lean=this.tilt,surge=0;
  if(this.state==='dash'){
   const prep=Math.exp(-Math.pow((progress-.12)/.13,2)),push=Math.exp(-Math.pow((progress-.48)/.2,2));
   stretch=1-.065*prep+.095*push+.035*progress;squash=1+.05*prep-.055*push;lean+=tailLift*.015;
   if(upright)lean+=this.dir*(.20-.09*prep+.19*push);
   if(p.jetAssist){
    const impact=p.jetAssist.impact/.20;
    stretch+=.15-impact*.31;squash-=.10-impact*.32;
    lean=this.dir*clamp(Math.atan2(p.vy,Math.abs(p.vx)),-.82,.82);
   }
  }else if(this.state==='bite'){
   stretch=1-.04*Math.sin(progress*Math.PI*2)+.075*Math.sin(progress*Math.PI);squash=1-.045*Math.sin(progress*Math.PI);
  }else if(this.state==='hurt'){stretch=1-.09*(1-progress);squash=1+.075*(1-progress);lean-=this.dir*(1-progress)*.07;}
  else if(this.state==='eat'){
   const windup=Math.exp(-((progress-.14)**2)/.012)*Math.sin(progress*Math.PI);
   const gulp=Math.exp(-((progress-.48)**2)/.019),snap=Math.exp(-((progress-.68)**2)/.014);
   stretch=1-.23*windup+.23*gulp+.15*snap;
   squash=1+.18*windup+.28*gulp-.24*snap;
   bob-=height*(.12*gulp-.08*snap);
   lean+=this.dir*(.22*windup-.27*gulp+.19*snap);
   surge=height*this.dir*(.18*gulp-.10*windup);
  }
  else if(this.state==='celebrate'){bob-=Math.sin(progress*Math.PI)*5;lean+=Math.sin(progress*TAU)*.055;}
  else {stretch=1+clamp(this.speed/500)*.025;squash=1+breathing*.008;lean+=tailLift*.012;}
  const spell=p.formCast;
  if(spell?.phase==='charge'){
   const drawBack=Math.min(1,spell.age/.8);
   lean-=this.dir*.16*drawBack;surge-=height*this.dir*.11*drawBack;
   stretch-=drawBack*.12;squash+=drawBack*.12;
  }else if(spell?.phase==='guard'){
   lean-=this.dir*.12;stretch-=.09;squash+=.09;
  }else if(spell&&spell.age<.24&&['out','shoot','vortex','shards'].includes(spell.phase)){
   const pounce=Math.sin(Math.min(1,spell.age/.24)*Math.PI);
   surge+=height*this.dir*.16*pounce;lean+=this.dir*.14*pounce;stretch+=.14*pounce;
  }
  const form=FORMS[p.form];
  stretch*=form?.bodyX??1;squash*=form?.bodyY??1;
  const turnOffset=upright?0:(this.facing-direction)*(A.face[0]-.5)*height*stretch;
  const gulpBody=p.chew?.tier>=2?Math.sin(Math.min(1,p.chew.t/.27)*Math.PI)*.12:0;
  c.save();c.translate(x+turnOffset+surge,y+bob);c.rotate(lean+this.turn*.035*this.dir);c.scale(direction*stretch*(1+gulpBody*.45),squash*(1+this.turn*.025+gulpBody));
  // Carry the change of action through the body, including its first readable bite frame.
  const anticipation=this.old?Math.sin(blend*Math.PI)*.035:0;
  c.scale(1-anticipation,1+anticipation);
  this.screenBounds=this.pose(c,cycles,this.state,this.clock,this.phase,height,1,p.form&&p.combo>=2&&p.comboTimer>0);
  c.restore();
 }
}

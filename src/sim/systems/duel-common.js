export const W=960,H=540;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const lerp=(a,b,u)=>a+(b-a)*u;
export function segment(p,a,b){const dx=b.x-a.x,dy=b.y-a.y;const u=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p.x-a.x-u*dx,p.y-a.y-u*dy)}
export const bell={x:509,y:150};
export const bells=[{x:144,y:275},{x:482,y:101},{x:816,y:275},{x:480,y:446}];
export const plates=[{x:216,y:116,rx:89,ry:39},{x:740,y:114,rx:89,ry:39},{x:478,y:386,rx:159,ry:38}];
export const eaves=[{x:216,y:113},{x:644,y:120},{x:590,y:403}];
export const strings=[218,304,409];
export function stage(s,k,span){s.step=k;s.age=0;s.span=span}
export function say(s,msg){s.tip=msg;s.tipT=2.2}
export function sound(s,key){s.sounds.push(key)}
export function spark(s,kind,x,y,color=s.accent){s.fx.push({kind,x,y,color,t:0,life:kind==='wave'?.95:.66})}
export function insideStage(p){return p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H;}
export function hurt(s,damage){if(insideStage(s.p))s.hurt=Math.max(s.hurt,damage);}
export const fieldHalfWidth=kind=>kind==='col'?30:22;
export const stoneImpactRadius=40;

// Fraction of this tick at which a moving target first meets a moving ellipse.
export function contactTime(ax,ay,bx,by,rx,ry=rx){
  const x=ax/rx,y=ay/ry,dx=(bx-ax)/rx,dy=(by-ay)/ry;
  const c=x*x+y*y-1;
  if(c<=0)return 0;
  const a=dx*dx+dy*dy,b=x*dx+y*dy,disc=b*b-a*c;
  if(!a||b>=0||disc<0)return Infinity;
  const t=(-b-Math.sqrt(disc))/a;
  return t>=0&&t<=1?t:Infinity;
}
export function wound(s,percent){s.counterDamage+=percent;s.b.flash=.18;}
export function opening(s,msg,n,seconds,bitten=false){
  if(bitten)s.biteSpent=true;
  wound(s,n);s.counter++;s.b.weak=seconds;s.shots=[];s.fields=[];stage(s,'open',seconds);
  spark(s,'break',s.b.x,s.b.y);sound(s,'counter'+s.id);say(s,msg);
}
export const COLS=9,ROWS=5;
export const grid=(col,row)=>({x:126+col*89,y:138+row*78});
export const tile=(p)=>({col:clamp(Math.round((p.x-126)/89),0,COLS-1),row:clamp(Math.round((p.y-138)/78),0,ROWS-1)});

// First covered point along a ray, or Infinity for open water. The shorter
// prefix tests run only when this ray actually meets a piece of terrain.
export function firstCover(s,ax,ay,bx,by,radius=1){
  if(!s.cover?.(ax,ay,bx,by,radius))return Infinity;
  let lo=0,hi=1;
  for(let i=0;i<8;i++){
    const mid=(lo+hi)*.5;
    if(s.cover(ax,ay,lerp(ax,bx,mid),lerp(ay,by,mid),radius))hi=mid;
    else lo=mid;
  }
  return hi;
}

// The sound wall and kiln light use these same terrain shadows for rendering
// and damage. A stage's fixed architecture only needs one ray per short band.
export function barrierEdge(s,y,dir){
  const start=dir>0?0:W,end=W-start;
  if(!s.cover)return end;
  const row=Math.round(clamp(y,0,H)/4),cache=s.rayEdges??=new Map();
  const key=dir>0?row:-row-1;
  if(!cache.has(key)){
    const at=firstCover(s,start,row*4,end,row*4);
    cache.set(key,Number.isFinite(at)?lerp(start,end,at):end);
  }
  return cache.get(key);
}

export function nearProp(s,point,radius){
  return dist(s.p,point)<=radius&&!s.cover?.(s.p.x,s.p.y,point.x,point.y,1);
}

export function nearCord(s,a,b,radius){
  const dx=b.x-a.x,dy=b.y-a.y;
  const u=clamp(((s.p.x-a.x)*dx+(s.p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return nearProp(s,{x:a.x+dx*u,y:a.y+dy*u},radius);
}

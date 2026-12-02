import { pointSegmentDistance } from '../math.js';

const beats=[
  {tell:.8,live:.78,damage:8}, {tell:.75,live:1,damage:9},
  {tell:.9,live:1.15,damage:7}, {tell:1,live:.25,damage:10}, {tell:.85,live:.95,damage:8},
];

export function leaveWake(game,travel,dx,dy){
  const b=game.boss;
  if(b.down||!travel||Math.hypot(dx,dy)<1)return;
  travel.swum=(travel.swum??0)+Math.hypot(dx,dy);
  if(travel.swum<420)return;
  travel.swum-=420;
  const dir=Math.atan2(dy,dx)+Math.PI,rule=beats[b.duel.id];
  const q={x:b.x,y:b.y,id:b.duel.id,dir,age:0,...rule};
  (b.wakes??=[]).push(q);
}
function point(q,x,y){
  const c=Math.cos(q.dir),s=Math.sin(q.dir);
  return {x:q.x+x*c-y*s,y:q.y+x*s+y*c};
}
// Geometry is shared with the world renderer, including the quiet opening in
// a harp wave. Distances are in world units throughout the transition.
export function wakeGeometry(q,age=q.age){
  const u=Math.max(0,Math.min(1,(age-q.tell)/q.live));
  if(q.id===0)return [{kind:'ring',a:q,r:16+91*u,thickness:5}];
  if(q.id===1)return [-.48,0,.48].map(angle=>{
    const d=16+166*u,x=Math.cos(angle),y=Math.sin(angle);
    return {kind:'shard',a:point(q,x*(d-10),y*(d-10)),b:point(q,x*d,y*d),thickness:5,angle:q.dir+angle};
  });
  if(q.id===2)return [{kind:'silk',a:point(q,-13,-56),b:point(q,13,56),thickness:4}];
  if(q.id===3)return [{kind:'stone',a:q,r:40,thickness:0}];
  return [[-87,-29],[29,87]].map(([a,b])=>({kind:'note',a:point(q,u*124,a),b:point(q,u*124,b),thickness:4}));
}
export function tickWakes(game,dt){
  const b=game.boss,wakes=b.wakes;
  if(!wakes?.length)return;
  const p=game.player,r=p.r*.65;
  for(const q of wakes){
    q.age+=dt;
    if(q.spent||q.age<q.tell||q.age>q.tell+q.live||Math.hypot(p.x-q.x,p.y-q.y)>230)continue;
    for(const part of wakeGeometry(q)){
      const center=Math.hypot(p.x-part.a.x,p.y-part.a.y);
      const distance=part.kind==='ring'?Math.abs(center-part.r):part.kind==='stone'?Math.max(0,center-part.r):pointSegmentDistance(p,part.a,part.b);
      if(distance>r+part.thickness)continue;
      // Rock between the place a wake was shed and the swimmer is cover.
      const n=Math.max(1,Math.ceil(Math.hypot(p.x-q.x,p.y-q.y)/6));
      let covered=false;
      for(let j=1;j<n;j++){
        const t=j/n;
        if(game.terrain.contains(q.x+(p.x-q.x)*t,q.y+(p.y-q.y)*t,2)){covered=true;break;}
      }
      if(!covered){q.spent=true;game.damagePlayer(q.damage,'boss.pursuit',q);}
      break;
    }
  }
  b.wakes=wakes.filter(q=>q.age<q.tell+q.live);
}

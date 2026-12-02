import { leaveWake } from './duel-wake.js';
import { solidContains } from '../terrain.js';
import { W, H } from './duel-common.js';
import { duelBodyScale } from './duel-pose.js';
import { createDuel } from './chart-duel.js';
import { updateBeats, phaseCut } from '../../data/duel-beats.js';

const practiceFrame = { x:0, y:0, w:W, h:H, scale:1 };

export function duelFrame(scene, duel) {
  return scene.duelZones?.[0] ?? practiceFrame;
}
export function worldToDuel(frame, x, y) {
  const scale=frame.scale ?? 1;
  return { x:(x-frame.x)/scale, y:(y-frame.y)/scale };
}
export function duelToWorld(frame, x, y) {
  const scale=frame.scale ?? 1;
  return { x:frame.x+x*scale, y:frame.y+y*scale };
}
export function playerInDuel(frame, p) {
  const r=p.r ?? 0;
  return p.x>=frame.x-r && p.x<=frame.x+frame.w+r &&
    p.y>=frame.y-r && p.y<=frame.y+frame.h+r;
}

// A threshold can be crossed halfway through a dash, on either side of cover.
// Reach the next stance from that exact position without crossing a painted ledge.
function departurePath(game,frame,goal){
  const start={x:game.boss.x,y:game.boss.y},terrain=game.terrain;
  let radius=32*duelBodyScale;
  if(terrain.contains(start.x,start.y,radius))radius=terrain.contains(start.x,start.y,32)?2:32;
  const occluded=coverInZone(terrain,frame);
  const blocked=(a,b)=>{
    const from=worldToDuel(frame,a.x,a.y),to=worldToDuel(frame,b.x,b.y);
    return occluded(from.x,from.y,to.x,to.y,radius/frame.scale);
  };
  if(!blocked(start,goal))return [goal];
  const nodes=[start,goal],pad=radius+10;
  for(const {aabb:e} of terrain.blockers()){
    if(!e||e.left>frame.x+frame.w||e.right<frame.x||e.top>frame.y+frame.h||e.bottom<frame.y)continue;
    for(const x of [e.left-pad,e.right+pad])for(const y of [e.top-pad,e.bottom+pad])
      if(!terrain.contains(x,y,radius))nodes.push({x,y});
  }
  const costs=nodes.map(()=>Infinity),parent=[],seen=new Set();costs[0]=0;
  while(true){
    let at=-1;
    for(let i=0;i<nodes.length;i++)if(!seen.has(i)&&Number.isFinite(costs[i])&&(at<0||costs[i]<costs[at]))at=i;
    if(at<0)return [start];
    if(at===1)break;
    seen.add(at);
    for(let i=1;i<nodes.length;i++){
      if(seen.has(i))continue;
      const cost=costs[at]+Math.hypot(nodes[at].x-nodes[i].x,nodes[at].y-nodes[i].y);
      if(cost<costs[i]&&!blocked(nodes[at],nodes[i])){costs[i]=cost;parent[i]=at;}
    }
  }
  const route=[];
  for(let i=1;i!==0;i=parent[i])route.unshift(nodes[i]);
  return route;
}

// The boss retreats inside the same arena. Projectiles and targeting locks from
// the previous pattern expire before the next phase's telegraph.
function startTravel(game, next) {
  const boss=game.boss, old=boss.duel, from=duelFrame(game.scene,old);
  const fresh=createDuel(old.id);
  Object.assign(fresh,{zoneIndex:0,arenaScale:from.scale,phase:boss.phase,time:old.time,
    turn:old.turn,round:old.round,lastMove:old.lastMove,lastPlayed:[...old.lastPlayed],
    counter:old.counter,phraseSize:boss.phase===3?3:2,lastBite:old.lastBite});
  fresh.p=worldToDuel(from,game.player.x,game.player.y);
  Object.assign(fresh.b,worldToDuel(from,boss.x,boss.y),{dir:old.b.dir});
  // The engine, renderer and diagnostics share the encounter object.
  for(const key of Object.keys(old))delete old[key];
  Object.assign(old,fresh);
  updateBeats(old,0);
  phaseCut(old);
  const route=departurePath(game,from,next);
  old.trail=[{x:boss.x,y:boss.y},...route];
  old.travel={route,index:0,to:0};
  old.waiting=false;
  boss.attack=null;boss.recovery=0;boss.state='travel';
}

export function advanceDuelStage(game,dt) {
  const boss=game.boss,duel=boss.duel,anchors=game.scene.phaseAnchors;
  if(!anchors)return false;
  if(!duel.travel&&duel.phase<boss.phase)startTravel(game,anchors[boss.phase-2]);
  const travel=duel.travel;
  if(!travel)return false;
  duel.time+=dt;
  duel.score.phaseLeft=Math.max(0,duel.score.phaseLeft-dt);
  duel.pendingSong=false;
  // Let the phase cut land before the boss sets off in full view.
  let remaining=duel.score.phaseLeft>.75?0:dt*365;
  while(remaining>0&&travel.index<travel.route.length) {
    const target=travel.route[travel.index],dx=target.x-boss.x,dy=target.y-boss.y;
    const distance=Math.hypot(dx,dy),step=Math.min(remaining,distance);
    if(distance>.01){boss.x+=dx/distance*step;boss.y+=dy/distance*step;}
    if(Math.abs(dx)>1)boss.dir=duel.b.dir=Math.sign(dx);
    remaining-=step;
    if(distance<=step+.01)travel.index++;
  }
  leaveWake(game,travel,boss.x-boss.prevX,boss.y-boss.prevY);
  if(travel.index===travel.route.length){
    duel.travel=null;duel.waiting=false;
    duel.age=0;duel.step='rest';duel.span=.85;
    boss.state='rest';
  }
  const frame=duelFrame(game.scene,duel);
  Object.assign(duel.b,worldToDuel(frame,boss.x,boss.y));
  Object.assign(duel.p,worldToDuel(frame,game.player.x,game.player.y));
  return true;
}

// Test only the pieces crossed by this ray. Every ray and the body movement
// use the very same world-space polygons, including the openings between ribs.
export function coverInZone(terrain, frame) {
  const scale=frame.scale??1;
  const solids=terrain.blockers().filter(s=>{
    const e=s.aabb;
    return !e||e.left<=frame.x+frame.w+110&&e.right>=frame.x-110&&
      e.top<=frame.y+frame.h+110&&e.bottom>=frame.y-110;
  });
  return (ax,ay,bx,by,radius=1)=>{
    const a=duelToWorld(frame,ax,ay),b=duelToWorld(frame,bx,by),r=radius*scale;
    const dx=b.x-a.x,dy=b.y-a.y;
    for(const s of solids){
      const e=s.aabb;
      if(e&&(Math.max(a.x,b.x)<e.left-r||Math.min(a.x,b.x)>e.right+r||
        Math.max(a.y,b.y)<e.top-r||Math.min(a.y,b.y)>e.bottom+r))continue;
      const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/5));
      for(let i=0;i<=steps;i++)
        if(solidContains(s,a.x+dx*i/steps,a.y+dy*i/steps,r))return true;
    }
    return false;
  };
}

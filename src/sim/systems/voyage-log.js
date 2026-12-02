import {WILDLIFE} from '../../data/habitats.js';
import {text} from '../../data/dialogue.js';
const exposures={oxygen:'氧气耗尽',steamVent:'蒸汽喷口',vortex:'深海漩涡',porcelainLava:'熔釉',
  fallingTimber:'坠落的船梁',swingingDoor:'翻转的舱门',echoRing:'回声浪',ricochetShards:'反弹的瓷片'};
const names={unknown:'深海暗流',hunger:'饱食耗尽',pressure:'深水压力',heat:'灼热喷口',steam:'蒸汽喷流',thermalVent:'热泉',lava:'熔岩',current:'激流',lightning:'水面落雷',bomb:'深水炸弹',eagle:'海雕',diver:'潜水员',forage:'近岸鱼群',bird:'海鸟',helicopter:'直升机',crate:'海上补给',ship:'游轮',shark:'鲨鱼',abyss:'深渊巨兽'};
export function creatureName(key,room){
  if(!key)return '无';
  if(key.startsWith('boss.'))return ['校场守钟人','青花窑主','悬晶猫偶','天元棋手','鲸骨琴师'][room]||'首领';
  const label=text('species.'+key);return names[key]||exposures[key]||WILDLIFE[key]?.name||(label&&label!=='species.'+key?label:'深海生物');
}
export function validPearlDrop(d){
  if(!d||!Number.isInteger(d.region)||d.region<0||d.region>4||![d.x,d.y,d.amount,d.time].every(Number.isFinite)||d.amount<1||d.time<=0)return null;
  return {region:d.region,room:d.room==='boss'?'boss':'sea',x:d.x,y:d.y,amount:Math.floor(d.amount),time:Math.min(20,d.time)};
}
export function logHit(game,by){game.stats.lastKiller=by;}
export function logMeal(g,key,r){
  const log=g.log;if(!log||!Number.isFinite(r))return;
  if(!log.largest||r>log.largest.radius)log.largest={key,radius:r,name:creatureName(key,g.region)};
}
export function trackVoyage(g,dt){
  const p=g.player,log=g.log,entry=g.progress.pearlDrop;
  if(!log)return;
  if(log.route.at(-1)!==g.region)log.route.push(g.region);
  const previous=log.maxSize;
  p.girth=1+.12*(1-Math.exp(-g.stats.eaten/42));
  log.maxSize=Math.max(log.maxSize,p.size*p.girth);
  if(Math.floor(log.maxSize)>Math.floor(previous))
    g.emit('voyage.growth',{x:p.x,y:p.y,size:log.maxSize,milestone:Math.floor(log.maxSize),radius:p.r*p.girth});
  if(!entry||entry.region!==g.region||entry.room!==(g.state==='BOSS'?'boss':'sea'))return;
  const distance=Math.hypot(p.x-entry.x,p.y-entry.y);
  if(distance<60+p.r){
    g.meta.pearls=(g.meta.pearls??0)+entry.amount;g.progress.pearlDrop=null;
    g.emit('pearl.reclaim',{amount:entry.amount,x:p.x,y:p.y});g.emit('expedition.save');return;
  }
  if(distance<760){const prev=Math.ceil(entry.time);entry.time-=dt;
    if(entry.time<=0)g.progress.pearlDrop=null;
    if(Math.ceil(entry.time)!==prev)g.emit('expedition.save');
  }
}
export function settleLog(g,result){
  const died=result.outcome==='DEVOURED';const p=g.player;
  const lost=died?Math.floor(result.earned*.30):0;
  if(g.log.reclaimOffer)g.progress.pearlDrop=null;
  if(lost){const at=g.deathScene?.origin??p;g.progress.pearlDrop={region:g.region,room:g.state==='BOSS'?'boss':'sea',x:at.x,y:at.y,time:20,amount:lost};}
  Object.assign(result,{route:g.log.route.slice(),lost,earned:result.earned-lost,largest:g.log.largest,
    initialSize:g.log.initialSize,displaySize:g.log.maxSize,killer:died?creatureName(result.starved?'hunger':g.stats.lastKiller??'unknown',g.region):null});
  g.progress.bestDepth=Math.max(g.progress.bestDepth??0,result.maxDepth);
}
// Only coast already-visible bodies. No combat, feeding, mission timers or
// rewards may resolve after the fatal impact. The pearl stays at that impact.
export function coastAfterDefeat(g,dt){
  const cut=g.deathScene,p=g.player;
  cut.rate=.28-.20*Math.min(1,cut.elapsed/cut.duration);
  const slow=dt*cut.rate,drag=Math.exp(-slow*3);
  p.prevX=p.x;p.prevY=p.y;
  p.vx*=drag;p.vy=p.vy*drag+34*slow;
  p.x+=p.vx*slow;p.y+=p.vy*slow;g.terrain.resolve(p,p.r,p.tier);
  if(g.boss?.duel){
    const duel=g.boss.duel;duel.time+=slow;duel.age=Math.min(duel.span,duel.age+slow);
    for(const f of duel.fx)f.t=Math.min(f.life,f.t+slow);
    return;
  }
  for(const group of [g.fish,g.habitat?.units??[]])for(const f of group){
    if(f.eaten||Math.abs(f.x-p.x)>1050||Math.abs(f.y-p.y)>620)continue;
    f.prevX=f.x;f.prevY=f.y;f.x+=(f.vx||0)*slow;f.y+=(f.vy||0)*slow;
  }
}

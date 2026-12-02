import { SPECIES } from '../../data/species.js';
import { chipExpeditionFish } from './prey-damage.js';
export { biteDamage } from './prey-damage.js';
import { touchesBody } from './bite-contact.js';
import {prepareTrainingMeal} from './training-buoys.js';
import { TUNING as T } from '../../data/tuning.js';
import { distance, isBehind } from '../math.js';
import { leaveRemains } from './emergence.js';
import { FRENZY } from '../../data/expedition.js';
import { catchMeal, frenzyActive } from './frenzy.js';
export const fitsMouth=(player,prey,frenzy=false)=>prey.r<=player.r*(frenzy
  ?(player.mouthMul??1)*FRENZY.mouthMul
  :T.feel.swallowRatio+Math.max(0,(player.mouthMul??1)-1)*T.feel.jawGrowth);
export function mouthOf(p){
  const angle=p.angle??0,dx=Math.cos(angle),dy=Math.sin(angle);
  return {x:p.x+dx*p.r*T.feel.mouthOffset,y:p.y+dy*p.r*T.feel.mouthOffset,r:p.r*T.feel.mouthWide,angle,dx,dy};
}
export function inMouth(p,prey,assisted=false){
  // Cull distant schools before testing the silhouette or the forward lunge.
  const reachBound=p.r*4+(p.biteReach??0)+prey.r*1.65+2*T.feel.maxContactStep;
  if(Math.abs(prey.x-p.x)>reachBound||Math.abs(prey.y-p.y)>reachBound)return false;
  return touchesBody(p,prey)||inForwardMouth(p,prey,assisted);
}
export function inForwardMouth(p,prey,assisted=false){
  const m=mouthOf(p),dx=prey.x-m.x,dy=prey.y-m.y;
  const along=dx*m.dx+dy*m.dy,side=Math.abs(dx*m.dy-dy*m.dx);
  // Centre overlaps count only ahead of the player's centre. Use a swept disc
  // so the mouth accepts the near edge of a fish, including a diagonal graze.
  if(along< -p.r*T.feel.mouthOffset)return false;
  const cone=assisted?T.feel.aimCone:T.feel.cone;
  if(Math.atan2(Math.max(0,side-prey.r),along+prey.r)>cone)return false;
  const reach=p.r*T.feel.mouthLen*(assisted?T.feel.aimAssist:1)+(assisted?(p.biteReach??0):0);
  const end=Math.max(0,along-reach),back=Math.min(0,along);
  return end*end+back*back+side*side<=(m.r*(assisted?T.feel.aimAssist:1)+prey.r)**2;
}
export const autoMeal=(p,f)=>f.r<=p.r*T.feel.autoEatRatio&&Math.hypot(p.vx,p.vy)>T.feel.autoEatSpeed;

export function swimMeal(p,prey,contact=prey){
  if(autoMeal(p,prey))return true;
  if(!fitsMouth(p,prey))return false;
  const relativeSpeed=Math.hypot((prey.vx??0)-p.vx,(prey.vy??0)-p.vy);
  return relativeSpeed>T.feel.contactFeedSpeed&&touchesBody(p,contact);
}

export function tryDashBite(game,contact,prey){
  const p=game.player;
  if(!p.dashing||p.biteWindow>0||p.biteTimer>0||frenzyActive(game)||autoMeal(p,prey))return false;
  return touchesBody(p,contact)&&startBite(game,true);
}
export function tooBig(game,f){
  const p=game.player;
  // A group of large fish can overlap a single bite. Recoil once per swing.
  if(p.recoilBite===p.biteId)return;
  p.recoilBite=p.biteId;p.biteConnected=true;
  p.x-=Math.cos(p.angle)*T.feel.recoil;p.y-=Math.sin(p.angle)*T.feel.recoil;
  game.terrain.resolve(p,p.r,p.tier);
  game.emit('bite.tooBig',{x:f.x,y:f.y-f.r,angle:p.angle,kind:f.kind??f.key??f.type});
}
export function canEat(player, prey, options = {}) {
  if (prey.eaten || (options.bySize ? !fitsMouth(player,prey,Boolean(options.frenzy)) : prey.kind === 'abyss' || prey.tier < 0 || prey.tier > player.tier)) return false;
  if (prey.kind === 'royal' && prey.armored && !isBehind(player, prey) && !options.ignoreArmor) return false;
  return true;
}
export function eat(game, prey, golden=false) {
  if (prey.eaten) return;
  const spec = SPECIES[prey.kind] ?? SPECIES.fry; prey.eaten = true; prey.respawn = T.fish.respawn;
  if(prey.training)prepareTrainingMeal(game,prey);
  leaveRemains(game, prey);
  // Small schooling juveniles give size-appropriate food and frenzy charge per bite.
  const breed=prey.forageSite?.breed;
  game.addMem(spec.mem,breed?.food??spec.food,breed?'forage':prey.kind,breed?breed.food-FRENZY.chargePerMeal:0,prey.r);
  game.stats.eaten++; game.stats[prey.kind] = (game.stats[prey.kind] ?? 0) + 1;
  game.seen.add(prey.kind);
  game.emit('eat', { kind: prey.kind, combo: game.player.combo, x: prey.x, y: prey.y, golden, size:prey.r });
}
export function startBite(game, contact=false) {
  const p = game.player;
  const unlimited=frenzyActive(game);
  if(game.exploration){
    if(p.biteTimer>0)return false;
    p.weakBite=!unlimited&&p.dash<T.feel.biteCost;
    p.biteTimer=Math.max(T.feel.minCd,T.feel.biteCd-(p.feelChain||0)*.015);
    p.biteWindow=T.feel.biteWindow;p.biteSpan=p.biteTimer;p.biteId++;p.hitIds.clear();
    p.biteConnected=false;p.biteBuffer=0;p.contactBite=contact;
    if(!unlimited&&!contact)p.dash=Math.max(0,p.dash-T.feel.biteCost);
    const force=contact?0:T.feel.lunge*(p.weakBite?.28:1);
    p.vx+=Math.cos(p.angle)*force;p.vy+=Math.sin(p.angle)*force;
    const data={hit:false,x:p.x,y:p.y,angle:p.angle,weak:p.weakBite};
    game.emit('bite',data);
    if(p.weakBite)game.emit('bite.whiff',data);
    return true;
  }
  if (p.biteTimer > 0 || !unlimited&&p.dash < T.player.dashCostPerBite) return false;
  p.biteTimer = T.bite.cd; p.biteWindow = T.bite.hurtWindow; p.biteId++; p.hitIds.clear();
  if(!unlimited)p.dash -= T.player.dashCostPerBite;
  p.vx += Math.cos(p.angle) * T.bite.lunge; p.vy += Math.sin(p.angle) * T.bite.lunge;
  game.emit('bite', { hit: false, target: null });
  return true;
}
export function tickFeeding(game) {
  const p = game.player;
  if (game.state === 'SURFACE') return;
  const frenzy=frenzyActive(game);
  for (const f of game.fish) {
    if (f.eaten||f.frenzyMeal) continue;
    if(f.training&&!(p.biteWindow>0&&!p.contactBite))continue;
    const gold=frenzy&&!f.training&&canEat(p,f,{bySize:true,frenzy:true});
    if(game.exploration&&!gold){
      if(!inMouth(p,f,p.biteWindow>0))continue;
    }else{
      const reach=T.tiers[p.tier].reach+(p.biteWindow>0?T.bite.reachBonus+(p.biteReach??0):0);
      if(distance(p,f)>reach+f.r+(gold?FRENZY.reach:0))continue;
    }
    if(game.exploration&&[.25,.5,.75].some(t=>game.terrain.contains(p.x+(f.x-p.x)*t,p.y+(f.y-p.y)*t,3,2)))continue;
    if(game.exploration&&p.dashing&&!frenzy&&!SPECIES[f.kind]?.neutral&&!SPECIES[f.kind]?.surfaceOnly)tryDashBite(game,f,f);
    if(gold){
      catchMeal(game,f,eat);
      continue;
    }
    if (!game.exploration&&f.kind === 'abyss' && f.perfectStun && f.stun > 0 && p.biteWindow > 0 && !p.hitIds.has(f.id)) {
      p.hitIds.add(f.id); game.counterkill = { fish: f, remaining: SPECIES.abyss.counterkill.duration };
      game.cancelHeld(); game.emit('counterkill', { x: f.x, y: f.y, duration: SPECIES.abyss.counterkill.duration }); return;
    }
    if (f.kind === 'royal' && f.armored && !isBehind(p, f) && p.biteWindow > 0 && !p.hitIds.has(f.id) && (game.exploration?fitsMouth(p,f):p.tier>=f.tier)) {
      p.hitIds.add(f.id); f.armorHits++; game.emit('bite', { hit: true, target: f.kind, armor: true, x: f.x, y: f.y });
      if (f.armorHits >= SPECIES.royal.armorHits) { f.armored = false; f.action = 'recover'; f.stateT = 0; game.emit('fish.crack', { kind: f.kind, x: f.x, y: f.y }); }
      continue;
    }
    if (canEat(p, f,{bySize:game.exploration}) && ((game.exploration?swimMeal(p,f):f.kind==='fry') || p.biteWindow > 0)) {
      if (p.biteWindow>0&&p.hitIds.has(f.id)) continue;
      if(p.biteWindow>0)p.hitIds.add(f.id);eat(game, f);
      // Passive fry feeding must not repeatedly freeze swimming through a school.
      if (!game.exploration&&f.kind !== 'fry' && p.biteWindow > 0) game.hitstop = T.player.hitstop;
      if (p.biteWindow > 0) game.emit('bite', { hit: true, meal:game.exploration,target: f.kind, x: f.x, y: f.y });
    }else if(game.exploration&&p.biteWindow>0&&!fitsMouth(p,f)&&!p.hitIds.has(f.id)){
      p.hitIds.add(f.id);
      const defeated=chipExpeditionFish(game,f);
      if(defeated)eat(game,f);
      else if(defeated===null)tooBig(game,f);
    }
  }
}

import { TUNING as T } from '../../data/tuning.js';
import { SPECIES } from '../../data/species.js';
import { approach, clamp, normalize } from '../math.js';
import { EXPEDITION as E, FORMS, FRENZY, SURVIVAL as S } from '../../data/expedition.js';
import { frenzyActive } from './frenzy.js';
import { tickJetLaunch } from './jet-launch.js';
import { oceanCurrent } from '../../data/chart-life.js';
import { SKY_RULES } from '../../data/surface.js';

function moveInAir(game,dt,input) {
  const p=game.player,line=game.scene.waterline;
  p.dashing=false;
  if(input.x){
    p.dir=Math.sign(input.x);
    p.angle=Math.atan2(input.y||0,input.x);
    p.vx+=input.x*E.gravity*.35*(p.windFeather?1.25:1)*dt;
    p.vx=clamp(p.vx,-520,520);
  }else {
    if(input.y)p.angle=Math.atan2(input.y,0);
    p.vx*=Math.exp(-dt*.16);
  }
  p.vy+=E.gravity*dt;
  p.x+=p.vx*dt;p.y+=p.vy*dt;
  game.terrain.resolve(p,p.r,p.tier);
  if(p.y>=line&&p.vy>0){
    if(input.bite&&!p.tailUsed&&p.dash>=SKY_RULES.tailCost){
      p.dash-=SKY_RULES.tailCost;p.tailUsed=true;p.y=line-2;
      p.vy=-(p.breachThrust??E.breachSpeed)*Math.sqrt(SKY_RULES.breachBonus);
      game.emit('surface.tail',{x:p.x,y:line});if(game.surface){game.surface.notice='尾拍二段跃';game.surface.noticeUntil=game.time+2;}
      return;
    }
    p.airborne=false;p.breachCooldown=.4;
    p.vy=Math.min(p.vy*.52,470);
    game.emit('splash',{x:p.x,y:line,exit:false,power:.9});
  }
  p.dash=Math.min(T.player.dashMax,p.dash+SKY_RULES.dashGain*dt);
}

export function movePlayer(game, dt, input) {
  const p = game.player, haste = p.buffs.find(b => b.key === 'haste');
  if(p.formDriven)return;
  if(p.jetAssist&&game.scene.openWater){tickJetLaunch(game,dt,input);return;}
  if(p.airborne&&game.scene.openWater){moveInAir(game,dt,input);return;}
  const unlimited=frenzyActive(game);
  const wasDashing = p.dashing;
  if (!input.dash||unlimited) p.dashExhausted = false;
  else if (p.dash <= 0) p.dashExhausted = true;
  const direction = normalize(input.x || 0, input.y || 0);
  if (direction.x) p.dir = Math.sign(direction.x);
  if (direction.x || direction.y) p.angle = Math.atan2(direction.y, direction.x);
  p.dashing = Boolean(input.dash && (unlimited||!p.dashExhausted && p.dash > 0) && (direction.x || direction.y));
  if (game.state === 'SURFACE' && p.singing) p.dashing = false;
  if (p.dashing && p.singing) { game.breakSong(); p.singing = false; }
  if (p.dashing && !wasDashing) { p.dashPassTimer = SPECIES.manta.dashPassInvulnerable; game.emit('dash', { x: p.x, y: p.y }); }
  if (p.dashing) game.stats.dashSeconds += dt;
  let speed = T.tiers[p.tier].speed * (1 + (game.meta.upg?.fin ?? 0) * T.upgrade.fin);
  if (p.dashing) speed = T.player.dashSpeed;
  if(game.exploration)speed=(p.dashing?E.dashSpeed:E.swimSpeed+p.tier*24)*(p.speedMul??1);
  if(game.scene.openWater){
    if(direction.y<-.35&&p.buffs.some(b=>b.key==='foamPearl'))speed*=1.55;
    if(direction.y>.4&&p.dashing&&p.buffs.some(b=>b.key==='ballastWeight'))speed*=2.15;
    if(p.dashing&&!wasDashing&&p.buffs.some(b=>b.key==='echoPrism')){
      game.targetGrace=Math.max(game.targetGrace,1.8);
      p.prismTrail={x:p.x,y:p.y,until:game.time+1.8};
    }
  }
  if (p.frenzy > 0) speed *= T.combo.frenzySpeed;
  if (p.formCast?.phase === 'charge') speed *= .68;
  if(game.surface?.net)speed*=.22;
  if (p.singing) speed *= haste ? haste.singingSpeedMul : T.player.singSpeedMul;
  else if (haste) speed *= haste.speedMul;
  if (p.biteWindow > 0 && !p.contactBite) speed += game.exploration?T.feel.lunge*(p.weakBite?.28:1):T.bite.lunge;
  let attackDir=direction;
  if(p.biteWindow>0&&!direction.x&&!direction.y){
    attackDir=game.exploration?{x:Math.cos(p.angle),y:Math.sin(p.angle)}:{x:p.dir,y:0};
  }
  const flow = game.scene.chartCurrents && oceanCurrent(game.scene,p.x,p.y,game.time);
  p.vx = approach(p.vx, attackDir.x * speed + (flow?.x ?? 0), T.player.accel, dt);
  p.vy = approach(p.vy, attackDir.y * speed + (flow?.y ?? 0), T.player.accel, dt);
  p.x += p.vx * dt; p.y += p.vy * dt;
  if(game.scene.openWater&&p.y<=game.scene.waterline){
    const line=game.scene.waterline;
    if(p.vy<0&&direction.y<-.2&&!(p.breachCooldown>0)){
      const boosted=p.dashing,bonus=FORMS[p.form]?.breachBonus??1;
      const momentum=Math.min(1,Math.abs(p.vy)/(boosted?E.dashSpeed:E.swimSpeed));
      const thrust=(boosted?E.breachSpeed*(.94+.10*momentum)*(1+(p.speedMul-1)*.25):320+110*momentum)*bonus*(p.buffs.some(b=>b.key==='foamPearl')?1.42:1)*(p.windFeather?1.25:1);
      p.tailUsed=false;p.breachThrust=thrust;
      p.airborne=true;
      p.vy=-thrust;
      if(p.dashing&&!unlimited)p.dash=Math.max(0,p.dash-8);
      game.emit('splash',{x:p.x,y:line,exit:true,power:boosted?1:.5});
    }else {p.y=line;p.vy=Math.max(0,p.vy);}
  }
  game.terrain.resolve(p, p.r, p.tier);
  const regen = T.player.dashRegen * (haste?.dashRegenMul ?? 1);
  if(!unlimited)p.dash = clamp(p.dash + (p.dashing ? -(p.dashDrain??T.player.dashDrain) : regen) * dt, 0, T.player.dashMax);
  // A held exhausted button must not alternate dash/swim every time regen adds a fraction.
  if (!unlimited&&p.dashing && p.dash <= 0) p.dashExhausted = true;
}
export function tickResources(game, dt) {
  const p = game.player;
  const wasFrenzy=p.frenzy>0;
  const wasBiting=p.biteWindow>0;
  for (const key of ['biteTimer','biteWindow','invuln','hurtTimer','comboTimer','frenzy','songCooldown','dashPassTimer']) p[key] = Math.max(0, p[key] - dt);
  if (!p.comboTimer) p.combo = 0;
  p.breath = clamp(p.breath + (p.singing ? -T.player.breathDrain : T.player.breathRegen) * dt, 0, p.maxBreath);
  if (p.breath <= 0 && p.singing) game.breakSong();
  if(game.exploration){
    if(wasBiting&&!p.biteWindow&&!p.biteConnected&&!p.weakBite)
      game.emit('bite.whiff',{x:p.x,y:p.y,angle:p.angle});
    if(p.chew){p.chew.t+=dt;if(p.chew.t>.4)p.chew=null;}
    if(p.comboTimer<=0){p.bitePace=Math.max(0,(p.bitePace||0)-dt);if(!p.bitePace)p.feelChain=0;}
    if(p.stability<25||p.hp/p.maxHp<.28){
      const danger=Math.max(1-p.stability/25,1-p.hp/(p.maxHp*.28));
      p.heartbeat=(p.heartbeat||0)-dt;
      if(p.heartbeat<=0){p.heartbeat=60/(72+24*Math.max(0,1-p.hp/(p.maxHp*.28)));game.emit('feel.heartbeat',{danger});}
    }else p.heartbeat=0;
    if(wasFrenzy&&!p.frenzy){
      p.frenzyCooldown=FRENZY.cooldown;p.frenzyFade=FRENZY.exitFade;
      game.emit('frenzy.end',{x:p.x,y:p.y});
    }else{
      p.frenzyCooldown=Math.max(0,(p.frenzyCooldown??0)-dt);
      p.frenzyFade=Math.max(0,(p.frenzyFade??0)-dt);
    }
    p.breachCooldown=Math.max(0,(p.breachCooldown??0)-dt);
    p.frenzyElapsed=p.frenzy>0||p.frenzyFade?(p.frenzyElapsed??0)+dt:0;
    const depth=Math.max(0,p.y-(game.scene.waterline??p.y));
    game.stats.maxDepth=Math.max(game.stats.maxDepth??0,Math.round(depth/10));
    if(!p.frenzy){
      const drain=S.hungerBase+depth*S.hungerDepth+(p.dashing?S.hungerDash:0);
      p.stability=Math.max(0,p.stability-drain*(game.state==='BOSS'?S.bossHunger:1)*dt);
      if(!p.stability){p.hp=Math.max(0,p.hp-p.maxHp*S.starveDamage*dt);if(!p.hp)game.stats.lastKiller='hunger';}
    }
    return;
  }
  if (game.state === 'DEEP') {
    if (!p.frenzy) p.stability = Math.max(0, p.stability - T.stability.drain * game.stabilityPressure * (1 - (game.meta.upg?.belly ?? 0) * T.upgrade.belly) * dt);
    if (!p.stability) game.finish('FADED');
  }
  if (game.state === 'SURFACE' && p.breath <= 0) {
    p.stability = Math.max(0, p.stability - T.player.surfaceExhaustDrain * dt);
    p.hp = Math.max(0, p.hp - T.player.surfaceExhaustDamage * dt);
  }
}

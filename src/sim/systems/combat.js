import { TUNING as T } from '../../data/tuning.js';
import { EXPEDITION as E } from '../../data/expedition.js';
import { distance, isBehind, pointSegmentDistance } from '../math.js';
import { biteDamage, mouthOf, startBite } from './feeding.js';
import { duelBiteContact } from './duel-contact.js';
import { text } from '../../data/dialogue.js';
import { W, H, tickDuel } from './chart-duel.js';
import { tickWakes } from './duel-wake.js';
import { coverInZone, advanceDuelStage, duelFrame, duelToWorld, worldToDuel, playerInDuel } from './duel-stage.js';
import { beginAttack, tickAttack, tickProjectiles } from './boss-attacks.js';
export function openBossGate(game) {
  const b = game.boss;
  if (!b || b.down || b.gate || b.resist > 0) return;
  b.attack = null; b.bullets.length = 0; b.areas.length = 0;
  const beatSeconds = game.song?.beatSeconds ?? game.song?.beatDuration ?? .6;
  b.gate = { age: 0, beats: T.boss.gateBeats, openedAt: game.time, duration: T.boss.gateTell + T.boss.gateBeats * beatSeconds };
  b.state = 'gate'; b.gateTimer = b.gate.duration; b.resist = 0;
  // A scripted answer must be startable even if the previous phase ended on a
  // Perfect release. Resource management still matters: breath is not refilled.
  game.song.cooldown = 0;
  if (game.player.breath < T.player.breathDrain * T.boss.gateBeats * beatSeconds) game.emit('notify', { text: text('hint.lowBreath'), ttl: T.boss.gateTell });
  game.emit('boss.gate', { key: b.key, phase: b.phase, beats: b.gate.beats, duration: b.gate.duration });
}
export function resolveBossGate(game, quality) {
  const b = game.boss;
  if (!b?.gate) return false;
  b.gate = null; b.resist = 0; b.gateTimer = 0;
  game.stats.gatePerfects = quality === 'Perfect' ? game.stats.gatePerfects + 1 : 0;
  game.stats.maxGatePerfects = Math.max(game.stats.maxGatePerfects, game.stats.gatePerfects);
  if (quality === 'Perfect' || quality === 'Good') {
    b.gateOpen = (quality === 'Perfect' ? T.boss.perfectOpen : T.boss.goodOpen) + (game.melodyCount >= 3 ? T.boss.melodyBonus : 0);
    b.stun = b.gateOpen; b.phaseGate = true; b.gateHits++; b.state = 'vulnerable';
    game.emit('notify', { text: text(quality === 'Perfect' ? 'hint.gatePerfect' : 'hint.gateGood'), ttl: 2 });
  } else {
    b.resist = T.boss.missResist; b.recovery = 0; b.state = 'counter';
    const skill = b.spec.skills.find(s => s.key === b.spec.counterSkill) ?? b.spec.skills[0]; beginAttack(game, skill);
  }
  const awakening = b.key === 'claude' && b.phase === 3 && quality === 'Perfect' && game.awakeningUnlocked && !game.awakeningPlayed;
  game.emit('boss.gate.result', { key: b.key, phase: b.phase, quality, duration: b.gateOpen, awakening });
  if (awakening) {
    game.awakeningPlayed = true;
    game.emit('awakening', { boss: b.key, key: b.key, phase: b.phase, quality, time: game.time, duration: T.awakening.duration,
      melodies: ['grok','qwen','gemini','zhipu','claude'] });
  }
  return true;
}
function nextPhase(game) {
  const b = game.boss;
  b.phase++; b.phaseGate = false; b.attacksDone = 0; b.gate = null; b.attack = null; b.bullets.length = 0; b.areas.length = 0;
  b.recovery = T.boss.transitionRest; b.stun = 0; b.resist = 0; b.state = 'transition';
  game.emit('boss.phase', game.exploration?{key:b.key,phase:b.phase,silentStory:true}:{key:b.key,phase:b.phase});
}
export function hitBoss(game) {
  const b = game.boss, p = game.player;
  if (!b || b.down || b.hidden > 0 || b.gate) return;
  const dashContact=game.exploration&&b.duel&&p.dashing&&p.biteWindow<=0&&p.biteTimer<=0;
  if(!dashContact&&(p.biteWindow<=0||p.hitIds.has('boss')))return;
  let impact=b;
  if(game.exploration&&b.duel){
    impact=duelBiteContact(p,b,b.duel,W,H,{bodyOnly:dashContact,terrain:game.terrain});
    if(!impact||dashContact&&!startBite(game,true))return;
    if(b.invuln>0){
      // Contact during recovery is audible once. Leave the attack open so it can
      // still deal damage when the short protection ends during this same bite.
      if(!p.hitIds.has('boss-guard')){
        p.hitIds.add('boss-guard');
        game.emit('bite',{hit:true,armor:true,target:b.key,...impact});
      }
      return;
    }
  }else if(b.invuln>0||distance(b,p)>b.r+T.tiers[p.tier].reach+T.bite.reachBonus+(p.biteReach??0))return;
  p.hitIds.add('boss');
  if (!game.exploration&&p.tier < T.boss.tierMin) { game.emit('notify', { text: text('ui.small'), ttl: 2 }); return; }
  let damage = biteDamage(p, { ...b, action: b.recovery > 0 ? 'recover' : b.state });
  if (p.tier === 2) damage *= T.boss.tier2Mul;
  damage *= b.instrumentMul;
  if(b.duel)damage*=b.duel.b.weak>0?1.25:.40;
  else if(game.exploration)damage*=b.attack?.mode==='charge'?.72:1;
  const struck=damageBoss(game,damage,{impact,back:isBehind(p,b),stop:game.exploration?T.feel.hitstop[3]:T.player.hitstop});
  if(struck&&game.exploration){
    p.biteConnected=true;
    const mouth=mouthOf(p);
    game.emit('bite.impact',{x:impact.x,y:impact.y,angle:p.angle,mouthX:mouth.x,mouthY:mouth.y,tier:3,shake:T.feel.shake[3]});
    if(!b.down)game.mealSlow=.12;
  }
}
export function damageBoss(game,damage,{impact,back=false,stop=0,counter=false}={}){
  const b=game.boss;
  if(!b||b.down||b.hidden>0||b.invuln>0&&!counter||b.gate)return false;
  if(game.exploration)b.phaseGate=true;
  const floor = b.segmentHp * (3 - b.phase);
  const before=b.hp;
  const changingPhase=b.duel&&(b.duel.travel||b.phase>b.duel.phase);
  b.hp = Math.max(b.phaseGate&&!changingPhase ? floor : floor + 1, b.hp - damage); b.invuln = T.boss.iframe;
  if(changingPhase&&b.hp===before)return false;
  if(b.duel)b.duel.b.flash=.18;
  game.emit('boss.hurt', { key: b.key, amount: before-b.hp, back, x: impact?.x??b.x, y: impact?.y??b.y });
  game.hitstop = Math.max(game.hitstop,stop);
  if (!b.phaseGate && b.hp <= floor + 1) openBossGate(game);
  else if (b.hp <= floor && b.phase < 3) nextPhase(game);
  else if (b.hp <= 0 && b.phase === 3) defeatBoss(game);
  return true;
}
export function defeatBoss(game) {
  const b = game.boss;
  if (!b || b.down) return;
  b.down = true; b.hp = 0; b.attack = null; b.gate = null; b.bullets.length = 0; b.areas.length = 0;
  b.state = 'defeated'; b.defeatTimer = game.exploration?E.bossDefeat:T.run.defeat; game.cancelHeld();
  game.stats.downs[b.key] = (game.stats.downs[b.key] ?? 0) + 1;
  game.emit('boss.down', { key: b.key, ...b.spec.defeat, duration: b.defeatTimer, subtitleAt: b.spec.defeat.lineAt ?? 0, ...(game.exploration?{silentStory:true}:{}) });
  if(game.exploration){game.hitstop=0;game.mealSlow=0;game.onBossDown();}
}
export function tickInstruments(game, dt) {
  const b = game.boss, p = game.player, rule = b.spec.instrument;
  for (const i of game.entities.instruments) {
    i.cd = Math.max(0, i.cd - dt);
    const reachable = i.w ? pointSegmentDistance(p, { x: i.x - i.w / 2, y: i.y }, { x: i.x + i.w / 2, y: i.y }) <= p.r + T.bite.reachBonus : distance(i, p) <= (i.r ?? 30) + T.world.instrumentReach;
    if (i.cd || p.biteWindow <= 0 || p.hitIds.has(i.id) || !reachable) continue;
    p.hitIds.add(i.id); i.cd = rule.cooldown ?? T.boss.instrumentCd;
    b.instrumentHits.push({ id: i.id, time: game.time });
    const interval = rule.window ?? T.bossAttack.instrumentWindow;
    b.instrumentHits = b.instrumentHits.filter(hit => game.time - hit.time <= interval);
    const count = new Set(b.instrumentHits.map(hit => hit.id)).size;
    const phase = game.song?.phase ?? 0, beat = Math.abs(phase - Math.round(phase));
    const perfectWindow = game.melodyCount >= 3 ? T.song.responsePerfect : T.song.perfect;
    const sameBeat = b.key === 'zhipu' ? Math.abs(game.time - (b.lastStoneAt ?? -Infinity)) <= perfectWindow
      : beat * (game.song?.beatSeconds ?? .6) <= perfectWindow;
    const success = count >= (rule.required ?? 1) && (b.key !== 'claude' || (p.singing && sameBeat));
    let stun = rule.singleStun ?? (b.key === 'qwen' ? .4 : b.key === 'claude' ? .5 : 0);
    if (success) { stun = b.key === 'claude' ? rule.onSameBeatSong.vulnerable : Math.max(rule.stun ?? 0, rule.vulnerable ?? 0); if (b.key === 'zhipu' && sameBeat) stun = rule.onSameBeat.stopAttacks; b.instrumentHits.length = 0; }
    if (stun) { b.stun = Math.max(b.stun, stun); b.attack = null; }
    if (success && b.key !== 'zhipu') { b.gateOpen = Math.max(b.gateOpen, b.key === 'claude' ? rule.onSameBeatSong.vulnerable : (rule.vulnerable ?? stun)); b.instrumentMul = rule.damageMul ?? 1.25; }
    if (success && (rule.clearProjectiles || ['qwen','claude'].includes(b.key))) { b.bullets.length = 0; b.areas.length = 0; }
    game.emit('instrument.hit', { key: i.key, boss: b.key, success, sameBeat, count, x: i.x, y: i.y });
  }
}
const telegraphs=new Set(['aim','fanTell','kilnTell','silk','tailTell','trace']);
function tickExpeditionDuel(game,dt){
  const boss=game.boss,duel=boss.duel,p=game.player;
  if(boss.timer<T.boss.intro)return;
  tickWakes(game,dt);
  if(game.deathScene)return;
  if(advanceDuelStage(game,dt)){
    hitBoss(game);
    return;
  }
  const frame=duelFrame(game.scene,duel),at=worldToDuel(frame,p.x,p.y);
  const previous=worldToDuel(frame,p.prevX,p.prevY);
  const wasWaiting=duel.waiting;
  duel.waiting=!playerInDuel(frame,p);
  if(duel.waiting){
    // Keep the attack clock and its hazards together when the player leaves.
    Object.assign(duel.p,at);
    duel.pendingSong=false;boss.attack=null;boss.state='waiting';
    hitBoss(game);
    return;
  }
  duel.reentryGrace=wasWaiting ? .45 : Math.max(0,(duel.reentryGrace??0)-dt);
  duel.roomCover??=coverInZone(game.terrain,frame);
  // Attack poses authored at the sides of the composition can meet a painted
  // arch. Land their core on the near water side before hit tests and drawing.
  duel.fitActor??=actor=>{
    const at=duelToWorld(frame,actor.x,actor.y),padding=boss.r*.42;
    if(!game.terrain.contains(at.x,at.y,padding))return;
    game.terrain.resolve(at,padding);
    Object.assign(actor,worldToDuel(frame,at.x,at.y));
  };
  duel.arenaScale=frame.scale;
  tickDuel(duel,dt,{cover:duel.roomCover,player:{...at,prevX:previous.x,prevY:previous.y,r:p.r/(frame.scale??1)},
    phase:boss.phase,bite:p.biteWindow>0,biteId:p.biteId,sing:duel.pendingSong,stunned:boss.stun>0});
  duel.pendingSong=false;
  Object.assign(boss,duelToWorld(frame,duel.b.x,duel.b.y));
  boss.dir=duel.b.dir;
  boss.recovery=duel.b.weak;
  boss.state=boss.recovery?'vulnerable':duel.step;
  const active=duel.step!=='rest'&&duel.step!=='open'&&boss.stun<=0;
  if(!active)boss.attack=null;
  else {
    const solo=duel.harpMove;
    const key=solo?solo.kind+'-'+solo.stage:duel.step;
    if(boss.attack?.skill?.key!==key){
      const warn=telegraphs.has(key)||key.endsWith('Tell')||solo?.stage==='listen'||solo?.stage==='tell';
      boss.attack={mode:warn?'windup':'release',skill:{key}};
      boss.sequence++;
    }
  }
  for(const cue of duel.sounds)game.emit('duel.cue',{cue,key:boss.key,x:boss.x,y:boss.y});
  if(duel.counterDamage)damageBoss(game,boss.maxHp*duel.counterDamage/100,{counter:true});
  if(duel.hurt&&!duel.reentryGrace&&!boss.down)game.damagePlayer(duel.hurt,'boss.'+duel.step,boss);
  if(!game.ended)hitBoss(game);
}
export function tickBoss(game, dt) {
  const b = game.boss;
  if (!b) return;
  b.prevX = b.x; b.prevY = b.y; b.timer += dt;
  if (b.down) {
    b.defeatTimer=Math.max(0,b.defeatTimer-dt);
    if(b.duel)b.duel.endT=E.bossDefeat-b.defeatTimer;
    if(!b.defeatTimer&&!game.exploration)game.finish('CLEARED');
    return;
  }
  for (const key of ['invuln','resist','stun','gateOpen','hidden']) b[key] = Math.max(0, b[key] - dt);
  if(b.duel){tickExpeditionDuel(game,dt);return;}
  b.hiddenPlayerTime = game.player.buffs.some(buff => buff.key === 'smoke') ? (b.hiddenPlayerTime ?? 0) + dt : 0;
  if (distance(b, game.player) > T.boss.disengage || b.hiddenPlayerTime > T.boss.hiddenDisengage) {
    b.x = b.home.x; b.y = b.home.y; b.attack = null; b.gate = null; b.bullets.length = 0; b.areas.length = 0;
    b.recovery = T.boss.transitionRest; b.state = 'return'; return;
  }
  if (!b.gateOpen) b.instrumentMul = 1;
  tickInstruments(game, dt); hitBoss(game);
  if (b.down) return;
  if (b.gate) { b.gate.age += dt; b.gateTimer = Math.max(0, b.gate.duration - b.gate.age); if (!b.gateTimer) resolveBossGate(game, 'Miss'); return; }
  tickProjectiles(game, dt);
  if (b.stun > 0) return;
  if (b.recovery > 0) { b.recovery = Math.max(0, b.recovery - dt); return; }
  if (!game.exploration&&!b.phaseGate && b.attacksDone >= T.boss.gateAfterAttacks && !b.resist) { openBossGate(game); return; }
  if (b.attack) tickAttack(game, dt);
  else {
    const skills = b.spec.phases[b.phase - 1].attacks;
    beginAttack(game, skills[b.sequence++ % skills.length]);
  }
}

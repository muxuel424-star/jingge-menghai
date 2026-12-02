import { TUNING as T } from '../data/tuning.js';
import { SPECIES } from '../data/species.js';
import { WILDLIFE } from '../data/habitats.js';
import { FORMS, FRENZY, SONG_PULSE, SURVIVAL } from '../data/expedition.js';
import { tickMeals } from './systems/frenzy.js';
import { tickHabitats, singToHabitats } from './systems/habitats.js';
import { absorbFormHit } from './systems/form-skills.js';
import { tickSurface } from './systems/surface.js';
import { LEVELS, BOSSES, text } from '../data/index.js';
import { RNG } from './rng.js';
import { EventBus } from './bus.js';
import { Song } from './song.js';
import { createPlayer } from './entities/player.js';
import { createFish } from './entities/fish.js';
import { createBoss } from './entities/boss.js';
import { clamp, normalize, distance } from './math.js';
import { setupWorld, respawnFish, enforceTierGates, tickBreakables } from './systems/world.js';
import { movePlayer, tickResources } from './systems/movement.js';
import { tickItems, applyItem } from './systems/items.js';
import { tickFish, tickNightmares } from './systems/ecology.js';
import { tickEmergence } from './systems/emergence.js';
import { startBite, tickFeeding, eat } from './systems/feeding.js';
import { expeditionFill, mealFeedback } from './systems/mealsize.js';
import { tickDreams, applySongRelease } from './systems/dreams.js';
import { tickHazards } from './systems/hazards.js';
import { tickBoss, resolveBossGate, openBossGate, defeatBoss } from './systems/combat.js';
import { createStats, chooseMissions, makeResult } from './systems/scoring.js';

export const STATES = Object.freeze({ TITLE: 'TITLE', BRIEF: 'BRIEF', SURFACE: 'SURFACE', DESCENT: 'DESCENT', DEEP: 'DEEP', BOSS: 'BOSS', DAWN: 'DAWN' });
const EMPTY_INPUT = Object.freeze({ x: 0, y: 0, dash: false, bite: false, sing: false, skill: false });
const findLevel = key => LEVELS.find(l => l.key === key || l.level === Number(key) || `level-0${l.level}` === key) ?? LEVELS[0];
export class Game {
  constructor({ level = 'bay', seed = 1, meta = {}, bus } = {}) {
    this.meta = meta; this.seed = seed; this.rng = new RNG(seed); this.bus = bus ?? new EventBus();
    this.level = findLevel(typeof level === 'object' ? level.key : level); this.levelKey = this.level.key;
    this.events = []; this.state = STATES.TITLE; this.nextId = 1; this.runSerial = 0;
    this.player = createPlayer(this.level.surface.spawn, meta); this.stats = createStats();
    this.storyFragments = new Set(); this.melodies = new Set(); this.seen = new Set(); this.usedShortcuts = new Set();
    this.time = 0; this.surfaceTime = 0; this.deepTime = 0; this.descentTime = 0; this.stateTime = 0;
    this.pearls = 0; this.delivered = 0; this.boss = null; this.result = null; this.ended = false;
    this.accumulator = 0; this.input = { ...EMPTY_INPUT }; this.conditions = {}; this.loopCount = 0; this.stillTime = 0;
    this.currentBeat = null; this.taught = new Set();
    this.setPressure(); this.createSong(); setupWorld(this, this.level.surface);
  }
  get fish() { return this.entities.fish; }
  get storyCount() { return this.storyFragments.size; }
  get melodyCount() { return this.melodies.size; }
  get songRadius() { return (this.song?.radius ?? T.song.radius) * (this.exploration ? (FORMS[this.player?.form]?.songRadius ?? 1) : 1); }
  get chain() { return this.entities.dreamChain; }
  get buffs() { return this.player.buffs; }
  get assisted() { return Boolean(this.meta.settings?.assistance && this.meta.levels?.[this.level.level]?.failures >= T.assistance.requiredFailures); }
  get stabilityPressure() { return T.pressure[Math.max(0, this.pressure - 1 - (this.assisted ? T.assistance.pressureReduction : 0))].stability; }
  get damageMultiplier() { return this.assisted ? this.stabilityPressure / this.pressureConfig.stability : 1; }
  get awakeningUnlocked() {
    if (this.meta.unlocks?.awakening) return true;
    return LEVELS.every(level => {
      if (level.level === this.level.level && this.melodyCount >= T.awakening.fragmentsPerDream) return true;
      const saved = this.meta.levels?.[level.level];
      return new Set(saved?.melodyIds ?? []).size >= T.awakening.fragmentsPerDream || saved?.melody >= T.awakening.fragmentsPerDream;
    });
  }
  setPressure() { this.pressure = clamp(this.level.pressure, 1, T.pressure.length); this.pressureConfig = T.pressure[this.pressure - 1]; }
  createSong() { this.song = new Song({ level: this.level.level, rng: this.rng, echo: this.meta.upg?.echo ?? 0, onEvent: (type, payload) => this.onSong(type, payload) }); }
  emit(type, payload = {}) {
    if(this.exploration&&type==='eat')payload=mealFeedback(this,payload);
    if(this.exploration&&type==='bite'&&payload.hit)this.player.biteConnected=true;
    this.events.push({type,...payload});this.bus.emit(type,payload);
  }
  onSong(type, payload) {
    const radMul = this.exploration ? (FORMS[this.player?.form]?.songRadius ?? 1) : 1;
    const radius = payload.radius ? payload.radius * radMul : payload.radius;
    this.emit(type, radius ? { ...payload, radius } : payload);
    if (type !== 'song.release') return;
    const quality = String(payload.quality).charAt(0).toUpperCase() + String(payload.quality).slice(1).toLowerCase();
    this.player.singing = false;
    this.player.breath = Math.max(0, this.player.breath - (payload.breathPenalty ?? 0));
    applySongRelease(this, quality, radius, payload.stun);
    singToHabitats(this,quality,radius);
    if (payload.memBonus && ['DEEP','BOSS'].includes(this.state)) this.addMem(payload.memBonus, 0, 'song');
    if (quality === 'Perfect' && this.scene.fragments?.some(f => f.condition === 'perfectSong' && distance(this.player, f) <= this.songRadius)) this.conditions.perfectSong = true;
    if (this.boss?.gate) resolveBossGate(this, quality);
  }
  cancelHeld() {
    this.input = { ...EMPTY_INPUT }; this.song?.cancel('state'); this.blockHeld = true;
    if (this.player) { this.player.singing = false; this.player.dashing = false; this.player.biteWindow = 0;this.player.biteBuffer=0;this.player.biteHeld=false; }
  }
  breakSong() { this.song?.cancel('dash'); this.player.singing = false; this.emit('song.break', {}); }
  tickSong(dt) {
    const p=this.player;
    this.song.step(dt, { held: this.input.sing, canSing: p.breath > 0 && !p.dashing,
      response: this.melodyCount >= 3, x: p.x, y: p.y });
    p.singing = Boolean(this.song.active);
  }
  transition(next) {
    if (next === this.state || (this.state === STATES.DAWN && next === STATES.DAWN)) return false;
    const from = this.state; this.cancelHeld(); this.state = next; this.stateTime = 0;
    if (next === STATES.DESCENT) this.descentTime = 0;
    if (next === STATES.DEEP) this.enterDeep();
    this.emit('state.change', { from, to: next, ...(next === STATES.DAWN && this.result ? { outcome:this.result.outcome } : {}) }); return true;
  }
  start(key = this.level.key, { retry = false } = {}) {
    const previousLevel = this.level.key, previousResult = this.result;
    const nextLevel = findLevel(key), saved = this.meta.levels?.[nextLevel.level];
    const keep = retry && previousLevel === nextLevel.key;
    const knownFragments = retry ? [0,1,2].filter(id => saved?.fragments?.[id]) : [];
    const knownMelodies = retry ? (Array.isArray(saved?.melodyIds) ? saved.melodyIds.filter(id => [0,1,2].includes(id)) : saved?.melody >= 3 ? [0,1,2] : []) : [];
    const fragments = new Set([...knownFragments, ...(keep ? this.storyFragments : [])]);
    const melodies = new Set([...knownMelodies, ...(keep && previousResult?.outcome === 'DEVOURED' ? this.melodies : [])]);
    const delivered = keep ? this.delivered : 0;
    this.cancelHeld(); this.level = findLevel(key); this.levelKey = this.level.key; this.setPressure();
    this.rng = new RNG(this.seed); this.runSerial++; this.nextId = 1; this.events.length = 0;
    this.storyFragments = fragments; this.melodies = melodies; this.seen = new Set(); this.usedShortcuts = new Set();
    this.stats = createStats();
    this.delivered = delivered; this.pearls = 0; this.result = null; this.ended = false; this.boss = null;
    this.time = 0; this.surfaceTime = 0; this.deepTime = 0; this.stateTime = 0; this.accumulator = 0; this.descentTime = 0;
    this.conditions = {}; this.stillTime = 0; this.loopCount = 0; this.hitstop = 0; this.evolutionTimer = 0; this.counterkill = null; this.souvenir = null; this.targetGrace = 0; this.lastGateHint = -Infinity;
    this.currentBeat = null; this.taught = new Set(); this.awakeningPlayed = false;
    this.player = createPlayer(this.level.surface.spawn, this.meta); this.createSong();
    setupWorld(this, this.level.surface); this.missions = chooseMissions(this); this.riftOpen = false;
    this.state = STATES.TITLE; this.transition(retry ? STATES.DESCENT : STATES.BRIEF); return this;
  }
  begin() { if (this.state === STATES.BRIEF) this.transition(STATES.SURFACE); return this; }
  confirmBrief() { return this.begin(); }
  retry() { return this.start(this.level.key, { retry: true }); }
  enterDeep() {
    this.player = createPlayer(this.level.deep.spawn, this.meta, this.delivered);
    this.createSong(); setupWorld(this, this.level.deep); this.conditions = {}; this.loopCount = 0; this.stillTime = 0; this.currentBeat = null;
    this.emit('notify', { text: text('hint.deep'), ttl: 4 });
  }
  enterBoss(makeRoom) {
    if (this.state !== STATES.DEEP) return false;
    const lowTierFallback = !this.exploration && this.deepTime >= T.run.bossFallback && this.player.tier < T.boss.tierMin;
    const spec = BOSSES[this.level.boss], arena = spec.arena;
    let scene = { ...arena, layer: 'boss', theme: this.level.key, width: arena.width, height: arena.height, solids: arena.cover ?? [], instruments: arena.instruments, spawn: { x: arena.width * .22, y: arena.height * .55 }, mainPath: [] };
    if(makeRoom)scene=makeRoom(this.region,scene);
    setupWorld(this, scene); this.player.x = scene.spawn.x; this.player.y = scene.spawn.y; this.player.prevX = this.player.x; this.player.prevY = this.player.y;
    if(this.exploration){this.player.vx=this.player.vy=0;this.player.airborne=false;}
    this.boss = createBoss(spec, { x: arena.width * .72, y: arena.height * .5 });
    this.boss.instrument = this.entities.instruments[0] ?? null;
    this.transition(STATES.BOSS);
    if (lowTierFallback) {
      const count = Math.ceil((T.tiers[T.boss.tierMin].mem - this.player.mem) / T.mem.crystal);
      const columns = T.boss.fallbackFoodColumns, gap = T.boss.fallbackFoodGap;
      for (let index = 0; index < count; index++) {
        const item = { id: this.nextId++, key: 'crystal', x: scene.spawn.x + T.boss.fallbackFoodOffset + index % columns * gap, y: scene.spawn.y + (Math.floor(index / columns) - Math.floor(count / columns) / 2) * gap, collected: false };
        this.terrain.resolve(item, T.world.pickupRadius / 2, T.boss.tierMin); this.entities.pickups.push(item);
      }
      this.emit('notify', { text: text('hint.bossFallback'), ttl: T.run.defeat });
    }
    this.emit('boss.enter', this.exploration?{key:this.boss.key,silentStory:true}:{key:this.boss.key}); return true;
  }
  skipDescent() {
    if (this.state === STATES.DESCENT) this.descentTime = Math.max(this.descentTime, T.run.descent - T.run.descentSkip);
    else if (this.boss?.down) this.boss.defeatTimer = 0;
    else if (this.evolutionTimer > 0) this.evolutionTimer = Math.min(this.evolutionTimer, T.player.evolutionSkip);
  }
  collectMelody(id) {
    if (this.melodies.has(id)) return false;
    this.melodies.add(id); const melody = this.entities.melodies.find(m => m.id === id); if (melody) melody.collected = true;
    this.stats.melodies++; this.emit('melody.collect', { id, count: this.melodyCount, x: melody?.x ?? this.player.x, y: melody?.y ?? this.player.y }); return true;
  }
  checkCondition(condition) {
    if (!condition) return true;
    if (condition === 'lowPass') return this.player.y > this.scene.height * .65;
    return Boolean(this.conditions[condition]);
  }
  releaseDreams(position, count) {
    for (let i = 0; i < count; i++) {
      const f = createFish('dreamfish', position.x + this.rng.range(-80, 80), position.y + this.rng.range(-60, 60), this.nextId++, this.rng);
      this.terrain.resolve(f, f.r, 2); this.fish.push(f);
    }
  }
  scatterDreams(count = T.chain.scatterOnHit, swallowed = false) {
    const lost = this.chain.splice(Math.max(0, this.chain.length - count));
    if (!swallowed) for (const f of lost) this.releaseDreams(f, 1);
    if (lost.length) this.emit('dream.scatter', { count: lost.length, swallowed }); return lost.length;
  }
  addMem(amount, food, kind = 'fry', bonusCharge = 0, mealRadius=SPECIES[kind]?.radius??WILDLIFE[kind]?.r) {
    const p = this.player;
    p.mem += amount * (this.state === STATES.DEEP && kind !== 'song' && this.storyCount >= T.collection.completeFragments ? 1 + T.collection.memBonus : 1);
    if (kind !== 'song') {
      const fill = this.exploration ? expeditionFill(this,mealRadius) : food;
      const heal = this.exploration ? Math.max(T.player.hpPerFood, food * SURVIVAL.healPerFood) : T.player.hpPerFood;
      p.stability = Math.min(100, p.stability + fill); p.hp = Math.min(p.maxHp, p.hp + heal);
      if(this.exploration&&food>0)p.songCharge=Math.min(1,p.songCharge+SONG_PULSE.biteCharge);
      p.combo = p.comboTimer > 0 ? p.combo + 1 : 1; p.comboTimer = T.combo.window;
      this.stats.maxCombo = Math.max(this.stats.maxCombo ?? 0, p.combo);
      const multiplier = Math.min(T.combo.maxMul, 1 + Math.floor(p.combo / T.combo.step) * T.combo.scoreStep);
      let beatBonus = 1;
      // Sweeping through a cloud of juveniles is an automatic meal; an intentional
      // bite on the beat can still extend the rush in these dense schools.
      if (this.exploration && p.frenzy > 0 && amount > 0 && (kind !== 'forage' || p.biteWindow > 0)) {
        const period = 60 / FRENZY.bpm, phase = ((p.frenzyElapsed ?? 0) % period) / period;
        const dist = Math.min(phase, 1 - phase) * period;
        if (dist <= FRENZY.beatWindow) {
          beatBonus = 1.5;
          this.stats.onBeat = (this.stats.onBeat ?? 0) + 1;
          if ((p.frenzyExtended ?? 0) < FRENZY.maxExtend) {
            const add = Math.min(FRENZY.beatExtend, FRENZY.maxExtend - (p.frenzyExtended ?? 0));
            p.frenzy += add; p.frenzyExtended = (p.frenzyExtended ?? 0) + add;
          }
          this.emit('frenzy.beat', { x: p.x, y: p.y, combo: p.combo });
        }
      }
      const frenzyMul = p.frenzy ? (this.exploration ? FRENZY.scoreMul : T.combo.frenzyMul) : 1;
      this.stats.score += Math.round(amount * T.economy.pointsPerMem * multiplier * frenzyMul * beatBonus);
      if(!this.exploration||!p.frenzy&&!p.frenzyCooldown){
        p.satiety += this.exploration
          ? FRENZY.chargePerMeal+Math.min(FRENZY.maxMealBonus,Math.floor(Math.max(0,amount)/9))+bonusCharge
          : T.combo.satietyPerFood;
        if(p.satiety>=(this.exploration?FRENZY.target:100)){
          p.satiety=0;p.frenzy=T.combo.frenzyHold;p.frenzyElapsed=0;p.frenzyExtended=0;
          if(this.exploration){p.dashExhausted=false;this.stats.frenzies=(this.stats.frenzies??0)+1;}
          this.emit('frenzy',{duration:p.frenzy,expedition:Boolean(this.exploration)});
        }
      }
    }
    if(this.exploration)return;
    const tier = T.tiers.findLastIndex(t => p.mem >= t.mem);
    if (tier > p.tier) {
      const oldMax = p.maxHp; p.tier = tier; p.size = T.tiers[tier].size; p.r = T.player.radius * p.size; p.maxHp = T.tiers[tier].hp * (p.healthMul ?? (1 + (this.meta.upg?.fat ?? 0) * T.upgrade.fat));
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp - oldMax); this.evolutionTimer = T.player.evolutionStop;
      this.terrain.resolve(p);
      this.cancelHeld();
      this.emit('evolve', { tier, name: T.tiers[tier].name, x: p.x, y: p.y });
    }
  }
  damagePlayer(amount, by = 'unknown', source = null) {
    const p = this.player;
    if (this.ended || p.invuln > 0 || this.counterkill || this.boss?.down) return false;
    if (this.exploration && p.frenzy > 0 && this.state !== STATES.BOSS) return false;
    if(this.exploration&&['lava','porcelainLava','thermalVent','steam','steamVent'].includes(by)&&p.buffs.some(b=>b.key==='heatCore')){
      p.dash=Math.min(T.player.dashMax,p.dash+8);return false;
    }
    if (this.exploration && absorbFormHit(this,source)) return false;
    if (p.shield > 0) { p.shield--; p.invuln = .85; this.emit('shield.break', { charges: p.shield, x: p.x, y: p.y }); return false; }
    const reduce = this.exploration ? (FORMS[p.form]?.damageReduce ?? 0) : 0;
    const damage = amount * (1 - reduce) * this.damageMultiplier * (p.singing ? T.player.hurtMulWhileSinging : 1);
    p.hp = Math.max(0, p.hp - damage); p.invuln = T.player.iframeHit; p.hurtTimer = T.player.iframeHit;
    const direction = source ? normalize(p.x - source.x, p.y - source.y) : { x: -p.dir, y: 0 };
    p.vx = direction.x * T.player.hurtKnock; p.vy = direction.y * T.player.hurtKnock + T.player.hurtLift;
    p.x += p.vx * T.sim.step; p.y += p.vy * T.sim.step; this.terrain.resolve(p);
    this.stats.hits++; if (this.state === STATES.BOSS) this.stats.bossHits++;
    this.seen.add(by); this.scatterDreams(); this.emit('hurt', { by, amount: damage, x: p.x, y: p.y, fromX: source?.x, fromY: source?.y });
    if (!p.hp) this.finish(this.state === STATES.SURFACE ? 'RESCUED' : 'DEVOURED'); return true;
  }
  finish(outcome = 'CLEARED') {
    if (this.ended || this.state === STATES.DAWN) return false;
    this.ended = true; this.result = makeResult(this, outcome); this.transition(STATES.DAWN);
    this.emit('run.finish', this.result); return this.result;
  }
  applyItem(key) { return applyItem(this, key); }
  openBossGate() { return openBossGate(this); }
  resolveBossGate(quality) { return resolveBossGate(this, quality); }
  defeatBoss() { return defeatBoss(this); }
  step(dt, input = EMPTY_INPUT) {
    this.events.length = 0;
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.input = { ...EMPTY_INPUT, ...input };
    if (this.blockHeld) {
      if (!input.sing && !input.bite && !input.dash && !input.skill) this.blockHeld = false;
      else this.input = { ...this.input, sing: false, bite: false, dash: false, skill: false };
    }
    if(this.exploration&&this.player){
      const p=this.player;
      if(this.input.bite&&!p.biteHeld){
        p.biteBuffer=T.feel.whiffGrace;
        if(!p.biteConnected&&p.biteWindow<=0&&p.biteTimer<=T.feel.whiffGrace)p.biteTimer=0;
      }
      p.biteHeld=Boolean(this.input.bite);
    }
    this.accumulator += Math.min(dt, T.sim.maxDt);
    let count = 0;
    while (this.accumulator + T.sim.epsilon >= T.sim.step && count < T.sim.maxSteps) {
      this.accumulator = Math.max(0, this.accumulator - T.sim.step); this.tick(T.sim.step); count++;
    }
    if (count === T.sim.maxSteps) this.accumulator = Math.min(this.accumulator, T.sim.step);
  }
  tick(dt) {
    if ([STATES.TITLE, STATES.BRIEF, STATES.DAWN].includes(this.state)) return;
    const p = this.player; p.prevX = p.x; p.prevY = p.y;
    this.stateTime += dt;
    if (this.state === STATES.DESCENT) { this.descentTime += dt; if (this.descentTime >= T.run.descent) this.transition(STATES.DEEP); return; }
    if (this.counterkill) { this.counterkill.remaining -= dt; if (this.counterkill.remaining <= 0) { eat(this, this.counterkill.fish); this.pearls += T.economy.abyss; this.counterkill = null; } return; }
    if (this.evolutionTimer > 0) { this.evolutionTimer = Math.max(0, this.evolutionTimer - dt); return; }
    // An incidental meal can pause swimming, but a fresh jaw input is
    // actionable immediately when the bite is ready.
    if(this.exploration&&p.biteBuffer>0&&p.biteTimer<=0&&p.passiveMealAt===this.time&&!p.hurtTimer&&!this.boss)this.hitstop=0;
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt);
      // A current carries the whole school through the room. Freezing the jet
      // on every automatic meal otherwise stretches a 3.7s launch indefinitely.
      if(!p.jetAssist)return;
    }
    if(this.exploration&&this.mealSlow>0){this.mealSlow=Math.max(0,this.mealSlow-dt);if(!p.jetAssist)dt*=.12;}
    this.targetGrace = Math.max(0, (this.targetGrace ?? 0) - dt);
    tickEmergence(this, dt);
    if(this.boss?.down){
      tickBoss(this,dt);
      if(this.exploration&&this.boss.defeatTimer<=0){
        this.time+=dt;movePlayer(this,dt,this.input);
      }
      return;
    }
    if (this.state === STATES.BOSS && this.boss.timer < T.boss.intro) { tickBoss(this, dt); return; }
    this.time += dt;
    if (this.state === STATES.SURFACE) this.surfaceTime += dt;
    if (this.state === STATES.DEEP) this.deepTime += dt;
    this.tickSong(dt);
    tickResources(this, dt); if (this.ended) return;
    if (this.input.bite||this.exploration&&p.biteBuffer>0){
      if(this.exploration&&(this.input.x||this.input.y))p.angle=Math.atan2(this.input.y,this.input.x);
      startBite(this);
    }
    if(this.exploration)p.biteBuffer=Math.max(0,(p.biteBuffer||0)-dt);
    movePlayer(this, dt, this.input); enforceTierGates(this);
    if(this.exploration)tickMeals(this,dt);
    tickBreakables(this);
    tickItems(this, dt); tickHazards(this, dt);
    if (this.state === STATES.BOSS) { tickBoss(this, dt); if (!this.ended) tickFeeding(this); }
    else {
      tickFish(this, dt); tickNightmares(this, dt); tickFeeding(this); tickHabitats(this,dt);
      if (this.exploration && this.scene.openWater) tickSurface(this, dt);
      if(!this.ended){if(!this.exploration)tickDreams(this, dt);respawnFish(this, dt);}
    }
    if (p.hp <= 0 && !this.ended) this.finish(this.state === STATES.SURFACE ? 'RESCUED' : 'DEVOURED');
  }
  snapshot() {
    const p = this.player;
    return { state: this.state, level: this.level.key, seed: this.seed, rng: [...this.rng.state], time: this.time,
      player: { x: p.x, y: p.y, hp: p.hp, mem: p.mem, tier: p.tier, stability: p.stability, breath: p.breath, dash: p.dash },
      delivered: this.delivered, fragments: [...this.storyFragments], melodies: [...this.melodies],
      fish: this.fish.map(f => [f.id, f.kind, f.x, f.y, f.action, f.eaten]), boss: this.boss ? { hp: this.boss.hp, phase: this.boss.phase, gate: this.boss.gate, sequence: this.boss.sequence } : null,
      stats: structuredClone(this.stats) };
  }
}
export { Game as CampaignGame };

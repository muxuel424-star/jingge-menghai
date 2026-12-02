// 一局游戏：玩家、吞食、成长、危险、任务、结算。
import {
  TIERS, TUNE, SPECIES, WORLD, BIOMES, UPGRADES, MISSION_POOL,
} from './config.js';
import { World } from './world.js';
import { Ecosystem, isEdible } from './creatures.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

export function defaultMeta() {
  return {
    coins: 0, bestScore: 0, bestTier: 0, runs: 0, totalEaten: 0,
    upgrades: Object.fromEntries(UPGRADES.map(u => [u.key, 0])),
    codex: {}, bestCombo: 0, bestDepth: 0,
    settings: { muted: false, shake: true },
  };
}

export function mergeMeta(raw) {
  const base = defaultMeta();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base, ...raw,
    upgrades: { ...base.upgrades, ...(raw.upgrades ?? {}) },
    codex: { ...(raw.codex ?? {}) },
    settings: { ...base.settings, ...(raw.settings ?? {}) },
  };
}

export class Game {
  constructor({ seed = 20261128, meta = defaultMeta(), bus = null } = {}) {
    this.seed = seed;
    this.meta = mergeMeta(meta);
    this.bus = bus;
    this.events = [];
    this.world = new World(seed);
    this.eco = new Ecosystem(this.world, seed);
    this.eco.onEvent = (type, payload) => this.emit(type, payload);
    this.state = 'TITLE';
    this.ended = false;
    this.attract = true;
    this.evolveT = 0;
    this.time = 0;
    this.accumulator = 0;
    this.cameraX = this.world.width / 2;
    this.cameraY = 1200;
    this.hitstop = 0;
    this.shake = 0;
    this.result = null;
    this.projectiles = [];
    this.items = [];
    this.floats = [];
    this.missions = [];
    this.missionRefresh = 0;
    this.input = { x: 0, y: 0, boost: false, bite: false };
    this.reset();
  }

  get biome() { return this.world.biomeAt(this.player.x); }
  get depthMeters() { return Math.max(0, Math.round((this.player.y - WORLD.surface) / 10)); }

  emit(type, payload = {}) {
    this.events.push({ type, ...payload });
    this.bus?.emit?.(type, payload);
  }

  reset() {
    const upg = this.meta.upgrades;
    const p = {
      x: WORLD.spawn.x, y: WORLD.spawn.y, vx: 20, vy: 0, dir: 1, ang: 0,
      tier: 0, biomass: 0, r: TIERS[0].r, mass: TIERS[0].mass,
      hp: TIERS[0].hp + (upg.vital ?? 0) * 20,
      maxHp: TIERS[0].hp + (upg.vital ?? 0) * 20,
      hunger: 100 + (upg.belly ?? 0) * 12,
      maxHunger: 100 + (upg.belly ?? 0) * 12,
      boost: 100, maxBoost: 100,
      biteCd: 0, biteT: 0, lunge: 0, invuln: 0, hurtFlash: 0,
      combo: 0, comboTimer: 0, maxCombo: 0, rushMeter: 0, rush: 0,
      facingX: 1, facingY: 0,
      boosting: false, starving: false, pressure: 0,
      lastTier: 0,
    };
    this.player = p;
    this.ended = false; this.result = null; this.time = 0;
    this.projectiles.length = 0; this.items.length = 0; this.floats.length = 0;
    this.hitstop = 0; this.shake = 0;
    this.stats = {
      score: 0, coins: 0, eaten: {}, totalEaten: 0, biomass: 0,
      maxCombo: 0, depthMax: 0, kills: 0, biggest: null, chests: 0, time: 0,
    };
    this.missions = this.rollMissions([]);
    this.missionRefresh = 0;
    this.evolveT = 0;
    this.eco = new Ecosystem(this.world, this.seed + (this.meta.runs ?? 0) * 7919);
    this.eco.onEvent = (type, payload) => this.emit(type, payload);
    for (const h of this.world.hazards) {
      if (h.kind === 'mine') { h.alive = true; h.respawn = 0; }
      if (h.kind === 'vent') { h.active = 0; h.timer = h.period * Math.random(); }
    }
    for (const c of this.world.chests) { c.opened = false; c.respawn = 0; }
    this.cameraX = p.x; this.cameraY = p.y;
    this.state = 'TITLE';
  }

  start(seed) {
    if (seed !== undefined) this.seed = seed >>> 0;
    this.reset();
    this.attract = false;
    this.state = 'PLAY';
    this.emit('run.start', { seed: this.seed });
    return this;
  }

  rollMissions(exclude = []) {
    const pool = MISSION_POOL.filter(m => !exclude.includes(m.id));
    shuffle(pool);
    return pool.slice(0, 3).map(spec => ({ spec, progress: 0, done: false, t: 0 }));
  }

  step(dt, input = {}) {
    this.events.length = 0;
    this.input = { x: input.x ?? 0, y: input.y ?? 0, boost: Boolean(input.boost), bite: Boolean(input.bite) };
    if (this.state !== 'PLAY' || this.ended) return;
    this.accumulator += Math.min(dt, TUNE.sim.maxDt);
    let n = 0;
    while (this.accumulator >= TUNE.sim.step && n < TUNE.sim.maxSteps) {
      this.accumulator -= TUNE.sim.step;
      this.tick(TUNE.sim.step);
      n++;
      if (this.ended) break;
    }
  }

  tick(dt) {
    if (this.ended) return;
    this.time += dt;
    this.stats.time = this.time;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.6);
    if (this.evolveT > 0) this.evolveT = Math.max(0, this.evolveT - dt);
    this.updatePlayer(dt);
    if (this.ended) return;
    this.eco.update(dt, this);
    if (this.ended) return;
    this.updateHazards(dt);
    this.updateChests(dt);
    this.updateProjectiles(dt);
    this.updateItems(dt);
    this.updateFloats(dt);
    this.updateMissions(dt);
    this.updateCamera(dt);
    if (this.player.hp <= 0) this.die();
  }

  updatePlayer(dt) {
    const p = this.player, upg = this.meta.upgrades, t = TIERS[p.tier];
    let dx = this.input.x, dy = this.input.y;
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    if (dx || dy) { p.facingX = dx; p.facingY = dy; p.dir = dx >= 0 ? 1 : -1; }

    p.boosting = this.input.boost && p.boost > 1;
    let speed = t.speed * (1 + (upg.speed ?? 0) * 0.04);
    if (p.boosting) {
      speed *= TUNE.player.boostMul * (1 + (upg.speed ?? 0) * 0.012);
      p.boost = Math.max(0, p.boost - TUNE.player.boostDrain * dt);
      if (Math.random() < dt * 22) this.emit('bubble', { x: p.x - p.facingX * p.r, y: p.y - p.facingY * p.r, r: 4 + Math.random() * 5 });
    } else {
      p.boost = Math.min(p.maxBoost, p.boost + TUNE.player.boostRegen * dt);
    }
    if (p.biteT > 0) speed *= 0.92;
    if (p.rush > 0) {
      speed *= TUNE.rush.speed;
      p.rush = Math.max(0, p.rush - dt);
      p.boost = Math.min(p.maxBoost, p.boost + 40 * dt);
      if (p.rush === 0) this.emit('rush.end', {});
    }

    const wantX = dx * speed, wantY = dy * speed;
    const inAir = p.y < WORLD.surface;
    const accel = (len > 0 ? TUNE.player.accel : TUNE.player.drag) * (p.boosting ? 1.15 : 1) * (inAir ? 0.06 : 1);
    p.vx += (wantX - p.vx) * Math.min(1, accel * dt);
    p.vy += (wantY - p.vy) * Math.min(1, accel * dt);
    if (p.lunge > 0) {
      p.lunge = Math.max(0, p.lunge - dt);
      p.vx += p.facingX * TUNE.player.lunge * dt * 6;
      p.vy += p.facingY * TUNE.player.lunge * dt * 6;
    }
    // 跃出水面：重力接管，落回水里溅起水花
    if (inAir) p.vy += 980 * dt;
    if (inAir !== Boolean(p.airborne)) {
      p.airborne = inAir;
      this.emit('splash', { x: p.x, y: WORLD.surface, big: p.tier >= 2, up: inAir });
      if (inAir && !this.attract) this.trackMission('breach', 1);
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    this.world.collide(p, true);

    // 水的惯性角，用于角色倾斜
    p.ang += (Math.atan2(p.vy, Math.max(1, Math.abs(p.vx))) * 0.4 - p.ang) * Math.min(1, 6 * dt);

    // 咬
    p.biteCd = Math.max(0, p.biteCd - dt);
    p.biteT = Math.max(0, p.biteT - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    if (!this.attract && this.input.bite && p.biteCd <= 0) {
      p.biteCd = TUNE.player.biteCd;
      p.biteT = TUNE.player.biteTime;
      p.lunge = 0.11;
      this.doBite();
    }

    // 自动吞食：贴着就能吃，冲刺时更爽
    if (!this.attract) this.autoEat();

    // 饥饿
    const drainMul = 1 - (upg.belly ?? 0) * 0.055;
    const hungerDrain = this.attract ? 0 : TUNE.player.hungerDrain * drainMul * (p.boosting ? 1.35 : 1) * (1 + p.tier * 0.06) * (1 + Math.min(1, this.time / 900) * 0.6);
    p.hunger = Math.max(0, p.hunger - hungerDrain * dt);
    p.starving = p.hunger <= 0;
    if (p.starving && !this.attract) {
      p.hp -= TUNE.player.starveDamage * dt;
      if (Math.random() < dt * 3) this.emit('starve', { x: p.x, y: p.y });
    }

    // 深度压力
    const depth = (p.y - WORLD.surface) / 10;
    if (!this.attract && depth > t.maxDepth / 10) {
      p.pressure = Math.min(1, (depth - t.maxDepth / 10) / 200);
      p.hp -= TUNE.player.pressureDamage * dt * (1 + p.pressure);
      if (Math.random() < dt * 2) this.emit('pressure', { x: p.x, y: p.y, depth });
    } else {
      p.pressure = Math.max(0, p.pressure - dt);
    }

    p.comboTimer = Math.max(0, p.comboTimer - dt);
    if (p.comboTimer <= 0) p.combo = 0;

    this.stats.depthMax = Math.max(this.stats.depthMax, Math.round(depth));

    // 深度 / 连吃任务
    if (!this.attract) this.trackMission('depth', Math.round(depth));
  }

  doBite() {
    const p = this.player, upg = this.meta.upgrades;
    const reach = p.r * TUNE.player.biteReach + 34;
    const cr = this.eco.pickBite(p, p.facingX, p.facingY, reach);
    this.emit('chomp', { x: p.x + p.facingX * p.r, y: p.y + p.facingY * p.r, big: p.tier >= 3 });
    this.shake = Math.max(this.shake, p.tier >= 3 ? 0.32 : 0.18);
    if (!cr) return;
    if (isEdible(p, cr, upg.bite ?? 0)) {
      this.swallow(cr);
      return;
    }
    const power = 16 + p.tier * 7 + (upg.bite ?? 0) * 18;
    cr.hp -= power;
    cr.aggro = 8;
    const nx = (cr.x - p.x) / (Math.hypot(cr.x - p.x, cr.y - p.y) || 1);
    const ny = (cr.y - p.y) / (Math.hypot(cr.x - p.x, cr.y - p.y) || 1);
    cr.vx += nx * 180; cr.vy += ny * 180;
    this.emit('bite.hit', { x: cr.x, y: cr.y, killed: cr.hp <= 0, key: cr.key });
    this.floatText(cr.x, cr.y - cr.r, String(Math.round(power)), '#ffd166');
    if (cr.hp <= 0) this.swallow(cr);
  }

  autoEat() {
    const p = this.player, upg = this.meta.upgrades;
    const magnet = (upg.magnet ?? 0) * 11;
    for (const cr of this.eco.creatures) {
      if (!cr.alive) continue;
      if (Math.abs(cr.x - p.x) > p.r + cr.r + 26 + magnet) continue;
      const d = Math.hypot(cr.x - p.x, cr.y - p.y);
      if (d > p.r * 0.92 + cr.r * 0.86 + magnet) continue;
      if (cr.spec.sting > 0 && cr.mass > p.mass * 0.06) continue;   // 带刺的得咬，除非你大到能一口闷
      if (!isEdible(p, cr, upg.bite ?? 0)) continue;
      this.swallow(cr);
    }
  }

  swallow(cr) {
    if (!cr.alive) return;
    const p = this.player;
    this.eco.remove(cr, { eaten: true, player: true });
    // 猎物比你小太多，成长收益递减（分数照算）：逼你去猎更大的东西
    const growth = cr.food * Math.max(0.12, Math.min(1, (cr.mass / p.mass) * 2.4));
    p.biomass += growth;
    this.stats.biomass += cr.food;
    this.stats.totalEaten++;
    this.stats.eaten[cr.key] = (this.stats.eaten[cr.key] ?? 0) + 1;
    this.stats.coins += cr.coins;
    p.hunger = Math.min(p.maxHunger, p.hunger + cr.food * TUNE.player.eatHungerMul);
    p.hp = Math.min(p.maxHp, p.hp + cr.food * TUNE.player.eatHeal);
    p.combo = p.comboTimer > 0 ? p.combo + 1 : 1;
    p.comboTimer = TUNE.combo.window;
    p.maxCombo = Math.max(p.maxCombo, p.combo);
    this.stats.maxCombo = Math.max(this.stats.maxCombo, p.combo);
    const mul = comboMul(p.combo) * (p.rush > 0 ? TUNE.rush.score : 1);
    const gain = Math.round(cr.food * TUNE.economy.scorePerFood * mul);
    if (p.rush <= 0 && !this.attract) {
      p.rushMeter = Math.min(100, p.rushMeter + Math.max(1.5, cr.food * TUNE.rush.fill * Math.min(1, cr.mass / p.mass * 3)));
      if (p.rushMeter >= 100) {
        p.rushMeter = 0; p.rush = TUNE.rush.duration;
        this.shake = Math.max(this.shake, 0.6);
        this.emit('rush.start', { x: p.x, y: p.y });
        this.trackMission('rush', 1);
      }
    }
    this.stats.score += gain;
    if (!this.stats.biggest || cr.food > this.stats.biggest.food) {
      this.stats.biggest = { key: cr.key, name: cr.spec.name, food: cr.food };
    }
    if (cr.spec.hunter && cr.mass >= 1.6) this.stats.kills++;
    this.meta.codex[cr.key] = (this.meta.codex[cr.key] ?? 0) + 1;
    this.floatText(cr.x, cr.y - cr.r - 6, `+${gain}`, p.combo >= 2 ? '#7ff0ff' : '#ffffff', 1 + Math.min(0.7, p.combo * 0.03));
    if (cr.coins) this.floatText(cr.x + 14, cr.y - cr.r - 24, `+${cr.coins}`, '#ffd166', 0.9);
    this.emit('eat', {
      x: cr.x, y: cr.y, key: cr.key, food: cr.food, score: gain,
      coins: cr.coins, combo: p.combo, mul, big: cr.mass > p.mass * 0.5,
    });
    this.trackMission('count', cr.key);
    this.trackMission('combo', p.combo);
    this.trackMission('biomass', this.stats.biomass);
    if (cr.spec.hunter && cr.mass >= 1.6) this.trackMission('killShark', 1);
    this.syncSize();
    this.checkEvolve();
  }

  syncSize() {
    const p = this.player;
    const i = p.tier, t = TIERS[i], next = TIERS[i + 1];
    p.r = t.r;
    p.mass = t.mass;
    if (!next) return;
    const span = next.biomass - t.biomass;
    const k = clamp((p.biomass - t.biomass) / span, 0, 1);
    const eased = k * 0.9;
    p.r = t.r + (next.r - t.r) * eased;
    p.mass = t.mass + (next.mass - t.mass) * eased;
  }

  checkEvolve() {
    const p = this.player;
    let next = p.tier;
    while (TIERS[next + 1] && p.biomass >= TIERS[next + 1].biomass) next++;
    if (next === p.tier) return;
    p.tier = next;
    const t = TIERS[next];
    p.maxHp = t.hp + (this.meta.upgrades.vital ?? 0) * 20;
    p.hp = p.maxHp;
    p.maxHunger = 100 + (this.meta.upgrades.belly ?? 0) * 12;
    p.hunger = p.maxHunger;
    this.syncSize();
    this.shake = 1;
    this.meta.bestTier = Math.max(this.meta.bestTier, next);
    this.emit('evolve', { tier: next, name: t.name, x: p.x, y: p.y });
    this.trackMission('tier', next + 1);
  }

  damagePlayer(amount, source, kind = 'hit') {
    const p = this.player;
    if (p.rush > 0 && kind !== 'ram') return false;
    if (p.rush > 0) amount *= 0.5;
    if (this.attract || this.ended || p.invuln > 0 || !amount) return false;
    p.hp -= amount;
    p.invuln = TUNE.player.hurtInvuln;
    p.hurtFlash = 0.55;
    p.combo = 0; p.comboTimer = 0;
    if (source) {
      const nx = (p.x - source.x) / (Math.hypot(p.x - source.x, p.y - source.y) || 1);
      const ny = (p.y - source.y) / (Math.hypot(p.x - source.x, p.y - source.y) || 1);
      p.vx += nx * TUNE.player.knockback;
      p.vy += ny * TUNE.player.knockback;
    }
    this.shake = Math.max(this.shake, 0.55);
    this.emit('hurt', { x: p.x, y: p.y, amount, kind });
    this.floatText(p.x, p.y - p.r, `-${Math.round(amount)}`, '#ff6b6b', 1.05);
    if (p.hp <= 0) this.die();
    return true;
  }

  fireProjectile(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = from.key === 'sub' ? 300 : 380;
    this.projectiles.push({
      x: from.x + dx / d * from.r, y: from.y + dy / d * from.r,
      vx: dx / d * speed, vy: dy / d * speed, r: 7, life: 3,
      dmg: from.key === 'sub' ? 20 : 11, kind: from.key === 'sub' ? 'torpedo' : 'spear',
    });
    this.emit('shoot', { x: from.x, y: from.y, kind: from.key });
  }

  updateProjectiles(dt) {
    const p = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const b = this.projectiles[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.x > WORLD.width || b.y < WORLD.surface || b.y > this.world.floorAt(b.x)) {
        this.projectiles.splice(i, 1); continue;
      }
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r * 0.85) {
        this.damagePlayer(b.dmg, b, b.kind);
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateHazards(dt) {
    const p = this.player;
    for (const h of this.world.hazards) {
      if (h.kind === 'mine') {
        if (!h.alive) { h.respawn -= dt; if (h.respawn <= 0) h.alive = true; continue; }
        if (Math.hypot(h.x - p.x, h.y - p.y) < h.r + p.r) {
          h.alive = false; h.respawn = 30;
          this.damagePlayer(h.dmg, h, 'mine');
          this.emit('explode', { x: h.x, y: h.y, r: 90 });
          this.shake = 1;
        }
      } else if (h.kind === 'vent') {
        h.timer -= dt;
        if (h.timer <= 0) { h.timer = h.period; h.active = 0.9; this.emit('vent', { x: h.x, y: h.y }); }
        if (h.active > 0) {
          h.active -= dt;
          if (Math.abs(p.x - h.x) < 46 + p.r && p.y < h.y && p.y > h.y - h.h) {
            this.damagePlayer(h.dmg, { x: h.x, y: h.y + 40 }, 'vent');
            p.vy -= 320;
          }
        }
      } else if (h.kind === 'net') {
        const inX = Math.abs(p.x - h.x) < h.w / 2 + p.r * 0.4;
        const inY = Math.abs(p.y - h.y) < h.h / 2 + p.r * 0.4;
        if (inX && inY) {
          p.vx *= 0.55; p.vy *= 0.55;
          if (Math.random() < dt * 1.6) this.damagePlayer(h.dmg, h, 'net');
          h.hitT = 0.25;
        }
        h.hitT = Math.max(0, (h.hitT ?? 0) - dt);
      } else if (h.kind === 'anemone') {
        if (Math.hypot(h.x - p.x, h.y - p.y) < h.r + p.r * 0.7) {
          this.damagePlayer(h.dmg, h, 'anemone');
        }
      }
    }
  }

  updateChests(dt) {
    const p = this.player;
    for (const c of this.world.chests) {
      if (c.opened) { c.respawn -= dt; if (c.respawn <= 0) c.opened = false; continue; }
      if (Math.hypot(c.x - p.x, c.y - p.y) < p.r + 34) {
        c.opened = true; c.respawn = 90;
        this.stats.chests++;
        this.stats.coins += TUNE.economy.chestCoins;
        this.stats.score += 300;
        p.hunger = Math.min(p.maxHunger, p.hunger + 20);
        this.floatText(c.x, c.y - 30, `宝箱 +${TUNE.economy.chestCoins}`, '#ffd166', 1.2);
        this.emit('chest', { x: c.x, y: c.y });
      }
    }
  }

  updateItems(dt) {
    const p = this.player;
    const reach = 30 + (this.meta.upgrades.magnet ?? 0) * 14;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      const dx = p.x - it.x, dy = p.y - it.y, d = Math.hypot(dx, dy) || 1;
      if (d < 260) { it.vx += dx / d * 700 * dt; it.vy += dy / d * 700 * dt; }
      it.x += it.vx * dt; it.y += it.vy * dt;
      it.vx *= 0.97; it.vy *= 0.97;
      if (d < reach) {
        this.stats.coins += it.value;
        this.floatText(it.x, it.y - 10, `+${it.value}`, '#ffd166', 0.85);
        this.items.splice(i, 1);
      } else if (it.life <= 0) this.items.splice(i, 1);
    }
  }

  updateFloats(dt) {
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt; f.y -= 40 * dt;
      if (f.life <= 0) this.floats.splice(i, 1);
    }
  }

  floatText(x, y, text, color = '#fff', scale = 1) {
    this.floats.push({ x, y, text, color, scale, life: 0.9, max: 0.9 });
  }

  trackMission(kind, value) {
    for (const m of this.missions) {
      if (m.done) continue;
      const s = m.spec;
      if (s.kind === 'count') {
        if (kind !== 'count' || s.key !== value) continue;
        m.progress++;
      } else if (s.kind === kind) {
        if (kind === 'combo' || kind === 'depth' || kind === 'biomass') m.progress = Math.max(m.progress, value);
        else m.progress += value;
      }
      if (m.progress >= s.need) {
        m.done = true; m.t = 0;
        this.stats.coins += s.reward;
        this.floatText(this.player.x, this.player.y - this.player.r - 30, `任务完成 +${s.reward}`, '#7ff0ff', 1.1);
        this.emit('mission.complete', { text: s.text, reward: s.reward });
      }
    }
  }

  updateMissions(dt) {
    this.missionRefresh = Math.max(0, this.missionRefresh - dt);
    const done = this.missions.filter(m => m.done);
    if (!done.length) return;
    for (const m of done) m.t += dt;
    if (this.missionRefresh > 0) return;
    const keep = this.missions.filter(m => !m.done);
    const fresh = this.rollMissions(keep.map(m => m.spec.id));
    this.missions = [...keep, ...fresh].slice(0, 3);
    this.missionRefresh = 1.2;
  }

  updateCamera(dt) {
    const p = this.player;
    const look = TUNE.camera.lookAhead;
    const tx = p.x + p.vx * look;
    const ty = p.y + p.vy * look;
    const k = Math.min(1, TUNE.camera.smooth * dt);
    this.cameraX += (tx - this.cameraX) * k;
    this.cameraY += (ty - this.cameraY) * k;
    const z = this.zoom || 1;
    const halfH = 360 / z, halfW = 640 / z;
    this.cameraX = clamp(this.cameraX, halfW, this.world.width - halfW);
    this.cameraY = clamp(this.cameraY, WORLD.surface - 120, this.world.height - halfH);
  }

  die(reason = 'death') {
    if (this.ended) return;
    this.ended = true;
    this.state = 'DEAD';
    const res = {
      reason,
      score: Math.round(this.stats.score), coins: this.stats.coins,
      tier: this.player.tier, tierName: TIERS[this.player.tier].name,
      time: this.time, totalEaten: this.stats.totalEaten, maxCombo: this.stats.maxCombo,
      depthMax: this.stats.depthMax, biggest: this.stats.biggest, kills: this.stats.kills,
      chests: this.stats.chests, biomass: Math.round(this.player.biomass),
      newBest: this.stats.score > this.meta.bestScore,
    };
    this.result = res;
    this.meta.coins += res.coins;
    this.meta.bestScore = Math.max(this.meta.bestScore, res.score);
    this.meta.bestTier = Math.max(this.meta.bestTier, res.tier);
    this.meta.bestCombo = Math.max(this.meta.bestCombo ?? 0, res.maxCombo);
    this.meta.bestDepth = Math.max(this.meta.bestDepth ?? 0, res.depthMax);
    this.meta.totalEaten += res.totalEaten;
    this.meta.runs++;
    this.emit('run.end', res);
  }

  abandon() {
    if (this.ended) return;
    this.player.hp = 0;
    this.die('abandoned');
  }
}

export function comboMul(combo) {
  return Math.min(TUNE.combo.maxMul, 1 + Math.floor(combo / TUNE.combo.step) * TUNE.combo.mulStep);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

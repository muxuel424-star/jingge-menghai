// 生态模拟：种群、行为、捕食链。
// 每个物种都在做自己的事：觅食、成群、逃跑、伏击、巡猎。
import { SPECIES, SPECIES_ORDER, WORLD, BIOME_BY_KEY, TUNE } from './config.js';

const TAU = Math.PI * 2;
let nextId = 1;

export function isEdible(player, cr, biteLevel = 0) {
  if (!cr || !cr.alive) return false;
  const margin = (0.85 + biteLevel * 0.035) * (player.rush > 0 ? 1.35 : 1);
  return cr.mass <= player.mass * margin;
}

export function isThreat(player, cr) {
  return cr.mass > player.mass * 1.06;
}

function makeGroup(x, y, rnd) {
  return {
    x, y, vx: 0, vy: 0, flee: 0, tx: x, ty: y, phase: rnd() * TAU,
    wander: 2 + rnd() * 4,
  };
}

export class Ecosystem {
  constructor(world, seed = 1) {
    this.world = world;
    this.seed = seed;
    this.creatures = [];
    this.groups = [];
    this.spawnQueue = [];
    this.time = 0;
    this.predatorClock = 0;
    this.counts = {};
    this.targets = {};
    this.populate();
  }

  get list() { return this.creatures; }

  populate() {
    let rnd = mulberry(this.seed ^ 0x51ed);
    for (const key of SPECIES_ORDER) {
      const spec = SPECIES[key];
      const biomes = spec.biomes ?? ['reef'];
      let totalGroups = spec.groups ?? 1;
      for (let g = 0; g < totalGroups; g++) {
        const biomeKey = biomes[g % biomes.length];
        const biome = BIOME_BY_KEY[biomeKey];
        const spot = this.world.randomSpot(biomeKey, spec.depth, rnd);
        const size = spec.groupSize ?? 1;
        const group = size > 1 ? makeGroup(spot.x, spot.y, rnd) : null;
        if (group) this.groups.push(group);
        for (let i = 0; i < size; i++) {
          const ox = group ? (rnd() - 0.5) * 120 : 0;
          const oy = group ? (rnd() - 0.5) * 80 : 0;
          const cr = this.make(key, spot.x + ox, spot.y + oy, rnd);
          if (group) { cr.group = group; cr.offset = { x: ox, y: oy }; }
          this.creatures.push(cr);
          this.counts[key] = (this.counts[key] ?? 0) + 1;
        }
      }
      this.targets[key] = this.counts[key] ?? 0;
    }
  }

  make(key, x, y, rnd = Math.random) {
    const spec = SPECIES[key];
    const cr = {
      id: nextId++, key, spec, x, y, vx: 0, vy: 0, dir: rnd() > 0.5 ? 1 : -1,
      r: spec.r, mass: spec.mass, food: spec.food, coins: spec.coins,
      hp: 10, maxHp: 10, alive: true, state: 'wander', timer: 0, phase: rnd() * TAU,
      home: { x, y }, target: null, aggro: 0, hitCd: 0, stingCd: 0, inflated: false,
      dead: false, spawnT: 0, glow: spec.glow, boss: spec.boss, scale: 1,
    };
    cr.maxHp = cr.hp = Math.max(8, spec.mass * 34);
    return cr;
  }

  // 玩家吃掉 / 咬死一个生物
  remove(cr, { eaten = true, player = null } = {}) {
    if (!cr.alive) return;
    cr.alive = false;
    this.creatures.splice(this.creatures.indexOf(cr), 1);
    if (cr.group && !this.creatures.some(c => c.group === cr.group)) {
      const gi = this.groups.indexOf(cr.group);
      if (gi >= 0) this.groups.splice(gi, 1);
    }
    this.counts[cr.key] = Math.max(0, (this.counts[cr.key] ?? 1) - 1);
    const delay = TUNE.eco.respawnMin + Math.random() * (TUNE.eco.respawnMax - TUNE.eco.respawnMin);
    this.spawnQueue.push({ key: cr.key, t: delay, player: Boolean(player) });
    if (eaten) this.fire(cr, 'eco.kill');
  }

  fire(cr, type) {
    this.onEvent?.(type, { x: cr.x, y: cr.y, key: cr.key });
  }

  respawnDue(dt) {
    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      this.spawnQueue[i].t -= dt;
      if (this.spawnQueue[i].t > 0) continue;
      const { key } = this.spawnQueue.splice(i, 1)[0];
      const spec = SPECIES[key];
      if (!spec) continue;
      const biomes = spec.biomes ?? ['reef'];
      const here = this.playerBiome;
      const biomeKey = here && biomes.includes(here) && Math.random() < 0.7
        ? here : biomes[Math.floor(Math.random() * biomes.length)];
      const pl = this.playerPos;
      let spot = null;
      // 六成刷在玩家视野外一圈，让身边永远有得吃
      if (pl && Math.random() < 0.6) {
        const near = this.world.spotNear(pl.x, pl.y, 820, 1500, spec.depth);
        if (near && biomes.includes(near.biome)) spot = near;
      }
      if (!spot) spot = this.world.randomSpot(biomeKey, spec.depth);
      for (let k = 0; pl && k < 4 && Math.hypot(spot.x - pl.x, spot.y - pl.y) < 760; k++) spot = this.world.randomSpot(biomeKey, spec.depth);
      const cr = this.make(key, spot.x, spot.y);
      // 校正面朝：朝海中心游
      cr.dir = spot.x < WORLD.width / 2 ? 1 : -1;
      this.creatures.push(cr);
      this.counts[key] = (this.counts[key] ?? 0) + 1;
    }
  }

  update(dt, game) {
    this.time += dt;
    const p = game.player;
    this.playerPos = p;
    this.playerBiome = this.world.biomeAt(p.x).key;
    this.respawnDue(dt);
    this.updateGroups(dt, p);
    for (let i = this.creatures.length - 1; i >= 0; i--) {
      const cr = this.creatures[i];
      this.updateCreature(cr, dt, p, game);
    }
    this.predatorClock -= dt;
    if (this.predatorClock <= 0) {
      this.predatorClock = TUNE.eco.predatorInterval;
      this.predators(p, game);
    }
    // 清掉太远的死亡标记不需要；creatures 数组里只有活体
  }

  updateGroups(dt, p) {
    for (const g of this.groups) {
      const dx = p.x - g.x, dy = p.y - g.y;
      const d = Math.hypot(dx, dy);
      const threatened = d < 380 && p.mass > 0.35;
      if (threatened) {
        g.flee = 1.1;
        g.vx += (-dx / (d || 1)) * 260 * dt;
        g.vy += (-dy / (d || 1)) * 260 * dt;
      } else {
        g.flee = Math.max(0, g.flee - dt);
      }
      g.wander -= dt;
      if (g.wander <= 0) {
        g.wander = 3 + Math.random() * 5;
        g.tx = g.x + (Math.random() - 0.5) * 420;
        g.ty = g.y + (Math.random() - 0.5) * 220;
      }
      const speed = threatened ? 115 : 34;
      const tx = threatened ? g.x + g.vx * 0.1 : g.tx;
      const ty = threatened ? g.y + g.vy * 0.1 : g.ty;
      const ax = (tx - g.x), ay = (ty - g.y);
      const ad = Math.hypot(ax, ay) || 1;
      g.vx += (ax / ad * speed - g.vx) * Math.min(1, 1.4 * dt);
      g.vy += (ay / ad * speed - g.vy) * Math.min(1, 1.4 * dt);
      g.x += g.vx * dt; g.y += g.vy * dt;
      g.x = Math.max(60, Math.min(WORLD.width - 60, g.x));
      g.y = Math.max(WORLD.surface + 60, Math.min(WORLD.height - 80, g.y));
    }
  }

  updateCreature(cr, dt, p, game) {
    const spec = cr.spec;
    cr.phase += dt * (1 + Math.abs(cr.vx) * 0.01);
    cr.timer -= dt;
    cr.aggro = Math.max(0, cr.aggro - dt);
    cr.hitCd = Math.max(0, cr.hitCd - dt);
    cr.stingCd = Math.max(0, cr.stingCd - dt);
    const dx = p.x - cr.x, dy = p.y - cr.y;
    const dist = Math.hypot(dx, dy) || 1;
    const playerBigger = p.mass > cr.mass * 1.05;
    const playerEats = p.mass > cr.mass * 1.55;

    let tx = null, ty = null, speed = spec.speed;

    // —— 行为决策 ——
    if (cr.state === 'flee') {
      if (cr.timer <= 0) cr.state = 'wander';
      tx = cr.x - dx; ty = cr.y - dy; speed = spec.flee || spec.speed * 1.5;
    } else if (spec.hunter && !playerBigger && (cr.aggro > 0 || (cr.mass > p.mass * 1.5 && dist < 560))) {
      // 捕食者：盯上明显比自己小的玩家；被咬过的会记仇反击
      if (dist < 900) {
        cr.state = 'chase';
        tx = p.x; ty = p.y;
        speed = spec.speed * (cr.aggro > 0 ? 1.22 : 1.0);
      }
    }
    if (tx === null) {
      if (cr.state === 'huntPrey' && cr.target && cr.target.alive) {
        tx = cr.target.x; ty = cr.target.y; speed = spec.speed * 1.15;
        if (Math.hypot(cr.target.x - cr.x, cr.target.y - cr.y) < cr.r + cr.target.r + 6) {
          this.remove(cr.target, { eaten: true });
          cr.target = null; cr.state = 'wander'; cr.timer = 1.2;
        }
      } else {
        cr.state = 'wander';
        cr.target = null;
        if (cr.group) {
          const g = cr.group;
          tx = g.x + (cr.offset?.x ?? 0) * (g.flee > 0 ? 0.4 : 1);
          ty = g.y + (cr.offset?.y ?? 0);
          speed = (g.flee > 0 ? spec.flee || 160 : spec.speed);
        } else if (spec.behavior === 'graze') {
          const floorY = this.world.floorAt(cr.x);
          tx = cr.x + Math.sin(cr.phase * 0.7) * 120;
          ty = Math.min(floorY - 24, cr.y + Math.sin(cr.phase * 0.4) * 90);
          speed = spec.speed;
        } else if (spec.behavior === 'ambush') {
          const dHome = Math.hypot(cr.home.x - cr.x, cr.home.y - cr.y);
          if (dHome > 160) { tx = cr.home.x; ty = cr.home.y; speed = 50; }
          else if (dist < 240 && cr.mass > p.mass * 1.2) {
            tx = p.x; ty = p.y; speed = spec.speed * 2.4;
            cr.aggro = Math.max(cr.aggro, 0.6);
          } else {
            tx = cr.x + Math.sin(cr.phase * 0.5) * 40;
            ty = cr.y + Math.cos(cr.phase * 0.7) * 26;
            speed = 16;
          }
        } else if (spec.behavior === 'fly') {
          tx = cr.x + Math.cos(cr.phase * 0.6) * 300;
          ty = 60 + Math.sin(cr.phase * 0.9) * 40;
          speed = spec.speed;
        } else if (spec.behavior === 'drift') {
          tx = cr.x + Math.sin(cr.phase * 0.5) * 80;
          ty = cr.y + Math.cos(cr.phase * 0.35) * 60;
          speed = spec.speed;
        } else {
          tx = cr.home.x + Math.sin(cr.phase * 0.4) * 260;
          ty = cr.home.y + Math.cos(cr.phase * 0.3) * 140;
          speed = spec.speed;
        }
      }
    }

    // 猎物逃跑
    if (cr.state !== 'flee' && playerEats && spec.flee > 0 && dist < spec.flee) {
      cr.state = 'flee'; cr.timer = 1.4 + Math.random() * 0.8;
      tx = cr.x - dx; ty = cr.y - dy; speed = spec.flee;
    }

    // 河豚膨胀
    if (spec.spiky && cr.key !== 'jelly' && dist < 190) {
      if (!cr.inflated) { cr.inflated = true; if (cr.r !== spec.r * 1.3) cr.r = spec.r * 1.3; }
    } else if (cr.inflated && dist > 300) {
      cr.inflated = false; cr.r = spec.r;
    }

    // —— 移动 ——
    if (tx !== null) {
      const ax = tx - cr.x, ay = ty - cr.y;
      const ad = Math.hypot(ax, ay) || 1;
      const boost = cr.state === 'flee' ? 1.9 : 1;
      const wanted = spec.behavior === 'fly' ? speed : Math.min(speed, ad * 2.2);
      cr.vx += (ax / ad * wanted - cr.vx) * Math.min(1, (cr.key === 'leviathan' ? 1.4 : 2.4) * dt * boost);
      cr.vy += (ay / ad * wanted - cr.vy) * Math.min(1, (cr.key === 'leviathan' ? 1.4 : 2.4) * dt * boost);
    }
    cr.x += cr.vx * dt;
    cr.y += cr.vy * dt;

    if (spec.behavior === 'fly') {
      cr.y = Math.max(30, Math.min(WORLD.surface - 24, cr.y));
      if (cr.x < 40) cr.vx = Math.abs(cr.vx);
      if (cr.x > WORLD.width - 40) cr.vx = -Math.abs(cr.vx);
    } else {
      this.world.collide(cr);
    }
    if (Math.abs(cr.vx) > 4) cr.dir = cr.vx > 0 ? 1 : -1;

    // —— 接触判定 ——
    if (spec.behavior !== 'fly' && cr.alive) {
      const touching = dist < cr.r + p.r * 0.92;
      if (touching && !game.ended) {
        if (spec.sting > 0 && cr.stingCd <= 0 && cr.mass > p.mass * 0.06) {
          cr.stingCd = 1.1;
          // 体型差越大，蜇得越不疼
          game.damagePlayer(spec.sting * Math.max(0.25, Math.min(1, cr.mass / p.mass * 3)), cr, 'sting');
        } else if (isThreat(p, cr) && cr.hitCd <= 0 && (spec.hunter || spec.dmg > 0)) {
          cr.hitCd = 1.0;
          const scale = Math.min(2.6, Math.max(0.6, cr.mass / p.mass));
          game.damagePlayer((spec.dmg || 8) * scale * 0.75, cr, 'ram');
          const nx = (p.x - cr.x) / (dist || 1), ny = (p.y - cr.y) / (dist || 1);
          p.vx += nx * 240; p.vy += ny * 240;
        }
      }
      // 远程猎手
      if (spec.ranged && dist < 560 && cr.timer <= 0 && (cr.state === 'chase' || cr.aggro > 0 || dist < 360)) {
        cr.timer = cr.key === 'sub' ? 3.4 : 2.2;
        game.fireProjectile(cr, p);
      }
    }
  }

  // 掠食者觅食（只扫描附近，制造可见的食物链）
  predators(p, game) {
    const hunters = this.creatures.filter(c => c.spec.hunter && !c.target);
    for (const hunter of hunters) {
      if (Math.hypot(hunter.x - p.x, hunter.y - p.y) > 2100) continue;
      let best = null, bestD = 330;
      for (const cr of this.creatures) {
        if (cr === hunter || !cr.alive) continue;
        if (cr.mass >= hunter.mass * 0.72) continue;
        if (cr.key === hunter.key && Math.random() < 0.9) continue;
        const d = Math.hypot(cr.x - hunter.x, cr.y - hunter.y);
        if (d < bestD) { bestD = d; best = cr; }
      }
      if (best && Math.random() < 0.65) {
        hunter.target = best; hunter.state = 'huntPrey';
      }
    }
  }

  nearby(x, y, radius) {
    const out = [];
    for (const cr of this.creatures) {
      if (!cr.alive) continue;
      if (Math.abs(cr.x - x) > radius || Math.abs(cr.y - y) > radius) continue;
      if ((cr.x - x) ** 2 + (cr.y - y) ** 2 <= radius * radius) out.push(cr);
    }
    return out;
  }

  pickBite(player, dirX, dirY, reach) {
    const mx = player.x + dirX * player.r * 0.8;
    const my = player.y + dirY * player.r * 0.8;
    let best = null, bestD = Infinity;
    for (const cr of this.creatures) {
      if (!cr.alive) continue;
      const body = Math.hypot(cr.x - player.x, cr.y - player.y);
      const dx = cr.x - mx, dy = cr.y - my;
      let d = Math.hypot(dx, dy);
      if (body < player.r + cr.r * 0.8) d = Math.min(d, body * 0.5);   // 贴身的一定咬得到
      else {
        if (d > reach + cr.r) continue;
        if (d > 1 && (dx * dirX + dy * dirY) / d < -0.25) continue;
      }
      if (d < bestD) { bestD = d; best = cr; }
    }
    return best;
  }
}

function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

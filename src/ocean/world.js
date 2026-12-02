// 世界生成：海床高度场、礁石、洞穴、危险物、地标。
// 全部由种子确定，保证同一存档每次进入看到的是同一片海。
import { WORLD, BIOMES, BIOME_BY_KEY } from './config.js';

export function makeRNG(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function hash1(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
const smooth = t => t * t * (3 - 2 * t);

export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i;
  return hash1(i * 374761393 + seed * 668265263) * (1 - smooth(f)) +
    hash1((i + 1) * 374761393 + seed * 668265263) * smooth(f);
}
function fbm1(x, seed) {
  return noise1(x, seed) * 0.62 + noise1(x * 2.13, seed + 17) * 0.26 + noise1(x * 4.7, seed + 41) * 0.12;
}

export const SAMPLE = 16;

export class World {
  constructor(seed = 20261128) {
    this.seed = seed;
    this.rng = makeRNG(seed);
    this.width = WORLD.width;
    this.height = WORLD.height;
    this.surface = WORLD.surface;
    this.samples = Math.ceil(this.width / SAMPLE) + 2;
    this.floors = new Float32Array(this.samples);
    this.rocks = [];
    this.decor = [];
    this.hazards = [];
    this.landmarks = [];
    this.chests = [];
    this.buildFloor();
    this.buildRocks();
    this.buildDecor();
    this.buildHazards();
    this.buildLandmarks();
  }

  biomeAt(x) {
    for (const b of BIOMES) if (x >= b.x0 && x < b.x1) return b;
    return BIOMES[BIOMES.length - 1];
  }

  // 生物群系之间的平滑混合，避免出现垂直断崖
  floorBase(x) {
    let a = BIOMES[0], b = BIOMES[0];
    for (const biome of BIOMES) {
      if (x >= biome.x0) { a = biome; b = biome; }
    }
    for (let i = 0; i < BIOMES.length - 1; i++) {
      const left = BIOMES[i], right = BIOMES[i + 1];
      if (x > right.x0 - 260 && x < right.x0 + 260) {
        const t = smooth(Math.min(1, Math.max(0, (x - (right.x0 - 260)) / 520)));
        return left.floor + (right.floor - left.floor) * t;
      }
    }
    return a.floor;
  }

  buildFloor() {
    for (let i = 0; i < this.samples; i++) {
      const x = i * SAMPLE;
      const base = this.floorBase(x);
      const amp = this.biomeAt(x).amp;
      let y = base + (fbm1(x * 0.0011, this.seed) - 0.5) * amp * 1.5
        + (fbm1(x * 0.0062, this.seed + 7) - 0.5) * amp * 0.42;
      // 深渊裂谷：一条深切的沟
      if (x > 11100 && x < 12400) {
        const t = (x - 11100) / 1300;
        const trench = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
        y += trench * 430;
      }
      // 珊瑚浅滩中段有一处深坑，天然吸引玩家下潜
      if (x > 1500 && x < 2400) {
        const t = (x - 1500) / 900;
        y += Math.sin(Math.PI * t) * 120;
      }
      this.floors[i] = Math.min(this.height - 40, y);
    }
  }

  floorAt(x) {
    const t = Math.min(this.samples - 1.001, Math.max(0, x / SAMPLE));
    const i = Math.floor(t), f = t - i;
    return this.floors[i] * (1 - f) + this.floors[i + 1] * f;
  }

  buildRocks() {
    const rnd = this.rng;
    // 每个海域沿底部生成礁石，外加几处拱门 / 洞穴
    for (const biome of BIOMES) {
      const span = biome.x1 - biome.x0;
      const count = Math.round(span / 380);
      for (let i = 0; i < count; i++) {
        const x = biome.x0 + 60 + rnd() * (span - 120);
        const floor = this.floorAt(x);
        const r = 42 + rnd() * (biome.key === 'abyss' ? 90 : 58);
        this.rocks.push({ x, y: floor + r * 0.35, r, seed: rnd() * 1000, moss: rnd() > 0.5 });
      }
      // 靠近海床的浮岩柱，制造穿行空间
      for (let i = 0; i < Math.max(2, count / 3); i++) {
        const x = biome.x0 + 220 + rnd() * (span - 440);
        const floor = this.floorAt(x);
        const r = 26 + rnd() * 34;
        this.rocks.push({ x, y: floor - 160 - rnd() * 230, r, seed: rnd() * 1000, moss: false });
      }
    }
    // 手工摆放的洞穴拱门（玩家可以钻过去，里面藏东西）
    // 拱门贴着海床：两根石柱 + 一块顶石，中间留出能钻过去的洞
    const arches = [[1180, 70], [2760, 74], [5020, 86], [7380, 82], [8860, 72], [10420, 96], [12060, 104]];
    for (const [x, r] of arches) {
      const y = Math.min(this.floorAt(x - r * 1.35), this.floorAt(x + r * 1.35)) - r * 0.55;
      this.rocks.push({ x: x - r * 1.35, y, r, seed: r, moss: true, kind: 'arch' });
      this.rocks.push({ x: x + r * 1.35, y, r, seed: r + 3, moss: true, kind: 'arch' });
      this.rocks.push({ x, y: y - r * 1.75, r: r * 1.05, seed: r + 7, moss: true, kind: 'arch' });
      this.caves = this.caves ?? [];
      this.caves.push({ x, y: y - r * 0.2, r: r * 1.15 });
    }
    this.caves = this.caves ?? [];
  }

  buildDecor() {
    const rnd = this.rng;
    for (const biome of BIOMES) {
      for (let x = biome.x0 + 20; x < biome.x1 - 20; x += 55 + rnd() * 65) {
        const floor = this.floorAt(x);
        const roll = rnd();
        let kind = 'weed';
        if (biome.key === 'reef') kind = roll < 0.42 ? 'coral' : roll < 0.7 ? 'fan' : 'weed';
        else if (biome.key === 'kelp') kind = roll < 0.62 ? 'kelp' : roll < 0.82 ? 'weed' : 'fan';
        else if (biome.key === 'wreck') kind = roll < 0.4 ? 'weed' : roll < 0.62 ? 'pipe' : 'coral';
        else kind = roll < 0.45 ? 'tube' : roll < 0.75 ? 'glow' : 'weed';
        this.decor.push({
          x, y: floor - 4, kind, size: 24 + rnd() * 52, hue: rnd(),
          sway: rnd() * 6.28, flip: rnd() > 0.5, biome: biome.key,
        });
      }
    }
  }

  buildHazards() {
    const rnd = this.rng;
    // 矿雷：沉船区
    for (let i = 0; i < 10; i++) {
      const x = 6900 + rnd() * 2500;
      const y = 900 + rnd() * 1500;
      if (y > this.floorAt(x) - 90) continue;
      this.hazards.push({ kind: 'mine', x, y, r: 15, dmg: 26, alive: true, respawn: 0, phase: rnd() * 6.28 });
    }
    // 热泉：深渊底部，周期性喷发
    for (let i = 0; i < 6; i++) {
      const x = 10000 + i * 430 + rnd() * 160;
      const y = this.floorAt(x) - 8;
      this.hazards.push({
        kind: 'vent', x, y, r: 22, h: 250, dmg: 16, period: 4.6 + rnd() * 2.4,
        timer: rnd() * 6, tell: 0, active: false, phase: rnd() * 6.28,
      });
    }
    // 渔网：海藻森林与沉船区
    const nets = [[3620, 1150, 200, 260], [4460, 1720, 230, 300], [5820, 900, 170, 220], [8120, 2100, 240, 300], [9100, 1180, 180, 240]];
    for (const [x, y, w, h] of nets) this.hazards.push({ kind: 'net', x, y, w, h, dmg: 4, slow: 0.45 });
    // 海葵：浅滩与海藻林底部
    for (let i = 0; i < 14; i++) {
      const x = 300 + rnd() * 5800;
      if (x > 3200 && x < 3400) continue;
      const y = this.floorAt(x) - 10;
      this.hazards.push({ kind: 'anemone', x, y, r: 17, dmg: 7, phase: rnd() * 6.28 });
    }
  }

  buildLandmarks() {
    const onFloor = (x, lift = 60) => this.floorAt(x) - lift;
    this.landmarks = [
      { key: 'coral', name: '珊瑚塔', x: 1520, y: onFloor(1520, 140) },
      { key: 'grotto', name: '浅滩洞穴', x: 1180, y: onFloor(1180, 140) },
      { key: 'kelp', name: '巨藻塔', x: 4700, y: onFloor(4700, 140) },
      { key: 'wreck', name: '断桅帆船', x: 7900, y: onFloor(7900, 140) },
      { key: 'sub', name: '沉没潜艇', x: 9080, y: onFloor(9080, 140) },
      { key: 'bones', name: '鲸骨长廊', x: 10280, y: onFloor(10280, 140) },
      { key: 'vents', name: '热泉烟囱', x: 11700, y: onFloor(11700, 140) },
      { key: 'trench', name: '无光沟壑', x: 12180, y: onFloor(12180, 140) },
    ];
    this.chests = [
      { key: 'chest', x: 1180, y: onFloor(1180, 26), opened: false, respawn: 0 },
      { key: 'chest', x: 4700, y: onFloor(4700, 26), opened: false, respawn: 0 },
      { key: 'chest', x: 7680, y: onFloor(7680, 26), opened: false, respawn: 0 },
      { key: 'chest', x: 8400, y: onFloor(8400, 26), opened: false, respawn: 0 },
      { key: 'chest', x: 10840, y: onFloor(10840, 26), opened: false, respawn: 0 },
      { key: 'chest', x: 12180, y: onFloor(12180, 26), opened: false, respawn: 0 },
    ];
    // 两个宝箱藏进拱门洞里
    for (const ch of this.chests) {
      const cave = this.caves.find(cv => Math.abs(cv.x - ch.x) < 200);
      if (cave) { ch.x = cave.x; ch.y = cave.y + cave.r * 0.35; }
    }
    // 清掉堵住洞口和宝箱的散石
    this.rocks = this.rocks.filter(rock => {
      if (rock.kind === 'arch') return true;
      if (this.caves.some(cv => Math.abs(rock.x - cv.x) < cv.r * 2.4 + rock.r && Math.abs(rock.y - cv.y) < cv.r * 2 + rock.r)) return false;
      return !this.chests.some(ch => Math.hypot(rock.x - ch.x, rock.y - ch.y) < rock.r + 70);
    });
  }

  // 把实体推出礁石和海床。返回是否发生碰撞。
  collide(body, allowAir = false) {
    let hit = false;
    const floor = this.floorAt(body.x);
    if (body.y + body.r > floor) {
      body.y = floor - body.r;
      if (body.vy > 0) body.vy *= -0.15;
      hit = true;
    }
    if (allowAir) {
      if (body.y < 20) { body.y = 20; if (body.vy < 0) body.vy = 0; }
    } else if (body.y - body.r < this.surface + 8) {
      body.y = this.surface + 8 + body.r;
      if (body.vy < 0) body.vy *= -0.2;
      hit = true;
    }
    for (const rock of this.rocks) {
      const dx = body.x - rock.x, dy = body.y - rock.y;
      const min = rock.r * 0.82 + body.r;
      const d2 = dx * dx + dy * dy;
      if (d2 < min * min && d2 > 0.001) {
        const d = Math.sqrt(d2);
        body.x = rock.x + dx / d * min;
        body.y = rock.y + dy / d * min;
        hit = true;
      }
    }
    if (body.x < 30) { body.x = 30; hit = true; }
    if (body.x > this.width - 30) { body.x = this.width - 30; hit = true; }
    return hit;
  }

  // 在玩家视野外一圈找刷新点（保证身边一直有东西吃）
  spotNear(cx, cy, minD, maxD, depthRange, rnd = Math.random) {
    for (let attempt = 0; attempt < 16; attempt++) {
      const a = rnd() * Math.PI * 2, d = minD + rnd() * (maxD - minD);
      const x = cx + Math.cos(a) * d * 1.3, y = cy + Math.sin(a) * d * 0.7;
      if (x < 80 || x > this.width - 80) continue;
      const floor = this.floorAt(x);
      const lo = Math.max(this.surface + 60, depthRange?.[0] ?? 0), hi = Math.min(floor - 50, depthRange?.[1] ?? floor);
      if (y < lo || y > hi) continue;
      if (this.rocks.some(r => (x - r.x) ** 2 + (y - r.y) ** 2 < (r.r + 30) ** 2)) continue;
      return { x, y, biome: this.biomeAt(x).key };
    }
    return null;
  }

  randomSpot(biomeKey, depthRange, rnd = Math.random) {
    const biome = BIOME_BY_KEY[biomeKey];
    for (let attempt = 0; attempt < 24; attempt++) {
      const x = biome.x0 + 80 + rnd() * (biome.x1 - biome.x0 - 160);
      const floor = this.floorAt(x);
      const minY = Math.max(this.surface + 60, depthRange?.[0] ?? this.surface + 200);
      const maxY = Math.min(floor - 60, depthRange?.[1] ?? floor - 60);
      if (maxY <= minY) continue;
      const y = minY + rnd() * (maxY - minY);
      let blocked = false;
      for (const rock of this.rocks) {
        if ((x - rock.x) ** 2 + (y - rock.y) ** 2 < (rock.r + 40) ** 2) { blocked = true; break; }
      }
      if (!blocked) return { x, y };
    }
    return { x: (biome.x0 + biome.x1) / 2, y: (this.surface + this.floorAt((biome.x0 + biome.x1) / 2)) / 2 };
  }
}

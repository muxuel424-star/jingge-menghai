import { AIR_HUNT, FRENZY } from '../../data/expedition.js';
import { catchMeal, frenzyActive } from './frenzy.js';
import { initCoast,skyClock,tickCoast } from './surface-climate.js';
import { WEATHER } from '../../data/surface.js';
import { oceanCurrent } from '../../data/chart-life.js';
import { autoMeal, fitsMouth, inForwardMouth, tooBig } from './feeding.js';

const BIRD_TYPES = ['gull', 'gull', 'tern', 'pelican', 'gull', 'tern', 'gull', 'pelican'];
const BIRD_STATS = {
  gull: { r: 12, food: 16, mem: 14, pearls: 0, speed: 58, wing: 9.2, width: 40 },
  tern: { r: 7.5, food: 14, mem: 12, pearls: 0, speed: 69, wing: 9.6, width: 29 },
  pelican: { r: 28, food: 24, mem: 22, pearls: 1, speed: 48, wing: 6.4, width: 53 },
};
const wrap = (n, max) => (n % max + max) % max;

export function populateSurface(game, scene) {
  if (!scene.openWater) return null;
  const regions = Math.ceil(scene.width / 6100);
  const birds = [], ships = [], helicopters = [], drops = [];
  for (let i = 0; i < regions; i++) {
    const start = i * 6100;
    ships.push({
      id: `ship-${i}`, index: i, start,
      x: start + 1305, y: scene.waterline + 17, raidCd: 0, shake: 0,
    });
    helicopters.push({
      id: `heli-${i}`, index: i, start, lane: 2800,
      x: start + 830, y: scene.waterline - 380 - (i % 3) * 76, dir: 1, dropCd: 6 + i * 3, r:AIR_HUNT.helicopterRadius, dead:0,
    });
    for (let j = 0; j < BIRD_TYPES.length; j++) {
      const type = BIRD_TYPES[j], spec = BIRD_STATS[type];
      const offset = j * 193 + i * 401;
      const x=start+590+offset%(2600+(j%3)*260);
      if(x>scene.width+250)continue;
      const baseAlt = type==='pelican'?390+j*8:type==='tern'?190+j*12:85+j*9;
      birds.push({
        id: `bird-${i}-${j}`, type, spec, index: j, baseAlt,
        speed: spec.speed + (j % 4) * 8,
        x, y: scene.waterline - baseAlt,
        prevX: 0, prevY: 0, dir: 1, r: spec.r, dead: 0,
      });
    }
  }
  return { birds, ships, helicopters, drops, clock: 0,...initCoast(game,scene) };
}

function eatBird(game, bird, golden) {
  const p = game.player;
  bird.dead = 16;
  if (p.airborne) p.vy = Math.min(p.vy, -285);
  game.pearls += bird.spec.pearls*game.surface.rewardMul;
  game.stats.birds = (game.stats.birds ?? 0) + 1;
  game.stats.eaten++;
  game.addMem(bird.spec.mem*game.surface.rewardMul, bird.spec.food, bird.type, 5, bird.r);
  game.emit('eat', {
    kind: bird.type, mem: bird.spec.mem, x: bird.x, y: bird.y, combo: p.combo,
    aerial: true, golden, size: bird.r,
  });
}

function eatDrop(game, drop, _golden, meal) {
  const p = game.player;
  const airBonus = ((meal?.y ?? drop.y) < game.scene.waterline - 20 ? 2 : 1)*game.surface.rewardMul;
  drop.collected = true;
  game.pearls += drop.pearls * airBonus;
  game.stats.eaten++;
  if (p.airborne) p.vy = Math.min(p.vy, -240);
  game.addMem(drop.mem * airBonus, drop.food, drop.kind, (drop.charge??0) * airBonus, drop.r);
  game.emit('eat', {
    kind: drop.kind, mem: drop.mem * airBonus, x: drop.x, y: drop.y, combo: p.combo,
    aerial: airBonus > 1, golden: true, size: drop.r,
  });
}

function eatHelicopter(game, helicopter, golden) {
  const p=game.player;
  helicopter.dead=AIR_HUNT.respawn;
  helicopter.dropCd=8;
  game.pearls+=AIR_HUNT.pearls*game.surface.rewardMul;
  game.stats.helicopters=(game.stats.helicopters??0)+1;
  game.stats.eaten++;
  if(p.airborne)p.vy=Math.min(p.vy,-365);
  game.addMem(AIR_HUNT.mem*game.surface.rewardMul,AIR_HUNT.food,'helicopter',12,helicopter.r);
  game.emit('helicopter.catch',{x:helicopter.x,y:helicopter.y});
  game.emit('eat',{kind:'helicopter',mem:AIR_HUNT.mem,x:helicopter.x,y:helicopter.y,combo:p.combo,
    aerial:true,golden,size:helicopter.r});
}

const airborneMeal = { resolveOnRelease: false };

export function tickSurface(game, dt) {
  const s = game.surface;
  if (!s || !game.scene.openWater) return;
  const p = game.player, line = game.scene.waterline, inFrenzy = frenzyActive(game);
  s.clock += dt;
  const t = s.clock;
  skyClock(game);
  const weather=WEATHER[s.weather];

  // Cruise ships: breaching across the deck scatters a shower of golden dream orbs.
  for (const ship of s.ships) {
    ship.harbor=ship.index>0&&(ship.index*.347)%1>weather.ships;
    if(ship.harbor)continue;
    ship.raidCd = Math.max(0, ship.raidCd - dt);
    ship.shake = Math.max(0, ship.shake - dt);
    ship.x = ship.start + 1305 + Math.sin(t * .045 + ship.index) * 690;
    ship.y = line + 17 + Math.sin(t * .9 + ship.index) * 3*weather.waves;
    if (ship.raidCd <= 0 && p.airborne && Math.abs(p.x - ship.x) < 286 && p.y < line - 12 && p.y > line - 210) {
      ship.raidCd = 18; ship.shake = .65;
      p.vy = Math.min(p.vy, -320);
      game.stats.shipRaids = (game.stats.shipRaids ?? 0) + 1;
      for (let k = 0; k < 6; k++) {
        const vx = (k - 2.5) * 95 + (game.rng.next() - .5) * 35;
        s.drops.push({
          id: `orb-${game.nextId++}`, kind: 'orb',
          x: ship.x + (k - 2.5) * 38, y: line - 82, vx, vy: -290 - (k % 3) * 55,
          r: 15, life: 16, pearls: k % 2 === 0 ? 1 : 0, mem: 14, food: 12, charge: 4,
        });
      }
      game.emit('ship.raid', { x: ship.x, y: line - 75 });
    }
  }

  // Helicopters: patrol high and periodically parachute golden supply crates.
  for (const h of s.helicopters) {
    if(h.dead>0){h.dead=Math.max(0,h.dead-dt);continue;}
    if(h.frenzyMeal)continue;
    const travel = wrap(t * 140 + h.index * 707 + 480, h.lane * 2);
    h.dir = travel < h.lane ? 1 : -1;
    h.x = h.start + 350 + (h.dir > 0 ? travel : h.lane * 2 - travel);
    h.y = line - 380 - (h.index % 3) * 76 + Math.sin(t * .8 + h.index) * 23;
    if(p.airborne&&(inFrenzy||p.biteWindow>0)){
      const wide=p.r+h.r+(inFrenzy?FRENZY.reach:24+(p.biteReach??0));
      const high=p.r+h.r*.55+(inFrenzy?22:10);
      if(((h.x-p.x)/wide)**2+((h.y-p.y)/high)**2<=1){
        if(inFrenzy){if(catchMeal(game,h,eatHelicopter,airborneMeal))continue;}
        else{eatHelicopter(game,h,false);continue;}
      }
    }
    h.dropCd -= dt;
    if (h.dropCd <= 0 && Math.abs(h.x - p.x) < 1200 && s.drops.length < 18) {
      h.dropCd = 16;
      s.drops.push({
        id: `crate-${game.nextId++}`, kind: 'crate',
        x: h.x, y: h.y + 34, vx: h.dir * 26, vy: 64,
        r: 20, life: 22, pearls: 2, mem: 22, food: 18, charge: 6,
      });
    }
  }

  // Sea birds: breach out of the water to snatch them mid-air with chain-hop boost!
  for (const b of s.birds) {
    b.sheltering=(b.index+.2)/BIRD_TYPES.length>weather.birds;
    if(b.sheltering&&!b.frenzyMeal)continue;
    if (b.frenzyMeal) continue;
    if (b.dead > 0) { b.dead = Math.max(0, b.dead - dt); continue; }
    b.prevX = b.x; b.prevY = b.y;
    const flow=oceanCurrent(game.scene,b.x,line+72,game.time);
    if(flow&&Math.abs(flow.x)>1.5)b.dir=Math.sign(flow.x);
    b.x+=b.dir*b.speed*dt;
    if(b.x< -320||b.x>game.scene.width+320){
      b.x=wrap(b.x+320,game.scene.width+640)-320;
      b.prevX=b.x;
    }
    b.y = line - b.baseAlt - Math.sin(t * .85 + b.index * 1.6) * (b.type==='tern'?6:26);
    if (!p.airborne && p.y > line + 40) continue;
    if(inFrenzy){
      if(Math.hypot(b.x-p.x,b.y-p.y)<=p.r+b.r+FRENZY.reach&&fitsMouth(p,b,true))catchMeal(game,b,eatBird,airborneMeal);
      continue;
    }
    const biting=p.biteWindow>0;
    if(!inForwardMouth(p,b,biting)||!(biting||autoMeal(p,b)))continue;
    if(!fitsMouth(p,b)){
      if(biting)tooBig(game,b);
      continue;
    }
    eatBird(game,b,false);
    if(biting)game.emit('bite',{hit:true,meal:true,target:b.type,x:b.x,y:b.y});
  }

  // Parachute crates & dream orbs from ships/helicopters.
  for (let i = s.drops.length - 1; i >= 0; i--) {
    const d = s.drops[i];
    if (d.collected) { s.drops.splice(i, 1); continue; }
    if (d.frenzyMeal) continue;
    d.life -= dt;
    if (d.kind === 'crate') {
      if (d.y < line - 6) {
        d.x += (d.vx + Math.sin(t * 2.5 + i) * 24) * dt;
        d.y += d.vy * dt;
      } else {
        d.y = line - 4 + Math.sin(t * 3 + i) * 4;
        d.vx *= .94;
      }
    } else {
      d.vy += (d.y < line ? 520 : -25) * dt;
      if (d.y >= line) { d.vy *= .85; d.vx *= .9; }
      d.x += d.vx * dt; d.y = Math.min(line + 140, d.y + d.vy * dt);
    }
    const reach = p.r + d.r + (inFrenzy ? FRENZY.reach + 20 : 18);
    const dx = d.x - p.x, dy = d.y - p.y;
    if (dx * dx + dy * dy <= reach * reach) {
      if (inFrenzy) {
        if (catchMeal(game, d, eatDrop, airborneMeal)) continue;
      } else {
        eatDrop(game, d, false);
        s.drops.splice(i, 1);
        continue;
      }
    }
    if (d.life <= 0) s.drops.splice(i, 1);
  }
  tickCoast(game,dt);
}

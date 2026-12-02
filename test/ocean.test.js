import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/ocean/game.js';
import { TIERS, WORLD, SPECIES } from '../src/ocean/config.js';
import { isEdible } from '../src/ocean/creatures.js';

const STEP = 1 / 60;

// 简单机器人：追最近的可吃目标，躲开比自己大的掠食者
function botInput(g) {
  const p = g.player;
  let best = null, bestScore = Infinity, threat = null, threatD = Infinity;
  for (const cr of g.eco.creatures) {
    const d = Math.hypot(cr.x - p.x, cr.y - p.y);
    if (cr.spec.hunter && cr.mass > p.mass * 1.45 && d < 380 && d < threatD) { threat = cr; threatD = d; }
    if (!isEdible(p, cr, 0) || cr.spec.behavior === 'fly' || cr.key === 'plankton') continue;
    if (cr.y > g.world.surface + TIERS[p.tier].maxDepth - 40) continue;
    const score = d / (1 + cr.food * 0.04);
    if (score < bestScore) { bestScore = score; best = cr; }
  }
  let x = 0, y = 0;
  if (threat) { x = p.x - threat.x; y = p.y - threat.y; }
  else if (best) { x = best.x - p.x; y = best.y - p.y; }
  else { x = 1; y = 0; }
  const len = Math.hypot(x, y) || 1;
  const near = best && Math.hypot(best.x - p.x, best.y - p.y) < p.r + best.r + 50;
  return { x: x / len, y: y / len, boost: Boolean(threat) || (p.boost > 60 && !near), bite: near };
}

function play(seconds, seed) {
  const g = new Game({ seed });
  g.start(seed);
  const timeline = [];
  let t = 0;
  while (t < seconds && !g.ended) {
    g.step(STEP, botInput(g));
    t += STEP;
    if (timeline.length < g.player.tier + 1) timeline.push(Math.round(t));
  }
  return { g, t, timeline };
}

test('world floor and spawn are inside bounds', () => {
  const g = new Game({ seed: 3 });
  assert.ok(g.world.floorAt(WORLD.spawn.x) > WORLD.spawn.y + 100);
  for (let x = 0; x < WORLD.width; x += 97) {
    const f = g.world.floorAt(x);
    assert.ok(f > WORLD.surface + 600 && f <= WORLD.height, `floor ${f} at ${x}`);
  }
  for (const ch of g.world.chests) assert.ok(ch.y < g.world.floorAt(ch.x), 'chest above sand');
});

test('every species can be placed in at least one biome', () => {
  const g = new Game({ seed: 5 });
  for (const key of Object.keys(SPECIES)) assert.ok(g.eco.creatures.some(c => c.key === key), key);
});

test('food chain: tier-0 shark can eat small fish but not great whites', () => {
  const g = new Game({ seed: 9 }); g.start(9);
  const sardine = g.eco.creatures.find(c => c.key === 'sardine');
  const white = g.eco.creatures.find(c => c.key === 'greatwhite');
  assert.ok(isEdible(g.player, sardine));
  assert.ok(!isEdible(g.player, white));
});

test('swallowing grows biomass and evolves', () => {
  const g = new Game({ seed: 11 }); g.start(11);
  const before = g.player.r;
  g.player.biomass = TIERS[1].biomass - 1;
  const fish = g.eco.creatures.find(c => c.key === 'grouper');
  fish.x = g.player.x + 10; fish.y = g.player.y;
  g.swallow(fish);
  assert.equal(g.player.tier, 1);
  assert.ok(g.player.r > before);
});

test('bot survives and grows in a real run (balance smoke)', () => {
  const results = [1, 2, 3].map(seed => play(420, seed));
  for (const { g, t, timeline } of results) {
    console.log(`seed run: ${Math.round(t)}s tier=${g.player.tier} eaten=${g.stats.totalEaten} score=${Math.round(g.stats.score)} coins=${g.stats.coins} evolveAt=${timeline.join(',')} ended=${g.ended}`);
  }
  assert.ok(results.some(r => r.g.player.tier >= 2), 'some run reaches tier 2 within 7 minutes');
  assert.ok(results.every(r => r.t > 60), 'no run dies in the first minute');
});

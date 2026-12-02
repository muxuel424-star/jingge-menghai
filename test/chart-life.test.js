import test from 'node:test';
import assert from 'node:assert/strict';
import { Expedition } from '../src/sim/expedition.js';
import { OPEN_SEAS } from '../src/data/expedition.js';
import { currentAt } from '../src/data/chart-life.js';
import { movePlayer } from '../src/sim/systems/movement.js';

test('the two calderas lift an idle swimmer who can steer out of either column', () => {
  const game = new Expedition({seed: 315});
  game.start();
  game.loadSea(3);
  const { scene, player } = game;
  for (const kind of ['fumarole', 'vent']) {
    const site = scene.chartLandmarks.find(l => l.kind === kind);
    const [a,b] = site.flow.slice(-2);
    const start = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
    game.place(start);
    const current = currentAt(scene.chartCurrents, player.x, player.y, 0);
    assert.ok(current?.y < -230);
    for (let i = 0; i < 90; i++) movePlayer(game, 1/60, {});
    assert.ok(start.y - player.y > 270);
    for (let i = 0; i < 135; i++) movePlayer(game, 1/60, {x: 1});
    assert.ok(player.x - start.x > 220);
    assert.equal(currentAt(scene.chartCurrents, player.x, player.y, 0), null);
  }
});

test('the bay tide reverses and each landmark hosts its own live wildlife', () => {
  const [bay] = OPEN_SEAS, r = bay.chartCurrents[0];
  const x = r.x + r.tx * r.length / 2, y = r.y + r.ty * r.length / 2;
  assert.ok(currentAt(bay.chartCurrents, x, y, 0).x > 50);
  assert.ok(currentAt(bay.chartCurrents, x, y, Math.PI/.14).x < -50);
  const game = new Expedition({seed: 791});
  game.start();
  for (let index = 0; index < OPEN_SEAS.length; index++) {
    game.loadSea(index);
    const siteResidents = game.habitat.units.filter(f => f.site.landmark);
    for (const site of game.scene.landmarkShoals) {
      assert.deepEqual(new Set(siteResidents.filter(f => f.site === site).map(f => f.key)), new Set(site.animals));
    }
    if (index === 4) {
      const whale = siteResidents.find(f => f.key === 'archiveWhale');
      assert.ok(whale.patrol.to - whale.patrol.from >= 224);
    }
  }
});

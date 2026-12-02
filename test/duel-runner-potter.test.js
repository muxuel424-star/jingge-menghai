import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuel } from '../src/sim/systems/chart-duel.js';
import { startRunnerPotter, tickRunnerPotter } from '../src/sim/systems/duel-runner-potter.js';

const dt = 1 / 60;

function start(id, slot, p, phase = 1) {
  const s = createDuel(id);
  s.phase = phase;
  s.p = { ...p };
  assert.equal(startRunnerPotter(s, slot), true);
  return s;
}

function play(s, input = () => ({})) {
  const hits = [], steps = new Set();
  for (let i = 0; i < 480; i++) {
    steps.add(s.step);
    s.age += dt;
    s.time += dt;
    s.hurt = 0;
    if (!tickRunnerPotter(s, dt, input(s))) break;
    if (s.hurt) hits.push({ amount: s.hurt, step: s.step });
  }
  return { hits, steps };
}

test('relay returns around the pennant, hits the original aim and can be cancelled by biting the knot', () => {
  const p = { x: 241, y: 280 };
  const blocked = start(0, 1, p);
  blocked.p = { ...blocked.runnerPotter.flag };
  assert.deepEqual(play(blocked, () => ({ bite: true })).hits, []);
  assert.equal(blocked.counter, 1);
  assert.equal(blocked.step, 'open');

  const exposed = start(0, 1, p);
  assert.deepEqual(play(exposed).hits, [{ step: 'relayRun', amount: 19 }]);
  assert.equal(exposed.runnerPotter.leg, 1);
  assert.ok(exposed.b.weak > 0);
});

test('surf damages once per crest, and preserves both its green break and the eye in phase three', () => {
  const p = { x: 250, y: 280 };
  assert.deepEqual(play(start(0, 2, p, 3)).hits.map(hit => hit.amount), [18, 12]);
  for (const radius of [0, 125]) {
    const safe = start(0, 2, p, 3);
    const { center, gap } = safe.runnerPotter;
    safe.p = { x: center.x + Math.cos(gap) * radius, y: center.y + Math.sin(gap) * radius };
    assert.deepEqual(play(safe).hits, []);
  }
});

test('porcelain vessels fracture in sequence and the marked crack can vent the whole set', () => {
  const p = { x: 360, y: 280 };
  const hot = start(1, 1, p);
  assert.equal(play(hot).hits.length, 3);
  assert.ok(hot.runnerPotter.jars.every(jar => jar.fired));
  const escaped = start(1, 1, p);
  escaped.p = { x: 60, y: 400 };
  assert.deepEqual(play(escaped).hits, []);
  const counter = start(1, 1, p);
  counter.p = { ...counter.runnerPotter.jars[counter.runnerPotter.cracked] };
  assert.deepEqual(play(counter, () => ({ bite: true })).hits, []);
  assert.equal(counter.step, 'open');
  assert.ok(counter.counterDamage > 0);
});

test('kiln fire is directional, reflects from an intact plate and leaves the outside lane safe without cover', () => {
  for (const dir of [1, -1]) {
    const p = { x: dir === 1 ? 70 : 890, y: 116 };
    const hot = start(1, 2, p);
    assert.deepEqual(play(hot).hits, [{ amount: 21, step: 'glazeSweep' }]);

    const hidden = start(1, 2, p);
    hidden.p = { x: 460, y: 116 };
    assert.deepEqual(play(hidden).hits, []);
    assert.equal(hidden.counter, 1);

    const exposed = start(1, 2, p);
    exposed.plateHp = [0, 0, 0];
    exposed.p = { x: 460, y: 116 };
    assert.equal(play(exposed).hits.length, 1);

    const escaped = start(1, 2, p);
    escaped.plateHp = [0, 0, 0];
    escaped.p.y += 110;
    assert.deepEqual(play(escaped).hits, []);
  }
});

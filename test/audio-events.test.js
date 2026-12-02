import test from 'node:test';
import assert from 'node:assert/strict';
import { SoundEffects } from '../src/audio/sfx.js';
import { MODES, BOSS_TELLS, MIX } from '../src/data/audio.js';
import { BOSSES } from '../src/data/index.js';
import { Song } from '../src/sim/song.js';

function probe(level = 1) {
  const tones = [], scheduled = [];
  const engine = { ctx: { currentTime: 10 }, level, distance: () => ({ volume: 1, pan: 0 }),
    tone(options) {
      const voice = { source: { frequency: { setValueAtTime(value, time) { scheduled.push({ value, time }); } } },
        gain: { gain: { setTargetAtTime() {} } }, stop() { this.stopped = true; } };
      tones.push({ ...options, voice }); return voice;
    } };
  const sfx = new SoundEffects(engine);
  return { engine, sfx, tones, scheduled };
}

test('actual simulation event aliases produce pickup, enemy, armor and movement sounds', () => {
  for (const [name, data] of [['item.pickup', { key: 'heal' }], ['fish.attack', { kind: 'abyss' }],
    ['fish.crack', {}], ['jelly.bounce', {}], ['hazard.vent', {}], ['whoosh', {}],
    ['fragment.collect', {}], ['instrument.hit', { key: 'schoolBell' }]]) {
    const { sfx, tones } = probe(); sfx.event(name, data);
    assert.ok(tones.length + sfx.pending.length > 0, `${name} must be audible`);
  }
});

test('same-frame meals each retrigger a centered sound, with separate normal and gold accents', () => {
  const { engine, sfx, tones } = probe();
  engine.distance = data => ({ volume: data.x != null ? 0 : 1, pan: 0 });
  for (let i = 0; i < 5; i++) sfx.event('eat', { kind: 'needle', wildlife: true, size: 11, x: 3000, combo: i + 1 });
  for (let i = 0; i < 3; i++) sfx.event('eat', { kind: 'needle', wildlife: true, size: 11, x: 3000, golden: true });
  assert.equal(tones.filter(tone => tone.wave === 'noise').length, 1);
  for (let i = 0; i < 36; i++) {
    engine.ctx.currentTime += 1 / 60;
    sfx.flush();
  }
  const transients = tones.filter(tone => tone.wave === 'noise');
  assert.equal(transients.length, 8);
  assert.ok(transients.slice(0, 5).every(tone => tone.pan === 0 && tone.filter.frequency === 3400));
  assert.ok(transients.slice(5).every(tone => tone.pan === 0 && tone.filter.frequency === 4750));
  assert.ok(transients.slice(1).every((tone, i) => tone.when - transients[i].when >= .039 - 1e-6));
  assert.equal(sfx.meals.length, 0);
});

test('a full audio frame defers a meal until a voice is available', () => {
  const { engine, sfx, tones } = probe();
  engine.issued = MIX.voicesPerFrame;
  sfx.event('eat', { kind: 'fry' });
  assert.equal(tones.length, 0);
  assert.equal(sfx.meals.length, 1);
  engine.issued = 0;
  sfx.flush();
  assert.ok(tones.length > 0);
  assert.equal(sfx.meals.length, 0);
});

test('the expedition uses available recordings for different meals and impact actions', () => {
  const { engine, sfx, tones } = probe();
  engine.samples = new Map(['gulpQuick', 'gulpWet', 'gulpDeep', 'goldChime', 'chomp', 'impact', 'splashOut']
    .map(key => [key, {}]));
  sfx.event('eat', { kind: 'needle', combo: 1, size: 12 });
  sfx.event('eat', { kind: 'needle', combo: 2, size: 12 });
  sfx.event('eat', { kind: 'abyss', size: 28, golden: true });
  sfx.event('jet.bounce', { count: 2, power: .88 });
  for (let i = 0; i < 18; i++) {
    engine.ctx.currentTime += 1 / 60;
    sfx.flush();
  }
  const samples = tones.map(tone => tone.sample);
  assert.deepEqual(samples, ['gulpQuick', 'impact', 'splashOut', 'gulpWet', 'goldChime', 'gulpDeep', 'chomp']);
  assert.ok(tones.every(tone => tone.bus === 'sfx'));
});

test('every authored Boss skill has a distinct windup score in that encounter', () => {
  for (const boss of Object.values(BOSSES)) {
    const scores = new Set();
    for (const skill of boss.skills) {
      const score = BOSS_TELLS[boss.key]?.[skill.key];
      assert.ok(score, `${boss.key}.${skill.key} has no tell`);
      const signature = JSON.stringify(score); assert.ok(!scores.has(signature)); scores.add(signature);
      const { sfx, tones } = probe(boss.level); sfx.event('boss.tell', { key: boss.key, skill: skill.key, windup: skill.tell });
      assert.ok(tones.length + sfx.pending.length >= 3);
    }
  }
});

test('thermal, rock and light warnings remain distinct for actual camelCase hazard kinds', () => {
  const outputs = ['thermalVent', 'fallingTimber', 'lightGrate'].map(kind => {
    const { sfx, tones } = probe(); sfx.event('env.warn', { kind });
    return JSON.stringify(tones.map(({ frequency, wave, filter }) => ({ frequency, wave, filter })));
  });
  assert.equal(new Set(outputs).size, 3);
});

test('audio-clock scheduling includes Qwen half-beat and Claude final fifth note before frames arrive', () => {
  for (const level of [2, 5]) {
    const { engine, sfx, scheduled } = probe(level), mode = MODES[level];
    sfx.event('song.start', { response: true, bpm: 72, clock: 20, startedAt: 20, age: 0 });
    for (let i = 0; i < mode.melody.length; i++) {
      assert.ok(scheduled.some(note => note.value === mode.melody[i]
        && Math.abs(note.time - (10 + mode.beats[i] * 60 / 72)) < 1e-9));
    }
    const count = scheduled.length;
    engine.ctx.currentTime = 12.02;
    sfx.event('song.beat', { beat: 2, index: 2, clock: 22 });
    assert.equal(scheduled.length, count, 'a late animation frame cannot reschedule audio pitches');
    assert.ok(Math.abs(sfx.song.drift - .02) < 1e-9);
    assert.ok(sfx.pending.some(tone => tone.songSerial != null));
    const voices = [...sfx.song.voices]; sfx.event('song.cancel');
    assert.ok(voices.every(voice => voice.stopped));
    assert.equal(sfx.pending.filter(tone => tone.songSerial != null).length, 0);
  }
});

test('normal whale melody is seeded, moves one pentatonic step, and exposes a replay clock anchor', () => {
  const left = new Song({ level: 3 }), right = new Song({ level: 3 });
  left.begin(); right.begin(); assert.deepEqual(left.noteSteps, right.noteSteps);
  const notes = left.noteSteps;
  for (let i = 1; i < notes.length; i++) assert.ok([1, 4].includes((notes[i] - notes[i - 1] + 5) % 5));
  assert.equal(left.payload().startedAt, 0); assert.equal(left.payload().clock, 0);
});

test('final choir is gated by awakening, and its four phrases preserve each colleague mode', () => {
  const { sfx, tones } = probe(5);
  sfx.event('boss.gate.result', { key: 'claude', phase: 3, quality: 'Perfect' });
  assert.equal(tones.length + sfx.pending.length, 0);
  sfx.event('awakening', { key: 'claude', phase: 3, quality: 'Perfect' });
  const choir = [...tones, ...sfx.pending].filter(tone => tone.tonalLevel != null);
  assert.deepEqual([...new Set(choir.map(tone => tone.tonalLevel))], [1, 2, 3, 4]);
  for (const tone of choir) assert.ok(MODES[tone.tonalLevel].melody.includes(tone.frequency));
});

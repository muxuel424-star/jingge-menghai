import { BABBLE, BOSS_PITCH, BOSS_TELLS, MIX, modeFor, quantize } from '../data/audio.js';
import { WhaleSong } from './song.js';
import { beatSound } from '../data/duel-beats.js';

const N = (frequency, end, duration, volume, extra = {}) =>
  ({ wave: 'noise', duration, volume, filter: { frequency, end }, ...extra });
const T = (note, duration, volume, extra = {}) => ({ note, duration, volume, ...extra });
const S = (sample, volume, extra = {}) => ({ sample, volume, bus: 'sfx', attack: .003, ...extra });
const formSample={moon:['rush',1.47],coral:['sonar',.93],prism:['jetWhoosh',1.24],gold:['goldChime',.88],diamond:['goldChime',1.4],astral:['sonar',.68]};
const formImpact={blast:['impact',.62],detonate:['sonar',.49],slice:['rush',1.85],break:['impact',1.3],latch:['chomp',1.14],catch:['goldChime',1.5],shatter:['goldChime',1.63]};

export class SoundEffects {
  constructor(engine) {
    this.engine = engine;
    this.last = new Map();
    this.pending = [];
    this.meals = [];
    this.nextMeal = 0;
    this.song = new WhaleSong(this);
    this.lineVoices = [];
  }

  flush() {
    const now = this.engine.ctx?.currentTime ?? 0;
    this.flushMeals();
    const ready = this.pending.filter(item => item.when <= now + MIX.lookahead);
    this.pending = this.pending.filter(item => item.when > now + MIX.lookahead);
    for (const item of ready) {
      const voice = this.engine.tone(item);
      if (item.babble && voice) this.lineVoices.push(voice);
    }
  }

  play(key, cooldown, layers, data = {}, priority = 1) {
    const audio = this.engine, now = audio.ctx?.currentTime;
    if (now == null || now - (this.last.get(key) ?? -Infinity) < cooldown) return;
    const spatial = audio.distance(data);
    if (!spatial.volume) return;
    this.last.set(key, now);
    const scale = modeFor(audio.level).scale;
    for (const layer of layers) {
      const index = ((layer.note ?? 0) % 5 + 5) % 5;
      const octave = Math.floor((layer.note ?? 0) / 5);
      const options = { ...layer,
        frequency: layer.frequency ?? scale[index] * 2 ** octave,
        volume: layer.volume * spatial.volume,
        pan: spatial.pan, wet: layer.wet ?? .2, priority,
        when: now + (layer.delay ?? 0), delay: 0,
      };
      delete options.note;
      if (key.startsWith('babble.')) options.babble = true;
      if (options.when > now + MIX.lookahead) this.pending.push(options);
      else {
        const voice = audio.tone(options);
        if (options.babble && voice) this.lineVoices.push(voice);
      }
    }
  }

  arpeggio(key, notes = [0, 2, 4], { gap = .09, duration = .38, volume = .08,
    wet = .5, bus, wave = 'sine', ...data } = {}) {
    this.play(key, .08, notes.map((note, index) => T(note, duration, volume,
      { delay: index * gap, wet, bus, wave })), data, 2);
  }

  playRecording(key, cooldown, layers, data = {}, priority = 3) {
    if (!this.engine.samples?.has(layers[0].sample)) return false;
    this.play(key, cooldown, layers.filter(layer => !layer.sample || this.engine.samples.has(layer.sample)), data, priority);
    return true;
  }

  recordedAction(name, data) {
    if (!this.engine.samples?.size) return false;
    switch (name) {
      case 'form.skill': {
        const sample=formSample[data.key];
        return Boolean(sample&&this.playRecording(name,.12,[S(sample[0],.36,{rate:sample[1],wet:.28})],data));
      }
      case 'form.block':
        return this.playRecording(name,.19,[S('impact',.23,{rate:1.45}),S('goldChime',.28,{delay:.025,rate:1.7})],data);
      case 'form.impact': {
        const impact=formImpact[data.phase];
        return Boolean(impact&&this.playRecording(name,.085,[S(impact[0],.39,{rate:impact[1],wet:.31})],data));
      }
      case 'bite':
        return data.hit
          ? this.playRecording('biteHit', .05, [S('chomp', .35, { rate: 1.16, wet: .12 })])
          : this.playRecording('biteWhiff', .05, [S('rush', .25, { rate: 1.48, wet: .21 })]);
      case 'dash':
        return this.playRecording(name, .3, [
          S('rush', .38, { rate: .81, wet: .12 }),
          S('splashOut', .17, { delay: .017, rate: 1.46, wet: .22 }),
        ]);
      case 'hurt':
        return this.playRecording(name, .18, [
          S('hurt', .41, { wet: .12 }), S('impact', .19, { rate: .77, wet: .27 }),
        ], {}, 4);
      case 'splash':
        return this.playRecording(name, .2, [
          S(data.exit ? 'splashOut' : 'splashIn', .27 * Math.min(1.45, data.power ?? 1), { wet: .25 }),
        ], data);
      case 'jet.bounce':
        return this.playRecording(name, .08, [
          S('impact', .37 + data.power * .16, { rate: .83 + Math.min(data.count, 7) * .043, wet: .22 }),
          S('splashOut', .22, { rate: 1.34, wet: .32, delay: .023 }),
        ], data, 4);
      case 'helicopter.catch':
        return this.playRecording(name, .22, [
          S('impact', .44, { rate: 1.16, wet: .19 }), S('chomp', .29, { rate: .78, delay: .033, wet: .18 }),
        ], data, 4);
      case 'facility.use':
        if (data.kind === 'jet'||data.kind==='tideWheel') return this.playRecording('jet.launch', .18, [
          S('jetWhoosh', .50, { rate: .70, wet: .24 }),
          S('splashIn', .35, { delay: .043, rate: 1.28, wet: .31 }),
        ], {}, 4);
        if(data.kind==='salvageWinch')return this.playRecording('winch',.25,[S('impact',.33,{rate:.66}),S('impact',.23,{rate:.94,delay:.12}),S('goldChime',.23,{delay:.31})],data);
        if(data.kind==='prismMirror')return this.playRecording('mirror',.25,[S('goldChime',.35,{rate:1.47,wet:.53}),S('sonar',.21,{rate:1.26,delay:.12})],data);
        if(data.kind==='ventBoiler')return this.playRecording('boiler',.25,[S('impact',.39,{rate:.62}),S('jetWhoosh',.47,{rate:.83,wet:.36})],data);
        if(data.kind==='boneLantern')return this.playRecording('lantern',.25,[S('sonar',.39,{rate:.63,wet:.70}),S('goldChime',.17,{rate:.83,delay:.26})],data);
        if (data.kind === 'sonar') return this.playRecording(name, .2, [S('sonar', .30, { wet: .32 })], data);
        if (data.kind === 'vault') return this.playRecording(name, .2, [
          S('impact', .30, { wet: .18 }), S('goldChime', .30, { delay: .075, wet: .25 }),
        ], data);
        return false;
      default:
        return false;
    }
  }

  event(name, data = {}) {
    if(name==='bite.impact')return this.play(name,.12,[T(0,.26,.15,{frequency:66,end:37,wet:.7}),N(2800,460,.12,.12)],data,3);
    if(name==='feel.heartbeat'){
      const v=.035+.10*data.danger;
      return this.play(name,.28,[T(0,.115,v,{frequency:78,end:43}),T(0,.15,v*.7,{frequency:65,end:36,delay:.15}),
        N(780,240,.32,v*.3,{delay:.24,attack:.08})],{},2);
    }
    if(name==='bite.tooBig')return this.play(name,.08,[T(0,.12,.14,{frequency:123,end:49,wave:'triangle'}),
      N(1600,350,.08,.12)],data,3);
    if(name==='bite.whiff')return this.play(name,.08,[N(680,170,.19,.11)],data,2);
    if (name === 'fragment.collect') this.babble('player');
    const aliases = { 'item.pickup': 'item.pick', 'instrument.hit': 'instrument', 'hazard.vent': 'geyser',
      'jelly.bounce': 'boing', 'song.break': 'song.cancel', 'fish.attack': 'fish.release',
      'fragment.collect': 'heal', 'melody.collect': 'heal', 'dream.collect': 'ui.pick', 'current.enter': 'whoosh' };
    name = aliases[name] ?? name;
    if(name==='duel.cue')return this.duelCue(data);
    if (this.recordedAction(name, data)) return;
    if (name === 'song.start') return this.song.start(data);
    if (name === 'song.beat') return this.song.beat(data);
    if (name === 'song.cancel') return this.stopSong();
    if (name === 'song.release') return this.releaseSong(data);
    if (name === 'song.resonate') return this.arpeggio(name, [0, 2, 4, 5, 7, 9, 10, 7, 5],
      { gap: .18, duration: 2, volume: .065, wet: 1, bus: 'music' });
    if(name==='form.impact'&&!formImpact[data.phase])return;
    if(name.startsWith('form.')){
      const notes={moon:[3,7,9],coral:[0,-3],prism:[1,4,7,10],gold:[3,6,8],diamond:[6,4,8]}[data.key]??[4,7];
      return this.arpeggio(name,notes,{...data,gap:.054,volume:.083,wet:.34});
    }
    if (name === 'wild.hurt') return this.play(data.rally ? 'rally.hit' : 'wild.hurt', .06,
      data.rally ? [T(7, .12, .05, { wave: 'sine', wet: .25 })]
        : [T(2, .16, .08, { wave: 'triangle' }), N(3200, 700, .1, .07)], data, 2);
    if (name === 'frenzy.beat') return this.arpeggio(name, [4, 7, 9], { gap: .045, duration: .22, volume: .065, wet: .25 });
    if (name === 'ship.raid' || name === 'mission.complete') return this.arpeggio(name, [0, 4, 7, 9], { gap: .065, duration: .35, volume: .08, wet: .45 });
    if (name === 'helicopter.catch') return this.play(name,.22,[
      N(5100,460,.34,.14),T(-4,.2,.11,{wave:'triangle',end:60}),T(9,.36,.08,{delay:.11,wet:.35}),
    ],data,4);
    if (name === 'facility.use') return data.kind==='jet'?this.play('jet.launch',.18,[
      N(360,5300,.48,.16,{wet:.36}),T(-3,.31,.15,{frequency:114,end:66,wave:'triangle',wet:.3}),
      T(7,.24,.08,{delay:.07,wet:.45}),
    ],data,4):
      this.arpeggio(name,data.kind==='sonar'?[0,5,10]:[0,3,7],{gap:.085,duration:.48,volume:.07,wet:.65});
    if (name === 'jet.bounce') {
      const weight=.55+data.power*.45;
      return this.play(name,.08,[
        N(3200,400,.18,.15*weight,{wet:.35}),T(0,.22,.12*weight,{frequency:154+Math.min(5,data.count)*21,end:67,wave:'triangle'}),
      ],data,4);
    }
    if (name === 'eat') return this.eat(data.kind, data.combo ?? 0, data);
    if (name === 'bite') return this.play(data.hit ? 'biteHit' : 'biteWhiff', .05,
      data.hit ? [N(1800, 160, .18, .18), T(-5, .12, .055, { wave: 'square' })]
        : [N(4800, 900, .07, .09)], data);
    if (name === 'dash') return this.play(name, .3, [N(1800, 300, .35, .11, { wet: .2 })], data);
    if (name === 'splash') return this.play(name, .2, [N(data.exit?4900:2300,430,.41,.13*data.power,{wet:.33}),T(-6,.28,.095)], data);
    if (name === 'expedition.portal') return this.arpeggio(name,[0,2,7],{gap:.12,duration:.65,volume:.065,wet:.9});
    if (name === 'hurt') return this.play(name, .18,
      [N(1800, 190, .16, .16), T(-5, .29, .14, { end: modeFor(this.engine.level).scale[0] / 4, wet: .3 })], data, 3);
    if(name==='voyage.growth'){
      this.playRecording('growth.pearl',.5,[S('goldChime',.24,{rate:1.18,wet:.32})],data,3);
      return this.arpeggio(name,[0,3,5,7],{...data,gap:.067,duration:.32,volume:.076,wet:.43});
    }
    if(name==='voyage.death'){
      this.resetMealQueue();
      this.engine.duck('music',.25,.8);
      return this.play(name,.8,[
        T(0,.22,.16,{frequency:82,end:40,wave:'sine',wet:.18}),
        N(1180,180,.69,.095,{delay:.1,attack:.09,wet:.42}),
        T(0,.41,.07,{delay:.36,frequency:61,end:34,wave:'triangle',wet:.38}),
      ],data,4);
    }
    if (name === 'heal' || name === 'evolve') return this.arpeggio(name, [0, 2, 4, 5], { ...data, volume: .09, wet: .5 });
    if (name === 'dream.deliver') return this.arpeggio(name, [0, 2, 4], { ...data, gap: .12 });
    if (name === 'dream.scatter') return this.arpeggio(name, [4, 2, 0], { ...data, volume: .04 });
    if (name === 'nightmare.calm') return this.arpeggio(name, [0, 2, 4, 5], { ...data, duration: .7, wet: .8, volume: .055 });
    if (name === 'shield.break') return this.play(name, .1, [T(9, .3, .08), N(4800, 900, .15, .05)], data);
    if (!data.silentStory&&['boss.enter', 'boss.phase', 'boss.gate', 'boss.down'].includes(name)) {
      this.babble(data.key, name === 'boss.phase' ? MIX.phaseSilence : name === 'boss.down' ? (data.lineAt ?? 3.2) : 0);
    }
    if (name === 'item.pick') return this.pickup(data);
    if (name === 'fish.tell' || name.startsWith('fish.tell.')) return this.fish('tell', data.kind ?? name.split('.').pop(), data);
    if (name === 'fish.release' || name.startsWith('fish.release.')) return this.fish('release', data.kind ?? name.split('.').pop(), data);
    if (name === 'fish.crack') return this.play(name, .1, [N(4800, 950, .18, .12), T(7, .15, .04, { wave: 'square' })], data);
    if (name === 'boss.tell' || name.startsWith('boss.tell.')) return this.bossTell(data);
    if (name === 'boss.attack' || name.startsWith('boss.attack.')) return this.bossAttack(data);
    if (name === 'boss.hurt') return this.play(data.back ? 'boss.backhit' : name, .15,
      [T(4, .22, .09, { wave: 'triangle', end: modeFor(this.engine.level).scale[0] }), N(4800, 950, .12, .08),
        ...(data.back ? [T(9, .2, .055, { wet: .5 })] : [])], data, 2);
    if (name === 'boss.stone') return this.play(name, .1, [N(950, 190, .11, .07), T(-3, .16, .045)], data, 3);
    if (name === 'boss.yarn.bounce') return this.play(name, .1, [T(5, .15, .055, { wave: 'sine' }), N(650, 220, .08, .025)], data);
    if (name === 'boss.phase') return this.play(name, .5,
      [T(-5, 1.2, .18, { wave: 'sine', vibrato: 13, wet: .75, bus: 'music' })], data, 4);
    if (name === 'boss.down') return this.down(data);
    if (name === 'boss.gate') return this.arpeggio(name, [0, 1, 2, 3], { gap: .12, volume: .045, wet: .65 });
    if (name === 'awakening') return this.choir();
    if (name === 'env.warn' || name === 'env.fire') return this.environment(name, data);
    if (name === 'geyser') return this.play(name, .4, [N(380, 1800, 1.2, .095)], data);
    if (name === 'whoosh') return this.play(name, .6, [N(600, 1800, .5, .065)], data);
    if (name === 'boing') return this.play(name, .3,
      [T(0, .3, .09, { end: modeFor(this.engine.level).scale[4] }), T(5, .22, .035, { wave: 'triangle' })], data);
    if (name === 'instrument') return this.arpeggio(name, [0, 4, 7], { ...data, wet: .9, duration: 1.4, volume: .09 });
    if (name === 'dialogue') return this.babble(data.speaker ?? data.key ?? 'player');
    if (name === 'dawn.bell') return this.arpeggio(name, [0, 4, 5], { gap: .45, duration: 2.2, volume: .09, wet: .9, bus: 'music' });
    if (name === 'ui.upgrade') {
      const base={power:246.94,bite:293.66,speed:329.63}[data.key]??261.63;
      const pitch=base*2**((data.level-1+Math.min(4,data.streak-1))/12);
      const impact=data.key==='power'?[1550,165]:data.key==='bite'?[5350,740]:[2500,5100];
      return this.play(name,.058,[
        N(impact[0],impact[1],.112,.105,{bus:'voice',wet:.05}),
        T(0,.135,.135,{frequency:pitch/2,end:pitch*.31,wave:'triangle',bus:'voice',wet:.08}),
        T(0,.25,.09,{frequency:pitch,wave:'triangle',delay:.038,bus:'voice',wet:.18}),
        T(0,.26,.083,{frequency:pitch*1.5,delay:.091,bus:'voice',wet:.29}),
        T(0,.32,.066,{frequency:pitch*2,delay:.145,bus:'voice',wet:.35}),
        ...(data.max?[T(0,.43,.058,{frequency:pitch*3,delay:.20,bus:'voice',wet:.42})]:[]),
      ],{},3);
    }
    if(name==='ui.form.select')return this.arpeggio(name,[0,4,5],{gap:.055,duration:.27,volume:.055,wet:.28,bus:'voice'});
    if(name==='ui.form.unlock')return this.arpeggio(name,[0,2,4,7,10],{gap:.062,duration:.45,volume:.10,wet:.33,bus:'voice'});
    if (name.startsWith('ui.')) {
      const notes = name === 'ui.seal' ? [0, 4, 5] : name === 'ui.confirm' ? [2, 4] : [4];
      return this.arpeggio(name, notes, { bus: 'voice', duration: .18, volume: .055, wet: .1 });
    }
    if (name === 'state.change') {
      if (!['SURFACE', 'DEEP', 'BOSS'].includes(data.to)) {
        this.stopSong();
        this.resetMealQueue();
      }
      if (data.to === 'DAWN' && data.outcome !== 'DEVOURED') this.event('dawn.bell');
      if (data.to === 'DESCENT') this.play('descent', 1, [T(-5, 3, .065, { bus: 'music', wet: 1 }),
        N(700, 220, 1.3, .035, { delay: 1.2, wet: .8 })]);
    }
    if (name === 'counterkill') return this.play(name, .5, [T(-5, 1.5, .09, { wet: .8 }),
      N(900, 160, .8, .065, { delay: .5 }), T(7, .4, .06, { delay: 1.3, wet: .8 })], data, 4);
    if(name==='frenzy'&&data.expedition)return this.play(name,.15,[
      N(340,4650,.34,.125,{wet:.29}),T(0,.28,.14,{frequency:156,end:55,wave:'triangle',wet:.16}),
      T(0,.32,.14,{frequency:523.25,delay:.07,wave:'triangle'}),
      T(0,.39,.14,{frequency:783.99,delay:.13,wave:'triangle'}),
      T(0,.46,.12,{frequency:1046.5,delay:.19,wet:.43}),
    ],{},4);
    if (name === 'frenzy') return this.arpeggio(name, [0, 2, 4, 5, 9], { volume: .055, wet: .5 });
    if (name === 'frenzy.end') return this.arpeggio(name, [9, 5, 2, 0],
      {gap:.075,duration:.42,volume:.045,wet:.6,bus:'music'});
    if (name === 'shortcut') return this.play(name, .5, [N(600, 1600, .4, .045), T(5, .35, .045, { wet: .5 })], data);
    if (name === 'run.finish' && data.outcome !== 'CLEARED') return this.arpeggio('failure', [2, 0, -3],
      { gap: .4, duration: 1.2, volume: .06, wet: .8, bus: 'music' });
  }

  resetMealQueue() {
    this.meals.length = 0;
    this.nextMeal = 0;
  }

  flushMeals() {
    const audio = this.engine, now = audio.ctx?.currentTime;
    if (now == null || !this.meals.length || this.nextMeal > now + .015) return;
    const slots = Math.min(MIX.voicesPerFrame - (audio.issued ?? 0), MIX.voices - (audio.voices?.size ?? 0));
    if (slots <= 0) return;
    const start = Math.max(this.nextMeal, now);
    const { key, layers } = this.meals.shift();
    // All swallows are player feedback, even when the positional listener is a frame behind.
    this.play(key, 0, layers.slice(0, slots).map(layer => ({ ...layer,
      delay: start - now + (layer.delay ?? 0),
    })), {}, 4);
    this.nextMeal = start + (this.meals.length > 8 ? .039 : .057);
  }

  eat(kind = 'fry', combo = 0, data = {}) {
    const heavy = data.tier==null?data.size>=24:data.tier>=2;
    const key = data.golden ? (heavy ? 'eat.gold.heavy' : 'eat.gold') : `eat.${kind}`;
    const take = heavy ? 'gulpDeep' : combo % 2 ? 'gulpQuick' : 'gulpWet';
    const rate=data.pitch==null?.91+(combo%5)*.053:data.pitch*(data.tier===1?2**(2/12):1);
    if (this.engine.samples?.has(data.golden ? 'goldChime' : take)) {
      const layers = [
        ...(data.golden ? [S('goldChime', .35, { rate: heavy ? .87 : rate * 1.08, wet: .20 })] : []),
        S(take, data.golden ? .22 : .39, { rate: heavy ? rate * .86 : rate, wet: .08, delay: data.golden ? .021 : 0 }),
        ...(heavy ? [S('chomp', .23, { rate: .83*rate, wet: data.tier===3?.48:.17, delay: .019 })] : []),
      ];
      const available=layers.filter(layer=>this.engine.samples.has(layer.sample));
      if(data.tier!=null){
        const freq=[610,310,60,52][data.tier];
        available.push(T(0,data.tier===3?.26:.12,.095,{frequency:freq*(heavy?1:rate),end:freq*.65,wet:data.tier===3?.65:.12}));
      }
      this.meals.push({key,layers:available});
      this.flushMeals();
      return;
    }
    if (data.golden) {
      const root = (heavy ? 430 : 680) + Math.min(9, combo % 10) * 29;
      this.meals.push({ key, layers: [
        T(0, heavy ? .145 : .096, .20, { frequency: root, end: root * .31, wave: 'triangle', wet: .11, attack: .003 }),
        N(heavy ? 2250 : 4750, heavy ? 245 : 1500, heavy ? .16 : .085, .14, { wet: .16 }),
        T(0, .20, .105, { frequency: root * 2.01, delay: .021, wet: .23 }),
      ] });
      this.flushMeals();
      return;
    }

    const recipes = {
      lantern: [T(2, .2, .075, { wave: 'triangle' }), N(4800, 450, .09, .04), T(7, .24, .04, { delay: .06 })],
      manta: [T(-3, .28, .09, { wave: 'triangle' }), N(1100, 180, .18, .07)],
      royal: [N(4800, 1200, .16, .08), T(0, .22, .055, { wave: 'square' }), T(8, .25, .04, { delay: .08 })],
      abyss: [T(-5, .65, .16), N(900, 120, .34, .1), T(5, .6, .07, { delay: .3, wet: .6 })],
      clam: [T(9, .4, .08, { wet: .5 }), T(12, .3, .045, { delay: .07, wet: .5 })],
      crystal: [N(4800, 900, .07, .04), T(10, .32, .07, { wet: .35 })],
      chest: [N(950, 240, .2, .08), ...[0, 2, 4].map((note, i) => T(note + 5, .4, .065, { delay: .08 + i * .09, wet: .4 }))],
    };
    if (kind === 'jellyfish' || kind === 'paper') kind = 'lantern';
    const root=data.pitch?(heavy?230:510)*rate:(heavy?365:495)+(combo%8)*23;
    const gulp = data.wildlife || !recipes[kind] ? [
      T(0, heavy ? .166 : .11, .19, { frequency: root, end: root * .42, wave: 'triangle', wet: .12, attack: .003 }),
      N(heavy ? 2100 : 3400, 660, .085, .10, { wet: .09, attack: .003 }),
    ] : recipes[kind].map(layer => ({ ...layer, volume: layer.volume * 1.55 }));
    if (combo > 0 && combo % 4 === 0) {
      gulp.push(T(5 + Math.min(5, Math.floor(combo / 4)), .19, .055, { delay: .028, wet: .15 }));
    }
    if(data.tier>=2)gulp.push(T(0,data.tier===3?.25:.15,.12,{frequency:60,end:44,wet:data.tier===3?.6:.1}));
    this.meals.push({ key: `eat.${kind}`, layers: gulp });
    this.flushMeals();
  }

  pickup(data) {
    const kind = data.kind ?? data.key;
    const rate = { heal: .84, haste: 1.23, shield: .96, echoCharge: 1.28, planktonLure: 1.12 }[kind] ?? 1.03;
    if (this.playRecording(`item.${kind}`, .08, [S('goldChime', .30, { rate, wet: .25 })])) return;
    const notes = { lamp: [5, 7, 9], shield: [0, 4, 5], magnet: [0, 2, 5],
      bait: [2, 4, 5], haste: [0, 1, 2, 4], heal: [0, 2, 4], smoke: [4, 2, 0], sonar: [5, 9, 10] };
    this.arpeggio(`item.${kind}`, notes[kind] ?? [0, 2, 4], { ...data, duration: .33, volume: .065 });
  }

  fish(action, kind = 'lantern', data = {}) {
    const timbres = {
      lantern: { note: 1, wave: 'triangle', wet: .15 },
      manta: { note: -3, wave: 'sine', wet: .4 },
      royal: { note: 3, wave: 'square', wet: .12 },
      abyss: { note: -5, wave: 'sine', wet: .6 },
      nightmare: { note: -2, wave: 'triangle', wet: .7 },
      guard: { note: -1, wave: 'square', wet: .12 },
      tapir: { note: -4, wave: 'triangle', wet: .5 },
      jelly: { note: 5, wave: 'sine', wet: .55 },
      fry: { note: 4, wave: 'sine', wet: .1 },
    };
    const timbre = timbres[kind] ?? { note: 2, wave: 'sine', wet: .25 };
    const tell = action === 'tell';
    const duration = Math.min(1.5, tell ? (data.duration ?? data.windup ?? .65) : .22);
    const layers = [T(timbre.note, duration, tell ? .055 : .1, timbre)];
    if (!tell) layers.push(N(kind === 'abyss' ? 700 : 1600, 180, .18, .075));
    this.play(`fish.${action}.${kind}`, .22, layers, data);
  }

  duelCue(data){
    const {cue}=data,key='duel.'+cue;
    const score=beatSound(cue);
    if(score)return this.play(key,.06,score,data,3);
    const recordings={rush:['jetWhoosh',.74],slice:['rush',1.48],stone:['impact',.71],tock:['impact',1.63],
      chip:['goldChime',1.81],counter0:['impact',.66],counter1:['goldChime',1.16],counter3:['impact',.54]};
    const recording=recordings[cue];
    if(recording)this.playRecording(key+'.body',.06,[S(recording[0],cue.startsWith('counter')?.43:.29,{rate:recording[1],wet:.3})],data,3);
    const notes={whistle:[960,1400],rush:[108,72],ceramic:[974,1461],chip:[1920],slice:[492,161],glass:[1240,930],
      stone:[142,71],tock:[354],counter0:[158,414,735],counter1:[740,1108],counter2:[890,485,190],
      counter3:[106,212],counter4:[294,370,440],note0:[294],note1:[392],note2:[494],song:[330,392]}[cue];
    if(!notes)return;
    const duration=cue.startsWith('counter')?.54:cue==='tock'?.09:.22;
    const wave=['rush','stone','slice','counter2'].includes(cue)?'triangle':'sine';
    return this.play(key,.06,notes.map((frequency,i)=>({frequency,duration,volume:.069,wave,wet:.42,delay:i*.063})),data,3);
  }

  bossTell(data) {
    const pitch = BOSS_PITCH[data.key] ?? 1;
    const base = modeFor(this.engine.level).scale[0];
    const frequency = quantize(base * pitch, this.engine.level);
    const score = BOSS_TELLS[data.key]?.[data.skill] ?? { notes: [0, 2], wave: 'triangle' };
    const duration = Math.min(1.5, data.windup ?? data.duration ?? .7);
    this.play(`boss.tell.${data.key}.${data.skill}`, .18,
      [{ frequency, wave: score.wave, duration, volume: .055, wet: .55, vibrato: 6 },
        ...score.notes.map((note, index) => T(note, Math.min(.2, duration / score.notes.length), .042,
          { wave: score.wave, delay: index * duration / score.notes.length, wet: .35 }))], data, 3);
  }

  bossAttack(data) {
    const skill = data.pattern ?? data.skill ?? 'dash';
    const recipes = {
      dash: [N(1600, 240, .28, .16), T(-5, .24, .1)],
      plates: [N(4800, 1100, .18, .085), T(9, .25, .06), T(7, .18, .03, { delay: .06 })],
      stones: [N(1800, 150, .29, .15), T(-5, .3, .11), T(-2, .12, .025, { wave: 'square' })],
      wave: [T(-5, .5, .12), N(340, 1600, .45, .095)],
      ambush: [N(4800, 850, .18, .1), T(4, .2, .07, { wave: 'triangle' }), N(1500, 180, .12, .075, { delay: .07 })],
    };
    let recipe = recipes[skill];
    if (this.playRecording(`boss.attack.${skill}`, .16, /dash|rush|pounce|ambush|charge/.test(skill)
      ? [S('jetWhoosh', .34, { rate: .83, wet: .30 })]
      : /wave|ring|sweep|rain|vortex/.test(skill) ? [S('splashIn', .30, { rate: .74, wet: .26 })]
        : [S('impact', .33, { rate: /plate|porcelain|shard/.test(skill) ? 1.36 : .83, wet: .27 })], data)) return;
    if (!recipe) recipe = /plate|porcelain|shard|fan/.test(skill) ? recipes.plates
      : /stone|chess|fall|board/.test(skill) ? recipes.stones
      : /wave|ring|sweep|rain/.test(skill) ? recipes.wave
      : /hide|pounce|ambush|dark/.test(skill) ? recipes.ambush : recipes.dash;
    this.play(`boss.attack.${skill}`, .16, recipe, data, 3);
  }

  environment(name, data) {
    const kind = data.kind ?? data.type ?? 'rock';
    const warn = name === 'env.warn';
    const thermal = /thermal|steam|eruption|heat|lava|vent|fire|geyser/i.test(kind);
    const light = /light|beam|laser|mirror|echoRing/i.test(kind);
    const layers = light ? [T(warn ? 5 : 9, warn ? .4 : .55, .07, { wet: .7 })]
      : thermal ? [T(-5, warn ? .45 : .6, .085), N(700, warn ? 1200 : 220, .35, warn ? .025 : .11)]
      : [N(warn ? 1000 : 1700, 240, warn ? .35 : .25, warn ? .045 : .1), T(-2, .22, warn ? .025 : .05, { wave: 'triangle' })];
    this.play(`${name}.${kind}`, warn ? .4 : .25, layers, data);
  }

  stopSong() { this.song.stop(); }

  releaseSong(data) {
    this.stopSong();
    if (data.instant && this.playRecording('song.pulse', .20, [
      S('sonar', .37, { rate: .70, wet: .38 }), S('splashOut', .14, { rate: .84, wet: .28 }),
    ], data, 4)) return;
    if(data.instant)return this.play('song.pulse',.20,[
      T(-5,.41,.12,{wave:'sine',end:56,wet:.60}),N(1200,2900,.27,.057,{wet:.55}),
      T(5,.43,.09,{wave:'triangle',delay:.06,wet:.66}),T(9,.5,.066,{delay:.14,wet:.7}),
    ],data,4);
    const quality = data.quality?.toLowerCase();
    if (quality === 'perfect') {
      this.arpeggio('song.perfect', [0, 2, 4, 9], { gap: .08, duration: .6, volume: .09, wet: 1 });
      // A quiet rising breath supplies the reverse tail without a harsh impact.
      this.play('song.reverse', .1, [N(450, 1200, .65, .025, { attack: .42, wet: 1 })], {}, 2);
    } else if (quality === 'good') this.arpeggio('song.good', [0, 5], { duration: .5, volume: .065, wet: .7 });
    else this.play('song.miss', .1, [T(-2, .32, .055), N(600, 180, .2, .05)], data);
    if (data.response && Number(this.engine.level) === 5 && quality !== 'miss') {
      this.play('song.tail', .1, [T(4, .6, .055, { delay: .2, wet: .8, bus: 'music' })]);
    }
  }

  choir() {
    const beat = 60 / 72;
    // The final answer quotes each colleague's melody in its own mode.
    // These are music phrases, rather than cross-key action effects.
    for (let level = 1; level <= 4; level++) {
      const mode = modeFor(level);
      this.play(`choir.${level}`, 20, mode.melody.map((frequency, index) => ({
        frequency, tonalLevel: level, wave: ['triangle', 'triangle', 'sine', 'sine'][level - 1],
        duration: .9, volume: .042, wet: 1, bus: 'music',
        delay: .3 + ((level - 1) * 4 + mode.beats[index]) * beat,
      })), {}, 3);
    }
  }

  down(data) {
    this.play('boss.down', .9, [N(4800, 180, .6, .09), T(-5, 2.8, .13, { vibrato: 8, wet: .7, bus: 'music' }),
      T(0, 1.3, .07, { delay: 3.2, wet: .8, bus: 'music' }), T(2, 1.3, .07, { delay: 3.7, wet: .8, bus: 'music' })], data, 4);
  }

  babble(key, delay = 0) {
    const voice = BABBLE[key] ?? BABBLE.player;
    for (const lineVoice of this.lineVoices) lineVoice.gain.gain.setTargetAtTime(.003, this.engine.ctx.currentTime, .025);
    for (const item of this.pending) if (item.babble) item.volume *= .3;
    this.lineVoices = [];
    const base = modeFor(this.engine.level).scale[0] * voice.pitch;
    this.play(`babble.${key}`, .3, Array.from({ length: voice.count }, (_, index) => ({
      frequency: quantize(base * [1, 1.25, 1, 1.5][index % 4], this.engine.level),
      wave: voice.wave, duration: .08, volume: voice.wave === 'square' ? .018 : .035,
      delay: delay + index * voice.gap, bus: 'voice', wet: .06,
    })), {}, 2);
  }
}

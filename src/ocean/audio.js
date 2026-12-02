// 程序化音频：海底环境底噪 + 咬合 / 吞食 / 受伤 / 进化音效。无外部素材。
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Audio {
  constructor(settings = {}) {
    this.settings = settings;
    this.ctx = null;
    this.master = null;
    this.ambient = null;
    this.ready = false;
    this.last = {};
  }

  async init() {
    if (this.ready) return true;
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AC) return false;
    try {
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.settings.muted ? 0 : 0.6;
      this.master.connect(ctx.destination);
      this.startAmbient();
      this.ready = true;
      return true;
    } catch {
      return false;
    }
  }

  async resume() {
    if (!this.ready) await this.init();
    if (this.ctx?.state === 'suspended') await this.ctx.resume();
  }

  setMuted(muted) {
    this.settings.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.6, this.ctx.currentTime, 0.05);
  }

  startAmbient() {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    filter.Q.value = 0.7;
    gain.connect(filter); filter.connect(this.master);
    // 低频 drone
    const oscA = ctx.createOscillator(); oscA.type = 'sine'; oscA.frequency.value = 54;
    const oscB = ctx.createOscillator(); oscB.type = 'sine'; oscB.frequency.value = 81.5;
    const gA = ctx.createGain(); gA.gain.value = 0.16;
    const gB = ctx.createGain(); gB.gain.value = 0.08;
    oscA.connect(gA); gA.connect(gain);
    oscB.connect(gB); gB.connect(gain);
    oscA.start(); oscB.start();
    // 噪声底
    const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + (Math.random() * 2 - 1) * 0.02) * 0.98;
      data[i] = last * 3;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const nGain = ctx.createGain(); nGain.gain.value = 0.35;
    const nFilter = ctx.createBiquadFilter(); nFilter.type = 'bandpass'; nFilter.frequency.value = 240; nFilter.Q.value = 0.6;
    noise.connect(nFilter); nFilter.connect(nGain); nGain.connect(gain);
    noise.start();
    gain.gain.setTargetAtTime(0.32, ctx.currentTime, 1.2);
    this.ambient = { gain, filter, nFilter };
  }

  update(game) {
    if (!this.ready || !this.ambient || !game?.player) return;
    const depth = clamp((game.player.y - 150) / 4200, 0, 1);
    const t = this.ctx.currentTime;
    this.ambient.filter.frequency.setTargetAtTime(420 - depth * 260, t, 0.4);
    this.ambient.nFilter.frequency.setTargetAtTime(300 - depth * 140, t, 0.4);
    this.ambient.gain.gain.setTargetAtTime(0.22 + depth * 0.16, t, 0.5);
  }

  tone({ type = 'sine', from = 440, to = 440, dur = 0.15, gain = 0.2, delay = 0, filter = null }) {
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (filter) {
      const f = ctx.createBiquadFilter(); f.type = filter.type; f.frequency.value = filter.freq; f.Q.value = filter.q ?? 1;
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.2, gain = 0.2, freq = 900, type = 'bandpass', q = 1, delay = 0 }) {
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t0);
  }

  play(name, data = {}) {
    if (!this.ready || this.settings.muted) return;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < 0.035) return;
    this.last[name] = now;
    switch (name) {
      case 'chomp':
        this.noise({ dur: 0.13, gain: 0.32, freq: 700, q: 0.9 });
        this.tone({ type: 'sine', from: 120, to: 42, dur: 0.16, gain: 0.3 });
        break;
      case 'eat':
        this.tone({ type: 'triangle', from: 420 + Math.min(400, (data.food ?? 5) * 8), to: 780 + Math.min(600, (data.food ?? 5) * 9), dur: 0.09, gain: 0.12 });
        if ((data.combo ?? 0) >= 4) this.tone({ type: 'sine', from: 900, to: 1200, dur: 0.06, gain: 0.05, delay: 0.03 });
        break;
      case 'bite':
        this.tone({ type: 'square', from: 180, to: 80, dur: 0.1, gain: 0.12 });
        this.noise({ dur: 0.09, gain: 0.2, freq: 500 });
        break;
      case 'hurt':
        this.tone({ type: 'sawtooth', from: 160, to: 48, dur: 0.32, gain: 0.28 });
        this.noise({ dur: 0.25, gain: 0.18, freq: 300, type: 'lowpass' });
        break;
      case 'evolve':
        [523, 659, 784, 1046].forEach((f, i) => this.tone({ type: 'triangle', from: f, to: f * 1.01, dur: 0.26, gain: 0.14, delay: i * 0.09 }));
        this.tone({ type: 'sine', from: 130, to: 260, dur: 0.7, gain: 0.18 });
        break;
      case 'coin':
        this.tone({ type: 'sine', from: 1200, to: 1600, dur: 0.07, gain: 0.07 });
        break;
      case 'chest':
        [660, 880, 1320].forEach((f, i) => this.tone({ type: 'triangle', from: f, to: f, dur: 0.2, gain: 0.1, delay: i * 0.06 }));
        break;
      case 'rush':
        [220, 277, 330, 440, 554].forEach((f, i) => this.tone({ type: 'sawtooth', from: f, to: f * 1.02, dur: 0.18, gain: 0.08, delay: i * 0.05, filter: { type: 'lowpass', freq: 1800 } }));
        this.noise({ dur: 0.5, gain: 0.25, freq: 200, type: 'lowpass' });
        break;
      case 'mission':
        [784, 988, 1318].forEach((f, i) => this.tone({ type: 'sine', from: f, to: f, dur: 0.22, gain: 0.09, delay: i * 0.08 }));
        break;
      case 'explode':
        this.noise({ dur: 0.7, gain: 0.5, freq: 160, type: 'lowpass' });
        this.tone({ type: 'sine', from: 90, to: 25, dur: 0.8, gain: 0.4 });
        break;
      case 'shoot':
        this.tone({ type: 'square', from: 900, to: 180, dur: 0.18, gain: 0.12 });
        break;
      case 'boom':
        this.noise({ dur: 0.4, gain: 0.3, freq: 220, type: 'lowpass' });
        break;
      case 'bubble':
        this.tone({ type: 'sine', from: 600 + Math.random() * 300, to: 1200, dur: 0.05, gain: 0.02 });
        break;
      case 'vent':
        this.noise({ dur: 0.6, gain: 0.18, freq: 420, type: 'bandpass', q: 0.5 });
        break;
      default:
        break;
    }
  }

  handle(events) {
    for (const e of events) {
      switch (e.type) {
        case 'chomp': this.play('chomp', e); break;
        case 'eat': this.play('eat', e); break;
        case 'bite.hit': this.play('bite', e); break;
        case 'hurt': this.play('hurt', e); break;
        case 'evolve': this.play('evolve', e); break;
        case 'chest': this.play('chest', e); break;
        case 'mission.complete': this.play('mission', e); break;
        case 'rush.start': this.play('rush', e); break;
        case 'splash': this.play('boom', e); break;
        case 'explode': this.play('explode', e); break;
        case 'shoot': this.play('shoot', e); break;
        case 'vent': this.play('vent', e); break;
        case 'bubble': if (Math.random() < 0.25) this.play('bubble', e); break;
        case 'run.end': this.play('hurt', e); break;
        default: break;
      }
    }
  }

  suspend(on) {
    if (!this.ctx) return;
    if (on) this.ctx.suspend?.();
    else this.ctx.resume?.();
  }
}

// 粒子与屏幕特效：咬合、血雾、气泡、金币火花、受伤红晕、深度压迫感。
import { VIEW } from '../config.js';
import { rgba } from './art.js';

const TAU = Math.PI * 2;

export class Effects {
  constructor() {
    this.parts = [];
    this.flash = 0;
    this.flashColor = '#ffffff';
    this.rings = [];
    this.biomeName = '';
    this.biomeT = 0;
    this.toast = '';
    this.toastT = 0;
  }

  bubble(x, y, r = 4) {
    this.parts.push({ kind: 'bubble', x, y, vx: (Math.random() - 0.5) * 24, vy: -30 - Math.random() * 50, r, life: 0.9 + Math.random() * 0.8, max: 1.7, ph: Math.random() * TAU });
  }
  blood(x, y, n = 8, color = '#ff5a5a') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 30 + Math.random() * 120;
      this.parts.push({ kind: 'cloud', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 4 + Math.random() * 8, life: 0.5 + Math.random() * 0.5, max: 1, color });
    }
  }
  scales(x, y, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 40 + Math.random() * 170;
      this.parts.push({ kind: 'scale', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2 + Math.random() * 3.5, life: 0.5 + Math.random() * 0.6, max: 1.1, rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 10, color: Math.random() < 0.5 ? '#e8fbff' : '#bfeaf2' });
    }
  }
  sparks(x, y, n = 8, color = '#ffd166') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = 50 + Math.random() * 160;
      this.parts.push({ kind: 'spark', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 1.5 + Math.random() * 3, life: 0.4 + Math.random() * 0.4, max: 0.8, color });
    }
  }
  ink(x, y) {
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * TAU, sp = 20 + Math.random() * 70;
      this.parts.push({ kind: 'cloud', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 10 + Math.random() * 20, life: 0.8 + Math.random() * 0.8, max: 1.6, color: '#1a1a2e' });
    }
  }
  sand(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      this.parts.push({ kind: 'cloud', x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 60, vy: -10 - Math.random() * 40, r: 5 + Math.random() * 10, life: 0.5 + Math.random() * 0.7, max: 1.2, color: '#c9b98a' });
    }
  }
  ring(x, y, r = 30, color = '#ffffff') {
    this.rings.push({ x, y, r, t: 0, dur: 0.5, color });
  }
  boom(x, y) {
    this.sparks(x, y, 26, '#ff9a3d');
    this.blood(x, y, 14, '#ff7a3d');
    this.ring(x, y, 30, '#ffb14d');
    this.ring(x, y, 70, '#ff5a3d');
    this.flash = Math.max(this.flash, 0.35);
    this.flashColor = '#ffb14d';
  }

  handle(events, game) {
    for (const e of events) {
      switch (e.type) {
        case 'chomp':
          this.ring(e.x, e.y, e.big ? 32 : 20, '#ffffff');
          this.bubble(e.x, e.y, 4);
          break;
        case 'eat':
          this.scales(e.x, e.y, e.big ? 16 : 8);
          this.sparks(e.x, e.y, e.coins ? 6 : 3, '#8ff7ff');
          this.ring(e.x, e.y, e.big ? 26 : 14, '#bffcff');
          if (e.big) this.blood(e.x, e.y, 10, '#ff8a8a');
          break;
        case 'bite.hit':
          this.blood(e.x, e.y, 6, '#ff5a7a');
          this.ring(e.x, e.y, 18, '#ff9a9a');
          break;
        case 'hurt':
          this.blood(e.x, e.y, 10, '#ff5a5a');
          this.flash = Math.max(this.flash, 0.3); this.flashColor = '#ff4a4a';
          break;
        case 'evolve':
          this.ring(e.x, e.y, 40, '#ffd166');
          this.ring(e.x, e.y, 90, '#8ff7ff');
          this.sparks(e.x, e.y, 26, '#ffd166');
          this.flash = 0.65; this.flashColor = '#bffcff';
          break;
        case 'chest':
          this.sparks(e.x, e.y, 22, '#ffd166');
          this.flash = Math.max(this.flash, 0.2); this.flashColor = '#ffd166';
          break;
        case 'explode':
          this.boom(e.x, e.y);
          break;
        case 'vent':
          this.sand(e.x, e.y, 14);
          break;
        case 'starve':
          break;
        case 'rush.start':
          this.ring(e.x, e.y, 50, '#ff5a3d');
          this.ring(e.x, e.y, 110, '#ffd166');
          this.sparks(e.x, e.y, 30, '#ff8a3d');
          this.flash = 0.55; this.flashColor = '#ff5a3d';
          this.toast = '嗜血狂潮！'; this.toastT = 0;
          break;
        case 'splash':
          for (let i = 0; i < (e.big ? 22 : 12); i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp = 120 + Math.random() * 260;
            this.parts.push({ kind: 'spark', x: e.x + (Math.random() - 0.5) * 30, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 2 + Math.random() * 4, life: 0.5 + Math.random() * 0.4, max: 0.9, color: '#e8fdff', grav: 700 });
          }
          this.ring(e.x, e.y, e.big ? 40 : 24, '#e8fdff');
          break;
        case 'mission.complete':
          this.toast = e.text; this.toastT = 2.4;
          break;
        case 'bubble':
          this.bubble(e.x, e.y, e.r);
          break;
        case 'shoot':
          this.ring(e.x, e.y, 10, '#ffd166');
          break;
        default:
          break;
      }
    }
  }

  setBiome(name) {
    if (name === this.biomeName) return;
    this.biomeName = name; this.biomeT = 3.2;
  }

  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === 'bubble') { p.vy -= 30 * dt; p.vx += Math.sin(p.life * 8 + p.ph) * 20 * dt; }
      else if (p.kind === 'scale') { p.vy += 26 * dt; p.vx *= 0.97; p.vy *= 0.97; p.rot += p.spin * dt; }
      else if (p.grav) { p.vy += p.grav * dt; }
      else { p.vx *= 0.94; p.vy *= 0.94; }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.t += dt;
      if (r.t >= r.dur) this.rings.splice(i, 1);
    }
    this.flash = Math.max(0, this.flash - dt * 2.4);
    this.biomeT = Math.max(0, this.biomeT - dt);
    this.toastT = Math.max(0, this.toastT - dt);
  }

  drawWorld(c) {
    for (const p of this.parts) {
      const a = Math.max(0, Math.min(1, p.life / p.max));
      c.save();
      c.globalAlpha = p.kind === 'cloud' ? a * 0.45 : a;
      if (p.kind === 'bubble') {
        c.strokeStyle = 'rgba(220,252,255,0.85)'; c.lineWidth = 1.4;
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.stroke();
        c.fillStyle = 'rgba(255,255,255,0.25)'; c.fill();
        c.beginPath(); c.arc(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.3, 0, TAU); c.fillStyle = 'rgba(255,255,255,0.9)'; c.fill();
      } else if (p.kind === 'cloud') {
        c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, p.r * (1 + (1 - a) * 0.8), 0, TAU); c.fill();
      } else if (p.kind === 'scale') {
        c.translate(p.x, p.y); c.rotate(p.rot);
        c.fillStyle = p.color;
        c.beginPath(); c.ellipse(0, 0, p.r, p.r * 0.5, 0, 0, TAU); c.fill();
      } else {
        c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill();
      }
      c.restore();
    }
    for (const r of this.rings) {
      const k = r.t / r.dur;
      c.save(); c.globalAlpha = (1 - k) * 0.8;
      c.strokeStyle = r.color; c.lineWidth = 3 * (1 - k) + 1;
      c.beginPath(); c.arc(r.x, r.y, r.r * (0.4 + k * 1.6), 0, TAU); c.stroke(); c.restore();
    }
  }

  drawScreen(c, game, time) {
    const p = game.player;
    const hpK = 1 - Math.max(0, p.hp) / p.maxHp;
    const low = hpK > 0.55 ? (hpK - 0.55) / 0.45 : 0;
    const starve = p.starving ? 0.55 + Math.sin(time * 6) * 0.15 : 0;
    const pressure = p.pressure ? 0.35 + Math.sin(time * 4) * 0.1 : 0;
    if (low > 0.01 || starve > 0 || pressure > 0) {
      const g = c.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.35, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.85);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(${pressure > 0 ? '40,90,180' : starve > 0 ? '180,90,20' : '150,20,20'},${Math.max(low * 0.6, starve * 0.5, pressure * 0.5)})`);
      c.fillStyle = g; c.fillRect(0, 0, VIEW.w, VIEW.h);
    }
    if (p.rush > 0) {
      const g2 = c.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.4, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
      g2.addColorStop(0, 'rgba(255,60,40,0)');
      g2.addColorStop(1, `rgba(255,60,40,${0.22 + Math.sin(time * 8) * 0.06})`);
      c.fillStyle = g2; c.fillRect(0, 0, VIEW.w, VIEW.h);
    }
    if (this.flash > 0.01) {
      c.save(); c.globalAlpha = this.flash * 0.5; c.fillStyle = this.flashColor;
      c.fillRect(0, 0, VIEW.w, VIEW.h); c.restore();
    }
  }
}

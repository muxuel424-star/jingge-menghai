// 渲染总装：相机、图层顺序、全部绘制。
import { VIEW, TIERS } from '../config.js';
import { drawBackdrop } from './backdrop.js';
import { drawTerrain } from './terrain.js';
import { drawCreature, drawPlayer, drawProjectile, drawItem, setEdibleHint } from './art.js';
import { drawHud } from './hud.js';
import { Effects } from './fx.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas, settings = {}) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.settings = settings;
    this.fx = new Effects();
    this.clock = 0;
    this.zoom = 1;
    this.dpr = 1;
    this.resize();
  }

  resize() {
    const cssW = this.canvas.getBoundingClientRect().width || VIEW.w;
    const scale = cssW / VIEW.w;
    const dpr = Math.min(2, Math.max(1, scale) * (globalThis.devicePixelRatio || 1));
    this.canvas.width = Math.round(VIEW.w * dpr);
    this.canvas.height = Math.round(VIEW.h * dpr);
    this.dpr = dpr;
  }

  handleEvents(events, game) {
    this.fx.handle(events, game);
    for (const e of events) {
      if (e.type === 'evolve') { game.evolveT = 2.4; }
    }
  }

  draw(game, dt, mode, meta) {
    const c = this.c;
    this.clock += dt;
    const time = this.clock;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const cam = this.camera(game);
    drawBackdrop(c, game, cam, time);

    // 世界坐标系
    c.save();
    c.translate(VIEW.w / 2, VIEW.h / 2);
    c.scale(cam.zoom, cam.zoom);
    c.translate(-cam.x, -cam.y);
    if (game.shake > 0) {
      const s = game.shake * 12;
      c.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    drawTerrain(c, game, cam, time);

    const hw = VIEW.w / 2 / cam.zoom + 140, hh = VIEW.h / 2 / cam.zoom + 140;
    const visible = cr => Math.abs(cr.x - cam.x) < hw + cr.r && Math.abs(cr.y - cam.y) < hh + cr.r;

    setEdibleHint(game.player, (0.85 + (game.meta.upgrades.bite ?? 0) * 0.035) * (game.player.rush > 0 ? 1.35 : 1));
    // 小的先画，大的后画
    const list = game.eco.creatures.filter(visible);
    list.sort((a, b) => a.mass - b.mass);
    for (const cr of list) drawCreature(c, cr, time);

    for (const b of game.projectiles) drawProjectile(c, b);
    for (const it of game.items) drawItem(c, it);
    if (!game.ended && game.player.rush > 0) {
      const p = game.player, pulse = 1 + Math.sin(time * 12) * 0.08;
      const rg = c.createRadialGradient(p.x, p.y, p.r * 0.3, p.x, p.y, p.r * 2.2 * pulse);
      rg.addColorStop(0, 'rgba(255,90,60,0.45)'); rg.addColorStop(1, 'rgba(255,60,60,0)');
      c.fillStyle = rg; c.beginPath(); c.arc(p.x, p.y, p.r * 2.2 * pulse, 0, Math.PI * 2); c.fill();
    }
    if (!game.ended) drawPlayer(c, game.player, time, { colors: playerColors(game.player), glowColor: game.player.rush > 0 ? '#ff5a3d' : '#7ff0ff' });
    this.fx.drawWorld(c);
    // 飘字
    for (const f of game.floats) {
      const a = Math.max(0, f.life / f.max);
      c.save(); c.globalAlpha = a;
      c.font = `900 ${20 * f.scale}px "Microsoft YaHei UI",sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 5; c.lineJoin = 'round'; c.strokeStyle = 'rgba(2,8,16,0.85)';
      c.strokeText(f.text, f.x, f.y);
      c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
      c.restore();
    }
    c.restore();

    this.darkness(c, game, cam, time);
    this.fx.drawScreen(c, game, time);
    if (mode === 'PLAY' && !game.ended) drawHud(c, game, time, meta, this.fx);
    return cam;
  }

  // 深处没有光：只剩自身周围一圈视野
  darkness(c, game, cam, time) {
    const p = game.player;
    const depth = p.y - 150;
    const k = Math.max(0, Math.min(1, (depth - 2300) / 1400));
    if (k <= 0.01) return;
    const sx = VIEW.w / 2 + (p.x - cam.x) * cam.zoom, sy = VIEW.h / 2 + (p.y - cam.y) * cam.zoom;
    const inner = (150 + p.r * 2.4) * cam.zoom * (p.rush > 0 ? 1.3 : 1);
    const outer = inner + 360 * cam.zoom;
    const g = c.createRadialGradient(sx, sy, inner * 0.35, sx, sy, outer);
    g.addColorStop(0, 'rgba(2,2,10,0)');
    g.addColorStop(0.45, `rgba(2,2,10,${0.35 * k})`);
    g.addColorStop(1, `rgba(2,2,10,${0.86 * k})`);
    c.fillStyle = g; c.fillRect(0, 0, VIEW.w, VIEW.h);
    // 发光生物穿透黑暗
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const cr of game.eco.creatures) {
      if (!cr.glow) continue;
      const x = VIEW.w / 2 + (cr.x - cam.x) * cam.zoom, y = VIEW.h / 2 + (cr.y - cam.y) * cam.zoom;
      if (x < -60 || x > VIEW.w + 60 || y < -60 || y > VIEW.h + 60) continue;
      const rr = Math.max(8, cr.r * cam.zoom * 1.6);
      const gl = c.createRadialGradient(x, y, 0, x, y, rr);
      gl.addColorStop(0, `rgba(94,240,224,${0.35 * k})`); gl.addColorStop(1, 'rgba(94,240,224,0)');
      c.fillStyle = gl; c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  camera(game) {
    const p = game.player;
    // 小时候镜头贴近，越长越拉远：体型变化一眼可见
    const target = Math.max(0.72, 1.5 - p.tier * 0.13 - (p.boosting ? 0.04 : 0));
    this.zoom += (target - this.zoom) * 0.04;
    game.zoom = this.zoom;
    return {
      x: game.cameraX, y: game.cameraY, zoom: this.zoom,
      world: game.world,
    };
  }
}

function playerColors(p) {
  const table = [
    { body: '#8fb6c8', fin: '#5f8496', belly: '#f2fbff', accent: '#2d5566' },
    { body: '#8a9fb0', fin: '#5c7285', belly: '#eef8ff', accent: '#27455c' },
    { body: '#a08a6a', fin: '#7a6042', belly: '#f6ead2', accent: '#4a3520' },
    { body: '#9fb0bf', fin: '#6a8095', belly: '#ffffff', accent: '#1f3a50' },
    { body: '#7a8a9a', fin: '#4f6070', belly: '#e8f4ff', accent: '#12283a' },
    { body: '#3c4a60', fin: '#26313f', belly: '#7f94a8', accent: '#5ef0e0' },
    { body: '#252a44', fin: '#151a2c', belly: '#5a6a90', accent: '#ff4fd8' },
  ];
  return table[Math.min(table.length - 1, p.tier)];
}

export { TIERS };

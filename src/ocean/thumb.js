// 图鉴缩略图：用同一套矢量美术画物种头像。
import { SPECIES, BIOME_BY_KEY } from './config.js';
import { drawCreature } from './render/art.js';

export function drawCreatureThumb(canvas, key, known) {
  const spec = SPECIES[key];
  if (!spec) return;
  const c = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  c.clearRect(0, 0, W, H);
  const biome = BIOME_BY_KEY[(spec.biomes ?? ['reef'])[0]];
  const scale = Math.min(2.4, Math.max(0.2, 30 / spec.r));
  c.save();
  c.translate(W / 2, H / 2 + 4);
  c.scale(scale, scale);
  const cr = {
    key, spec, x: 0, y: 0, dir: 1, r: spec.r, alive: true, phase: 0.6,
    state: 'wander', vx: 20, vy: 0, inflated: key === 'puffer', aggro: 0, boss: spec.boss,
  };
  drawCreature(c, cr, 1.2);
  c.restore();
  if (!known) {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = '#07131f';
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(120,220,255,0.5)';
    c.font = '900 30px "Microsoft YaHei UI",sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('?', W / 2, H / 2);
  }
  // 背景（画在最底层）
  c.globalCompositeOperation = 'destination-over';
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, biome.water[0]);
  g.addColorStop(1, biome.water[2]);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'source-over';
  // 水纹
  c.strokeStyle = 'rgba(255,255,255,0.08)';
  c.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    for (let x = 0; x <= W; x += 12) c.lineTo(x, H * (0.25 + i * 0.22) + Math.sin(x * 0.08 + i) * 3);
    c.stroke();
  }
}

// 背景：分层海水、光柱、水面、远景剪影、漂浮微粒。
import { VIEW, WORLD, BIOMES } from '../config.js';
import { mix, rgba, hexToRgb } from './art.js';

const TAU = Math.PI * 2;

// 把 x 位置附近的两个海域颜色做平滑混合
export function waterAt(world, x, y) {
  const floor = world.floorAt(x);
  const t = Math.max(0, Math.min(1, (y - WORLD.surface) / Math.max(1, floor - WORLD.surface)));
  // 取最近的两个海域按距离混合，避免颜色突跳
  const centers = BIOMES.map(b => (b.x0 + b.x1) / 2);
  let i = 0;
  while (i < centers.length - 2 && x > centers[i + 1]) i++;
  const a = BIOMES[i], b = BIOMES[Math.min(BIOMES.length - 1, i + 1)];
  const span = Math.max(1, centers[i + 1] - centers[i]);
  const k = a === b ? 0 : Math.max(0, Math.min(1, (x - centers[i]) / span));
  const blend = idx => blendHex(a.water[idx], b.water[idx], k);
  const top = blend(0), mid = blend(1), deep = blend(2);
  if (t < 0.5) return mix(top, mid, t * 2);
  return mix(mid, deep, (t - 0.5) * 2);
}
function blendHex(a, b, k) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * k)},${Math.round(A[1] + (B[1] - A[1]) * k)},${Math.round(A[2] + (B[2] - A[2]) * k)})`;
}

const snow = Array.from({ length: 150 }, (_, i) => ({
  x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 2.4,
  sp: 0.008 + Math.random() * 0.03, ph: Math.random() * TAU, drift: 0.4 + Math.random(),
}));

export function drawBackdrop(c, game, cam, time) {
  const w = game.world;
  const halfW = VIEW.w / 2 / cam.zoom, halfH = VIEW.h / 2 / cam.zoom;
  const topY = cam.y - halfH, botY = cam.y + halfH;
  const g = c.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, waterAt(w, cam.x, topY));
  g.addColorStop(0.55, waterAt(w, cam.x, cam.y));
  g.addColorStop(1, waterAt(w, cam.x, botY));
  c.fillStyle = g; c.fillRect(0, 0, VIEW.w, VIEW.h);

  // 天空与水面
  const surfaceScreen = VIEW.h / 2 + (WORLD.surface - cam.y) * cam.zoom;
  if (surfaceScreen > -80) {
    const skyH = Math.max(0, surfaceScreen);
    const sky = c.createLinearGradient(0, 0, 0, skyH);
    sky.addColorStop(0, '#7fd3f0');
    sky.addColorStop(0.7, '#c8f0f7');
    sky.addColorStop(1, '#eafbff');
    c.fillStyle = sky; c.fillRect(0, 0, VIEW.w, skyH);
    // 太阳
    const sunX = VIEW.w * 0.78, sunY = Math.max(-40, skyH * 0.25 - 60);
    const sun = c.createRadialGradient(sunX, sunY, 2, sunX, sunY, 260);
    sun.addColorStop(0, 'rgba(255,248,210,0.95)');
    sun.addColorStop(0.25, 'rgba(255,240,180,0.35)');
    sun.addColorStop(1, 'rgba(255,240,180,0)');
    c.fillStyle = sun; c.fillRect(0, 0, VIEW.w, skyH);
    // 远云
    c.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 337 + time * 9 + cam.x * 0.05) % (VIEW.w + 300)) - 150;
      const cy = 30 + (i % 3) * 26 + Math.sin(time * 0.4 + i) * 4;
      c.beginPath();
      c.ellipse(cx, cy, 60 + i * 10, 12 + i * 2, 0, 0, TAU);
      c.ellipse(cx + 34, cy - 8, 36, 10, 0, 0, TAU);
      c.fill();
    }
    // 水线波浪
    if (surfaceScreen > 0) {
      for (let layer = 0; layer < 3; layer++) {
        c.beginPath();
        const off = layer * 6;
        c.moveTo(0, surfaceScreen + off - 30);
        for (let x = 0; x <= VIEW.w; x += 24) {
          const y = surfaceScreen + off - 30 + Math.sin((x + cam.x * 0.35) * 0.012 + time * (1.1 + layer * 0.3)) * 4;
          c.lineTo(x, y);
        }
        c.lineTo(VIEW.w, surfaceScreen + 40);
        c.lineTo(0, surfaceScreen + 40);
        c.closePath();
        c.fillStyle = layer === 0 ? 'rgba(230,252,255,0.55)' : layer === 1 ? 'rgba(120,224,238,0.35)' : 'rgba(20,150,180,0.25)';
        c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(0, surfaceScreen + 2, VIEW.w, 2);
    }
  }

  // 光柱（越深越弱）
  const depth = Math.max(0, cam.y - WORLD.surface);
  const light = Math.max(0, 1 - depth / 2800);
  if (light > 0.02) {
    c.save();
    for (let i = 0; i < 7; i++) {
      const bx = ((i * 211 + Math.sin(time * 0.15 + i) * 40 - cam.x * 0.12) % (VIEW.w + 400)) - 200;
      c.globalAlpha = 0.05 * light + 0.02;
      c.fillStyle = '#d8feff';
      const top = surfaceScreen - 40;
      c.beginPath();
      c.moveTo(bx, top);
      c.lineTo(bx + 70, top);
      c.lineTo(bx + 240 + i * 12, VIEW.h);
      c.lineTo(bx + 30, VIEW.h);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  // 远景剪影：用较暗的海床轮廓制造纵深
  const cx = VIEW.w / 2, cy = VIEW.h / 2;
  const bandY = VIEW.h / 2 + (w.floorAt(cam.x) - cam.y) * cam.zoom;
  if (bandY < VIEW.h + 400) {
    c.save();
    for (let layer = 0; layer < 2; layer++) {
      const p = layer === 0 ? 0.45 : 0.68;
      const scale = cam.zoom * (0.9 + layer * 0.2);
      c.beginPath();
      c.moveTo(0, VIEW.h);
      const step = 40;
      for (let sx = 0; sx <= VIEW.w + step; sx += step) {
        const wx = cam.x + (sx - cx) / scale * p;
        const fy = w.floorAt(wx) - (layer === 0 ? 260 : 110);
        const sy = cy + (fy - cam.y) * scale;
        c.lineTo(sx, sy);
      }
      c.lineTo(VIEW.w, VIEW.h);
      c.closePath();
      const base = waterAt(w, cam.x, cam.y + 300);
      c.fillStyle = rgba('#081826', 0.22 + layer * 0.12);
      c.fill();
      c.strokeStyle = rgba('#8ff0ff', 0.06);
      c.lineWidth = 1;
      c.stroke();
      void base;
    }
    c.restore();
  }

  // 海藻林的远景巨型藻影
  const kelpHere = cam.x > 3200 && cam.x < 6400;
  if (kelpHere) {
    c.save();
    c.globalAlpha = 0.18;
    c.strokeStyle = '#0b3a2a';
    for (let i = 0; i < 9; i++) {
      const bx = ((i * 173 - cam.x * 0.22) % (VIEW.w + 200)) - 100;
      c.lineWidth = 8 + (i % 3) * 4;
      c.beginPath();
      c.moveTo(bx, VIEW.h);
      c.bezierCurveTo(bx + Math.sin(time * 0.6 + i) * 40, VIEW.h * 0.6, bx - 30 + Math.sin(time * 0.4 + i) * 50, VIEW.h * 0.25, bx + 10, -40);
      c.stroke();
    }
    c.restore();
  }
  // 沉船区的远景船影
  if (cam.x > 6400 && cam.x < 9600) {
    c.save();
    c.globalAlpha = 0.14;
    c.fillStyle = '#0a1826';
    for (let i = 0; i < 3; i++) {
      const bx = ((i * 520 - cam.x * 0.3) % (VIEW.w + 600)) - 300;
      const by = VIEW.h * 0.62 + i * 40;
      c.beginPath();
      c.moveTo(bx, by); c.lineTo(bx + 260, by); c.lineTo(bx + 220, by + 50); c.lineTo(bx + 30, by + 50); c.closePath(); c.fill();
      c.fillRect(bx + 120, by - 90, 7, 100);
    }
    c.restore();
  }
  // 深渊发光孢子
  if (depth > 2600) {
    c.save();
    for (let i = 0; i < 26; i++) {
      const px = ((i * 149 + Math.sin(time * 0.3 + i) * 30 - cam.x * 0.5) % VIEW.w + VIEW.w) % VIEW.w;
      const py = ((i * 233 + Math.cos(time * 0.2 + i) * 26) % VIEW.h + VIEW.h) % VIEW.h;
      const a = 0.12 + Math.sin(time * 2 + i) * 0.08;
      c.fillStyle = i % 3 === 0 ? `rgba(255,79,216,${a})` : `rgba(94,240,224,${a})`;
      c.beginPath(); c.arc(px, py, 2 + (i % 3), 0, TAU); c.fill();
    }
    c.restore();
  }

  // 漂浮微粒（海雪）
  c.save();
  for (const s of snow) {
    const px = ((s.x * VIEW.w + time * 6 * s.drift - cam.x * 0.08) % VIEW.w + VIEW.w) % VIEW.w;
    const py = ((s.y * VIEW.h + Math.sin(time * 0.4 + s.ph) * 12 - cam.y * 0.05) % VIEW.h + VIEW.h) % VIEW.h;
    c.globalAlpha = 0.12 + (s.r / 3) * 0.18;
    c.fillStyle = '#dffbff';
    c.beginPath();
    c.arc(px, py, s.r, 0, TAU);
    c.fill();
  }
  c.restore();
}

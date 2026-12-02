// 地形与场景物件：海床、礁石、珊瑚/海藻、沉船、鲸骨、热泉、矿雷、渔网。
import { VIEW, WORLD, BIOMES } from '../config.js';
import { waterAt } from './backdrop.js';
import { shade, rgba, mix, drawMine, drawChest, drawAnemone } from './art.js';

const TAU = Math.PI * 2;
const inView = (cam, x, y, pad = 200) => {
  const hw = VIEW.w / 2 / cam.zoom + pad, hh = VIEW.h / 2 / cam.zoom + pad;
  return Math.abs(x - cam.x) < hw && Math.abs(y - cam.y) < hh;
};
const screenX = (cam, x) => VIEW.w / 2 + (x - cam.x) * cam.zoom;
const screenY = (cam, y) => VIEW.h / 2 + (y - cam.y) * cam.zoom;

export function drawTerrain(c, game, cam, time) {
  const w = game.world;
  const hw = VIEW.w / 2 / cam.zoom + 80;
  const x0 = Math.max(0, cam.x - hw), x1 = Math.min(w.width, cam.x + hw);
  const step = 22;
  const pts = [];
  for (let x = x0; x <= x1 + step; x += step) pts.push([x, w.floorAt(x)]);
  const biome = w.biomeAt(cam.x);

  // 海床
  c.save();
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts) c.lineTo(x, y);
  c.lineTo(pts[pts.length - 1][0], WORLD.height + 200);
  c.lineTo(pts[0][0], WORLD.height + 200);
  c.closePath();
  const sand = c.createLinearGradient(0, cam.y - 200, 0, cam.y + 420);
  sand.addColorStop(0, biome.sand);
  sand.addColorStop(0.4, mix(biome.sand, biome.sandDeep, 0.55));
  sand.addColorStop(1, shade(biome.sandDeep, -0.35));
  c.fillStyle = sand; c.fill();
  // 沙面高光
  c.beginPath();
  for (let i = 0; i < pts.length; i++) i ? c.lineTo(pts[i][0], pts[i][1]) : c.moveTo(pts[i][0], pts[i][1]);
  c.strokeStyle = shade(biome.sand, 0.28); c.lineWidth = 3; c.stroke();
  // 沙纹
  c.strokeStyle = rgba(biome.sandDeep, 0.35); c.lineWidth = 1.5;
  for (let i = 1; i < pts.length - 1; i += 3) {
    const [x, y] = pts[i];
    c.beginPath(); c.moveTo(x - 28, y + 16); c.quadraticCurveTo(x, y + 10, x + 28, y + 15); c.stroke();
  }
  c.restore();

  // 洞穴（在海床后面）
  for (const cave of w.caves ?? []) {
    if (!inView(cam, cave.x, cave.y, cave.r + 100)) continue;
    c.save();
    const g = c.createRadialGradient(cave.x, cave.y - cave.r * 0.2, 4, cave.x, cave.y, cave.r * 1.25);
    g.addColorStop(0, 'rgba(2,6,14,0.95)');
    g.addColorStop(0.68, 'rgba(4,12,22,0.8)');
    g.addColorStop(1, 'rgba(4,12,22,0)');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(cave.x, cave.y, cave.r * 1.25, cave.r, 0, 0, TAU); c.fill();
    c.restore();
  }

  // 装饰
  for (const d of w.decor) {
    if (!inView(cam, d.x, d.y, 260)) continue;
    const b = w.biomeAt(d.x);
    drawDecor(c, d, b, time);
  }

  // 礁石
  for (const r of w.rocks) {
    if (!inView(cam, r.x, r.y, r.r + 120)) continue;
    drawRock(c, r, w.biomeAt(r.x));
  }

  // 地标
  drawLandmarks(c, game, cam, time);

  // 危险物
  for (const h of w.hazards) {
    if (h.kind === 'mine') { if (inView(cam, h.x, h.y, 60)) drawMine(c, h, time); }
    else if (h.kind === 'vent') { if (inView(cam, h.x, h.y, 400)) drawVent(c, h, time, cam); }
    else if (h.kind === 'net') { if (inView(cam, h.x, h.y, 400)) drawNet(c, h, time); }
    else if (h.kind === 'anemone') { if (inView(cam, h.x, h.y, 80)) drawAnemone(c, h, time); }
  }

  // 宝箱
  for (const ch of w.chests) if (inView(cam, ch.x, ch.y, 80)) drawChest(c, ch, time);

  // 海面附近的深度提示：海底沙尘
  void waterAt;
}

function rockOutline(rock) {
  if (rock.pts) return rock.pts;
  const n = 14, pts = [];
  let seed = Math.floor(rock.seed * 997) + 13;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU;
    const k = 0.78 + rnd() * 0.3;
    pts.push([Math.cos(a) * rock.r * k * 1.08, Math.sin(a) * rock.r * k * (a > Math.PI ? 0.86 : 0.98)]);
  }
  rock.pts = pts;
  return pts;
}

function drawRock(c, rock, biome) {
  const r = rock.r, pts = rockOutline(rock);
  const dark = shade(biome.rock, -0.4);
  c.save();
  c.translate(rock.x, rock.y);
  const smoothPath = () => {
    c.beginPath();
    const n = pts.length;
    const mid = i => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2];
    const m0 = mid(0);
    c.moveTo(m0[0], m0[1]);
    for (let i = 1; i <= n; i++) { const m = mid(i); c.quadraticCurveTo(pts[i % n][0], pts[i % n][1], m[0], m[1]); }
    c.closePath();
  };
  smoothPath();
  const g = c.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, shade(biome.rockHi, 0.05));
  g.addColorStop(0.45, biome.rock);
  g.addColorStop(1, dark);
  c.fillStyle = g; c.fill();
  c.strokeStyle = dark; c.lineWidth = 3.2; c.stroke();
  // 顶部受光边
  c.save(); smoothPath(); c.clip();
  c.fillStyle = rgba(biome.rockHi, 0.45);
  c.beginPath(); c.ellipse(-r * 0.12, -r * 0.92, r * 0.95, r * 0.42, -0.15, 0, TAU); c.fill();
  // 两道裂纹
  c.strokeStyle = rgba(dark, 0.55); c.lineWidth = 2;
  c.beginPath(); c.moveTo(-r * 0.32, -r * 0.5); c.lineTo(-r * 0.12, -r * 0.08); c.lineTo(-r * 0.26, r * 0.32); c.stroke();
  c.beginPath(); c.moveTo(r * 0.28, -r * 0.2); c.lineTo(r * 0.46, r * 0.18); c.stroke();
  c.restore();
  if (rock.moss) {
    c.fillStyle = rgba(biome.key === 'abyss' ? '#5ef0e0' : '#6ccf72', biome.key === 'abyss' ? 0.35 : 0.6);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.85 + i * 0.36;
      const p = pts[Math.floor(((a + TAU) % TAU) / TAU * pts.length)];
      c.beginPath(); c.arc(p[0] * 0.92, p[1] * 0.92, r * (0.08 + (i % 3) * 0.03), 0, TAU); c.fill();
    }
  }
  c.restore();
}

function drawDecor(c, d, biome, time) {
  const sway = Math.sin(time * 1.1 + d.sway) * 0.08;
  c.save();
  c.translate(d.x, d.y);
  c.scale(d.flip ? -1 : 1, 1);
  c.rotate(sway);
  const s = d.size;
  if (d.kind === 'coral') {
    c.strokeStyle = shade(biome.accent, -0.4); c.lineCap = 'round';
    c.lineWidth = s * 0.14;
    for (let i = 0; i < 3; i++) {
      const dir = i - 1;
      c.beginPath(); c.moveTo(0, 0);
      c.quadraticCurveTo(dir * s * 0.3, -s * 0.5, dir * s * 0.5, -s * 1.05);
      c.stroke();
    }
    c.fillStyle = biome.accent;
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.arc((i - 1) * s * 0.5, -s * 1.05, s * 0.16, 0, TAU); c.fill();
    }
  } else if (d.kind === 'fan') {
    c.strokeStyle = shade(biome.accent2, -0.25); c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, s * 0.7, -Math.PI * 0.85, -Math.PI * 0.15); c.stroke();
    for (let i = 0; i <= 6; i++) {
      const a = -Math.PI * 0.85 + i / 6 * Math.PI * 0.7;
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * s * 0.7, Math.sin(a) * s * 0.7); c.stroke();
    }
    c.fillStyle = rgba(biome.accent2, 0.5);
    c.beginPath(); c.arc(0, 0, s * 0.7, -Math.PI * 0.85, -Math.PI * 0.15); c.closePath(); c.fill();
  } else if (d.kind === 'kelp') {
    c.strokeStyle = shade(biome.accent, -0.25); c.lineWidth = s * 0.09; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(s * 0.3, -s * 0.8, -s * 0.35, -s * 1.6, s * 0.15, -s * 2.6);
    c.stroke();
    c.fillStyle = rgba(biome.accent, 0.8);
    for (let i = 0; i < 5; i++) {
      const y = -s * (0.4 + i * 0.45), x = Math.sin(i * 1.7 + d.sway) * s * 0.15;
      c.beginPath(); c.ellipse(x + s * 0.16, y, s * 0.26, s * 0.08, 0.6, 0, TAU); c.fill();
    }
  } else if (d.kind === 'weed') {
    c.strokeStyle = rgba(biome.accent, 0.7); c.lineWidth = s * 0.06; c.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(i * s * 0.1, 0);
      c.quadraticCurveTo(i * s * 0.2 + s * 0.1, -s * 0.5, i * s * 0.1 - s * 0.08, -s * 0.9);
      c.stroke();
    }
  } else if (d.kind === 'pipe') {
    c.strokeStyle = '#6a4a38'; c.lineWidth = s * 0.18;
    c.beginPath(); c.moveTo(-s * 0.2, 0); c.lineTo(-s * 0.1, -s * 0.5); c.lineTo(s * 0.3, -s * 0.6); c.stroke();
    c.strokeStyle = '#3a2a20'; c.lineWidth = s * 0.1;
    c.beginPath(); c.moveTo(-s * 0.2, 0); c.lineTo(-s * 0.1, -s * 0.5); c.lineTo(s * 0.3, -s * 0.6); c.stroke();
  } else if (d.kind === 'tube') {
    c.strokeStyle = '#c8c0e8'; c.lineWidth = s * 0.1; c.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(i * s * 0.16, 0); c.quadraticCurveTo(i * s * 0.2, -s * 0.5, i * s * 0.1, -s * 0.85); c.stroke();
      c.fillStyle = '#ff5a7a'; c.beginPath(); c.arc(i * s * 0.1, -s * 0.86, s * 0.09, 0, TAU); c.fill();
    }
  } else if (d.kind === 'glow') {
    const pulse = 0.6 + Math.sin(time * 2 + d.sway) * 0.3;
    c.save(); c.globalAlpha = 0.3 * pulse;
    c.fillStyle = '#5ef0e0'; c.beginPath(); c.arc(0, -s * 0.5, s * 0.5, 0, TAU); c.fill(); c.restore();
    c.strokeStyle = '#2a6048'; c.lineWidth = s * 0.06;
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 0.1, -s * 0.3, 0, -s * 0.55); c.stroke();
    c.fillStyle = '#bffcf4'; c.beginPath(); c.arc(0, -s * 0.58, s * 0.13, 0, TAU); c.fill();
  }
  c.restore();
}

function drawLandmarks(c, game, cam, time) {
  const w = game.world;
  for (const lm of w.landmarks) {
    const x = lm.x, floor = w.floorAt(x);
    if (!inView(cam, x, lm.y, 700)) continue;
    c.save();
    if (lm.key === 'coral') {
      // 珊瑚塔
      c.strokeStyle = '#7a2f4a'; c.lineWidth = 14; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, floor); c.quadraticCurveTo(x + 40, floor - 260, x - 20, floor - 520); c.stroke();
      c.strokeStyle = '#ff7a8a'; c.lineWidth = 8;
      for (let i = 0; i < 5; i++) {
        const y = floor - 120 - i * 90, dx = Math.sin(i * 1.3) * 90;
        c.beginPath(); c.moveTo(x + dx * 0.3, y); c.quadraticCurveTo(x + dx, y - 40, x + dx * 1.5, y - 80); c.stroke();
      }
      c.fillStyle = 'rgba(255,122,138,0.35)';
      c.beginPath(); c.arc(x, floor - 400, 180, 0, TAU); c.fill();
    } else if (lm.key === 'kelp') {
      c.strokeStyle = '#2f7a3a'; c.lineWidth = 18; c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const dx = (i - 1) * 60;
        c.beginPath(); c.moveTo(x + dx, floor);
        c.bezierCurveTo(x + dx + 80, floor - 300, x + dx - 70, floor - 600, x + dx + 30, floor - 900);
        c.stroke();
      }
      c.fillStyle = 'rgba(123,212,79,0.25)';
      c.beginPath(); c.ellipse(x, floor - 450, 220, 260, 0, 0, TAU); c.fill();
    } else if (lm.key === 'wreck') {
      drawWreck(c, x, floor, time);
    } else if (lm.key === 'sub') {
      drawSunkenSub(c, x, floor, time);
    } else if (lm.key === 'bones') {
      drawBones(c, x, floor, time);
    } else if (lm.key === 'vents') {
      // 热泉烟囱
      c.fillStyle = '#2c2440'; c.strokeStyle = '#14101f'; c.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const h = 120 + i * 70, dx = (i - 1) * 90;
        c.beginPath();
        c.moveTo(x + dx - 26, floor); c.lineTo(x + dx - 16, floor - h); c.lineTo(x + dx + 16, floor - h); c.lineTo(x + dx + 26, floor);
        c.closePath(); c.fill(); c.stroke();
        c.fillStyle = 'rgba(255,90,120,0.4)';
        c.beginPath(); c.ellipse(x + dx, floor - h, 14, 5, 0, 0, TAU); c.fill();
        c.fillStyle = '#2c2440';
      }
      const vg = c.createRadialGradient(x, floor - 120, 10, x, floor - 120, 230);
      vg.addColorStop(0, 'rgba(255,110,90,0.22)'); vg.addColorStop(1, 'rgba(255,110,90,0)');
      c.fillStyle = vg; c.beginPath(); c.arc(x, floor - 120, 230, 0, TAU); c.fill();
    } else if (lm.key === 'trench') {
      const tg = c.createRadialGradient(x, floor, 10, x, floor, 320);
      tg.addColorStop(0, 'rgba(255,79,216,0.2)'); tg.addColorStop(1, 'rgba(94,240,224,0)');
      c.fillStyle = tg; c.beginPath(); c.arc(x, floor, 320, 0, TAU); c.fill();
    } else if (lm.key === 'grotto') {
      // 洞穴由 world.caves 负责
    }
    c.restore();
  }
}

function drawWreck(c, x, floor, time) {
  c.save();
  c.translate(x, floor + 10);
  c.rotate(-0.12);
  c.fillStyle = '#3a2a22'; c.strokeStyle = '#170f0a'; c.lineWidth = 4;
  // 船体
  c.beginPath();
  c.moveTo(-260, -40);
  c.quadraticCurveTo(-200, 60, 40, 80);
  c.quadraticCurveTo(260, 70, 300, -20);
  c.lineTo(240, -30);
  c.quadraticCurveTo(0, 20, -240, -60);
  c.closePath();
  c.fill(); c.stroke();
  // 甲板线
  c.strokeStyle = '#6a4a34'; c.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    c.beginPath(); c.moveTo(-200 + i * 110, -20 + i * 10); c.lineTo(-160 + i * 110, 50 + i * 8); c.stroke();
  }
  // 断桅
  c.strokeStyle = '#2e2018'; c.lineWidth = 12;
  c.beginPath(); c.moveTo(-40, -30); c.lineTo(-60, -330); c.stroke();
  c.save(); c.translate(-52, -260); c.rotate(0.18);
  c.fillStyle = 'rgba(180,160,130,0.5)';
  c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(120, 30, 150, 110); c.lineTo(0, 120); c.closePath(); c.fill();
  c.restore();
  // 舷窗
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? 'rgba(255,209,102,0.55)' : 'rgba(90,240,224,0.35)';
    c.beginPath(); c.arc(-150 + i * 100, 10, 12, 0, TAU); c.fill();
    c.strokeStyle = '#170f0a'; c.lineWidth = 2.4; c.stroke();
  }
  // 破洞
  c.fillStyle = '#0a0e16';
  c.beginPath(); c.ellipse(130, 25, 40, 30, 0.2, 0, TAU); c.fill();
  c.restore();
  // 漂浮木屑
  c.save(); c.globalAlpha = 0.4;
  c.fillStyle = '#4a3428';
  for (let i = 0; i < 4; i++) {
    const px = x - 200 + i * 130, py = floor - 120 - i * 40 + Math.sin(time + i) * 12;
    c.fillRect(px, py, 24, 6);
  }
  c.restore();
}

function drawSunkenSub(c, x, floor, time) {
  c.save(); c.translate(x, floor - 60); c.rotate(0.16);
  c.fillStyle = '#4a5a44'; c.strokeStyle = '#1a2218'; c.lineWidth = 4;
  c.beginPath(); c.ellipse(0, 0, 220, 78, 0, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#3a4836';
  c.beginPath(); c.ellipse(0, 26, 200, 40, 0, 0, TAU); c.fill();
  // 指挥塔
  c.beginPath(); c.rect(-30, -128, 90, 62); c.fillStyle = '#4a5a44'; c.fill(); c.stroke();
  c.strokeStyle = '#1a2218'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(15, -128); c.lineTo(15, -190); c.stroke();
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i === 2 ? 'rgba(255,209,102,0.7)' : 'rgba(20,40,46,0.9)';
    c.beginPath(); c.arc(-110 + i * 72, 4, 14, 0, TAU); c.fill(); c.stroke();
  }
  c.save(); c.globalAlpha = 0.35; c.strokeStyle = '#5ef0e0'; c.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    c.beginPath(); c.arc(40, -60, 20 + i * 10 + Math.sin(time + i) * 3, -0.9, 0.9); c.stroke();
  }
  c.restore();
  c.restore();
}

function drawBones(c, x, floor, time) {
  c.save(); c.translate(x, floor + 10);
  c.strokeStyle = '#c8c2ac'; c.lineWidth = 16; c.lineCap = 'round';
  // 脊椎
  c.beginPath(); c.moveTo(-420, -40); c.quadraticCurveTo(0, -110, 400, -30); c.stroke();
  c.lineWidth = 10;
  for (let i = 0; i < 7; i++) {
    const px = -330 + i * 110;
    const py = -60 - Math.sin(i / 6 * Math.PI) * 30;
    c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px - 30, py - 150, px - 80, py - 210); c.stroke();
    c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + 20, py + 90, px + 60, py + 140); c.stroke();
  }
  // 头骨
  c.fillStyle = '#ddd8c2';
  c.beginPath(); c.ellipse(400, -30, 90, 66, -0.2, 0, TAU); c.fill();
  c.fillStyle = '#0a1018';
  c.beginPath(); c.ellipse(372, -46, 20, 16, 0, 0, TAU); c.fill();
  c.strokeStyle = '#8a8570'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(460, -30); c.quadraticCurveTo(520, -10, 540, 20); c.stroke();
  c.restore();
}

function drawVent(c, h, time, cam) {
  const phase = (h.timer / h.period);
  const active = h.active > 0;
  c.save();
  if (active) {
    const g = c.createLinearGradient(h.x, h.y, h.x, h.y - h.h);
    g.addColorStop(0, 'rgba(255,120,90,0.6)');
    g.addColorStop(0.6, 'rgba(255,79,150,0.22)');
    g.addColorStop(1, 'rgba(255,79,150,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(h.x - 20, h.y);
    c.quadraticCurveTo(h.x - 60, h.y - h.h * 0.6, h.x - 70, h.y - h.h);
    c.lineTo(h.x + 70, h.y - h.h);
    c.quadraticCurveTo(h.x + 60, h.y - h.h * 0.6, h.x + 20, h.y);
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,209,102,0.75)';
    for (let i = 0; i < 10; i++) {
      const t = (time * 2 + i * 0.13) % 1;
      c.beginPath(); c.arc(h.x + Math.sin(i * 2.1 + time) * 40 * (1 - t), h.y - h.h * t, 9 * (1 - t) + 2, 0, TAU); c.fill();
    }
  } else {
    c.save(); c.globalAlpha = 0.35;
    c.fillStyle = '#ff5a7a';
    c.beginPath(); c.arc(h.x, h.y - 8, 12 + Math.sin(time * 3) * 3, 0, TAU); c.fill(); c.restore();
  }
  // 预警
  if (!active && phase > 0.78) {
    c.save(); c.globalAlpha = 0.4 + Math.sin(time * 16) * 0.25;
    c.strokeStyle = '#ff5a7a'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(h.x, h.y - h.h * 0.5, 60, h.h * 0.5, 0, 0, TAU); c.stroke();
    c.restore();
  }
  c.restore();
  void screenX; void screenY;
}

function drawNet(c, h, time) {
  c.save();
  c.translate(h.x, h.y);
  c.globalAlpha = h.hitT > 0 ? 0.95 : 0.5;
  c.strokeStyle = '#c8d8c0'; c.lineWidth = 2;
  const cols = Math.round(h.w / 26), rows = Math.round(h.h / 26);
  for (let i = 0; i <= cols; i++) {
    const x = -h.w / 2 + i * (h.w / cols);
    c.beginPath();
    c.moveTo(x, -h.h / 2);
    for (let y = -h.h / 2; y <= h.h / 2; y += 20) c.lineTo(x + Math.sin(y * 0.05 + time * 1.6 + i) * 5, y);
    c.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    const y = -h.h / 2 + j * (h.h / rows);
    c.beginPath(); c.moveTo(-h.w / 2, y); c.lineTo(h.w / 2, y); c.stroke();
  }
  c.strokeStyle = '#8a9a80'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(-h.w / 2 - 14, -h.h / 2); c.lineTo(-h.w / 2 - 14, h.h / 2); c.stroke();
  c.restore();
}

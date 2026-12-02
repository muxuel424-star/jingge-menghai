// 游戏内 HUD：分数、三条状态、体型进度、任务、深渊深度尺、小地图、连吃提示。
import { VIEW, TIERS, WORLD, BIOMES } from '../config.js';
import { comboMul } from '../game.js';

const TAU = Math.PI * 2;
const FONT = '"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif';

function rr(c, x, y, w, h, r = 8) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function panel(c, x, y, w, h, r = 10, a = 0.5) {
  c.save();
  rr(c, x, y, w, h, r);
  c.fillStyle = `rgba(4,14,26,${a})`; c.fill();
  c.strokeStyle = 'rgba(160,240,255,0.18)'; c.lineWidth = 2; c.stroke();
  c.restore();
}
function label(c, text, x, y, size = 13, color = '#dff8ff', align = 'left', weight = '700') {
  c.font = `${weight} ${size}px ${FONT}`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.lineWidth = Math.max(2, size * 0.22);
  c.strokeStyle = 'rgba(2,8,16,0.85)'; c.strokeText(text, x, y);
  c.fillStyle = color; c.fillText(text, x, y);
}
function bar(c, x, y, w, h, ratio, colors, icon) {
  rr(c, x, y, w, h, h / 2);
  c.fillStyle = 'rgba(2,10,18,0.62)'; c.fill();
  const k = Math.max(0, Math.min(1, ratio));
  if (k > 0.001) {
    c.save();
    rr(c, x + 1, y + 1, Math.max(2, (w - 2) * k), h - 2, (h - 2) / 2);
    const g = c.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, colors[0]); g.addColorStop(1, colors[1]);
    c.fillStyle = g; c.fill();
    // 高光
    c.globalAlpha = 0.35; c.fillStyle = '#ffffff';
    rr(c, x + 3, y + 2, Math.max(0, (w - 6) * k), Math.max(1, h * 0.28), h * 0.14); c.fill();
    c.restore();
  }
  rr(c, x, y, w, h, h / 2);
  c.strokeStyle = 'rgba(220,250,255,0.35)'; c.lineWidth = 1.6; c.stroke();
  if (icon === 'hp') {
    c.save(); c.translate(x - 12, y + h / 2); c.fillStyle = '#ff5a6b';
    c.beginPath();
    c.moveTo(0, 4); c.bezierCurveTo(-8, -3, -5, -8, 0, -4);
    c.bezierCurveTo(5, -8, 8, -3, 0, 4); c.fill(); c.restore();
  } else if (icon === 'hunger') {
    c.save(); c.translate(x - 12, y + h / 2); c.fillStyle = '#ffb14d';
    c.beginPath(); c.arc(0, 0, 6.5, 0, TAU); c.fill();
    c.fillStyle = '#2a1206'; c.beginPath(); c.arc(0, 0, 3.4, 0, TAU); c.fill();
    c.restore();
  } else if (icon === 'boost') {
    c.save(); c.translate(x - 12, y + h / 2); c.fillStyle = '#7ff0ff';
    c.beginPath(); c.moveTo(-3, -8); c.lineTo(4, -1); c.lineTo(0, -1); c.lineTo(3, 8); c.lineTo(-4, 0); c.lineTo(0, 0); c.closePath(); c.fill();
    c.restore();
  }
}

function minimap(c, game) {
  const w = 238, h = 86, x = VIEW.w - w - 20, y = 18;
  c.save();
  rr(c, x, y, w, h, 10); c.clip();
  c.fillStyle = 'rgba(2,10,20,0.72)'; c.fillRect(x, y, w, h);
  const sx = w / WORLD.width, sy = h / WORLD.height;
  for (const b of BIOMES) {
    const bx = x + b.x0 * sx;
    const bw = (b.x1 - b.x0) * sx;
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, b.water[0]); g.addColorStop(0.55, b.water[1]); g.addColorStop(1, b.water[2]);
    c.globalAlpha = 0.55; c.fillStyle = g; c.fillRect(bx, y, bw, h); c.globalAlpha = 1;
    // 海床剪影
    c.fillStyle = 'rgba(2,8,14,0.55)';
    c.beginPath(); c.moveTo(bx, y + h);
    for (let s = 0; s <= 10; s++) {
      const wx = b.x0 + (b.x1 - b.x0) * s / 10;
      c.lineTo(x + wx * sx, y + game.world.floorAt(wx) * sy);
    }
    c.lineTo(bx + bw, y + h); c.closePath(); c.fill();
  }
  // 地标
  for (const lm of game.world.landmarks) {
    c.fillStyle = 'rgba(255,209,102,0.85)';
    c.beginPath(); c.arc(x + lm.x * sx, y + lm.y * sy, 2.2, 0, TAU); c.fill();
  }
  // 大型威胁
  for (const cr of game.eco.creatures) {
    if (cr.mass < game.player.mass * 1.4) continue;
    if (Math.hypot(cr.x - game.player.x, cr.y - game.player.y) > 1600) continue;
    c.fillStyle = cr.boss ? 'rgba(255,79,216,0.95)' : 'rgba(255,90,90,0.8)';
    c.beginPath(); c.arc(x + cr.x * sx, y + cr.y * sy, cr.boss ? 3.4 : 2, 0, TAU); c.fill();
  }
  // 视野框
  c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1;
  const z = game.zoom || 1;
  c.strokeRect(x + (game.cameraX - 640 / z) * sx, y + (game.cameraY - 360 / z) * sy, 1280 / z * sx, 720 / z * sy);
  // 玩家
  const px = x + game.player.x * sx, py = y + game.player.y * sy;
  c.save(); c.translate(px, py);
  c.fillStyle = '#ffffff'; c.strokeStyle = '#0a2230'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(4, 0); c.lineTo(-3, -3.5); c.lineTo(-1.5, 0); c.lineTo(-3, 3.5); c.closePath(); c.fill(); c.stroke();
  c.restore();
  c.restore();
  rr(c, x, y, w, h, 10);
  c.strokeStyle = 'rgba(160,240,255,0.3)'; c.lineWidth = 2; c.stroke();
  label(c, 'Tab 海图', x + 8, y + h + 12, 10, 'rgba(220,250,255,0.55)', 'left');
  return { x, y, w, h };
}

function depthGauge(c, game) {
  const p = game.player;
  const x = VIEW.w - 26, y = 150, h = 300;
  const depth = Math.max(0, (p.y - WORLD.surface) / 10);
  const maxM = WORLD.height / 10;
  const k = Math.min(1, depth / maxM);
  c.save();
  rr(c, x - 7, y, 14, h, 7);
  c.fillStyle = 'rgba(2,10,18,0.55)'; c.fill();
  c.strokeStyle = 'rgba(160,240,255,0.22)'; c.lineWidth = 1.5; c.stroke();
  // 深度渐变
  c.save(); rr(c, x - 5, y + 2, 10, h - 4, 5); c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(127,240,255,0.55)');
  g.addColorStop(0.5, 'rgba(60,120,220,0.45)');
  g.addColorStop(1, 'rgba(140,60,220,0.55)');
  c.fillStyle = g; c.fillRect(x - 5, y, 10, h * k);
  c.restore();
  // 体型深度上限
  const limit = TIERS[p.tier].maxDepth / 10;
  const ly = y + h * Math.min(1, limit / maxM);
  c.strokeStyle = p.pressure ? '#ff5a6b' : 'rgba(255,209,102,0.8)';
  c.lineWidth = 2;
  c.beginPath(); c.moveTo(x - 14, ly); c.lineTo(x + 14, ly); c.stroke();
  // 当前深度指针
  c.fillStyle = '#ffffff'; c.strokeStyle = '#0a2230'; c.lineWidth = 1.6;
  c.beginPath(); c.arc(x, y + h * k, 4.5, 0, TAU); c.fill(); c.stroke();
  c.restore();
  label(c, `${Math.round(depth)}m`, x - 18, y + h + 16, 12, p.pressure ? '#ff8a9a' : '#dff8ff', 'center');
  if (p.pressure) label(c, '深度超限', x - 18, y + h + 32, 10, '#ff8a9a', 'center');
}

function missionsHud(c, game) {
  const x = 336, w = 420;
  let y = 18;
  c.save();
  for (let i = 0; i < game.missions.length; i++) {
    const m = game.missions[i];
    if (!m) continue;
    const done = m.done;
    rr(c, x, y, w, 27, 8);
    c.fillStyle = done ? 'rgba(40,90,70,0.72)' : 'rgba(4,14,26,0.42)';
    c.fill();
    c.strokeStyle = done ? 'rgba(120,255,200,0.5)' : 'rgba(160,240,255,0.14)';
    c.lineWidth = 1.5; c.stroke();
    label(c, m.spec.text, x + 12, y + 13.5, 12.5, done ? '#a8ffd8' : '#dff8ff');
    const prog = Math.min(m.spec.need, m.progress);
    const pct = Math.min(1, m.progress / m.spec.need);
    const pw = 80, bx = x + w - pw - 62;
    rr(c, bx, y + 9, pw, 9, 4.5);
    c.fillStyle = 'rgba(2,10,18,0.6)'; c.fill();
    rr(c, bx + 1, y + 10, Math.max(1, (pw - 2) * pct), 7, 3.5);
    c.fillStyle = done ? '#7fffc0' : '#7ff0ff'; c.fill();
    label(c, `${Math.round(prog)}/${m.spec.need}`, x + w - 12, y + 13.5, 10.5, done ? '#a8ffd8' : 'rgba(220,250,255,0.7)', 'right');
    y += 32;
  }
  c.restore();
}

function tierHud(c, game) {
  const p = game.player, t = TIERS[p.tier], next = TIERS[p.tier + 1];
  const x = 24, y = 186, w = 228, h = 40;
  panel(c, x, y, w, h, 10, 0.45);
  // 鲨鱼小徽记
  c.save(); c.translate(x + 20, y + h / 2); c.scale(0.75, 0.75);
  c.fillStyle = '#dff8ff'; c.strokeStyle = '#0a2230'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(12, 0); c.quadraticCurveTo(4, -8, -6, -5); c.lineTo(-10, -12); c.lineTo(-9, -2); c.lineTo(-12, 2); c.lineTo(-6, 6); c.quadraticCurveTo(4, 8, 12, 0); c.closePath(); c.fill(); c.stroke();
  c.restore();
  label(c, t.name, x + 36, y + 14, 15, '#ffffff');
  label(c, `${p.tier + 1}/7 阶`, x + w - 10, y + 14, 10.5, 'rgba(220,250,255,0.6)', 'right');
  const pct = next ? Math.min(1, (p.biomass - t.biomass) / (next.biomass - t.biomass)) : 1;
  rr(c, x + 36, y + 24, w - 50, 8, 4);
  c.fillStyle = 'rgba(2,10,18,0.7)'; c.fill();
  if (pct > 0) {
    rr(c, x + 37, y + 25, Math.max(1, (w - 52) * pct), 6, 3);
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#7ff0ff'); g.addColorStop(1, '#ffd166');
    c.fillStyle = g; c.fill();
  }
  if (next) label(c, `${Math.floor(p.biomass)}/${next.biomass}`, x + w / 2, y + 34, 9, 'rgba(220,250,255,0.55)', 'center', '600');
}

function rushHud(c, game, time) {
  const p = game.player, x = 24, y = 234, w = 228, h = 22;
  const active = p.rush > 0;
  const k = active ? p.rush / 7 : p.rushMeter / 100;
  rr(c, x, y, w, h, 11);
  c.fillStyle = active ? 'rgba(80,10,20,0.7)' : 'rgba(4,14,26,0.45)'; c.fill();
  if (k > 0.005) {
    c.save();
    rr(c, x + 2, y + 2, Math.max(4, (w - 4) * k), h - 4, 9);
    const g = c.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#ff3d5a'); g.addColorStop(1, active ? '#ffd166' : '#ff8a3d');
    c.fillStyle = g;
    if (active) c.globalAlpha = 0.75 + Math.sin(time * 14) * 0.25;
    c.fill();
    c.restore();
  }
  rr(c, x, y, w, h, 11);
  c.strokeStyle = active ? 'rgba(255,209,102,0.8)' : 'rgba(255,120,120,0.3)'; c.lineWidth = 1.6; c.stroke();
  label(c, active ? `嗜血狂潮  ${p.rush.toFixed(1)}s` : '嗜血狂潮', x + 12, y + h / 2 + 1, 11, active ? '#fff2c4' : 'rgba(255,200,200,0.75)', 'left', '900');
  if (!active) label(c, `${Math.floor(p.rushMeter)}%`, x + w - 10, y + h / 2 + 1, 10, 'rgba(255,200,200,0.6)', 'right');
  if (active) {
    c.save();
    c.globalAlpha = 0.55 + Math.sin(time * 10) * 0.2;
    label(c, '嗜血狂潮 · 分数 ×2 · 能吞更大的猎物', VIEW.w / 2, VIEW.h - 30, 14, '#ffd166', 'center', '900');
    c.restore();
  }
}

function comboHud(c, game) {
  const p = game.player;
  if (p.combo < 3) return;
  const mul = comboMul(p.combo);
  if (mul <= 1) {
    label(c, `连吃 ${p.combo}`, VIEW.w / 2, VIEW.h - 70, 20, '#ffd166', 'center', '900');
    return;
  }
  const cx = VIEW.w / 2, y = VIEW.h - 92;
  c.save();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const pop = 1 + Math.max(0, p.comboTimer > 2.35 ? (p.comboTimer - 2.35) * 0.9 : 0);
  c.save(); c.translate(cx, y); c.scale(pop, pop);
  c.font = `900 44px ${FONT}`;
  c.lineWidth = 8; c.strokeStyle = 'rgba(2,8,16,0.9)'; c.lineJoin = 'round';
  c.strokeText(`×${mul.toFixed(mul % 1 ? 1 : 0)}`, 0, 0);
  const g = c.createLinearGradient(0, -24, 0, 24);
  g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#7ff0ff');
  c.fillStyle = g; c.fillText(`×${mul.toFixed(mul % 1 ? 1 : 0)}`, 0, 0);
  c.restore();
  label(c, `连吃 ${p.combo}`, cx, y + 34, 15, '#ffd166', 'center', '800');
  const w = 150;
  rr(c, cx - w / 2, y + 48, w, 7, 3.5);
  c.fillStyle = 'rgba(2,10,18,0.6)'; c.fill();
  rr(c, cx - w / 2 + 1, y + 49, Math.max(1, (w - 2) * (p.comboTimer / 2.6)), 5, 2.5);
  c.fillStyle = '#ffd166'; c.fill();
  c.restore();
}

// 屏幕外逼近的大型掠食者：边缘红色箭头
function threatArrows(c, game, time) {
  const p = game.player, z = game.zoom || 1;
  const hw = 640 / z, hh = 360 / z;
  for (const cr of game.eco.creatures) {
    if (!cr.spec.hunter || cr.mass <= p.mass * 1.06) continue;
    const dx = cr.x - game.cameraX, dy = cr.y - game.cameraY;
    if (Math.abs(dx) < hw && Math.abs(dy) < hh) continue;
    const d = Math.hypot(cr.x - p.x, cr.y - p.y);
    if (d > 1300) continue;
    const a = Math.atan2(dy, dx);
    const k = Math.min((VIEW.w / 2 - 60) / Math.abs(Math.cos(a) || 1e-6), (VIEW.h / 2 - 60) / Math.abs(Math.sin(a) || 1e-6));
    const sx = VIEW.w / 2 + Math.cos(a) * k;
    const sy = Math.max(140, VIEW.h / 2 + Math.sin(a) * k);
    const near = 1 - Math.min(1, (d - 400) / 900);
    c.save();
    c.translate(sx, sy); c.rotate(a);
    c.globalAlpha = 0.45 + near * 0.5 + Math.sin(time * 8) * 0.08;
    const s = 10 + Math.min(10, cr.mass / p.mass * 2.5);
    c.fillStyle = cr.boss ? '#ff4fd8' : '#ff4a5a'; c.strokeStyle = 'rgba(20,0,4,0.9)'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(s, 0); c.lineTo(-s * 0.7, -s * 0.75); c.lineTo(-s * 0.3, 0); c.lineTo(-s * 0.7, s * 0.75); c.closePath();
    c.fill(); c.stroke();
    c.restore();
  }
}

export function drawHud(c, game, time, meta, fx) {
  const p = game.player;
  // 分数
  label(c, '分数', 26, 24, 11, 'rgba(220,250,255,0.55)', 'left', '800');
  label(c, Math.round(game.stats.score).toLocaleString('en-US'), 26, 52, 40, '#ffffff', 'left', '900');
  // 金币
  c.save(); c.translate(32, 84);
  c.fillStyle = '#ffd166'; c.strokeStyle = '#8a5a1a'; c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, 10, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#fff2b8'; c.beginPath(); c.arc(-2.5, -2.5, 3.4, 0, TAU); c.fill();
  c.restore();
  label(c, String(meta.coins + game.stats.coins), 48, 85, 20, '#ffe9a8', 'left', '800');
  label(c, '金币', 48 + String(meta.coins + game.stats.coins).length * 12 + 10, 86, 10.5, 'rgba(255,233,168,0.55)', 'left');

  // 三条状态
  bar(c, 24, 110, 206, 13, p.hp / p.maxHp, ['#ff7a8a', '#c81f3a'], 'hp');
  bar(c, 24, 134, 206, 13, p.hunger / p.maxHunger, ['#ffc44d', '#ff7a1a'], 'hunger');
  bar(c, 24, 158, 206, 13, p.boost / p.maxBoost, ['#9ffbff', '#1a9fd0'], 'boost');
  label(c, `${Math.max(0, Math.ceil(p.hp))}`, 52, 116.5, 10.5, '#ffffff', 'left', '800');
  label(c, '生命', 236, 116.5, 10, 'rgba(220,250,255,0.55)', 'left');
  label(c, '饥饿', 236, 140.5, 10, 'rgba(220,250,255,0.55)', 'left');
  label(c, '冲刺', 236, 164.5, 10, 'rgba(220,250,255,0.55)', 'left');

  threatArrows(c, game, time);
  tierHud(c, game);
  rushHud(c, game, time);
  missionsHud(c, game);
  minimap(c, game);
  depthGauge(c, game);
  comboHud(c, game);

  // 区域名变化
  if (fx.biomeT > 0) {
    const a = Math.min(1, fx.biomeT / 0.6);
    c.save(); c.globalAlpha = a;
    label(c, fx.biomeName, VIEW.w / 2, 176, 30, '#ffffff', 'center', '900');
    label(c, game.biome.tag, VIEW.w / 2, 206, 13, 'rgba(220,250,255,0.75)', 'center');
    c.restore();
  }
  // 进化横幅
  if (game.evolveT > 0) {
    const k = Math.min(1, game.evolveT / 0.5);
    c.save();
    c.globalAlpha = Math.min(1, game.evolveT / 0.4);
    const cx = VIEW.w / 2, cy = 300;
    c.translate(cx, cy); c.scale(1 + (1 - k) * 0.6, 1 + (1 - k) * 0.6);
    label(c, '进化', 0, -34, 20, '#7ff0ff', 'center', '900');
    label(c, TIERS[p.tier].name, 0, 10, 58, '#ffffff', 'center', '900');
    label(c, TIERS[p.tier].desc, 0, 54, 14, 'rgba(220,250,255,0.8)', 'center');
    c.restore();
  }
  // 任务完成提示
  if (fx.toastT > 0) {
    c.save(); c.globalAlpha = Math.min(1, fx.toastT / 0.5);
    rr(c, VIEW.w / 2 - 190, VIEW.h - 190, 380, 34, 9);
    c.fillStyle = 'rgba(20,70,60,0.8)'; c.fill();
    c.strokeStyle = 'rgba(120,255,200,0.55)'; c.stroke();
    label(c, `任务完成：${fx.toast}`, VIEW.w / 2, VIEW.h - 173, 13, '#a8ffd8', 'center', '800');
    c.restore();
  }
  // 低生命 / 饥饿提示
  if (p.hp / p.maxHp < 0.25) {
    const a = 0.55 + Math.sin(time * 5) * 0.35;
    c.save(); c.globalAlpha = a;
    label(c, '生命垂危', VIEW.w / 2, 96, 16, '#ff7a8a', 'center', '900');
    c.restore();
  }
  if (p.starving) {
    const a = 0.55 + Math.sin(time * 5) * 0.35;
    c.save(); c.globalAlpha = a;
    label(c, '饥饿：快找吃的', VIEW.w / 2, 120, 14, '#ffb14d', 'center', '900');
    c.restore();
  }
}

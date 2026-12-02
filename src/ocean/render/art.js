// 矢量生物美术：统一粗描边 + 高饱和色块。
// 所有生物都面向右绘制，靠 scale(dir,1) 翻转。
const TAU = Math.PI * 2;

export function hexToRgb(color) {
  if (typeof color !== 'string') return [255, 255, 255];
  if (color.startsWith('rgb')) {
    const nums = color.match(/[\d.]+/g) ?? [];
    return [Number(nums[0]) || 0, Number(nums[1]) || 0, Number(nums[2]) || 0];
  }
  const h = color.replace('#', '');
  const full = h.length === 3 ? h.split('').map(ch => ch + ch).join('') : h;
  return [parseInt(full.slice(0, 2), 16) || 0, parseInt(full.slice(2, 4), 16) || 0, parseInt(full.slice(4, 6), 16) || 0];
}
export function rgba(hex, a = 1) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = v => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * t)},${Math.round(A[1] + (B[1] - A[1]) * t)},${Math.round(A[2] + (B[2] - A[2]) * t)})`;
}

function path(c, pts, close = true) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  if (close) c.closePath();
}
function fillStroke(c, fill, stroke, lw = 2.2) {
  c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function ell(c, x, y, rx, ry, fill, stroke, lw = 2.2, rot = 0) {
  c.beginPath(); c.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, TAU);
  fillStroke(c, fill, stroke, lw);
}
function curve(c, pts, stroke, lw = 2) {
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
  }
  c.strokeStyle = stroke; c.lineWidth = lw; c.stroke();
}
function eye(c, x, y, r, look = 0) {
  ell(c, x, y, r, r, '#ffffff', '#101826', 1.6);
  ell(c, x + r * 0.22 * look, y, r * 0.5, r * 0.56, '#101826', null);
  ell(c, x + r * 0.4 * look, y - r * 0.25, r * 0.17, r * 0.17, '#ffffff', null);
}

// —— 鲨鱼（玩家与鲨鱼类共用） ——
export function shark(c, o) {
  const {
    r, phase = 0, speed = 0, mouth = 0, colors, stripes = false, spots = false,
    hammer = false, leviathan = false, glow = false, tier = 0,
  } = o;
  const sway = Math.sin(phase * 3.1) * (0.1 + Math.min(0.16, speed / 1600));
  const dark = shade(colors.body, -0.45);
  c.save();
  if (glow) {
    c.save();
    c.globalAlpha = 0.22;
    ell(c, 0, 0, r * 1.35, r * 0.85, colors.accent, null);
    c.restore();
  }
  // 尾鳍
  c.save();
  c.translate(-r * 0.86, sway * r * 0.4);
  c.rotate(sway * 0.35);
  path(c, [[0, 0], [-r * 0.52, -r * 0.62], [-r * 0.32, -r * 0.06], [-r * 0.62, r * 0.5], [-r * 0.06, r * 0.16]]);
  fillStroke(c, colors.fin, dark, 2.2);
  c.restore();
  // 身体
  c.beginPath();
  c.moveTo(r * 1.05, r * 0.02);
  c.quadraticCurveTo(r * 0.98, -r * 0.34, r * 0.55, -r * 0.5);
  c.quadraticCurveTo(r * 0.05, -r * 0.66, -r * 0.55, -r * 0.24);
  c.quadraticCurveTo(-r * 0.84, -r * 0.08, -r * 0.86, 0);
  c.quadraticCurveTo(-r * 0.6, r * 0.2, -r * 0.2, r * 0.34);
  c.quadraticCurveTo(r * 0.5, r * 0.42, r * 0.92, r * 0.2);
  c.quadraticCurveTo(r * 1.02, r * 0.14, r * 1.05, r * 0.02);
  c.closePath();
  const grad = c.createLinearGradient(0, -r * 0.6, 0, r * 0.45);
  grad.addColorStop(0, shade(colors.body, 0.18));
  grad.addColorStop(0.55, colors.body);
  grad.addColorStop(1, colors.belly);
  c.fillStyle = grad; c.fill();
  c.strokeStyle = dark; c.lineWidth = 2.4; c.stroke();

  // 腹部亮线
  c.save();
  c.beginPath();
  c.moveTo(r * 0.95, r * 0.16);
  c.quadraticCurveTo(r * 0.2, r * 0.42, -r * 0.55, r * 0.12);
  c.quadraticCurveTo(r * 0.1, r * 0.26, r * 0.95, r * 0.04);
  c.fillStyle = rgba('#ffffff', 0.16); c.fill();
  c.restore();

  // 虎纹
  if (stripes) {
    c.save();
    c.beginPath();
    c.moveTo(r * 1.02, r * 0.02);
    c.quadraticCurveTo(r * 0.98, -r * 0.34, r * 0.55, -r * 0.5);
    c.quadraticCurveTo(r * 0.05, -r * 0.66, -r * 0.55, -r * 0.24);
    c.quadraticCurveTo(-r * 0.6, r * 0.2, -r * 0.2, r * 0.34);
    c.quadraticCurveTo(r * 0.5, r * 0.42, r * 0.92, r * 0.2);
    c.closePath(); c.clip();
    c.strokeStyle = rgba(colors.accent, 0.55);
    c.lineWidth = r * 0.08;
    for (let i = 0; i < 5; i++) {
      const x = r * (0.62 - i * 0.28);
      c.beginPath(); c.moveTo(x, -r * 0.7); c.quadraticCurveTo(x - r * 0.12, 0, x + r * 0.02, r * 0.5); c.stroke();
    }
    c.restore();
  }
  // 鲸鲨斑点
  if (spots) {
    c.save();
    c.beginPath(); c.ellipse(0, -r * 0.05, r * 0.9, r * 0.45, 0, 0, TAU); c.clip();
    c.fillStyle = rgba(colors.accent, 0.75);
    for (let i = 0; i < 26; i++) {
      const a = (i * 2.399 + 0.4), rr = Math.sqrt((i % 13) / 13) * 0.85;
      c.beginPath(); c.arc(Math.cos(a) * rr * r, Math.sin(a) * rr * r * 0.42, r * 0.028, 0, TAU); c.fill();
    }
    c.restore();
  }

  // 背鳍
  path(c, [[-r * 0.06, -r * 0.56], [r * 0.1, -r * 1.02], [-r * 0.42, -r * 0.4]]);
  fillStroke(c, colors.fin, dark, 2.2);
  // 胸鳍
  c.save();
  c.translate(r * 0.3, r * 0.28);
  c.rotate(Math.sin(phase * 3) * 0.12 + 0.28);
  path(c, [[0, 0], [r * 0.1, r * 0.5], [-r * 0.34, r * 0.2], [-r * 0.26, 0]]);
  fillStroke(c, colors.fin, dark, 2);
  c.restore();

  // 锤头
  if (hammer) {
    c.save();
    c.translate(r * 0.7, -r * 0.06);
    c.rotate(-0.1);
    path(c, [[0, -r * 0.18], [r * 0.55, -r * 0.42], [r * 0.6, -r * 0.2], [r * 0.6, r * 0.18], [r * 0.55, r * 0.38], [0, r * 0.2]]);
    fillStroke(c, colors.body, dark, 2.2);
    ell(c, r * 0.54, -r * 0.24, r * 0.075, r * 0.075, '#ffffff', '#101826', 1.4);
    ell(c, r * 0.55, r * 0.22, r * 0.075, r * 0.075, '#ffffff', '#101826', 1.4);
    c.restore();
  }

  // 鳃
  c.strokeStyle = rgba(dark, 0.8); c.lineWidth = Math.max(1.2, r * 0.035);
  for (let i = 0; i < 3; i++) {
    const x = r * (0.42 - i * 0.1);
    c.beginPath(); c.moveTo(x, -r * 0.16); c.quadraticCurveTo(x - r * 0.03, 0, x, r * 0.1); c.stroke();
  }

  // 眼
  if (!hammer) eye(c, r * 0.66, -r * 0.2, r * 0.1, 1);

  // 嘴 / 牙
  const open = mouth;
  if (open > 0.02) {
    c.save();
    c.translate(r * 0.62, r * 0.1);
    c.rotate(open * 0.42);
    path(c, [[0, 0], [r * 0.42, r * 0.02], [r * 0.32, r * 0.26], [-r * 0.02, r * 0.16]]);
    fillStroke(c, '#2a1018', '#101826', 1.8);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const x = r * 0.06 + i * r * 0.085;
      path(c, [[x, r * 0.02], [x + r * 0.04, r * 0.01], [x + r * 0.025, r * 0.11]]);
      c.fill();
    }
    c.restore();
  } else {
    c.strokeStyle = '#101826'; c.lineWidth = Math.max(1.4, r * 0.04);
    c.beginPath(); c.moveTo(r * 0.72, r * 0.14); c.quadraticCurveTo(r * 0.88, r * 0.16, r * 0.97, r * 0.1); c.stroke();
  }

  if (leviathan) {
    c.strokeStyle = rgba(colors.accent, 0.8); c.lineWidth = Math.max(1.5, r * 0.028);
    for (let i = 0; i < 4; i++) {
      const x = r * (0.4 - i * 0.22);
      c.beginPath(); c.moveTo(x, -r * 0.3); c.lineTo(x - r * 0.06, r * 0.02); c.lineTo(x + r * 0.02, r * 0.12); c.stroke();
    }
    c.fillStyle = rgba(colors.accent, 0.9);
    for (let i = 0; i < 5; i++) {
      c.beginPath(); c.arc(-r * 0.5 + i * r * 0.22, -r * 0.42 + (i % 2) * r * 0.06, r * 0.026, 0, TAU); c.fill();
    }
  }
  c.restore();
}

// —— 普通鱼 ——
function fish(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.42);
  const wig = Math.sin((time + cr.phase) * 6.4) * (cr.state === 'flee' ? 0.34 : 0.2);
  c.save();
  c.rotate(wig * 0.18);
  // 尾
  c.save(); c.translate(-r * 0.82, 0); c.rotate(wig * 0.9);
  path(c, [[0, -r * 0.06], [-r * 0.55, -r * 0.55], [-r * 0.42, 0], [-r * 0.55, r * 0.55], [0, r * 0.06]]);
  fillStroke(c, col.fin, dark, 1.8);
  c.restore();
  // 身体
  c.beginPath();
  c.moveTo(r * 1.0, 0);
  c.quadraticCurveTo(r * 0.45, -r * 0.6, -r * 0.4, -r * 0.3);
  c.quadraticCurveTo(-r * 0.72, -r * 0.16, -r * 0.82, 0);
  c.quadraticCurveTo(-r * 0.72, r * 0.2, -r * 0.35, r * 0.34);
  c.quadraticCurveTo(r * 0.4, r * 0.52, r * 1.0, 0);
  c.closePath();
  const grad = c.createLinearGradient(0, -r * 0.5, 0, r * 0.4);
  grad.addColorStop(0, shade(col.body, 0.16));
  grad.addColorStop(1, col.belly);
  c.fillStyle = grad; c.fill(); c.strokeStyle = dark; c.lineWidth = 2; c.stroke();
  // 背鳍
  path(c, [[-r * 0.15, -r * 0.52], [0, -r * 0.92], [-r * 0.45, -r * 0.28]]);
  fillStroke(c, col.fin, dark, 1.7);
  // 胸鳍
  path(c, [[-r * 0.02, r * 0.12], [r * 0.18, r * 0.55], [-r * 0.28, r * 0.22]]);
  fillStroke(c, col.fin, dark, 1.5);
  // 侧线
  c.strokeStyle = rgba(col.accent, 0.6); c.lineWidth = 1.4;
  c.beginPath(); c.moveTo(r * 0.6, -r * 0.02); c.quadraticCurveTo(0, r * 0.05, -r * 0.6, -r * 0.02); c.stroke();
  eye(c, r * 0.6, -r * 0.12, r * 0.13, 1);
  // 嘴
  c.strokeStyle = dark; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(r * 0.94, r * 0.06); c.lineTo(r * 0.8, r * 0.08); c.stroke();
  if (cr.spec.dmg >= 12) {
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) path(c, [[r * 0.78 + i * r * 0.06, r * 0.04], [r * 0.82 + i * r * 0.06, r * 0.04], [r * 0.8 + i * r * 0.06, r * 0.12]]), c.fill();
  }
  c.restore();
}

function eel(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.4);
  const seg = 7;
  c.save();
  for (let i = seg - 1; i >= 0; i--) {
    const t = i / (seg - 1);
    const x = r * (0.6 - t * 1.7);
    const y = Math.sin((time + cr.phase) * 5 + t * 4) * r * 0.28;
    ell(c, x, y, r * (0.42 - t * 0.16), r * (0.3 - t * 0.1), i % 2 ? col.body : shade(col.body, 0.08), dark, 1.6);
  }
  ell(c, r * 0.52, 0, r * 0.5, r * 0.3, col.body, dark, 1.8);
  eye(c, r * 0.68, -r * 0.08, r * 0.1, 1);
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) path(c, [[r * 0.4 + i * r * 0.07, r * 0.06], [r * 0.44 + i * r * 0.07, r * 0.06], [r * 0.42 + i * r * 0.07, r * 0.16]]), c.fill();
  c.restore();
}

function jelly(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.35);
  const pulse = 1 + Math.sin(time * 2.2 + cr.phase) * 0.12;
  c.save();
  c.globalAlpha = 0.3;
  ell(c, 0, 0, r * 1.4 * pulse, r * 1.4 * pulse, col.accent, null);
  c.globalAlpha = 1;
  c.beginPath();
  c.moveTo(-r * 0.95, 0);
  c.quadraticCurveTo(-r * 0.9, -r * 1.05 * pulse, 0, -r * 1.05 * pulse);
  c.quadraticCurveTo(r * 0.9, -r * 1.05 * pulse, r * 0.95, 0);
  c.quadraticCurveTo(r * 0.5, r * 0.2, 0, r * 0.1);
  c.quadraticCurveTo(-r * 0.5, r * 0.2, -r * 0.95, 0);
  c.closePath();
  const g = c.createLinearGradient(0, -r, 0, r * 0.2);
  g.addColorStop(0, rgba(col.belly, 0.95)); g.addColorStop(1, rgba(col.body, 0.72));
  c.fillStyle = g; c.fill(); c.strokeStyle = dark; c.lineWidth = 2; c.stroke();
  c.strokeStyle = rgba(col.fin, 0.9); c.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x = -r * 0.6 + i * r * 0.24;
    const sway = Math.sin(time * 3 + i + cr.phase) * r * 0.18;
    c.beginPath(); c.moveTo(x, r * 0.08); c.quadraticCurveTo(x + sway, r * 0.6, x - sway, r * 1.15); c.stroke();
  }
  c.restore();
}

function puffer(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.4);
  const spikes = cr.inflated ? 11 : 0;
  c.save();
  if (cr.inflated) {
    c.strokeStyle = dark; c.lineWidth = 2;
    for (let i = 0; i < spikes; i++) {
      const a = i / spikes * TAU;
      path(c, [[Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9], [Math.cos(a + 0.09) * r * 1.3, Math.sin(a + 0.09) * r * 1.3], [Math.cos(a + 0.18) * r * 0.9, Math.sin(a + 0.18) * r * 0.9]], col.fin, dark, 1.4);
    }
  }
  ell(c, 0, 0, r, r * 0.92, col.body, dark, 2.2);
  ell(c, 0, r * 0.3, r * 0.75, r * 0.5, col.belly, null);
  c.save(); c.translate(-r * 0.85, 0); c.rotate(Math.sin(time * 5 + cr.phase) * 0.3);
  path(c, [[0, -r * 0.12], [-r * 0.36, -r * 0.38], [-r * 0.2, 0], [-r * 0.36, r * 0.38], [0, r * 0.12]], col.fin, dark, 1.6);
  c.restore();
  ell(c, r * 0.36, -r * 0.16, r * 0.16, r * 0.16, '#ffffff', '#101826', 1.5);
  ell(c, r * 0.42, -r * 0.16, r * 0.07, r * 0.08, '#101826', null);
  c.strokeStyle = dark; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(r * 0.82, r * 0.1); c.quadraticCurveTo(r * 0.94, r * 0.2, r * 0.86, r * 0.3); c.stroke();
  c.restore();
}

function turtle(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.45);
  const flap = Math.sin(time * 3 + cr.phase) * 0.4;
  c.save();
  // 鳍
  c.save(); c.rotate(flap); ell(c, r * 0.45, r * 0.42, r * 0.42, r * 0.16, col.fin, dark, 1.6, 0.5); c.restore();
  c.save(); c.rotate(-flap * 0.5); ell(c, -r * 0.45, r * 0.4, r * 0.34, r * 0.13, col.fin, dark, 1.6, -0.4); c.restore();
  ell(c, r * 0.95, -r * 0.02, r * 0.3, r * 0.24, col.body, dark, 1.8);
  eye(c, r * 1.05, -r * 0.06, r * 0.08, 1);
  // 壳
  ell(c, 0, 0, r * 0.92, r * 0.62, col.body, dark, 2.2);
  ell(c, 0, -r * 0.02, r * 0.72, r * 0.46, shade(col.body, 0.1), null);
  c.strokeStyle = rgba(dark, 0.8); c.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU;
    c.beginPath(); c.moveTo(Math.cos(a) * r * 0.16, Math.sin(a) * r * 0.12);
    c.lineTo(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.42); c.stroke();
  }
  c.restore();
}

function crab(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.45);
  const step = Math.sin(time * 6 + cr.phase) * 0.18;
  c.save();
  c.strokeStyle = dark; c.lineWidth = Math.max(2, r * 0.12); c.lineCap = 'round';
  for (let i = -1; i <= 1; i += 2) for (let j = 0; j < 3; j++) {
    const bx = i * r * 0.55, by = r * 0.2 + j * r * 0.12;
    c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + i * r * 0.35, by + r * 0.3 + step * r * 0.3); c.lineTo(bx + i * r * 0.28, by + r * 0.55); c.stroke();
  }
  // 钳
  for (let i = -1; i <= 1; i += 2) {
    c.save(); c.translate(i * r * 0.72, -r * 0.05); c.rotate(i * 0.3 + Math.sin(time * 4 + cr.phase) * 0.12);
    ell(c, 0, -r * 0.18, r * 0.24, r * 0.3, col.fin, dark, 1.7);
    path(c, [[-r * 0.08, -r * 0.4], [i * r * 0.26, -r * 0.62], [r * 0.08, -r * 0.34]], col.fin, dark, 1.4);
    c.restore();
  }
  ell(c, 0, 0, r * 0.78, r * 0.56, col.body, dark, 2.2);
  ell(c, 0, -r * 0.08, r * 0.56, r * 0.36, shade(col.body, 0.12), null);
  ell(c, -r * 0.24, -r * 0.22, r * 0.09, r * 0.09, '#101826', null);
  ell(c, r * 0.24, -r * 0.22, r * 0.09, r * 0.09, '#101826', null);
  c.restore();
}

function seahorse(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.4);
  const sway = Math.sin(time * 2 + cr.phase) * 0.12;
  c.save(); c.rotate(sway);
  c.beginPath();
  c.moveTo(r * 0.1, -r * 0.9);
  c.quadraticCurveTo(r * 0.55, -r * 0.95, r * 0.4, -r * 0.35);
  c.quadraticCurveTo(r * 0.25, r * 0.15, r * 0.5, r * 0.45);
  c.quadraticCurveTo(r * 0.75, r * 0.9, r * 0.2, r * 0.95);
  c.quadraticCurveTo(-r * 0.25, r * 0.95, -r * 0.1, r * 0.6);
  c.quadraticCurveTo(0, r * 0.1, -r * 0.28, -r * 0.3);
  c.quadraticCurveTo(-r * 0.35, -r * 0.8, r * 0.1, -r * 0.9);
  c.closePath();
  fillStroke(c, col.body, dark, 2);
  // 吻
  path(c, [[r * 0.34, -r * 0.66], [r * 0.95, -r * 0.58], [r * 0.36, -r * 0.44]], col.fin, dark, 1.5);
  // 冠
  path(c, [[r * 0.05, -r * 0.86], [r * 0.18, -r * 1.2], [r * 0.3, -r * 0.82]], col.fin, dark, 1.4);
  c.strokeStyle = rgba(dark, 0.7); c.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-r * 0.16, -r * 0.4 + i * r * 0.28); c.lineTo(r * 0.1, -r * 0.32 + i * r * 0.28); c.stroke(); }
  eye(c, r * 0.24, -r * 0.66, r * 0.09, 1);
  c.restore();
}

function octopus(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.42);
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = -1.9 + i * 0.62;
    const sway = Math.sin(time * 2.6 + i + cr.phase) * r * 0.26;
    c.beginPath(); c.moveTo(-r * 0.1, r * 0.2);
    c.quadraticCurveTo(Math.cos(a) * r * 0.7, r * 0.65, Math.cos(a) * r * 0.85 + sway, r * 1.25);
    c.strokeStyle = i % 2 ? col.fin : shade(col.body, -0.15); c.lineWidth = r * 0.2; c.stroke();
  }
  ell(c, 0, -r * 0.12, r * 0.72, r * 0.78, col.body, dark, 2.2);
  ell(c, -r * 0.18, -r * 0.34, r * 0.32, r * 0.2, shade(col.body, 0.2), null);
  eye(c, r * 0.24, -r * 0.2, r * 0.13, 1);
  eye(c, -r * 0.16, -r * 0.2, r * 0.13, 1);
  c.restore();
}

function squid(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.42);
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = -1.2 + i * 0.4;
    const sway = Math.sin(time * 2.4 + i * 0.8 + cr.phase) * r * 0.2;
    c.beginPath(); c.moveTo(r * 0.15, r * 0.22);
    c.quadraticCurveTo(r * 0.35, r * 0.8, Math.cos(a) * r * 0.55 + sway + r * 0.2, r * 1.1);
    c.strokeStyle = i % 2 ? col.fin : shade(col.body, 0.06); c.lineWidth = r * 0.13; c.stroke();
  }
  // 外套膜
  c.beginPath();
  c.moveTo(r * 0.2, r * 0.3);
  c.quadraticCurveTo(-r * 0.2, r * 0.5, -r * 0.95, r * 0.1);
  c.quadraticCurveTo(-r * 1.1, 0, -r * 0.95, -r * 0.1);
  c.quadraticCurveTo(-r * 0.2, -r * 0.4, r * 0.2, -r * 0.3);
  c.closePath();
  fillStroke(c, col.body, dark, 2.4);
  // 鳍
  path(c, [[-r * 0.62, -r * 0.14], [-r * 0.98, -r * 0.46], [-r * 0.82, -r * 0.06]], col.fin, dark, 1.5);
  path(c, [[-r * 0.62, r * 0.14], [-r * 0.98, r * 0.46], [-r * 0.82, r * 0.06]], col.fin, dark, 1.5);
  ell(c, r * 0.18, 0, r * 0.3, r * 0.26, shade(col.body, 0.15), dark, 1.8);
  eye(c, r * 0.26, -r * 0.06, r * 0.11, 1);
  eye(c, r * 0.26, r * 0.14, r * 0.11, 1);
  c.restore();
}

function mammal(c, cr, time, kind) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.42);
  const wig = Math.sin(time * 3.2 + cr.phase) * 0.24;
  c.save();
  c.save(); c.translate(-r * 0.85, 0); c.rotate(wig);
  path(c, [[0, 0], [-r * 0.4, -r * 0.62], [-r * 0.2, 0], [-r * 0.4, r * 0.62], [0, 0]], col.fin, dark, 1.8);
  c.restore();
  if (kind === 'whale') {
    c.beginPath();
    c.moveTo(r * 1.02, 0);
    c.quadraticCurveTo(r * 1.05, -r * 0.62, r * 0.35, -r * 0.72);
    c.quadraticCurveTo(-r * 0.4, -r * 0.72, -r * 0.9, -r * 0.2);
    c.quadraticCurveTo(-r * 0.98, 0, -r * 0.9, r * 0.2);
    c.quadraticCurveTo(-r * 0.3, r * 0.62, r * 0.4, r * 0.55);
    c.quadraticCurveTo(r * 1.0, r * 0.45, r * 1.02, 0);
    c.closePath();
  } else {
    c.beginPath();
    c.moveTo(r * 1.08, r * 0.02);
    c.quadraticCurveTo(r * 1.0, -r * 0.5, r * 0.35, -r * 0.58);
    c.quadraticCurveTo(-r * 0.4, -r * 0.58, -r * 0.86, -r * 0.12);
    c.quadraticCurveTo(-r * 0.92, 0, -r * 0.86, r * 0.14);
    c.quadraticCurveTo(-r * 0.2, r * 0.6, r * 0.4, r * 0.5);
    c.quadraticCurveTo(r * 1.02, r * 0.4, r * 1.08, r * 0.02);
    c.closePath();
  }
  const g = c.createLinearGradient(0, -r * 0.7, 0, r * 0.6);
  g.addColorStop(0, shade(col.body, 0.12)); g.addColorStop(1, col.belly);
  c.fillStyle = g; c.fill(); c.strokeStyle = dark; c.lineWidth = 2.4; c.stroke();
  // 背鳍
  path(c, [[-r * 0.1, -r * 0.54], [r * 0.02, -r * 0.95], [-r * 0.4, -r * 0.42]], col.fin, dark, 1.8);
  // 胸鳍
  c.save(); c.translate(r * 0.32, r * 0.3); c.rotate(0.4 + Math.sin(time * 3 + cr.phase) * 0.15);
  path(c, [[0, 0], [r * 0.1, r * 0.42], [-r * 0.32, r * 0.16]], col.fin, dark, 1.6);
  c.restore();
  if (kind === 'dolphin') {
    path(c, [[r * 0.82, -r * 0.1], [r * 1.3, -r * 0.04], [r * 0.9, r * 0.12]], col.body, dark, 1.5);
    eye(c, r * 0.72, -r * 0.08, r * 0.1, 1);
    c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.moveTo(r * 1.16, r * 0.02); c.lineTo(r * 1.32, r * 0.06); c.stroke();
  } else if (kind === 'seal') {
    ell(c, r * 1.0, -r * 0.04, r * 0.3, r * 0.26, col.body, dark, 1.8);
    eye(c, r * 1.06, -r * 0.1, r * 0.08, 1);
    ell(c, r * 1.22, r * 0.02, r * 0.05, r * 0.04, '#101826', null);
  } else {
    eye(c, r * 0.72, -r * 0.1, r * 0.09, 1);
    c.strokeStyle = dark; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(r * 0.88, r * 0.16); c.quadraticCurveTo(r * 1.02, r * 0.2, r * 1.04, r * 0.04); c.stroke();
    // 尾身皱纹
    c.strokeStyle = rgba(dark, 0.5); c.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-r * 0.55 + i * r * 0.1, -r * 0.3); c.lineTo(-r * 0.6 + i * r * 0.1, r * 0.1); c.stroke(); }
  }
  c.restore();
}

function sword(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.42);
  c.save();
  c.rotate(Math.sin(time * 3 + cr.phase) * 0.08);
  // 剑
  path(c, [[r * 1.0, -r * 0.04], [r * 2.2, r * 0.02], [r * 1.0, r * 0.1]], col.belly, dark, 1.8);
  // 尾
  c.save(); c.translate(-r * 0.85, 0); c.rotate(Math.sin(time * 5 + cr.phase) * 0.3);
  path(c, [[0, 0], [-r * 0.4, -r * 0.6], [-r * 0.24, 0], [-r * 0.4, r * 0.6], [0, 0]], col.fin, dark, 1.6);
  c.restore();
  c.beginPath();
  c.moveTo(r * 1.02, 0);
  c.quadraticCurveTo(r * 0.4, -r * 0.5, -r * 0.4, -r * 0.24);
  c.quadraticCurveTo(-r * 0.78, -r * 0.1, -r * 0.85, 0);
  c.quadraticCurveTo(-r * 0.7, r * 0.16, -r * 0.3, r * 0.28);
  c.quadraticCurveTo(r * 0.4, r * 0.42, r * 1.02, 0);
  c.closePath();
  c.fillStyle = col.body; c.fill(); c.strokeStyle = dark; c.lineWidth = 2; c.stroke();
  path(c, [[-r * 0.1, -r * 0.42], [r * 0.02, -r * 0.9], [-r * 0.45, -r * 0.26]], col.fin, dark, 1.6);
  eye(c, r * 0.68, -r * 0.1, r * 0.1, 1);
  c.restore();
}

function angler(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.35);
  c.save();
  ell(c, 0, 0, r * 0.95, r * 0.82, col.body, dark, 2.2);
  // 大嘴
  c.beginPath();
  c.moveTo(r * 0.25, r * 0.05);
  c.quadraticCurveTo(r * 0.9, r * 0.2, r * 0.92, r * 0.42);
  c.quadraticCurveTo(r * 0.5, r * 0.86, r * 0.05, r * 0.5);
  c.closePath();
  c.fillStyle = '#1a0f22'; c.fill(); c.strokeStyle = dark; c.lineWidth = 1.8; c.stroke();
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    const x = r * 0.2 + i * r * 0.17;
    path(c, [[x, r * 0.16 + i * r * 0.02], [x + r * 0.05, r * 0.16 + i * r * 0.02], [x + r * 0.025, r * 0.34]]); c.fill();
  }
  // 诱饵
  c.strokeStyle = dark; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(r * 0.2, -r * 0.7); c.quadraticCurveTo(r * 0.05, -r * 1.5, r * 0.62, -r * 1.45); c.stroke();
  c.save(); c.globalAlpha = 0.35; ell(c, r * 0.62, -r * 1.45, r * 0.38, r * 0.38, col.accent, null); c.restore();
  ell(c, r * 0.62, -r * 1.45, r * 0.16, r * 0.16, col.accent, '#ffffff', 1.2);
  eye(c, r * 0.3, -r * 0.3, r * 0.12, 1);
  c.restore();
}

function gull(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.35);
  const flap = Math.sin(time * 7 + cr.phase);
  c.save();
  path(c, [[r * 0.1, -r * 0.1], [-r * 0.5, -r * 1.3 - flap * r * 0.6], [-r * 1.1, -r * 1.0 - flap * r * 0.5], [-r * 0.35, -r * 0.1]]);
  fillStroke(c, col.fin, dark, 1.6);
  ell(c, 0, 0, r * 0.66, r * 0.34, col.body, dark, 1.8);
  path(c, [[-r * 0.6, -r * 0.05], [-r * 1.0, -r * 0.2], [-r * 0.95, r * 0.12]]); fillStroke(c, '#c8d2da', dark, 1.4);
  path(c, [[r * 0.05, -r * 0.12], [-r * 0.3, -r * 1.05 + flap * r * 0.5], [-r * 0.75, -r * 0.85 + flap * r * 0.4], [-r * 0.25, -r * 0.05]]);
  fillStroke(c, shade(col.fin, -0.06), dark, 1.6);
  path(c, [[r * 0.5, -r * 0.06], [r * 0.92, r * 0.02], [r * 0.5, r * 0.1]]); fillStroke(c, col.accent, dark, 1.4);
  ell(c, r * 0.42, -r * 0.1, r * 0.055, r * 0.055, '#101826', null);
  c.restore();
}

function diver(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.4);
  c.save();
  c.rotate(-Math.sin(time * 2 + cr.phase) * 0.1);
  // 脚蹼
  for (let i = -1; i <= 1; i += 2) {
    path(c, [[-r * 0.85, i * r * 0.18], [-r * 1.35, i * r * 0.3], [-r * 0.9, i * r * 0.02]], col.fin, dark, 1.5);
  }
  // 腿
  c.strokeStyle = dark; c.lineWidth = r * 0.24;
  c.beginPath(); c.moveTo(-r * 0.2, -r * 0.14); c.lineTo(-r * 0.86, -r * 0.2); c.moveTo(-r * 0.2, r * 0.16); c.lineTo(-r * 0.86, r * 0.2); c.stroke();
  // 身体
  c.fillStyle = col.body; c.strokeStyle = dark; c.lineWidth = 2;
  c.beginPath(); c.roundRect ? c.roundRect(-r * 0.3, -r * 0.34, r * 0.8, r * 0.68, r * 0.24) : c.rect(-r * 0.3, -r * 0.34, r * 0.8, r * 0.68);
  c.fill(); c.stroke();
  // 气瓶
  ell(c, -r * 0.12, -r * 0.5, r * 0.42, r * 0.17, col.belly, dark, 1.6, -0.06);
  // 头盔
  ell(c, r * 0.58, -r * 0.02, r * 0.34, r * 0.3, col.belly, dark, 1.8);
  ell(c, r * 0.66, -r * 0.02, r * 0.2, r * 0.16, '#9fe8ff', dark, 1.2);
  ell(c, r * 0.72, -r * 0.04, r * 0.05, r * 0.05, '#101826', null);
  // 鱼枪
  c.strokeStyle = dark; c.lineWidth = 2.6;
  c.beginPath(); c.moveTo(r * 0.3, r * 0.24); c.lineTo(r * 1.3, r * 0.18); c.stroke();
  path(c, [[r * 1.28, r * 0.18], [r * 1.52, r * 0.15], [r * 1.28, r * 0.06]], col.accent, dark, 1.4);
  c.restore();
}

function sub(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.45);
  c.save();
  ell(c, 0, 0, r * 1.25, r * 0.7, col.body, dark, 2.4);
  c.fillStyle = shade(col.body, -0.12);
  c.beginPath(); c.ellipse(0, r * 0.2, r * 1.1, r * 0.32, 0, 0, TAU); c.fill();
  ell(c, r * 0.1, -r * 0.62, r * 0.3, r * 0.24, col.body, dark, 1.8);
  c.strokeStyle = dark; c.lineWidth = 2.2; c.beginPath(); c.moveTo(r * 0.1, -r * 0.86); c.lineTo(r * 0.1, -r * 1.15); c.stroke();
  for (let i = 0; i < 3; i++) {
    ell(c, -r * 0.45 + i * r * 0.42, -r * 0.02, r * 0.14, r * 0.14, '#8fe8ff', dark, 1.4);
    ell(c, -r * 0.45 + i * r * 0.42, -r * 0.05, r * 0.06, r * 0.06, '#ffffff', null);
  }
  c.save(); c.translate(-r * 1.2, 0);
  const spin = time * 8;
  c.rotate(spin);
  for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); path(c, [[0, 0], [r * 0.1, -r * 0.34], [r * 0.28, 0]], col.fin, dark, 1.4); }
  c.restore();
  // 探照灯
  c.save(); c.globalAlpha = 0.16; path(c, [[r * 1.2, -r * 0.2], [r * 2.6, -r * 0.9], [r * 2.6, r * 0.7], [r * 1.2, r * 0.2]], '#fff6c0', null); c.restore();
  c.restore();
}

function ray(c, cr, time) {
  const r = cr.r, col = cr.spec.color, dark = shade(col.body, -0.4);
  const flap = Math.sin(time * 2.2 + cr.phase);
  c.save();
  c.strokeStyle = dark; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-r * 0.5, 0); c.quadraticCurveTo(-r * 1.2, flap * r * 0.1, -r * 1.7, -flap * r * 0.15); c.stroke();
  const up = r * (0.95 + flap * 0.35), dn = r * (0.95 - flap * 0.35);
  c.beginPath();
  c.moveTo(r * 0.7, 0);
  c.quadraticCurveTo(r * 0.3, -up * 0.5, -r * 0.1, -up);
  c.quadraticCurveTo(-r * 0.25, -up * 0.4, -r * 0.55, 0);
  c.quadraticCurveTo(-r * 0.25, dn * 0.4, -r * 0.1, dn);
  c.quadraticCurveTo(r * 0.3, dn * 0.5, r * 0.7, 0);
  c.closePath();
  const g = c.createLinearGradient(0, -up, 0, dn);
  g.addColorStop(0, shade(col.body, 0.12)); g.addColorStop(0.5, col.body); g.addColorStop(1, col.belly);
  c.fillStyle = g; c.fill(); c.strokeStyle = dark; c.lineWidth = 2.4; c.stroke();
  path(c, [[r * 0.6, -r * 0.08], [r * 0.92, -r * 0.2], [r * 0.7, -r * 0.02]]); fillStroke(c, col.fin, dark, 1.4);
  path(c, [[r * 0.6, r * 0.08], [r * 0.92, r * 0.2], [r * 0.7, r * 0.02]]); fillStroke(c, col.fin, dark, 1.4);
  c.fillStyle = rgba(col.accent, 0.5);
  for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(r * 0.1 - i * r * 0.12, -r * 0.1 + (i % 2) * r * 0.2, r * 0.045, 0, TAU); c.fill(); }
  eye(c, r * 0.5, -r * 0.1, r * 0.07, 1);
  c.restore();
}

function orca(c, cr, time) {
  mammal(c, cr, time, 'dolphin');
  const r = cr.r;
  c.save();
  c.fillStyle = '#f4f7fa';
  c.beginPath(); c.ellipse(r * 0.55, -r * 0.2, r * 0.16, r * 0.07, -0.2, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(-r * 0.25, r * 0.22, r * 0.36, r * 0.1, 0.1, 0, TAU); c.fill();
  c.restore();
}

function plankton(c, cr, time) {
  const r = cr.r;
  c.save();
  c.globalAlpha = 0.45 + Math.sin(time * 2 + cr.phase) * 0.2;
  ell(c, 0, 0, r, r * 0.8, cr.spec.color.body, null);
  c.globalAlpha = 1;
  c.restore();
}

// —— 生物入口 ——
export function drawCreature(c, cr, time) {
  if (!cr.alive) return;
  const spec = cr.spec;
  c.save();
  c.translate(cr.x, cr.y);
  c.scale(cr.dir, 1);
  const tilt = spec.behavior === 'fly' ? 0 : Math.max(-0.4, Math.min(0.4, cr.vy / 400));
  c.rotate(tilt);
  if (spec.glow && spec.kind !== 'shark' && spec.kind !== 'leviathan') {
    const gl = c.createRadialGradient(0, 0, 1, 0, 0, cr.r * 2.4);
    gl.addColorStop(0, rgba(spec.color.accent, 0.35)); gl.addColorStop(1, rgba(spec.color.accent, 0));
    c.fillStyle = gl; c.beginPath(); c.arc(0, 0, cr.r * 2.4, 0, TAU); c.fill();
  }
  switch (spec.kind) {
    case 'shark':
      shark(c, {
        r: cr.r, phase: cr.phase + time, speed: Math.abs(cr.vx),
        mouth: cr.aggro > 0 ? 0.5 : 0, colors: spec.color,
        stripes: cr.key === 'tiger', spots: cr.key === 'whaleshark',
        glow: spec.glow,
      });
      break;
    case 'hammer':
      shark(c, {
        r: cr.r, phase: cr.phase + time, speed: Math.abs(cr.vx),
        mouth: cr.aggro > 0 ? 0.6 : 0, colors: spec.color, hammer: true,
        glow: spec.glow,
      });
      break;
    case 'leviathan':
      shark(c, {
        r: cr.r, phase: cr.phase + time, speed: Math.abs(cr.vx),
        mouth: 0.55, colors: spec.color, glow: true, leviathan: true,
      });
      break;
    case 'whaleshark':
      shark(c, { r: cr.r, phase: cr.phase + time, speed: Math.abs(cr.vx), colors: spec.color, spots: true });
      break;
    case 'fish': fish(c, cr, time); break;
    case 'eel': eel(c, cr, time); break;
    case 'jelly': jelly(c, cr, time); break;
    case 'puffer': puffer(c, cr, time); break;
    case 'turtle': turtle(c, cr, time); break;
    case 'crab': crab(c, cr, time); break;
    case 'seahorse': seahorse(c, cr, time); break;
    case 'octopus': octopus(c, cr, time); break;
    case 'squid': squid(c, cr, time); break;
    case 'dolphin': mammal(c, cr, time, 'dolphin'); break;
    case 'seal': mammal(c, cr, time, 'seal'); break;
    case 'whale': mammal(c, cr, time, 'whale'); break;
    case 'sword': sword(c, cr, time); break;
    case 'angler': angler(c, cr, time); break;
    case 'gull': gull(c, cr, time); break;
    case 'diver': diver(c, cr, time); break;
    case 'sub': sub(c, cr, time); break;
    case 'plankton': plankton(c, cr, time); break;
    case 'ray': ray(c, cr, time); break;
    case 'orca': orca(c, cr, time); break;
    default: fish(c, cr, time);
  }
  c.restore();

  // 进食标记：能吞下的猎物头顶一个脉冲点
  if (showEdible) {
    const p = showEdible;
    if (cr.mass <= p.mass * edibleMargin && spec.kind !== 'plankton' && !cr.inflated && cr.mass > p.mass * 0.04) {
      c.save(); c.globalAlpha = 0.5 + Math.sin(time * 4 + cr.phase) * 0.25;
      c.fillStyle = '#8ff7ff';
      c.beginPath(); c.arc(cr.x, cr.y - cr.r - 12, 3, 0, TAU); c.fill(); c.restore();
    }
  }
  if (cr.boss) {
    c.save(); c.globalAlpha = 0.25;
    ell(c, cr.x, cr.y, cr.r * 1.2, cr.r * 0.9, spec.color.accent, null);
    c.restore();
  }
}

export function drawPlayer(c, p, time, opts = {}) {
  const colors = opts.colors;
  c.save();
  c.translate(p.x, p.y);
  c.scale(p.dir, 1);
  c.rotate(p.ang);
  if (p.invuln > 0 && Math.floor(p.invuln * 16) % 2) c.globalAlpha = 0.55;
  if (p.boosting) {
    c.save();
    c.globalAlpha = 0.22;
    ell(c, -p.r * 1.2, 0, p.r * 1.1, p.r * 0.5, opts.glowColor ?? '#7ff0ff', null);
    c.restore();
  }
  shark(c, {
    r: p.r, phase: time * 1.6, speed: Math.hypot(p.vx, p.vy),
    mouth: p.biteT > 0 ? 1 : 0,
    colors, stripes: p.tier === 2, glow: p.tier >= 5,
    leviathan: p.tier >= 5, tier: p.tier,
  });
  c.restore();
  if (p.hurtFlash > 0) {
    c.save(); c.globalAlpha = Math.min(0.5, p.hurtFlash);
    c.fillStyle = '#ff5a5a';
    c.beginPath(); c.arc(p.x, p.y, p.r * 1.15, 0, TAU); c.fill(); c.restore();
  }
}

let showEdible = null, edibleMargin = 0.85;
export function setEdibleHint(player, margin = 0.85) { showEdible = player; edibleMargin = margin; }

export function drawMine(c, h, time) {
  if (!h.alive) return;
  c.save(); c.translate(h.x, h.y);
  c.rotate(time * 0.3 + h.phase);
  c.strokeStyle = '#101826'; c.lineWidth = 2.4;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    c.beginPath(); c.moveTo(Math.cos(a) * h.r * 0.8, Math.sin(a) * h.r * 0.8); c.lineTo(Math.cos(a) * h.r * 1.4, Math.sin(a) * h.r * 1.4); c.stroke();
  }
  ell(c, 0, 0, h.r * 0.95, h.r * 0.95, '#3b4a3a', '#101826', 2.4);
  ell(c, -h.r * 0.22, -h.r * 0.24, h.r * 0.28, h.r * 0.28, '#6f8a62', null);
  c.restore();
}
export function drawChest(c, ch, time) {
  c.save(); c.translate(ch.x, ch.y);
  const bob = Math.sin(time * 2 + ch.x) * 2;
  if (!ch.opened) {
    c.save(); c.globalAlpha = 0.3; ell(c, 0, 0, 34, 30, '#ffd166', null); c.restore();
    c.save(); c.translate(0, bob);
    c.fillStyle = '#8a5a2a'; c.strokeStyle = '#2a1a0a'; c.lineWidth = 2.4;
    c.fillRect(-20, -10, 40, 26); c.strokeRect(-20, -10, 40, 26);
    c.fillStyle = '#c98a3a'; c.beginPath(); c.moveTo(-22, -10); c.quadraticCurveTo(0, -30, 22, -10); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#ffd166'; c.fillRect(-5, -4, 10, 10); c.strokeRect(-5, -4, 10, 10);
    c.restore();
  } else {
    c.save(); c.globalAlpha = 0.5;
    c.fillStyle = '#6a4a2a'; c.strokeStyle = '#2a1a0a'; c.lineWidth = 2;
    c.fillRect(-20, 4, 40, 14); c.strokeRect(-20, 4, 40, 14);
    c.beginPath(); c.moveTo(-22, 4); c.lineTo(-26, -14); c.lineTo(26, -14); c.lineTo(22, 4); c.fill(); c.stroke();
    c.restore();
  }
  c.restore();
}
export function drawProjectile(c, b) {
  c.save(); c.translate(b.x, b.y);
  c.rotate(Math.atan2(b.vy, b.vx));
  if (b.kind === 'torpedo') {
    ell(c, 0, 0, 13, 6, '#7f8c99', '#101826', 1.6);
    path(c, [[-12, 0], [-20, -5], [-20, 5]], '#c96a44', '#101826', 1.2);
    c.fillStyle = '#ffd166'; c.beginPath(); c.arc(10, 0, 2.4, 0, TAU); c.fill();
  } else {
    c.strokeStyle = '#e8f4ff'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-14, 0); c.lineTo(12, 0); c.stroke();
    path(c, [[12, 0], [22, -4], [22, 4]], '#e8f4ff', null);
    c.strokeStyle = '#ff7a59'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-4, 0); c.lineTo(-10, 6); c.stroke();
  }
  c.restore();
}
export function drawItem(c, it) {
  c.save(); c.translate(it.x, it.y);
  const bob = Math.sin(it.life * 6) * 2;
  if (it.kind === 'pearl') {
    c.save(); c.globalAlpha = 0.35; ell(c, 0, bob, 16, 16, '#e8f6ff', null); c.restore();
    ell(c, 0, bob, 7, 7, '#f4fbff', '#9fc4d8', 1.4);
  } else {
    ell(c, 0, bob, 9, 9, '#ffd166', '#8a5a1a', 1.8);
    ell(c, -2, bob - 2, 3.2, 3.2, '#fff2b8', null);
  }
  c.restore();
}
export function drawAnemone(c, h, time) {
  c.save(); c.translate(h.x, h.y);
  ell(c, 0, 0, h.r, h.r * 0.5, '#d86a9a', '#6a2a44', 1.6);
  c.strokeStyle = '#ff9ec8'; c.lineWidth = 2;
  for (let i = -3; i <= 3; i++) {
    const sway = Math.sin(time * 2 + i + h.phase) * 4;
    c.beginPath(); c.moveTo(i * h.r * 0.22, -2); c.quadraticCurveTo(i * h.r * 0.3 + sway, -h.r * 0.9, i * h.r * 0.34 + sway * 1.4, -h.r * 1.25); c.stroke();
  }
  c.restore();
}

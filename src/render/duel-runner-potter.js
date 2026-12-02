import { W, clamp, lerp } from '../sim/systems/duel-common.js';
import { surfRings, kilnReach } from '../sim/systems/duel-runner-potter.js';

const tau = 2 * Math.PI;
const point = (angle, radius) => [Math.cos(angle) * radius, Math.sin(angle) * radius];

function stroke(c, points, color, width = 2) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}

function fill(c, points, color) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function arc(c, x, y, r, start, end, color, width) {
  c.beginPath();
  c.arc(x, y, Math.max(.1, r), start, end);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function flag(c, s, a) {
  c.save();
  c.translate(a.flag.x, a.flag.y);
  const sway = Math.sin(s.time * 8) * 3;
  stroke(c, [[0, 8], [0, -30]], '#152c39', 4);
  stroke(c, [[0, 4], [0, -32]], '#fce2ab', 2);
  c.beginPath();
  c.moveTo(1, -31);
  c.bezierCurveTo(12, -38 + sway, 19, -23 - sway, 30, -30 + sway);
  c.lineTo(23, -21 + sway);
  c.lineTo(29, -15 + sway);
  c.bezierCurveTo(17, -12 - sway, 11, -26 + sway, 1, -20);
  c.closePath();
  c.fillStyle = '#e98960'; c.fill(); c.strokeStyle = '#fff2c4'; c.lineWidth = 1.4; c.stroke();
  stroke(c, [[2, 0], [7, 2], [3, 6], [-2, 3], [2, 0]], '#b4ffe5', 2.8);
  if (!a.leg) {
    const spin = s.time * .7;
    for (let i = 0; i < 3; i++) {
      const start = spin + i * tau / 3;
      arc(c, 0, 0, 19, start, start + 1.24, '#26494c', 4.8);
      arc(c, 0, 0, 19, start, start + 1.24, '#d7ffdb', 2.4);
    }
  }
  c.restore();
}

function drawRelay(c, s, a) {
  const nodes = [a.origin, a.flag, a.end], time = s.time;
  for (let i = a.leg; i < 2; i++) {
    const from = nodes[i], to = nodes[i + 1];
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const length = Math.hypot(to.y - from.y, to.x - from.x);
    c.save(); c.translate(from.x, from.y); c.rotate(angle);
    const active = i === a.leg;
    stroke(c, [[0, 0], [length, 0]], active ? '#a36a4354' : '#8b755328', active ? 40 : 33);
    c.setLineDash(active ? [12, 8] : [3, 11]);
    c.lineDashOffset = -(time * 33) % 20;
    for (const side of [-1, 1]) {
      const rail = [[0, side * 18], [length, side * 18]];
      stroke(c, rail, active ? '#39474bcb' : '#37444899', 4.2);
      stroke(c, rail, active ? '#ffe7aff5' : '#ead8a6bd', 1.9);
    }
    c.setLineDash([]);
    for (let x = 22 + (time * (active ? 90 : 35)) % 53; x < length - 8; x += 53) {
      const chevron = [[x - 8, -5], [x, 0], [x - 8, 5]];
      stroke(c, chevron, '#283d48c7', 4.3);
      stroke(c, chevron, active ? '#fff0c1' : '#e3d4aa', 2.1);
    }
    if (active && s.step === 'relayRun') {
      const head = Math.hypot(s.b.x - from.x, s.b.y - from.y);
      const back = Math.max(0, head - 108);
      const wash = c.createLinearGradient(back - 1, 0, head + 1, 0);
      wash.addColorStop(0, '#66d9dc00'); wash.addColorStop(1, '#adffddc9');
      fill(c, [[back, -5], [head - 9, -16], [head, 0], [head - 10, 16], [back + 13, 10], [head - 29, 0]], wash);
    }
    c.restore();
  }
  flag(c, s, a);
}

function drawSurge(c, s, a) {
  const tell = s.step === 'surgeTell', u = clamp(s.age / s.span, 0, 1);
  const start = a.gap + a.halfGap, end = a.gap + tau - a.halfGap;
  c.save(); c.translate(a.center.x, a.center.y);
  const circles = tell ? [50 + 22 * (1 - u), 100 + 9 * (1 - u)] : surfRings(a, s.age);
  const mark = c.createRadialGradient(0, 0, 2, 0, 0, 36);
  mark.addColorStop(0, '#143743bd'); mark.addColorStop(1, '#89ffed22');
  c.fillStyle = mark; c.beginPath(); c.arc(0, 0, 30, 0, tau); c.fill();
  for (let i = 0; i < 3; i++) {
    const spin = s.time * 1.55 + i * tau / 3;
    arc(c, 0, 0, 23 - i * 4, spin, spin + .99, '#b1ffe0', 1.7);
  }
  const far = tell ? 135 : Math.min(380, Math.max(...circles) + 18);
  for (const side of [-1, 1]) {
    const angle = a.gap + side * a.halfGap;
    c.setLineDash([4, 9]); stroke(c, [point(angle, 31), point(angle, far)], '#b8ffca9c', 1.3); c.setLineDash([]);
  }
  for (const r of circles) {
    if (tell) c.setLineDash([9, 8]);
    else arc(c, 0, 0, r, start, end, '#2e8b9891', 21);
    arc(c, 0, 0, r, start, end, tell ? '#ffd59dc4' : '#b1f8ea', tell ? 2 : 4.2);
    c.setLineDash([]);
    if (tell) continue;
    // Comb crests curl inward and leave the escape sector visibly open.
    const count = Math.max(4, Math.ceil(r * (end - start) / 29));
    for (let i = 0; i < count; i++) {
      const ang = lerp(start, end, (i + .5) / count);
      c.save(); c.rotate(ang); c.translate(r, 0);
      const height = 6 + 4 * Math.sin(s.time * 8 + i * 1.7);
      c.beginPath(); c.moveTo(-8, -7); c.quadraticCurveTo(height, 0, 1, 10); c.quadraticCurveTo(height + 7, -2, -8, -7);
      c.fillStyle = '#eafff4d6'; c.fill(); c.restore();
    }
  }
  c.restore();
}

function urn(c, time, cracked) {
  const glaze = c.createLinearGradient(-12, 0, 13, 0);
  glaze.addColorStop(0, '#547399'); glaze.addColorStop(.35, '#cde4e1');
  glaze.addColorStop(.57, '#fff7df'); glaze.addColorStop(1, '#699bb8');
  c.beginPath(); c.moveTo(-7, -12); c.bezierCurveTo(-4, -5, -20, 1, -12, 12);
  c.quadraticCurveTo(0, 22, 12, 12); c.bezierCurveTo(20, 1, 4, -5, 7, -12); c.closePath();
  c.fillStyle = glaze; c.fill(); c.strokeStyle = '#263859'; c.lineWidth = 2.2; c.stroke();
  for (const y of [-12, -9, 13]) stroke(c, [[-7, y], [0, y + 1.3], [7, y]], '#375583', 2);
  for (let i = -1; i <= 1; i++) {
    c.beginPath(); c.ellipse(i * 7, 4, 3.4, 1.9, i * .35, 0, tau);
    c.strokeStyle = '#416798'; c.lineWidth = 1.4; c.stroke();
  }
  if (cracked) {
    const crack = [[0,-11],[-3,-4],[2,0],[-2,6],[3,11],[1,15]];
    stroke(c, crack, '#7b522b', 3.8); stroke(c, crack, '#ffedab', 1.9);
    for (const side of [-1,1]) stroke(c, [[side*26,-4],[side*20,1],[side*26,6]], '#ffe697', 2);
    arc(c, 0, 1, 21, time * 2, time * 2 + 1.1, '#fff0b9', 1.8);
  }
}

function drawJars(c, s, a) {
  a.jars.forEach((jar, i) => {
    const cracked = i === a.cracked;
    const since = s.step === 'jarBurst' ? s.age - jar.at : -1;
    c.save(); c.translate(jar.x, jar.y);
    if (!jar.fired) {
      const charge = s.step === 'jarTell' ? clamp(s.age / s.span, 0, 1) : 1;
      c.setLineDash([7, 7]); arc(c, 0, 0, a.radius, 0, tau, '#d7dafa9c', 1.5); c.setLineDash([]);
      arc(c, 0, 0, a.radius, -Math.PI/2, -Math.PI/2 + charge * tau / (1 + i * .24), cracked ? '#ffe5a2' : '#d7ddff', 2.5);
      c.translate(0, (1 - charge) * -22 + Math.sin(s.time * 5 + i) * 2);
      urn(c, s.time, cracked);
    } else if (since >= 0 && since < .48) {
      const u = since / .48;
      c.globalAlpha = 1 - u;
      arc(c, 0, 0, a.radius * (.90 + u * .10), 0, tau, '#e4f8ff', 3 - 1.6*u);
      for (let j = 0; j < 12; j++) {
        const theta = j * tau / 12 + i * .37, rr = (12 + (j % 3) * 4) + u * a.radius * .78;
        c.save(); c.rotate(theta); c.translate(rr, 0); c.rotate(u * 2 + j);
        fill(c, [[-8, -3], [6, -4], [9, 2], [-3, 5]], j % 3 ? '#deede8' : '#8db4d9');
        stroke(c, [[-6,-2], [2,0], [6,-2]], '#4b6996', 1.4);
        c.restore();
      }
    }
    c.restore();
  });
}

function drawGlaze(c, s, a) {
  const live = s.step === 'glazeSweep', left = a.dir > 0;
  const source = left ? 0 : W, limit = live ? source + a.front * a.dir : W - source;
  const top = a.y - a.half, bottom = a.y + a.half;
  const points = [];
  for (let y = top; y <= bottom; y += 2) {
    const end = kilnReach(s, a, y);
    points.push([left ? Math.min(limit, end) : Math.max(limit, end), y]);
  }
  const kiln = c.createLinearGradient(source, 0, W - source, 0);
  kiln.addColorStop(0, live ? '#ff9b57a1' : '#fb9d583d');
  kiln.addColorStop(.6, live ? '#ffcc7d72' : '#f4ac6040');
  kiln.addColorStop(1, live ? '#ffb88056' : '#eab3912c');
  fill(c, [[source, top], ...points, [source, bottom]], kiln);
  const fullEdge = [];
  for (let y = top; y <= bottom; y += 2) fullEdge.push([kilnReach(s, a, y), y]);
  fill(c, [[W - source, top], ...fullEdge, [W - source, bottom]], '#90eedc22');
  // At a broken wall there is no reflected edge or invented shelter.
  for (let i = 1; i < fullEdge.length; i++) {
    const prev = fullEdge[i-1], next = fullEdge[i];
    if (prev[0] !== W - source && next[0] !== W - source) stroke(c, [prev,next], '#baefde', 1.8);
  }
  if (!live) c.setLineDash([8, 10]);
  for (const y of [top, bottom]) stroke(c, [[source, y], [kilnReach(s, a, y), y]], live ? '#ffd399c4' : '#ffd59c', 1.6);
  c.setLineDash([]);
  for (let i = 0; i < 25; i++) {
    const x = source + a.dir * ((i * 73 + s.time * (live ? 275 : 65)) % W);
    const y = a.y + a.half * .91 * Math.sin(i * 39.2 + s.time * .8);
    const end = kilnReach(s, a, y);
    if ((x - end) * a.dir > -10 || (x - limit) * a.dir > 0) continue;
    stroke(c, [[x - 9*a.dir, y + 1], [x, y], [x + 3*a.dir, y-1]], live ? '#fff0bdcc':'#ffe6a989', live ? 2.3 : 1);
  }
  c.save(); c.translate(source, a.y); c.scale(a.dir, 1);
  fill(c, [[0,-29], [19,-22], [26,-10], [26,10], [19,22], [0,29]], '#42587c');
  stroke(c, [[0,-25], [17,-19], [22,-8], [22,8], [17,19], [0,25]], '#e9dcba', 2.6);
  c.beginPath(); c.ellipse(18, 0, 4, 14, 0, 0, tau); c.fillStyle = live ? '#fff2c0' : '#ffad73'; c.fill();
  c.restore();
}

export function drawRunnerPotter(c, s) {
  if (!s.runnerPotter) return;
  c.save();
  switch (s.step) {
    case 'relayTell': case 'relayRun': drawRelay(c, s, s.runnerPotter); break;
    case 'surgeTell': case 'surgeWave': drawSurge(c, s, s.runnerPotter); break;
    case 'jarTell': case 'jarBurst': drawJars(c, s, s.runnerPotter); break;
    case 'glazeTell': case 'glazeSweep': drawGlaze(c, s, s.runnerPotter); break;
  }
  c.restore();
}

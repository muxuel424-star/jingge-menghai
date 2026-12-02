import { chargingContact, chargeStopped } from './duel-contact.js';
import { W, H, nearProp, barrierEdge, clamp, dist, lerp, segment, plates, stage, say, sound, spark, hurt, opening } from './duel-common.js';

const tau = 2 * Math.PI;
const progress = s => clamp(s.age / s.span, 0, 1);
const smooth = u => u * u * (3 - 2 * u);
const copy = p => ({ x: p.x, y: p.y });

function startRelay(s) {
  const origin = copy(s.b);
  const direction = origin.x >= W / 2 ? -1 : 1;
  const flag = {
    x: clamp(s.p.x - direction * 90, 180, W - 180),
    y: clamp(s.p.y + (s.p.y < H / 2 ? -75 : 75), 66, H - 66)
  };
  // The second leg passes through the position the player occupied at the whistle.
  const heading = dist(s.p, flag) > 1 ? Math.atan2(s.p.y - flag.y, s.p.x - flag.x) : direction > 0 ? 0 : Math.PI;
  const dx = Math.cos(heading), dy = Math.sin(heading);
  const rayX = Math.abs(dx) < .001 ? Infinity : ((dx > 0 ? W - 24 : 24) - flag.x) / dx;
  const rayY = Math.abs(dy) < .001 ? Infinity : ((dy > 0 ? H - 24 : 24) - flag.y) / dy;
  const reach = Math.min(600, rayX, rayY);
  const end = { x: flag.x + dx * reach, y: flag.y + dy * reach };
  s.runnerPotter = { origin, flag, end, leg: 0, hit: false };
  s.b.dir = flag.x > origin.x ? 1 : -1;
  stage(s, 'relayTell', 1.38);
  sound(s, 'whistle');
  say(s, '折旗接力 · 咬断浮旗，或横切出折线');
}

function relay(s, a, bite) {
  if (bite && a.leg === 0 && nearProp(s,a.flag,49)) {
    spark(s, 'break', a.flag.x, a.flag.y, '#a4ffe1');
    opening(s, '浮旗断索，冲锋失去落点', 8, 1.55,true);
    return;
  }
  const points = [a.origin, a.flag, a.end];
  const from = points[a.leg], to = points[a.leg + 1];
  if (s.step === 'relayTell') {
    if (s.age >= s.span) {
      stage(s, 'relayRun', clamp(dist(from, to) / (670 + s.phase * 45), .32, .94));
      sound(s, 'rush');
    }
    return;
  }
  const previous = copy(s.b), u = smooth(progress(s));
  s.b.x = lerp(from.x, to.x, u);
  s.b.y = lerp(from.y, to.y, u);
  if(chargeStopped(s,previous))return;
  if (!a.hit && chargingContact(s, previous)) {
    a.hit = true;
    hurt(s, 19);
  }
  if (u < 1) return;
  if (a.leg === 0) {
    a.leg = 1;
    s.b.dir = a.end.x > a.flag.x ? 1 : -1;
    spark(s, 'impact', to.x, to.y, '#c4ffde');
    stage(s, 'relayTell', .46);
    sound(s, 'whistle');
  } else {
    s.b.weak = .68;
    stage(s, 'rest', .80);
  }
}

function startSurge(s) {
  const origin = copy(s.b);
  const dx = origin.x - s.p.x, dy = origin.y - s.p.y, len = Math.hypot(dx, dy);
  const center = { x: clamp(s.p.x + (len > 1 ? dx / len : 1) * 96, 54, W - 54),
    y: clamp(s.p.y + (len > 1 ? dy / len : 0) * 96, 50, H - 50) };
  const towardsPlayer = Math.atan2(s.p.y - center.y, s.p.x - center.x);
  // Pick the side with more open water so the break in the surf never points into a corner.
  const side = (W / 2 - center.x) * -Math.sin(towardsPlayer) + (H / 2 - center.y) * Math.cos(towardsPlayer);
  const gap = towardsPlayer + (side >= 0 ? 1 : -1) * Math.PI / 2;
  s.runnerPotter = { origin, center, gap, halfGap: .62, speed: 266 + 20 * s.phase,
    echo: s.phase >= 2 ? .66 : 0, hits: [false, false] };
  s.b.dir = center.x > origin.x ? 1 : -1;
  stage(s, 'surgeTell', 1.26);
  sound(s, 'whistle');
  say(s, '拍岸回潮 · 游进浪缺，或贴近漩眼');
}

export function surfRings(a, age) {
  const first = age * a.speed + 23;
  return a.echo && age >= a.echo ? [first, (age - a.echo) * a.speed + 23] : [first];
}

function surge(s, a, dt) {
  if (s.step === 'surgeTell') {
    const u = smooth(progress(s));
    s.b.x = lerp(a.origin.x, a.center.x, u);
    s.b.y = lerp(a.origin.y, a.center.y, u) - 56 * Math.sin(Math.PI * u);
    if (s.age >= s.span) {
      s.b.x = a.center.x;
      s.b.y = a.center.y;
      stage(s, 'surgeWave', 1.5 + a.echo);
      sound(s, 'rush');
      spark(s, 'impact', a.center.x, a.center.y, '#c9fff4');
    }
    return;
  }
  const delta = Math.atan2(s.p.y - a.center.y, s.p.x - a.center.x) - a.gap;
  const outsideGap = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) > a.halfGap;
  const distance = dist(s.p, a.center);
  for (const [i, radius] of surfRings(a, s.age).entries()) {
    if (!a.hits[i] && outsideGap && distance > 30 && distance >= radius - a.speed * dt - 12 && distance <= radius + 12) {
      a.hits[i] = true;
      hurt(s, i ? 12 : 18);
    }
  }
  if (s.age >= s.span) {
    s.b.weak = .85;
    stage(s, 'rest', .95);
  }
}

function startJars(s) {
  const center = { x: clamp(s.p.x, 122, W - 122), y: clamp(s.p.y, 100, H - 100) };
  const angle = Math.atan2(s.b.y - center.y, s.b.x - center.x) + Math.PI / 5;
  const jars = Array.from({ length: 3 }, (_, i) => {
    const heading = angle + i * tau / 3;
    return { x: center.x + 68 * Math.cos(heading), y: center.y + 62 * Math.sin(heading), at: i * .42, fired: false };
  });
  s.runnerPotter = { jars, cracked: (s.turn || 0) % 3, radius: 86 + s.phase * 5 };
  stage(s, 'jarTell', 1.42);
  sound(s, 'ceramic');
  say(s, '三足裂釉盏 · 咬碎金缝盏，或游出瓷爆圈');
}

function jars(s, a, bite) {
  const cracked = a.jars[a.cracked];
  if (bite && !cracked.fired && nearProp(s,cracked,48)) {
    for (const jar of a.jars) spark(s, 'chips', jar.x, jar.y, '#b7edff');
    opening(s, '裂釉走漏窑气，三盏同时熄灭', 8, 1.6,true);
    return;
  }
  if (s.step === 'jarTell') {
    if (s.age >= s.span) stage(s, 'jarBurst', 1.25);
    else return;
  }
  for (const jar of a.jars) {
    if (!jar.fired && s.age >= jar.at) {
      jar.fired = true;
      spark(s, 'chips', jar.x, jar.y, '#c2ebfe');
      sound(s, 'chip');
      if (dist(s.p, jar) < a.radius) hurt(s, 16);
    }
  }
  if (s.age >= s.span) stage(s, 'rest', .74);
}

function potterAim(s, targetX) {
  s.b.x = 480 + Math.sin(s.time * .58) * 90;
  s.b.y = 261 + Math.sin(s.time * .93) * 23;
  s.b.dir = targetX > s.b.x ? 1 : -1;
}

// Horizontal rays from the kiln mouth stop where they first meet intact porcelain.
export function kilnReach(s, a, y) {
  let edge = barrierEdge(s,y,a.dir);
  plates.forEach((plate, i) => {
    const uy = (y - plate.y) / plate.ry;
    if (!s.plateHp[i] || Math.abs(uy) >= 1) return;
    const lip = plate.x - a.dir * plate.rx * Math.sqrt(1 - uy * uy);
    edge = a.dir > 0 ? Math.min(edge, lip) : Math.max(edge, lip);
  });
  return edge;
}

function startGlaze(s) {
  const intact = plates.filter((plate, i) => s.plateHp[i] > 0);
  const nearest = intact.reduce((best, plate) => Math.abs(plate.y - s.p.y) < Math.abs(best.y - s.p.y) ? plate : best, intact[0] || s.p);
  const y = clamp(s.p.y + clamp(nearest.y - s.p.y, -37, 37), 70, H - 70);
  s.runnerPotter = { dir: s.p.x > W / 2 ? -1 : 1, y, half: 58 + s.phase * 4,
    front: 0, sheltered: 0, hit: false };
  stage(s, 'glazeTell', 1.28);
  sound(s, 'ceramic');
  say(s, '横窑照壁 · 藏进瓷盘冷影，或游出火带');
}

function glaze(s, a, dt) {
  if (s.step === 'glazeTell') {
    if (s.age >= s.span) {
      stage(s, 'glazeSweep', 1.6);
      sound(s, 'slice');
    }
    return;
  }
  a.front = W * clamp(s.age / .76, 0, 1);
  const along = a.dir > 0 ? s.p.x : W - s.p.x;
  if (Math.abs(s.p.y - a.y) <= a.half && along <= a.front) {
    if ((s.p.x - kilnReach(s, a, s.p.y)) * a.dir > 0) {
      a.sheltered += dt;
    } else if (!a.hit) {
      a.hit = true;
      hurt(s, 21);
    }
  }
  if (s.age >= s.span) {
    if (a.sheltered >= .55 && !a.hit) opening(s, '窑火被瓷壁折回，炉口露出破绽', 7, 1.45);
    else stage(s, 'rest', .88);
  }
}

export function startRunnerPotter(s, slot) {
  if ((s.id !== 0 && s.id !== 1) || (slot !== 1 && slot !== 2)) return false;
  if (s.id === 0) (slot === 1 ? startRelay : startSurge)(s);
  else (slot === 1 ? startJars : startGlaze)(s);
  return true;
}

export function tickRunnerPotter(s, dt, { bite = false } = {}) {
  const a = s.runnerPotter;
  if (!a) return false;
  switch (s.step) {
    case 'relayTell': case 'relayRun': relay(s, a, bite); break;
    case 'surgeTell': case 'surgeWave': surge(s, a, dt); break;
    case 'jarTell': case 'jarBurst':
      potterAim(s, a.jars[a.cracked].x);
      jars(s, a, bite); break;
    case 'glazeTell': case 'glazeSweep':
      potterAim(s, a.dir > 0 ? 0 : W);
      glaze(s, a, dt); break;
    default: return false;
  }
  return true;
}

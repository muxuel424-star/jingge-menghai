// Coordinates below are measured on the 960 x 540 composition of each painting.
const tau = Math.PI * 2;
const patches = new WeakMap();

// Leave a collar of the original water around each moving detail. The feather
// falls within that collar; the painted subject itself is fully opaque.
function waterDetail(image, area) {
  if (!image) return null;
  let cache = patches.get(image);
  if (!cache) {
    cache = new Map();
    patches.set(image, cache);
  }
  if (cache.has(area)) return cache.get(area);
  const [x, y, w, h] = area;
  const sourceW = image.naturalWidth || image.width, sourceH = image.naturalHeight || image.height;
  if (!sourceW || !sourceH) return null;
  const left = Math.round(x * sourceW / 960), top = Math.round(y * sourceH / 540);
  const patch = document.createElement('canvas');
  patch.width = Math.round((x + w) * sourceW / 960) - left;
  patch.height = Math.round((y + h) * sourceH / 540) - top;
  const ctx = patch.getContext('2d');
  ctx.drawImage(image, left, top, patch.width, patch.height, 0, 0, patch.width, patch.height);
  ctx.globalCompositeOperation = 'destination-in';
  for (const horizontal of [true, false]) {
    const fade = ctx.createLinearGradient(0, 0, horizontal ? patch.width : 0, horizontal ? 0 : patch.height);
    fade.addColorStop(0, 'transparent');
    fade.addColorStop(.14, '#fff');
    fade.addColorStop(.86, '#fff');
    fade.addColorStop(1, 'transparent');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, patch.width, patch.height);
  }
  cache.set(area, patch);
  return patch;
}

const medusae = [
  {area:[193,120,104,86], x:252, y:155, size:1, phase:.18},
  {area:[678,301,98,75], x:736, y:330, size:.85, phase:.89},
  {area:[277,464,72,58], x:323, y:487, size:.66, phase:.46},
  {area:[299,93,52,46], x:329, y:113, size:.42, phase:.68},
];

function jellyfish(c, animal, t, image) {
  const {area, x, y, size, phase} = animal;
  const stamp = waterDetail(image, area);
  const u = (t * (.255 + phase * .045) + phase) % 1;
  // A medusa gives one short squeeze, then slowly opens its bell again.
  const squeeze = u < .34 ? Math.sin(u / .34 * Math.PI / 2) ** 2 : Math.cos((u - .34) / .66 * Math.PI / 2) ** 2;
  c.save();
  if (stamp) {
    c.translate(x + size * (squeeze * 2 + Math.sin(t * .69 + phase * 9)), y - size * squeeze * 3);
    c.scale(1.025 - squeeze * .10, .975 + squeeze * .075);
    c.translate(-x, -y);
    c.drawImage(stamp, ...area);
  }
  c.translate(x, y);
  c.scale(size, size);
  c.rotate(.27);
  c.globalAlpha *= .32 + squeeze * .52;
  c.strokeStyle = '#f9d4ff';
  c.lineWidth = 1.15;
  c.beginPath();
  c.moveTo(-19, -3);
  c.bezierCurveTo(-14, -12, -6, -16, 2, -15);
  c.stroke();
  c.fillStyle = '#ffc5ff';
  for (let i = 0; i < 3; i++) {
    const u = (t * .39 + i * .32 + phase) % 1;
    const xx = (i - 1) * 6 - u * 13 + 1.5 * Math.sin(u * 13 + i);
    c.beginPath();
    c.ellipse(xx, 6 + u * 23, .75, 1.4, .4, 0, tau);
    c.fill();
  }
  c.restore();
}

// The tiny suspended crystals catch the shaft of light at different times.
const chimes = [[219.5,121,13], [444,135,15], [676,134,14], [217.5,492,18], [426,514,16], [612.5,525,10]];
// Separate panes on the gallery behind the eaves. Keeping the mullions dark
// gives the refracted skylight a plane of its own behind the jellyfish.
const panes = [
  [[476,314],[486,311],[486,321],[476,324]],
  [[490,311],[505,307],[505,318],[490,321]],
  [[560,308],[574,304],[567,327],[552,336]],
  [[576,325],[591,300],[600,297],[600,328],[574,336]],
  [[666,291],[681,287],[681,298],[666,303]],
  [[687,285],[700,282],[700,294],[687,298]],
];
function windowLight(c, t) {
  c.save();
  c.beginPath();
  for (const [first, ...rest] of panes) {
    c.moveTo(...first);
    for (const point of rest) c.lineTo(...point);
    c.closePath();
  }
  c.clip();
  for (let i = 0; i < 4; i++) {
    const u = (t * .074 + i * .25) % 1, x = 445 + u * 295;
    c.globalAlpha = .3 * Math.sin(Math.PI * u);
    c.fillStyle = i % 2 ? '#adeeda' : '#96b2ee';
    c.beginPath();
    c.moveTo(x, 340); c.lineTo(x + 30, 281); c.lineTo(x + 26, 304);
    c.lineTo(x + 5, 340); c.closePath(); c.fill();
  }
  c.restore();
}
export function drawPrism(c, t, image) {
  windowLight(c, t);
  for (const animal of medusae) jellyfish(c, animal, t, image);
  c.save();
  for (const [x, tip, length] of chimes) {
    const light = .5 + .5 * Math.sin(t * 1.12 + x * .024);
    c.globalAlpha = .22 + .62 * light ** 2;
    const y = tip - 2 - length * light;
    c.beginPath();
    c.moveTo(x - 3, y + 2);
    c.lineTo(x + 3, y - 1.6);
    c.strokeStyle = '#d0faff';
    c.lineWidth = 1.4;
    c.stroke();
    if (light > .88) {
      c.globalAlpha *= (light - .88) / .12;
      c.fillStyle = '#fff3ff';
      c.beginPath();
      c.ellipse(x - 1.6, y, .9, 2.4, .55, 0, tau);
      c.fill();
    }
  }
  c.restore();
}

const exhausts = [
  {area:[361,111,55,89], x:383.5, y:195.5, height:62, offset:.25},
  {area:[771,185,33,63], x:784.5, y:245, height:42, offset:.72},
];

function exhaust(c, vent, t, image) {
  const {area, x, y, height, offset} = vent;
  const cycle = t / 3.7 + offset, stamp = waterDetail(image, area);
  const wave = Math.sin(cycle * tau);
  if (stamp) {
    c.save();
    c.translate(x, y);
    c.transform(1, 0, .044 * wave, 1 + .032 * Math.sin(cycle * tau + .5), 0, 0);
    c.drawImage(stamp, area[0] - x, area[1] - y, area[2], area[3]);
    c.restore();
  }
  c.save();
  for (let i = 0; i < 7; i++) {
    const u = (cycle * 1.55 + i * .144) % 1;
    const drift = (1.5 + 5 * u) * Math.sin(u * 7 + i * 2.5);
    const xx = x + u * u * 7 + drift, yy = y - 1 - u * height;
    const r = 1 + u * 2.2;
    c.globalAlpha = (.30 + .23 * Math.sin(i + 1) ** 2) * Math.sin(u * Math.PI);
    c.beginPath();
    c.ellipse(xx, yy, r, r * .81, -.18, Math.PI * 1.04, Math.PI * 2.53);
    c.strokeStyle = '#cae8e6';
    c.lineWidth = .8;
    c.stroke();
  }
  c.restore();
}

// The teeth in the right-hand sluice divide the outflow into separate sheets.
const spillways = [[908,258,874,284], [922,256,887,289], [937,254,902,290], [954,253,917,292], [969,254,932,293]];
function sluice(c, t) {
  c.save();
  c.lineCap = 'round';
  for (let i = 0; i < spillways.length; i++) {
    const [x, y, footX, footY] = spillways[i];
    const u = (t * .84 + i * .372) % 1;
    // A short stripe catches the light as it falls out of an iron grate.
    const end = Math.min(1, u + .23);
    c.beginPath();
    c.moveTo(x + (footX - x) * u, y + (footY - y) * u * u);
    c.quadraticCurveTo(x + (footX - x) * (u + end) / 2, y + (footY - y) * u * end,
      x + (footX - x) * end, y + (footY - y) * end * end);
    c.globalAlpha = .32 + .45 * Math.sin(u * Math.PI);
    c.strokeStyle = '#d5fbff';
    c.lineWidth = 1.3;
    c.stroke();
    const ripple = (t * .71 + i * .276) % 1;
    c.globalAlpha = .52 * Math.sin(ripple * Math.PI);
    c.beginPath();
    c.ellipse(footX - 4 * ripple, footY + 1 + 2 * ripple, 3 + 16 * ripple, 1.5 + 1.6 * ripple, .105, .14, Math.PI * .93);
    c.stroke();
  }
  c.restore();
}

export function drawForge(c, t, image) {
  // Water moving overhead sends a narrow reflection down the cast bronze.
  // The two strokes follow the bell's engraved seams instead of crossing them.
  c.save();
  const light = .5 + .5 * Math.sin(t * .93);
  const xx = 459 + light * 30;
  c.globalAlpha = .20 + .34 * light;
  c.lineWidth = 1.15;
  c.strokeStyle = '#ffda8b';
  c.beginPath();
  c.moveTo(xx - 4, 130.5); c.quadraticCurveTo(xx, 129, xx + 6, 129.3);
  c.moveTo(xx - 3, 176.2); c.quadraticCurveTo(xx + 1, 174.8, xx + 8, 174.8);
  c.stroke();
  c.restore();
  for (const vent of exhausts) exhaust(c, vent, t, image);
  sluice(c, t);
}

// Each patch of nacre follows the face of a rib in the painting. Light can
// travel along the ivory without passing through the dark gaps between bones.
const ribs = [
  [97, 105, 137, 113, 153, 163, 163, 208, 151, 174, 136, 137, 97, 105],
  [251, 184, 222, 197, 196, 240, 184, 271, 186, 240, 204, 199, 251, 184],
  [302, 255, 272, 259, 258, 285, 253, 301, 251, 280, 270, 246, 302, 255],
  [675, 37, 719, 72, 753, 149, 761, 209, 750, 161, 714, 91, 675, 37],
  [760, 30, 808, 82, 834, 170, 831, 209, 820, 163, 803, 101, 760, 30],
];
let ivory;
function ivoryLight(c, t) {
  if (!ivory) {
    ivory = new Path2D();
    for (const [x,y,ax,ay,bx,by,ex,ey,cx,cy,dx,dy,fx,fy] of ribs) {
      ivory.moveTo(x,y);
      ivory.bezierCurveTo(ax,ay,bx,by,ex,ey);
      ivory.bezierCurveTo(cx,cy,dx,dy,fx,fy);
      ivory.closePath();
    }
  }
  c.save();
  c.clip(ivory);
  c.strokeStyle = '#f2e2ae';
  c.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const y = 16 + i * 39 + Math.sin(t * .57 + i * 1.43) * 12;
    const swell = Math.sin(t * .78 + i) * 14;
    c.beginPath();
    c.moveTo(73, y);
    c.bezierCurveTo(171, y + 24, 245, y - 23 + swell, 316, y - 7);
    c.moveTo(666, y - 10);
    c.bezierCurveTo(724, y - 24 + swell, 777, y + 20, 838, y + 6);
    c.lineWidth = 5.2;
    c.globalAlpha = .21;
    c.stroke();
    c.lineWidth = 1.15;
    c.globalAlpha = .68;
    c.stroke();
  }
  c.restore();
}

// Broken reflections, seen edge-on, pick up the colour and direction of
// their source. The waves spread, drift and lose definition toward the hall.
function reflectedLight(c, t, x, y, reach, drift, color) {
  c.strokeStyle = color;
  c.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const u = (t * .115 + i / 18) % 1;
    const phase = i * 2.4;
    const dx = Math.sin(phase + t * .48) * (3 + u * 14);
    const mid = x + u * drift + dx;
    const yy = y + u * u * reach;
    const half = (2.8 + u * 10) * (.85 + .34 * Math.cos(phase - t * .67));
    c.globalAlpha = (.34 + .14 * Math.sin(phase + t)) * Math.sin(u * Math.PI);
    c.lineWidth = .65 + 1.25 * u;
    c.beginPath();
    c.moveTo(mid - half, yy + .7);
    c.quadraticCurveTo(mid - half * .42, yy - u * 3.3, mid + half * .24, yy);
    c.quadraticCurveTo(mid + half * .65, yy + u * 1.8, mid + half, yy - .55);
    c.stroke();
  }
}

// The patch of open sky above the top arch casts two ribbons down through
// the distant ribs. Their reflection breaks on the transverse water ripples.
function skylight(c, t) {
  c.save();
  for (let i = 0; i < 2; i++) {
    c.save();
    c.translate(546 + i * 18, -5);
    c.rotate((i ? -.19 : .29) + Math.sin(t * .38 + i * 3) * .023);
    c.scale(i ? 14 : 22, i ? 142 : 184);
    const shaft = c.createRadialGradient(0,.24,0,0,.24,1);
    shaft.addColorStop(0,'#d2ecc649');
    shaft.addColorStop(.5,'#9fc9b123');
    shaft.addColorStop(1,'#88bac200');
    c.fillStyle = shaft;
    c.globalAlpha = .55 + .12 * Math.sin(t * .63 + i * 2);
    c.fillRect(-1,0,2,1.24);
    c.restore();
  }
  c.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const u = (t * .052 + i / 24) % 1;
    const phase = i * 2.399;
    const spread = (22 + u * 57) * Math.sin(phase + t * .21);
    const x = 527 + spread - 49 * u;
    const y = 332 + 163 * u * u;
    const len = (3 + 15 * u) * (.95 + .4 * Math.sin(phase));
    const bend = 1 + 2.7 * u;
    c.globalAlpha = (.20 + .11 * Math.cos(phase + t * .5)) * Math.sin(u * Math.PI);
    c.strokeStyle = i % 4 === 0 ? '#c6c39a' : '#81bac0';
    c.lineWidth = .7 + u * .56;
    c.beginPath();
    c.moveTo(x - len, y + bend);
    c.quadraticCurveTo(x - len * .6, y - bend * .7, x - len * .14, y);
    c.quadraticCurveTo(x + len * .11, y + bend * .3, x + len, y - bend);
    c.stroke();
  }
  c.restore();
}

const pegRows = [217, 303, 405];
export function drawBoneHall(c, t) {
  c.save();
  skylight(c, t);
  ivoryLight(c, t);
  // The little lantern hangs inside the left arch. Its opaque mullions
  // separate the two backlit panes even when the flame is at its brightest.
  const wick = .5 + .22 * Math.sin(t * 1.44) + .18 * Math.sin(t * 2.63 + .8);
  const lamp = c.createRadialGradient(99,167,2,99,167,32);
  lamp.addColorStop(0, '#ffd27974');
  lamp.addColorStop(.36, '#e4aa5042');
  lamp.addColorStop(1, '#c98e3900');
  c.globalAlpha = .55 + wick * .43;
  c.fillStyle = lamp;
  c.fillRect(67,135,64,64);
  c.fillStyle = '#fff3c0';
  c.fillRect(93,160,3.4,13);
  c.fillRect(99,159,4.1,14);
  reflectedLight(c, t, 97, 323, 66, -22, '#eac57e');
  reflectedLight(c, t + 2.1, 885, 343, 58, -89, '#83e0e3');

  // Curl a local specular highlight around the real bronze string windings.
  // The playing span stays entirely clear for the three combat strings.
  const turn = .55 * Math.sin(t * .85);
  c.strokeStyle = '#ffedb3';
  c.lineWidth = 1.25;
  for (const [i,y] of pegRows.entries()) {
    c.globalAlpha = .30 + .20 * Math.sin(t * 1.02 - i);
    for (let j = 0; j < 3; j++) {
      const x = 895 + j * 4.3 - i * 1.8;
      c.beginPath();
      c.ellipse(x, y, 2.8, 8.5, .13, 2.95 + turn, 4.62 + turn);
      c.stroke();
    }
  }
  c.restore();
}

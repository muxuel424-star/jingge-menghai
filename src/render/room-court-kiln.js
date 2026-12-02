import { ROOM_ART } from '../data/duel-rooms.js';

const tau = Math.PI * 2;
const kelpBeds = [[255,427,.80], [575,441,1.08], [727,500,1.17], [232,314,.56]];
const blades = [[-7,-14,24,3.3], [-3,2,35,3.1], [4,15,26,3.6], [6,24,17,2.6]];
const pavingLights = [[243,367,.86], [482,385,1.15], [633,411,.90], [364,450,1.35], [675,464,1.04]];
const courtyardLamps = [[151,303,.62], [816,303,.62], [78,462,1.06], [883,461,1.03]];
const galleryShoal = [[0,0,.70], [-17,4,.65], [-30,-4,.48], [-36,2,.53], [-51,-1,.47]];
const galleryArt = new WeakMap();

function getGalleryArt(image) {
  let art = galleryArt.get(image);
  if (art) return art;
  // A small silver fish in the distant school supplies the actual painted brushwork.
  const fish = document.createElement('canvas');
  fish.width = 52; fish.height = 22;
  const brush = fish.getContext('2d');
  brush.scale(2,2); brush.translate(-349.5,-200);
  brush.beginPath(); brush.moveTo(349.7,204.1);
  brush.lineTo(351.7,205.5); brush.quadraticCurveTo(358.2,200.4,364.3,200.8);
  brush.lineTo(366.4,200.4); brush.lineTo(367.8,202.6);
  brush.quadraticCurveTo(370.6,203.3,372.8,205.3);
  brush.quadraticCurveTo(369.8,206.7,368.4,206.7); brush.lineTo(366.1,208.9);
  brush.lineTo(362.1,208.5); brush.lineTo(357.8,207.4); brush.lineTo(355.2,208.4);
  brush.lineTo(355.1,206.6); brush.lineTo(350.6,206.5); brush.closePath(); brush.clip();
  brush.drawImage(image,0,0,960,540);
  const windows = new Path2D();
  for (const [left,right] of [[207,289],[316,401],[427,491],[512,582],[609,690],[708,727]]) {
    // Pillars, the sill and the broader wooden mullions occlude the shoal as it passes.
    const mid = (left+right)/2;
    windows.rect(left,248,mid-left-1.3,47); windows.rect(mid+1.3,248,right-mid-1.3,47);
  }
  art = {fish,windows}; galleryArt.set(image,art); return art;
}

function drawGallery(c,t,image) {
  if (!image) return;
  const {fish,windows} = getGalleryArt(image);
  c.save(); c.clip(windows); c.globalAlpha *= .75;
  for (let school=0;school<2;school++) {
    const dir = school ? -1 : 1, travel = (t*(school ? 12 : 16)+school*235+147)%625;
    const front = school ? 765-travel : 156+travel;
    for (const [offset,dy,size] of galleryShoal) {
      const x = front+dir*offset, y = 261+school*19+dy+2.2*Math.sin(t*.85+offset*.074);
      c.save(); c.translate(x,y); c.scale(dir*size*(1+.035*Math.sin(t*6+offset)),size);
      c.drawImage(fish,-13,-6,26,11); c.restore();
    }
  }
  c.restore();
}

function drawKelp(c,t) {
  for (const [x,y,scale] of kelpBeds) {
    c.save(); c.translate(x,y); c.scale(scale,scale);
    blades.forEach(([base,tip,height,width],i) => {
      const sway = Math.sin(t*.93 + x*.018 - i*.39)*4.2 + Math.sin(t*1.53-i)*1.3;
      const end = tip+sway, bend = tip*.52-sway*.63;
      c.beginPath(); c.moveTo(base,0);
      c.bezierCurveTo(base-width,-height*.24,bend+width,-height*.41,bend,-height*.63);
      c.quadraticCurveTo(bend-width,-height*.79,end,-height);
      c.bezierCurveTo(end-2,-height*.75,bend+width*2,-height*.66,bend+width,-height*.53);
      c.quadraticCurveTo(base+width,-height*.2,base,0);
      c.fillStyle = i%2 ? '#45652f' : '#304e35'; c.fill();
      c.beginPath(); c.moveTo(base,-1);
      c.quadraticCurveTo(base+1,-height*.24,bend+width*.4,-height*.55);
      c.strokeStyle = '#9aab5d9e'; c.lineWidth = .78; c.stroke();
    });
    c.restore();
  }
}

function drawLamp(c,x,y,size,t) {
  const intensity = .81 + .12*Math.sin(t*1.7+x) + .07*Math.sin(t*2.8+x*.12);
  c.save(); c.translate(x,y); c.scale(size,size); c.globalAlpha *= intensity;
  const glow = c.createRadialGradient(0,0,1,0,0,27);
  glow.addColorStop(0,'#ffd77757'); glow.addColorStop(.38,'#ffc96430'); glow.addColorStop(1,'#ffb65300');
  c.fillStyle = glow; c.fillRect(-27,-27,54,54);
  // Illuminate individual glass panes while preserving the dark metal cage.
  c.fillStyle = '#fff2bcb5';
  for (const xx of [-8,-2,5]) {
    c.beginPath(); c.ellipse(xx,.4,1.65,4.3,0,0,tau); c.fill();
  }
  c.translate(0,13); c.scale(1,.20);
  const spill = c.createRadialGradient(0,0,1,0,0,38);
  spill.addColorStop(0,'#ffc76b50'); spill.addColorStop(1,'#ffd68900');
  c.fillStyle = spill; c.fillRect(-38,-38,76,76); c.restore();
}

// Each broken caustic is foreshortened against the brick paving and fades at both ends.
function drawPaving(c,t) {
  for (const [x,y,scale] of pavingLights) {
    const phase = t*.72+x*.019, shift = Math.sin(phase)*6, crest = Math.sin(phase+.8)*2.8;
    c.save(); c.translate(x+shift,y); c.scale(scale,scale);
    const glint = c.createLinearGradient(-59,0,52,0);
    glint.addColorStop(0,'#e8eea800'); glint.addColorStop(.34,'#e5f0b261');
    glint.addColorStop(.56,'#ffffc198'); glint.addColorStop(1,'#f5f8b900');
    c.fillStyle = glint;
    c.beginPath(); c.moveTo(-59,5);
    c.bezierCurveTo(-47,7,-34,7+crest,-21,3+crest);
    c.bezierCurveTo(-8,-2-crest,1,-5,12,-4);
    c.bezierCurveTo(26,-3,37,-4-crest,52,-9);
    c.bezierCurveTo(35,-4,25,-1,12,-2.3);
    c.bezierCurveTo(0,-3,-8,1-crest,-20,4.6+crest);
    c.bezierCurveTo(-34,9+crest,-45,8,-59,5); c.fill();
    c.beginPath(); c.moveTo(-22,4+crest);
    c.quadraticCurveTo(-10,4,3,11+crest);
    c.quadraticCurveTo(11,14,23,13+crest);
    c.quadraticCurveTo(7,17,0,12+crest);
    c.quadraticCurveTo(-12,7,-22,4+crest); c.fill(); c.restore();
  }
}

export function drawCourt(c,t,image) {
  drawGallery(c,t,image);
  drawPaving(c,t);
  for (const [x,y,size] of courtyardLamps) drawLamp(c,x,y,size,t);
  drawKelp(c,t);
}

let porcelain;
function porcelainOutlines() {
  if (porcelain) return porcelain;
  const masks = ROOM_ART[1].cuts;
  const shape = (points,mirror=false) => {
    const path = new Path2D();
    points.forEach(([u,v],i) => {
      const x = (mirror ? 1-u : u)*960, y = v*540;
      if (i===0) path.moveTo(x,y); else path.lineTo(x,y);
    });
    path.closePath(); return path;
  };
  porcelain = [
    {path:shape(masks.plate),left:90,right:353,y:131},
    {path:shape(masks.plate,true),left:605,right:868,y:131},
    {path:shape(masks.bowl),left:269,right:671,y:383}
  ];
  return porcelain;
}

function drawGlaze(c,t) {
  for (const {path,left,right,y} of porcelainOutlines()) {
    const width = right-left, angle = t*.54 + left*.013;
    const center = left + width*(.5+.43*Math.sin(angle));
    const band = c.createLinearGradient(center-36,y-17,center+36,y+17);
    band.addColorStop(0,'#ddfaff00'); band.addColorStop(.37,'#bcecff15');
    band.addColorStop(.46,'#fafffa66'); band.addColorStop(.5,'#ffffff25');
    band.addColorStop(.58,'#a8e7f71c'); band.addColorStop(1,'#ddfaff00');
    c.save(); c.clip(path); c.fillStyle = band;
    c.fillRect(left-2,y-84,width+4,168); c.restore();
  }
}

const vents = [[297,344,33], [514,333,45], [649,342,27], [355,126,21]];
function drawPorcelainAir(c,t) {
  c.lineWidth = .8;
  for (const [x,y,rise] of vents) {
    for (let i=0;i<3;i++) {
      const u = (t*.25+x*.011+[0,.20,.58][i])%1;
      const bx = x+Math.sin(u*5+i)*3 + u*(i%2 ? 4 : -3), by = y-u*rise;
      const r = 1.05+i*.50+u*.55;
      c.save(); c.globalAlpha *= Math.min(1,u*12,(1-u)*7)*.86;
      c.beginPath(); c.ellipse(bx,by,r,r*.89,-.27,0,tau);
      c.fillStyle = '#5b9daa68'; c.fill(); c.strokeStyle = '#b9eaf79e'; c.stroke();
      c.fillStyle = '#efffff'; c.beginPath(); c.arc(bx-r*.39,by-r*.48,.53,0,tau); c.fill();
      c.restore();
    }
  }
}

function drawKilnMouth(c,t) {
  // The fire is visible through the right-hand fired-brick arch above its waterline.
  c.save(); c.beginPath(); c.moveTo(930,289);
  c.bezierCurveTo(931,270,938,252,960,247); c.lineTo(960,289); c.closePath(); c.clip();
  const heat = .70+.16*Math.sin(t*3.2)+.12*Math.sin(t*5.1-.7);
  c.globalAlpha *= heat;
  const ember = c.createRadialGradient(953,288,2,953,288,34);
  ember.addColorStop(0,'#ffeb90c9'); ember.addColorStop(.47,'#ffad505c'); ember.addColorStop(1,'#ff873700');
  c.fillStyle = ember; c.fillRect(929,246,31,45);
  for (let i=0;i<4;i++) {
    const x = 938+i*6, h = 8+i*1.8+Math.sin(t*2.9+i*1.7)*4;
    c.beginPath(); c.moveTo(x-2.6,289);
    c.bezierCurveTo(x-3,284,x+2,286-h,x+.6,288-h);
    c.quadraticCurveTo(x+4,284,x+2.3,289); c.fillStyle = '#fff4aeb8'; c.fill();
  }
  c.restore();
  c.save(); c.lineCap = 'round';
  for (let row=0;row<7;row++) {
    const center = 952-row*2.7+Math.sin(t*1.35+row*1.9)*(1+row*.43);
    const width = 8+row*1.5+Math.sin(t*1.9+row)*3;
    c.globalAlpha = (.63-.069*row)*heat; c.strokeStyle = '#ffdd91'; c.lineWidth = 1.55-.11*row;
    c.beginPath(); c.moveTo(center-width,292+row*3.35);
    c.quadraticCurveTo(center,291+row*3.35,Math.min(959,center+width*.7),292+row*3.35); c.stroke();
  }
  c.restore();
}

export function drawKiln(c,t) {
  c.save(); drawGlaze(c,t); drawKilnMouth(c,t); drawPorcelainAir(c,t); c.restore();
}

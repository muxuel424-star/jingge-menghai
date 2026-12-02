// These coordinates follow the three painted landmarks in each atlas row.
// The local 100 × 100 frame includes the region buried in the supporting bank.
const tau = Math.PI * 2;
const movingArt = new WeakMap();

function contour(c, points) {
  c.beginPath(); c.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
  c.closePath();
}

function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  return canvas;
}

function flexibleArt(sprite, kelp) {
  let art = movingArt.get(sprite);
  if (art) return art;
  const {image,x,y,w,h} = sprite;
  const plate = surface(w,h), ink = plate.getContext('2d');
  ink.drawImage(image,x,y,w,h,0,0,w,h);
  if (kelp) {
    art = {moving:plate, base:null, left:0, top:0, pad:12, waves:[]};
  } else {
    // The sail is tied to the diagonal yardarm. Separate only its cloth, so the
    // mast, four outer stays, and the small pulley remain sharp and stationary.
    const outline = [[67.1,34.3],[72.9,36.0],[79.3,32.0],[84.1,32.5],
      [91.6,28.8],[88.3,40.8],[82.5,49.2],[83.4,55.5],[74.2,51.5],[68.0,56.0]];
    const points = outline.map(([u,v])=>[u*w/100,v*h/100]);
    const left=Math.floor(.65*w), top=Math.floor(.275*h);
    const patch=surface(Math.ceil(.285*w),Math.ceil(.30*h)), fabric=patch.getContext('2d');
    fabric.translate(-left,-top); contour(fabric,points); fabric.clip(); fabric.drawImage(plate,0,0);
    ink.globalCompositeOperation='destination-out'; contour(ink,points); ink.fill();
    art={moving:patch,base:plate,left,top,pad:8,waves:[]};
  }
  movingArt.set(sprite,art);
  return art;
}

// Sample the painted fibres at native resolution. Integer row boundaries on
// the cache canvas join exactly; the finished cel scales as a single image.
function movingCel(art, index, kelp) {
  if (art.waves[index]) return art.waves[index];
  const image=art.moving, h=image.height, pad=art.pad, phase=tau*index/36;
  const cel=surface(image.width+2*pad,h), c=cel.getContext('2d');
  const flex = v => {
    const free = kelp ? 1-v : v;
    const amp = kelp ? 9.8 : 6.7;
    return amp*free*free*(.77*Math.sin(phase-free*2.5)+.23*Math.sin(phase*2+free*3));
  };
  for (let row=0;row<h;row+=14) {
    const end=Math.min(row+14,h), a=flex(row/h), b=flex(end/h);
    c.save(); c.beginPath(); c.rect(0,row,cel.width,end-row); c.clip();
    const shear=(b-a)/(end-row);
    c.setTransform(1,0,shear,1,pad+a-shear*row,0); c.drawImage(image,0,0); c.restore();
  }
  art.waves[index]=cel;
  return cel;
}

/** Draw from inside the original landmark transform. Return false for rigid art. */
export function paintShoreSprite(c,p,region,time,variant,isKelp) {
  if(region>2||!(isKelp||region===1&&variant===0))return false;
  const s=p.sprite, art=flexibleArt(s,isKelp);
  const cycle=time*(isKelp?.205:.28)+p.phase/tau+p.x*.00073;
  const index=Math.floor((cycle-Math.floor(cycle))*36);
  const cel=movingCel(art,index,isKelp);
  const sx=p.w/s.w, sy=p.h/s.h, left=-p.w/2, top=-p.h*(1-p.embed);
  if(art.base)c.drawImage(art.base,left,top,p.w,p.h);
  c.drawImage(cel,left+(art.left-art.pad)*sx,top+art.top*sy,cel.width*sx,cel.height*sy);
  return true;
}

// Extended feeding polyps grow from individual red anemones in the painted
// limestone shelf. The outer tips trail the motion of each rooted stalk.
const mouths=[[17.4,68.5,4.6],[38.6,74.6,4.2],[76.2,74.5,3.7],[87.1,67.5,5.7]];
function polyps(c,t,centres) {
  c.lineCap='round';
  for(const [x,y,r] of centres){
    for(let j=0;j<8;j++){
      const a=-2.94+j*.38, phase=t+j*.67+x;
      const len=r*(.80+.25*Math.sin(phase*.65));
      const tx=x+Math.cos(a)*len+Math.sin(phase)*.7, ty=y+Math.sin(a)*len;
      c.beginPath();c.moveTo(x+Math.cos(a)*r*.40,y+Math.sin(a)*r*.38);
      c.quadraticCurveTo(x+Math.cos(a+.14)*len*.78,y+Math.sin(a+.14)*len*.78,tx,ty);
      c.lineWidth=.44;c.strokeStyle=j%2?'#f8b27cae':'#d48475da';c.stroke();
      c.beginPath();c.ellipse(tx,ty,.38,.29,a,0,tau);c.fillStyle='#ffcf99d1';c.fill();
    }
  }
}

// A feather duster unfurls from a limestone pore. Short paired barbs remain
// attached to each ray as the whole crown inclines in the current.
function feather(c,x,y,r,t) {
  const lean=Math.sin(t*.83)*r*.24, opening=.80+.20*Math.sin(t*.61);
  c.lineCap='round';
  for(let i=0;i<11;i++){
    const a=-2.98+i*.274, dx=Math.cos(a)*r*opening, dy=Math.sin(a)*r;
    const ax=x+dx+lean, ay=y+dy-.8;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*.44,y+dy*.48,ax,ay);
    c.lineWidth=.27;c.strokeStyle=i%2?'#d79c7b':'#e2b28a';c.stroke();
    c.strokeStyle='#efc9a2c9';c.lineWidth=.21;c.beginPath();
    for(let k=1;k<5;k++){
      const u=.26+k*.14, xx=x+dx*u+lean*u*u, yy=y+dy*u;
      const f=(1-u)*.79+.15;
      c.moveTo(xx-dy*.18*f+dx*.12*f,yy+dx*.18*f+dy*.12*f);
      c.lineTo(xx,yy);c.lineTo(xx+dy*.18*f+dx*.12*f,yy-dx*.18*f+dy*.12*f);
    }
    c.stroke();
  }
}

function fronds(c,t) {
  c.strokeStyle='#8da653';c.lineCap='round';c.lineWidth=.62;
  for(const [x,y,len] of [[51.6,66,10.5],[56.4,68.8,9.3],[69.2,20,11]]){
    const drift=Math.sin(t*.94+x)*2.1;
    c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-1,y+len*.43,x+2+drift,y+len*.56,x+drift,y+len);c.stroke();
    c.fillStyle='#99ad56';
    c.beginPath();c.moveTo(x+drift,y+len);c.quadraticCurveTo(x+drift-1.35,y+len-2.8,x+drift-.75,y+len-4.5);
    c.quadraticCurveTo(x+drift+1.05,y+len-2.7,x+drift,y+len);c.fill();
  }
}

function bubbleThread(c,t,x,y,height,spread) {
  c.lineWidth=.36;
  for(let i=0;i<3;i++){
    const u=(t*.25+i*.263)%1, r=.53+.55*u;
    const xx=x+u*spread+Math.sin(8*u+i)*u*1.8, yy=y-height*u;
    c.save();c.globalAlpha*=Math.sin(Math.PI*u)*.89;
    c.beginPath();c.ellipse(xx,yy,r,r*.85,.22,0,tau);c.strokeStyle='#abdcd4';c.stroke();
    c.fillStyle='#e7fff6';c.fillRect(xx-r*.54,yy-r*.58,.40,.31);c.restore();
  }
}

function bronze(c,t) {
  c.save();c.lineWidth=.58;c.strokeStyle='#b2c798';c.lineCap='round';
  const a=-.96+Math.sin(t*.64)*.31;
  c.beginPath();c.ellipse(57.4,32.3,26.9,29.7,-.10,a,a+.29);c.stroke();
  c.restore();
  bubbleThread(c,t,80.4,19.0,17,4.7);
}

const vessels=[[28.7,24.6,2.0],[46.0,19.8,3.0],[41.7,47.7,3.2],[62.0,52.8,3.9],[64.8,74.3,2.3]];
function porcelain(c,t) {
  c.lineCap='round';
  for(const [x,y,r] of vessels){
    const roll=(1+Math.sin(t*.8+x))*.5;
    c.save();c.globalAlpha*=.24+.7*roll;
    c.strokeStyle='#e3f2ed';c.lineWidth=.69;
    c.beginPath();c.moveTo(x-r*.9+roll*.65,y-r*.61);
    c.quadraticCurveTo(x-r*.25,y-r*1.08,x+r*.48,y-r*.89);c.stroke();c.restore();
  }
  bubbleThread(c,t+2,46.5,15.5,14,-2);
}

function riggingEnd(c,t) {
  const angle=Math.sin(t*.89)*1.8;
  c.lineCap='round';
  // A short ribbon of unlaid hemp remains tied around the end of the yardarm.
  for(let i=0;i<3;i++){
    c.strokeStyle=['#9b785b','#c29b73','#615046'][i];c.lineWidth=.45-i*.07;
    c.beginPath();c.moveTo(92.0,27.5);
    c.bezierCurveTo(92.0,32.1,89.9+angle,34.8,91.0+angle+i*.55,36.8+i*1.3);
    c.stroke();
  }
}

const chimneyStones=[[46.7,29.8],[54.4,28.6],[63.7,30.0],[73.0,34.8]];
function kilnTiles(c,t){
  for(const [x,y] of chimneyStones){
    const glimmer=.5+.5*Math.sin(t*.7+x*.19);
    c.save();c.globalAlpha*=.16+.55*glimmer;c.strokeStyle='#c3e7ec';c.lineWidth=.55;
    c.beginPath();c.moveTo(x-1.8,y+.20);c.quadraticCurveTo(x,y-.65,x+1.4,y-.35);c.stroke();c.restore();
  }
  bubbleThread(c,t+1,36.6,26.3,12,-3.3);
}

// Narrow refracted light stays on individual glass faces. The hollow centre of
// the geode remains open, so it never resembles a door or an attack marker.
const spires=[
  [[57.7,49.6],[68.2,32.2],[78.3,21.6],[69.2,41.5]],
  [[76.1,24.5],[92.8,16.2],[85.5,34.5],[69.0,48.7]],
  [[82.1,53.6],[85.2,44.6],[98.9,37.6],[91.5,47.4]],
];
const geode=[
  [[15.1,46.6],[21.8,38.4],[23.9,32.9],[24.1,45.5]],
  [[25.8,30.4],[32.8,22.0],[36.5,18.9],[31.6,34.5]],
  [[34.9,20.0],[41.3,12.5],[45.4,10.4],[42.1,24.3]],
  [[48.5,17.1],[52.8,13.2],[58.9,18.5],[58.0,24.2]],
  [[59.1,63.3],[65.0,60.2],[70.7,68.4],[66.7,73.6]],
  [[54.0,69.7],[63.0,75.6],[57.5,80.8],[53.6,75.1]],
  [[25.8,65.8],[31.3,60.7],[35.3,64.0],[29.2,75.5]],
];
const fanFaces=[[[18.9,29.3],[26.3,18.5],[28.8,32.8],[24.6,36.5]],[[21.5,37.6],[26.6,40.1],[26.9,61.5],[22.7,66.7]],[[10.7,48.7],[14.2,52.2],[17.5,65.9],[14.6,60.8]]];

function refraction(c,t,facets) {
  const center=facets===fanFaces?22+10*Math.sin(t*.68):facets===spires?82+18*Math.sin(t*.62):46+29*Math.sin(t*.60);
  const glint=c.createLinearGradient(center-11,45,center+13,56);
  glint.addColorStop(0,'#8abaff00');glint.addColorStop(.33,'#91e4ff55');
  glint.addColorStop(.47,'#e8ffffdd');glint.addColorStop(.53,'#c9d9ff70');
  glint.addColorStop(.69,'#ffa9ed5e');glint.addColorStop(1,'#dcabff00');
  c.fillStyle=glint;
  for(const face of facets){contour(c,face);c.fill();}
}

const fanTips=[[37.8,20.1],[43.7,11.4],[50.9,6.7],[60.5,1.9],[66.4,3.3],[75.0,10.6],[81.7,18.7],[86.2,28.4],[93.3,34.8]];
function fanLight(c,t){
  c.fillStyle='#a3f4f2';
  for(const [x,y] of fanTips){
    const pulse=Math.max(0,Math.cos(t*1.12-x*.068))**3;
    if(pulse<.05)continue;
    c.save();c.globalAlpha*=pulse*.78;
    c.beginPath();c.ellipse(x,y,1.02,1.32,.28,0,tau);c.fill();c.restore();
  }
}

const chimes=[[22.2,29.5,8.5],[32.5,24.9,9.0],[42.1,22.8,7.3]];
function bellGlass(c,t) {
  c.lineWidth=.44;c.lineCap='round';
  for(const [x,y,h] of chimes){
    const sway=Math.sin(t*1.31+x)*1.14;
    c.beginPath();c.moveTo(x+.75,y+2.4);c.quadraticCurveTo(x+.75+sway*.72,y+h*.61,x+.75+sway,y+h);
    c.strokeStyle='#d8bbee';c.stroke();
    c.beginPath();c.moveTo(x+.75+sway,y+h);c.lineTo(x+1.25+sway,y+h+1.3);c.lineTo(x+.2+sway,y+h+1.9);c.closePath();
    c.fillStyle='#94c8d8';c.fill();
  }
}

export function drawShoreDetails(c,p,region,time,variant=-1) {
  if(region<0||region>2)return;
  // The small kelp beds already flex from root to tip. The three other flora
  // plates get details only where they actually depict polyps, timber or glass.
  const flora=variant<0 && p.sprite.w===195;
  if(variant<0&&!flora)return;
  c.save();c.translate(p.x,p.y);c.rotate(p.angle+p.bend*Math.sin(time*.89+p.phase));c.scale(p.flip,1);
  c.translate(-p.w/2,-p.h*(1-p.embed));c.scale(p.w/100,p.h/100);
  c.globalAlpha*=p.opacity;
  const t=time+p.phase+p.x*.0017;
  if(region===0){
    if(variant===0){
      polyps(c,t,mouths);
      feather(c,30.1,55.0,5.4,t);
      feather(c,71.7,55.8,4.8,t+1.4);
    }
    else if(variant===1)fronds(c,t);
    else if(variant===2)bronze(c,t);
    else bubbleThread(c,t,45,71,16,3.2);
  }else if(region===1){
    if(variant===0)riggingEnd(c,t);
    else if(variant===1)porcelain(c,t);
    else if(variant===2)kilnTiles(c,t);
    else if(flora)bubbleThread(c,t,26,45.5,19,-3);
  }else if(variant===1)bellGlass(c,t);
  else{
    refraction(c,t,variant===0?spires:variant===2?geode:fanFaces);
    if(flora)fanLight(c,t);
  }
  c.restore();
}

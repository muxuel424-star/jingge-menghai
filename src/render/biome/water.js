import {VIEW} from '../../data/render.js';

const {w,h}=VIEW, tau=Math.PI*2;
const wrap=(n,period)=>(n%period+period)%period;
const glows=new Map();

// Paint soft radial light once. Twenty caustics in the bay can then share one
// small texture, even when the game is running on an integrated GPU.
function glow(color){
  if(glows.has(color))return glows.get(color);
  const tile=document.createElement('canvas');tile.width=tile.height=64;
  const c=tile.getContext('2d'),g=c.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,color);g.addColorStop(.35,color+'83');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(0,0,64,64);glows.set(color,tile);return tile;
}

function reef(c,x,y,t,i){
  const span=20+17*(1+Math.sin(i*5.4+t*.37));
  c.globalAlpha*=.36;
  c.translate(x,y);c.rotate(-.19+.13*Math.sin(i*2.7+t*.21));
  c.drawImage(glow('#fcf5a3'),-span,-5,2*span,10);
}
function driftwood(c,x,y,t,i){
  c.translate(x,y);c.rotate(i*2.5+Math.sin(t*.37+i)*.8);
  const size=2+i%6;
  c.fillStyle=i%3?'#754a28':'#c7aa76';
  c.beginPath();c.moveTo(-size,-.5);c.lineTo(size*.6,-1.3);c.lineTo(size,.4);c.lineTo(-size*.65,1.5);c.fill();
  c.fillStyle='#e6be7d';c.fillRect(-size*.45,-.6,size*.85,.6);
}
function plankton(c,x,y,t,i){
  const twinge=.5+.5*Math.sin(t*(.63+(i%4)*.1)+i*2.3);
  const size=6+8*twinge;
  c.globalAlpha*=.35+.55*twinge;
  c.drawImage(glow(i%3?'#93e8f2':'#b0a0ff'),x-size,y-size,size*2,size*2);
  c.fillStyle='#deffff';c.beginPath();c.ellipse(x,y,.9+twinge,1.1+twinge,.4,0,tau);c.fill();
}

function crystalBands(c,cam,t){
  const colors=['#68e2f1','#ed95e8','#91efd2'];
  for(let i=0;i<3;i++){
    const x=wrap(i*390-cam.x*.105*cam.scale,1490)-240;
    c.save();c.translate(x,h*.42);c.rotate(.31+i*.19+.13*Math.sin(t*.17+i));
    const beam=c.createLinearGradient(-42,0,42,0);
    beam.addColorStop(0,colors[i]+'00');beam.addColorStop(.44,colors[i]+'24');
    beam.addColorStop(.47,colors[i]+'41');beam.addColorStop(1,colors[i]+'00');
    c.fillStyle=beam;c.fillRect(-42,-h,84,h*2);c.restore();
  }
}
function heatVeil(c,cam,top,t){
  const heat=c.createLinearGradient(0,top,0,h);
  heat.addColorStop(0,'#ff7a3d00');heat.addColorStop(.5,'#ff7a3d09');heat.addColorStop(1,'#ff7a3d23');
  c.fillStyle=heat;c.fillRect(0,top,w,h-top);
  const plume=glow('#ff914f');
  for(let i=0;i<5;i++){
    const rise=wrap(t*(9+i)+i*73,300);
    const x=wrap(i*223-cam.x*.15*cam.scale+Math.sin(t*.19+i)*17,w+250)-125;
    const y=h-rise;
    c.save();c.globalAlpha*=.25*Math.sin(Math.PI*rise/300);
    c.drawImage(plume,x-72,y-112,144,224);c.restore();
  }
}

// This pass is clipped to the sea surface by openBackdrop and painted behind
// silhouettes. It cannot tint a breaching swimmer, the sky or HUD text.
export function drawShallowWater(c,id,cam,line,t,depthMetres){
  const strength=id===4?.47+.53*Math.exp(-depthMetres/350):Math.exp(-depthMetres/350);
  if(strength<.025)return;
  const top=Math.max(0,Math.min(h,line));
  c.save();c.globalAlpha*=strength;
  if(id===2)crystalBands(c,cam,t);
  else if(id===3)heatVeil(c,cam,top,t);
  else{
    const count=id===0?20:id===1?24:12,paint=id===0?reef:id===1?driftwood:plankton;
    for(let i=0;i<count;i++){
      const x=wrap(i*197.53-cam.x*.18*cam.scale+Math.sin(t*.19+i)*8,w+110)-55;
      const y=wrap(i*131.37-cam.y*.16*cam.scale+t*(id===1?4.7:-1.4)*(1+i%3),h+80)-40;
      c.save();paint(c,x,y,t,i);c.restore();
    }
  }
  c.restore();
}

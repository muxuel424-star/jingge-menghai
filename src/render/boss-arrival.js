import { VIEW } from '../data/render.js';
import { TUNING } from '../data/tuning.js';

const TAU = 2 * Math.PI;
const saturate = v => Math.max(0, Math.min(1, v));
function ease(a,b,t) {
  const u = saturate((t-a)/(b-a));
  return u*u*(3-2*u);
}
const ink = ['#a1efcd','#b7dcff','#e6b2fa','#dbc9ac','#ffe099'];

function stroke(c, color, width, x,y, mx,my, ex,ey) {
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(mx,my,ex,ey);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function oval(c,x,y,rx,ry,color,angle=0) {
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fillStyle=color;c.fill();
}
function rush(c,t,x,y,dir) {
  const run=ease(.46,.73,t), fade=ease(.22,.38,t)*(1-ease(.72,.94,t));
  c.save();c.globalAlpha*=fade;
  for(let i=0;i<18;i++) {
    const lane=i%3-1, dx=(i*67+390*run)%700;
    const xx=x-dir*(dx-200), yy=y+lane*(40+run*42)+Math.sin(i*2.8+t*6)*21;
    c.save();c.translate(xx,yy);c.scale(dir,1);c.rotate(lane*.13);
    c.fillStyle=i%3===0?'#a0d7bf':'#e5f6ce';
    c.beginPath();c.moveTo(8,0);c.quadraticCurveTo(2,-4,-5,-1);
    c.lineTo(-11,-4);c.lineTo(-10,4);c.lineTo(-5,1);c.quadraticCurveTo(3,3,8,0);c.fill();c.restore();
    if(i%3===0)stroke(c,'#9adecf92',1.6,xx-dir*12,yy,xx-dir*(27+65*run),yy+lane*3,xx-dir*(34+128*run),yy+lane*5);
  }
  c.restore();
}
function porcelain(c,t,x,y,dir) {
  const spread=ease(.45,.86,t);
  c.save();c.globalAlpha*=ease(.12,.35,t)*(1-ease(.78,.98,t));
  for(let i=-3;i<=3;i++){
    const angle=i*.205, reach=77+spread*(220+(i+3)%2*61);
    const xx=x+dir*Math.cos(angle)*reach,yy=y+Math.sin(angle)*reach;
    c.save();c.translate(xx,yy);c.rotate(dir*(angle+spread*2.1+i*.24));c.scale(.7+spread*.55,.7+spread*.55);
    c.beginPath();c.moveTo(-14,-8);c.bezierCurveTo(2,-11,17,-3,18,6);
    c.quadraticCurveTo(4,1,-10,9);c.closePath();c.fillStyle='#f6f3d9';c.fill();c.strokeStyle='#193d73';c.lineWidth=2;c.stroke();
    stroke(c,'#366bad',1.8,-9,-3,-2,-7,10,0);
    stroke(c,'#6592c3',1,-8,3,-2,-2,4,-1);c.restore();
  }
  c.restore();
}
function silk(c,t,x,y,dir) {
  const leap=ease(.4,.7,t), fade=ease(.05,.3,t)*(1-ease(.75,.97,t));
  c.save();c.globalAlpha*=fade;
  for(let i=0;i<3;i++){
    const xx=x+dir*(145+78*i), yy=y-135+i*101;
    const slack=(1-leap)*57+i*8, cx=(x+xx)*.5,cy=(y+yy)*.5+slack;
    stroke(c,'#40254c',4.7,x+dir*23,y+4,cx,cy,xx,yy);
    stroke(c,i===1?'#ffe0f3':'#c5a2db',i===1?2.3:1.2,x+dir*23,y+4,cx,cy,xx,yy);
    const u=(t*1.5+i/3)%1,v=1-u;
    oval(c,v*v*(x+dir*23)+2*v*u*cx+u*u*xx,v*v*(y+4)+2*v*u*cy+u*u*yy,3,2,'#fff0ff');
  }
  c.restore();
}
function board(c,t,x,y,dir) {
  const impact=ease(.46,.67,t), age=saturate((t-.64)/.31), tx=x+dir*117,ty=y+62;
  c.save();c.globalAlpha*=ease(.22,.38,t)*(1-ease(.85,.99,t));
  for(let i=-2;i<=2;i++){
    stroke(c,'#d4c5a064',1,tx-103,ty+i*14,tx,ty+i*14,tx+103,ty+i*14);
    stroke(c,'#d4c5a064',1,tx+i*32-15,ty-34,tx+i*32,ty,tx+i*32+15,ty+34);
  }
  oval(c,tx+38,ty+13,17,9,'#17212d',-.15);
  oval(c,tx+35,ty+9,7,2.3,'#6e8290',-.2);
  const sy=ty-130*(1-impact),rx=16+impact*7;
  oval(c,tx,sy,rx,rx*.59,'#81969e');oval(c,tx,sy-3,rx,rx*.54,'#fcf3d6');
  if(age>0&&age<1){
    c.globalAlpha*=1-age;c.strokeStyle='#fff3ba';c.lineWidth=1.6;
    for(let i=0;i<2;i++){c.beginPath();c.ellipse(tx,ty,22+age*(74+i*37),9+age*(24+i*12),0,0,TAU);c.stroke()}
  }
  c.restore();
}
function harp(c,t,x,y,dir) {
  const load=ease(.12,.46,t), release=saturate((t-.46)/.48);
  c.save();c.globalAlpha*=load*(1-ease(.83,.99,t));
  for(let i=0;i<5;i++) {
    const rest=y-56+i*22,amp=i===2?22:8, hand=x+dir*53;
    const shift=release===0?amp*load:amp*Math.cos(release*19-i*.21)*Math.exp(-release*3.2);
    for(const [a,b] of [[-12,hand],[VIEW.w+12,hand]]){
      stroke(c,i===2?'#eec779':'#aa8b61',i===2?2.6:1,a,rest,(a+b)*.5,rest+shift*.35,b,rest+shift);
      if(i===2)stroke(c,'#fff0c4',1,a,rest-1,(a+b)*.5,rest+shift*.35-1,b,rest+shift-1);
    }
    if(release>0)for(const sign of [-1,1])oval(c,hand+sign*release*(320+56*i),rest+shift*(1-release),3.5,1.7,'#fff0c1');
  }
  c.restore();
}
const flourishes=[rush,porcelain,silk,board,harp];

// The close-up starts and ends at the live duel camera. It advances on the same clock as combat.
export function drawBossArrival(c, game, room, frames, reducedMotion) {
  const boss=game.boss, duel=boss.duel, t=saturate(1-(TUNING.boss.intro-boss.timer)/boss.introLength);
  const envelope=ease(0,.16,t)*(1-ease(.72,1,t));
  const dissolve=ease(0,.085,t)*(1-ease(.89,1,t));
  const region=duel.id, dir=duel.b.dir, pose=t<.28||t>.83?0:t<.49?1:2;
  const snap=ease(.46,.59,t)*(1-ease(.61,.87,t)), windup=ease(.19,.44,t)*(1-ease(.46,.57,t));
  const drift=t*TAU;
  const x=duel.b.x+(610-duel.b.x)*envelope;
  const stride=[101,25,86,21,16][region];
  const actorX=x+(reducedMotion?0:dir*(snap*stride-windup*17));
  const lift=[-8,7,-83,26,-12][region];
  const actorY=duel.b.y+(reducedMotion?0:snap*lift+envelope*Math.sin(drift)*8);
  const zoom=1+(reducedMotion?.08:.20)*envelope;
  c.save();c.globalAlpha*=dissolve;c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
  c.drawImage(room,-(zoom-1)*VIEW.w*.72,-(zoom-1)*VIEW.h*.52,VIEW.w*zoom,VIEW.h*zoom);
  const shade=c.createLinearGradient(0,0,VIEW.w,0);
  shade.addColorStop(0,'#071b2d66');shade.addColorStop(.46,'#071b2d18');shade.addColorStop(1,'#071b2d53');
  c.fillStyle=shade;c.fillRect(0,0,VIEW.w,VIEW.h);
  const height=107+envelope*(reducedMotion?108:149), scale=height/frames[0].h;
  flourishes[region](c,t,actorX,actorY,dir);
  const f=frames[pose];
  c.save();c.translate(actorX,actorY);c.scale(dir,1);
  if(!reducedMotion)c.rotate((windup*-.055+snap*[.13,-.09,.18,.09,-.055][region]));
  c.drawImage(f.image,f.x,f.y,f.w,f.h,-f.w*scale*.5,-f.h*scale*.51,f.w*scale,f.h*scale);
  c.restore();
  if(!reducedMotion) {
    // Sparse foreground motes establish depth without obscuring the face or the attack.
    const color=ink[region];c.save();c.globalAlpha*=.6*envelope;
    for(let i=0;i<15;i++){
      const xx=(47+i*73+t*(i%4+1)*19)%VIEW.w,yy=(i*89+79-t*(19+i%5*7)+VIEW.h)%VIEW.h;
      oval(c,xx,yy,1.2+i%3*.7,.9+i%3*.6,color);
    }
    c.restore();
  }
  c.restore();
}

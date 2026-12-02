import { W,H,clamp,lerp,dist } from '../sim/systems/duel-common.js';
import { loomGate,koRadius } from '../sim/systems/duel-cat-go.js';

const tau=Math.PI*2;
function stroke(c,ink,width) {c.strokeStyle=ink;c.lineWidth=width;c.stroke()}
function fill(c,ink) {c.fillStyle=ink;c.fill()}
function ellipse(c,x,y,rx,ry,inside,edge,width=1) {
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);
  if(inside)fill(c,inside);if(edge)stroke(c,edge,width);
}
function line(c,x,y,xx,yy,ink,width=1) {
  c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);stroke(c,ink,width);
}
function chevron(c,x,y,angle,ink,size) {
  c.save();c.translate(x,y);c.rotate(angle);c.beginPath();
  c.moveTo(-size,-size*.6);c.lineTo(0,0);c.lineTo(-size,size*.6);stroke(c,ink,2);c.restore();
}

function drawShuttle(c,x,y,t) {
  c.save();c.translate(x,y);c.rotate(.12*Math.sin(t*5));
  for(const side of [-1,1]){
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(side*18,-20,side*28,-12,side*21,-4);
    c.bezierCurveTo(side*15,2,side*7,2,0,0);c.closePath();
    fill(c,'#54324b');stroke(c,'#ffd48a',2.7);
    c.beginPath();c.moveTo(3*side,2);c.quadraticCurveTo(12*side,9,15*side,15);
    stroke(c,'#ed82c1',3);
  }
  ellipse(c,0,0,5,5,'#fff0b5','#b07356',1.5);
  for(let i=-1;i<=1;i++)line(c,i*2,4,i*4+Math.sin(t*7)*2,15-Math.abs(i)*2,'#ffde92',1.3);
  c.restore();
}
function cloth(c,x,a,b,dir,t,moving) {
  if(b-a<3)return;
  const band=c.createLinearGradient(x-dir*36,0,x+dir*9,0);
  band.addColorStop(0,'#bc75c300');band.addColorStop(.65,'#a26cb56c');band.addColorStop(1,'#ffe1f541');
  c.fillStyle=band;c.fillRect(x-(dir===1?36:9),a,45,b-a);
  const wave=(y,k)=>Math.sin(y*.062+t*(moving?8:3)+k*2.1)*3;
  for(let k=0;k<3;k++) {
    const xx=x-dir*(k*8);
    c.beginPath();
    for(let y=a;y<=b+5;y+=6){
      const at=Math.min(y,b),wx=xx+wave(at,k);
      if(y===a)c.moveTo(wx,at);else c.lineTo(wx,at);
    }
    stroke(c,k===0?'#ffe9f7':k===1?'#d7a9e6':'#c58ebcaa',k===0?2.7:1.35);
  }
  for(let y=a+8;y<b-7;y+=16) {
    c.beginPath();c.moveTo(x+wave(y,0),y);c.lineTo(x-dir*17,y+8);c.lineTo(x+wave(y+12,0),y+12);
    stroke(c,'#edc3e175',1.15);
  }
}
function drawLoom(c,s) {
  const moving=s.step==='loomSweep',u=moving?clamp(s.age/s.span,0,1):0;
  const gate=loomGate(s,u),dir=s.loom.startX<W/2?1:-1,upper=gate.y-gate.half,lower=gate.y+gate.half;
  c.save();c.setLineDash([8,11]);c.lineDashOffset=-s.time*13;
  for(const side of [-1,1]){
    c.beginPath();
    for(let i=0;i<=30;i++){
      const q=loomGate(s,lerp(u,1,i/30)),y=q.y+q.half*side;
      if(i===0)c.moveTo(q.x,y);else c.lineTo(q.x,y);
    }
    stroke(c,'#e4c0ea60',1.2);
  }c.restore();
  cloth(c,gate.x,6,upper,dir,s.time,moving);cloth(c,gate.x,lower,H-6,dir,s.time,moving);
  ellipse(c,gate.x,upper,5.5,4,'#e8c1ea','#fff3fb',1.4);
  drawShuttle(c,gate.x,lower,s.time);
  for(let k=0;k<3;k++) {
    const advance=((s.time*.55+k/3)%1)*62;
    chevron(c,gate.x+dir*(8+advance),gate.y,dir===1?0:Math.PI,'#d8f7e99c',6);
  }
}

function windBell(c,bell,t,highlight) {
  const x=bell.x,y=bell.y, swing=Math.sin(t*2.4+x*.03)*(highlight?.055:.035);
  c.beginPath();c.moveTo(x-10,0);c.quadraticCurveTo(x+4,y*.43,x,y-23);
  stroke(c,highlight?'#c6f0e5a8':'#d6b7c270',1.5);
  c.save();c.translate(x,y-22);c.rotate(swing);
  ellipse(c,0,1,3.5,4,'#ffe8b0','#c3996c');
  const glass=c.createLinearGradient(-18,0,17,0);
  glass.addColorStop(0,'#4a627e');glass.addColorStop(.34,highlight?'#d4fffa':'#b3dfeb');glass.addColorStop(.53,'#8cbcd19c');glass.addColorStop(1,'#48547d');
  c.beginPath();c.moveTo(-16,24);c.bezierCurveTo(-13,17,-13,7,-5,5);
  c.quadraticCurveTo(0,2,5,5);c.bezierCurveTo(13,8,13,17,16,24);c.closePath();
  fill(c,glass);stroke(c,highlight?'#effff0':'#d0e7df',1.7);
  ellipse(c,0,24,16,3.3,'#47576b','#ffe9b5',1.45);
  line(c,0,22,0,33,'#fbe8c2',1.3);ellipse(c,0,32,2.8,3.4,'#ffd39d');
  c.beginPath();c.moveTo(0,34);c.quadraticCurveTo(-4,41,2,53);c.lineTo(7,48);c.lineTo(4,34);c.closePath();
  fill(c,highlight?'#a2f4e7':'#d7abd5');
  c.restore();
}
function drawChime(c,s) {
  const q=s.chime,diving=s.step==='chimeDive',angle=Math.atan2(q.end.y-q.from.y,q.end.x-q.from.x);
  // A pair of rails fixes the actual dive width once the chime clicks.
  const length=dist(q.from,q.end);
  c.save();c.translate(q.from.x,q.from.y);c.rotate(angle);
  if(!diving){
    const glow=c.createLinearGradient(0,-18,0,18);
    glow.addColorStop(0,'#d8759b00');glow.addColorStop(.5,q.locked?'#ffb2c231':'#dbb4e81c');glow.addColorStop(1,'#d8759b00');
    c.fillStyle=glow;c.fillRect(0,-18,length,36);
    c.setLineDash(q.locked?[]:[7,9]);c.lineDashOffset=-s.time*19;
    for(const side of [-1,1])line(c,0,side*14,length,side*14,q.locked?'#ffb7caad':'#efc9ef75',1.4);
    c.setLineDash([]);chevron(c,length,0,0,'#ffe0c3',10);
  }else{
    const position=dist(q.from,s.b),tail=Math.max(0,position-150);
    for(let k=-1;k<=1;k++) {
      const trail=c.createLinearGradient(tail,0,position+.01,0);
      trail.addColorStop(0,'#d78fde00');trail.addColorStop(1,k?'#ecc4f2cc':'#fff4f9');
      c.beginPath();c.moveTo(tail,k*14);c.quadraticCurveTo((tail+position)/2,k*5+6,position,0);
      stroke(c,trail,k?2:4);
    }
  }c.restore();
  for(const bell of q.bells) {
    const along=(bell.x-q.from.x)*Math.cos(angle)+(bell.y-q.from.y)*Math.sin(angle);
    const across=Math.abs((bell.x-q.from.x)*Math.sin(angle)-(bell.y-q.from.y)*Math.cos(angle));
    const aligned=along>0&&along<=length+20&&across<30;
    windBell(c,bell,s.time,aligned);
    if(aligned){
      const ring=25+(s.time*22)%12;
      ellipse(c,bell.x,bell.y,ring,ring,null,'#bdf2df9c',1.5);
    }
  }
}

function goStone(c,p,r,white) {
  const glow=c.createRadialGradient(p.x-r*.34,p.y-r*.5,.5,p.x,p.y,r);
  glow.addColorStop(0,white?'#fffeeb':'#929daa');glow.addColorStop(.42,white?'#e8e7d2':'#344658');glow.addColorStop(1,white?'#929e9e':'#101b2c');
  ellipse(c,p.x,p.y,r,r*.84,glow,white?'#fefbe3':'#b8c7c6',1.3);
}
function cutMark(c,p,t) {
  c.save();c.translate(p.x,p.y);c.rotate(Math.PI/4);
  c.strokeStyle='#ffe29c';c.lineWidth=2;
  const r=12+Math.sin(t*5)*1.5;c.strokeRect(-r,-r,2*r,2*r);
  c.restore();
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2;line(c,p.x+Math.cos(a)*18,p.y+Math.sin(a)*18,p.x+Math.cos(a)*24,p.y+Math.sin(a)*24,'#fff4b9',1.6);
  }
}
function drawLadder(c,s) {
  const q=s.ladder,points=q.cells,end=points.at(-1),march=s.step==='ladderMarch';
  const current=march?Math.min(points.length-1,Math.floor(s.age/q.beat)):-1;
  for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],active=j>current;
    line(c,a.x,a.y,b.x,b.y,'#162333b8',6);
    line(c,a.x,a.y,b.x,b.y,active?'#e9ddab9e':'#94a8a065',1.8);
    if(active)chevron(c,lerp(a.x,b.x,.61),lerp(a.y,b.y,.61),Math.atan2(b.y-a.y,b.x-a.x),'#f2dcad',5.5);
  }
  for(let i=0;i<points.length;i++){
    const p=points[i],elapsed=march?s.age-i*q.beat:-1;
    if(i<current) {
      ellipse(c,p.x,p.y,15,6,'#14212b66');goStone(c,p,11,i%2===1);
    }else if(i===current) {
      const u=clamp(elapsed/q.beat,0,1);
      ellipse(c,p.x,p.y,37,37,'#ece4c621','#ffdb9a95',1.6);
      ellipse(c,p.x,p.y,13+u*32,5+u*18,null,'#ddd8be9e',2.8*(1-u)+.6);
      goStone(c,p,17+3*(1-u),i%2===1);
    }else {
      ellipse(c,p.x,p.y,11,10,'#14212b7d','#dacfb290',1.2);
      const next=i===current+1;
      if(next) {
        const descent=march?clamp((elapsed+q.beat)/q.beat,0,1):clamp(s.age/s.span,0,1);
        ellipse(c,p.x,p.y,23+12*descent,23+12*descent,null,'#f1cc8a',1.5);
        goStone(c,{x:p.x,y:p.y-9-45*(1-descent*descent)},15,i%2===1);
      }
    }
  }
  if(current<points.length-1)cutMark(c,end,s.time);
}
function drawKo(c,s) {
  const ko=s.ko,active=s.step==='koPulse',age=active?s.age:-Math.max(0,s.span-s.age);
  const pending=ko.launches.findIndex(at=>at>age);
  for(let i=0;i<ko.launches.length;i++) {
    const radius=active?koRadius(ko,s.age,i):null;
    if(radius===null)continue;
    const p=ko.eyes[i%2],attuned=i<ko.held;
    const outline=attuned?'#91d9d1':i%2?'#544f58':'#f0dfbe';
    const main=attuned?'#b4fff2':i%2?'#fff2d5':'#33384c';
    c.save();c.globalAlpha*=clamp((ko.life+ko.launches[i]-age)*3,.12,1);
    ellipse(c,p.x,p.y,radius,radius,null,outline,5.5);ellipse(c,p.x,p.y,radius,radius,null,main,3.5);
    for(let k=0;k<8;k++) {
      const a=k*tau/8+i*.33+.12*s.time;
      c.beginPath();c.arc(p.x,p.y,Math.max(1,radius-6),a,a+.29);stroke(c,main,1.25);
    }
    c.restore();
  }
  const first=ko.eyes[0],second=ko.eyes[1];
  c.save();c.setLineDash([3,9]);c.lineDashOffset=-s.time*18;
  line(c,first.x,first.y,second.x,second.y,ko.held?'#aaf2dc':'#d7ccb899',2.4);c.restore();
  ko.eyes.forEach((p,i)=>{
    const next=pending>=0&&pending%2===i,taken=i<ko.held;
    ellipse(c,p.x,p.y,34,34,taken?'#79ded533':'#182033a3',taken?'#c0ffe4':'#d6d0bb',1.8);
    goStone(c,p,15+i*1.5,i===1);
    if(next) {
      const wait=ko.launches[pending]-age,fraction=1-clamp(wait/1.55,0,1);
      c.beginPath();c.arc(p.x,p.y,31,-Math.PI/2,-Math.PI/2+tau*fraction);
      stroke(c,'#ffdf87',4);
      for(let k=0;k<4;k++) {
        const a=k*tau/4;chevron(c,p.x+Math.cos(a)*38,p.y+Math.sin(a)*38,a+Math.PI,'#ffe09c',4.5);
      }
    }
  });
}

export function drawCatGo(c,s,actors) {
  c.save();
  switch(s.step) {
    case 'loomTell':case 'loomSweep':drawLoom(c,s);break;
    case 'chimeTell':case 'chimeDive':drawChime(c,s);break;
    case 'ladderTell':case 'ladderMarch':drawLadder(c,s);break;
    case 'koTell':case 'koPulse':drawKo(c,s);break;
  }
  c.restore();
}

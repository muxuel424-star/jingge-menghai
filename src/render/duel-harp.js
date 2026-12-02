import { W, H, clamp } from '../sim/systems/duel-common.js';
import { glissY } from '../sim/systems/duel-harp.js';

const tau=2*Math.PI;

function stroke(c,color,width) {
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}

function ellipse(c,x,y,rx,ry,color,width=1,angle=0) {
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,tau);stroke(c,color,width);
}

function gem(c,x,y,size,color) {
  c.beginPath();c.moveTo(x,y-size);c.lineTo(x+size*.56,y);
  c.lineTo(x,y+size);c.lineTo(x-size*.56,y);c.closePath();
  c.fillStyle=color;c.fill();
}

function peg(c,x,y,age,live) {
  // Two nested, open, interlocking loops around the breakable bead.
  c.save();c.translate(x,y);
  const turn=Math.sin(age*3)*.16;
  for(const side of [-1,1]){
    c.beginPath();c.ellipse(side*3,0,6,11,side*.48+turn,.24,5.65);
    stroke(c,'#153e47',4);stroke(c,'#a9fff0',1.6);
  }
  gem(c,0,0,live?7:4,'#eeffda');
  c.restore();
}

function drawGliss(c,m) {
  const live=m.stage==='sweep',dir=m.descending?1:-1;
  const wind=clamp(m.age/m.windup,0,1);
  const yAt=x=>live?glissY(m,x):(m.descending?19:H-19)+Math.sin(x*.027+m.age*10)*3*wind;
  const intervals=[];
  let last=0;
  for(const pegX of m.pegs){intervals.push([last,pegX-m.gap]);last=pegX+m.gap;}
  intervals.push([last,W]);

  if(!live){
    for(const x of m.pegs){
      const y=yAt(x);
      c.setLineDash([2,10]);c.beginPath();c.moveTo(x,y+dir*15);c.lineTo(x,y+dir*(90+55*wind));
      stroke(c,'#99e5de99',1.5);c.setLineDash([]);
    }
  }
  for(const [start,end] of intervals){
    // The string has real gaps: the painted fringe and the damage interval stop together.
    c.beginPath();c.moveTo(start,yAt(start));
    for(let x=start+4;x<end;x+=4)c.lineTo(x,yAt(x));
    c.lineTo(end,yAt(end));
    stroke(c,live?'#fead422b':'#d7a54a22',live?33:11);
    stroke(c,'#55382c',live?8:5);
    stroke(c,live?'#ffd77e':'#d7a955',live?4.6:2.4);
    for(const strand of [-1,1]){
      c.beginPath();
      for(let x=start;x<end+3;x+=3){
        const xx=Math.min(x,end),phase=(xx-start)/(end-start);
        const envelope=Math.sin(Math.PI*phase);
        const osc=Math.sin(xx*.097+m.age*11)*strand*(live?6:3)*envelope;
        const yy=yAt(xx)+osc;
        if(x===start)c.moveTo(xx,yy);else c.lineTo(xx,yy);
      }
      stroke(c,strand>0?'#fff3be':'#f9a85e',live?1.7:1);
    }
    const chevrons=Math.max(1,Math.round((end-start)/78));
    for(let j=0;j<chevrons;j++){
      const x=start+(end-start)*(j+.5)/chevrons,y=yAt(x)+dir*(live?-12:20+9*wind);
      c.beginPath();c.moveTo(x-4,y-dir*5);c.lineTo(x,y);c.lineTo(x+4,y-dir*5);
      stroke(c,live?'#ffd08ea0':'#ffd489',1.6);
    }
    for(const endX of [start,end]){
      if(endX>0&&endX<W)gem(c,endX,yAt(endX),5,'#ffe3ab');
    }
  }
  for(const x of m.pegs)peg(c,x,yAt(x),m.age,live);
}

function resonator(c,m) {
  const {x,y}=m.socket;
  const tuned=m.notes.some(n=>Math.hypot(n.x-x,n.y-y)<m.radius+8);
  c.save();c.translate(x,y);
  const size=tuned?21:16;
  ellipse(c,0,18,29,7,'#0e263baf',4);
  ellipse(c,0,18,27,6,'#d6b15b',1.8);
  // A solid, recognisable tuning fork, with a crystal suspended between its tines.
  c.beginPath();c.moveTo(-10,-17);c.lineTo(-10,-2);c.quadraticCurveTo(-10,8,0,8);
  c.quadraticCurveTo(10,8,10,-2);c.lineTo(10,-17);c.moveTo(0,8);c.lineTo(0,18);
  stroke(c,'#523f38',8);stroke(c,'#f6c977',4);stroke(c,'#fff4bc',1.3);
  gem(c,0,-7+Math.sin(m.age*5)*2,tuned?8:6,'#b6ffea');
  for(const sign of [-1,1]){
    const t=Math.sin(m.age*5)*2;
    c.beginPath();c.moveTo(sign*(size+t),-17);c.quadraticCurveTo(sign*(size+7+t),-8,sign*(size+t),2);
    stroke(c,tuned?'#deffe1':'#80e1d5ac',tuned?2:1.4);
  }
  c.restore();
}

function musicNote(c,x,y,i,color) {
  c.save();c.translate(x,y);
  c.fillStyle='#112b3c';c.beginPath();c.arc(0,0,13,0,tau);c.fill();
  ellipse(c,0,0,13,13,color,1.4);
  c.fillStyle=color;c.beginPath();c.ellipse(-3,3,3.8,2.6,-.34,0,tau);c.fill();
  c.beginPath();c.moveTo(0,3);c.lineTo(0,-7);c.quadraticCurveTo(8,-5,5,-1);
  if(i>0){c.moveTo(0,-3);c.quadraticCurveTo(7,-1,5,2);}
  stroke(c,color,1.6);c.restore();
}

function soundprint(c,m,n,i) {
  const {x,y,color}=n,r=m.radius,remaining=n.at-m.age;
  c.save();
  if(n.fired){
    const fade=clamp(-remaining/.42,0,1);
    if(fade>=1){c.restore();return;}
    c.globalAlpha=1-fade;
    const flash=c.createRadialGradient(x,y,1,x,y,r);
    flash.addColorStop(0,'#fff6cf99');flash.addColorStop(.72,color+'55');flash.addColorStop(1,color+'00');
    c.fillStyle=flash;c.fillRect(x-r,y-r,r*2,r*2);
    ellipse(c,x,y,r*(.6+.4*fade),r*(.6+.4*fade),color,4*(1-fade)+1);
    for(let j=0;j<12;j++){
      const a=j*tau/12+i,rr=r*(.77+fade*.35);
      gem(c,x+Math.cos(a)*rr,y+Math.sin(a)*rr,4*(1-fade)+1,color);
    }
  }else{
    const intensity=1-clamp(remaining/1.15,0,1);
    c.beginPath();c.arc(x,y,r,0,tau);
    c.fillStyle=color+(intensity>.55?'32':'1c');c.fill();
    stroke(c,'#15303f',3.7);stroke(c,color,1.5+intensity);
    c.setLineDash([2,8]);ellipse(c,x,y,r-5,r-5,color,1);c.setLineDash([]);
    const countdown=clamp(1-remaining/(n.at-m.recordAt[i]),0,1);
    c.beginPath();c.arc(x,y,r-9,-Math.PI/2,-Math.PI/2+tau*countdown);
    stroke(c,'#fff4cb',3);
    for(let j=0;j<4;j++){
      const a=j*tau/4+Math.PI/4;
      gem(c,x+Math.cos(a)*r,y+Math.sin(a)*r,4+intensity*2,color);
    }
    musicNote(c,x,y,i,color);
  }
  c.restore();
}

function drawReprise(c,s,m) {
  for(const [i,n] of m.notes.entries())soundprint(c,m,n,i);
  resonator(c,m);
  const next=m.recordAt[m.notes.length];
  if(next===undefined)return;
  const left=next-m.age;
  if(left<0||left>.78)return;
  const {x,y}=s.p,r=20+left*46;
  for(let k=0;k<4;k++){
    const a=k*tau/4+.18;
    c.beginPath();c.arc(x,y,r,a,a+.7);stroke(c,'#c8fff4',2.1);
  }
}

export function drawHarp(c,s) {
  const m=s.harpMove;
  if(!m)return;
  c.save();c.lineCap='round';c.lineJoin='round';
  if(m.kind==='gliss')drawGliss(c,m);
  else drawReprise(c,s,m);
  c.restore();
}

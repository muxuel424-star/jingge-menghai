import {W,H,clamp,lerp,bell,eaves,strings} from '../sim/systems/duel-common.js';
import {duelBodyScale} from '../sim/systems/duel-pose.js';
import {fanOrigin,tailReach} from '../sim/systems/chart-duel.js';
import {loomGate} from '../sim/systems/duel-cat-go.js';
const tau=2*Math.PI;
const limit=x=>clamp(x,0,1);
function oval(c,x,y,rx,ry,ink,edge,width=1){
  c.beginPath();c.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,tau);
  if(ink){c.fillStyle=ink;c.fill();}if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke();}
}
function stroke(c,col,w){c.strokeStyle=col;c.lineWidth=w;c.stroke();}
function bellChamber(c,s){
  if(s.step==='aim'||s.step==='run'){
    for(const sign of [-1,1]){
      c.beginPath();
      for(let x=12;x<W;x+=9){const y=s.lane+sign*(24+Math.sin(x*.027-s.time*7)*2.8);x===12?c.moveTo(x,y):c.lineTo(x,y);}
      stroke(c,'#512923',3);stroke(c,'#ffb98a',1.45);
    }
  }
  const t=s.time-s.score.bellAt;
  if(t>=2.5)return;
  c.save();c.translate(bell.x,bell.y-60);c.rotate(Math.sin(t*10.7)*.44*Math.exp(-1.6*t));
  // Model the bell lip in front of the painted bell. Lip and clapper swing
  // around the hanging eye; ripples stay in water after the bell has moved.
  const metal=c.createLinearGradient(-42,0,42,0);
  metal.addColorStop(0,'#57412d');metal.addColorStop(.3,'#d6ac55');metal.addColorStop(.55,'#846038');metal.addColorStop(.84,'#b8954b');metal.addColorStop(1,'#4e3d2d');
  c.beginPath();c.moveTo(-13,1);c.quadraticCurveTo(-31,12,-32,40);c.quadraticCurveTo(-34,53,-43,61);
  c.quadraticCurveTo(0,73,43,61);c.quadraticCurveTo(32,49,31,38);c.quadraticCurveTo(28,11,13,1);c.closePath();
  c.fillStyle=metal;c.fill();stroke(c,'#513a2c',2);
  oval(c,0,61,42,7,'#4d3b2d','#e9c57a',2);oval(c,Math.sin(t*14)*8,62,7,7,'#99703e');
  for(let i=-1;i<=1;i++){oval(c,i*17,33,4,4,null,'#edd196',1.5);}
  c.restore();
  for(let j=0;j<3;j++){const u=(t-j*.16)/1.32;if(u<0||u>1)continue;
    c.save();c.globalAlpha=(1-u)*.9;oval(c,bell.x,bell.y,19+u*236,8+u*119,null,'#ffdd89',3.5*(1-u)+.7);c.restore();
  }
  for(let i=0;i<14;i++){const u=limit((t-i*.016)/1.38),a=i*2.4;
    if(u<=0||u>=1)continue;oval(c,bell.x+Math.cos(a)*u*(30+i*5),bell.y-u*(54+i*4)+Math.sin(a)*12,2.4,3.4,null,'#ddf6ed',1.2);}
}
function porcelainKiln(c,s){
  // Background vessels have intact, cracked and shattered silhouettes tied
  // to the three destructible shields, even after the next attack begins.
  for(let j=0;j<3;j++){
    const x=92+j*42,y=H-42;
    c.save();c.translate(x,y);const broken=Boolean(s.score.broken&(1<<j));
    c.globalAlpha=.72;c.fillStyle='#d7e7e3';c.strokeStyle='#405e8c';c.lineWidth=1.7;
    c.beginPath();c.moveTo(-7,-34);
    if(broken){c.moveTo(-13,-6);c.lineTo(-8,-11);c.lineTo(-3,-5);c.lineTo(3,-15);c.lineTo(11,-9);}
    else{c.lineTo(7,-34);c.quadraticCurveTo(4,-27,9,-23);c.quadraticCurveTo(22,-12,12,-3);}
    c.lineTo(8,1);c.lineTo(-9,1);c.quadraticCurveTo(-19,-8,-13,-18);
    if(!broken)c.quadraticCurveTo(-4,-26,-7,-34);c.closePath();c.fill();c.stroke();
    oval(c,0,-6,7,2,null,'#466c9a',1.3);if(!broken)oval(c,0,-18,4,4,null,'#577eae',1.5);c.restore();
  }
  for(const q of s.shots){
    c.save();c.translate(q.x,q.y);c.rotate(Math.atan2(q.vy,q.vx));
    for(let i=1;i<=3;i++){c.globalAlpha=.29/i;const x=-i*12;
      c.beginPath();c.moveTo(x-5,-3);c.quadraticCurveTo(x+4,-8,x+9,2);stroke(c,'#cfedff',2.8);
      oval(c,x,-2,2,1.6,null,'#7da5dc',1.2);}
    c.restore();
  }
  for(const f of s.fx)if(f.kind==='chips'){
    const u=limit(f.t/f.life),n=3+(Math.abs(Math.round(f.x+f.y))%5);
    for(let j=0;j<n;j++){const a=j*tau/n;
      c.save();c.translate(f.x+Math.cos(a)*u*69,f.y+Math.sin(a)*u*36+32*u*u);c.rotate(a+u*4);
      c.globalAlpha=1-u;c.beginPath();c.moveTo(-6,-4);c.lineTo(6,-2);c.lineTo(-2,6);c.closePath();
      c.fillStyle='#f4f2e5';c.fill();stroke(c,'#46689a',1);c.beginPath();c.moveTo(-4,0);c.quadraticCurveTo(-1,-4,3,-1);stroke(c,'#537cab',1.5);c.restore();}
  }
}
function puppets(c,s){
  if(s.step==='silk')for(const i of s.copies){
    if(i===s.real)continue;
    const a=eaves[i],b=eaves[s.real];c.beginPath();c.moveTo(a.x,a.y+36);
    c.bezierCurveTo(a.x,a.y+65,(a.x+b.x)/2,b.y+69,b.x,b.y+23);
    stroke(c,'#281a4066',2.7);stroke(c,'#dab0ed96',.9);
  }
  if(s.step==='pounce'){
    const u=limit(s.age/s.span),a=eaves[s.real];
    for(let j=0;j<6;j++){
      c.save();c.globalAlpha=1-u;c.translate(a.x+(j-2.5)*u*17,a.y+26+u*u*(68+j*11));c.rotate(u*(j-3));
      c.fillStyle=j%2?'#8f819d':'#594e74';c.fillRect(-5,-2,12,4);c.restore();
    }
  }
  for(const f of s.fx)if(f.kind==='chips'){
    const u=f.t/f.life;for(let j=0;j<9;j++){
      c.save();c.translate(f.x+Math.cos(j*2.4)*u*60,f.y-u*28+u*u*67+Math.sin(j*2.4)*17);
      c.rotate(j+4*u);c.globalAlpha=1-u;c.fillStyle=j%2?'#dac5ef':'#ddb4d3';c.fillRect(-3,-1.6,9,3.4);c.restore();}
  }
}
function goBoard(c,s){
  for(const f of s.fields)if((f.kind==='row'||f.kind==='col')&&f.age<f.tell){
    for(let i=0;i<12;i++){const a=(Math.sin(f.age*9+i*.43)+1)/2;
      oval(c,f.kind==='row'?52+i*78:f.x,f.kind==='row'?f.y:34+i*44,2+a*2,2+a*2,'#e6e5b5');}
  }
  for(const f of s.fx){
    const u=limit(f.t/f.life);
    if(f.kind==='impact'){c.save();c.globalAlpha=(1-u)*.55;c.fillStyle='#eec48a';c.fillRect(f.x-39,f.y-35,78,70);c.restore();}
    if(f.kind==='ink'&&s.step==='open'){
      const x=lerp(f.x,s.b.x+(s.b.dir||-1)*12,u),y=lerp(f.y,s.b.y-8,u)-Math.sin(u*Math.PI)*62;
      oval(c,x,y,10*(1-u)+1,7*(1-u)+1,f.x%2?'#eee9d3':'#202e3d','#c8c8b7',1);
    }
  }
}
function harpHall(c,s,room){
  strings.forEach((y,j)=>{
    const t=s.time-s.score.plucks[j];if(t>1.6)return;
    c.beginPath();for(let x=25;x<=935;x+=8){
      const yy=y+12*Math.exp(-3.3*t)*Math.sin(x*.043-t*21)*Math.sin(Math.PI*(x-25)/910);
      x===25?c.moveTo(x,yy):c.lineTo(x,yy);
    }stroke(c,'#ffdb89',1.8);
  });
  if(room)for(const q of s.shots){
    const x=clamp(q.x,0,W-10),sx=x/W*room.width;
    for(const [top,bottom] of [[0,q.gap-57],[q.gap+57,H]]){
      if(bottom<=top)continue;c.save();c.globalAlpha=.5;
      c.drawImage(room,sx,top/H*room.height,8/W*room.width,(bottom-top)/H*room.height,x+5*Math.sin(s.time*9),top,10,bottom-top);
      c.restore();
    }
  }
  if(s.dark){const a=Math.sin(s.meter*Math.PI)*.12;c.save();c.translate(779,29);c.rotate(a);
    c.beginPath();c.moveTo(0,0);c.lineTo(0,51);stroke(c,'#e9c989',1.4);oval(c,0,58,8,13,'#ffd684','#745a3d',2);c.restore();}
  const f=s.fx.find(e=>e.kind==='chord');
  if(f)for(let i=0;i<5;i++){const xx=55+i*199,y=Math.sin(f.t*48+i)*4*(1-f.t/f.life);
    c.beginPath();c.moveTo(xx,72+y);c.quadraticCurveTo(xx+18,9+y,xx+69,5+y);stroke(c,'#ffe7ba9e',3.5);}
}
const effects=[bellChamber,porcelainKiln,puppets,goBoard,harpHall];
// Three silhouettes as well as three colours: broken red X at impact,
// an open blue pair of fins at a safe passage, and a gold diamond at a counter.
function readMark(c,p,kind,t){
  if(!p)return;
  const x=p.x,y=p.y,z=1+.1*Math.sin(t*5),ink=['#ff837c','#84ddff','#ffe492'][kind];
  c.save();c.translate(x,y);c.scale(z,z);c.beginPath();
  if(kind===0){for(const [a,b] of [[-1,-1],[1,1],[-1,1],[1,-1]]){c.moveTo(4*a,4*b);c.lineTo(10*a,10*b);}}
  if(kind===1){for(const sign of [-1,1]){c.moveTo(sign*12,-7);c.lineTo(sign*17,0);c.lineTo(sign*12,7);}}
  if(kind===2){c.moveTo(0,-9);c.lineTo(7,0);c.lineTo(0,9);c.lineTo(-7,0);c.closePath();}
  stroke(c,'#203449',4);stroke(c,ink,2);c.restore();
}
function readWater(c,s){
  if(!['tell','charge'].includes(s.score.beat))return;
  const a=s.runnerPotter;let danger,safe,counter;const pos=(x,y)=>({x,y});
  switch(s.step){
    case 'aim':danger=pos(s.p.x,s.lane);safe=pos(s.p.x,s.lane+(s.lane>H/2?-72:72));if(!s.ringCool)counter=bell;break;
    case 'relayTell':counter=a.flag;danger=a.leg?a.end:pos((a.origin.x+a.flag.x)/2,(a.origin.y+a.flag.y)/2);break;
    case 'surgeTell':safe=pos(a.center.x+Math.cos(a.gap)*91,a.center.y+Math.sin(a.gap)*91);break;
    case 'fanTell':{const hand=fanOrigin(s.b);safe=pos(hand.x+Math.cos(s.angle)*92,hand.y+Math.sin(s.angle)*92);break;}
    case 'kilnTell':safe=pos(64+69*clamp(Math.round((s.p.x-64)/69),0,12),86);break;
    case 'jarTell':counter=a.jars[a.cracked];danger=a.jars[(a.cracked+1)%3];break;
    case 'glazeTell':danger=pos(a.dir>0?92:W-92,a.y);safe=pos(s.p.x,a.y+(a.y>H/2?-1:1)*(a.half+26));break;
    case 'silk':counter=s.anchor;break;
    case 'tailTell':safe=pos(s.b.x-s.b.dir*tailReach*.62,s.b.y);danger=pos(s.b.x+s.b.dir*tailReach*.62,s.b.y);break;
    case 'loomTell':{const gate=loomGate(s,0);safe=gate;counter=pos(gate.x,gate.y+gate.half);break;}
    case 'chimeTell':danger=s.chime.end;for(const b of s.chime.bells)readMark(c,b,2,s.time);break;
    case 'trace':counter=s.liberty;break;
    case 'drop':danger=s.drop;break;
    case 'ladderTell':counter=s.ladder.cells.at(-1);danger=s.ladder.cells[0];break;
    case 'koTell':counter=s.ko.eyes[0];break;
    case 'music':{
      const m=s.harpMove;
      if(m?.kind==='gliss')for(const x of m.pegs)readMark(c,pos(x,m.descending?45:H-45),1,s.time);
      else if(m?.kind==='reprise')counter=m.socket;
      else safe=pos(143,strings[s.activeString]);
      break;
    }
  }
  readMark(c,danger,0,s.time);readMark(c,safe,1,s.time);readMark(c,counter,2,s.time);
}
export function drawSignatures(c,s,actors,room){
  if(!s.score)return;c.save();effects[s.id](c,s,room);
  readWater(c,s);
  const age=s.time-s.score.start,beat=s.score.beat;
  c.save();c.translate(s.b.x,s.b.y);c.scale(duelBodyScale,duelBodyScale);
  if(beat==='charge'){
    for(let i=0;i<9;i++){const u=(s.time*1.6+i/9)%1,a=i*2.39;
      oval(c,Math.cos(a)*58*(1-u),Math.sin(a)*38*(1-u),.9+u,1.6,s.accent);}
    oval(c,0,16,25+3*Math.sin(age*8),7,null,s.accent,1);
  }
  if(beat==='strike'&&age<.19){
    const u=age/.19;for(let i=0;i<6;i++){const x=-s.b.dir*(26+i*6),y=(i-2.5)*9;
      c.globalAlpha=(1-u)*.65;c.beginPath();c.moveTo(x,y);c.lineTo(x-s.b.dir*(21+u*30),y+(i-2)*1.3);stroke(c,s.accent,1.4);}
  }
  c.restore();
  if(actors.effects&&['strike','settle'].includes(beat)&&age<.6){
    const atlas=actors.effects,frame=Math.min(15,Math.floor(age/.6*16)),n=atlas.width/4;
    const p=s.step==='drop'&&s.drop?s.drop:s.b;
    c.globalAlpha=(beat==='strike'?.82:.54)*(1-limit(age/.75));const size=(84+s.id*3)*(p===s.b?duelBodyScale:1);
    c.drawImage(atlas,(frame%4)*n,(s.id*4+Math.floor(frame/4))*n,n,n,p.x-size*.5,p.y-size*.67,size,size);
  }
  c.restore();
}

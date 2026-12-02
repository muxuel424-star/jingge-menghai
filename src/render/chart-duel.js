import { duelFrame, worldToDuel } from '../sim/systems/duel-stage.js';
import { duelBodyScale } from '../sim/systems/duel-pose.js';
import { fanOrigin, tailReach } from '../sim/systems/chart-duel.js';
import { barrierEdge, fieldHalfWidth, stoneImpactRadius } from '../sim/systems/duel-common.js';
import { W,H,clamp,lerp,bell,bells,plates,eaves,grid,strings } from '../sim/systems/duel-common.js';
import { drawRunnerPotter } from './duel-runner-potter.js';
import { drawCatGo } from './duel-cat-go.js';
import { drawHarp } from './duel-harp.js';
import { drawSignatures } from './duel-signatures.js';
const tau=Math.PI*2;
function poly(c,pts,fill,edge,width=1){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}}
function line(c,x,y,xx,yy,col,w=2){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke()}
function oval(c,x,y,rx,ry,fill,stroke,w=2){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,tau);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}}
function arc(c,x,y,r,a,b,col,width){c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=col;c.lineWidth=width;c.stroke()}
function sigil(c,x,y,r,col,t=0){c.save();c.translate(x,y);c.rotate(t);for(let j=0;j<4;j++)arc(c,0,0,r,j*Math.PI/2+.12,j*Math.PI/2+.82,col,2.1);c.restore()}
function ribbon(c,a,b,offset,t,col,amp=5,width=2){
  const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;c.beginPath();
  for(let i=0;i<=40;i++){const u=i/40,sway=offset+amp*Math.sin(u*Math.PI)*Math.sin(u*13-t*8);const x=a.x+u*dx-dy/l*sway,y=a.y+u*dy+dx/l*sway;i?c.lineTo(x,y):c.moveTo(x,y)}
  c.strokeStyle=col;c.lineWidth=width;c.stroke();
}
function rushWake(c,s){
  const u=clamp(s.age/s.span,0,1),reach=38+125*Math.sin(Math.PI*u)**.6;
  c.save();c.translate(s.b.x,s.b.y);c.scale(s.b.dir*duelBodyScale,duelBodyScale);
  const wake=c.createLinearGradient(-reach,0,-18,0);
  wake.addColorStop(0,'#8fdfcf00');wake.addColorStop(.6,'#acdaca72');wake.addColorStop(1,'#f4ffeea8');
  for(const side of [-1,1]){
    const crest=side*(11+4*Math.sin(s.time*12)),end=side*21;
    c.beginPath();c.moveTo(-18,end);c.bezierCurveTo(-54,crest,-reach*.8,end*1.28,-reach,crest*.64);
    c.bezierCurveTo(-reach*.66,end*1.65,-50,crest*.4,-18,end+side*4);c.closePath();c.fillStyle=wake;c.fill();
  }
  c.restore();
}
function grokVfx(c,s){
  const b=s.b,t=s.time;sigil(c,bell.x,bell.y,27,s.ringCool?'#81908c':'#f6d486',t*.28);
  if(s.ringCool)arc(c,bell.x,bell.y,31,-1.57,-1.57+tau*(1-s.ringCool/8),'#f4d385',2);
  if(s.step==='aim'||s.step==='run'){
    const go=s.step==='run',locked=go||s.span-s.age<=.43;
    const y=s.lane,trail=c.createLinearGradient(0,y-20,0,y+20);trail.addColorStop(0,'#90ead000');trail.addColorStop(.5,go?'#c6f0b84b':'#f2786066');trail.addColorStop(1,'#90ead000');
    c.fillStyle=trail;c.fillRect(0,y-20,W,40);
    c.save();c.setLineDash(locked?[]:[12,11]);line(c,36,y+15,924,y+15,locked?'#ffae87':'#fdefb0',2);c.restore();
    for(let j=0;j<18;j++){
      const x=(((j*61+t*(go?410:78)*b.dir)%W)+W)%W,yy=y+Math.sin(j*2+t*7)*8;
      c.save();c.translate(x,yy);c.scale(b.dir,1);poly(c,[[7,0],[0,-2.6],[-4,0],[-8,-3],[-8,3],[-4,0],[0,2.6]],go?'#efffd6':'#e8eac2aa');c.restore()
    }
    if(go)rushWake(c,s);
  }
}
function qwenVfx(c,s){
  plates.forEach((o,j)=>{c.save();const hp=s.plateHp[j];c.globalAlpha=hp?1:.5;
    if(hp<3){for(let k=hp;k<3;k++){const x=o.x+(k-1)*o.rx*.44;line(c,x-8,o.y-15,x+5,o.y,'#26344a',3);line(c,x+5,o.y,x-1,o.y+15,'#26344a',2)}}
    for(let k=0;k<3;k++)oval(c,o.x+(k-1)*11,o.y+o.ry+6,3.5,3.5,k<hp?'#dbf7ff':'#294154','#507b91',1);
    c.restore()});
  bells.forEach((o,j)=>{const on=s.bellsLit.includes(j);sigil(c,o.x,o.y,26,s.ringCool?'#86969e':on?'#ffe392':'#bde8ffbb',s.time*(on?1.3:.25));if(on)oval(c,o.x,o.y,32,32,null,'#ffe392',2)});
  if(s.step==='fanTell'){
    const lift=clamp(s.age/s.span,0,1),hand=fanOrigin(s.b);
    for(let k=-2;k<=2;k++){
      const a=s.angle+k*(.12+.14*lift),d=25+lift*11;
      c.save();c.translate(hand.x+Math.cos(a)*d,hand.y+Math.sin(a)*d);c.rotate(a);c.globalAlpha=.36+.61*lift;
      c.beginPath();c.moveTo(-8,-3);c.quadraticCurveTo(0,-10,11,0);c.quadraticCurveTo(0,-3,-8,3);c.closePath();
      c.fillStyle='#edf5e8';c.fill();c.strokeStyle='#406299';c.lineWidth=1.15;c.stroke();
      arc(c,1,1,4,.98*Math.PI,1.74*Math.PI,'#6682b5',1);c.restore();
    }
    c.save();c.translate(hand.x,hand.y);c.rotate(s.angle);for(const a of [-.76,-.48,-.24,.24,.48,.76]){c.save();c.rotate(a);line(c,32,0,80+s.age*56,0,'#b6d9ff',1.6);c.restore()}
    c.restore()
  }else if(s.step==='kilnTell'){for(let j=0;j<14;j++){const x=30+j*69;poly(c,[[x-4,10],[x+4,10],[x,24]],'#f7d7c3')}}
  for(const q of s.shots){c.save();c.translate(q.x,q.y);c.rotate(Math.atan2(q.vy,q.vx));c.beginPath();c.moveTo(-15,-8);c.quadraticCurveTo(13,-10,15,6);c.quadraticCurveTo(0,-2,-15,-8);
    c.fillStyle=q.turned?'#e4c5ff':'#edfcff';c.fill();c.strokeStyle='#334d87';c.lineWidth=1.8;c.stroke();
    c.beginPath();c.moveTo(-12,-6);c.quadraticCurveTo(-4,-8,4,-3);c.strokeStyle='#365d97';c.lineWidth=1.25;c.stroke();
    c.globalAlpha=.45;line(c,-9,-2,-26,-2,q.turned?'#db9bff':'#9ed7ff',2);c.restore()}
}
function catVfx(c,s,actors){
  if(s.step==='silk'){
    for(const n of s.copies){const e=eaves[n],real=n===s.real;
      actors.draw(c,s,e.x,e.y,real?.92:.42,s.time*(real?1.12:.88)+n*.13);
      const a=real?s.anchor:{x:e.x+(e.x>470?-122:122),y:e.y>300?e.y-62:e.y+62};
      c.save();if(!real)c.setLineDash([7,10]);
      ribbon(c,e,a,0,s.time,real?'#3d2258':'#b99ac491',real?9:0,real?5:2.4);
      if(real){ribbon(c,e,a,0,s.time,'#ffdbff',9,s.reveal>0?3.6:1.9);sigil(c,a.x,a.y,13,'#f1c1ff',s.time);for(let k=0;k<3;k++){let u=(s.time*1.6+k/3)%1;oval(c,lerp(e.x,a.x,u),lerp(e.y,a.y,u),2.1,2.1,'#fff4ff')}}
      c.restore()
    }
    if(s.span-s.age<.75){const a=eaves[s.real];c.save();c.setLineDash([4,7]);c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo((a.x+s.aim.x)/2,clamp(Math.min(a.y,s.aim.y)-89,20,H-20),s.aim.x,s.aim.y);c.strokeStyle='#ffb8db';c.stroke();c.restore()}
  }else if(s.step==='pounce'){
    const start=eaves[s.real],u=clamp(s.age/s.span,0,1),a=Math.max(0,u-.37);
    const curve=t=>({x:(1-t)**2*start.x+2*t*(1-t)*s.curve.x+t*t*s.aim.x,
      y:(1-t)**2*start.y+2*t*(1-t)*s.curve.y+t*t*s.aim.y});
    for(let i=0;i<3;i++){
      const f=curve(a),shift=(i-1)*4.6,head=curve(u);
      const trail=c.createLinearGradient(f.x,f.y,head.x+.01,head.y+.01);
      trail.addColorStop(0,'#dba2ec00');trail.addColorStop(1,i===1?'#ffe3ffda':'#df9ceba0');
      c.beginPath();c.moveTo(f.x,f.y+shift);
      for(let k=1;k<=12;k++){const t=k/12,pt=curve(lerp(a,u,t));c.lineTo(pt.x,pt.y+shift*(1-t)+Math.sin(t*Math.PI)*shift);}
      c.strokeStyle=trail;c.lineWidth=i===1?3.2:1.3;c.stroke();
    }
  }else if(s.step==='tailTell'||s.step==='tail'){
    const a=s.b.dir>0?-Math.PI/2:Math.PI/2;arc(c,s.b.x,s.b.y,tailReach-1,a,a+Math.PI,s.step==='tail'?'#fbe0ff':'#dc98cf',s.step==='tail'?9:2);
    arc(c,s.b.x,s.b.y,tailReach-9,a+.2,a+Math.PI-.2,'#b271ce',2.5)
  }
}
function stone(c,x,y,isWhite,z=1){
  const r=13*z,g=c.createRadialGradient(x-r*.3,y-r*.6,0,x,y,r);g.addColorStop(0,isWhite?'#fffee6':'#859ba8');g.addColorStop(.42,isWhite?'#e2e2cf':'#263444');g.addColorStop(1,isWhite?'#989f9c':'#0b1722');
  oval(c,x,y,r,r*.83,g,isWhite?'#f5ecd4':'#748893',1.3);arc(c,x,y-1,r*.74,3.45,4.72,isWhite?'#fff9eb':'#b3c5ce',1.6);
}
function zhipuVfx(c,s){
  const active=['trace','drop'].includes(s.step);if(!active)return;
  c.save();c.fillStyle='#091d2e60';c.fillRect(89,102,783,386);
  for(let row=0;row<5;row++)line(c,126,grid(0,row).y,838,grid(0,row).y,'#e9e3c381',1);
  for(let col=0;col<9;col++)line(c,grid(col,0).x,138,grid(col,0).x,450,'#e9e3c381',1);c.restore();
  s.white.forEach(p=>stone(c,p.x,p.y,true));s.black.forEach(p=>stone(c,p.x,p.y,false,1.15));
  const l=s.liberty;sigil(c,l.x,l.y,21+Math.sin(s.time*4)*2,'#ffdd80',s.time*.38);
  line(c,l.x-9,l.y,l.x+9,l.y,'#ffe0a0',2);line(c,l.x,l.y-9,l.x,l.y+9,'#ffe0a0',2);
  const aim=s.step==='drop'?s.drop:s.target;if(!aim)return;
  if(s.step==='trace'){
    const u=clamp(s.age/s.span,0,1),x=s.b.x+s.b.dir*(38+5*u)*duelBodyScale,y=s.b.y-(12+10*u)*duelBodyScale;
    c.save();c.globalAlpha=.5+.5*u;
    oval(c,x,y+7,13,4,'#14263155');stone(c,x,y,false,.7);
    arc(c,x,y,16,s.time*.85,s.time*.85+Math.PI*1.38,'#f5ebc9bb',1.3);c.restore();
  }
  c.save();c.setLineDash(s.step==='drop'?[]:[5,6]);oval(c,aim.x,aim.y,stoneImpactRadius,stoneImpactRadius,'#f4e8d41b','#fff4df',2);c.restore();
  if(s.step==='drop'){const u=clamp(s.age/s.span,0,1);stone(c,aim.x,aim.y-180*(1-u*u),true,2.15);oval(c,aim.x,aim.y,10+18*u,4+8*u,'#ffffff4f')}
}
function claudeVfx(c,s){
  const t=s.time,phase=s.meter%1;
  if(s.step==='music'&&phase<.48){
    const hand={x:s.b.x+s.b.dir*31*duelBodyScale,y:s.b.y-duelBodyScale},contact={x:s.b.x+s.b.dir*104,y:strings[s.activeString]};
    c.save();c.globalAlpha=1-phase/.48;
    ribbon(c,hand,contact,0,t,'#ffd886',8*(1-phase/.48),2.3);
    ribbon(c,hand,contact,0,t+.16,'#fff4d2',5*(1-phase/.48),1);
    for(let i=0;i<2;i++)oval(c,contact.x,contact.y,8+phase*67+i*5,3+phase*14+i*1.8,null,'#f8dfaa',1.2);
    c.restore();
  }
  if(s.dark){c.fillStyle='#080c25a8';c.fillRect(-W,-H,W*3,H*3);const g=c.createLinearGradient(20,0,s.b.x,0);g.addColorStop(0,'#f9d8872e');g.addColorStop(1,'#ffd77075');
    c.fillStyle=g;c.fillRect(0,s.lampY-76,W,152);
    line(c,0,s.lampY-76,W,s.lampY-76,'#eacb805c',1);line(c,0,s.lampY+76,W,s.lampY+76,'#eacb805c',1)}
  strings.forEach((y,j)=>{const hot=s.activeString===j;
    ribbon(c,{x:25,y},{x:934,y},0,t,hot?'#3d2c24':'#b4804933',hot?6:1,hot?6:2);
    ribbon(c,{x:25,y},{x:934,y},0,t,hot?'#fff0af':'#eac380',hot?6:1,hot?2.4:1);
    if(hot){const x=116;oval(c,x,y,13,13,'#413e3a','#ffe9a8',2);
      oval(c,x,y,13+(1-phase)*29,13+(1-phase)*29,null,'#ffe9a8',2.5);
      for(let k=0;k<5;k++){const xx=30+((t*167+k*174)%895);poly(c,[[xx-4,y],[xx,y-3],[xx+4,y],[xx,y+3]],'#fff5c5')}}
    else if(s.nextString===j)arc(c,116,y,13,-Math.PI*.7,Math.PI*.7,'#f7dd9c',2);
  });
  for(const q of s.shots){for(const [start,end] of [[0,q.gap-57],[q.gap+57,H]]){c.beginPath();let drawing=false;
    for(let y=start;y<=end;y+=4){
      const x=q.x+Math.sin(y/37+t*4)*5;
      if(q.x<barrierEdge(s,y,-1)){drawing=false;continue;}
      if(drawing)c.lineTo(x,y);else c.moveTo(x,y);
      drawing=true;
    }c.strokeStyle='#b9e7fa';c.lineWidth=3.2;c.stroke()}}
}
function accentsFx(c,s){
  for(const f of s.fx){const u=f.t/f.life;c.save();c.globalAlpha=1-u;
    if(f.kind==='chord'){for(let k=-1;k<=1;k++)ribbon(c,{x:0,y:f.y},{x:W,y:f.y},k*6,f.t*3,'#fff4be',23*(1-u),2.6)}
    else if(f.kind==='wave')oval(c,f.x,f.y,9+u*103,8+u*73,null,f.color,3*(1-u)+.6);
    else if(f.kind==='impact'||f.kind==='ink'){const r=10+u*51;oval(c,f.x,f.y,r,r*.47,'#192c3e88',f.color,2);for(let j=0;j<8;j++){const a=j*2.4;oval(c,f.x+Math.cos(a)*u*66,f.y+Math.sin(a)*u*24,2+2*(1-u),2,f.color)}}
    else if(f.kind==='snip'){for(const sign of [-1,1])ribbon(c,{x:f.x+sign*u*18,y:f.y},{x:f.x+sign*(25+u*56),y:f.y+14},0,f.t,'#f2c4ff',18*(1-u),2.5)}
    else{const n=f.kind==='break'?18:8;
      for(let j=0;j<n;j++){const a=j*2.399,rr=(16+(j%5)*7)*(.3+u*1.5),x=f.x+Math.cos(a)*rr,y=f.y+Math.sin(a)*rr+10*u*u;c.save();c.translate(x,y);c.rotate(a+u*2);
        poly(c,[[0,-2],[5+3*(1-u),0],[0,2],[-3,0]],f.color);c.restore()}
      if(f.kind==='break')sigil(c,f.x,f.y,19+u*56,f.color,u)}
    c.restore()}
}
function closingImage(c,s){
  if(!s.endT)return;const u=clamp(s.endT/1.55,0,1),b=s.b;c.save();c.globalAlpha=Math.sin(Math.PI*u)*.93;
  if(s.id===0){for(let j=0;j<3;j++)oval(c,bell.x,bell.y,25+u*(75+j*23),12+u*(34+j*11),null,'#ffe099',2)}
  if(s.id===1){for(let j=0;j<12;j++){const a=j*tau/12+u,r=93-61*u,x=b.x+r*Math.cos(a),y=b.y+r*Math.sin(a);poly(c,[[x-7,y-2],[x+6,y-5],[x+3,y+6]],'#e8f5ff','#37679a',1)}}
  if(s.id===2){for(let j=0;j<3;j++)oval(c,b.x,b.y+18,58-j*8-u*14,20-j*4,null,'#e7b6ff',2)}
  if(s.id===3){for(let j=0;j<8;j++){const a=j*tau/8;stone(c,b.x+Math.cos(a)*(86-49*u),b.y+Math.sin(a)*(48-25*u),j%2===0,.65)}}
  if(s.id===4){strings.forEach((y,j)=>ribbon(c,{x:18,y},{x:942,y},0,s.endT*2+j,'#fff0b0',8+Math.sin(u*Math.PI)*16,3))}
  c.restore();
}
export function drawDuel(c,game,actors,alpha=1,room=null){
  const b=game.boss,s=b.duel;
  const frame=duelFrame(game.scene,s),scale=frame.scale??1;
  c.save();c.translate(frame.x,frame.y);c.scale(scale,scale);c.lineCap='round';c.lineJoin='round';
  if(b.down){closingImage(c,s);c.restore();return;}
  const prev=worldToDuel(frame,b.prevX,b.prevY);
  if(s.travel||s.waiting){
    const x=lerp(prev.x,s.b.x,alpha),y=lerp(prev.y,s.b.y,alpha);
    if(s.travel){
      const dx=b.x-b.prevX,dy=b.y-b.prevY,heading=Math.atan2(dy,dx);
      c.save();c.translate(x,y);c.rotate(heading);c.strokeStyle=s.accent;
      for(let j=0;j<6;j++){
        const u=(s.time*1.35+j/6)%1;
        c.globalAlpha=.58*(1-u);c.lineWidth=1.5;
        c.beginPath();c.ellipse(-43-90*u,(j%2?1:-1)*(10+12*u),2+4*u,1+2*u,0,0,Math.PI*2);c.stroke();
      }
      c.restore();
    }
    actors.draw(c,s,x,y,1,game.time);c.restore();return;
  }
  for(const f of s.fields){c.save();const air=f.age<f.tell;c.globalAlpha=air?.49:.86;
    if(f.kind==='silk'){ribbon(c,f.a,f.b,0,s.time,'#e2a5fb',5,air?2:5)}
    else{const vertical=f.kind==='col',linePos=vertical?f.x:f.y;c.fillStyle=air?'#e2b96c44':'#ffb26090';
      const half=fieldHalfWidth(f.kind);
      if(vertical)c.fillRect(linePos-half,0,2*half,H);else c.fillRect(0,linePos-half,W,2*half);
      c.setLineDash(air?[7,8]:[]);line(c,vertical?linePos:0,vertical?0:linePos,vertical?linePos:W,vertical?H:linePos,'#ffe3a3',2)}
    c.restore()}
  if(s.id===0)grokVfx(c,s);if(s.id===1)qwenVfx(c,s);if(s.id===2)catVfx(c,s,actors);if(s.id===3)zhipuVfx(c,s);if(s.id===4)claudeVfx(c,s);
  if(s.id<2)drawRunnerPotter(c,s,actors);
  else if(s.id<4)drawCatGo(c,s,actors);
  else drawHarp(c,s,actors);
  drawSignatures(c,s,actors,room);
  if(!(s.id===2&&s.step==='silk')){
    const prevX=prev.x,prevY=prev.y;
    // Stage changes can intentionally teleport a boss onto a new roof or lane.
    const blend=Math.hypot(s.b.x-prevX,s.b.y-prevY)<80?alpha:1;
    actors.draw(c,s,lerp(prevX,s.b.x,blend),lerp(prevY,s.b.y,blend));
  }
  if(s.b.weak>0)sigil(c,s.b.x,s.b.y,42*duelBodyScale,'#ffe9ab',s.time);
  accentsFx(c,s);c.restore();
}

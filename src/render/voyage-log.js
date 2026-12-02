import {VIEW} from '../data/render.js';
import {creatureName} from '../sim/systems/voyage-log.js';
export function drawPearlDrop(c,g,clock){
 const d=g.progress?.pearlDrop;if(!d||d.region!==g.region||d.room!==(g.state==='BOSS'?'boss':'sea'))return;
 const y=d.y+Math.sin(clock*2)*4;c.save();c.translate(d.x,y);
 const glow=c.createRadialGradient(0,0,4,0,0,42);glow.addColorStop(0,'#fff5c4dd');glow.addColorStop(1,'#dbd78a00');c.fillStyle=glow;c.fillRect(-42,-42,84,84);
 for(let i=0;i<7;i++){const a=i*2.4+clock*.45,r=5+i;const x=Math.cos(a)*r,yy=Math.sin(a)*r;c.fillStyle=i%2?'#fff1bb':'#bee6ed';c.beginPath();c.arc(x,yy,4,0,Math.PI*2);c.fill();}
 c.fillStyle='#fffcea';c.strokeStyle='#183e43';c.lineWidth=3;c.font='bold 15px sans-serif';c.textAlign='center';const label=d.amount+' 珍珠 · '+Math.ceil(d.time)+'s';c.strokeText(label,0,-27);c.fillText(label,0,-27);c.restore();
}
export function deathWash(c,g){
 if(!g.deathScene||g.boss)return;
 const u=Math.min(1,g.deathScene.elapsed/g.deathScene.duration),w=VIEW.w,h=VIEW.h;
 c.save();c.globalCompositeOperation='saturation';c.globalAlpha=Math.min(.94,u*1.7);c.fillStyle='#808080';
 c.fillRect(0,0,w,h);c.globalAlpha=1;c.globalCompositeOperation='source-over';
 const grad=c.createRadialGradient(w*.5,h*.5,h*.2,w*.5,h*.5,w*.63);grad.addColorStop(0,'transparent');grad.addColorStop(1,'rgba(66,12,22,'+(.25+u*.68)+')');c.fillStyle=grad;c.fillRect(0,0,w,h);
 if(u>.78){c.fillStyle='rgba(8,21,26,'+Math.min(1,(u-.78)/.22)+')';c.fillRect(0,0,w,h);}
 if(u>.22){const key=g.stats.lastKiller??'unknown',name=creatureName(key,g.region);
  c.globalAlpha=Math.min(1,(u-.22)*4);c.font='bold 20px "Microsoft YaHei UI",sans-serif';
  c.textAlign='center';c.lineWidth=4;c.strokeStyle='#12222c';c.fillStyle='#ffe6d4';
  const line=key==='hunger'||key==='oxygen'?name:name+'击倒了大肥鱼';
  c.strokeText(line,w*.5,h*.72);c.fillText(line,w*.5,h*.72);}
 c.restore();
}
export function growthWake(c,e,u){
 const cx=e.x,cy=e.y,r=e.radius*(.95+u*1.25),fade=1-u;
 c.save();c.translate(cx,cy);
 const light=c.createRadialGradient(0,0,1,0,0,r*1.45);
 light.addColorStop(0,'rgba(255,244,181,'+(.58*fade)+')');light.addColorStop(1,'#ffcf6500');
 c.fillStyle=light;c.fillRect(-r*1.45,-r*1.45,r*2.9,r*2.9);
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5+u*.36,dist=r*(1+(i%3)*.12),x=Math.cos(a)*dist,y=Math.sin(a)*dist*.77;
  c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(-2,0);c.quadraticCurveTo(1,-3,5+fade*3,0);c.quadraticCurveTo(1,3,-2,0);
  c.fillStyle=i%2?'#fff4c4':'#ffc45a';c.fill();c.restore();
 }
 c.font='bold 17px "Microsoft YaHei UI",sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#624531';c.fillStyle='#ffeb9d';
 const label='体型 ×'+e.milestone;c.strokeText(label,0,-r*.76-10);c.fillText(label,0,-r*.76-10);c.restore();
}

// Plot the crossed seas in travel order, including trips back through a gate.
export function drawJournalRoute(canvas,route) {
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const nodes=[.53,.36,.58,.40,.54].map((v,i)=>({x:(.1+i*.2)*w,y:v*h}));
 c.clearRect(0,0,w,h);c.lineCap='round';c.lineJoin='round';
 for(const [i,n] of nodes.entries()){
   for(let band=0;band<3;band++){
     c.beginPath();for(let j=0;j<=40;j++){
       const a=j*Math.PI/20,r=(12+band*3)*(1+.17*Math.sin(a*3+i*3)+.12*Math.cos(5*a+i));
       const x=n.x+Math.cos(a)*r*1.7,y=n.y+Math.sin(a)*r*.67;
       if(j)c.lineTo(x,y);else c.moveTo(x,y);
     }
     c.strokeStyle=band?'#73998a70':'#a5be94';c.lineWidth=1;c.stroke();
   }
 }
 c.beginPath();nodes.forEach((n,i)=>i?c.lineTo(n.x,n.y):c.moveTo(n.x,n.y));c.strokeStyle='#adc2aa';c.setLineDash([3,5]);c.stroke();c.setLineDash([]);
 c.beginPath();route.forEach((id,i)=>{const n=nodes[id];if(i)c.lineTo(n.x,n.y);else c.moveTo(n.x,n.y);});
 c.strokeStyle='#ffdd8c';c.lineWidth=2.5;c.stroke();
 for(const [i,n] of nodes.entries()){c.beginPath();c.arc(n.x,n.y,i===route.at(-1)?5:3,0,Math.PI*2);c.fillStyle=route.includes(i)?'#ffdd8c':'#74968f';c.fill();}
}

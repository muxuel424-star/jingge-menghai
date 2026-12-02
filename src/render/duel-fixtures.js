import { bell,bells,plates,eaves,strings,grid } from '../sim/systems/duel-common.js';
import { drawRoomCut } from './duel-room-world.js';
import { ROOM_ART,cutBounds } from '../data/duel-rooms.js';

function wire(c,x,y,xx,yy,ink,width){
  c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=ink;c.lineWidth=width;c.stroke();
}

const bronzeBell=cutBounds(ROOM_ART[0].cuts.bell);
function runner(c,image,s){
  const t=s?.score?s.time-s.score.bellAt:20;
  const swing=t>=0&&t<2.5?Math.sin(t*10.7)*.24*Math.exp(-1.6*t):0;
  const w=bronzeBell.w*960,h=bronzeBell.h*540;
  c.save();c.translate(bell.x,bronzeBell.y*540);c.rotate(swing);
  drawRoomCut(c,image,0,'bell',-w/2,0,w,h);c.restore();
}
function potter(c,image,s){
  for(const [i,p] of plates.entries()){
    const hp=s?.plateHp[i]??3;
    if(hp){
      c.save();
      // These floating shields intercept shards over an ellipse. Show that
      // entire surface, including the water-glazed edge outside the pottery.
      c.beginPath();c.ellipse(p.x,p.y,p.rx,p.ry,0,0,Math.PI*2);
      c.fillStyle='#a1cce747';c.fill();c.strokeStyle='#c8e6faab';c.lineWidth=1.4;c.stroke();c.clip();
      drawRoomCut(c,image,1,i===2?'bowl':'plate',p.x-p.rx,p.y-p.ry,2*p.rx,2*p.ry,i===1);
      c.restore();
    }
  }
  for(const [i,b] of bells.entries()){
    c.save();c.translate(b.x,b.y);c.rotate(Math.sin((s?.time??0)*2+i)*.055);
    wire(c,0,-28,0,-14,'#aacfe2',1.6);
    drawRoomCut(c,image,1,'bell',-14,-18,28,35);c.restore();
  }
}
function cat(c,image){
  for(const [i,p] of eaves.entries()){
    wire(c,p.x+5,p.y-64,p.x+5,p.y-28,'#bfb5dc80',1.2);
    drawRoomCut(c,image,2,'chime',p.x-7,p.y-34,18,38,i===2);
  }
}
function foundry(c){
  const first=grid(0,0),last=grid(8,4);
  for(const x of [first.x,last.x])for(const y of [first.y,last.y]){
    const dx=x===first.x?1:-1,dy=y===first.y?1:-1;
    wire(c,x,y,x+dx*43,y,'#c8b48799',1.8);wire(c,x,y,x,y+dy*28,'#c8b48799',1.8);
  }
  for(let i=0;i<9;i++)for(let j=0;j<5;j++){
    const pt=grid(i,j);c.fillStyle='#bcb3977a';c.fillRect(pt.x-1,pt.y-1,2,2);
  }
}
function harp(c){
  for(const y of strings)for(const x of [25,934]){
    const dir=x===25?-1:1;
    c.save();c.translate(x,y);
    wire(c,0,0,dir*15,dir*8,'#895d37',4);
    c.beginPath();c.arc(0,0,5,0,Math.PI*2);c.fillStyle='#d6b273';c.fill();
    c.beginPath();c.arc(-1,-1,2,0,Math.PI*2);c.fillStyle='#fff1c5';c.fill();c.restore();
  }
}

const stations=[runner,potter,cat,foundry,harp];
export function drawEncounterFixtures(c,game,cam,image){
  const duel=game.boss.duel;
  for(const [i,z] of game.scene.duelZones.entries()){
    if(!cam.visible(z.x+z.w/2,z.y+z.h/2,Math.hypot(z.w,z.h)/2))continue;
    c.save();c.translate(z.x,z.y);
    const active=i===(duel.zoneIndex??0)&&!duel.travel;
    if(!active)c.globalAlpha=.65;
    stations[duel.id](c,image,active?duel:null);
    c.restore();
  }
}

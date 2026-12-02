import { wakeGeometry } from '../sim/systems/duel-wake.js';

export function drawTravelWakes(c,game,cam){
  const b=game.boss;
  if(b.down)return;
  for(const q of b.wakes??[]){
    if(!cam.visible(q.x,q.y,210))continue;
    const armed=q.age>=q.tell,progress=Math.min(1,q.age/q.tell);
    c.save();c.strokeStyle=armed?b.duel.accent:'#ffae8d';
    c.fillStyle=armed?b.duel.accent:'#ffbe9d';c.lineCap='round';
    if(!armed){
      c.globalAlpha=.50+.30*progress;c.setLineDash([5,5]);c.lineWidth=1.5;
      c.beginPath();c.arc(q.x,q.y,17+12*(1-progress),0,Math.PI*2);c.stroke();
    }else{
      c.globalAlpha=q.spent?.29:.93;c.lineWidth=3;
    }
    const shapes=wakeGeometry(q);
    if(!armed&&(q.id===1||q.id===4)){
      const end=wakeGeometry(q,q.tell+q.live);
      c.save();c.globalAlpha*=.48;
      for(let i=0;i<end.length;i++){
        c.beginPath();c.moveTo(shapes[i].a.x,shapes[i].a.y);c.lineTo(end[i].a.x,end[i].a.y);c.stroke();
      }
      c.restore();
    }
    for(const p of shapes){
      c.beginPath();
      if(p.kind==='ring'||p.kind==='stone'){
        c.arc(q.x,q.y,p.r,0,Math.PI*2);c.stroke();
        if(p.kind==='stone'){
          c.save();c.globalAlpha*=armed?.29:.15;c.fill();c.restore();
          const height=armed?0:64*(1-progress);
          c.save();c.translate(q.x,q.y-height);c.beginPath();c.ellipse(0,0,12,9,0,0,Math.PI*2);
          c.fillStyle=armed?'#e5dfcb':'#c3c6c1';c.fill();c.strokeStyle='#5d6869';c.stroke();c.restore();
        }
      }else{
        c.moveTo(p.a.x,p.a.y);c.lineTo(p.b.x,p.b.y);c.stroke();
        if(p.kind==='silk'||p.kind==='note'){
          for(const end of [p.a,p.b]){
            c.beginPath();c.ellipse(end.x,end.y,4,5,.4,0,Math.PI*2);c.fill();
          }
        }else{
          c.save();c.translate(p.b.x,p.b.y);c.rotate(p.angle);
          c.beginPath();c.moveTo(5,0);c.lineTo(-7,-4);c.lineTo(-4,3);c.closePath();c.fillStyle='#daeaf0';c.fill();c.restore();
        }
      }
    }
    c.restore();
  }
}

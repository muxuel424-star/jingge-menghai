import { plates } from '../sim/systems/duel-common.js';
import { duelFrame } from '../sim/systems/duel-stage.js';

// The bells, roof chimes, board and harp strings live in the original painting.
// Only the magical shields need an active boundary beyond its painted surface.
export function drawEncounterFixtures(c,game){
  const duel=game.boss.duel;
  if(duel.id!==1||game.boss.down)return;
  const frame=duelFrame(game.scene,duel);
  c.save();c.translate(frame.x,frame.y);c.scale(frame.scale,frame.scale);
  for(const [i,p] of plates.entries()){
    const hp=duel.plateHp[i];
    if(!hp)continue;
    const glaze=c.createRadialGradient(p.x,p.y,1,p.x,p.y,p.rx);
    glaze.addColorStop(0,'#c7f0ff00');glaze.addColorStop(1,'#99e6f524');
    c.beginPath();c.ellipse(p.x,p.y,p.rx,p.ry,0,0,Math.PI*2);
    c.fillStyle=glaze;c.fill();
    c.strokeStyle=hp>1?'#cdf3ff8a':'#f8c1a3b8';c.lineWidth=1.2;c.stroke();
  }
  c.restore();
}

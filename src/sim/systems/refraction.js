import { insideInterior } from './vision.js';
export function songRadiusIn(game,base){
  if(game.region!==2||!game.scene?.openWater)return base;
  return base*(insideInterior(game)?2:.7);
}
export function reflectSong(game,radius){
  const p=game.player,room=insideInterior(game);
  if(!room)return 0;
  const crystal=game.biome.devices.reduce((a,q)=>Math.hypot(q.x-p.x,q.y-p.y)<Math.hypot(a.x-p.x,a.y-p.y)?q:a,room);
  const dx=crystal.x-p.x,dy=crystal.y-p.y,length=Math.hypot(dx,dy);
  const hit=new Set();
  const wildlife=[...game.fish,...game.habitat.active].filter(f=>!f.dead&&!f.eaten);
  for(const f of wildlife)if(Math.hypot(f.x-p.x,f.y-p.y)<radius+f.r)hit.add(f);
  if(length<=radius){
    const angle=length>2?Math.atan2(dy,dx):p.angle,normal=-Math.PI*.34;
    const reflected=2*normal-angle+Math.PI;
    const end={x:crystal.x+Math.cos(reflected)*radius*.82,y:crystal.y+Math.sin(reflected)*radius*.82};
    const vx=end.x-crystal.x,vy=end.y-crystal.y,vv=vx*vx+vy*vy;
    for(const f of wildlife){
      const t=Math.max(0,Math.min(1,((f.x-crystal.x)*vx+(f.y-crystal.y)*vy)/(vv||1)));
      if(Math.hypot(f.x-crystal.x-vx*t,f.y-crystal.y-vy*t)<60+f.r){
        f.stun=Math.max(f.stun||0,2);hit.add(f);
      }
    }
    game.biome.echo={from:{x:p.x,y:p.y},via:crystal,end,until:game.time+1.15};
  }
  return hit.size;
}

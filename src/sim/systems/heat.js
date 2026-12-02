import { HOT_VENT } from '../../data/biomes.js';
export function tickHeat(game,dt){
  const b=game.biome,p=game.player;
  b.hot=false;
  for(const [i,v] of b.vents.entries()){
    v.phase=(game.time+i*2)%HOT_VENT.period;
    v.hot=v.phase>=HOT_VENT.period-HOT_VENT.duration&&v.coolUntil<=game.time;
    if(v.hot&&Math.hypot(p.x-v.x,p.y-v.y)<HOT_VENT.radius)b.hot=true;
  }
  if(!b.hot){b.heatTime=0;return;}
  b.heatTime+=dt;
  if(b.heatTime>=1){
    b.heatTime-=1;
    if(!p.buffs.some(f=>f.key==='heatCore')&&game.damagePlayer(3,'heat'))b.burned=true;
  }
}

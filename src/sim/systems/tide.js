import { TIDE } from '../../data/biomes.js';
export function tickTide(game) {
  const phase=(game.time%TIDE.period)/TIDE.period;
  const level=Math.sin(phase*Math.PI*2),offset=-level*TIDE.amplitude;
  game.biome.tide={phase,level,offset,low:level<-.35};
}
export function preyDensity(game,site){
  const b=game.biome;
  if(!b||!game.scene.openWater)return 1;
  if(game.region===0&&b.tide?.low&&site.y<game.scene.waterline+1250)return TIDE.poolBonus;
  if(game.region===3&&b.vents?.some(v=>Math.hypot(site.x-v.x,site.y-v.y)<600))return 1.8;
  return 1;
}

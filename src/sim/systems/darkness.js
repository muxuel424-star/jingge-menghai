export function abyssVision(game){
  if(game.region!==4||!game.scene.openWater||game.player.y<game.scene.waterline)return null;
  return {kind:'dark',radius:game.player.buffs.some(b=>b.key==='lamp')?520:260,
    sonar:game.biome.sonarUntil>game.time};
}
export function wildlifeVisible(game,f){
  if(!game.biome||!game.scene.openWater)return true;
  const v=game.biome.vision;
  if(!v)return true;
  const p=game.player,dx=f.x-p.x,dy=f.y-p.y,d=Math.hypot(dx,dy);
  if(v.kind==='dark')return d<v.radius+(f.r??0)||v.sonar&&d<880||Boolean(f.spec?.glow||f.kind==='lantern');
  if(d<85)return true;
  return d<v.radius&&(dx*Math.cos(v.angle)+dy*Math.sin(v.angle))/d>Math.cos(v.half);
}

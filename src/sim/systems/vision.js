export function insideInterior(game,point=game.player){
  if(!game.scene.openWater)return null;
  for(const room of game.scene.interiors){
    if(((point.x-room.x)/room.visionX)**2+((point.y-room.y)/room.visionY)**2<1)return room;
  }
  return null;
}
export function wreckVision(game){
  if(game.region!==1||!insideInterior(game)||game.player.buffs.some(b=>b.key==='lamp')||game.biome.litUntil>game.time)return null;
  return {kind:'cone',radius:320,angle:game.player.angle??0,half:.94};
}

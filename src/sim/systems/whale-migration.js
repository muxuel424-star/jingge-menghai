import {whalePatrol} from './habitats.js';

// The migration moves a living resident, preserving its health, loot and identity.
export function beginWhaleMigration(game){
  const {player,scene,biome}=game;
  let whale=null,nearest=Infinity;
  for(const fish of game.habitat.units){
    if(fish.key!=='archiveWhale'||fish.dead||fish.hp<=0||fish.frenzyMeal||fish.charmed>0)continue;
    const distance=Math.hypot(fish.x-player.x,fish.y-player.y);
    if(distance<nearest){whale=fish;nearest=distance;}
  }
  if(!whale)return;
  const near=nearest<1200,x=near?whale.x:player.x,y=near?whale.y:biome.focus.y;
  let site=whale.site,closest=Infinity;
  // Share the destination habitat with its residents for normal food-web interactions.
  for(const resident of game.habitat.units){
    const area=resident.site;
    if(x<area.from+whale.r||x>area.to-whale.r||area.to-area.from<1300)continue;
    const distance=Math.hypot(x-area.x,y-area.y);
    if(distance<closest){site=area;closest=distance;}
  }
  const probe={r:whale.r,site,x,y};
  let lane=whalePatrol(game.terrain,scene,probe);
  if(!near&&lane){
    // Enter along a clear lane, outside the swimmer's view, without dropping
    // a previously injured resident on top of the player.
    const left=Math.hypot(lane.from-player.x,lane.y-player.y);
    const right=Math.hypot(lane.to-player.x,lane.y-player.y);
    if(Math.max(left,right)>=750){
      lane.dir=left>=right?1:-1;
      whale.x=whale.prevX=lane.dir>0?lane.from:lane.to;
      whale.y=whale.prevY=lane.y;
      whale.vx=0;whale.vy=0;whale.facing=whale.dir=lane.dir;
    }else lane=null;
  }
  if(!lane){
    // A narrow grotto may not fit this animal. Keep it in a real open lane.
    if(!whale.patrol)return;
    site=whale.site;lane=whale.patrol;
  }
  if(near)lane.dir=whale.x-lane.from<lane.to-whale.x?1:-1;
  lane.migrationSpeed=310;
  whale.site=site;whale.patrol=lane;whale.homeX=lane.x;whale.homeY=lane.y;
  if(!(whale.enraged>0)){whale.target=null;whale.mode='roam';whale.age=0;}
  biome.migrant=whale;biome.current=900;biome.wakeCaught=false;
}

export function stopWhaleMigration(biome){
  if(biome.migrant?.patrol)delete biome.migrant.patrol.migrationSpeed;
  biome.migrant=null;biome.current=0;
}

export function rideWhaleWake(game,dt){
  const b=game.biome,f=b.migrant,p=game.player;
  if(!f||f.dead||f.hp<=0||f.frenzyMeal){stopWhaleMigration(b);return false;}
  if(b.current<=0)return false;
  const direction=f.dir,behind=(f.x-p.x)*direction;
  if(behind<f.r*.5||behind>f.r*4.1||Math.abs(f.y-p.y)>f.r*1.2)return false;
  for(const t of [.25,.5,.75]){
    if(game.terrain.contains(f.x+(p.x-f.x)*t,f.y+(p.y-f.y)*t,4,2))return false;
  }
  const push=Math.min(b.current,dt*270);
  p.x+=direction*push;game.terrain.resolve(p,p.r,p.tier);b.current-=push;
  if(b.wakeCaught)return false;
  b.wakeCaught=true;return true;
}

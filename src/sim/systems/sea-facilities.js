import { SEA_FACILITIES } from '../../data/sea-facilities.js';
import { createFish } from '../entities/fish.js';
import { distance } from '../math.js';
import { beginJetLaunch } from './jet-launch.js';

export function loadSeaFacilities(game){
  const scene=game.scene;
  if(!game.facilitiesBySea.has(scene.id)){
    game.facilitiesBySea.set(scene.id,scene.facilities.map(site=>({
      ...site,...game.terrain.resolve({x:site.x,y:site.y},39,2),
      readyAt:0,claimed:false,lastUse:-Infinity,loot:[],
    })));
  }
  game.facilities=game.facilitiesBySea.get(scene.id);
  for(const facility of game.facilities)game.entities.pickups.push(...facility.loot.filter(item=>!item.collected));
  game.facilityScan=null;
  game.boneEcho=null;
}

export function nearbyFacility(game,target=null){
  const p=game.player;
  let nearest=null,best=Infinity;
  for(const f of game.facilities){
    if(target&&f!==target)continue;
    const d=distance(p,f);
    if(d>=best||d>SEA_FACILITIES[f.kind].range||f.claimed)continue;
    if([.25,.5,.75].some(t=>game.terrain.contains(p.x+(f.x-p.x)*t,p.y+(f.y-p.y)*t,8,2)))continue;
    best=d;nearest=f;
  }
  return nearest;
}

// Move wildlife in short steps so currents and ropes cannot pull prey through walls.
function sweep(game,origin,radius,travel,push=false){
  for(const fish of [...game.fish,...game.habitat.units]){
    const d=distance(fish,origin);
    if(d<2||d>radius||fish.dead||fish.eaten||fish.frenzyMeal)continue;
    if(!push&&fish.r>55)continue;
    const sign=push?1:-1,dx=(fish.x-origin.x)/d*sign,dy=(fish.y-origin.y)/d*sign;
    const len=push?travel*(1-d/radius):Math.min(d-2,travel);
    for(let i=0;i<len;i+=28){
      const step=Math.min(len-i,28),x=fish.x+dx*step,y=fish.y+dy*step;
      if(game.terrain.contains(x,y,fish.r,2))break;
      fish.x=x;fish.y=y;
    }
    fish.stun=Math.max(fish.stun||0,push?1.8:.7);
  }
}
function releaseSchool(game,site){
  // Reuse a lamp's school after it has dispersed. A lamp cannot stockpile infinite fish.
  site.school=(site.school??[]).filter(fish=>game.fish.includes(fish));
  for(let i=0;i<10;i++){
    const old=site.school[i];
    if(old&&!old.eaten)continue;
    const a=i*2.4,pos=game.terrain.resolve({x:site.x+Math.cos(a)*(130+i*8),y:site.y+Math.sin(a)*95},18,2);
    const fish=createFish(i%3?'lantern':'fry',pos.x,pos.y,old?.id??game.nextId++,game.rng);
    if(old)Object.assign(old,fish);
    else{site.school.push(fish);game.fish.push(fish);}
  }
}
export function tickSeaFacilities(game,interact,target=null){
  const p=game.player;
  if(game.boneEcho&&game.time>=game.boneEcho.at){
    const echo=game.boneEcho;game.boneEcho=null;
    sweep(game,echo,760,410);
    game.emit('facility.use',{kind:'boneLantern',x:echo.x,y:echo.y});
  }
  if(game.facilityScan&&game.facilityScan.until<=game.time)game.facilityScan=null;
  const f=nearbyFacility(game,target);
  if(!f||f.readyAt>game.time)return;
  if(f.kind==='vault'?p.biteWindow<=0&&!(target&&interact):!interact)return;

  f.lastUse=game.time;
  f.readyAt=game.time+(SEA_FACILITIES[f.kind].cooldown??0);
  switch(f.kind){
    case 'jet':
      beginJetLaunch(p,f.angle);
      break;
    case 'tideWheel':
      beginJetLaunch(p,f.angle);
      break;
    case 'salvageWinch': {
      sweep(game,f,920,580);
      if(!f.loot.length){
        const point=game.terrain.resolve({x:f.x+76,y:f.y-32},18,2);
        const crate={...point,key:'ballastWeight',collected:false,id:f.id+'-ballast'};
        f.loot.push(crate);game.entities.pickups.push(crate);game.pearls+=3;
      }
      break;
    }
    case 'prismMirror': {
      game.place(f.mate);
      const mate=game.facilities.find(v=>v.kind===f.kind&&distance(v,f.mate)<80);
      if(mate){mate.readyAt=f.readyAt;mate.lastUse=game.time;}
      break;
    }
    case 'ventBoiler':
      sweep(game,f,660,410,true);
      beginJetLaunch(p,-Math.PI/2);
      break;
    case 'boneLantern':
      releaseSchool(game,f);
      break;
    case 'refuge':
      p.hp=Math.min(p.maxHp,p.hp+p.maxHp*.39);
      p.stability=Math.min(100,p.stability+34);
      game.targetGrace=Math.max(game.targetGrace,5);
      break;
    case 'sonar':
      game.facilityScan={x:f.x,y:f.y,range:1260,start:game.time,until:game.time+13};
      break;
    case 'vault':
      f.claimed=true;
      for(const [i,key] of ['planktonLure','echoCharge'].entries()){
        const point=game.terrain.resolve({x:f.x+(i?68:-68),y:f.y-85},18,2);
        f.loot.push({id:f.id+'-'+key,key,...point,collected:false});
      }
      game.entities.pickups.push(...f.loot);
      game.pearls+=2;
      break;
  }
  game.emit('facility.use',{kind:f.kind,x:f.x,y:f.y,angle:f.angle});
}

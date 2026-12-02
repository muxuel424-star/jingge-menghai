import { BIOMES } from '../../data/biomes.js';
import { tickTide } from './tide.js';
import { tickHeat } from './heat.js';
import { abyssVision } from './darkness.js';
import { insideInterior,wreckVision } from './vision.js';
import { reflectSong } from './refraction.js';
import {beginWhaleMigration,rideWhaleWake,stopWhaleMigration} from './whale-migration.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const alive=f=>!f.dead&&!f.eaten&&!f.frenzyMeal;

function award(game,index,amount=1,maximum=false){
  if(amount<=0)return;
  const m=game.biome.contract.challenges[index],journal=game.progress.biomeChallenges;
  const old=journal[m.id]??0;
  if(old>=m.target)return;
  const next=Math.min(m.target,maximum?Math.max(amount,old):old+amount);
  if(old===next)return;
  journal[m.id]=next;
  if(next===m.target){
    game.meta.pearls=(game.meta.pearls??0)+m.pearls;
    game.completedMissions.push(m.id);
    if(!game.progress.missionsDone.includes(m.id))game.progress.missionsDone.push(m.id);
    game.emit('mission.complete',{id:m.id,title:m.title,pearls:m.pearls});
    regionalMissions(game);
  }
  game.emit('expedition.save');
}
export function regionalMissions(game){
  const local=game.biome.contract.challenges.filter(m=>(game.progress.biomeChallenges[m.id]??0)<m.target);
  game.missions=local.length?local:game.dailyMissions;
}
export function loadBiome(game){
  const data=game.scene.biome;
  const saved=game.biomesVisited.get(game.region)??{opened:[false,false],burned:false};
  game.biomesVisited.set(game.region,saved);
  const devices=data.devices.map((d,i)=>({...d,beat:i*.22,coolUntil:0,wheel:0}));
  game.biome={...data,devices,stored:saved,contract:BIOMES[game.region],nextEvent:game.time+data.contract.event.period,eventUntil:0,
    landmarkTitle:data.landmarks[0].name,landmarkUntil:game.time+1.5,landmarkId:0,tip:'',tipUntil:0,
    lastEat:game.stats.eaten,litUntil:0,sonarUntil:0,heatTime:0,burned:saved.burned,
    vents:devices.map(v=>({x:v.x+90,y:v.y+38,coolUntil:0})),current:0,nextUse:0,flashes:[]};
  if(game.region===0)tickTide(game);
  for(const block of game.entities.breakables)if(block.biomeSeal!==undefined)block.broken=saved.opened[block.biomeSeal];
  regionalMissions(game);
  game.emit('biome.arrive',{region:game.region});
}
function hint(game){
  const b=game.biome,key=b.contract.key;
  if(game.progress.biomeHints.includes(key))return;
  game.progress.biomeHints.push(key);b.tip=b.contract.tip;b.tipUntil=game.time+2;
  game.emit('expedition.save');
}
function notice(game,msg){game.biome.tip=msg;game.biome.tipUntil=game.time+2;}
function attract(game,dt,site,predators){
  const nearby=[...game.fish,...(predators?game.habitat.active:game.habitat.units)];
  for(const f of nearby){
    const d=dist(f,site);if(!alive(f)||d<55||(predators&&d>1250))continue;
    const pull=Math.min(d-49,(predators?138:95)*dt);
    const x=f.x+(site.x-f.x)*pull/d,y=f.y+(site.y-f.y)*pull/d;
    if(!game.terrain.contains(x,y,f.r,2)){f.x=x;f.y=y;}
  }
}
function unseal(game,which){
  const b=game.biome;b.stored.opened[which]=true;
  const block=game.entities.breakables.find(q=>q.biomeSeal===which);
  if(block&&!block.broken){block.broken=true;game.emit('terrain.break',{id:block.id,x:block.x,y:block.y});}
}
function startEvent(game){
  const b=game.biome,e=b.contract.event,p=game.player;
  b.eventUntil=game.time+e.duration;b.eventStart=game.time;b.nextEvent=game.time+e.period;
  b.focus={x:p.x,y:Math.max(game.scene.waterline+95,p.y)};
  if(game.region===0){
    // Eggs drift from the coral nursery, even when the swimmer is far away.
    const reef=b.landmarks[0];b.focus={x:reef.x,y:Math.max(game.scene.waterline+95,reef.y)};
    b.spawnDrift=0;
  }
  if(game.region===1||game.region===3){
    if(!b.stored.opened[1])b.focus={...b.passages[1].from};
    unseal(game,1);
  }
  if(game.region===2)for(const f of [...game.fish,...game.habitat.units])if(alive(f))f.stun=Math.max(f.stun||0,2.2);
  if(game.region===4){stopWhaleMigration(b);beginWhaleMigration(game);}
  game.emit('biome.event',{kind:e.kind,region:game.region,...b.focus});
}
function useDevice(game,device,dt,tapped){
  const b=game.biome,p=game.player,i=game.region;
  if(device.coolUntil>game.time)return;
  if(tapped){
    device.wheel=0;
    device.biteId=p.biteId;
  }else if(i===0||i===3){
    if(!game.input.bite){device.wheel=Math.max(0,device.wheel-dt*.5);return;}
    device.wheel+=dt*(i===0?1.8:2.5);
    if(device.wheel<(i===0?3:1))return;
    device.wheel=0;
  }else{
    if(!p.biteWindow||device.biteId===p.biteId)return;
    device.biteId=p.biteId;
    if(i===2&&Math.abs(((game.time+device.beat)/.84+.5)%1-.5)>.23){
      notice(game,'晶石外圈收紧时再咬');return;
    }
  }
  device.coolUntil=game.time+(i===3?20:12);
  if(i===0||i===2||i===4)unseal(game,0);
  if(i===1){b.bell={...device,until:game.time+10};b.litUntil=game.time+3;}
  if(i===3){
    const vent=b.vents.reduce((a,v)=>dist(v,device)<dist(a,device)?v:a);
    vent.coolUntil=game.time+20;
  }
  if(i===4)b.sonarUntil=game.time+1.5;
  award(game,0);
  notice(game,['水轮三转，暗渠涌通','船钟响起，猎群正在靠近','共振拍合，晶路已亮','冷却阀已开，热泉熄灭二十秒','骨鲸回应，肋骨夹廊已开'][i]);
  game.emit('biome.device',{region:i,x:device.x,y:device.y});
}
export function biomeSong(game){
  if(!game.scene.openWater)return;
  const b=game.biome,p=game.player;
  if(game.region===1&&insideInterior(game)){b.litUntil=game.time+3.2;award(game,1);}
  if(game.region===2)award(game,1,reflectSong(game,game.songRadius),true);
}
export function sonarPulse(game){
  if(game.region!==4||!game.scene.openWater||game.time<(game.biome.sonarReady??0))return;
  const b=game.biome,p=game.player;b.sonarReady=game.time+2.4;b.sonarUntil=game.time+1.5;
  const seen=b.discovered??=new Set();
  let n=0;
  for(const f of [...game.fish,...game.habitat.active]){
    const d=dist(p,f);
    if(alive(f)&&d>260&&d<880&&!seen.has(f.id)){seen.add(f.id);n++;}
  }
  award(game,1,n);game.emit('biome.sonar',{region:4,x:p.x,y:p.y});
}
export function tickBiome(game,dt,interact,target=null){
  const b=game.biome,p=game.player,t=game.time,i=game.region;
  if(!b||dt<=0)return;
  if(i===0)tickTide(game);
  if(i===3)tickHeat(game,dt);
  b.vision=i===1?wreckVision(game):i===4?abyssVision(game):null;
  if((i===0&&b.tide.low)||(i===1&&b.vision)||(i===2&&insideInterior(game))||(i===3&&b.hot)||i===4)hint(game);
  const local=b.landmarks.findIndex(v=>dist(v,p)<800);
  if(local>=0&&b.landmarkId!==local){b.landmarkTitle=b.landmarks[local].name;b.landmarkUntil=t+2;}
  b.landmarkId=local;
  if(t>=b.nextEvent)startEvent(game);
  if(b.eventUntil>t){
    if(i===0){
      b.spawnDrift=(b.spawnDrift??0)+dt;
      if(b.spawnDrift>=.15){attract(game,b.spawnDrift,b.focus,false);b.spawnDrift=0;}
    }
    if(i===4&&rideWhaleWake(game,dt))award(game,2);
  }else if(b.migrant)stopWhaleMigration(b);
  if(b.bell?.until>t)attract(game,dt,b.bell,true);
  for(const device of b.devices)if(dist(device,p)<140)useDevice(game,device,dt,target?.kind==='biomeDevice'&&target.item===device);
  b.passage=null;
  for(const [k,route] of b.passages.entries()){
    if(!b.stored.opened[k])continue;
    const entry=[route.from,route.to].find(q=>dist(q,p)<145&&(!target||target.kind!=='passage'||target.item===q));if(!entry)continue;
    b.passage=entry;
    if(interact&&t>=b.nextUse){
      game.place(entry===route.from?route.to:route.from);b.nextUse=t+1;
      if(i===1&&k===1)award(game,2);
    }
  }
  const eaten=Math.max(0,game.stats.eaten-b.lastEat);b.lastEat=game.stats.eaten;
  if(i===0&&b.tide.low&&p.y<game.scene.waterline+1250)award(game,1,eaten);
  if((i===0||i===2)&&b.eventUntil>t)award(game,2,eaten);
  if(i===3){
    b.stored.burned=b.burned;
    if(b.vents.some(v=>v.coolUntil>t&&dist(v,p)<610))award(game,1,eaten);
    if(!b.burned&&dist(p,game.scene.gate)<210)award(game,2);
  }
}

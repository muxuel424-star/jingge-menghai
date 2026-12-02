import { DAY_PHASES,SKY_RULES as R,WEATHER,coastalLandmarks,weatherRoute } from '../../data/surface.js';
import { RNG } from '../rng.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function initCoast(game,scene){
  game.weatherRoute??=weatherRoute(new RNG(game.seed+'/weather/'+game.runSerial));
  return {weather:game.weatherRoute[0],dayPhase:0,rewardMul:1,lighthouses:coastalLandmarks(scene),bombs:[],
    eagles:[],net:null,spot:null,airTime:0,airAwarded:false,stormAt:game.time+14,whalesAt:game.time+90,
    predatorsAt:0,oxygenDebt:0,instruments:null};
}
function notify(g,kind,text,at=g.player){
  g.surface.notice=text;g.surface.noticeUntil=g.time+2;g.emit('surface.'+kind,{x:at.x,y:at.y});
}
function reward(g,n,at,buff){
  g.pearls+=n*g.surface.rewardMul;
  if(buff){const p=g.player;p.windFeather=30;}
  notify(g,'reward',buff?'风羽 · 三十秒跃水强化':'获得潮上珍珠',at);
}
export function skyClock(g){
  const s=g.surface,t=g.time;
  s.weather=g.weatherRoute[Math.floor(t/60)%4];
  s.dayPhase=Math.floor(t/R.daySeconds)%4;s.rewardMul=s.dayPhase===2?2:1;
}
function threats(g,dt){
  const s=g.surface,p=g.player,line=g.scene.waterline;
  if(p.size<R.humanSize){s.net=null;s.spot=null;s.diver=null;s.dart=null;s.bombs.length=0;return;}
  const launch=s.ships.find(v=>!v.harbor&&Math.abs(v.x-p.x)<850&&p.y>line+100&&p.y<line+480);
  if(launch){
    const diver=s.diver??={ready:g.time+1.5},x=launch.x+Math.sin(g.time*.46)*165,y=line+218+Math.cos(g.time*.37)*52;
    Object.assign(diver,{x,y,dir:p.x>x?1:-1});
    if(g.time>=diver.ready&&!diver.aim&&!s.dart&&dist(p,diver)<420){
      diver.aim={x:p.x,y:p.y,until:g.time+.95};notify(g,'dartAim','潜水员举起鱼枪，离开瞄线',diver);
    }
    if(diver.aim&&g.time>=diver.aim.until){
      const a=Math.atan2(diver.aim.y-y,diver.aim.x-x);
      s.dart={x,y,vx:Math.cos(a)*370,vy:Math.sin(a)*370,life:1.4};diver.aim=null;diver.ready=g.time+6;
    }
  }else s.diver=null;
  if(s.dart){
    const d=s.dart;d.x+=d.vx*dt;d.y+=d.vy*dt;d.life-=dt;
    if(dist(d,p)<p.r+8){g.damagePlayer(9,'diver',d);d.life=0;}
    if(d.life<=0||g.terrain.contains(d.x,d.y,3,2))s.dart=null;
  }
  const ship=s.ships.find(a=>!a.harbor&&Math.abs(p.x-(a.x-310))<115&&p.y>line-4&&p.y<line+170);
  if(ship&&!s.net&&!(ship.netReady>g.time)){
    s.net={ship,hits:0,lastBite:p.biteId};notify(g,'net','拖网缠身，咬三次挣脱');
  }
  if(s.net){
    const net=s.net;
    if(p.biteWindow>0&&p.biteId!==net.lastBite){net.lastBite=p.biteId;net.hits++;notify(g,'tear','破网 '+net.hits+'/3');}
    if(net.hits>=R.netBites){net.ship.netReady=g.time+24;s.net=null;notify(g,'escape','拖网已断');}
  }
  const h=s.helicopters.find(a=>!a.dead&&p.y>a.y&&p.y<line+180&&Math.abs(p.x-a.x)<34+(p.y-a.y)*.24);
  if(h&&!(h.bombReady>g.time)){
    if(s.spot?.id!==h.id)s.spot={id:h.id,age:0};
    s.spot.age+=dt;
    if(s.spot.age>=R.spotSeconds){
      s.bombs.push({x:p.x,y:clamp(p.y,line+40,line+340),time:0,tell:R.bombTell,r:125,fresh:true});
      h.bombReady=g.time+14;s.spot=null;notify(g,'bomb','水下爆点 · 离开预告圈');
    }
  }else s.spot=null;
  for(const bomb of s.bombs){
    if(bomb.fresh){bomb.fresh=false;continue;}
    bomb.time+=dt;
    if(!bomb.burst&&bomb.time>=bomb.tell){
      bomb.burst=true;const hit=dist(p,bomb)<bomb.r;
      if(hit)g.damagePlayer(19,'bomb',bomb);
      notify(g,'boom','水下震波',bomb);
      if(!hit)notify(g,'bombDodge','避开了深水炸弹');
    }
  }
  s.bombs=s.bombs.filter(b=>b.time<b.tell+.45);
}
function eagles(g,dt){
  const s=g.surface,p=g.player,line=g.scene.waterline;
  if(p.y<line+220&&g.time>=s.predatorsAt){
    s.predatorsAt=g.time+(s.dayPhase===2?10:26);
    if(s.eagles.length<3)s.eagles.push({x:clamp(p.x+560,40,g.scene.width-40),y:line-570,dir:-1,mode:'circle',age:0,r:33,base:p.x,hit:false});
  }
  for(const e of s.eagles){
    e.age+=dt;if(e.dead)continue;
    if(e.mode==='circle'){
      e.x=e.base+Math.cos(e.age*.69)*520;e.y=line-500-Math.sin(e.age*.91)*95;e.dir=-Math.sign(Math.sin(e.age*.69))||1;
      if(p.airborne&&e.age>.95&&dist(p,e)<700){e.mode='aim';e.age=0;e.tx=p.x;e.ty=p.y;}
    }else if(e.mode==='aim'){
      if(e.age>.78){e.mode='dive';e.age=0;const d=dist(e,{x:e.tx,y:e.ty})||1;e.vx=(e.tx-e.x)/d*590;e.vy=(e.ty-e.y)/d*590;e.dir=Math.sign(e.vx)||1;}
    }else if(e.mode==='dive'){
      e.x+=e.vx*dt;e.y+=e.vy*dt;
      if(e.age>1.32||e.y>line-18){e.mode='climb';e.age=0;}
    }else{e.x+=e.dir*200*dt;e.y-=215*dt;if(e.age>2)e.dead=true;}
    if(p.airborne&&dist(p,e)<p.r+e.r+12){
      if(p.biteWindow||p.frenzy>0){
        e.dead=true;g.stats.birds=(g.stats.birds??0)+1;g.stats.eaten++;
        g.addMem(46*s.rewardMul,27,'eagle',8,e.r);g.emit('eat',{kind:'eagle',x:e.x,y:e.y,size:e.r,combo:p.combo,aerial:true});
        reward(g,5,e,true);
      }else if(e.mode==='dive'&&!e.hit){e.hit=true;g.damagePlayer(12,'eagle',e);}
    }
    if(Math.abs(e.x-p.x)>2200)e.dead=true;
  }
  s.eagles=s.eagles.filter(e=>!e.dead);
}
export function tickCoast(g,dt){
  const p=g.player,s=g.surface,line=g.scene.waterline,t=g.time,air=p.y<line;
  skyClock(g);
  p.oxygen=clamp((p.oxygen??100)+(air?R.oxygenGain:-R.oxygenDrain)*dt,0,100);
  p.windFeather=Math.max(0,(p.windFeather??0)-dt);
  if(!p.oxygen){s.oxygenDebt+=dt;if(s.oxygenDebt>=5){s.oxygenDebt=0;g.damagePlayer(4,'oxygen');}}
  else s.oxygenDebt=0;
  if(air){
    s.airTime+=dt;g.stats.airTime=(g.stats.airTime??0)+dt;
    if(s.airTime>=1.2&&!s.airAwarded){
      s.airAwarded=true;g.stats.score=(g.stats.score??0)+45*s.rewardMul;p.airSlow=.2;
      notify(g,'hang','滞空加分');
    }
  }else {s.airAwarded=false;s.airTime=0;}
  for(const light of s.lighthouses){
    if(light.ready<=t&&Math.abs(p.x-light.x)<125&&air&&p.y>line-120&&p.vy>=0){light.ready=t+40;p.oxygen=100;reward(g,3,light,false);}
    if(light.nestReady<=t&&p.tailUsed&&Math.abs(p.x-light.nestX)<100&&air&&Math.abs(p.y-light.nestY)<100){light.nestReady=t+60;reward(g,7,light,true);}
  }
  if(t>=s.whalesAt){s.whalesAt=t+90;s.whales={x:p.x+220,y:line,at:t,rewarded:false};}
  if(s.whales&&t-s.whales.at<6&&!s.whales.rewarded&&air&&Math.abs(p.x-s.whales.x)<520){
    s.whales.rewarded=true;reward(g,3,s.whales,false);
  }
  if(t>=s.stormAt&&s.weather==='storm'){
    s.stormAt=t+13;s.lightning={x:p.x+(g.rng.next()-.5)*420,y:line,at:t};
  }
  if(s.lightning&&!s.lightning.hit&&t-s.lightning.at>1){
    s.lightning.hit=true;if(dist(p,s.lightning)<108)g.damagePlayer(13,'lightning',s.lightning);
  }
  threats(g,dt);eagles(g,dt);
  const marker=[...s.lighthouses,...s.ships.filter(v=>!v.harbor)].reduce((a,v)=>Math.abs(v.x-p.x)<Math.abs(a.x-p.x)?v:a);
  s.instruments={height:Math.max(0,Math.round((line-p.y)/10)),airTime:s.airTime,oxygen:p.oxygen,weather:WEATHER[s.weather].icon+WEATHER[s.weather].name,
    phase:DAY_PHASES[s.dayPhase],bearing:Math.sign(marker.x-p.x),target:marker.nestY?'灯塔':'船',
    notice:s.noticeUntil>t?s.notice:s.net?'拖网缠身 · 咬击 '+s.net.hits+'/'+R.netBites:''};
}

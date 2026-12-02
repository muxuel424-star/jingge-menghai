import test from 'node:test';
import assert from 'node:assert/strict';
import {Expedition,expeditionProgress} from '../src/sim/expedition.js';
import {tickCoast,skyClock} from '../src/sim/systems/surface-climate.js';
import {movePlayer} from '../src/sim/systems/movement.js';
import {tickSurface} from '../src/sim/systems/surface.js';
import {oceanCurrent} from '../src/data/chart-life.js';
import {hudLayout} from '../src/render/hud/layout.js';
const start=()=>new Expedition().start();
test('oxygen, airborne score and dash are governed by contact with the surface',()=>{
  const g=start(),p=g.player,line=g.scene.waterline;
  p.oxygen=50;p.dash=30;p.y=line-240;p.airborne=true;p.vy=0;
  tickCoast(g,1);assert.equal(p.oxygen,68);movePlayer(g,1/60,{});assert.ok(Math.abs(p.dash-30.2)<1e-8);
  const score=g.stats.score;tickCoast(g,.21);assert.ok(g.stats.score>score&&p.airSlow>0);const once=g.stats.score;
  tickCoast(g,.2);assert.equal(g.stats.score,once);assert.ok(g.stats.airTime>=1.41);
  p.y=line+170;const old=p.oxygen;tickCoast(g,1);assert.ok(p.oxygen<old);
});
test('a descending bite launches one paid tail slap with 35 percent more ballistic height',()=>{
  const g=start(),p=g.player,line=g.scene.waterline;
  Object.assign(p,{x:800,y:line-.3,airborne:true,vy:120,dash:45,tailUsed:false,breachThrust:900});
  movePlayer(g,1/60,{bite:true});assert.ok(p.airborne&&p.tailUsed);assert.equal(p.dash,35);
  assert.ok(Math.abs((p.vy/900)**2-1.35)<1e-8);
  p.y=line-.3;p.vy=120;movePlayer(g,1/60,{bite:true});assert.equal(p.airborne,false);
});
test('weather visits four seeded stops, sunset doubles surface rewards, and a new run may change the route',()=>{
  const g=start(),seen=new Set();
  for(const t of [0,60,120,180]){g.time=t;skyClock(g);seen.add(g.surface.weather);}
  assert.equal(seen.size,4);g.time=360;skyClock(g);assert.equal(g.surface.rewardMul,2);
  const route=g.weatherRoute;g.loadSea(2);assert.equal(g.weatherRoute,route);
  assert.deepEqual(start().weatherRoute,route);
});
test('full-size detection needs 1.2 seconds of light; a depth charge gives three seconds to leave its circle',()=>{
  const g=start(),p=g.player,s=g.surface,h=s.helicopters[0];
  Object.assign(p,{x:h.x,y:g.scene.waterline+60,size:1.99});tickCoast(g,2);assert.equal(s.bombs.length,0);
  p.size=2;tickCoast(g,.61);assert.equal(s.bombs.length,0);tickCoast(g,.61);assert.equal(s.bombs.length,1);
  const b=s.bombs[0];assert.equal(b.tell,3);p.x+=440;let hp=p.hp;
  for(let i=0;i<29;i++){g.time+=.1;tickCoast(g,.1);}
  assert.ok(!b.burst);g.time+=.11;tickCoast(g,.11);
  assert.equal(b.burst,true);assert.equal(p.hp,hp);assert.equal(s.notice,'避开了深水炸弹');
});
test('three different bites free the fishing net while a held hit window counts just once',()=>{
  const g=start(),p=g.player,s=g.surface;
  Object.assign(p,{x:s.ships[0].x-310,y:g.scene.waterline+70,size:2,biteId:1,biteWindow:0});
  tickCoast(g,.02);assert.ok(s.net);
  p.biteWindow=.12;p.biteId=2;tickCoast(g,.02);tickCoast(g,.02);assert.equal(s.net.hits,1);
  p.biteId++;tickCoast(g,.02);p.biteId++;tickCoast(g,.02);assert.equal(s.net,null);
});
test('the top unlock truly reaches the human visibility threshold from saved progression',()=>{
  const progress=expeditionProgress({form:'astral',clears:5,ownedForms:['astral']});
  const g=new Expedition({meta:{expedition:progress}}).start();assert.equal(g.player.size,2);
});
test('a basic form can reach the eagle nest from below the water with a timed second jump',()=>{
  const g=new Expedition({seed:'coast-check'}).start(),p=g.player,line=g.scene.waterline,nest=g.surface.lighthouses[1];
  g.place({x:nest.nestX,y:line+230});g.step(1/60,{});
  for(let i=0;i<420&&!nest.nestReady;i++){
    const bite=p.airborne&&p.vy>0&&p.y>line-44;
    g.step(1/60,{y:-1,dash:true,bite});
  }
  assert.ok(p.tailUsed&&nest.nestReady>g.time);
  assert.ok(p.windFeather>29);assert.ok(g.pearls>=7);
});

function birdHunt(type){
  const g=start(),s=g.surface,b=s.birds.find(b=>b.type===type);
  s.birds=[b];s.ships=[];s.helicopters=[];g.weatherRoute=['clear','clear','clear','clear'];
  tickSurface(g,0);
  Object.assign(g.player,{x:b.x-12,y:b.y,angle:0,vx:0,vy:0,airborne:true});
  return {g,b,p:g.player};
}
test('only a moving forward mouth takes a tern automatically; a gull needs a deliberate bite',()=>{
  const {g,b,p}=birdHunt('tern');
  tickSurface(g,0);assert.equal(b.dead,0);
  p.x=b.x+12;p.vx=80;tickSurface(g,0);assert.equal(b.dead,0);
  p.x=b.x-12;tickSurface(g,0);assert.ok(b.dead);assert.equal(p.vy,-285);
  const gull=birdHunt('gull'),events=[];gull.g.bus.on('eat',e=>events.push(e));
  gull.p.vx=80;tickSurface(gull.g,0);assert.equal(gull.b.dead,0);
  gull.p.biteWindow=.12;gull.p.angle=Math.PI;tickSurface(gull.g,0);assert.equal(gull.b.dead,0);
  gull.p.angle=0;tickSurface(gull.g,0);assert.equal(gull.g.stats.birds,1);
  assert.ok(events[0].aerial&&!events[0].golden&&gull.p.biteConnected);
});
test('an oversized pelican gives one recoil per bite and an upgraded mouth can catch it for the aerial reward',()=>{
  const {g,b,p}=birdHunt('pelican'),blocked=[];
  g.bus.on('bite.tooBig',e=>blocked.push(e.kind));
  p.biteWindow=.12;p.biteId=1;tickSurface(g,0);tickSurface(g,0);
  assert.deepEqual(blocked,['pelican']);assert.equal(b.dead,0);
  p.r=52;p.biteId++;p.x=b.x-20;tickSurface(g,0);
  assert.equal(g.stats.birds,1);assert.equal(g.pearls,1);assert.equal(p.vy,-285);
});
test('a small seabird is a snack while the larger pelican can restore a hungry swimmer',()=>{
  for(const type of ['tern','gull','pelican']){
    const {g,b,p}=birdHunt(type);
    p.r=52;p.x=b.x-35;p.stability=82;p.biteWindow=.12;
    tickSurface(g,0);
    assert.equal(g.stats.birds,1);
    if(type==='pelican')assert.ok(p.stability>85);
    else assert.equal(p.stability,82,type+' cannot fill above the small-prey ceiling');
  }
});
test('birds migrate with the same local flow as a swimmer and turn when the current reverses',()=>{
  const {g,b,p}=birdHunt('gull'),line=g.scene.waterline;
  g.scene={...g.scene,chartCurrents:[{x:b.x-200,y:line+72,tx:1,ty:0,length:400,radius:80,type:'tide',speed:90}]};
  p.y=line+700;p.airborne=false;
  const first=b.x;g.time=0;tickSurface(g,.1);assert.ok(b.x>first);
  const next=b.x;g.time=Math.PI/.14;tickSurface(g,.1);assert.ok(b.x<next);
  assert.equal(b.dir,Math.sign(oceanCurrent(g.scene,b.x,line+72,g.time).x));
  g.scene.chartCurrents=[];g.time=60;
  assert.notEqual(oceanCurrent(g.scene,b.x,line+72,g.time).x,0);
  tickSurface(g,.1);assert.equal(b.dir,Math.sign(oceanCurrent(g.scene,b.x,line+72,g.time).x));
});
test('submerged players see net instructions and their remaining oxygen before suffocation',()=>{
  const g=start(),s=g.surface,p=g.player;
  Object.assign(p,{x:s.ships[0].x-310,y:g.scene.waterline+70,airborne:false,size:2,oxygen:24});
  tickCoast(g,.02);const trapped=hudLayout(g);
  assert.match(trapped.coastNotice,/咬三次/);assert.equal(trapped.lowOxygen,24);
  g.time+=3;tickCoast(g,.02);assert.match(hudLayout(g).coastNotice,/0\/3/);
  p.oxygen=40;tickCoast(g,.02);assert.equal(hudLayout(g).lowOxygen,null);
});

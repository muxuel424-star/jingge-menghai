import test from 'node:test';
import assert from 'node:assert/strict';
import { TUNING } from '../src/data/tuning.js';
import { Expedition } from '../src/sim/expedition.js';
import { updateChartForage } from '../src/sim/systems/chart-forage.js';
import { createFish } from '../src/sim/entities/fish.js';
import { createHazard } from '../src/sim/entities/hazard.js';

const step=(game,frames=1,input={})=>{
  for(let i=0;i<frames;i++)game.step(TUNING.sim.step,input);
};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function enterSea(region){
  const game=new Expedition({seed:124}).start();
  if(region)game.loadSea(region);
  game.habitat.units=[];game.entities.fish=[];game.entities.hazards=[];game.surface=null;
  return game;
}
function takeItem(game,key){
  const item=game.entities.pickups.find(p=>p.key===key&&!p.collected);
  assert.ok(item,key+' exists in this sea');
  game.place(item);step(game);
  assert.ok(item.collected&&game.player.buffs.some(b=>b.key===key&&b.remaining>0),key+' collected');
}
function useFacility(game,site){
  game.place(site);step(game);step(game,1,{interact:true});
}
function putPrey(game,site,range){
  for(let i=0;i<16;i++){
    const dx=Math.cos(i*Math.PI/8),dy=Math.sin(i*Math.PI/8);
    let free=true;
    for(let r=20;r<=range+10;r+=20){
      if(game.terrain.contains(site.x+r*dx,site.y+r*dy,20,2)){free=false;break;}
    }
    if(!free)continue;
    const prey=createFish('fry',site.x+dx*range,site.y+dy*range,game.nextId++,game.rng);
    game.entities.fish.push(prey);return prey;
  }
  assert.fail('expected enough water for prey near '+site.x+', '+site.y);
}

test('tide wheel supplies momentum and the foam pearl increases an actual surface breach',()=>{
  const g=enterSea(0),wheel=g.facilities.find(f=>f.kind==='tideWheel');
  useFacility(g,wheel);
  assert.ok(g.player.jetAssist&&Math.hypot(g.player.vx,g.player.vy)>2000);
  const start={x:g.player.x,y:g.player.y};step(g,12);
  assert.ok(distance(start,g.player)>300);
  function breach(game){
    game.place(game.scene.spawn);game.player.y=game.scene.waterline+1;
    step(game,12,{y:-1,dash:true});assert.ok(game.player.airborne);
    return -game.player.vy;
  }
  const ordinary=breach(enterSea(0));takeItem(g,'foamPearl');
  assert.ok(breach(g)>ordinary*1.25);
});

test('the wreck winch reels prey, salvages just once on a revisit, and its ballast speeds a diving sprint',()=>{
  const g=enterSea(1),winch=g.facilities.find(f=>f.kind==='salvageWinch'),prey=putPrey(g,winch,360);
  // Reeling a full school can independently complete a feeding mission.
  let missionReward=0;
  g.bus.on('mission.complete',m=>{missionReward+=m.pearls;});
  const purse=g.pearls;useFacility(g,winch);
  assert.ok(distance(prey,winch)<90&&prey.stun>0);assert.ok(g.pearls>purse);
  const loot=winch.loot.find(p=>p.key==='ballastWeight'),reward=g.pearls-missionReward;
  assert.ok(loot&&!loot.collected);
  g.loadSea(0);g.loadSea(1);
  assert.equal(g.facilities.find(f=>f.id===winch.id),winch);
  assert.ok(g.entities.pickups.includes(loot));
  g.place(loot);step(g);assert.ok(loot.collected);
  const item=g.player.buffs.find(b=>b.key==='ballastWeight');assert.ok(item);
  g.time=winch.readyAt+.01;useFacility(g,winch);
  assert.equal(g.pearls-missionReward,reward);assert.equal(winch.loot.length,1);
  g.loadSea(0);g.loadSea(1);assert.ok(!g.entities.pickups.includes(loot));
  function dive(game){
    game.place(game.scene.spawn);step(game,12,{y:1,dash:true});return game.player.vy;
  }
  assert.ok(dive(g)>dive(enterSea(1))*1.7);
});

test('paired crystal mirrors cross the sea, share cooldown, and the prism hides a dash origin',()=>{
  const g=enterSea(2),mirror=g.facilities.find(f=>f.kind==='prismMirror');
  const mate=g.facilities.find(f=>f.kind===mirror.kind&&distance(f,mirror.mate)<5);
  assert.ok(mate&&distance(mirror,mate)>1000);
  useFacility(g,mirror);
  assert.ok(distance(g.player,mate)<5);assert.equal(mirror.readyAt,mate.readyAt);
  step(g);step(g,1,{interact:true});assert.ok(distance(g.player,mate)<5);
  g.time=mate.readyAt+.01;useFacility(g,mate);assert.ok(distance(g.player,mirror)<5);
  takeItem(g,'echoPrism');g.targetGrace=0;
  const from={x:g.player.x,y:g.player.y};step(g,1,{x:1,dash:true});
  assert.ok(g.targetGrace>1&&g.player.prismTrail.until>g.time);
  assert.ok(distance(from,g.player.prismTrail)<8);
  step(g,122);assert.equal(g.targetGrace,0);
});

test('the geothermal boiler throws fish outward and the heat core absorbs geothermal damage',()=>{
  const g=enterSea(3),boiler=g.facilities.find(f=>f.kind==='ventBoiler'),prey=putPrey(g,boiler,115);
  useFacility(g,boiler);
  assert.ok(distance(prey,boiler)>160&&prey.stun>0);
  assert.ok(g.player.vy< -2000&&g.player.jetAssist);
  takeItem(g,'heatCore');
  const p=g.player,hp=p.hp;
  g.entities.hazards=[createHazard({kind:'lava',x:p.x,y:p.y,w:450,h:450,damage:7},g.nextId++,g.pressureConfig)];
  p.invuln=0;p.dash=10;
  step(g);assert.equal(p.hp,hp);assert.ok(p.dash>15);
  p.buffs=[];step(g);assert.ok(p.hp<hp);
});

test('a bone lantern maintains a bounded edible school, and the whistle pulls distant prey with a delayed echo',()=>{
  const g=enterSea(4),lamp=g.facilities.find(f=>f.kind==='boneLantern');
  useFacility(g,lamp);
  const count=g.fish.length;assert.equal(lamp.school.length,10);assert.ok(lamp.school.every(fish=>g.fish.includes(fish)));
  // The lamp is ready while the last eaten fish is still on its natural respawn timer.
  g.time=lamp.readyAt+.01;
  const eaten=lamp.school[0];eaten.eaten=true;eaten.respawn=9;
  useFacility(g,lamp);assert.equal(g.fish.length,count);
  const whistle=g.entities.pickups.find(p=>p.key==='boneWhistle');
  takeItem(g,'boneWhistle');
  const prey=putPrey(g,whistle,510);
  step(g,1,{sing:true});assert.ok(g.boneEcho);
  const origin={x:g.boneEcho.x,y:g.boneEcho.y},before=distance(prey,origin);
  step(g,30);assert.ok(g.boneEcho&&distance(prey,origin)>before-90);
  step(g,22);assert.equal(g.boneEcho,null);assert.ok(distance(prey,origin)<before-235);
});

test('travelling between forage drifts preserves the same prey and its respawn timer',()=>{
  for(let region=0;region<5;region++){
    const g=enterSea(region),{scene}=g;
    const beds=[...scene.forage.entries()];
    const [key,site]=beds.find(([,s])=>s.y>scene.waterline+(scene.height-scene.waterline)*.67);
    const far=beds.find(([,s])=>Math.abs(s.x-site.x)>scene.cellSize*4)[1];
    g.place(site);updateChartForage(g);
    const group=g.activeForage.get(key),fish=group[0];
    assert.ok(g.fish.includes(fish));
    fish.eaten=true;fish.respawn=7;
    g.place(far);updateChartForage(g);
    assert.equal(g.fish.includes(fish),false);
    g.place(site);updateChartForage(g);updateChartForage(g);
    assert.equal(g.activeForage.get(key),group);
    assert.equal(g.fish.filter(f=>f===fish).length,1);
    assert.ok(fish.eaten);assert.equal(fish.respawn,7);
  }
});

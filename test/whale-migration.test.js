import test from 'node:test';
import assert from 'node:assert/strict';
import {Expedition} from '../src/sim/expedition.js';
import {tickBiome} from '../src/sim/systems/biome.js';
import {tickHabitats} from '../src/sim/systems/habitats.js';
import {startBite} from '../src/sim/systems/feeding.js';

function enterTrench(){
  const game=new Expedition({seed:82}).start();
  game.loadSea(4);
  game.time=game.biome.nextEvent;
  return game;
}

test('migration moves an existing injured bone whale; only swimming in its wake pays the challenge',()=>{
  const game=enterTrench(),residents=game.habitat.units.slice(),b=game.biome,p=game.player;
  for(const f of residents)if(f.key==='archiveWhale')f.hp-=12;
  tickBiome(game,1/60,false);
  const w=b.migrant;
  assert.ok(residents.includes(w));assert.equal(game.habitat.units.length,residents.length);
  assert.equal(w.hp,w.maxHp-12);
  game.habitat.units=[w];game.targetGrace=60;
  const from=w.x;
  for(let i=0;i<60;i++){game.time+=1/60;tickHabitats(game,1/60);tickBiome(game,1/60,false);}
  assert.ok(Math.abs(w.x-from)>100);assert.equal(w.mode,'roam');
  const challenge=b.contract.challenges[2];
  game.place({x:w.x+w.dir*w.r,y:w.y});tickBiome(game,.03,false);
  assert.equal(game.progress.biomeChallenges[challenge.id]??0,0);
  game.place({x:w.x-w.dir*w.r*1.2,y:w.y});const before=p.x;
  tickBiome(game,.03,false);assert.ok((p.x-before)*w.dir>0);
  assert.equal(game.progress.biomeChallenges[challenge.id],1);
  const wallet=game.meta.pearls;
  tickBiome(game,.03,false);assert.equal(game.meta.pearls,wallet);
  game.time=b.eventUntil+.02;tickBiome(game,.02,false);
  assert.equal(b.migrant,null);assert.equal(w.patrol.migrationSpeed,undefined);
  assert.equal(w.hp,w.maxHp-12);
});

test('the migrating resident can be bitten, retaliate, and die through normal feeding',()=>{
  const game=enterTrench(),b=game.biome,p=game.player;
  tickBiome(game,1/60,false);const w=b.migrant;
  game.habitat.units=[w];game.targetGrace=0;
  game.place({x:w.x+w.r*.5,y:w.y});game.targetGrace=0;
  p.angle=Math.PI;p.dir=-1;
  p.biteTimer=0;startBite(game);tickHabitats(game,1/60);
  assert.ok(w.hp<w.maxHp);assert.ok(w.hitFlash>0&&w.enraged>0);assert.equal(w.target,p);
  // Retain the actual damage and execution path, shorten the remaining fight.
  w.hp=1;p.biteTimer=0;startBite(game);tickHabitats(game,1/60);tickBiome(game,1/60,false);
  assert.ok(w.dead>0);assert.equal(b.migrant,null);
  assert.equal(game.stats.giants,1);assert.ok(game.habitat.remains.some(r=>r.edible));
});

test('a migration event cannot create a replacement for dead whales',()=>{
  const game=enterTrench(),units=game.habitat.units;
  for(const f of units)if(f.key==='archiveWhale'){f.hp=0;f.dead=30;}
  const count=units.length;
  tickBiome(game,1/60,false);
  assert.equal(game.biome.migrant,null);assert.equal(units.length,count);
  assert.equal(game.biome.current,0);
});

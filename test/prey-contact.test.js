import test from 'node:test';
import assert from 'node:assert/strict';
import { Expedition } from '../src/sim/expedition.js';
import { tickHabitats } from '../src/sim/systems/habitats.js';
import { startBite, tickFeeding } from '../src/sim/systems/feeding.js';
import { createFish } from '../src/sim/entities/fish.js';
import { respawnFish } from '../src/sim/systems/world.js';
import { tickFish } from '../src/sim/systems/ecology.js';
import { chipExpeditionFish } from '../src/sim/systems/prey-damage.js';

function whaleBay() {
  const game=new Expedition({seed:473}).start();
  const fish=game.habitat.units.find(f=>f.key==='archiveWhale');
  assert.ok(fish);
  game.habitat.units=[fish];game.habitat.remains=[];game.habitat.clock=1;
  game.terrain.contains=()=>false;game.terrain.resolve=body=>body;
  Object.assign(fish,{facing:1,dir:1,phase:0,vx:0,vy:0,stun:2,time:0});
  const p=game.player;
  p.x=p.prevX=fish.x+fish.r*1.92+15;
  p.y=p.prevY=fish.y-fish.r*.22;
  p.angle=Math.PI;p.dir=-1;
  return {game,p,fish};
}

test('biting the visible nose of a full-size whale deals damage at the contact point once per swing',()=>{
  const {game,fish}=whaleBay(),damage=[];
  game.bus.on('wild.hurt',e=>damage.push(e));startBite(game);
  tickHabitats(game,1/60);tickHabitats(game,1/60);
  assert.equal(damage.length,1);
  assert.ok(fish.hp<fish.maxHp&&fish.hp>0);
  assert.equal(fish.dead,0);
  assert.ok(damage[0].x>fish.x+fish.r*1.68,'impact should appear on the nose');
  assert.ok(!game.events.some(e=>e.type==='bite.tooBig'),'a successful wound has its own feedback');
});

test('a sprint that touches the nose wounds the giant once; cruising alongside it does not',()=>{
  const {game,p,fish}=whaleBay();
  p.x=p.prevX=fish.x+fish.r*1.83;
  tickHabitats(game,1/60);assert.equal(fish.hp,fish.maxHp);
  p.dashing=true;
  tickHabitats(game,1/60);
  assert.ok(p.biteWindow>0&&fish.hp<fish.maxHp);
  const after=fish.hp;
  tickHabitats(game,1/60);assert.equal(fish.hp,after);
});

test('the empty corner above a whale and the far side of a solid cannot take bite damage',()=>{
  for(const wall of [false,true]){
    const {game,p,fish}=whaleBay();
    if(wall){const edge=p.x-6;game.terrain.contains=x=>x<=edge;}
    else{p.y=p.prevY=fish.y-fish.r*1.27;}
    startBite(game);tickHabitats(game,1/60);
    assert.equal(fish.hp,fish.maxHp);
  }
});

test('oversize forage and regular predators have real health, crack armour and reset after respawn',()=>{
  const {game,p}=whaleBay();
  for(const kind of ['fry','dreamfish','lantern','manta','royal','abyss','guard']){
    const fish=createFish(kind,p.x-20,p.y,'test-fish',game.rng);fish.r=58;fish.dir=1;
    assert.equal(chipExpeditionFish(game,fish),false);
    assert.ok(fish.hp<fish.maxHp&&fish.hp>0);
    if(kind==='royal'){
      assert.equal(fish.armorHits,1);chipExpeditionFish(game,fish);assert.equal(fish.armored,false);
    }
    let hits=0;
    while(fish.hp>0&&hits++<16)chipExpeditionFish(game,fish);
    assert.equal(fish.hp,0);
    if(kind==='lantern'){
      fish.eaten=true;fish.respawn=.01;game.entities.fish=[fish];respawnFish(game,1/60);
      assert.equal(fish.eaten,false);assert.equal(fish.hp,fish.maxHp);assert.equal(fish.hitFlash,0);
    }
  }
});


test('successive regular bites finish a large fish, count one takedown and let its hit flash fade',()=>{
  const game=new Expedition({seed:29}).start(),p=game.player;
  const fish=createFish('lantern',p.x+p.r,p.y,'large-lantern',game.rng);
  fish.r=65;fish.dir=-1;game.entities.fish=[fish];p.angle=0;
  startBite(game);tickFeeding(game);
  assert.equal(fish.eaten,false);assert.ok(fish.hitFlash>0&&fish.hp>0&&fish.hp<fish.maxHp);
  const after=fish.hp;tickFeeding(game);assert.equal(fish.hp,after);
  tickFish(game,.26);assert.equal(fish.hitFlash,0);
  const eaten=game.stats.eaten,down=game.stats.bittenDown??0;
  for(let n=0;n<15&&!fish.eaten;n++){
    fish.x=p.x+p.r;fish.y=p.y;p.biteTimer=0;startBite(game);tickFeeding(game);
  }
  assert.equal(fish.eaten,true);assert.equal(game.stats.eaten,eaten+1);
  assert.equal(game.stats.bittenDown,down+1);tickFeeding(game);assert.equal(game.stats.bittenDown,down+1);
});

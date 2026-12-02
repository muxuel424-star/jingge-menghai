import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/data/index.js';
import { HABITATS, HABITAT_RULES, WILDLIFE } from '../src/data/habitats.js';
import { Game } from '../src/sim/game.js';
import { Terrain } from '../src/sim/terrain.js';
import { singToHabitats, tickHabitats } from '../src/sim/systems/habitats.js';

const step=1/60;
function deep(key='bay'){
  const game=new Game({seed:21});
  game.start(key).begin();
  game.transition('DEEP');
  return game;
}
function near(game,site){
  Object.assign(game.player,game.terrain.resolve({x:site.x,y:site.y},game.player.r,2));
}
function waterGraph(scene,radius){
  const step=46,cols=Math.ceil(scene.width/step),rows=Math.ceil(scene.height/step);
  const terrain=new Terrain(scene),open=new Uint8Array(cols*rows),seen=new Uint8Array(cols*rows);
  const index=(x,y)=>Math.round(y/step)*cols+Math.round(x/step);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)open[y*cols+x]=!terrain.contains(x*step,y*step,radius,2);
  const start=index(scene.spawn.x,scene.spawn.y),queue=[start];seen[start]=1;
  for(let i=0;i<queue.length;i++){
    const cell=queue[i],x=cell%cols,y=Math.floor(cell/cols);
    for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
      const next=ny*cols+nx;
      if(nx<0||ny<0||nx>=cols||ny>=rows||!open[next]||seen[next])continue;
      seen[next]=1;queue.push(next);
    }
  }
  return (x,y)=>{
    const center=index(x,y);
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(seen[center+dy*cols+dx])return true;
    return false;
  };
}

test('resident species are all assigned to at least one authored habitat',()=>{
  const all=new Set(Object.values(HABITATS).flatMap(sites=>sites.flatMap(s=>s.animals)));
  assert.deepEqual([...all].sort(),Object.keys(WILDLIFE).sort());
  assert.equal(Object.keys(WILDLIFE).length,24);
});

for(const level of LEVELS){
  test(level.key+' has four connected habitats, reachable caches, and legal colony spawns',()=>{
    const game=deep(level.key),scene=game.scene,terrain=game.terrain,reachable=waterGraph(scene,51);
    assert.ok(scene.width>=12800);assert.equal(scene.height,4600);
    assert.equal(scene.habitats.length,4);
    assert.ok(new Set(scene.habitats.map(s=>s.terrain)).size>=3);
    for(const site of scene.habitats){
      assert.ok(reachable(site.x,site.y),site.name);
      assert.ok(game.habitat.units.filter(f=>f.site===site).length>=20,site.name+' residents');
    }
    for(const cache of game.entities.pickups.filter(p=>p.habitat))assert.ok(reachable(cache.x,cache.y),cache.id);
    for(const f of game.habitat.units)assert.equal(terrain.contains(f.x,f.y,f.r,2),false,f.id);
  });
}

test('resident hunters catch living prey and the local hunt budget remains bounded',()=>{
  const game=deep();game.player.tier=2;game.player.invuln=60;near(game,game.scene.habitats[1]);
  for(let i=0;i<32*60;i++){
    tickHabitats(game,step);
    assert.ok(game.habitat.units.filter(f=>f.target&&!f.dead).length<=HABITAT_RULES.maxHunts);
  }
  assert.ok(game.habitat.meals>=2,'fish-on-fish meals occurred without player attacks');
});
test('young player can eat a minnow, recover stability, and sing away a local hunt',()=>{
  const game=deep(),f=game.habitat.units.find(f=>f.key==='needle');
  const p=game.player;Object.assign(p,{x:f.x,y:f.y,stability:43});
  tickHabitats(game,step);
  assert.ok(f.dead>0);assert.ok(p.stability>43);assert.ok(p.mem>=f.spec.mem);
  near(game,game.scene.habitats[1]);tickHabitats(game,step);
  const hunter=game.habitat.active.find(f=>f.spec.guild==='ambush');
  hunter.target=p;hunter.mode='hunt';
  singToHabitats(game,'Perfect',1600);
  assert.ok(hunter.stun>0);assert.equal(hunter.target,null);
});
test('seeded habitat positions and food-web outcomes replay exactly',()=>{
  const run=()=>{
    const game=deep('violet');game.player.tier=2;game.player.invuln=60;near(game,game.scene.habitats[1]);
    for(let i=0;i<900;i++)tickHabitats(game,step);
    return game.habitat.units.map(f=>[f.id,f.key,f.x,f.y,f.mode,f.dead,f.fed]);
  };
  assert.deepEqual(run(),run());
});

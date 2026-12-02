import assert from 'node:assert/strict';
import test from 'node:test';
import { Expedition } from '../src/sim/expedition.js';
import { floorAt } from '../src/sim/terrain.js';
import { updateChartForage,swimForage } from '../src/sim/systems/chart-forage.js';
import { tickFeeding } from '../src/sim/systems/feeding.js';
import { respawnFish } from '../src/sim/systems/world.js';

test('all five seas have visible edible schools throughout the water column and at passage mouths',()=>{
  const g=new Expedition({seed:9814}).start();
  for(let region=0;region<5;region++){
    g.loadSea(region);
    const scene=g.scene,points=scene.chartLandmarks.flatMap(s=>[s,...s.openings]);
    for(let x=670;x<scene.width-100;x+=1123){
      const depth=floorAt(x,scene)-scene.waterline;
      for(const fraction of [.05,.25,.5,.72,.95]){
        const y=scene.waterline+depth*fraction;
        if(!g.terrain.contains(x,y,42,2))points.push({x,y});
      }
    }
    const counts=[];
    for(const p of points){
      g.place(p);updateChartForage(g);
      const visible=g.fish.filter(f=>f.forageSite&&!f.eaten&&f.r<=g.player.r
        &&Math.abs(p.x-f.x)<=480&&Math.abs(p.y-f.y)<=270);
      counts.push(visible.length);
      assert.ok(g.activeForage.size<=25);
      for(const fish of visible)assert.ok(!g.terrain.contains(fish.x,fish.y,fish.r,2));
    }
    counts.sort((a,b)=>a-b);
    assert.ok(counts[Math.floor(counts.length*.05)]>=4,scene.name);
    assert.ok(counts[counts.length>>1]>=15,scene.name);
  }
});

test('juveniles swim, can be eaten, stay depleted while camped and survive sea revisits',()=>{
  const g=new Expedition({seed:8242}).start();
  const site=[...g.scene.forage.values()].find(s=>s.x>2000&&s.y>g.scene.waterline+1100);
  g.place(site);updateChartForage(g);
  const key=site.col+','+site.row, fish=g.activeForage.get(key)[0];
  const x=fish.x,y=fish.y;
  for(let i=0;i<60;i++)swimForage(fish,i/60,1/60,g.scene.waterline);
  assert.ok(Math.hypot(fish.x-x,fish.y-y)>8);
  fish.x=x;fish.y=y;g.place({x:x-g.player.r*.65,y});g.player.vx=80;
  const prey=g.entities.fish;
  g.entities.fish=[fish];tickFeeding(g);g.entities.fish=prey;
  assert.ok(fish.eaten);
  assert.equal(g.player.satiety,site.breed.food);
  respawnFish(g,1/60);
  g.time+=60;respawnFish(g,1/60);
  assert.ok(fish.eaten,'restock must happen out of sight');
  g.loadSea(1);g.loadSea(0,site);
  assert.equal(g.activeForage.get(key)[0],fish);assert.ok(fish.eaten);
  g.place({x:site.x+940,y:site.y});respawnFish(g,1/60);
  assert.equal(fish.eaten,false);
});

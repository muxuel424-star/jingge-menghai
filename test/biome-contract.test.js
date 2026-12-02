import test from 'node:test';
import assert from 'node:assert/strict';
import {Expedition,expeditionProgress} from '../src/sim/expedition.js';
import {BIOMES,waterStops,worldUnitsPerMetre} from '../src/data/biomes.js';
import {OPEN_SEAS} from '../src/data/expedition.js';
import {tickBiome,sonarPulse,biomeSong} from '../src/sim/systems/biome.js';
import {tickTide} from '../src/sim/systems/tide.js';
import {updateChartForage} from '../src/sim/systems/chart-forage.js';
import {wildlifeVisible} from '../src/sim/systems/darkness.js';

test('each water column reaches its own bed and changes hue at every authored depth',()=>{
  const hue=hex=>{
    const [r,g,b]=hex.slice(1).match(/../g).map(n=>parseInt(n,16));
    const hi=Math.max(r,g,b),d=hi-Math.min(r,g,b);
    return ((hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
  };
  for(const sea of OPEN_SEAS){
    const fullDepth=(sea.height-sea.waterline)/worldUnitsPerMetre,stops=waterStops(fullDepth);
    assert.deepEqual(stops.slice(0,4),[0,120,320,700]);
    assert.ok(stops[4]>700&&stops[4]<fullDepth);
    assert.equal(stops[5],fullDepth);
    const hues=BIOMES[sea.chart].waterColors.map(hue);
    for(let i=1;i<hues.length;i++){
      const delta=Math.abs(hues[i]-hues[i-1]);
      assert.ok(Math.min(delta,360-delta)>=25,sea.name+' depth '+stops[i]);
    }
  }
  assert.deepEqual(waterStops(2400),[0,120,320,700,1600,2400]);
});

test('all five contracts are resident, playable food chains with local first-entry challenges',()=>{
  const g=new Expedition().start();
  for(let i=0;i<5;i++){
    g.loadSea(i);
    const spec=BIOMES[i];
    assert.ok(spec.motif&&spec.rule&&spec.interact.kind&&spec.audio.notes.length===3);
    assert.deepEqual(g.missions.map(m=>m.id),spec.challenges.map(m=>m.id));
    assert.ok(g.biome.devices.length&&g.biome.landmarks.length===3);
    const site=g.scene.migrants.find(v=>v.contractChain);
    for(const k of spec.chain)assert.ok(g.habitat.units.some(f=>f.site===site&&f.key===k));
  }
  assert.equal(new Set(BIOMES.map(b=>b.event.kind)).size,5);
});
test('ebb tide doubles shallow forage and restores the same base shoal on flood',()=>{
  const g=new Expedition().start(),site=[...g.scene.forage.values()].find(s=>s.y<g.scene.waterline+720);
  g.place(site);updateChartForage(g);const key=site.col+','+site.row,group=g.activeForage.get(key),count=group.length,first=group[0],line=g.scene.waterline;
  g.time=67.5;tickTide(g);updateChartForage(g);
  assert.equal(group.length,2*count);assert.equal(g.biome.tide.offset,520);assert.equal(g.scene.waterline,line);
  g.time=90;tickTide(g);updateChartForage(g);assert.equal(group.length,count);assert.equal(group[0],first);
});
test('wreck and abyss mask the actual wildlife; sonar reveals silhouettes for 1.5 seconds',()=>{
  const g=new Expedition().start();g.loadSea(1);g.place(g.scene.interiors[0]);g.player.angle=0;
  tickBiome(g,.02,false);const p=g.player;
  assert.equal(g.biome.vision.radius,320);
  assert.ok(wildlifeVisible(g,{x:p.x+160,y:p.y}));assert.equal(wildlifeVisible(g,{x:p.x-160,y:p.y}),false);
  biomeSong(g);tickBiome(g,.02,false);assert.equal(g.biome.vision,null);
  g.loadSea(4);tickBiome(g,.02,false);
  const far={x:p.x+420,y:p.y};assert.equal(wildlifeVisible(g,far),false);
  sonarPulse(g);tickBiome(g,.02,false);assert.ok(wildlifeVisible(g,far));
  g.time+=1.51;tickBiome(g,.02,false);assert.equal(wildlifeVisible(g,far),false);
});
test('crystal geography changes the emitted pulse and creates a reflected hit segment',()=>{
  const g=new Expedition().start(),base=g.songRadius;g.loadSea(2);
  assert.ok(Math.abs(g.songRadius-base*.7)<1e-8);g.place(g.scene.interiors[0]);assert.equal(g.songRadius,2*base);
  let radius;g.bus.on('song.release',e=>radius=e.radius);g.castWhaleSong();
  assert.equal(radius,2*base);assert.ok(g.biome.echo.end);
});
test('heat is periodic, protects insulated hunters, and shuts down for twenty seconds at the valve',()=>{
  const g=new Expedition().start();g.loadSea(3);const [v]=g.biome.vents,p=g.player;
  g.place(v);g.time=9;let hp=p.hp;tickBiome(g,1,false);assert.ok(p.hp<hp);
  p.invuln=0;p.buffs.push({key:'heatCore',remaining:5});hp=p.hp;tickBiome(g,1,false);assert.equal(hp,p.hp);
  const d=g.biome.devices[0];g.place(d);g.input.bite=true;tickBiome(g,.45,false);
  assert.equal(v.coolUntil,g.time+20);tickBiome(g,.02,false);assert.equal(v.hot,false);
});
test('opening the three-turn wheel removes a physical seal and pays the regional reward once',()=>{
  const g=new Expedition().start(),d=g.biome.devices[0],block=g.entities.breakables.find(q=>q.biomeSeal===0),wallet=g.meta.pearls??0;
  assert.equal(g.terrain.contains(block.x,block.y,8,2),true);
  g.place(d);g.input.bite=true;for(let n=0;n<110;n++){g.time+=1/60;tickBiome(g,1/60,false);}
  assert.ok(block.broken);assert.equal(g.terrain.contains(block.x,block.y,8,2),false);assert.equal(g.meta.pearls,wallet+8);
  g.loadSea(1);g.loadSea(0);assert.ok(g.entities.breakables.find(q=>q.biomeSeal===0).broken);
  const reread=expeditionProgress(JSON.parse(JSON.stringify(g.progress)));assert.equal(reread.biomeChallenges['bay-challenge-0'],1);
  assert.ok(!g.missions.some(m=>m.id==='bay-challenge-0'));
});

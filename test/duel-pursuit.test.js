import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuel } from '../src/sim/systems/chart-duel.js';
import { tickWakes,wakeGeometry } from '../src/sim/systems/duel-wake.js';
import { advanceDuelStage,duelFrame,duelToWorld } from '../src/sim/systems/duel-stage.js';
import { makeDuelRoom } from '../src/data/duel-rooms.js';
import { Terrain } from '../src/sim/terrain.js';

test('a phase retreat follows world geometry inside the painting without snapping or interrupting the fight',()=>{
  const dt=1/60;
  for(let id=0;id<5;id++){
    const scene=makeDuelRoom(id),terrain=new Terrain(scene),d=createDuel(id);
    const z=duelFrame(scene,d),at=duelToWorld(z,d.b.x,d.b.y);
    const boss={duel:d,...at,phase:1},game={boss,scene,terrain,player:{...scene.spawn,r:18}};
    for(const phase of [2,3]){
      boss.phase=phase;
      let traveled=0,traces=0;
      for(let i=0;i<1100;i++){
        boss.prevX=boss.x;boss.prevY=boss.y;
        if(!advanceDuelStage(game,dt))break;
        const step=Math.hypot(boss.x-boss.prevX,boss.y-boss.prevY);
        assert.ok(step<=365*dt+.001,id+' snapped during retreat');
        assert.equal(terrain.contains(boss.x,boss.y,18),false,id+' crossed a wall');
        traveled+=step;
        traces=Math.max(traces,boss.wakes?.length??0);
      }
      assert.ok(traveled>420&&traces>=1,id+' crosses the same room with a pursuit wake');
      assert.ok(Math.hypot(boss.x-scene.phaseAnchors[phase-2].x,boss.y-scene.phaseAnchors[phase-2].y)<1);
      assert.equal(d.zoneIndex,0);assert.equal(d.phase,phase);
      assert.equal(d.waiting,false);assert.equal(boss.attack,null);
    }
  }
});

test('all pursuit attacks show a warning, hit their visible footprint once and respect cover',()=>{
  const dt=.01;
  for(let id=0;id<5;id++){
    for(const [covered,expected] of [[true,0],[false,8]]){
      let taken=0;
      const wake={x:200,y:200,id,dir:0,tell:.85,live:1,age:0,damage:8};
      const part=wakeGeometry(wake,1.35)[0];
      const impact=id===0?{x:wake.x+part.r,y:wake.y}:id===3?{x:wake.x+25,y:wake.y}:part.b;
      const game={boss:{wakes:[wake]},player:{x:impact.x,y:impact.y,r:12},
        terrain:{contains:()=>covered},damagePlayer(n){taken+=n;}};
      tickWakes(game,.3);assert.equal(taken,0,'telegraph '+id);
      wake.age=1.35-dt;tickWakes(game,dt);tickWakes(game,dt);
      assert.equal(taken,expected,'visible pursuit attack '+id+' cover '+covered);
    }
  }
});

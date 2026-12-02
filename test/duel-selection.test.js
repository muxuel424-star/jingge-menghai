import assert from 'node:assert/strict';
import test from 'node:test';
import { createDuel, tickDuel } from '../src/sim/systems/chart-duel.js';
import { bossPose } from '../src/render/duel-actors.js';
import { duelGuide } from '../src/data/duel-moves.js';

function fight(id,phase,position,rounds){
  const duel=createDuel(id), order=[], steps=new Set();
  for(let frame=0;order.length<rounds&&frame<9000;frame++){
    const before=duel.round;
    tickDuel(duel,1/60,{player:position(frame,duel),phase});
    if(duel.round>before)order.push(duel.lastMove);
    steps.add(duel.step);
  }
  assert.equal(order.length,rounds);
  return {order,steps};
}

test('all opening repertoires enter through normal play, in every phase, with no adjacent repeats or missing attacks',()=>{
  const actions=[['relayRun','surgeWave'],['jarBurst','glazeSweep'],['loomSweep','chimeDive'],['ladderMarch','koPulse']];
  for(let id=0;id<4;id++)for(let phase=1;phase<=3;phase++){
    const {order,steps}=fight(id,phase,frame=>({x:480+340*Math.sin(frame/85),y:265+175*Math.cos(frame/64)}),12);
    assert.deepEqual([...new Set(order.slice(0,3))].sort(),[0,1,2]);
    for(let i=1;i<order.length;i++)assert.notEqual(order[i],order[i-1]);
    for(let i=4;i<=order.length;i++)assert.equal(new Set(order.slice(i-4,i)).size,3);
    for(const step of actions[id]){
      assert.ok(steps.has(step),step);
      const s={...createDuel(id),step,age:.32,span:1};
      assert.equal(bossPose(s).cel,2,step);
      assert.match(duelGuide(s),/·/);
    }
  }
});

test('the same first attack leads to different follow-ups when the player changes tactics',()=>{
  const near=()=>({x:750,y:370}),far=()=>({x:80,y:100});
  assert.notDeepEqual(fight(0,1,near,3).order,fight(0,1,far,3).order);
  const travelling=frame=>({x:480+220*Math.sin(frame/25),y:270+80*Math.cos(frame/24)});
  assert.notDeepEqual(fight(1,1,far,3).order,fight(1,1,travelling,3).order);
});

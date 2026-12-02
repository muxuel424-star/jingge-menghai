import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuel } from '../src/sim/systems/chart-duel.js';
import { startCatGo,tickCatGo,loomGate } from '../src/sim/systems/duel-cat-go.js';

function encounter(id,slot,phase,player) {
  const state=createDuel(id);
  state.phase=phase;state.p={...player};
  assert.equal(startCatGo(state,slot),true);
  return state;
}
function play(s,move) {
  const hits=[],dt=1/60;
  for(let frame=0;frame<900;frame++) {
    const input=move?.(s,dt)??{};
    s.age+=dt;s.time+=dt;s.hurt=0;
    if(!tickCatGo(s,dt,input))break;
    if(s.hurt)hits.push(s.hurt);
  }
  assert.ok(['open','rest'].includes(s.step));
  return hits;
}

test('the moving silk curtain uses its visible gap and bites cut its gold knot',()=>{
  const start={x:310,y:275};
  const blocked=encounter(2,1,3,start);
  assert.deepEqual(play(blocked,s=>{s.p.y=60}),[15]);
  const pass=encounter(2,1,3,start);
  assert.deepEqual(play(pass,s=>{
    s.p.y=loomGate(s,s.step==='loomSweep'?s.age/s.span:0).y;
  }),[]);
  const cut=encounter(2,1,3,start);
  assert.deepEqual(play(cut,s=>{
    if(s.step!=='loomSweep')return;
    const gate=loomGate(s,s.age/s.span);
    s.p.y=gate.y+gate.half;
    return {bite:Math.abs(gate.x-s.p.x)<32};
  }),[]);
  assert.equal(cut.step,'open');
});

test('the cat commits to a dive that can miss, hit once, or collide with a hanging chime',()=>{
  const unmoved=encounter(2,2,1,{x:280,y:178});
  assert.deepEqual(play(unmoved),[15]);
  const dodge=encounter(2,2,1,{x:280,y:178});
  assert.deepEqual(play(dodge,s=>{if(s.chime.locked)s.p.y=300}),[]);
  assert.equal(dodge.step,'rest');
  const bait=encounter(2,2,1,{x:305,y:240});
  const bell=bait.chime.bells[2],from=bait.chime.from;
  const len=Math.hypot(bell.x-from.x,bell.y-from.y);
  bait.p.x=bell.x+(bell.x-from.x)/len*50;bait.p.y=bell.y+(bell.y-from.y)/len*50;
  assert.deepEqual(play(bait,s=>{if(s.chime.locked)s.p.y+=s.p.y<420?3:0}),[]);
  assert.equal(bait.step,'open');
  assert.ok(Math.abs(bait.b.x-bell.x)<.1);
});

test('the ladder hits in staircase order and can be cut before its final stone lands',()=>{
  const start={x:218,y:225};
  const caught=encounter(3,1,2,start),order=[];
  assert.deepEqual(play(caught,s=>{
    s.p={...s.ladder.cells[1]};
    if(s.ladder.struck!==order.at(-1)&&s.ladder.struck>=0)order.push(s.ladder.struck);
  }),[16]);
  assert.deepEqual(order,[0,1,2,3,4,5]);
  const outside=encounter(3,1,2,start);
  assert.deepEqual(play(outside,s=>{s.p={x:65,y:65}}),[]);
  const cut=encounter(3,1,2,start);
  assert.deepEqual(play(cut,s=>{
    s.p={...s.ladder.cells.at(-1)};
    return {bite:s.ladder.struck===2};
  }),[]);
  assert.equal(cut.step,'open');
});

test('the two ko eyes can be connected by swimming between beats, outer rings deal one hit each',()=>{
  const start={x:306,y:291},linked=encounter(3,2,3,start);
  assert.deepEqual(play(linked,(s,dt)=>{
    const target=s.ko.eyes[s.ko.held===1?1:0];
    const dx=target.x-s.p.x,dy=target.y-s.p.y,dist=Math.hypot(dx,dy);
    if(dist>0){const speed=Math.min(dist,165*dt);s.p.x+=dx/dist*speed;s.p.y+=dy/dist*speed}
  }),[]);
  assert.equal(linked.step,'open');
  assert.equal(linked.ko.held,2);
  const exposed=encounter(3,2,1,start);
  const [a,b]=exposed.ko.eyes;
  assert.deepEqual(play(exposed,s=>{s.p={x:(a.x+b.x)/2,y:a.y}}),[12,12]);
  const outside=encounter(3,2,1,start);
  assert.deepEqual(play(outside,s=>{s.p={x:908,y:48}}),[]);
});

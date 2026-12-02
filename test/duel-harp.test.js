import test from 'node:test';
import assert from 'node:assert/strict';
import { tickHarp, glissY, harpSoloBeat } from '../src/sim/systems/duel-harp.js';

function state(phase=1) {
  return {phase,p:{x:240,y:310},b:{x:731,y:280,weak:0,flash:0},counter:0,counterDamage:0,fx:[],sounds:[],hurt:0};
}

function at(s,meter,position=s.p,bite=false) {
  s.meter=meter;s.p={...position};s.hurt=0;
  tickHarp(s,1/60,{bite});
}

test('gliss damages only live string and offers both safe swimming and a bite counter',()=>{
  const s=state();
  at(s,2);
  assert.equal(s.harpMove.stage,'tell');
  at(s,3.22,{x:55,y:15});
  assert.equal(s.hurt,0);
  at(s,4.375);
  const m=s.harpMove,peg=m.pegs[1];
  at(s,4.375,{x:55,y:glissY(m,55)});
  assert.equal(s.hurt,16);
  at(s,4.375,{x:peg,y:glissY(m,peg)});
  assert.equal(s.hurt,0);
  at(s,4.375,s.p,true);
  assert.equal(s.counter,1);
  assert.equal(s.counterDamage,8);
  assert.ok(s.b.weak>0);
  at(s,4.6);
  assert.equal(s.harpMove,null);
  at(s,18);
  assert.notEqual(s.harpMove.descending,m.descending);
  assert.notDeepEqual(s.harpMove.pegs,m.pegs);
});

test('reprise records fixed positions and plays each explosion in order',()=>{
  const s=state();
  at(s,9);
  at(s,9.96,{x:115,y:170});
  at(s,11.11,{x:751,y:311});
  const [first,second]=s.harpMove.notes;
  assert.deepEqual([first.x,first.y,second.x,second.y],[115,170,751,311]);
  at(s,12.25,{x:first.x,y:first.y});
  assert.ok(first.fired);
  assert.equal(second.fired,false);
  assert.equal(s.hurt,15);
  at(s,12.26);
  assert.equal(s.hurt,0);
  at(s,13.17,{x:second.x+100,y:second.y});
  assert.ok(second.fired);
  assert.equal(s.hurt,0);
});

test('luring a recorded sound onto the resonator breaks the solo; late phases add a third soundprint',()=>{
  const s=state(3);
  at(s,9);
  const {socket}=s.harpMove;
  at(s,9.92,socket);
  at(s,10.76,{x:190,y:270});
  at(s,11.61,{x:420,y:440});
  assert.equal(s.harpMove.notes.length,3);
  at(s,12.26);
  assert.equal(s.counter,1);
  assert.equal(s.hurt,0);
  assert.equal(s.harpMove,null);
  at(s,12.4);
  assert.equal(s.harpMove,null);
  assert.equal(harpSoloBeat(14.9),true);
  assert.equal(harpSoloBeat(15),false);
});

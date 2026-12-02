import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuel, eaves } from '../src/sim/systems/chart-duel.js';
import { bossPose, defeatTime } from '../src/render/duel-actors.js';
import { EXPEDITION } from '../src/data/expedition.js';

test('all five bosses have separate rest, anticipation and release drawings on their actual attack clocks',()=>{
  const beats=[
    [{step:'aim',age:.84},{step:'run',age:.31}],
    [{step:'fanTell',age:.7},{step:'rest',turn:1,age:.05}],
    [{step:'silk',age:.9},{step:'pounce',age:.33,real:0,curve:{x:320,y:42},aim:{x:402,y:302}}],
    [{step:'trace',age:.6},{step:'drop',age:.21}],
    [{step:'music',meter:.8},{step:'music',meter:1.09}],
  ];
  for(const [id,[anticipate,release]] of beats.entries()){
    const s=createDuel(id);s.span=1;
    assert.equal(bossPose(s).cel,0);
    Object.assign(s,anticipate);assert.equal(bossPose(s).cel,1);
    Object.assign(s,release);
    const action=bossPose(s);
    assert.equal(action.cel,2);
    for(const value of Object.values(action))assert.ok(Number.isFinite(value));
    s.step='open';s.age=.05;assert.equal(bossPose(s).cel,0);
  }
  const cat=createDuel(2);
  Object.assign(cat,{step:'pounce',span:.59,real:0,curve:{x:323,y:eaves[0].y-80},aim:{x:586,y:331}});
  cat.age=.01;const up=bossPose(cat).tilt;
  cat.age=.57;assert.ok(up<0&&bossPose(cat).tilt>0);
});

test('the expedition defeat sequence begins and ends on the actual fight timer',()=>{
  const g={exploration:true,boss:{defeatTimer:EXPEDITION.bossDefeat}};
  assert.equal(defeatTime(g),0);
  g.boss.defeatTimer/=2;assert.equal(defeatTime(g),2);
  g.boss.defeatTimer=0;assert.equal(defeatTime(g),4);
});

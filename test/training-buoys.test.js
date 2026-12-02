import test from 'node:test';
import assert from 'node:assert/strict';
import { Expedition,expeditionProgress } from '../src/sim/expedition.js';
test('first-voyage buoys require actual swimming and two directed bites, award five pearls once',()=>{
  const g=new Expedition().start({withIntro:true}),start=g.meta.pearls??0;
  g.step(1/60,{});
  for(let i=0;i<1800&&!g.progress.tutorialDone;i++){
    const mark=g.tutorial?.mark;
    assert.ok(mark,'training should remain available');
    const dx=mark.x-g.player.x,dy=mark.y-g.player.y,d=Math.hypot(dx,dy);
    g.step(1/60,{x:dx/Math.max(1,d),y:dy/Math.max(1,d),bite:Boolean(g.tutorial.stage&&d<75)});
  }
  assert.equal(g.progress.tutorialDone,true);assert.ok(g.player.frenzy>0);
  assert.equal(g.meta.pearls,start+5);assert.ok(g.stats.eaten>=2);assert.ok(g.time<30);
  assert.equal(g.fish.some(f=>f.training),false);
  const meta={pearls:g.meta.pearls,expedition:expeditionProgress(g.progress)};
  const again=new Expedition({meta}).start({withIntro:true});assert.equal(again.tutorial,null);assert.equal(again.meta.pearls,start+5);
});
test('unattended and non-tutorial runs receive neither training charge nor reward',()=>{
  const plain=new Expedition().start();assert.equal(plain.tutorial,null);
  const g=new Expedition().start({withIntro:true});
  for(let i=0;i<5*60;i++)g.step(1/60,{});
  assert.equal(g.tutorial?.stage,0);assert.equal(g.player.frenzy,0);assert.ok(!g.progress.tutorialDone);
});

test('swimming straight through the first nursery drains hunger without farming training fish',()=>{
  const g=new Expedition({seed:267125}).start({withIntro:true});
  let trainingFish;
  g.step(1/60,{});
  for(let i=0;i<18*60;i++){
    g.step(1/60,{x:1});
    if(g.tutorial?.stage===1)trainingFish??=g.tutorial.fish;
  }
  assert.equal(g.tutorial?.stage,1);
  assert.equal(g.tutorial.fish,trainingFish);
  assert.ok(!trainingFish.eaten&&!g.progress.tutorialDone);
  assert.ok(g.stats.eaten>=20,'this route still runs through live schools');
  assert.ok(g.player.stability<85&&g.player.stability>0,'incidental meals cannot sustain a full meter');
});

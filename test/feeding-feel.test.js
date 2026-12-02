import test from 'node:test';
import assert from 'node:assert/strict';
import { Expedition } from '../src/sim/expedition.js';
import { mouthOf,inMouth,tickFeeding,startBite } from '../src/sim/systems/feeding.js';
import { mealPitch } from '../src/sim/systems/mealsize.js';
import { tickMeals } from '../src/sim/systems/frenzy.js';
import { tickHabitats } from '../src/sim/systems/habitats.js';
import { createFish } from '../src/sim/entities/fish.js';
import { touchesBody } from '../src/sim/systems/bite-contact.js';
import { movePlayer } from '../src/sim/systems/movement.js';
import { Animator } from '../src/render/animation.js';

function arena(){
  const game=new Expedition({seed:82}).start();game.entities.fish=[];
  game.player.angle=0;
  return game;
}
function fish(game,r,x=0,y=0){
  const p=game.player,prey=createFish('fry',p.x+x,p.y+y,game.nextId++,game.rng);
  prey.r=r;game.entities.fish.push(prey);return prey;
}
test('fifty front contact radii feed through the real mouth; prey outside the trailing silhouette stays safe',()=>{
  const g=arena(),p=g.player;startBite(g);
  for(let i=0;i<50;i++){
    const r=p.r*(.06+.49*i/49),a=(i%7-3)*.18;
    const reach=(p.r*2.35+r)*.8;
    const prey=fish(g,r,Math.cos(a)*reach,Math.sin(a)*reach);
    assert.ok(inMouth(p,prey,true));tickFeeding(g);assert.ok(prey.eaten);
  }
  const m=mouthOf(p);assert.ok(m.x>p.x);
  assert.equal(inMouth(p,{x:p.x-p.r*3,y:p.y,r:4},true),false);
});
test('an exhausted bite animates, lunges weakly, and emits a whiff',()=>{
  const g=arena(),p=g.player;p.dash=0;assert.ok(startBite(g));
  assert.ok(g.events.some(e=>e.type==='bite.whiff'));assert.ok(p.vx>0&&p.vx<120);
  const animator=new Animator();animator.step(p,1/60);assert.equal(animator.state,'bite');
});
test('matched meal sizes carry consistent stop, camera, and sound data for all three impact bands',()=>{
  for(const [ratio,stop,shake] of [[.2,.04,3],[.4,.08,7],[.7,.13,11]]){
    const g=arena();g.emit('eat',{size:g.player.r*ratio});
    assert.equal(g.hitstop,stop);assert.equal(g.events.at(-1).shake,shake);
    assert.equal(g.events.at(-1).tier,g.player.chew.tier);
  }
});
test('forward movement auto-feeds only small prey; an oversized fish takes damage once per swing',()=>{
  const g=arena(),p=g.player,small=fish(g,p.r*.30,p.r);tickFeeding(g);assert.equal(small.eaten,false);
  p.vx=80;tickFeeding(g);assert.ok(small.eaten);
  const large=fish(g,p.r*.8,p.r);startBite(g);tickFeeding(g);tickFeeding(g);
  assert.equal(large.eaten,false);assert.ok(large.hp>0&&large.hp<large.maxHp);
  assert.equal(g.events.filter(e=>e.type==='wild.hurt').length,1);
});
test('the pitch staircase completes an octave cycle every twelve meals',()=>{
  for(let i=0;i<12;i++)assert.equal(mealPitch(i),mealPitch(i+12));
  assert.ok(mealPitch(11)>mealPitch(1));
});

test('swimming, biting and dashing through one small school share its food allowance',()=>{
  const g=arena(),p=g.player;
  p.stability=40;p.vx=85;
  for(let i=0;i<30;i++)fish(g,12);
  tickFeeding(g);
  assert.equal(g.stats.eaten,30);
  assert.ok(Math.abs(p.stability-42)<1e-6);
  const afterSchool=p.stability;
  const prey=fish(g,12);startBite(g);tickFeeding(g);
  assert.ok(prey.eaten);assert.equal(p.stability,afterSchool);
  g.time+=1;p.biteWindow=p.biteTimer=0;p.dashing=true;
  for(let i=0;i<30;i++)fish(g,12);
  tickFeeding(g);assert.equal(g.stats.eaten,61);
  assert.ok(Math.abs(p.stability-(afterSchool+.85))<1e-6);
});

test('holding bite through an unbroken stream of fry cannot stall hunger',()=>{
  const g=arena(),p=g.player;
  g.scene={...g.scene,forage:null};g.habitat.units=[];g.entities.pickups=[];
  g.step(1/60,{});p.stability=55;
  for(let i=0;i<600;i++){
    if(i%6===0)fish(g,9,5);
    g.step(1/60,{x:1,bite:true});
  }
  assert.ok(p.biteId>8&&g.stats.eaten>40,'held bites reached the live school');
  assert.ok(p.stability<50,'even sustained feeding on these fry loses ground to hunger');
});

test('golden fry stop at 80 and cannot lower a previously full meter',()=>{
  for(const [before,after] of [[79.8,80],[94,94]]){
    const g=arena(),p=g.player;
    p.stability=before;p.frenzy=5;startBite(g);
    for(let i=0;i<10;i++)fish(g,12);
    tickFeeding(g);assert.equal(p.frenzyMeals.length,10);
    tickMeals(g,1);
    assert.equal(g.stats.eaten,10);assert.equal(p.stability,after);
  }
});

test('the same actual prey size gives the same food across hunting methods and player sizes',()=>{
  const samples=[];
  for(const [radius,manual] of [[23,false],[23,true],[70,true]]){
    const g=arena(),p=g.player;
    p.r=radius;p.stability=30;p.vx=90;
    const prey=fish(g,12);
    if(manual)startBite(g);
    tickFeeding(g);assert.ok(prey.eaten);
    samples.push(p.stability-30);
  }
  assert.ok(samples[0]>0&&samples[0]<=1.5);
  assert.equal(samples[1],samples[0]);assert.equal(samples[2],samples[0]);
});

test('a multi-bite ray and a giant restore progressively larger portions',()=>{
  const g=arena(),p=g.player;
  for(const [kind,r,minimum,maximum] of [['manta',42.5,18,21],['abyss',205,57,65]]){
    p.stability=25;
    const prey=createFish(kind,p.x,p.y,g.nextId++,g.rng);
    prey.r=r;g.entities.fish.push(prey);
    let swings=0;
    while(!prey.eaten&&swings++<40){
      p.biteTimer=0;startBite(g);tickFeeding(g);
      if(!prey.eaten)assert.equal(p.stability,25,'damage alone is not a meal');
    }
    assert.ok(prey.eaten&&swings>1);
    assert.ok(p.stability-25>=minimum&&p.stability-25<=maximum,kind+' actual food '+(p.stability-25));
  }
});

test('a small edible scrap uses its piece size even when its parent was a giant',()=>{
  const g=arena(),p=g.player;
  // One remote resident keeps the reef system running without other nearby meals.
  const resident=g.habitat.units[0];resident.x=p.x+3600;g.habitat.units=[resident];
  p.stability=90;g.habitat.remains=[{x:p.x,y:p.y,t:5,r:12,food:39,mem:6,edible:true}];
  tickHabitats(g,0);
  assert.equal(g.stats.scavenged,1);assert.equal(p.stability,90);
});
test('taps survive cooldown and held attacks respect the increasing feed cadence',()=>{
  const g=arena(),p=g.player;g.step(1/60,{});p.biteTimer=.075;p.biteConnected=true;
  g.step(1/60,{bite:true});for(let i=0;i<6;i++)g.step(1/60,{});
  assert.equal(p.biteId,1);p.biteTimer=0;p.feelChain=8;startBite(g);assert.equal(p.biteTimer,.26);
});

test('ordinary fish touching the flank, shoulder or lower body register at actual sprite pixels',()=>{
  for(const [x,y] of [[2,15],[2,-35],[4,35],[-27,0]]){
    const g=arena(),p=g.player,prey=fish(g,6,x,y);
    startBite(g);tickFeeding(g);assert.ok(prey.eaten,`contact at ${x},${y}`);
    assert.equal(g.stats.eaten,1);
    tickFeeding(g);assert.equal(g.stats.eaten,1);
  }
});

test('fast grazing contacts sweep both actors, while teleports and nearby empty water do not count',()=>{
  const p={x:25,y:0,r:23,prevX:-25,prevY:0};
  const prey={x:0,y:-57,r:2};
  assert.equal(touchesBody({...p,prevX:25},prey),false);
  assert.equal(touchesBody(p,prey),true);
  assert.equal(touchesBody({...p,x:90,prevX:-90},prey),false);
  assert.equal(touchesBody(p,{...prey,y:-68}),false);
  const movingPrey={x:25,prevX:-25,y:-57,prevY:-57,r:2};
  assert.equal(touchesBody({...p,x:0,prevX:0},movingPrey),true);
});

test('a sprint snaps at body contact; a distant fish and prey across a barrier are safe',()=>{
  const g=arena(),p=g.player;p.dashing=true;p.vx=200;
  const near=fish(g,11,-11,8),ahead=fish(g,11,100,0);
  const dash=p.dash;tickFeeding(g);assert.equal(p.dash,dash);assert.ok(p.biteId&&near.eaten);assert.equal(ahead.eaten,false);
  const other=arena(),f=fish(other,7,30,0);
  other.terrain.contains=()=>true;
  startBite(other);tickFeeding(other);assert.equal(f.eaten,false);
});

test('a swimming fry can reach a resting body and a vertical bite keeps its previous heading',()=>{
  const g=arena(),p=g.player,prey=fish(g,6,0,18);
  p.vx=p.vy=0;prey.vy=90;tickFeeding(g);assert.ok(prey.eaten);
  p.angle=Math.PI/2;p.vx=p.vy=0;startBite(g);
  movePlayer(g,1/60,{x:0,y:0});
  assert.ok(p.vy>2*Math.abs(p.vx));
  p.airborne=true;movePlayer(g,1/60,{x:-1,y:0});
  assert.equal(p.angle,Math.PI);
});

test('swimming through a mouth-sized fish feeds at contact, with no bite press and no distant pull',()=>{
  const g=arena(),p=g.player;p.vx=90;
  const flank=fish(g,p.r*.48,-22,15),distant=fish(g,p.r*.48,p.r*2.7);
  tickFeeding(g);assert.ok(flank.eaten);assert.equal(distant.eaten,false);
  assert.equal(p.biteId,0);
});

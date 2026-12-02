import test from 'node:test';
import assert from 'node:assert/strict';
import { Expedition } from '../src/sim/expedition.js';
import { createDuel, tickDuel, bells } from '../src/sim/systems/chart-duel.js';
import { createTerrain } from '../src/sim/terrain.js';
import { chargingContact } from '../src/sim/systems/duel-contact.js';
import { duelHeights } from '../src/sim/systems/duel-pose.js';
import { hitBoss } from '../src/sim/systems/combat.js';
import { TUNING as T } from '../src/data/tuning.js';

function room(id=0) {
  const game=new Expedition().start();
  game.loadSea(id);
  assert.ok(game.enterBoss());
  return game;
}

function approach(game,dx,dy,fromX=dx,fromY=dy) {
  const {boss,player}=game;
  Object.assign(player,{
    x:boss.x+dx,y:boss.y+dy,prevX:boss.x+fromX,prevY:boss.y+fromY,
    biteWindow:T.feel.biteWindow,angle:dy<0?-Math.PI/2:Math.PI/2
  });
}

test('an active bite touching the face or hem can hurt every boss, with one impact per swing',()=>{
  for(let id=0;id<5;id++){
    const halfHeight=duelHeights[id]/2;
    for(const [x,y] of [[-15,-halfHeight-44],[0,halfHeight+33]]){
      const g=room(id),b=g.boss,p=g.player,hits=[];
      g.bus.on('bite.impact',e=>hits.push(e));
      approach(g,x,y);
      if(y<0)assert.ok(Math.hypot(x,y)>b.r+T.tiers[p.tier].reach+T.bite.reachBonus);
      p.biteWindow=0;
      hitBoss(g);
      assert.equal(b.hp,b.maxHp,'brushing a boss without biting');
      p.biteWindow=T.feel.biteWindow;
      hitBoss(g);
      assert.ok(b.hp<b.maxHp,b.key);
      const hp=b.hp;
      b.invuln=0;
      hitBoss(g);
      assert.equal(b.hp,hp);
      assert.equal(hits.length,1);
      assert.ok(Math.abs(hits[0].y-b.y)>25,'the spark lands on the contacted artwork');
    }
  }
});

test('a single fast pass clips the moving silhouette but an instant lane change never hits along its trail',()=>{
  const g=room(),b=g.boss;
  // A horizontal pass skims the top of the runner. Both end positions miss.
  for(const dx of [-45,19]){
    approach(g,dx,-116);
    hitBoss(g);
    assert.equal(b.hp,b.maxHp);
  }
  approach(g,19,-116,-45,-116);
  hitBoss(g);
  assert.ok(b.hp<b.maxHp);
  b.invuln=0;b.duel.b.flash=0;g.player.hitIds.clear();
  const hp=b.hp;
  b.prevX=b.x+400;
  approach(g,200,0);
  hitBoss(g);
  assert.equal(b.hp,hp);
});

test('empty water beside the art stays empty and boss protection can expire inside one bite',()=>{
  const g=room(),b=g.boss,events=[];
  g.bus.on('bite',e=>events.push(e));
  approach(g,120,120);
  hitBoss(g);
  assert.equal(b.hp,b.maxHp);
  approach(g,0,0);
  b.invuln=.03;
  hitBoss(g);hitBoss(g);
  assert.equal(events.filter(e=>e.armor&&e.hit).length,1);
  assert.equal(b.hp,b.maxHp);
  b.invuln=0;
  hitBoss(g);
  assert.ok(b.hp<b.maxHp);
});


test('holding dash starts an animated contact bite on all five bosses; water and walls do not',()=>{
  for(let id=0;id<5;id++){
    const g=room(id),p=g.player,b=g.boss,points=[],strikes=[];
    g.bus.on('bite',event=>{if(!event.hit)strikes.push(event)});
    g.bus.on('boss.hurt',event=>points.push(event));
    function dashFrom(x,y){
      approach(g,x,y);
      Object.assign(p,{dashing:true,biteWindow:0,biteTimer:0,angle:0});
      hitBoss(g);
    }
    dashFrom(-250,0);
    assert.equal(strikes.length,0);
    dashFrom(0,-46);
    assert.ok(p.contactBite&&p.biteConnected,b.key);
    assert.equal(strikes.length,1);
    assert.equal(points.length,1);
    assert.equal(points[0].amount,b.maxHp-b.hp);
    assert.ok(points[0].y<b.y-15);
    b.invuln=0;
    const hp=b.hp;
    hitBoss(g);
    assert.equal(b.hp,hp,'one swing cannot hurt the same target twice');
    // A thin full-height divider lies between the mouth and every target disc.
    g.terrain=createTerrain({width:g.scene.width,height:g.scene.height,solids:[
      {x:b.x-56,y:b.y,w:5,h:350}
    ]});
    approach(g,-62,0);
    p.angle=0;p.hitIds.clear();
    hitBoss(g);
    assert.equal(b.hp,hp,'a forward bite cannot reach through a divider');
  }
});

test('enlarging the room preserves body contact distances during a boss charge',()=>{
  for(const id of [0,2]){
    const duel=createDuel(id);
    function contacts(arenaScale){
      duel.arenaScale=arenaScale;
      const result=[];
      for(let x=-130;x<=130;x+=5){
        duel.p={x:duel.b.x+x/arenaScale,y:duel.b.y,r:15/arenaScale};
        result.push(Boolean(chargingContact(duel,duel.b)));
      }
      return result;
    }
    const original=contacts(1);
    assert.ok(original.includes(true)&&original.includes(false));
    assert.deepEqual(contacts(1672/960),original);
  }
});

test('swimming into a bell while the jaw stays open counts once per bite',()=>{
  const s=createDuel(1),target=bells[0];
  const tick=(x,y,id)=>tickDuel(s,1/60,{player:{x,y,r:15},phase:1,bite:true,biteId:id});
  tick(target.x+65,target.y,3);
  assert.equal(s.bellsLit.length,0);
  tick(target.x+44,target.y,3);
  assert.deepEqual(s.bellsLit,[0]);
  tick(bells[1].x,bells[1].y,3);
  assert.deepEqual(s.bellsLit,[0]);
  tick(bells[1].x,bells[1].y,4);
  assert.equal(s.counter,1);
});

test('porcelain follows both moving bodies and hits the first of swimmer and plate',()=>{
  const s=createDuel(1);s.time=1;
  const run=(from,to,player)=>{
    s.shots=[{kind:'shard',x:from,y:116,vx:(to-from)*60,vy:0,age:0,life:2}];
    tickDuel(s,1/60,{player:{prevY:116,y:116,r:15,...player},phase:1});
    return s.hurt;
  };
  assert.equal(run(360,390,{prevX:402,x:350}),13,'paths meet between samples');
  assert.equal(run(100,340,{prevX:334,x:334}),0);
  assert.equal(s.plateHp[0],2);
  assert.equal(run(95,147,{prevX:105,x:105}),13,'swimmer before the plate');
  assert.equal(s.plateHp[0],2);
});

test('row damage matches the painted strip in space and time',()=>{
  const s=createDuel(3);
  s.fields=[{kind:'row',y:270,age:0,tell:.5,life:2,damage:16}];
  const hit=(x,y,dt)=>{tickDuel(s,dt,{player:{x,y,r:15},phase:1});return s.hurt;};
  assert.equal(hit(120,270,.25),0);
  assert.equal(hit(120,270,.251),16);
  assert.equal(hit(120,294,1/60),0);
  assert.equal(hit(-80,270,1/60),0);
});

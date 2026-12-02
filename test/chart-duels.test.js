import test from 'node:test';
import assert from 'node:assert/strict';
import { Expedition, expeditionProgress } from '../src/sim/expedition.js';
import { EXPEDITION } from '../src/data/expedition.js';
import { loomGate } from '../src/sim/systems/duel-cat-go.js';
import { bell, bells, strings, dist } from '../src/sim/systems/chart-duel.js';

function approach(player, target, extra={}) {
  const dx=target.x-player.x,dy=target.y-player.y,d=Math.hypot(dx,dy);
  return { x:dx/Math.max(20,d),y:dy/Math.max(20,d),dash:d>120&&player.stamina>.14,...extra };
}

test('each boss has its own full arrival and a shorter re-entry in the same expedition', () => {
  const game=new Expedition().start();
  for(let region=0;region<5;region++){
    game.loadSea(region);
    assert.ok(game.enterBoss());
    assert.equal(game.boss.firstArrival,true);
    assert.equal(game.boss.introLength,EXPEDITION.bossIntro);
    game.usePortal({kind:'retreat'});
    assert.ok(game.enterBoss());
    assert.equal(game.boss.firstArrival,false);
    assert.equal(game.boss.introLength,EXPEDITION.bossReentry);
    game.usePortal({kind:'retreat'});
  }
});

function counterInput(game) {
  const d=game.boss.duel,p={...d.p,stamina:game.player.dash/100};
  let target={x:241,y:280},bite=false,sing=false;
  if(d.step==='open'){
    target=d.b;bite=dist(p,target)<60;
  }else switch(d.id){
    case 0:
      target={x:470,y:bell.y+4};
      if(d.step==='run'||d.step==='aim'&&d.span-d.age<.41)target.y=d.lane+99;
      break;
    case 1:
      target=d.ringCool>1?{x:220,y:113}:bells[d.bellsLit.includes(0)?1:0];
      bite=d.ringCool<=1&&dist(p,target)<44;
      break;
    case 2:
      if(d.step==='loomTell'||d.step==='loomSweep'){
        const gate=loomGate(d,d.step==='loomTell'?0:Math.min(1,d.age/d.span+.06));
        target={x:gate.x,y:gate.y+gate.half};bite=dist(p,target)<47;
      }else if(d.step==='silk'){
        target={x:(d.b.x+d.anchor.x)/2,y:(d.b.y+d.anchor.y)/2};
        bite=dist(p,target)<29;
      }
      break;
    case 3:
      if(d.step==='ladderTell'||d.step==='ladderMarch'){target=d.ladder.cells.at(-1);bite=dist(p,target)<45;}
      if(d.step==='koTell'||d.step==='koPulse')target=d.ko.eyes[Math.min(1,d.ko.held)];
      if(d.step==='trace')target=d.liberty;
      if(d.step==='drop')target={x:d.drop.x+95,y:d.drop.y+20};
      break;
    case 4: {
      const next=d.meter%2>1.7?d.nextString:d.activeString;
      target={x:330,y:strings[next]};
      const beat=Math.round(d.meter);
      sing=d.step==='music'&&Math.abs(d.meter-beat)<.045&&Math.abs(p.y-target.y)<40&&beat!==d.scoreBeat;
      break;
    }
  }
  return approach(p,target,{bite:bite||dist(p,d.b)<36,sing});
}

test('players can counter every expedition boss using actual controls and swim out after victory',()=>{
  for(let id=0;id<5;id++){
    const progress=expeditionProgress({clears:id,checkpoint:id,levels:{power:2,bite:2,speed:2}});
    const g=new Expedition({meta:{expedition:progress}}).start();
    g.place(g.scene.gate);g.step(1/60,{interact:true});
    for(let i=0;i<200&&g.transit;i++)g.step(1/60,{});
    assert.equal(g.state,'BOSS');
    const b=g.boss,phases=new Set(),engagedZones=new Set();
    for(let i=0;i<6000&&!g.ended&&!b.down;i++){
      g.step(1/60,counterInput(g));phases.add(b.phase);
      if(!b.duel.travel&&!b.duel.waiting)engagedZones.add(b.duel.zoneIndex);
    }
    assert.equal(b.down,true,b.key);
    assert.ok(b.duel.counter>=2,b.key);
    assert.deepEqual([...phases],[1,2,3],b.key);
    assert.deepEqual([...engagedZones],[0],b.key+' fought all phases in one room');
    assert.equal(progress.clears,id+1);
    for(let i=0;i<200&&b.defeatTimer>0;i++)g.step(1/60,{});
    const exit=g.activePortals[0],p=g.player;
    assert.equal(exit.kind,'exit');
    for(let i=0;i<510&&dist(exit,p)>75;i++){
      const distance=dist(exit,p);
      g.step(1/60,{x:(exit.x-p.x)/distance,y:(exit.y-p.y)/distance,dash:true});
    }
    assert.ok(dist(exit,p)<=75,b.key+' exit unreachable after victory');
    g.step(1/60,{interact:true});
    for(let i=0;i<205;i++)g.step(1/60,{});
    if(id===4)assert.equal(g.result.outcome,'CLEARED');
    else {assert.equal(g.region,id+1);assert.equal(g.state,'DEEP');}
  }
});

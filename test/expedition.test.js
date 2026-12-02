import test from 'node:test';
import assert from 'node:assert/strict';
import { ABILITY_GROWTH, AIR_HUNT, EXPEDITION as E, FORMS, FRENZY, OPEN_SEAS, SONG_PULSE } from '../src/data/expedition.js';
import { TUNING as T } from '../src/data/tuning.js';
import { Expedition, expeditionProgress, formAvailable } from '../src/sim/expedition.js';
import { hitBoss } from '../src/sim/systems/combat.js';
import { floorAt, Terrain } from '../src/sim/terrain.js';
import { canEat, fitsMouth } from '../src/sim/systems/feeding.js';
import { createFish } from '../src/sim/entities/fish.js';
import { tickSurface } from '../src/sim/systems/surface.js';
import { tickMeals } from '../src/sim/systems/frenzy.js';
import { tickHabitats } from '../src/sim/systems/habitats.js';
import { tickResources } from '../src/sim/systems/movement.js';
import { applyItem } from '../src/sim/systems/items.js';
import { beginJetLaunch, tickJetLaunch } from '../src/sim/systems/jet-launch.js';

const run=(game,frames,input={})=>{for(let i=0;i<frames;i++)game.step(T.sim.step,input);};

function withForm(key){
  const game=new Expedition({meta:{pearls:900,expedition:expeditionProgress({clears:5})}});
  assert.ok(game.purchaseForm(key));
  game.progress.form=key;game.start();
  run(game,2);
  return game;
}

test('new forms cost pearls once, grow with price, and preserve owned and equipped forms in saves',()=>{
  assert.equal(expeditionProgress({clears:1,form:'tide'}).form,'tide');
  const meta={pearls:2000,expedition:expeditionProgress()},game=new Expedition({meta});
  assert.equal(game.purchaseForm('diamond'),false);
  assert.equal(meta.pearls,2000);
  assert.equal(game.purchaseForm('__proto__'),false);
  game.progress.clears=5;
  const priced=Object.entries(FORMS).filter(([,form])=>form.price).sort((a,b)=>a[1].price-b[1].price);
  let weaker=FORMS.basic;
  for(const [key,form] of priced){
    assert.ok(['hp','bite','speed'].every(stat=>form[stat]>weaker[stat]));
    weaker=form;
    const balance=meta.pearls;
    assert.equal(formAvailable(game.progress,key),false);
    assert.ok(game.purchaseForm(key));
    assert.ok(formAvailable(game.progress,key));
    assert.equal(game.purchaseForm(key),false);
    assert.equal(meta.pearls,balance-form.price);
  }
  game.progress.form='diamond';
  const reloaded=expeditionProgress(JSON.parse(JSON.stringify(game.progress)));
  assert.equal(reloaded.form,'diamond');
  assert.deepEqual(reloaded.ownedForms,priced.map(([key])=>key));
  game.start();
  assert.equal(game.player.r,T.player.radius);
  assert.equal(game.player.speedMul,FORMS.diamond.speed);
  const poor=new Expedition({meta:{pearls:34,expedition:expeditionProgress()}});
  assert.equal(poor.purchaseForm('moon'),false);
  assert.equal(poor.meta.pearls,34);
  poor.start();
  poor.meta.pearls=100;
  assert.equal(poor.purchaseForm('moon'),false);
});

const use=(game,frames,input={})=>{
  game.input={x:1,y:0,...input};
  for(let i=0;i<frames;i++)game.tickSong(T.sim.step);
};
const target=(p,x,y=0,r=25)=>({x:p.x+x,y:p.y+y,r,key:'testFish',hp:300,maxHp:300,spec:{guild:'patrol'}});
function field(key,offsets){
  const game=withForm(key);
  game.terrain.contains=()=>false;
  const fish=offsets.map(([x,y,r])=>target(game.player,x,y,r));
  game.habitat.units=fish;
  return {game,p:game.player,fish};
}

test('moon blade hits on both legs and never heals or changes whale-song charge',()=>{
  const {game,p,fish:[foe,behind]}=field('moon',[[160,0],[-150,0]]);
  p.hp=45;
  use(game,1,{skill:true});
  assert.equal(p.formCast.phase,'out');
  use(game,19);
  const outbound=foe.hp;
  assert.ok(outbound<300);
  use(game,70);
  assert.equal(p.formCast,null);
  assert.ok(foe.hp<outbound);
  assert.equal(behind.hp,300);
  assert.equal(p.hp,45);
  assert.equal(p.songCharge,1);
});

test('coral commits damage only on release and limits it to the charge direction',()=>{
  const {game,p,fish:[front,back]}=field('coral',[[240,0],[-140,0]]);
  use(game,52,{skill:true});
  assert.equal(p.formCast.phase,'charge');
  assert.equal(front.hp,300);
  use(game,1);
  assert.equal(p.formCast,null);
  assert.ok(front.hp<240);
  assert.ok(front.stun>=1);
  assert.equal(back.hp,300);
  assert.ok(game.enterBoss());
  const boss=game.boss;
  game.place({x:boss.x-235,y:boss.y});
  p.formSkillCd=0;
  boss.attack={mode:'windup'};
  boss.bullets=[{x:p.x+100,y:p.y},{x:p.x-160,y:p.y}];
  const hp=boss.hp;
  use(game,52,{skill:true});use(game,1);
  assert.ok(boss.hp<hp);
  assert.equal(boss.attack,null);
  assert.equal(boss.bullets.length,1);
});

test('prism can redirect its second lunge and stops at a solid wall',()=>{
  const {game,p,fish:[front]}=field('prism',[[175,0]]);
  const from={x:p.x,y:p.y};
  use(game,1,{skill:true});use(game,18);
  assert.equal(p.formCast.phase,'chain');
  assert.ok(p.x-from.x>280&&front.hp<300);
  const x=p.x;
  game.terrain.contains=(cx,cy,r)=>cy-r<from.y-130;
  use(game,1,{skill:true,x:0,y:-1});use(game,18,{x:0,y:-1});
  assert.equal(p.x,x);
  assert.ok(p.y<from.y-85&&p.y-p.r>=from.y-130);
  use(game,1,{skill:true,x:0,y:1});
  assert.notEqual(p.formCast?.phase,'dash');
  const quick=field('prism',[]);
  const startY=quick.p.y;
  use(quick.game,1,{skill:true});use(quick.game,4);
  use(quick.game,1,{skill:true,x:0,y:-1});use(quick.game,35);
  assert.ok(quick.p.y<startY-280);
});

test('gold anchor reels the first target within bite reach and leaves heavy prey in place',()=>{
  const {game,p,fish:[front,back]}=field('gold',[[280,0],[355,0]]);
  use(game,1,{skill:true});use(game,15);
  assert.equal(p.formCast.phase,'reel');
  assert.equal(p.formCast.target,front);
  use(game,47);
  assert.ok(front.x-p.x<p.r+front.r+8);
  assert.ok(front.hp<300);
  assert.equal(back.hp,300);
  const giant=field('gold',[[340,0,92]]);
  giant.fish[0].spec.guild='giant';
  const start=giant.fish[0].x;
  use(giant.game,1,{skill:true});use(giant.game,45);
  assert.equal(giant.fish[0].x,start);
  assert.ok(giant.fish[0].hp<300);
  assert.equal(giant.p.formCast,null);
});

test('diamond is directional, only parries during its window, and fires real shards',()=>{
  const {game,p,fish:[foe]}=field('diamond',[[255,0]]);
  use(game,8,{skill:true});
  const hp=p.hp;
  assert.equal(game.damagePlayer(8,'shark',foe),false);
  assert.equal(p.hp,hp);
  assert.equal(p.formCast.phase,'shards');
  assert.equal(p.formCast.shards.length,3);
  use(game,47);
  assert.ok(foe.hp<300);
  const missed=field('diamond',[[260,0],[-170,0]]);
  use(missed.game,1,{skill:true});
  assert.equal(missed.game.damagePlayer(5,'rear',missed.fish[1]),true);
  use(missed.game,44);
  assert.equal(missed.p.formCast,null);
  missed.p.invuln=0;
  assert.equal(missed.game.damagePlayer(5,'late',missed.fish[0]),true);
});

test('astral pulls toward a placed point and explodes on recast or timeout independently of F',()=>{
  const {game,p,fish:[near,far]}=field('astral',[[373,105],[720,0]]);
  const prev=near.y;
  use(game,1,{skill:true});
  assert.equal(p.formCast.phase,'vortex');
  assert.ok(p.formCast.x-p.x>325);
  use(game,24);
  assert.ok(near.y<prev-50);
  assert.equal(near.hp,300);
  use(game,1,{skill:true});
  assert.equal(p.formCast,null);
  assert.ok(near.hp<200);
  assert.equal(far.hp,300);
  assert.equal(p.songCharge,1);
  const auto=field('astral',[[361,40]]);
  use(auto.game,1,{skill:true});use(auto.game,140);
  assert.ok(auto.fish[0].hp<200);
  assert.equal(auto.p.formCast,null);
});


test('the first jet launches far and bounces off live sea terrain',()=>{
  const game=new Expedition().start(),p=game.player;
  game.habitat.units=[];game.entities.fish=[];game.entities.hazards=[];
  const jet=game.facilities[0];
  game.place(jet);run(game,2);
  const start={x:p.x,y:p.y},collisions=[];
  game.bus.on('jet.bounce',event=>{
    assert.ok(p.vx*event.nx+p.vy*event.ny>0);
    collisions.push(event);
  });
  run(game,1,{interact:true});
  assert.ok(Math.hypot(p.vx,p.vy)>5*E.dashSpeed);
  for(let i=0;i<240&&p.jetAssist;i++){
    run(game,1);
    assert.equal(game.terrain.contains(p.x,p.y,p.r,p.tier),false);
  }
  assert.ok(!p.jetAssist);
  assert.ok(collisions.length>=2);
  assert.ok(Math.hypot(p.x-start.x,p.y-start.y)>5000);
  assert.equal(p.hp,p.maxHp);
});

test('jet substeps reflect across both thin walls without tunneling',()=>{
  const scene={width:1200,height:920,waterline:500,solids:[
    {x:344,y:695,w:6,h:310},{x:682,y:695,w:6,h:310},
  ]};
  const player={x:510,y:682,r:23,tier:0,dir:1,dash:100};
  const hits=[];
  const game={player,scene,terrain:new Terrain(scene),emit:(name,event)=>{if(name==='jet.bounce')hits.push(event.nx);}};
  beginJetLaunch(player,0);
  for(let i=0;i<100;i++){
    tickJetLaunch(game,T.sim.step,{});
    assert.ok(player.x>367&&player.x<659);
  }
  assert.deepEqual(hits.slice(0,4),[-1,1,-1,1]);
  assert.ok(hits.length>=5);
});

test('a sprint breach can catch a helicopter with a normal air bite',()=>{
  const game=new Expedition().start(),p=game.player,h=game.surface.helicopters[0];
  game.surface.ships=[];game.surface.birds=[];
  game.place({x:955,y:game.scene.waterline+85});run(game,2);
  const catches=[];game.bus.on('eat',event=>{if(event.kind==='helicopter')catches.push(event);});
  for(let i=0;i<120&&!h.dead;i++)run(game,1,{y:-1,dash:true,bite:p.airborne&&Math.abs(p.y-h.y)<94});
  assert.ok(h.dead>0);
  assert.equal(catches.length,1);assert.equal(catches[0].aerial,true);
  assert.equal(game.stats.helicopters,1);
  assert.ok(game.pearls>=AIR_HUNT.pearls);
});

test('whale song fires on press, stuns a predator, and never repeats from a held press',()=>{
  const game=new Expedition().start(),p=game.player;
  const f=game.habitat.units.find(f=>f.key==='porcelainShark');
  Object.assign(f,{x:p.x+100,y:p.y});
  const casts=[];game.bus.on('song.release',event=>casts.push(event));
  game.input={sing:true};game.tickSong(T.sim.step);
  assert.equal(p.songCharge,0);assert.equal(casts.length,1);
  assert.equal(casts[0].instant,true);assert.equal(game.song.active,false);
  assert.equal(f.stun,T.fish.stunPerfect);
  for(let i=0;i<SONG_PULSE.recharge/T.sim.step+2;i++)game.tickSong(T.sim.step);
  assert.equal(p.songCharge,1);assert.equal(casts.length,1);
  game.input={sing:false};game.tickSong(T.sim.step);
  assert.ok(game.enterBoss());
  const b=game.boss;
  game.place({x:b.x-96,y:b.y});
  b.attack={mode:'windup'};b.bullets=[{x:p.x,y:p.y},{x:p.x+900,y:p.y}];
  game.input={sing:true};game.tickSong(T.sim.step);
  assert.equal(casts.length,2);assert.equal(b.attack,null);
  assert.equal(b.bullets.length,1);assert.ok(b.stun>=SONG_PULSE.bossStun);
});

test('the seabed and its deepest trench have sparse playable schools in each sea',()=>{
  const game=new Expedition().start();
  for(let i=0;i<OPEN_SEAS.length;i++){
    if(i)game.loadSea(i);
    const scene=game.scene;
    const bottom=game.habitat.units.filter(f=>f.site.deepShoal&&f.site.id.endsWith('-floor'));
    assert.ok(bottom.length>60);
    const [deepX]=scene.floor.reduce((a,b)=>a[1]>b[1]?a:b);
    assert.ok(bottom.some(f=>Math.abs(f.x-deepX)<1650&&floorAt(f.x,scene)-f.y<640));
    assert.ok(bottom.every(f=>!game.terrain.contains(f.x,f.y,f.r,2)));
  }
});

test('sea facilities boost, refill, scan, and preserve salvage across revisits',()=>{
  const game=new Expedition().start(),p=game.player;
  const [jet]=game.facilities;
  const refuge=game.facilities.find(f=>f.kind==='refuge'),sonar=game.facilities.find(f=>f.kind==='sonar');
  const vault=game.facilities.find(f=>f.kind==='vault');
  game.habitat.units=[];game.entities.fish=[];
  game.place(jet);run(game,2);p.dash=0;run(game,1,{interact:true});
  assert.ok(p.jetAssist&&p.dash>50);assert.ok(jet.readyAt>game.time);
  run(game,20);
  assert.ok(Math.hypot(p.x-jet.x,p.y-jet.y)>90);
  game.place(refuge);run(game,2);p.hp=30;p.stability=25;
  run(game,1,{interact:true});
  assert.ok(p.hp>60&&p.stability>55);
  game.place(sonar);run(game,2);run(game,1,{interact:true});
  assert.ok(game.facilityScan?.until>game.time+12);
  game.place(vault);run(game,2);run(game,1,{bite:true});
  assert.ok(vault.claimed);assert.deepEqual(vault.loot.map(x=>x.key),['planktonLure','echoCharge']);
  p.songCharge=.23;
  assert.ok(applyItem(game,'echoCharge'));assert.ok(Math.abs(p.songCharge-.81)<1e-6);
  assert.ok(applyItem(game,'planktonLure'));assert.ok(p.buffs.some(b=>b.key==='planktonLure'));
  game.loadSea(1);game.loadSea(0);
  assert.equal(game.facilities.find(f=>f.kind==='vault'),vault);
  assert.ok(vault.loot.every(item=>game.entities.pickups.includes(item)));
});

test('a tapped facility keeps its reach and takes priority over a nearby gate',()=>{
  const game=new Expedition().start();
  const gate=game.scene.gate,jet=game.facilities[1];
  Object.assign(jet,{x:gate.x,y:gate.y});
  const interactTarget={kind:'facility',item:jet};
  game.habitat.units=[];game.entities.fish=[];
  run(game,2,{interactTarget});
  assert.equal(jet.lastUse,-Infinity);

  game.place(gate);
  assert.ok(game.doorTarget);
  run(game,1,{interactTarget});
  assert.equal(game.transit,null);
  assert.ok(game.player.jetAssist);

  game.place(gate);
  run(game,1,{interactTarget:{kind:'portal',item:game.doorTarget}});
  assert.equal(game.transit?.door.kind,'boss');
});

test('bone whale patrols clear water and telegraphs a damaging charge when approached',()=>{
  const game=new Expedition().start(),p=game.player;
  const whales=game.habitat.units.filter(f=>f.key==='archiveWhale');
  assert.ok(whales.every(f=>f.patrol&&f.patrol.to-f.patrol.from>=224));
  const whale=whales.find(f=>f.patrol.to-f.x>680);
  game.habitat.units=[whale];
  game.targetGrace=0;
  p.x=whale.x;p.y=whale.y-840;
  const initialX=whale.x;
  for(let i=0;i<115;i++)tickHabitats(game,T.sim.step);
  assert.ok(Math.abs(whale.x-initialX)>115);
  assert.equal(whale.mode,'roam');
  assert.equal(game.terrain.contains(whale.x,whale.y,whale.r,2),false);
  Object.assign(p,{x:whale.x+400,y:whale.y,vx:0,vy:0});
  const startHp=p.hp,events=[];
  for(const key of ['fish.tell','fish.attack','hurt'])game.bus.on(key,event=>events.push({key,event}));
  for(let i=0;i<170&&p.hp===startHp;i++)tickHabitats(game,T.sim.step);
  assert.deepEqual(events.map(e=>e.key),['fish.tell','fish.attack','hurt']);
  assert.ok(events[0].event.windup>=.6);
  assert.equal(events[2].event.by,'archiveWhale');
  assert.ok(p.hp<startHp);
});

test('frenzy charges slowly, locks charging through its cooldown, and gives free sprint',()=>{
  const game=new Expedition().start(),p=game.player;
  game.scene={...game.scene,forage:new Map()};game.activeForage.clear();game.forageCenter=null;
  game.entities.fish=[];game.habitat.units=[];
  const need=Math.ceil(FRENZY.target/FRENZY.chargePerMeal);
  assert.equal(need,137);
  for(let n=0;n<need-1;n++)game.addMem(0,1);
  assert.equal(p.frenzy,0);assert.ok(p.satiety<FRENZY.target);
  p.dash=0;p.dashExhausted=true;
  game.addMem(0,1);
  assert.equal(p.frenzy,T.combo.frenzyHold);assert.equal(p.satiety,0);
  for(let n=0;n<need+1;n++)game.addMem(0,1);
  assert.equal(p.satiety,0);assert.equal(p.frenzy,T.combo.frenzyHold);
  run(game,2);
  run(game,360,{x:1,dash:true});
  assert.equal(p.dashing,true);assert.equal(p.dash,0);
  run(game,70,{x:1,dash:true});
  assert.equal(p.frenzy,0);assert.equal(p.dashing,false);assert.equal(p.dashExhausted,true);
  assert.ok(p.frenzyCooldown>=FRENZY.cooldown-.2);
  for(let n=0;n<need;n++)game.addMem(105,3,'needle',FRENZY.goldenCharge);
  assert.equal(p.satiety,0);
  for(let i=0;i<Math.ceil(FRENZY.cooldown/T.sim.step)+1;i++)tickResources(game,T.sim.step);
  game.addMem(3,1);
  assert.equal(p.satiety,FRENZY.chargePerMeal);
});

test('gold meals take longer for bigger prey, block giants, and release unfinished prey on expiration',()=>{
  const game=new Expedition({seed:3}).start(),p=game.player;
  game.habitat.units=[];game.entities.pickups=[];
  function fish(kind,r,offset){
    const fish=createFish(kind,p.x+offset,p.y,game.nextId++,game.rng);
    fish.r=r;return fish;
  }
  const small=fish('fry',9,24),big=fish('lantern',33,33),giant=fish('abyss',130,70);
  game.entities.fish=[small,big,giant];
  p.r=40;p.frenzy=T.combo.frenzyHold;
  const events=[];game.bus.on('eat',x=>events.push(x));
  run(game,1);
  assert.ok(small.frenzyMeal&&big.frenzyMeal);
  assert.ok(big.frenzyMeal.duration>small.frenzyMeal.duration);
  assert.ok(!giant.frenzyMeal);
  run(game,20);
  assert.deepEqual(events.map(e=>e.kind),['fry']);
  run(game,26);
  assert.deepEqual(events.map(e=>e.kind),['fry','lantern']);
  assert.ok(events.every(e=>e.golden));
  const pending=fish('lantern',34,39),x=pending.x;
  game.entities.fish.push(pending);
  // The large previous meal freezes simulation during its impact frame.
  for(let n=0;n<24&&!pending.frenzyMeal;n++)run(game,1);
  assert.ok(pending.frenzyMeal);
  p.frenzy=T.sim.step;run(game,12);
  assert.equal(pending.frenzyMeal,null);assert.equal(pending.eaten,false);
  assert.ok(Math.abs(pending.x-x)<6);
});

test('gold rush captures wildlife and consumable pickups through the expedition tick',()=>{
  const game=new Expedition().start(),p=game.player;
  game.entities.fish=[];
  const school=game.habitat.units.find(f=>f.key==='needle');
  game.habitat.units=[school];
  Object.assign(school,{x:p.x+29,y:p.y,r:12,vx:0,vy:0,mode:'roam',cd:5});
  game.entities.pickups=[{key:'clam',x:p.x-21,y:p.y,id:'test',collected:false}];
  p.frenzy=3;
  const events=[];game.bus.on('eat',e=>events.push(e));
  run(game,45);
  assert.deepEqual(events.map(e=>e.kind).sort(),['clam','needle']);
  assert.ok(events.every(e=>e.golden));
  assert.equal(p.frenzyMeals.length,0);
  assert.equal(game.entities.pickups[0].collected,true);
});

test('surface birds and drops use the gold meal timer and keep their aerial bonuses',()=>{
  const game=new Expedition().start(),p=game.player;
  const {surface,scene}=game,bird=surface.birds[0];
  surface.birds=[bird];surface.ships=[];surface.helicopters=[];
  const drop={kind:'crate',x:bird.x,y:bird.y,r:20,vx:0,vy:0,life:10,pearls:2,mem:22,food:18,satiety:48};
  surface.drops=[drop];
  Object.assign(p,{x:bird.x,y:bird.y,airborne:true,frenzy:3});
  const events=[];game.bus.on('eat',event=>events.push(event));
  tickSurface(game,T.sim.step);
  assert.ok(bird.r<drop.r&&bird.frenzyMeal.duration<drop.frenzyMeal.duration);
  assert.equal(events.length,0);
  p.y=scene.waterline+45;
  for(let n=0;n<40;n++)tickMeals(game,T.sim.step);
  tickSurface(game,T.sim.step);
  assert.deepEqual(events.map(event=>event.kind),['gull','crate']);
  assert.ok(events.every(event=>event.golden&&event.aerial));
  assert.equal(game.pearls,4);
  assert.equal(surface.drops.length,0);
});

test('interiors have open entrances, solid boundaries and reachable rewards',()=>{
  for(const scene of OPEN_SEAS){
    const t=new Terrain(scene);
    for(const s of scene.interiors){
      assert.equal(t.contains(s.pickup.x,s.pickup.y,38),false,scene.name+' '+s.type);
      for(const mouth of s.openings)assert.equal(t.contains(mouth.x,mouth.y,38),false,scene.name+' '+s.type);
      const wall=s.walls[0].points[1];
      assert.equal(t.contains(wall.x,wall.y,18),true);
      // Search the actual collision space around the room, excluding paths
      // that escape the local neighborhood and go around the whole structure.
      const step=32,points=[...s.walls.flatMap(wall=>wall.points),...s.openings,s.pickup];
      const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
      const x0=Math.min(...xs)-3*step,y0=Math.min(...ys)-3*step;
      const cols=Math.ceil((Math.max(...xs)-x0)/step)+4,rows=Math.ceil((Math.max(...ys)-y0)/step)+4;
      const cell=p=>Math.round((p.x-x0)/step)+cols*Math.round((p.y-y0)/step);
      const target=cell(s.pickup),visited=new Uint8Array(cols*rows);
      const queue=s.openings.map(cell);
      for(const id of queue)visited[id]=1;
      for(let i=0;i<queue.length&&!visited[target];i++){
        const at=queue[i],x=at%cols,y=Math.floor(at/cols);
        for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
          const id=nx+ny*cols;
          if(nx<1||nx>=cols-1||ny<1||ny>=rows-1||visited[id])continue;
          if(t.contains(x0+nx*step,y0+ny*step,30))continue;
          visited[id]=1;queue.push(id);
        }
      }
      assert.equal(visited[target],1,scene.name+' '+s.type);
    }
  }
});

test('open-ocean schools and giants have room to migrate',()=>{
  const game=new Expedition({seed:267125}).start(),p=game.player;
  const schools=game.habitat.units.filter(f=>f.site.migrant&&f.spec.guild==='school'&&Math.hypot(f.x-p.x,f.y-p.y)<600);
  assert.ok(game.habitat.units.length>=1200);
  assert.ok(game.habitat.units.some(f=>f.key==='archiveWhale'&&f.r>=190));
  assert.ok(game.habitat.units.some(f=>f.key==='greatShark'&&f.r>=175));
  const positions=schools.map(f=>f.x);
  run(game,840);
  assert.ok(schools.some((f,i)=>Math.abs(f.x-positions[i])>340));
});

test('body and bite size only change from upgrades applied at the start of a run',()=>{
  const game=new Expedition().start(),p=game.player;
  const prey={tier:2,r:41};
  assert.equal(canEat(p,prey,{bySize:true}),false);
  const original=[p.r,p.size,p.tier,p.maxHp];
  for(let i=0;i<100;i++)game.addMem(105,8);
  assert.deepEqual([p.r,p.size,p.tier,p.maxHp],original);
  game.finish();
  game.progress.levels.power=3;game.progress.levels.bite=6;
  game.start();
  assert.equal(game.player.size,1+3*ABILITY_GROWTH.body/100);
  assert.ok(fitsMouth(game.player,prey));
  assert.equal(canEat(game.player,{tier:0,r:150},{bySize:true}),false);
});

test('an idle hatchling goes from full to starving in about 43 seconds',()=>{
  const game=new Expedition().start(),p=game.player;
  for(let i=0;i<38*60;i++)tickResources(game,T.sim.step);
  assert.ok(p.stability>0&&p.stability<15);
  for(let i=0;i<7*60;i++)tickResources(game,T.sim.step);
  assert.equal(p.stability,0);
  assert.ok(p.hp<p.maxHp);
});

test('upward dash breaches, coasts at least 700 pixels above water, then splashes down',()=>{
  const game=new Expedition().start(),events=[];
  game.bus.on('splash',e=>events.push(e.exit));
  run(game,2);
  // Surface catches give a separate mid-air boost. Measure the launch arc alone.
  game.surface=null;
  let crest=game.player.y;
  for(let i=0;i<310;i++){
    run(game,1,i<32?{x:.28,y:-1,dash:true}:{x:.4});
    crest=Math.min(crest,game.player.y);
  }
  assert.ok(game.scene.waterline-crest>=700, `height ${game.scene.waterline-crest}`);
  assert.deepEqual(events,[true,false]);
  assert.equal(game.player.airborne,false);
  assert.ok(game.player.y>=game.scene.waterline);
});

test('base sprint lasts at least twice as long and stays exhausted until release',()=>{
  const game=new Expedition().start(),p=game.player;
  const speed=game.player.speedMul;
  let active=0,starts=0;
  game.bus.on('dash',()=>starts++);
  run(game,2);
  for(let i=0;i<700;i++){
    run(game,1,{x:1,dash:true});
    active+=Number(p.dashing);
  }
  assert.ok(active*T.sim.step>=2*T.player.dashMax/T.player.dashDrain);
  assert.equal(starts,1);
  assert.equal(speed,1);
  run(game,2);
  run(game,2,{x:1,dash:true});
  assert.equal(starts,2);
});

// Search a submerged rectangle with the same collision queries used by swimming.
// Every edge has to clear terrain between its endpoints, including the final
// segment from the grid to the authored destination.
function reachableWater(scene,start,bounds,step,radius,tier){
  const terrain=new Terrain(scene),cols=Math.ceil(scene.width/step),rows=Math.ceil(scene.height/step);
  const cell=p=>Math.round(p.x/step)+Math.round(p.y/step)*cols;
  const clear=(x,y)=>x>=bounds.left&&x<=bounds.right&&y>=bounds.top&&y<=bounds.bottom
    &&(!bounds.permits||bounds.permits(x,y))
    &&!terrain.contains(x,y,radius,tier);
  const passage=(ax,ay,bx,by)=>{
    const samples=Math.ceil(Math.hypot(bx-ax,by-ay)/28);
    for(let n=1;n<=samples;n++){
      const t=n/samples;
      if(!clear(ax+(bx-ax)*t,ay+(by-ay)*t))return false;
    }
    return true;
  };
  const startCell=cell(start),fromX=(startCell%cols)*step,fromY=Math.floor(startCell/cols)*step;
  assert.ok(clear(start.x,start.y)&&passage(start.x,start.y,fromX,fromY),scene.name+' entry');
  const seen=new Uint8Array(cols*rows),queue=[startCell];seen[startCell]=1;
  for(let i=0;i<queue.length;i++){
    const here=queue[i],x=here%cols,y=Math.floor(here/cols);
    for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
      const next=nx+ny*cols;
      if(nx<0||nx>=cols||ny<0||ny>=rows||seen[next])continue;
      if(passage(x*step,y*step,nx*step,ny*step)){seen[next]=1;queue.push(next);}
    }
  }
  return point=>{
    const id=cell(point);
    return Boolean(seen[id])&&passage((id%cols)*step,Math.floor(id/cols)*step,point.x,point.y);
  };
}

test('Jade Bay has separate shallow, interior and deep crossings plus two gate approaches',()=>{
  const scene=OPEN_SEAS[0],{width,waterline,gate}=scene;
  const deepest=Math.max(...scene.floor.map(([,y])=>y))-waterline;
  assert.ok(deepest>=7200&&deepest<=8500);
  for(const x of [.249,.591,.772])assert.ok(floorAt(width*x,scene)-waterline>=deepest*.76);
  const at=(x,y)=>({x:width*x/100,y:waterline+deepest*y/100});
  const crosses=(from,to,left,right,shallow,deep)=>{
    const bounds={left:at(left,0).x,right:at(right,0).x,top:at(0,shallow).y,bottom:at(0,deep).y};
    return reachableWater(scene,from,bounds,64,46,2)(to);
  };
  assert.ok(crosses(at(4,2),at(96,8),1,99,0,10),'surface shelf');
  assert.ok(crosses(at(11,32),at(88,37),5,91,18,49),'interior passages');
  assert.ok(crosses(at(21,72),at(86,74),5,99,63,81),'under the shelves');
  assert.ok(crosses(at(91,28),gate,87,97,24,80),'descend at the eastern cliff');
  assert.ok(crosses(at(80,74),gate,77,95,69,82),'enter sideways under the last ridge');
});

test('the largest upgraded body can reach every portal, facility, pickup, landmark and room entrance from spawn',()=>{
  const game=new Expedition();
  game.progress.levels.power=E.upgradeLimit;game.start();
  const {r,tier}=game.player;
  for(const scene of OPEN_SEAS){
    assert.ok(scene.width>=17600&&!scene.roof&&!scene.gates);
    const bounds={left:r,right:scene.width-r,top:scene.waterline,bottom:scene.height-r};
    const canReach=reachableWater(scene,scene.spawn,bounds,130,r+10,tier);
    const landmarks=[...scene.portals,...scene.facilities,...scene.pickups,...scene.interiors.flatMap(s=>s.openings),
      ...scene.chartLandmarks.flatMap(site=>[site,...site.openings])];
    for(const point of landmarks){
      assert.ok(canReach(point),scene.name+' '+(point.kind??point.key??'opening')+' at '+point.x+', '+point.y);
    }
  }
});

test('both mouths of all 34 landmarks lead through their own interior for the largest body',()=>{
  const game=new Expedition();
  game.progress.levels.power=E.upgradeLimit;
  game.start();
  const {r,tier}=game.player;
  assert.deepEqual(OPEN_SEAS.map(scene=>scene.chartLandmarks.length),[7,6,7,7,7]);
  for(const scene of OPEN_SEAS){
    for(const site of scene.chartLandmarks){
      assert.equal(site.openings.length,2,site.name);
      assert.ok(site.walls.length>1&&site.walls.every(wall=>scene.solids.includes(wall)),site.name);
      for(const mouth of site.openings){
        const dx=mouth.x-site.x,dy=mouth.y-site.y,lengthSquared=dx*dx+dy*dy;
        // A global flood fill also reaches opposite faces of an unbroken hull by
        // going around the ship. Restrict each swim to the actual local channel.
        const halfWidth=520;
        const bounds={
          left:Math.min(site.x,mouth.x)-halfWidth,right:Math.max(site.x,mouth.x)+halfWidth,
          top:Math.max(scene.waterline,Math.min(site.y,mouth.y)-halfWidth),bottom:Math.max(site.y,mouth.y)+halfWidth,
          permits(x,y){
            const fraction=Math.max(0,Math.min(1,((x-site.x)*dx+(y-site.y)*dy)/lengthSquared));
            return Math.hypot(x-site.x-fraction*dx,y-site.y-fraction*dy)<=halfWidth;
          }
        };
        assert.ok(reachableWater(scene,site,bounds,64,r+10,tier)(mouth),scene.name+' '+site.name);
      }
    }
  }
});

test('interacting with each deep door leads through boss combat and unlocks the next sea',()=>{
  const meta={pearls:0,expedition:expeditionProgress({}, {fat:5,belly:5,fin:5})};
  const game=new Expedition({meta}).start();
  const enter=door=>{
    game.place(door);run(game,1);run(game,1,{interact:true});
    assert.ok(game.transit);run(game,211);
  };
  for(let region=0;region<OPEN_SEAS.length;region++){
    assert.equal(game.state,'DEEP');assert.equal(game.region,region);
    const original=OPEN_SEAS[region];
    enter(original.gate);assert.equal(game.state,'BOSS');
    const boss=game.boss;
    assert.equal(game.activePortals.some(p=>p.kind==='exit'),false);
    assert.equal(game.melodyCount,0);
    const phases=new Set();
    for(let strikes=0;strikes<110&&!boss.down;strikes++){
      phases.add(boss.phase);
      if(boss.duel.phase<boss.phase||boss.duel.travel){
        for(let i=0;i<1200&&(boss.duel.phase<boss.phase||boss.duel.travel);i++)run(game,1);
        assert.equal(boss.duel.phase,boss.phase,'boss reached its next phase in this room');
        assert.equal(boss.duel.travel,null);
      }
      game.place({x:boss.x-84,y:boss.y});
      boss.invuln=0;game.player.hitIds.clear();game.player.biteWindow=.1;
      boss.hidden=0;
      hitBoss(game);
      assert.equal(boss.gate,null);
    }
    assert.equal(boss.down,true,JSON.stringify({region,key:boss.key,phase:boss.phase,hp:boss.hp,
      distance:Math.hypot(game.player.x-boss.x,game.player.y-boss.y)}));
    assert.deepEqual([...phases],[1,2,3]);
    assert.equal(game.progress.clears,region+1);
    run(game,Math.ceil(E.bossDefeat/T.sim.step)+2);
    enter(game.activePortals[0]);
  }
  assert.equal(game.state,'DAWN');assert.equal(game.result.outcome,'CLEARED');
  assert.equal(game.progress.checkpoint,4);
  assert.ok(formAvailable(game.progress,'armour'));
  const restart=new Expedition({meta}).start();
  assert.equal(restart.region,4);
  restart.place(restart.scene.portals[0]);run(restart,2);run(restart,1,{interact:true});run(restart,95);
  assert.equal(restart.region,3);
});


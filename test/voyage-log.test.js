import test from 'node:test';
import assert from 'node:assert/strict';
import {Expedition,expeditionProgress} from '../src/sim/expedition.js';
import {trackVoyage,creatureName} from '../src/sim/systems/voyage-log.js';
import {voyage,nextForm} from '../src/data/voyage.js';
import {Camera} from '../src/render/camera.js';
const enter=()=>new Expedition({meta:{pearls:8,expedition:expeditionProgress()}}).start();
test('a cosmetic size milestone is emitted once at the actual growing body without changing its bite radius',()=>{
 const g=enter(),p=g.player,r=p.r,events=[];
 p.size=1.91;g.log.maxSize=p.size;g.bus.on('voyage.growth',e=>events.push(e));
 g.stats.eaten=62;trackVoyage(g,1/60);trackVoyage(g,1/60);
 assert.equal(events.length,1);assert.equal(events[0].milestone,2);assert.ok(events[0].radius>r);
 assert.equal(p.r,r);
});
test('death coasts living scenery in slow motion, pulls out and drops pearls at the original impact',()=>{
 const g=enter(),p=g.player,cam=new Camera();
 cam.step(g,1/60,{shake:0});const initialZoom=cam.scale;
 const f={x:p.x+55,y:p.y+25,vx:100,vy:0,r:8},startX=f.x;
 g.fish.push(f);g.pearls=30;p.invuln=0;g.damagePlayer(9999,'needle');p.vx=150;
 const impact={...g.deathScene.origin};
 for(let i=0;i<24;i++){g.step(1/60,{});cam.step(g,1/60,{shake:0});}
 assert.ok(f.x>startX+3&&f.x<startX+12);assert.ok(cam.scale<initialZoom);
 for(let i=0;i<28;i++)g.step(1/60,{});
 assert.equal(g.result.killer,'银针鱼');assert.equal(g.progress.pearlDrop.x,impact.x);assert.equal(g.progress.pearlDrop.y,impact.y);
});
test('loss has a readable cause, 0.8 second closing shot and one reclaimable share',()=>{
 const game=enter();game.pearls=100;game.player.stability=80;game.player.invuln=0;
 game.damagePlayer(10000,'needle');assert.equal(game.result,null);assert.ok(game.deathScene);
 for(let i=0;i<50;i++)game.step(1/60,{});
 assert.equal(game.result.killer,'银针鱼');assert.equal(game.result.lost,30);assert.equal(game.meta.pearls,78);
 assert.equal(game.finish('DEVOURED'),false);
 const saved=expeditionProgress(JSON.parse(JSON.stringify(game.progress)));
 const next=new Expedition({meta:{pearls:78,expedition:saved}}).start();
 next.place(saved.pearlDrop);trackVoyage(next,1/60);assert.equal(next.meta.pearls,108);
 assert.equal(next.progress.pearlDrop,null);trackVoyage(next,1);assert.equal(next.meta.pearls,108);
});
test('a remote drop waits for its room, expires after twenty nearby seconds and a normal return banks all earnings',()=>{
 const g=enter(),p=g.player;
 g.progress.pearlDrop={region:1,room:'sea',x:p.x+130,y:p.y,amount:9,time:20};trackVoyage(g,10);assert.equal(g.progress.pearlDrop.time,20);
 g.progress.pearlDrop.region=0;trackVoyage(g,21);assert.equal(g.progress.pearlDrop,null);
 g.pearls=10;g.finish('RETURNED');assert.equal(g.result.lost,0);assert.equal(g.meta.pearls,18);
});
test('voyage log retains the biggest meal and its cosmetic girth never changes the combat radius',()=>{
 const g=enter(),initial=g.player.r;
 for(const size of [12,38,18])g.emit('eat',{kind:'needle',size});
 g.stats.eaten=300;trackVoyage(g,1/60);
 assert.equal(g.player.r,initial);assert.ok(g.player.girth>1.11&&g.player.girth<=1.12);
 g.finish();assert.equal(g.result.largest.radius,38);assert.equal(g.result.largest.name,creatureName('needle',0));assert.equal(g.result.route[0],0);
});
test('voyage previews use the real first-clear rewards and show the next form before it unlocks',()=>{
 assert.equal(voyage.length,5);assert.equal(voyage[0].pearls,16);assert.equal(voyage[4].pearls,52);
 assert.equal(nextForm(expeditionProgress()).name,'潮鳍');assert.equal(nextForm(expeditionProgress({clears:5})),undefined);
});

test('leaving the following voyage closes an unclaimed recovery opportunity',()=>{
 const meta={pearls:3,expedition:expeditionProgress({pearlDrop:{region:2,room:'sea',x:15,y:2000,time:20,amount:10}})};
 const game=new Expedition({meta}).start();game.finish('RETURNED');
 assert.equal(game.progress.pearlDrop,null);assert.equal(game.meta.pearls,3);
});

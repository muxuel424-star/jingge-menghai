import test from 'node:test';
import assert from 'node:assert/strict';
import { Expedition } from '../src/sim/expedition.js';
import { hudLayout,compassTarget } from '../src/render/hud/layout.js';
import { tickResources } from '../src/sim/systems/movement.js';

test('the complete combo badge clears the painted heroine and viewport at every pop size',()=>{
  const g=new Expedition().start(),p=g.player;
  for(const [w,h] of [[1280,720],[1920,1080],[390,219],[390,844]])for(const cx of [.04,.5,.95]){
    const cam={scale:1,screenX:()=>cx*960,screenY:()=>270};
    const heroBounds={left:cx-.09,right:cx+.09,top:.34,bottom:.66};
    for(const comboTimer of [2.8,2.1,.1])for(const n of [2,14,128]){
      Object.assign(p,{comboTimer,combo:n});
      const k=hudLayout(g,{w,h,touch:w<500,cam,heroBounds}).combo;
      assert.ok(k.visible);
      const x0=k.x-k.w*k.scale/2,x1=2*k.x-x0,y0=k.y-k.h*k.scale/2,y1=2*k.y-y0;
      assert.ok(x0>=0&&x1<=w&&y0>=0&&y1<=h);
      assert.ok(x0>=heroBounds.right*w||x1<=heroBounds.left*w||y0>=heroBounds.bottom*h||y1<=heroBounds.top*h);
    }
  }
});

test('safe areas retain readable HUD, separate tide shell and ability rings at all target sizes',()=>{
  const g=new Expedition().start();
  for(const [w,h] of [[1280,720],[1024,640],[1920,1080],[390,844],[390,219],[320,180]]){
    const l=hudLayout(g,{w,h,touch:w<500});
    assert.ok(l.minFont>=12);assert.ok(l.task.h<=18);assert.equal(l.task.expanded,false);
    assert.ok(l.rings.length===4);
    const last=l.rings.at(-1);
    assert.ok(last.x+last.r<w);assert.ok(last.y+last.r<h);
    assert.ok(l.bar.x+l.bar.w<l.rings[0].x-l.rings[0].r);
    assert.ok(l.depth.top+l.depth.h<h&&l.depth.x<w);
    assert.equal(l.vignette,0);
    assert.ok(l.task.x>=0&&l.task.x+l.task.w<=w);
  }
});
test('hunger, a new combo, cooldowns and the optional chart each have a distinct visual state',()=>{
  const g=new Expedition().start(),p=g.player;
  Object.assign(p,{stability:3,combo:12,comboTimer:2.8,biteTimer:.38,biteSpan:.38});
  g.hudExpanded=true;
  const l=hudLayout(g);assert.ok(l.vignette>.15);assert.ok(l.task.expanded);
  assert.equal(hudLayout(g,{heroBounds:null}).combo.visible,false,'the phase freeze only shows the boss');
  assert.equal(l.rings[0].ready,false);assert.equal(l.combo.size,40);assert.equal(l.combo.scale,1.35);
  p.comboTimer=.1;const end=hudLayout(g).combo;assert.ok(end.alpha<1&&end.scale<1);
  g.surface={instruments:{oxygen:55,airTime:1.4}};p.airborne=true;
  assert.equal(hudLayout(g).airborne,true);
});
test('compass chooses the closest eligible world point and fades when the player reaches it',()=>{
  const at={x:1000,y:2000},g={player:{x:100,y:2000},scene:{gate:{x:4000,y:2000}},
    facilities:[{...at,kind:'vault'}],biome:{landmarks:[]}};
  assert.equal(compassTarget(g).label,'沉底货柜');assert.equal(compassTarget(g).alpha,1);
  g.player.x=780;assert.equal(compassTarget(g).alpha,0);
  g.facilities[0].claimed=true;assert.equal(compassTarget(g).label,'首领门');
  g.player.tier=1;g.player.buffs=[];
  g.entities={pickups:[{...at,key:'chest',hidden:true}]};
  assert.equal(compassTarget(g).label,'首领门');
  g.player.buffs.push({key:'lamp'});assert.equal(compassTarget(g).label,'宝箱');
  g.entities.pickups[0].collected=true;assert.equal(compassTarget(g).label,'首领门');
});
test('the last five seconds of hunger keep a visible edge warning and accelerate the heartbeat',()=>{
  const g=new Expedition().start(),p=g.player,beats=[];
  p.stability=0;p.hp=p.maxHp*.40;
  g.bus.on('feel.heartbeat',e=>beats.push(e.danger));
  for(let i=0;i<300;i++){
    tickResources(g,1/60);
    if(i%15===0)assert.ok(hudLayout(g).vignette>.1);
  }
  assert.ok(p.hp>0&&p.hp<p.maxHp*.03);assert.ok(beats.length>=6&&beats.length<=8);
});

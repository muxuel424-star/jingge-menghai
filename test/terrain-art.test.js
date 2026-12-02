import test from 'node:test';
import assert from 'node:assert/strict';
import { describeSolid, terrainColors } from '../src/render/terrain-art.js';
import { SEA } from '../src/render/palette.js';
import { Terrain } from '../src/sim/terrain.js';
import { OPEN_SEAS } from '../src/data/expedition.js';

test('collision resolves toward the water inside a hollow foreground object',()=>{
 const box=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
 const t=new Terrain({width:800,height:700,solids:[{
  points:box(100,100,500,420),holes:[box(200,210,290,190)]
 }]});
 assert.equal(t.contains(330,300,36),false);
 assert.equal(t.contains(330,180,20),true);
 const p={x:330,y:218,vx:0,vy:-100};
 t.resolve(p,23);
 assert.ok(p.y>=233&&p.y<234);
 assert.equal(t.contains(p.x,p.y,23),false);
 assert.equal(p.vy,0);
});

test('the split in each illustrated landmark leaves a continuous swimming lane to its facility',()=>{
 for(const scene of OPEN_SEAS){
  const t=new Terrain(scene),inlet=scene.outcropInlet,cove=scene.outcropCove;
  for(let rise=0;rise<=315;rise+=5)assert.equal(t.contains(inlet.x,inlet.y-rise,46,2),false,scene.name);
  for(let step=0;step<=16;step++){
   assert.equal(t.contains(inlet.x+(cove.x-inlet.x)*step/16,cove.y,46,2),false,scene.name);
  }
  assert.ok(scene.facilities.some(f=>f.x===cove.x&&f.y===cove.y));
 }
});

test('view metadata preserves collision geometry and accounts for both polygon windings',()=>{
 const vertices=[{x:20,y:30},{x:320,y:30},{x:320,y:230},{x:20,y:230}];
 for(const points of [vertices,[...vertices].reverse()]){
  const solid={points},before=JSON.stringify(solid),art=describeSolid(solid,2);
  assert.equal(JSON.stringify(solid),before);
  assert.equal(art.left,20);assert.equal(art.right,320);assert.equal(art.top,30);assert.equal(art.bottom,230);
  for(const edge of art.edges){
   const middle={x:(edge.a.x+edge.b.x)/2,y:(edge.a.y+edge.b.y)/2};
   assert.ok((art.cx-middle.x)*edge.nx+(art.cy-middle.y)*edge.ny>0,'bevel must go into the solid, never into playable water');
  }
 }
});
test('ellipse art retains the exact physical extents and deterministic structural layout',()=>{
 const solid={x:520,y:410,rx:230,ry:140},a=describeSolid(solid,4),b=describeSolid(solid,4);
 assert.equal(a.left,290);assert.equal(a.right,750);assert.equal(a.top,270);assert.equal(a.bottom,550);
 assert.deepEqual(a,b);assert.equal(a.solid,solid);
});
test('all five themes retain distinct cel materials in surface and deep light',()=>{
 const styles=SEA.map(p=>terrainColors(p,false));
 assert.equal(new Set(styles.map(p=>p.body)).size,5);
 for(let i=0;i<SEA.length;i++){
  const deep=terrainColors(SEA[i],true);
  assert.notEqual(deep.body,styles[i].body);
  for(const color of Object.values(deep))assert.match(color,/^#[0-9a-f]{6}$/i);
 }
});

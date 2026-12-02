import test from 'node:test';
import assert from 'node:assert/strict';
import {createDuel,tickDuel} from '../src/sim/systems/chart-duel.js';
import {updateBeats,bossBar,beatSound} from '../src/data/duel-beats.js';
import {director,holdImpact,drawPhaseScene} from '../src/render/duel-director.js';
import {DIALOGUE} from '../src/data/dialogue.js';
import {Camera} from '../src/render/camera.js';
const dt=1/60;

test('the room camera can show each image edge without shaking outside the artwork',()=>{
  const scene={width:1672,height:941};
  for(const x of [0,scene.width])for(const y of [0,scene.height]){
    const p={x,y,vx:0,vy:0,tier:0,dir:1,r:30};
    const g={scene,player:p,boss:{duel:{}},exploration:true};
    const cam=new Camera();
    cam.step(g,dt,{shake:1});cam.impulse(11);
    for(let i=0;i<32;i++){
      cam.step(g,dt,{shake:1});
      assert.ok(cam.screenX(0)<=.001&&cam.screenX(scene.width)>=959.999);
      assert.ok(cam.screenY(0)<=.001&&cam.screenY(scene.height)>=539.999);
    }
  }
});

test('a missing phase line leaves the move title on the first line',()=>{
  const s=createDuel(0),drawn=[],key='boss.grok.phase1',original=DIALOGUE[key];
  updateBeats(s,0);Object.assign(s.score,{phaseLeft:.5,phasePose:s.b});
  const c={save(){},restore(){},fillRect(){},beginPath(){},ellipse(){},stroke(){},strokeText(){},
    fillText(label,x,y){drawn.push([label,y]);}};
  try{
    delete DIALOGUE[key];
    drawPhaseScene(c,s,null,null,null,true);
    assert.deepEqual(drawn,[[bossBar(s).phaseLabel,540*.75]]);
  }finally{DIALOGUE[key]=original;}
});

test('all five real attack clocks emit identifiable telegraph, charge, impact and decay',()=>{
  for(let id=0;id<5;id++){
    const s=createDuel(id),seen=new Set(),voices=new Set();
    for(let i=0;i<2400;i++){
      tickDuel(s,dt,{player:{x:140+55*Math.sin(i/68),y:270},phase:1});
      for(const cue of s.sounds.filter(c=>c.startsWith('score.'))){
        seen.add(cue.split('.')[2]);
        const notes=beatSound(cue);assert.ok(notes.every(n=>n.frequency>0&&n.duration>0));voices.add(notes[0].frequency);
      }
      const bar=bossBar(s);assert.ok(bar.name&&bar.guide);assert.ok(bar.remaining>=0);
    }
    assert.deepEqual([...seen].sort(),['charge','settle','strike','tell'],String(id));
    assert.ok(voices.size>=3);
  }
});
test('phase cut snapshots the pose for 1.2 seconds while time and inputs continue',()=>{
  const s=createDuel(2),player={x:320,y:200};
  tickDuel(s,dt,{player,phase:2});const first=s.time,captured={...s.score.phasePose};
  assert.equal(s.score.phaseLeft,1.2);
  for(let i=0;i<65;i++)tickDuel(s,dt,{player,phase:2});
  assert.deepEqual(s.score.phasePose,captured);assert.ok(s.time>first+1);assert.ok(s.score.phaseLeft>0);
  for(let i=0;i<9;i++)tickDuel(s,dt,{player,phase:2});
  assert.equal(s.score.phaseLeft,0);
});
test('camera keeps corner swimmers in frame and reduced motion keeps a stable view',()=>{
  const s=createDuel(0);
  for(const x of [19,940])for(const y of [19,520]){
    s.p={x,y};s.step='run';s.age=0;s.span=1;updateBeats(s,dt);
    const shot=director(s),px=shot.focus.x+(x-shot.focus.x)*shot.zoom,py=shot.focus.y+(y-shot.focus.y)*shot.zoom;
    assert.ok(px>=0&&px<=960&&py>=0&&py<=540);
    const quiet=director(s,{reduced:true});assert.equal(quiet.zoom,1);assert.equal(quiet.flash,0);assert.equal(quiet.shake,0);
  }
  s.score.bellAt=s.time;const actors={};
  assert.equal(holdImpact(actors,s,false),false);assert.equal(holdImpact(actors,s,false),true);
  s.time+=.081;assert.equal(holdImpact(actors,s,false),false);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDuelRoom,ROOM_ART} from '../src/data/duel-rooms.js';
import {floorAt,roofAt,solidContains} from '../src/sim/terrain.js';
import {bell,bells,eaves,strings} from '../src/sim/systems/duel-common.js';
import {createDuel} from '../src/sim/systems/chart-duel.js';
import {duelToWorld} from '../src/sim/systems/duel-stage.js';
import {roomDeviceReady,tickRoomDevices} from '../src/sim/systems/duel-room.js';
import {Expedition} from '../src/sim/expedition.js';
import {startCatGo} from '../src/sim/systems/duel-cat-go.js';

test('every foreground hull traces a normalized contour in the named room painting',()=>{
  for(const [id,art] of ROOM_ART.entries()){
    assert.equal(art.source,'assets/side/sea-charts/room-'+id+'.avif');
    for(const shape of Object.values(art.cuts)){
      assert.ok(shape.length>=3&&shape.every(pt=>pt.length===2&&pt.every(n=>n>=0&&n<=1)));
    }
    for(const solid of makeDuelRoom(id).solids){
      const shape=art.cuts[solid.cut];assert.equal(solid.points.length,shape.length);
      for(const [i,[u,v]] of shape.entries()){
        const x=(solid.points[i].x-solid.x)/solid.w,y=(solid.points[i].y-solid.y)/solid.h;
        assert.ok(Math.abs(u-(solid.source.x+(solid.flip?1-x:x)*solid.source.w))<1e-8);
        assert.ok(Math.abs(v-(solid.source.y+y*solid.source.h))<1e-8);
      }
    }
  }
});

function isClear(room,x,y,r){
  return x>=r&&x<=room.width-r&&y>=roofAt(x,room)+r&&y<=floorAt(x,room)-r&&
    !room.solids.some(s=>solidContains(s,x,y,r));
}
function proveConnected(room,targets,r){
  // A cell represents a continuous free square for a circle of radius r.
  const step=32,cols=Math.ceil(room.width/step),rows=Math.ceil(room.height/step);
  const seen=new Uint8Array(cols*rows);
  const cell=p=>Math.round(p.y/step)*cols+Math.round(p.x/step);
  const queue=[cell(room.spawn)];seen[queue[0]]=1;
  for(let i=0;i<queue.length;i++){
    const j=queue[i],x=j%cols,y=Math.floor(j/cols);
    for(const [a,b] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
      if(a<0||b<0||a>=cols||b>=rows)continue;
      const k=b*cols+a;if(seen[k])continue;
      if(!isClear(room,a*step,b*step,r+step/2)){seen[k]=2;continue;}
      seen[k]=1;queue.push(k);
    }
  }
  for(const p of targets)assert.equal(seen[cell(p)],1,'unreachable '+JSON.stringify(p));
}

test('the silk cast at the crystal arch leaves its caster in biteable water',()=>{
  const game=new Expedition().start();
  game.loadSea(2);game.enterBoss();
  const b=game.boss,d=b.duel,frame=game.scene.duelZones[0];
  b.timer=10;game.diveTimer=0;game.blockHeld=false;
  d.p={x:650,y:95};
  game.place(duelToWorld(frame,d.p.x,d.p.y));
  assert.ok(startCatGo(d,1));
  const raw=duelToWorld(frame,d.b.x,d.b.y);
  assert.ok(game.terrain.contains(raw.x,raw.y,0));
  game.step(1/60,{});
  assert.equal(d.step,'loomTell');
  assert.ok(!game.terrain.contains(b.x,b.y,game.player.r));
  game.place(b);
  const hp=b.hp;
  game.step(1/60,{bite:true});
  assert.ok(b.hp<hp);
});
for(let i=0;i<5;i++)test('room '+i+' is one native-resolution painting with reachable gates, phase stances and counters',()=>{
  const s=makeDuelRoom(i),[arena]=s.duelZones;
  assert.equal(s.duelZones.length,1);
  assert.equal(s.width,[1672,1671,1672,1671,1672][i]);
  assert.equal(s.height,941);
  assert.equal(arena.w,960*arena.scale);
  assert.equal(arena.h,540*arena.scale);
  assert.equal(arena.w,s.width);
  assert.ok(Math.abs(arena.h-s.height)<2);
  assert.deepEqual(s.portals.map(p=>p.kind),['retreat','exit']);
  const props=[[bell],bells,eaves,[{x:480,y:270}],strings.map(y=>({x:480,y}))][i];
  const targets=[...s.portals,...s.roomDevices,...s.phaseAnchors,...props.map(p=>duelToWorld(arena,p.x,p.y))];
  for(const sld of s.solids)for(const [j,[u,v]] of ROOM_ART[i].cuts[sld.cut].entries()){
    assert.ok(Math.abs(sld.points[j].x-u*s.width)<1e-8&&Math.abs(sld.points[j].y-v*s.height)<1e-8);
  }
  proveConnected(s,targets,40);
});
for(let i=0;i<5;i++)test('room '+i+' device works throughout the fight and obeys cooldown',()=>{
  const scene=makeDuelRoom(i),device=scene.roomDevices[0],duel=createDuel(i),cues=[];
  const player={r:36,x:device.x,y:device.y,shield:0,songCharge:.2};
  const g={scene,player,time:100,boss:{duel,stun:0,key:'boss'},emit:(key,payload)=>cues.push([key,payload])};
  duel.travel={};tickRoomDevices(g,.016,true);assert.equal(cues.length,0);
  duel.travel=null;duel.phase=2;duel.plateHp=[0,1,3];duel.shots=[{}];duel.fields=[{kind:'silk'},{kind:'row'},{kind:'col'}];
  player.x+=200;tickRoomDevices(g,.016,true);player.x=device.x;assert.equal(cues.length,0);
  tickRoomDevices(g,.016,false);assert.equal(cues.length,0);
  tickRoomDevices(g,.016,true);assert.equal(cues.length,1);assert.equal(roomDeviceReady(g,device),false);
  if(i===0)assert.ok(g.boss.stun>1&&duel.b.weak>1);
  if(i===1){assert.deepEqual(duel.plateHp,[2,3,3]);assert.equal(duel.shots.length,0);}
  if(i===2){assert.ok(duel.reveal>3);assert.ok(!duel.fields.some(f=>f.kind==='silk'));}
  if(i===3){assert.equal(player.shield,1);assert.deepEqual(duel.fields,[{kind:'silk'}]);}
  if(i===4)assert.equal(player.songCharge,1);
  tickRoomDevices(g,.016,true);assert.equal(cues.length,1);
  g.time+=30;g.boss.down=true;tickRoomDevices(g,.016,true);assert.equal(cues.length,1);
  g.boss.down=false;assert.equal(roomDeviceReady(g,device),true);
});


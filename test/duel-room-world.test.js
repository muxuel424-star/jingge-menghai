import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeDuelRoom,ROOM_ART} from '../src/data/duel-rooms.js';
import {floorAt,roofAt,solidContains} from '../src/sim/terrain.js';
import {bell,bells,eaves,strings} from '../src/sim/systems/duel-common.js';
import {createDuel} from '../src/sim/systems/chart-duel.js';
import {duelHeights} from '../src/sim/systems/duel-pose.js';
import {roomDeviceReady,tickRoomDevices} from '../src/sim/systems/duel-room.js';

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
for(let i=0;i<5;i++)test('room '+i+' connects both doors, optional devices and all three physical fighting courts',()=>{
  const s=makeDuelRoom(i),targets=[...s.portals,...s.roomDevices];
  assert.equal(s.duelZones.length,3);assert.equal(s.portals[0].kind,'retreat');assert.equal(s.portals[1].kind,'exit');
  for(const [j,z] of s.duelZones.entries()){
    assert.equal(z.w,960);assert.equal(z.h,540);assert.equal(z.scale,1);
    const center={x:z.x+480,y:z.y+270};assert.ok(isClear(s,center.x,center.y,103));targets.push(center);
    const counterSpots=[[bell],bells,eaves,[{x:480,y:270}],strings.map(y=>({x:480,y}))][i];
    for(const p of counterSpots)assert.ok(isClear(s,z.x+p.x,z.y+p.y,42),'obstructed counter');
    const cover=s.solids.find(o=>o.coverZone===j);
    assert.ok(cover&&cover.points.length>=5&&cover.x>=z.x&&cover.x+cover.w<z.x+960&&cover.y>=z.y&&cover.y+cover.h<z.y+540);
    if(j===0)continue;
    let start={x:s.duelZones[j-1].x+480,y:s.duelZones[j-1].y+270};
    assert.deepEqual(z.approach.at(-1),center);
    for(const end of z.approach){
      const n=Math.ceil(Math.hypot(end.x-start.x,end.y-start.y)/9);
      const radius=Math.max(65,duelHeights[i]/2);
      for(let a=0;a<=n;a++)assert.ok(isClear(s,start.x+(end.x-start.x)*a/n,start.y+(end.y-start.y)*a/n,radius),'blocked boss passage');
      start=end;
    }
  }
  const finale=s.duelZones[2],exit=s.portals[1];
  for(let k=0;k<=100;k++){
    const t=k/100,x=finale.x+480,y=finale.y+270;
    assert.ok(isClear(s,x+(exit.x-x)*t,y+(exit.y-y)*t,48),'exit bearing crosses terrain');
  }
  proveConnected(s,targets,48);
});
for(let i=0;i<5;i++)test('room '+i+' device acts only at its current fighting court and obeys cooldown',()=>{
  const scene=makeDuelRoom(i),device=scene.roomDevices[1],duel=createDuel(i),cues=[];
  const player={r:36,x:device.x,y:device.y,shield:0,songCharge:.2};
  const g={scene,player,time:100,boss:{duel,stun:0,key:'boss'},emit:(key,payload)=>cues.push([key,payload])};
  duel.zoneIndex=0;tickRoomDevices(g,.016,true);assert.equal(cues.length,0);
  duel.zoneIndex=1;duel.plateHp=[0,1,3];duel.shots=[{}];duel.fields=[{kind:'silk'},{kind:'row'},{kind:'col'}];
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


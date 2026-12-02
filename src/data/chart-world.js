import {chartOutcrops,coveSide} from './chart-outcrops.js';
import {chartContract} from './biomes.js';
import {buildChartLandmarks} from './chart-landmarks.js';
import {Terrain} from '../sim/terrain.js';
import {SEA_CHARTS} from './sea-charts.js';
import {HABITATS} from './habitats.js';
import {JADE_HABITATS} from './jade-bay.js';
import {buildDeepShoals,buildSeaFacilities,REGION_DEVICES} from './sea-facilities.js';
import {FORAGE_CELL,FORAGE_BAND,surveyForage} from './forage-drifts.js';

const materials=['garden','wreck','cavern','trench','bridge'];
const water=[
  ['#64daca','#257f91','#b1a375'],['#7aaca1','#355e62','#bb8a67'],
  ['#a9a4ed','#4c5386','#af8ad7'],['#54adb7','#285a72','#9c8070'],['#86a8b8','#234a66','#bbad87']
];
export function chartWorld(index,level,waterline){
  const chart=SEA_CHARTS[index],width=chart.width,key=level.key,material=materials[index];
  const pt=([x,d])=>({x:width*x/100,y:waterline+chart.depth*d/100});
  const floor=chart.floor.map(pos=>{const p=pt(pos);return [p.x,p.y]});
  const height=Math.max(...floor.map(a=>a[1]))+160;
  const templates=index===0?JADE_HABITATS:HABITATS[key];
  const solids=chart.walls.map((outline,n)=>({
    shape:'polygon',kind:'solid',material,tint:templates[n%templates.length].tint,chartFace:true,points:outline.map(pt)
  }));
  const scene={id:key,name:chart.name,theme:key,layer:'deep',openWater:true,chart:index,width,height,waterline,floor,solids};
  scene.chartLandmarks=buildChartLandmarks(index,scene,pt);
  const outcrop=chartOutcrops(index,material);
  scene.solids=solids.concat(outcrop.solids);
  scene.outcrops=outcrop.pieces;
  scene.outcropInlet=outcrop.inlet;
  const terrain=new Terrain(scene);
  scene.outcropCove=coveSide(terrain,outcrop.inlet,-1,112);
  const foragePocket=coveSide(terrain,outcrop.inlet,1,144);
  function wet(pos,r=144){const v=pt(pos);if(!terrain.contains(v.x,v.y,r,2))return v;
    for(let d=60;d<Math.max(width,chart.depth);d+=80)for(let j=0;j<20;j++){
      const a=j*Math.PI/10,x=v.x+Math.cos(a)*d,y=v.y+Math.sin(a)*d;
      if(x>r&&x<width-r&&y>=waterline+r&&!terrain.contains(x,y,r,2))return {x,y};
    }
    throw Error('Chart anchor outside reachable sea '+chart.name+' '+pos);
  }
  const habitats=chart.zones.map(([x,y,kind],i)=>{
    const pos=wet([x,y],175);
    return {...templates[kind],...pos,id:key+'-open-'+i,from:Math.max(0,pos.x-1200),to:Math.min(width,pos.x+1200),
      entryY:Math.max(waterline+100,pos.y-390),floor:pos.y+470};
  });
  const interiors=chart.rooms.map(([type,wall,center,...ends],i)=>{
    const v=wet(center);
    const openings=ends.map(e=>wet(e));
    return {...v,type,material,chartRoom:true,walls:[solids[wall]],openings,
      visionX:Math.max(330,...openings.map(p=>Math.abs(p.x-v.x))),visionY:Math.max(240,...openings.map(p=>Math.abs(p.y-v.y))),
      pickup:{...v,key:['shield','haste','heal'][i]}};
  });
  const spawn=wet(chart.spawn),gate={...wet(chart.gate),kind:'boss'},portals=index?[{...wet(chart.back),kind:'back'},gate]:[gate];
  const fPos=[...chart.sites,[chart.spawn[0]+1.4,chart.spawn[1]+1.0],chart.zones[11]].map(p=>wet(p,150));
  fPos[0]=scene.outcropCove;
  const def=REGION_DEVICES[index];
  // Each end of a paired device lives in the permanent facility state of this sea.
  const facilities=buildSeaFacilities(index,scene,interiors,wet,chart);
  fPos.forEach((pos,j)=>facilities.push({...pos,kind:def.kind,id:key+'-works-'+j,mate:{...fPos[j^1]},angle:j?-.58:-.96}));
  scene.biome=chartContract(index,spawn,interiors,facilities);
  scene.breakables=scene.biome.passages.flatMap((route,k)=>{
    if(k===0&&![0,2,4].includes(index)||k===1&&![1,3].includes(index))return [];
    // Put the optional culvert beside the surveyed open doorway, leaving the
    // ordinary route navigable before the player's first interaction.
    const mouth=terrain.resolve({x:route.from.x+170,y:route.from.y+80},89,2);
    route.from={x:mouth.x,y:mouth.y};
    return [{...route.from,id:key+'-seal-'+k,biomeSeal:k,rx:73,ry:56,hp:1,maxHp:1}];
  });
  const pickups=interiors.map(i=>i.pickup).concat(chart.stock.map(q=>({...wet(q),key:def.item})),
    [{...wet([chart.gate[0]-.9,chart.gate[1]-1]),key:'heal'},
     {...wet(chart.zones[5]),key:'echoCharge'},{...wet(chart.zones[8]),key:'planktonLure'}]);
  pickups.push({...wet([chart.spawn[0]+1.05,chart.spawn[1]+.65]),key:def.item});
  pickups.push({...foragePocket,key:def.item});
  if(index)pickups.push({...wet([chart.spawn[0]+.7,chart.spawn[1]+.5]),key:'heal'});
  const migrants=Array.from({length:17},(_,i)=>{
    const x=(i+.65)/17.5*100,near=habitats.reduce((a,b)=>Math.abs(a.x-width*x/100)<Math.abs(b.x-width*x/100)?a:b);
    const depth=i%3===0?3+(i%4)*2:Math.max(3,(near.y-waterline)/chart.depth*100-5);
    const pos=wet([x,depth],220);
    return {...pos,id:key+'-migration-'+i,migrant:true,from:Math.max(0,pos.x-2350),to:Math.min(width,pos.x+2350),
      entryY:waterline+80,animals:['needle','ribbon',i%4===1||i===0?['archiveWhale','veilRay','archiveWhale','riftSquid','archiveWhale'][index]:i%5===2?'greatShark':near.animals.at(-1)]};
  });
  const forage=surveyForage(scene,terrain,index,chart.depth);
  for(const [i,room] of interiors.entries()){
    const pos=room.openings[0];
    migrants.push({...pos,id:key+'-food-chain-'+i,animals:scene.biome.contract.chain,contractChain:true,migrant:true,deepShoal:true,
      from:Math.max(0,pos.x-1100),to:Math.min(width,pos.x+1100),entryY:pos.y-230});
  }
  // The undertow carries fry through the lower holds and below the crossing crystal ridges.
  const corridorShoals=(chart.forageRuns??[]).map(([x,depth],i)=>({
    ...wet([x,depth*(height-waterline)/chart.depth],95),kind:i%4===3?'lantern':'fry',count:7,radius:100
  }));
  corridorShoals.push({...foragePocket,kind:'fry',count:5,radius:57});
  const [hi,base,bed]=water[index];
  return {...scene,forage,cellSize:FORAGE_CELL,cellHeight:FORAGE_BAND,habitats,interiors,migrants,facilities,deepShoals:buildDeepShoals(scene),spawn,gate,portals,pickups,
    waterTones:[{x:0,hi,base,bed},{x:width,hi,base,bed}],
    hazards:habitats.slice(1).map((s,i)=>({kind:s.hazard,habitat:s.id,x:s.x+(i%2?-230:230),y:s.y+72,w:240,h:195,period:5+i%3})),
    spawns:corridorShoals.concat(habitats.flatMap((s,i)=>[{kind:i%3?'lantern':'fry',x:s.x,y:s.y,count:i<3?9:6,radius:88},
      ...(i>2?[{kind:['manta','jelly','royal','abyss','abyss'][index],x:s.x+85,y:s.y+70,count:1,radius:29}]:[])])),
    landmarks:[],mainPath:[],palette:level.palette};
}

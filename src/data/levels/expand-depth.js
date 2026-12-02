import { HABITAT_RULES, HABITATS } from '../habitats.js';

const SITE_X = [.14, .37, .63, .86];
const seabeds = {
  bay: [2320,2840,2600,3360,3020,3870,3540,4200,3790],
  porcelain: [2370,2710,2590,3350,3170,3840,3340,4300,3970],
  violet: [2280,3000,2690,3690,3080,4050,3510,4440,4020],
  magma: [2500,2940,2740,3540,3040,4100,3640,4480,4160],
  sanctuary: [2480,2980,2780,3600,3290,4090,3540,4490,4200],
};

function polygonAt(cx, cy, points, material, tint) {
  return { shape:'polygon', kind:'solid', material, tint,
    points: points.map(([x,y])=>({x:cx+x,y:cy+y})) };
}
function structures(site) {
  const { x,y,terrain }=site;
  const solid=(dx,dy,points)=>polygonAt(x+dx,y+dy,points,terrain,site.tint);
  // Each form leaves two or more openings. The landmarks use the same
  // collision outlines as the silhouettes in the chart.
  const island=[[-460,30],[-354,-152],[-187,-191],[-45,-150],[175,-178],[392,-60],[430,82],[212,157],[-105,142],[-395,107]];
  const pillar=[[-145,233],[-92,-192],[-9,-242],[114,-178],[175,225],[44,293],[-109,296]];
  const cap=[[-540,29],[-371,-96],[-50,-139],[304,-120],[543,18],[493,111],[190,128],[-38,74],[-349,113]];
  if(terrain==='garden')return [solid(-490,-465,island),solid(310,-520,island),solid(520,125,pillar)];
  if(terrain==='kelp')return [solid(-600,-325,pillar),solid(35,-530,island),solid(605,-355,pillar),solid(680,185,island)];
  if(terrain==='cavern')return [solid(-20,-590,cap),solid(-640,-255,pillar),solid(650,-305,pillar),solid(-480,160,island)];
  if(terrain==='bridge')return [solid(-735,-360,pillar),solid(-225,-555,cap),solid(500,-225,island),solid(775,140,pillar)];
  if(terrain==='wreck')return [
    solid(0,-560,[[-660,-32],[-404,-119],[-200,-112],[112,-190],[408,-123],[667,67],[480,175],[272,109],[-194,137],[-450,196]]),
    solid(-529,-220,pillar),solid(590,-135,pillar),solid(225,310,island)];
  return [
    solid(-675,-395,[[-380,-77],[-240,-315],[79,-309],[305,-134],[178,345],[-36,330],[-281,283]]),
    solid(690,-305,[[-331,-8],[-139,-285],[177,-320],[367,-107],[295,271],[2,336],[-193,254]]),
    solid(75,-735,island),solid(-840,120,island)];
}
function transformSolid(s,x){
  return { ...s, ...(s.x===undefined?{}:{x:x(s.x),rx:x(s.rx)}), points:s.points?.map(p=>({...p,x:x(p.x)})) };
}

export function expandDepth(scene, key) {
  const width=Math.max(HABITAT_RULES.minWidth,Math.round(scene.width*HABITAT_RULES.widthScale));
  const height=HABITAT_RULES.height, factor=width/scene.width, x=value=>value*factor;
  const point=p=>({...p,x:x(p.x)});
  const range=b=>({...b,from:x(b.from),to:x(b.to),spawns:b.spawns.map(point)});
  const profile=seabeds[key], floor=profile.map((y,i)=>[width*i/(profile.length-1),y]);
  const sites=HABITATS[key].map((spec,i)=>{
    const px=width*SITE_X[i];
    const k=(profile.length-1)*SITE_X[i], t=k-Math.floor(k), ease=t*t*(3-2*t);
    const ground=profile[Math.floor(k)]*(1-ease)+profile[Math.ceil(k)]*ease;
    // Keep an open tank around the food web. Farther beds get deeper, to the trench.
    const y=Math.max(2010,Math.round(ground-600));
    return {...spec,id:`${key}-habitat-${i}`, x:px,y,from:width*i/HABITATS[key].length,
      to:width*(i+1)/HABITATS[key].length, floor:ground,entryY:Math.max(1650,y-380)};
  });
  const stock=scene.solids.map(s=>transformSolid(s,x));
  const deepBeats=scene.beats.map(range);
  return {
    ...scene,width,height,floor,roof:scene.roof.map(([px,y])=>[x(px),y]),
    mainPath:scene.mainPath.map(point),spawn:point(scene.spawn),exit:point(scene.exit),
    beats:deepBeats,spawns:deepBeats.flatMap(b=>b.spawns),habitats:sites,
    solids:stock.concat(sites.flatMap(structures)),
    gates:scene.gates.map(g=>({...point(g),cx:x(g.cx),w:x(g.w)})),
    breakables:scene.breakables.map(point),melodies:scene.melodies.map(point),
    shortcuts:scene.shortcuts.map(s=>({...s,from:point(s.from),to:point(s.to)})),
    pickups:scene.pickups.map(point),landmarks:scene.landmarks.map(point),
    loop:scene.loop?{...scene.loop,fromX:x(scene.loop.fromX),toX:x(scene.loop.toX)}:null,
    hazards:scene.hazards.map(point).concat(sites.map((s,i)=>({
      kind:s.hazard,habitat:s.id,x:s.x+340,y:s.y+90,w:i===0?360:150,h:i===0?150:340,period:5+i*.7,
    }))),
  };
}

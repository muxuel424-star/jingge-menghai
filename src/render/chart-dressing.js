import { describeSolid } from './terrain-art.js';
import { floorAt, Terrain } from '../sim/terrain.js';
import { drawShoreDetails, paintShoreSprite } from './shore-details.js';
import { drawDeepDetails } from './deep-details.js';

const TAU=Math.PI*2;
const columnSize=1600;
const hash=n=>{const a=Math.sin(n*73.472+18.37)*17839.28;return a-Math.floor(a);};
const floraBySea=[
 ['garden','kelp'],['wreck','kelp'],['cavern','cavern'],['trench','trench'],['bridge','bridge'],
];
// Matching the cargo racks and machinery with their own structure keeps the
// ferry's storage deck, mill and kiln legible at normal swimming speed.
const signature={
 pier:1,reef:0,tidal:2,mangrove:0,bones:0,school:1,
 wharf:0,junk:0,rigging:0,kiln:2,silt:2,cargo:1,
 garden:0,village:1,geode:2,fault:2,prism:0,trench:2,
 fumarole:0,gantry:1,tube:2,chimney:0,vent:0,ash:2,
 fossil:2,jaw:1,ribs:1,mooring:0,cliff:2,migration:2,
};
const companion={
 pier:[0,1],reef:[0],tidal:[2,1],mangrove:[0],bones:[0],school:[1,2],
 wharf:[0,1],junk:[1,0],rigging:[0],kiln:[2,1],silt:[2],cargo:[1,0],
 garden:[0],village:[1,0],geode:[2],fault:[2,0],prism:[0,2],trench:[2],
 fumarole:[0,2],gantry:[1,2],tube:[2],chimney:[0],vent:[0,2],ash:[2],
 fossil:[2],jaw:[1,2],ribs:[1],mooring:[0],cliff:[2],migration:[2,1],
};

function position(edge,t){
 return {x:edge.a.x+(edge.b.x-edge.a.x)*t,y:edge.a.y+(edge.b.y-edge.a.y)*t};
}
function record(plan,p){
 const k=Math.floor(p.x/columnSize);
 if(!plan.has(k))plan.set(k,[]);
 plan.get(k).push(p);
}
function buildDressing(scene,art){
 const region=scene.chart,plan=new Map(),landmarkBanks=new Map(),terrain=new Terrain(scene);
 const atlas=art.dressing?.[region]??[];
 const plantKeys=floraBySea[region],flora=plantKeys.map(k=>art.flora.get(k));
 function colony(x,y,slope,seed,onFloor=false){
  // Each ledge alternates between exposed material and patches of rooted life.
  const n=hash(seed+9),count=1+Math.floor(n*3),depth=(y-scene.waterline)/(scene.height-scene.waterline);
  for(let i=0;i<count;i++){
   const variant=hash(seed+i*83+6);
   const isKelp=region===0&&depth<.62&&variant>.36;
   const sprite=flora[isKelp||variant>.74?1:0],h=(isKelp?182:83)+(isKelp?176:105)*hash(seed+i*161+18);
   const dx=(i-(count-1)*.5)*(57+hash(seed)*72);
   if(y<scene.waterline+25||terrain.contains(x+dx,y+dx*slope-h*.34,7,2))continue;
   record(plan,{x:x+dx,y:y+dx*slope+3,h,sprite,w:h*sprite.w/sprite.h,embed:.13,
    opacity:(onFloor?.78:.66)+.16*variant,angle:Math.atan(slope)*.23,flip:variant>.5?1:-1,
    bend:isKelp?.045:region===4?.012:.019,phase:variant*TAU});
  }
 }
 for(const [i,solid] of scene.solids.entries()){
  if(solid.painted)continue;
  const edges=describeSolid(solid,i).edges;
  const banks=edges.filter(e=>e.ny>.55&&e.length>100);
  if(solid.landmarkId){
   const group=landmarkBanks.get(solid.landmarkId)??[];
   group.push(...banks);landmarkBanks.set(solid.landmarkId,group);
  }
  for(const [j,edge] of banks.entries()){
   if(edge.length<200)continue;
   const slope=(edge.b.y-edge.a.y)/(edge.b.x-edge.a.x);
   const seed=1379*i+j*417,num=Math.floor((edge.length+145)/(region===4?1210:815));
   for(let k=0;k<num;k++){
    const key=seed+k*191,t=(k+.22+hash(key+3)*.56)/num,p=position(edge,t);
    colony(p.x,p.y,slope,key);
   }
  }
 }
 for(let x=160,i=0;x<scene.width-140;i++,x+=595+420*hash(i*17+region)){
  const slope=(floorAt(x+32,scene)-floorAt(x-32,scene))/64;
  colony(x,floorAt(x,scene),slope,147771+i*197,true);
 }
 for(const [i,landmark] of (scene.chartLandmarks??[]).entries()){
  const banks=landmarkBanks.get(landmark.id)??[],fallback=flora[0],motif=signature[landmark.kind]??0;
  const placed=[];
  // Dress bearings along the actual banks nearest each entrance. The whole
  // bounding rectangle of a landmark can contain at least two open channels.
  const bearings=[...(landmark.openings??[]),landmark];
  for(const [j,p] of bearings.entries()){
   let best=null;
   for(const edge of banks){
    const dx=edge.b.x-edge.a.x,dy=edge.b.y-edge.a.y,l2=edge.length**2;
    const t=Math.max(.16,Math.min(.84,((p.x-edge.a.x)*dx+(p.y-edge.a.y)*dy)/l2));
    for(const f of [t,.25,.68]){
     const candidate=position(edge,f);
     if(candidate.y<scene.waterline+135||terrain.contains(candidate.x,candidate.y-75,20,2)||
        terrain.contains(candidate.x,candidate.y-136,27,2))continue;
     if(placed.some(q=>Math.hypot(q.x-candidate.x,q.y-candidate.y)<390))continue;
     const d=Math.hypot(p.x-candidate.x,(p.y-candidate.y)*1.24)+Math.max(0,320-edge.length);
     if(!best||d<best.d)best={...candidate,d,edge};
    }
   }
   if(!best)continue;
   placed.push(best);
   const seed=i*97+j*19+region*29,primary=j===0||j===bearings.length-1;
   const sprite=primary?(atlas[motif]??fallback):flora[j%2];
   const preferred=primary?Math.max(252,Math.min(490,sprite.w*1.22)):185+105*hash(seed);
   const w=Math.min(preferred,Math.max(145,best.edge.length*.85)),h=w*sprite.h/sprite.w;
   const slope=(best.edge.b.y-best.edge.a.y)/(best.edge.b.x-best.edge.a.x);
   record(plan,{x:best.x,y:best.y+3,w,h,sprite,landmarkId:landmark.id,primary,
    embed:primary?.13:.17,opacity:primary?.95:.82,
    angle:Math.atan(slope)*(primary?.16:.28),flip:j%2?-1:1,bend:primary?0:.013,
    glow:primary?(region===2?'#94b7ff':region===4&&motif===0?'#ffd388':null):null,
    phase:hash(seed)*TAU});
  }
  // A long hull can be wider than four normal camera views. Scatter its
  // smaller cargo bays, vents or fossil fragments down its own supporting banks.
  // Keep the approach to the main feature and its silhouette easy to distinguish.
  const debris=companion[landmark.kind]??[motif];
  let count=0;
  for(const [j,edge] of [...banks].sort((a,b)=>b.length-a.length).entries()){
   if(edge.length<410||count>=5)break;
   const pieces=Math.max(1,Math.floor(edge.length/2350));
   for(let k=0;k<pieces&&count<5;k++){
    const seed=i*131+j*59+k*41,t=(k+.26+hash(seed)*.48)/pieces,p=position(edge,t);
    if(p.y<scene.waterline+85||terrain.contains(p.x,p.y-70,11,2))continue;
    if(placed.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<1140))continue;
    const sprite=atlas[debris[count%debris.length]];
    if(!sprite)continue;
    const w=165+hash(seed+53)*109,h=w*sprite.h/sprite.w;
    placed.push(p);count++;
    record(plan,{...p,w,h,sprite,landmarkId:landmark.id,primary:false,embed:.26,opacity:.84,
     angle:Math.atan((edge.b.y-edge.a.y)/(edge.b.x-edge.a.x))*.29,flip:hash(seed+11)>.5?1:-1,
     bend:0,phase:0});
   }
  }
 }
 return plan;
}

export class ChartDressing{
 constructor(art){this.art=art;this.plans=new WeakMap();}
 draw(c,scene,cam,time){
  if(scene.chart==null)return;
  if(!this.plans.has(scene))this.plans.set(scene,buildDressing(scene,this.art));
  const plan=this.plans.get(scene);
  const region=scene.chart, variants=this.art.dressing?.[region], kelp=this.art.flora.get('kelp');
  // The world-view exporter uses the same camera visibility predicate with a
  // wider viewport, so culling works at both normal and atlas scales.
  for(const [col,cluster] of plan){
   const columnMid=(col+.5)*columnSize;
   if(!cam.visible(columnMid,cam.y,columnSize*.5+640))continue;
   for(const p of cluster){
    if(!cam.visible(p.x,p.y-p.h*.33,Math.max(p.w,p.h)+48))continue;
    c.save();c.translate(p.x,p.y);c.rotate(p.angle+p.bend*Math.sin(time*.89+p.phase));
    c.scale(p.flip,1);const top=-p.h*(1-p.embed);
    if(p.glow){
     const r=Math.max(85,p.w*.48),cy=top+p.h*.41,glow=c.createRadialGradient(0,cy,0,0,cy,r);
     glow.addColorStop(0,p.glow+'48');glow.addColorStop(1,p.glow+'00');
     c.fillStyle=glow;c.fillRect(-r,cy-r,2*r,2*r);
    }
    const s=p.sprite,variant=variants?.indexOf(s)??-1;c.globalAlpha=p.opacity;
    if(region>2||!paintShoreSprite(c,p,region,time,variant,s===kelp)){
     c.drawImage(s.image,s.x,s.y,s.w,s.h,-p.w*.5,top,p.w,p.h);
    }
    c.restore();
    if(region<3)drawShoreDetails(c,p,region,time,variant,scene);
    else drawDeepDetails(c,p,region,time,variant,scene);
   }
  }
 }
}

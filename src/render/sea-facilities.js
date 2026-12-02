import deviceURL from '../../assets/side/sea-charts/devices.avif';
import assetURL from '../../assets/side/sea-charts/atlas-sea-facilities.avif';
import { SEA_FACILITIES, SEA_ITEMS, REGION_DEVICES } from '../data/sea-facilities.js';
import { nearbyFacility } from '../sim/systems/sea-facilities.js';
import { canEatWild } from '../sim/systems/habitats.js';
import { paintSprite } from './habitat-art.js';

const TAU=Math.PI*2, font='"Microsoft YaHei UI","Microsoft YaHei",sans-serif';
const frames={
 jet:[11,9,350,361],refuge:[399,18,313,352],sonar:[729,0,265,375],
 vault:[26,435,309,226],planktonLure:[436,460,169,172],echoCharge:[725,493,258,122],
};
export const sceneryItem=key=>Object.hasOwn(SEA_ITEMS,key);
const within=(a,b,r)=>(a.x-b.x)**2+(a.y-b.y)**2<r*r;

export async function loadFacilityArt(loadImage){
 const [image,deviceImage]=await Promise.all([assetURL,deviceURL].map(loadImage));
 const art=Object.fromEntries(Object.entries(frames).map(([key,[x,y,w,h]])=>[key,{image,x,y,w,h}]));
 REGION_DEVICES.forEach(({kind,item},i)=>{
  art[kind]={image:deviceImage,x:i*232,y:0,w:232,h:224};
  art[item]={image:deviceImage,x:i*232,y:224,w:232,h:224};
 });
 return art;
}

function shine(c,x,y,r,color,gain){
 const light=c.createRadialGradient(x,y,r*.07,x,y,r);
 light.addColorStop(0,color+'94');light.addColorStop(.4,color+'3a');light.addColorStop(1,color+'00');
 c.save();c.globalAlpha=gain;c.fillStyle=light;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.restore();
}

function jetTrail(c,facility,time){
 c.save();c.rotate(facility.angle);c.strokeStyle='#c2fcff';c.lineWidth=1.9;
 for(let i=0;i<11;i++){
  const t=(time*.72+i/11)%1,x=(t-.17)*225,y=(i%5-2)*15+Math.sin(t*8+i)*4;
  c.globalAlpha=Math.sin(t*Math.PI)*.43;
  c.beginPath();c.moveTo(x-16,y);c.lineTo(x,y);c.stroke();
 }
 c.globalAlpha=.66;c.lineWidth=2.4;c.beginPath();
 c.moveTo(92,-12);c.lineTo(108,0);c.lineTo(92,12);c.stroke();c.restore();
}

function drawScan(c,g,cam){
 const scan=g.facilityScan;
 if(!scan)return;
 const age=g.time-scan.start, reveal=Math.min(scan.range,age*720);
 if(age<2.45){
  c.save();c.lineWidth=4;c.strokeStyle='#83d8ff';
  for(let i=0;i<3;i++){
   const r=(age-i*.22)*720;
   if(r<=0||r>scan.range)continue;
   c.globalAlpha=(1-r/scan.range)*.48;c.beginPath();c.arc(scan.x,scan.y,r,0,TAU);c.stroke();
  }
  c.restore();
 }
 const marker=(o,color)=>{
  c.strokeStyle=color;c.beginPath();c.moveTo(o.x,o.y-35);c.lineTo(o.x+7,o.y-27);
  c.lineTo(o.x,o.y-19);c.lineTo(o.x-7,o.y-27);c.closePath();c.stroke();
 };
 c.save();c.lineWidth=1.6;c.globalAlpha=Math.min(.78,(scan.until-g.time)*.65);
 for(const fish of g.habitat.units){
  if(!fish.dead&&!fish.frenzyMeal&&cam.visible(fish.x,fish.y,36)&&within(fish,scan,reveal)&&canEatWild(g.player,fish))
   marker(fish,'#a6facc');
 }
 for(const item of g.entities.pickups){
  if(!item.hidden&&!item.collected&&cam.visible(item.x,item.y,36)&&within(item,scan,reveal))marker(item,'#e3c1ff');
 }
 c.restore();
}

const actions={tideWheel:'拨动水轮',salvageWinch:'收缆',prismMirror:'穿镜',ventBoiler:'开阀',boneLantern:'摇灯'};
function animateDevice(c,f,t,age,color){
 const active=age<1.65,rate=active?2.1:1;
 c.save();c.strokeStyle=color;c.fillStyle=color;c.lineCap='round';
 if(f.kind==='tideWheel'){
  for(let i=0;i<6;i++){
   const a=i*TAU/6+t*.75;c.lineWidth=active?3:1.6;c.globalAlpha=active?.84:.48;
   c.beginPath();c.arc(-3,-5,56+i%2*3,a,a+.55);c.stroke();
  }
  if(active)jetTrail(c,f,t);
 }else if(f.kind==='salvageWinch'){
  c.lineWidth=2.4;
  for(let i=-1;i<=1;i++){const h=active?158*Math.max(0,1-age/1.65):26,dx=i*54;
   c.globalAlpha=active?.78:.42;c.beginPath();c.moveTo(dx,-28);c.quadraticCurveTo(dx+6,49,dx+Math.sin(t+i)*6,79+h);c.stroke();
   c.beginPath();c.arc(dx+Math.sin(t+i)*6+4,79+h,5,0,Math.PI*1.6);c.stroke();}
 }else if(f.kind==='prismMirror'){
  for(let i=0;i<5;i++){const u=(t*.33+i*.2)%1;c.globalAlpha=(1-u)*.68;
   c.beginPath();c.ellipse(0,1,7+u*(active?106:30),18+u*(active?136:72),-.08,0,TAU);c.stroke();}
 }else if(f.kind==='ventBoiler'){
  for(let i=0;i<(active?32:12);i++){const u=(t*(active?.94:.42)+i*.179)%1;
   const x=Math.sin(i*2.4+u*5)*(5+u*(active?76:30)),y=-85-u*(active?295:96);
   c.globalAlpha=(1-u)*.52;c.beginPath();c.arc(x,y,2+u*(active?13:6),0,TAU);c.fill();}
 }else if(f.kind==='boneLantern'){
  shine(c,0,-24,active?111:55,color,.65+Math.sin(t*2)*.16);
  for(let i=0;i<(active?5:2);i++){const u=(t*.34*rate+i*.41)%1;c.globalAlpha=(1-u)*.47;c.lineWidth=1.7;
   c.beginPath();c.ellipse(0,-24,20+u*(active?250:82),11+u*(active?121:38),0,0,TAU);c.stroke();}
 }
 c.restore();
}
export function drawSeaFacilities(c,g,cam,time,assets,showPrompt){
 for(const f of g.facilities){
  if(!cam.visible(f.x,f.y,235))continue;
  const def=SEA_FACILITIES[f.kind], art=assets[f.kind],height=def.width*art.h/art.w;
  const ready=f.readyAt<=g.time&&!f.claimed;
  c.save();c.translate(f.x,f.y);
  const origin=f.kind==='sonar'?-height*.35:0;
  if(!f.claimed)shine(c,0,origin,def.width*.72,def.color,ready?.42+Math.sin(time*3+f.x)*.13:.14);
  if(f.claimed)c.globalAlpha=.53;
  paintSprite(c,art,0,0,def.width,height);
  if(actions[f.kind])animateDevice(c,f,time,g.time-f.lastUse,def.color);
  if(f.kind==='jet'&&ready)jetTrail(c,f,time);
  if(g.time-f.lastUse<.95){
   const age=(g.time-f.lastUse)/.95;
   c.globalAlpha=(1-age)*.7;c.strokeStyle=def.color;c.lineWidth=3;
   c.beginPath();c.arc(0,0,35+age*200,0,TAU);c.stroke();
  }
  c.restore();
 }
 for(const item of g.entities.pickups){
  if(item.collected||!sceneryItem(item.key)||!cam.visible(item.x,item.y,55))continue;
  const art=assets[item.key],y=item.y+Math.sin(time*3+item.x)*4;
  shine(c,item.x,y,36,SEA_ITEMS[item.key].color,.6);
  paintSprite(c,art,item.x,y,35,35*art.h/art.w);
 }
 const trail=g.player.prismTrail;
 if(trail&&trail.until>g.time){
  c.save();c.globalAlpha=(trail.until-g.time)/1.8*.8;
  for(let i=0;i<3;i++){c.strokeStyle=['#dfb3ff','#91e6ff','#ffd1ef'][i];c.lineWidth=2;
   c.beginPath();c.ellipse(trail.x-i*9,trail.y,21+i*3,34-i*2,-.25,0,TAU);c.stroke();}
  c.restore();
 }
 drawScan(c,g,cam);
 const near=showPrompt&&nearbyFacility(g);
 if(!near)return;
 const def=SEA_FACILITIES[near.kind],remaining=Math.max(0,near.readyAt-g.time);
 const touch=c.canvas.hudViewport?.touch;
 const hint=remaining>0?'冷却 '+Math.ceil(remaining)+' 秒':touch?'点按 · '+(actions[near.kind]??def.name):
  near.kind==='vault'?'咬击 · 打开货柜':near.kind==='jet'?'互动 · 喷流弹射':'E · '+(actions[near.kind]??def.name);
 c.save();c.font='bold 15px '+font;c.textAlign='center';
 const w=c.measureText(hint).width+20,y=near.y-76;
 c.fillStyle='#082432ed';c.beginPath();c.roundRect(near.x-w/2,y-18,w,27,8);c.fill();
 c.fillStyle=def.color;c.fillText(hint,near.x,y);c.restore();
}

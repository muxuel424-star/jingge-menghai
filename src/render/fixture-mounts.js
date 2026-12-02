import { SEA_FACILITIES } from '../data/sea-facilities.js';
import { floorAt } from '../sim/terrain.js';

const sceneMounts = new WeakMap();
const materials = [
  {light:'#b3a273', edge:'#344b49'}, {light:'#bc9666', edge:'#473c36'},
  {light:'#b5b4ed', edge:'#544d83'}, {light:'#bb8063', edge:'#443b3c'},
  {light:'#bdb9a2', edge:'#48585b'},
];
const clamp = (n,lo,hi)=>Math.max(lo,Math.min(hi,n));

function coastline(scene){
  const edges=[];
  function edge(a,b,bed=false){
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
    if(length>0)edges.push({a,b,tx:dx/length,ty:dy/length,length,bed});
  }
  for(const solid of scene.solids){
    const points=solid.points;
    if(points)points.forEach((p,i)=>edge(p,points[(i+1)%points.length]));
  }
  // This polyline only locates the nearest piece of seabed; the bolts themselves
  // sample the game's continuous floor height again at their exact x.
  let last={x:0,y:floorAt(0,scene)};
  for(let left=0;left<scene.width;left+=96){
    const x=Math.min(scene.width,left+96),end={x,y:floorAt(x,scene)};
    edge(last,end,true);last=end;
  }
  return edges;
}

function mount(scene,edges,f){
  let best=Infinity,wall,along=0;
  for(const e of edges){
    const t=clamp((f.x-e.a.x)*e.tx+(f.y-e.a.y)*e.ty,0,e.length);
    const dx=e.a.x+e.tx*t-f.x,dy=e.a.y+e.ty*t-f.y,d=dx*dx+dy*dy;
    if(d<best){best=d;wall=e;along=t;}
  }
  const width=SEA_FACILITIES[f.kind]?.width??284;
  const cx=wall.a.x+wall.tx*along,cy=wall.a.y+wall.ty*along,span=Math.sqrt(best)||1;
  const nx=(cx-f.x)/span,ny=(cy-f.y)/span;
  const spread=width*.31,side=Math.sign(wall.tx*ny-wall.ty*nx)||1;
  const limbs=[-1,1].map(sign=>{
    const distance=along+spread*1.13*sign*side;
    // A floor sample may be only 96 units long. Its neighbors are still seabed.
    const t=wall.bed?distance:clamp(distance,0,wall.length);
    const x=clamp(wall.a.x+t*wall.tx,0,scene.width);
    const pin={x,y:wall.bed?floorAt(x,scene):wall.a.y+t*wall.ty};
    const eye={x:f.x+width*nx*.27+spread*ny*sign,y:f.y+width*ny*.27-spread*nx*sign};
    return {pin,eye};
  });
  return {x:f.x,y:f.y,limbs,width,span,ny};
}

function line(c,a,b,color,weight){
  c.strokeStyle=color;c.lineWidth=weight;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
}

function support(c,limb,region,near,cam){
  const {eye,pin}=limb,palette=materials[region];
  const dx=pin.x-eye.x,dy=pin.y-eye.y,len=Math.hypot(dx,dy)||1;
  if(!cam.visible((eye.x+pin.x)/2,(eye.y+pin.y)/2,len/2+60))return;
  const pipe=region===3,beam=region===0&&near,crystal=region===2;
  const weight=pipe?7:beam?6:crystal?2.5:3.5;
  const sag=pipe||beam||crystal?0:Math.min(len*.06,38);
  const control={x:(eye.x+pin.x)/2+sag*.48,y:(eye.y+pin.y)/2+sag};
  c.beginPath();c.moveTo(eye.x,eye.y);c.quadraticCurveTo(control.x,control.y,pin.x,pin.y);
  c.strokeStyle=palette.edge;c.lineWidth=weight;c.stroke();
  c.strokeStyle=palette.light;c.lineWidth=pipe?1.8:1.05;c.stroke();
  if(region===4){
    // Ivory toggles are tied into the curved lashing at intervals.
    for(let t=42;t<len-18;t+=154){
      const u=t/len,k=1-u,x=k*k*eye.x+2*k*u*control.x+u*u*pin.x;
      const y=k*k*eye.y+2*k*u*control.y+u*u*pin.y;
      if(!cam.visible(x,y,12))continue;
      c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx)+.6);
      c.fillStyle=palette.light;c.beginPath();c.moveTo(-7,-2.6);
      c.quadraticCurveTo(0,.1,6,-2);c.lineTo(7,1.8);
      c.quadraticCurveTo(0,.5,-6,3.1);c.closePath();c.fill();c.restore();
    }
  }
  if(pipe||beam||crystal){
    const tx=dx/len,ty=dy/len;
    const spacing=pipe?136:crystal?212:90;
    for(let t=60;t<len-14;t+=spacing){
      const x=eye.x+t*tx,y=eye.y+t*ty;
      if(!cam.visible(x,y,10))continue;
      if(crystal){
        c.fillStyle='#beb5ee';c.beginPath();c.moveTo(x,y-5);c.lineTo(x+2.6,y);
        c.lineTo(x,y+5);c.lineTo(x-2.6,y);c.closePath();c.fill();
      }else{
        const half=pipe?5.6:4.3;
        line(c,{x:x-ty*half,y:y+tx*half},{x:x+ty*half,y:y-tx*half},palette.light,pipe?3:2);
      }
    }
  }
  // A split collar is partially occluded by the actual rock in the next pass.
  c.fillStyle=palette.edge;c.strokeStyle=palette.light;c.lineWidth=1.5;
  c.beginPath();c.arc(pin.x,pin.y,near?8:6,0,Math.PI*2);c.fill();c.stroke();
}

function flotation(c,m,region){
  const {width}=m,brass=materials[region];
  for(const direction of [-1,1]){
    const x=m.x+direction*width*.39,y=m.y-width*.41;
    line(c,{x,y:y+9},{x:m.x+direction*width*.30,y:m.y-width*.19},brass.light,2.3);
    const metal=c.createLinearGradient(x-9,y,x+9,y);
    metal.addColorStop(0,brass.edge);metal.addColorStop(.45,brass.light);metal.addColorStop(1,brass.edge);
    c.fillStyle=metal;c.strokeStyle=brass.edge;c.lineWidth=1.8;
    c.beginPath();c.ellipse(x,y,8.5,16,direction*.22,0,Math.PI*2);c.fill();c.stroke();
    line(c,{x:x-7,y:y+1},{x:x+7,y:y-1},brass.edge,2.7);
  }
}

export function drawFixtureMounts(c,g,cam){
  if(g.scene.chart==null)return;
  let mounts=sceneMounts.get(g.scene);
  if(!mounts){
    const edges=coastline(g.scene);
    mounts=[...g.facilities,...g.scene.portals].map(f=>mount(g.scene,edges,f));
    sceneMounts.set(g.scene,mounts);
  }
  const region=g.scene.chart;
  c.save();c.lineCap='round';c.lineJoin='round';
  for(const m of mounts){
    const near=m.span<m.width*1.85;
    c.globalAlpha=near?.88:.67;
    for(const limb of m.limbs)support(c,limb,region,near,cam);
    // Wreck equipment and pressure boilers can stand well above their anchor.
    // Their small lift tanks explain the mooring whenever the rock is offscreen.
    if(!near&&m.ny>.18&&(region===1||region===3)&&cam.visible(m.x,m.y,m.width))
      flotation(c,m,region);
  }
  c.restore();
}

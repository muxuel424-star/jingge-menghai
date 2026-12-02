import { traceSolid } from './terrain-art.js';
import { floorAt } from '../sim/terrain.js';

const stone=[
 {core:'#565343',face:'#bb945a',rim:'#edcb83',cut:'#886d4e',dark:'#424f46'},
 {core:'#413632',face:'#926a48',rim:'#ceab78',cut:'#70523d',dark:'#354040'},
 {core:'#44305e',face:'#987ac4',rim:'#d6b9ed',cut:'#745896',dark:'#3b345d'},
 {core:'#34383c',face:'#687174',rim:'#bbad85',cut:'#555453',dark:'#2b3541'},
 {core:'#625d51',face:'#baad8f',rim:'#e4d5ac',cut:'#908473',dark:'#535b5a'},
];
const tilework={core:'#444e51',face:'#9fabad',rim:'#e1ddbc',cut:'#778684',dark:'#354754'};
const iron={core:'#323d40',face:'#927d61',rim:'#c7a979',cut:'#63564a',dark:'#334044'};
const mudstone={core:'#343e46',face:'#63787a',rim:'#91ab99',cut:'#475e64',dark:'#283d48'};
const chalk={core:'#514f4d',face:'#a99b85',rim:'#d9c9a7',cut:'#807467',dark:'#3c4c51'};
const sediment=['#827e64','#576a65','#555778','#494c50','#546369'];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function noise(n){
 const first=Math.imul(n^(n>>>16),0x45d9f3b);
 const bits=Math.imul(first^(first>>>16),0x45d9f3b);
 return ((bits^(bits>>>16))>>>0)/4294967296;
}
function polygon(c,points,fill){
 c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
 c.closePath();c.fillStyle=fill;c.fill();
}
function stroke(c,points,color,width){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(...points[0]);
 for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.stroke();
}
function oval(c,x,y,rx,ry,color,angle=0){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,angle,0,2*Math.PI);c.fill();
}
function detailCells(start,end,step,seed,paint){
 for(let k=Math.floor(start/step)-1;k<=Math.floor(end/step)+1;k++){
  const n=seed+k*71, x=(k+noise(n)*.49)*step;
  paint(x,n,k);
 }
}
// Coordinates here run along one physical bank (x) and into its material (y).
function limestone(c,start,end,depth,seed){
 const step=48,left=Math.floor(start/step)*step,right=Math.ceil(end/step)*step+step;
 for(let band=0,y=9;y<depth;y+=13+noise(seed+band*37)*28,band++){
  c.beginPath();
  const wave=x=>y+Math.sin(x*.007+band*.58+seed%9)*11+Math.sin(x*.017+band*.26)*3;
  for(let x=left;x<=right;x+=step){const h=wave(x);x===left?c.moveTo(x,h):c.lineTo(x,h);}
  c.strokeStyle=['#483c3699','#ecd18dbe','#a2673f9c','#694c4187'][band%4];
  c.lineWidth=3+noise(seed-band)*12;c.stroke();
 }
 detailCells(start,end,182,seed,(x,n)=>{
  const y=26+noise(n+2)*depth*.58;
  if(noise(n-4)>.55){
   stroke(c,[[x-43,y-25],[x-32,y-16],[x-30,y-4],[x-11,y+7],[x-6,y+18]],'#475a5486',1.9);
   stroke(c,[[x-32,y-16],[x-18,y-19],[x-6,y-16]],'#53666085',1.4);
  }
  for(let i=0;i<3;i++)oval(c,x+i*11,y+noise(n+i*17)*8,4+noise(n+i)*5,1.8+noise(n-i)*2.7,'#3b504a95',-.22);
 });
 detailCells(start-80,end+80,335,seed+191,(x,n)=>{
  if(noise(n+45)<.52)return;
  const y=32+noise(n+17)*Math.min(167,depth*.61),radius=11+noise(n+73)*21;
  c.beginPath();
  for(let j=0;j<=44;j++){
   const t=j/44,a=t*10.9+.8,r=radius*(1-t*.94);
   const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.61;
   j?c.lineTo(px,py):c.moveTo(px,py);
  }
  c.strokeStyle='#d3b482ab';c.lineWidth=3.4;c.stroke();
 });
}
function timber(c,start,end,depth,seed){
 let y=10,row=0;
 while(y<depth){
  const h=33+noise(seed+row*87)*19;
  const phase=row*333+seed%173;
  detailCells(start-phase,end-phase,420,seed+row*137,(offset,n,k)=>{
   const x=offset+phase,w=170+noise(n+11)*138;
   stroke(c,[[x,y+9],[x+w*.21,y+7],[x+w*.52,y+11],[x+w,y+8]],'#b7936a48',1.6);
   if(k%2===0)stroke(c,[[x+20,y+14],[x+w*.48,y+16],[x+w*.8,y+13]],'#251f224d',1.2);
   stroke(c,[[x-9,y+2],[x-6,y+h-5]],'#242b2dbd',3.4);
   oval(c,x+2,y+8,1.9,2.1,'#b39a77aa');
  });
  stroke(c,[[start-12,y+h-2],[end+12,y+h-2]],'#292929dc',3.9);
  stroke(c,[[start-12,y+h+1],[end+12,y+h+1]],'#ab886756',1.7);
  y+=h;row++;
 }
 detailCells(start,end,385,seed,(x,n)=>{
  const w=12+noise(n+3)*11,lean=(noise(n-4)-.5)*56;
  polygon(c,[[x,0],[x+w,0],[x+w+lean,depth],[x+lean,depth]],'#373636d9');
  stroke(c,[[x+2,0],[x+2+lean,depth]],'#9d785c',3);
  for(let d=14;d<depth;d+=65)oval(c,x+w*.46+lean*d/depth,d,2.5,2.5,'#a18d6d');
 });
 detailCells(start-100,end+100,590,seed+39,(x,n)=>{
  if(depth<93||noise(n+37)<.48)return;
  const y=45+noise(n+41)*Math.min(137,depth*.42),r=10+noise(n+29)*12;
  oval(c,x,y,r*1.16,r,'#394443');oval(c,x+1,y+1,r*.8,r*.72,'#9d8a64');
  oval(c,x+1,y,r*.61,r*.53,'#293f44');stroke(c,[[x-r*.44,y+r*.11],[x+r*.06,y-r*.4]],'#78908a',1.5);
  for(let i=0;i<6;i++){const a=i*Math.PI/3;oval(c,x+Math.cos(a)*r*.98,y+Math.sin(a)*r*.84,1.3,1.3,'#b7a386');}
 });
}
function amethyst(c,start,end,depth,seed){
 detailCells(start-260,end+260,203,seed,(x,n)=>{
  const w=147+noise(n+41)*226,y=13+noise(n-4)*50,v=Math.min(depth*.86,86+noise(n+10)*173);
  const p=[x+w*.27,y],q=[x+w*.92,y+v*.17],r=[x+w*.51,y+v*.51],a=[x+w*.12,y+v];
  polygon(c,[p,q,r,a,[x,y+v*.84]],noise(n+16)>.69?'#7d9bc5a6':'#ae87cf96');
  polygon(c,[q,[x+w,y+v*.32],[x+w*.49,y+v*.84],a,r],'#423b62b5');
  polygon(c,[p,q,[x+w*.58,y+v*.22]],noise(n+7)>.68?'#b3dfdf8c':'#d1b5e28c');
  stroke(c,[p,q,r,a],'#bdb3cf86',2.2);
  for(let i=1;i<4;i++)stroke(c,[[x+w*(.56+i*.055),y+v*.27],[x+w*(.34+i*.05),y+v*.51]],'#e0d9ee42',1.2);
 });
}
function basalt(c,start,end,depth,seed,hot=true){
 const interval=84;
 for(let k=Math.floor(start/interval)-2;k<=Math.ceil(end/interval)+1;k++){
  const n=seed+k*83,x=(k+noise(n)*.49)*interval,x2=(k+1+noise(n+83)*.49)*interval,w=x2-x;
  const drop=5+noise(n-5)*32,lean=(noise(n+21)-.4)*28,shoulder=w*.58;
  polygon(c,[[x,drop],[x+shoulder,drop-5],[x+shoulder+lean,depth],[x+lean,depth]],noise(n+4)>.52?'#6c686354':'#3e444b92');
  polygon(c,[[x+shoulder,drop-5],[x2,drop+12],[x2+lean,depth],[x+shoulder+lean,depth]],'#252d3687');
  stroke(c,[[x,drop],[x+shoulder,drop-5],[x2,drop+12]],'#a29b8d7d',2.5);
  stroke(c,[[x,drop],[x+lean*.25,depth*.34],[x+lean,depth]],'#242b32be',3.4);
  const y=56+noise(n+9)*Math.min(88,depth*.44);
  stroke(c,[[x+w*.1,y],[x+w*.4,y+4],[x+w*.64,y-2],[x+w*.86,y+2]],'#2c30359e',2.2);
  if(hot&&noise(n+67)>.88){
   const fault=[[x+5,drop+7],[x+w*.35,y*.60],[x+w*.26,y],[x+w*.66,y+21],[x+w*.55,y+40]];
   stroke(c,fault,'#683d33',7);stroke(c,fault,'#d78452',2.5);
  }
 }
}
function fossilBone(c,start,end,depth,seed){
 for(let i=0;i<4;i++){
  const step=80,left=Math.floor(start/step)*step,right=Math.ceil(end/step)*step+step;
  c.beginPath();
  for(let x=left;x<=right;x+=step){
   const y=9+depth*(.065+i*.10)+Math.sin(x*.005+i*.5+seed%5)*(6+i*2);
   x===left?c.moveTo(x,y):c.lineTo(x,y);
  }
  c.strokeStyle=i%2?'#59635990':'#dbd2ad66';c.lineWidth=1.5+i*.63;c.stroke();
 }
 detailCells(start,end,158,seed,(x,n)=>{
  const d=depth*(.23+noise(n+1)*.48), count=2+Math.floor(noise(n+18)*6);
  if(noise(n-4)>.65){
   const span=88+noise(n+4)*155;
   c.beginPath();c.moveTo(x-span*.26,d+8);c.bezierCurveTo(x+span*.13,d-3,x+span*.53,d-15,x+span,d-10);
   c.strokeStyle='#495b564c';c.lineWidth=2.1;c.stroke();
  }
  for(let i=0;i<count;i++){
   const ox=x+noise(n+13*i)*34,oy=d+noise(n+12*i)*23,r=1.7+noise(n+i)*3.6;
   oval(c,ox,oy+1,r,r*.58,'#c2baa073',-.35);oval(c,ox,oy,r,r*.55,'#59615e9c',-.35);
  }
 });
}
function masonry(c,start,end,depth,seed){
 const rowHeight=48;
 for(let row=0;row<Math.ceil(depth/rowHeight);row++){
  const y=row*rowHeight,brick=104,offset=row%2*brick*.5+seed%brick;
  for(let k=Math.floor((start-offset)/brick);k<=Math.floor((end-offset)/brick);k++){
   const x=k*brick+offset,tone=noise(seed+row*936+k*73);
   c.fillStyle=tone>.77?'#d0cbb440':tone<.26?'#425d6d75':'#9da59332';
   c.fillRect(x+2,y+2,brick-5,rowHeight-5);
   stroke(c,[[x+2,y+rowHeight-3],[x+brick-2,y+rowHeight-3],[x+brick-1,y+2]],'#394d559c',4);
   if(tone>.77){
    c.beginPath();c.moveTo(x+9,y+27);c.bezierCurveTo(x+25,y+7,x+43,y+40,x+56,y+22);
    c.bezierCurveTo(x+67,y+11,x+60,y+8,x+56,y+13);c.strokeStyle='#486284';c.lineWidth=2.8;c.stroke();
   }
  }
 }
}
function metal(c,start,end,depth,seed){
 const w=174;
 for(let k=Math.floor(start/w)-1;k<=Math.ceil(end/w);k++){
  const x=k*w+(seed%57),lean=11;
  polygon(c,[[x,0],[x+13,0],[x+lean+13,depth],[x+lean,depth]],'#303b3fd4');
  stroke(c,[[x+2,0],[x+lean+2,depth]],'#a1927499',3.5);
  for(let y=12;y<depth;y+=41){
   const px=x+6+lean*y/depth;oval(c,px,y,3.5,4.2,'#d6b788');oval(c,px+1.2,y+1.2,2.6,3,'#4f4a43');
  }
  stroke(c,[[x+18,14],[x+w-2,Math.min(126,depth)-9]],'#343c3dc4',9);
  stroke(c,[[x+18,13],[x+w-2,Math.min(126,depth)-10]],'#a48a6780',2);
 }
}
// A cut through the tide mill, kiln, lighthouse or fossil bed exposes a
// different material from the regional country rock that surrounds it.
const defaults=stone.map((palette,i)=>({palette,engrave:[limestone,timber,amethyst,basalt,fossilBone][i],inlay:i}));
const brickProfile={palette:tilework,engrave:masonry,inlay:-1};
const metalProfile={palette:iron,engrave:metal,inlay:-1};
const cliffProfile={palette:mudstone,engrave:(c,a,b,d,s)=>basalt(c,a,b,d,s,false),inlay:-1};
const chalkProfile={palette:chalk,engrave:limestone,inlay:-1};
const kindProfiles={
 pier:defaults[1],school:brickProfile,tidal:metalProfile,bones:defaults[4],
 wharf:defaults[1],kiln:brickProfile,silt:chalkProfile,
 village:brickProfile,gantry:metalProfile,ash:cliffProfile,mooring:metalProfile,cliff:cliffProfile,
};
function rockProfile(region,art){
 const kind=art.solid.landmarkKind;
 if(!art.solid.landmarkDetail){
  // The new piling below a pier is timber; the original supporting cliff is limestone.
  if(region===0)return defaults[0];
  if(region===2)return defaults[2];
  if(region===3)return defaults[3];
  if(region===4&&(art.solid.seabed||art.chartShelf<=4&&art.chartShelf!==1||art.chartShelf>=9&&art.chartShelf<=11))return cliffProfile;
 }
 if(kind)return kindProfiles[kind]??defaults[region];
 return defaults[region];
}
function embeddedArt(c,image,region,start,end,edgeLength,depth,seed){
 if(!image||edgeLength<300)return;
 const gap=[845,1030,790,1200,985][region];
 const first=Math.floor((start-500)/gap),last=Math.ceil(end/gap);
 for(let k=first;k<=last;k++){
  const n=seed+k*113,x=(k+.08+noise(n+9)*.48)*gap;
  const width=230+noise(n+2)*195,height=width*136/640,y=12+noise(n+3)*Math.max(0,Math.min(76,depth-height-20));
  if(x<16||x+width>edgeLength-10||x>end||x+width<start||y+height>depth)continue;
  c.save();c.globalAlpha=.89;c.translate(x+(noise(n+17)>.51?width:0),y);
  if(noise(n+17)>.51)c.scale(-1,1);
  c.drawImage(image,0,region*136,640,136,0,0,width,height);c.restore();
 }
}
function erosion(c,start,end,depth,seed,profile){
 const p=profile.palette;
 detailCells(start-120,end+90,90,seed,(x,n,k)=>{
  const width=23+noise(n+10)*82,y=5+noise(n-6)*Math.min(67,depth*.26);
  const d=4+noise(n+83)*14;
  const plane=[[x,y+d*.48],[x+width*.28,y-d*.49],[x+width*.77,y-d*.14],[x+width,y+d*.21],
   [x+width*.52,y+d*.60],[x+width*.17,y+d]];
  polygon(c,plane,(k%2===0?p.rim:p.dark)+'4d');
  stroke(c,[plane[0],plane[1],plane[2]],p.rim+'86',1.5);
 });
}
function bank(c,e,profile,art,tile,inlays,material){
 const length=e.length,reverse=e.b.x<e.a.x||(e.b.x===e.a.x&&e.b.y<e.a.y);
 const a=reverse?e.b:e.a,b=reverse?e.a:e.b,tx=(b.x-a.x)/length,ty=(b.y-a.y)/length;
 const depth=Math.min(640,length*.66,Math.max(48,Math.min(art.w,art.h)*.55));
 const dx=tile.cx-a.x,dy=tile.cy-a.y;
 const x=dx*tx+dy*ty,y=dx*e.nx+dy*e.ny;
 const xHalf=tile.half*(Math.abs(tx)+Math.abs(ty)),yHalf=tile.half*(Math.abs(e.nx)+Math.abs(e.ny));
 if(x+xHalf<0||x-xHalf>length||y+yHalf<0||y-yHalf>depth)return;
 const start=Math.max(0,x-xHalf-2),end=Math.min(length,x+xHalf+2);
 const palette=profile.palette,sun=e.ny*.70+e.nx*.30,seed=art.seed+Math.round(a.x*5+a.y*7);
 c.save();c.transform(tx,ty,e.nx,e.ny,a.x,a.y);
 // Taper the two end mitres towards the interior. Adjacent planes share their collision corner.
 const miter=Math.min(depth*.45,length*.18);
 c.beginPath();c.moveTo(0,0);c.lineTo(length,0);c.lineTo(length-miter,depth);c.lineTo(miter,depth);c.closePath();c.clip();
 const gradient=c.createLinearGradient(0,0,0,depth);
 gradient.addColorStop(0,sun>0?palette.rim:palette.cut);gradient.addColorStop(.13,sun>0?palette.face:palette.dark);
 gradient.addColorStop(.58,palette.cut+'c4');gradient.addColorStop(1,palette.core+'00');
 c.fillStyle=gradient;c.fillRect(start,0,end-start,depth);
 if(material&&profile!==metalProfile&&profile!==brickProfile){
  c.save();
  c.globalCompositeOperation='soft-light';c.globalAlpha=.76;
  c.fillStyle=c.createPattern(material,'repeat');
  c.translate(seed%499,seed%353);c.fillRect(start-seed%499,-seed%353,end-start,depth);
  c.restore();
 }
 profile.engrave(c,start,end,depth,seed);
 if(profile!==metalProfile&&profile!==brickProfile&&profile!==defaults[1])erosion(c,start,end,depth,seed,profile);
 if(profile.inlay>=0)embeddedArt(c,inlays,profile.inlay,start,end,length,depth,seed);
 
 c.restore();
}
function seabed(c,scene,tile,region,inlays,palette){
 const strata=sediment[region],step=32,left=Math.floor(tile.l/step)*step,right=Math.ceil(tile.r/step)*step;
 const surface=x=>floorAt(x,scene);
 c.beginPath();
 for(let x=left;x<=right;x+=step){x===left?c.moveTo(x,surface(x)):c.lineTo(x,surface(x));}
 for(let x=right;x>=left;x-=step)c.lineTo(x,surface(x)+94+17*Math.sin(x*.006));
 c.closePath();c.fillStyle=palette.cut;c.fill();
 for(let i=5;i>=0;i--){
  c.beginPath();
  for(let x=left;x<=right;x+=step){
   const offset=i===0?0:i*18+Math.sin(x*(.007-i*.0006)+i*1.8)*(4+i*3);
   const y=surface(x)+offset;
   x===left?c.moveTo(x,y):c.lineTo(x,y);
  }
  c.strokeStyle=i%2?strata:palette.dark;c.lineWidth=i===0?16:i+5;c.stroke();
 }
 detailCells(left-230,right+230,135,region*391,(x,n)=>{
  const y=surface(x)+18+noise(n+3)*86;
  if(y<tile.t-140||y>tile.b+140)return;
  const angle=Math.atan2(surface(x+32)-surface(x-32),64),r=4+noise(n+17)*10;
  c.save();c.translate(x,y);c.rotate(angle);
  polygon(c,[[-r,0],[-r*.45,-r*.31],[r*.34,-r*.34],[r,r*.1],[r*.49,r*.26],[-r*.36,r*.34]],palette.dark);
  stroke(c,[[-r*.83,-1],[-r*.38,-r*.23],[r*.25,-r*.28]],strata,1.6);c.restore();
 });
 if(inlays)detailCells(left-480,right+480,1130,region*901+37,(x,n)=>{
  const w=185+noise(n+4)*160,h=w*136/640,y=surface(x)+20+h*.58;
  if(x<0||x>scene.width||y<tile.t-w||y>tile.b+w)return;
  c.save();c.translate(x,y);c.rotate(Math.atan2(surface(x+40)-surface(x-40),80));c.globalAlpha=.8;
  c.drawImage(inlays,0,region*136,640,136,-w*.5,-h*.5,w,h);c.restore();
 });
}
export function paintChartFace(c,art,scene,tile,contrast,inlays,grain,material){
 const region=scene.chart,profile=rockProfile(region,art),palette=profile.palette;
 c.save();traceSolid(c,art.solid);c.clip('evenodd');c.fillStyle=palette.core;c.fillRect(tile.l,tile.t,tile.side,tile.side);
 if(material){
  // Small illustrated inclusions live within the collision mass. Offset the
  // weave for each cliff without resetting the phase at cache tile boundaries.
  c.save();const dx=art.seed%419,dy=art.seed%379;
  c.translate(dx,dy);c.fillStyle=c.createPattern(material,'repeat');
  c.globalCompositeOperation='luminosity';c.globalAlpha=profile===cliffProfile?.26:.43;
  c.fillRect(tile.l-dx,tile.t-dy,tile.side,tile.side);c.restore();
 }
 if(art.solid.seabed)seabed(c,scene,tile,region,inlays,palette);
 else for(const edge of art.chartBanks??art.edges)bank(c,edge,profile,art,tile,inlays,material);
 if(grain){
  c.save();c.fillStyle=c.createPattern(grain,'repeat');c.globalCompositeOperation='soft-light';c.globalAlpha=.52;
  c.fillRect(tile.l,tile.t,tile.side,tile.side);c.restore();
 }
 for(const edge of art.edges){
  const {a,b}=edge;
  if(Math.max(a.x,b.x)<tile.l-4||Math.min(a.x,b.x)>tile.r+4||Math.max(a.y,b.y)<tile.t-4||Math.min(a.y,b.y)>tile.b+4)continue;
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=edge.ny>.32?palette.rim:palette.core;
  c.lineWidth=contrast?7:3.5;c.stroke();
 }
 c.restore();
}


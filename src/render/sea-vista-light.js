// Coordinates trace the five transparent paintings in a common 500 by 250
// drawing space. Only the water effects extend beyond the painted outlines.
const facets=[
  [[100,47],[137,43],[105,72],[92,78]],
  [[140,46],[155,49],[163,84],[149,70]],
  [[30,146],[92,118],[64,148],[47,165]],
  [[383,87],[464,102],[450,115],[411,105]],
  [[307,178],[330,165],[324,199],[314,205]],
  [[263,178],[285,198],[275,211]],
];
const chimneys=[[148,13,1],[181,34,.72],[354,60,.85],[74,111,.45],[267,121,.45],[426,150,.36]];
const crinoids=[[211,20],[365,47],[286,110],[447,104],[150,192],[335,185]];
let mineralCloud;
function plumeStamp(){
  if(mineralCloud)return mineralCloud;
  const stamp=document.createElement('canvas');stamp.width=stamp.height=96;
  const ctx=stamp.getContext('2d');
  for(const [x,y,r] of [[46,50,40],[62,53,25],[32,45,21],[52,35,20]]){
    const g=ctx.createRadialGradient(x,y,1,x,y,r);
    g.addColorStop(0,'#58666aec');g.addColorStop(.55,'#495a60a9');g.addColorStop(1,'#52676c00');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
  }
  mineralCloud=stamp;return stamp;
}
function ventWater(c,t){
  const ink=plumeStamp();
  for(const [x,y,size] of chimneys)for(let i=0;i<7;i++){
    const u=(t*(.24+.035*size)+i/7+x*.017)%1;
    const sway=Math.sin(t*.64+x+u*6)*u*6,diameter=(11+u*35)*size;
    const xx=x+size*18*u*u+sway, yy=y-u*77*size;
    c.globalAlpha=.60*Math.sin(Math.PI*u)**.65*(1-.47*u);
    c.drawImage(ink,xx-diameter*.5,yy-diameter*.45,diameter,diameter*.83);
  }
  c.globalAlpha=1;
}
function glaze(c,t){
  // Light on the cargo stops at the shoulders of the two porcelain jars.
  for(const [x,y,rx,ry] of [[201,192,15,16],[264,203,13,13]]){
    const phase=t*.7+x, dx=rx*.49*Math.sin(phase);
    c.beginPath();c.moveTo(x+dx-2,y-ry*.45);
    c.quadraticCurveTo(x+dx+rx*.22,y-ry*.17,x+dx+2,y+ry*.48);
    c.lineWidth=1.5;c.strokeStyle='rgba(223,238,229,'+(.36+.25*Math.sin(phase))+')';c.stroke();
  }
}
function crystalLight(c,t){
  for(const [i,polygon] of facets.entries()){
    const u=.5+.5*Math.sin(t*.71+i*1.36);
    c.save();c.beginPath();c.moveTo(...polygon[0]);
    for(let j=1;j<polygon.length;j++)c.lineTo(...polygon[j]);c.closePath();c.clip();
    const left=Math.min(...polygon.map(p=>p[0]))-12,top=Math.min(...polygon.map(p=>p[1]))-2;
    const span=Math.max(...polygon.map(p=>p[0]))-left+11,mid=left+u*span;
    const tint=c.createLinearGradient(mid-10,top,mid+10,top+8);
    tint.addColorStop(0,'#96dfff00');tint.addColorStop(.38,'#a3e6ffc0');
    tint.addColorStop(.51,'#ffeaffd8');tint.addColorStop(.68,'#b786ff75');tint.addColorStop(1,'#ddccff00');
    c.globalAlpha=.68;c.fillStyle=tint;c.fillRect(left,top,span,75);c.restore();
  }
}
function boneLife(c,t){
  for(const [i,[x,y]] of crinoids.entries()){
    const pulse=.5+.5*Math.sin(t*.92-i*.83);
    const radius=5+pulse*5;
    const light=c.createRadialGradient(x,y,0,x,y,radius);
    light.addColorStop(0,'#c2f9eaa8');light.addColorStop(.25,'#89ebdf72');light.addColorStop(1,'#5cd7cb00');
    c.globalAlpha=.38+.5*pulse;c.fillStyle=light;c.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
}

// The reef fans flex above the limestone shelf. At the join the upper and
// lower draws have the same coordinates, including their overlap for antialiasing.
export function paintVista(c,region,plate,time){
  const w=plate.naturalWidth,h=plate.naturalHeight;
  if(region===0){
    const split=Math.round(h*.59),join=250*split/h;
    const lean=.026*Math.sin(time*.82)+.009*Math.sin(time*1.41);
    c.drawImage(plate,0,split,w,h-split,0,join,500,250-join);
    c.save();c.transform(1,0,lean,1,-lean*join,0);
    c.drawImage(plate,0,0,w,split+1,0,0,500,join+250/h);c.restore();
  }else{
    if(region===3){c.save();ventWater(c,time);c.restore();}
    c.drawImage(plate,0,0,500,250);
    if(region===1)glaze(c,time);
    if(region===2)crystalLight(c,time);
    if(region===4)boneLife(c,time);
  }
}

// Anchor coordinates are traced on a 300 × 315 reference for each trimmed sprite.
const tau = 2 * Math.PI;
const hotSeams = [
  [[76,65],[74,95],[72,122],[69,149],[60,151]],
  [[153,41],[150,60],[148,89],[146,141],[143,151],[155,156]],
  [[220,120],[218,162],[217,196],[212,217],[198,220]],
];

let mineralCloud;
function plumeTexture() {
  if(mineralCloud)return mineralCloud;
  const patch=document.createElement('canvas');patch.width=patch.height=64;
  const brush=patch.getContext('2d');
  for(const [x,y,r] of [[32,33,26],[43,29,15],[24,21,18],[25,40,15],[40,39,12]]){
    const falloff=brush.createRadialGradient(x,y,0,x,y,r);
    falloff.addColorStop(0,'#88979691');falloff.addColorStop(.56,'#72858956');falloff.addColorStop(1,'#62797b00');
    brush.fillStyle=falloff;brush.fillRect(x-r,y-r,r*2,r*2);
  }
  mineralCloud=patch;return patch;
}
function ventPlume(c,x,y,size,t,depth) {
  c.save();c.translate(x,y);c.scale(size,size);
  const lean = 12*Math.sin(t*.65) + 5*Math.cos(t*1.47);
  const meander = 8*Math.sin(t*1.18);
  const height = 66 + 13*depth + 8*Math.sin(t*.95);
  const cloud=plumeTexture();
  for(let n=0;n<6;n++){
    const u=(t*.17+n/6)%1;
    const radius=5+u*24;
    const cx=Math.sin(u*8+t*.21+depth)*u*12+u*u*lean;
    const cy=-3-u*(height+16);
    c.save();c.translate(cx,cy);c.rotate(u*1.4+size);
    c.globalAlpha=.43*Math.sin(Math.PI*u);
    c.drawImage(cloud,-radius,-radius,radius*2,radius*1.9);c.restore();
  }
  const smoke = c.createLinearGradient(0,3,0,-height);
  smoke.addColorStop(0,'#c5c09465');smoke.addColorStop(.16,'#84958f79');
  smoke.addColorStop(.55,'#526c6f48');smoke.addColorStop(1,'#46687500');
  c.fillStyle=smoke;c.beginPath();c.moveTo(-8,0);
  c.bezierCurveTo(-11,-15,6+meander,-21,-9+meander,-33);
  c.bezierCurveTo(-22+meander,-42,-26+lean,-height+12,lean-18,-height);
  c.bezierCurveTo(lean-3,-height-13,lean+25,-height-4,lean+25,-height+8);
  c.bezierCurveTo(lean+29,-height+24,8+meander,-43,14+meander,-34);
  c.bezierCurveTo(20+meander,-22,3,-14,8,0);c.fill();
  // Trace a second, lighter filament through the turbid plume, with a
  // different curl from the outer edge. Both originate inside the aperture.
  const thread=c.createLinearGradient(0,0,0,-height*.83);
  thread.addColorStop(0,'#d7cf9d80');thread.addColorStop(.45,'#c0d3ca51');thread.addColorStop(1,'#9cb5b400');
  c.strokeStyle=thread;c.lineWidth=2.1;c.lineCap='round';c.beginPath();c.moveTo(-3,0);
  c.bezierCurveTo(-5,-13,10+meander,-26,4+meander,-32);
  c.bezierCurveTo(-8+meander,-48,lean-12,-height*.7,lean-3,-height*.93);c.stroke();
  for(let n=0;n<5;n++){
    const u=(t*.33+n*.197)%1;
    const drift=Math.sin(n*2.4+u*5.3)*(2+u*9)+u*u*lean;
    c.fillStyle='rgba(217,210,159,'+(.60*Math.sin(u*Math.PI))+')';
    c.beginPath();c.ellipse(drift,-3-u*(23+n*8),.85+u*.50,.55+u*.35,-.5,0,tau);c.fill();
  }
  c.restore();
}

function gantry(c,t) {
  // Strands of the broken bridle stay fastened to the iron hook. The heavier
  // middle line lags behind the two loose fibres as the current reverses.
  c.save();c.lineCap='round';
  const swing=8*Math.sin(t*.72)+3*Math.sin(t*1.41);
  for(let i=0;i<3;i++){
    const base=241.5+i*1.45,tip=base+5+swing+i*2,dy=14+i*4.8;
    c.lineWidth=i===1?1.7:1.1;c.strokeStyle=['#785e48','#af8962','#655448'][i];
    c.beginPath();c.moveTo(base,137);
    c.bezierCurveTo(base-1,144,base+swing*.25,147,tip,137+dy);
    c.stroke();
  }
  // One corner of a torn cargo sling still catches on the wheel bracket,
  // the other in the lifting hook. Only the slack in its belly moves.
  const net=(u,v)=>{
    const sag=Math.sin(Math.PI*u);
    return [200+43*u+(swing*.42+3*v)*sag*v,
      151-14*u+sag*(7+16*v)+v*(4+2*Math.sin(t*1.08+u*3))];
  };
  c.strokeStyle='#a29a7bad';c.lineWidth=1.1;
  for(let row=0;row<=3;row++){
    c.beginPath();
    for(let j=row===3?2:0;j<=(row>=2?7:9);j++){
      const pos=net(j/9,row/3);
      j===(row===3?2:0)?c.moveTo(...pos):c.lineTo(...pos);
    }
    c.stroke();
  }
  c.strokeStyle='#817c67de';c.lineWidth=1.22;
  for(let j=1;j<9;j++){
    const u=j/9,cut=j===1||j===8?.56:1;
    c.beginPath();c.moveTo(...net(u,0));
    c.quadraticCurveTo(...net(u-.03,.5),...net(u+.025,cut));c.stroke();
  }
  const glint=.5+.5*Math.sin(t*.64);
  c.strokeStyle='rgba(224,175,113,'+(.22+glint*.42)+')';c.lineWidth=1.4;
  c.beginPath();c.ellipse(230,65,15.2,17.7,.43,3.46+glint*.35,4.47+glint*.35);c.stroke();
  c.restore();
}

function basalt(c,t) {
  c.save();c.lineJoin='round';c.lineCap='round';
  for(let n=0;n<hotSeams.length;n++){
    const points=hotSeams[n],first=points[0],last=points.at(-1);
    const u=(t*.095+n*.337)%1,bright=first[1]+(last[1]-first[1]+66)*u-33;
    const fissure=c.createLinearGradient(0,bright-30,0,bright+30);
    fissure.addColorStop(0,'#de502400');fissure.addColorStop(.4,'#ed8a487b');
    fissure.addColorStop(.55,'#ffd58bc5');fissure.addColorStop(1,'#df582900');
    c.strokeStyle=fissure;c.beginPath();c.moveTo(...first);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.lineWidth=4;c.globalAlpha=.28;c.stroke();c.globalAlpha=.90;c.lineWidth=1.55;c.stroke();
  }
  c.restore();
}

function wormCrown(c,x,y,r,t) {
  c.save();c.translate(x,y);c.lineCap='round';
  const sway=2.8*Math.sin(t*.91);
  c.beginPath();
  for(let i=-3;i<=3;i++){
    const a=i*.21,xx=Math.sin(a)*r,yy=-Math.cos(a)*r;
    c.moveTo(i*.26,0);c.quadraticCurveTo(xx*.54,yy*.63,xx+sway,yy+Math.cos(a+t)*1.4);
  }
  c.strokeStyle='#f0af68a3';c.lineWidth=1.15;c.stroke();c.restore();
}

function whaleLamp(c,t) {
  const glow=.60+.20*Math.sin(t*1.27)+.095*Math.sin(t*3.26+.5);
  const halo=c.createRadialGradient(269,121,1.5,269,121,33);
  halo.addColorStop(0,'#ffd39077');halo.addColorStop(.46,'#e9a75b47');halo.addColorStop(1,'#d4935300');
  c.save();c.globalAlpha=glow;c.fillStyle=halo;c.fillRect(235,87,68,68);
  // Illuminate the individual panes, leaving the four metal crossbars readable.
  c.fillStyle='#ffe7b9';for(let i=0;i<2;i++)for(let j=0;j<2;j++)c.fillRect(258+i*10,113+j*14,4.5,6);
  c.restore();
}

function crinoid(c,x,y,scale,t,depth) {
  c.save();c.translate(x,y);c.scale(scale,scale);
  const bend=2.4*Math.sin(t*.69),tip=1.65*Math.sin(t*.87+.45);
  c.strokeStyle='#6a9e9d';c.lineWidth=1.8;c.lineCap='round';
  c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-1,-4,bend+1,-8,bend,-12);c.stroke();
  c.translate(bend,-12);
  for(let n=-2;n<=2;n++){
    const a=n*.39,dx=Math.sin(a)*21+tip,dy=-Math.cos(a)*16+Math.abs(n)*1.75;
    const curve=2.4*Math.sin(t*.78+a);
    c.strokeStyle=n%2?'#80b5adb8':'#a6ccbabf';c.lineWidth=1.1;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(dx*.37-curve,dy*.69,dx,dy);c.stroke();
    c.beginPath();
    for(let j=1;j<=6;j++){
      const u=j/7,one=1-u;
      const sx=2*one*u*(dx*.37-curve)+u*u*dx,sy=2*one*u*dy*.69+u*u*dy;
      const fan=1.1+2.25*Math.sin(Math.PI*u);
      c.moveTo(sx,sy);c.lineTo(sx+Math.cos(a)*fan+tip*.16,sy+Math.sin(a)*fan-1.7);
      c.moveTo(sx,sy);c.lineTo(sx-Math.cos(a)*fan+tip*.14,sy-Math.sin(a)*fan-1.7);
    }
    c.strokeStyle='rgba(161,219,207,'+(.44+depth*.26)+')';c.lineWidth=.85;c.stroke();
  }
  c.restore();
}

// Rows of attached luminous pores brighten in sequence along a rib. No light
// moves off the substrate, even on the mirrored specimens.
function bonePores(c,pores,t,depth) {
  c.save();
  for(const [i,[x,y,r]] of pores.entries()){
    const gleam=(.5+.5*Math.cos(t*1.17-i*.72))**2;
    c.globalAlpha=.39+.50*gleam;
    c.fillStyle='#3b7183';c.beginPath();c.ellipse(x,y,r*1.7,r*2,-.3,0,tau);c.fill();
    c.fillStyle=depth>.45?'#b3ede1':'#b3d7ca';
    c.beginPath();c.ellipse(x-.23,y-.5,r*(.44+.44*gleam),r*(.63+.43*gleam),-.3,0,tau);c.fill();
  }
  c.restore();
}

const ribPores=[[75,165,1.4],[77,152,1.8],[79,138,2.2],[81,123,1.6],[82,116,1.1],
  [205,157,1.3],[202,145,1.8],[198,132,1.6]];
const spinePores=[[57,144,1.4],[61,135,1.6],[66,130,1.7],[73,128,1.45],[80,130,1.7],[85,134,1.1],
  [169,108,1.4],[174,110,1.85],[179,110,1.25],[184,109,1.15]];

export function drawDeepDetails(c,item,region,time,variant,scene) {
  if(region!==3&&region!==4)return;
  // Keep large stretches of bank quiet between the scattered tube worms and feather stars.
  if(variant<0&&item.phase>4.2)return;
  const depth=Math.min(1,Math.max(0,(item.y-scene.waterline)/(scene.height-scene.waterline)));
  const t=time+item.phase+item.x*.0008;
  c.save();c.translate(item.x,item.y);c.rotate(item.angle+item.bend*Math.sin(time*.89+item.phase));
  c.scale(item.flip*item.w/300,item.h/315);c.translate(-150,-315*(1-item.embed));
  if(region===3){
    if(variant===0){
      ventPlume(c,107,56,.61,t+1.4,depth);ventPlume(c,184,16,1,t,depth);
    }else if(variant===1)gantry(c,t);
    else if(variant===2)basalt(c,t);
    else{
      wormCrown(c,60,77,24,t);
      wormCrown(c,238,231,17,t+2.2);
    }
  }else if(variant===0){
    whaleLamp(c,t);crinoid(c,175,233,.67,t+1,depth);
  }else if(variant===1){
    bonePores(c,ribPores,t,depth);
    crinoid(c,111,209,.92,t,depth);
    crinoid(c,244,226,.50,t+.9,depth);
  }else if(variant===2){
    bonePores(c,spinePores,t,depth);
    crinoid(c,92,133,.73,t,depth);
    crinoid(c,193,187,.82,t+1.5,depth);
  }else crinoid(c,178,245,.92,t,depth);
  c.restore();
}

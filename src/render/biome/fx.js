import { VIEW } from '../../data/render.js';
const tau=Math.PI*2,wrap=(v,n)=>(v%n+n)%n;
export const paintedWaterline=g=>g.scene.waterline+(g.biome?.tide?.offset??0);
export function tidalShelf(c,g,cam,t){
  const tide=g.biome?.tide;if(!tide||tide.offset<12)return;
  const near=cam.screenY(g.scene.waterline),lip=cam.screenY(paintedWaterline(g)),span=lip-near;
  if(near>VIEW.h||lip<0)return;
  // Wet sand banks stay in the same places as the player pans. Between them
  // the intertidal channels retain their turquoise water even at low tide.
  const offset=cam.x*cam.scale*.48;
  const profile=x=>near+span*(.2+.09*Math.sin((x+offset)*.007)+.045*Math.cos((x+offset)*.015));
  c.save();c.beginPath();c.moveTo(-8,lip+4);
  for(let x=-8;x<=VIEW.w+12;x+=10)c.lineTo(x,profile(x));
  c.lineTo(VIEW.w+12,lip+4);c.closePath();c.clip();
  const sand=c.createLinearGradient(0,near,0,lip);
  sand.addColorStop(0,'#79a589');sand.addColorStop(.34,'#d4c797');sand.addColorStop(.58,'#c5bb85');sand.addColorStop(.79,'#82bba7');sand.addColorStop(1,'#83d5bf');
  c.fillStyle=sand;c.fillRect(0,near,VIEW.w,span+5);
  const spacing=209*cam.scale;
  for(let i=Math.floor((offset-280)/spacing);i<Math.ceil((offset+VIEW.w+280)/spacing);i++){
    const x=i*spacing-offset,depth=near+span*(.52+.17*Math.sin(i*3.4)),width=spacing*(.39+.13*Math.cos(i*7.1));
    c.fillStyle='#f4e4aa';c.beginPath();c.ellipse(x,depth,width,Math.max(2,span*.036),-.055,0,tau);c.fill();
    c.fillStyle='#428f88';c.beginPath();c.ellipse(x+2,depth-1,width*.93,Math.max(1.5,span*.028),-.055,0,tau);c.fill();
    c.fillStyle='#add9b8';c.fillRect(x-width*.48,depth-1+Math.sin(t+i),width*.45,1.4);
    c.strokeStyle='#6e876a';c.beginPath();c.moveTo(x+width*.67,depth-8);c.quadraticCurveTo(x+width*.73,depth-13,x+width*.84,depth-10);c.stroke();
  }
  c.restore();
  // The player's channel is in front of the receding banks. Its lip is
  // also the real collision surface for a hull, a bird or the swimmer.
  const channel=c.createLinearGradient(0,near,0,lip);
  channel.addColorStop(0,'#9ce6df56');channel.addColorStop(.64,'#41c6c24a');channel.addColorStop(1,'#3cc6b500');
  c.fillStyle=channel;c.fillRect(0,near,VIEW.w,span);
  c.save();c.strokeStyle='#cefff4a3';c.lineWidth=1.3;c.beginPath();
  for(let x=0;x<=VIEW.w+8;x+=8){
    const y=near+Math.sin((x+offset)*.014+t)*2;if(!x)c.moveTo(x,y);else c.lineTo(x,y);
  }c.stroke();c.restore();
}
export function biomeOverlay(c,g,cam,t,reduce){
  const b=g.biome;if(!b||!g.scene.openWater)return;
  const {w,h}=VIEW,line=cam.screenY(g.scene.waterline);
  if(line>h)return;
  c.save();c.beginPath();c.rect(0,Math.max(0,line),w,h-Math.max(0,line));c.clip();
  const v=b.vision,p=g.player,sx=cam.screenX(p.x),sy=cam.screenY(p.y),active=b.eventUntil>g.time;
  if(v){
    const r=v.radius*cam.scale;
    c.fillStyle=v.kind==='dark'?(v.sonar?'#01142068':'#010811e8'):'#09131be0';
    c.beginPath();c.rect(0,0,w,h);
    if(v.kind==='cone'){
      const inner=85*cam.scale,start=v.angle-v.half,end=v.angle+v.half;
      c.moveTo(sx+Math.cos(start)*r,sy+Math.sin(start)*r);c.arc(sx,sy,r,start,end);
      c.lineTo(sx+Math.cos(end)*inner,sy+Math.sin(end)*inner);c.arc(sx,sy,inner,end,start+tau);c.closePath();
    }
    else{c.moveTo(sx+r,sy);c.arc(sx,sy,r,0,tau);}
    c.fill('evenodd');
    if(v.sonar){const a=1-(b.sonarUntil-g.time)/1.5;c.beginPath();c.arc(sx,sy,Math.max(1,a*880*cam.scale),0,tau);c.strokeStyle='#88f4ed';c.lineWidth=2;c.stroke();}
  }
  const colors=['#ffaecc','#e3b781','#ead6ff','#fd884d','#9bdfec'],n=reduce?8:active?52:16;
  for(let j=0;j<n;j++){
    const x=wrap(j*137.21-cam.x*.16+Math.sin(t*.45+j)*10,w);
    const y=wrap(j*91.57-cam.y*.12+(g.region===3?-1:1)*t*(5+j%6)*2,h);
    c.fillStyle=colors[g.region];c.globalAlpha=(active?.6:.31)+Math.sin(t+j)*.12;c.beginPath();
    if(g.region===1)c.rect(x,y,3+j%4,1.5);
    else if(g.region===2){c.moveTo(x,y-4);c.lineTo(x+2,y);c.lineTo(x,y+4);c.lineTo(x-2,y);c.closePath();}
    else c.ellipse(x,y,g.region===0?2.8:1.8,g.region===0?1.4:2,Math.sin(j),0,tau);
    c.fill();
  }
  c.globalAlpha=1;
  if(active&&g.region===1){
    const u=Math.min(1,(g.time-b.eventStart)/2.5);
    for(let i=0;i<6;i++){const x=cam.screenX(b.focus.x)+(i-2)*73,y=cam.screenY(b.focus.y)-200+u*u*440; c.save();c.translate(x,y);c.rotate(u*(i%2?1:-1));c.fillStyle='#583c29';c.fillRect(-33,-4,65,8);c.strokeStyle='#c19566';c.strokeRect(-33,-4,65,8);c.restore();}
  }
  if(b.echo?.until>g.time){
    c.strokeStyle='#e6b7ff';c.lineWidth=3.3;c.globalAlpha=Math.min(1,b.echo.until-g.time);c.beginPath();
    c.moveTo(cam.screenX(b.echo.from.x),cam.screenY(b.echo.from.y));c.lineTo(cam.screenX(b.echo.via.x),cam.screenY(b.echo.via.y));c.lineTo(cam.screenX(b.echo.end.x),cam.screenY(b.echo.end.y));c.stroke();
  }
  if(g.region===3)for(const v of b.vents){
    if(!cam.visible(v.x,v.y,260))continue;
    const x=cam.screenX(v.x),y=cam.screenY(v.y),r=250*cam.scale;
    c.globalAlpha=v.hot?.38:.13;
    const grad=c.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,v.coolUntil>g.time?'#6efffa':'#ff653b');grad.addColorStop(1,'#ff763200');
    c.fillStyle=grad;c.fillRect(x-r,y-r,2*r,2*r);
  }
  if(active&&g.region===2){c.fillStyle='#cca2ff';c.globalAlpha=.14*(1+Math.cos((g.time-b.eventStart)*6));c.fillRect(0,0,w,h);}
  c.restore();
}

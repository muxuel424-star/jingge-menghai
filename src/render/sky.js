import { VIEW } from '../data/render.js';
import rain from '../../assets/side/v3/weather-rain.webp';
import fog from '../../assets/side/v3/weather-fog.webp';
import storm from '../../assets/side/v3/weather-storm.webp';
import lighthouse from '../../assets/side/v3/lighthouse.webp';
import {paintedWaterline,tidalShelf} from './biome/fx.js';
const tau=Math.PI*2;
export async function loadSky(load){
  const [a,b,c,d]=await Promise.all([rain,fog,storm,lighthouse].map(load));
  return {rain:a,fog:b,storm:c,lighthouse:d};
}
export function skyWeather(c,g,cam,t,art){
  const s=g.surface;if(!s)return;
  const line=cam.screenY(paintedWaterline(g)),bottom=Math.min(VIEW.h,line+4);
  if(bottom<=0)return;
  c.save();c.beginPath();c.rect(0,0,VIEW.w,bottom);c.clip();
  const tint=['#ffb18f21','#78beff08','#ff8d4166','#07133ac4'][s.dayPhase];
  c.fillStyle=tint;c.fillRect(0,0,VIEW.w,bottom);
  if(s.dayPhase===3){
    c.fillStyle='#f1eacd';c.beginPath();c.arc(VIEW.w*.72,Math.min(bottom*.45,90),14,0,tau);c.fill();
    for(let i=0;i<25;i++)c.fillRect((i*139)%VIEW.w,(i*67)%Math.max(1,bottom*.8),1.7,1.7);
  }
  const layer=art[s.weather];
  if(layer){
    const ratio=layer.naturalWidth/layer.naturalHeight,w=Math.max(VIEW.w+32,VIEW.h*ratio),h=w/ratio;
    const drift=.5+.48*Math.sin(cam.x*.00007+t*(s.weather==='fog'?.009:.019));
    c.globalAlpha=s.weather==='fog'?.44:s.weather==='rain'?.36:.58;
    c.drawImage(layer,-(w-VIEW.w)*drift,0,w,h);
  }
  c.globalAlpha=1;
  if(s.weather==='rain'||s.weather==='storm'){
    c.beginPath();c.strokeStyle='#d9eeff88';c.lineWidth=1.1;
    for(let i=0;i<42;i++){const x=(i*83+t*75)%VIEW.w,y=(i*97+t*490)%Math.max(1,bottom);c.moveTo(x,y);c.lineTo(x-5,y+16);}
    c.stroke();
  }
  const bolt=s.lightning,u=bolt?g.time-bolt.at:5;
  if(u>=0&&u<1.3){const x=cam.screenX(bolt.x);c.strokeStyle=u<1?'#fff4a88c':'#fffaf8';c.lineWidth=u<1?1:3;
    c.beginPath();c.moveTo(x-33,0);c.lineTo(x+5,bottom*.37);c.lineTo(x-15,bottom*.55);c.lineTo(x,bottom);c.stroke();}
  // A low offshore ridge points along the voyage even in open water.
  c.globalAlpha=.42;c.fillStyle='#387778';const x=VIEW.w*.84-Math.sin(cam.x*.00016)*140;
  c.beginPath();c.moveTo(x-125,line);c.quadraticCurveTo(x-22,line-61,x+13,line-37);c.quadraticCurveTo(x+59,line-12,x+122,line);c.fill();
  c.restore();
  tidalShelf(c,g,cam,t);
}
export function drawCoastFeatures(c,g,cam,t,art){
  const s=g.surface,line=g.scene.waterline;
  if(!s)return;
  c.save();const sky=art.sky;
  for(const tower of s.lighthouses){
    if(!cam.visible(tower.x,line-150,540))continue;
    const x=tower.x,y=line-152,reach=Math.cos(t*.62+tower.x)*430;
    const glow=c.createLinearGradient(x,y,x+reach+.01,y);glow.addColorStop(0,'#ffe79190');glow.addColorStop(1,'#ffe79100');
    c.fillStyle=glow;c.beginPath();c.moveTo(x,y);c.lineTo(x+reach,y-40);c.lineTo(x+reach,y+26);c.fill();
    c.drawImage(sky.lighthouse,x-53,line-186,106,205);
  }
  for(const tower of s.lighthouses){
    if(!cam.visible(tower.nestX,(line+tower.nestY)/2,580))continue;
    const x=tower.nestX,y=tower.nestY,span=line-y;
    c.save();c.globalAlpha=.64;c.fillStyle='#577e7d';c.beginPath();c.moveTo(x-40,y+15);c.lineTo(x-38,y+span*.24);c.lineTo(x-80,y+span*.41);c.lineTo(x-63,y+span*.62);c.lineTo(x-190,line+8);c.lineTo(x+98,line+8);c.lineTo(x+51,y+span*.57);c.lineTo(x+24,y+span*.50);c.lineTo(x+37,y+span*.31);c.lineTo(x+19,y+12);c.closePath();c.fill();c.restore();
    c.fillStyle='#50453c';c.strokeStyle='#b29d75';c.beginPath();c.ellipse(x,y,50,12,0,0,tau);c.fill();c.stroke();
    if(tower.nestReady<=g.time)for(let i=0;i<3;i++){c.fillStyle='#f4e8a4';c.beginPath();c.ellipse(x+(i-1)*16,y-8,6,9,0,0,tau);c.fill();}
  }
  if(s.whales&&g.time-s.whales.at<6){
    const u=(g.time-s.whales.at)/6;
    c.fillStyle='#467e8c';for(let i=0;i<3;i++){
      const a=Math.max(0,Math.sin((u+i*.14)*Math.PI)),x=s.whales.x+(u-.5)*850-i*170,y=line-105*a;
      c.save();c.translate(x,y);c.rotate((u-.5)*1.35);c.beginPath();c.ellipse(0,0,71,18,0,0,tau);c.moveTo(-49,0);c.quadraticCurveTo(-90,-33,-99,-26);c.lineTo(-77,8);c.closePath();c.fill();c.restore();
    }
  }
  for(const bird of s.eagles){
    if(!cam.visible(bird.x,bird.y,105))continue;
    if(bird.mode==='aim'){c.setLineDash([6,8]);c.strokeStyle='#ffd6aa';c.beginPath();c.moveTo(bird.x,bird.y);c.lineTo(bird.tx,bird.ty);c.stroke();c.setLineDash([]);}
    c.save();c.translate(bird.x,bird.y);c.scale(bird.dir,1);c.rotate(bird.mode==='dive'?.38:Math.sin(t*5)*.1);
    c.fillStyle='#493425';c.beginPath();c.moveTo(18,1);c.quadraticCurveTo(-10,-8,-24,-35);c.lineTo(-20,-12);c.lineTo(-36,-21);c.lineTo(-22,0);c.lineTo(-32,14);c.lineTo(0,10);c.lineTo(23,4);c.fill();
    c.fillStyle='#f1e6d2';c.beginPath();c.ellipse(17,0,9,7,0,0,tau);c.fill();c.fillStyle='#e7ac51';c.beginPath();c.moveTo(20,-2);c.lineTo(31,1);c.lineTo(23,6);c.fill();c.restore();
  }
  if(g.player.size>=2){
    const d=s.diver;
    if(d){
      if(d.aim){c.beginPath();c.setLineDash([5,6]);c.moveTo(d.x,d.y);c.lineTo(d.aim.x,d.aim.y);c.strokeStyle='#ffb093';c.stroke();c.setLineDash([]);}
      c.save();c.translate(d.x,d.y);c.scale(d.dir,1);c.rotate(-.12);c.fillStyle='#254654';c.beginPath();c.ellipse(-5,0,25,8,0,0,tau);c.fill();
      c.fillStyle='#df974b';c.fillRect(-23,-11,24,6);c.fillStyle='#123442';c.beginPath();c.arc(17,-3,9,0,tau);c.fill();c.fillStyle='#9be4e8';c.fillRect(18,-8,11,5);
      c.fillStyle='#427c83';c.beginPath();c.moveTo(-21,1);c.lineTo(-47,-12);c.lineTo(-34,0);c.lineTo(-46,7);c.lineTo(-26,4);c.fill();
      c.strokeStyle='#d2b28f';c.lineWidth=2;c.beginPath();c.moveTo(1,7);c.lineTo(48,4);c.stroke();c.restore();
    }
    if(s.dart){const q=s.dart;c.strokeStyle='#ffd7a0';c.lineWidth=3;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x-q.vx*.06,q.y-q.vy*.06);c.stroke();}
    for(const h of s.helicopters){
      if(h.dead||!cam.visible(h.x,h.y,650))continue;
      const span=(line+180-h.y)*.24+34;c.fillStyle=s.spot?.id===h.id?'#ffe09142':'#fff5bb1d';
      c.beginPath();c.moveTo(h.x,h.y);c.lineTo(h.x-span,line+180);c.lineTo(h.x+span,line+180);c.fill();
    }
    for(const ship of s.ships){
      if(ship.harbor||ship.netReady>g.time||!cam.visible(ship.x-300,line+65,170))continue;
      const x=ship.x-300,y=line+10;c.strokeStyle='#bd9878';c.lineWidth=2;
      c.strokeRect(x-96,y,192,126);c.beginPath();for(let i=-80;i<90;i+=23){c.moveTo(x+i,y);c.lineTo(x+i+13,y+126);}
      for(let i=17;i<125;i+=21){c.moveTo(x-96,y+i);c.lineTo(x+96,y+i+5);}c.stroke();
    }
  }
  for(const bomb of s.bombs){
    c.lineWidth=3;c.strokeStyle=bomb.burst?'#fff9dd':'#ff8c6e';c.fillStyle=bomb.burst?'#fff3df50':'#ff74541b';
    c.beginPath();c.arc(bomb.x,bomb.y,bomb.r,0,tau);c.fill();c.stroke();c.beginPath();c.arc(bomb.x,bomb.y,Math.max(3,bomb.r*(1-Math.min(1,bomb.time/bomb.tell))),0,tau);c.stroke();
  }
  c.restore();
}

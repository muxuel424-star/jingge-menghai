import { VIEW } from '../data/render.js';
import { FRENZY } from '../data/expedition.js';

const goldenArt=new WeakMap();
const TAU=Math.PI*2;
export function goldImage(image){
  const saved=goldenArt.get(image);
  if(saved)return saved;
  const canvas=document.createElement('canvas');
  canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),data=pixels.data;
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const light=(data[i]*.23+data[i+1]*.64+data[i+2]*.13)/255;
    const shine=Math.max(0,(light-.82)/.18);
    data[i]=Math.min(255,34+light*345);
    data[i+1]=20+light*207+shine*25;
    data[i+2]=9+light*63+shine*147;
  }
  ctx.putImageData(pixels,0,0);goldenArt.set(image,canvas);
  return canvas;
}

export function mealScale(prey){
  const meal=prey.frenzyMeal;
  return meal?1-.78*(meal.age/meal.duration)**1.35:1;
}
export function chewRing(c,prey,x,y){
  const meal=prey.frenzyMeal;
  if(!meal||meal.radius<14)return;
  const r=meal.radius+9,angle=-Math.PI/2;
  c.save();c.lineWidth=2.8;c.strokeStyle='#5c401bcf';
  c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
  c.strokeStyle='#fff3a4';c.beginPath();c.arc(x,y,r,angle,angle+TAU*meal.age/meal.duration);c.stroke();
  c.restore();
}
export function frenzyFlash(c,elapsed,reduced,intensity=1){
  const beat=Math.max(0,elapsed)*FRENZY.bpm/120;
  const pulse=reduced?0:Math.pow(1-beat%1,2.9);
  c.save();c.fillStyle='#ffd16b';c.globalAlpha=(.035+pulse*.085)*intensity;
  c.fillRect(0,0,VIEW.w,VIEW.h);
  c.globalAlpha=.75*intensity;
  const rim=c.createRadialGradient(VIEW.w*.5,VIEW.h*.5,VIEW.h*.42,VIEW.w*.5,VIEW.h*.5,VIEW.w*.62);
  rim.addColorStop(0,'#ffcc5500');rim.addColorStop(.64,'#ffbf5520');rim.addColorStop(1,'#ffb844ab');
  c.fillStyle=rim;c.fillRect(0,0,VIEW.w,VIEW.h);
  if(!reduced){
    c.globalAlpha=(.19+pulse*.2)*intensity;c.strokeStyle='#ffdf83';c.lineWidth=3;
    for(let i=0;i<12;i++){
      const x=(i*129+beat*37)%VIEW.w,y=i%2?0:VIEW.h;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+31,y+(i%2?15:-15));c.stroke();
    }
  }
  c.restore();
}

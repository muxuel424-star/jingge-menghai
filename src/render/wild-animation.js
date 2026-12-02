import { goldImage } from './frenzy.js';
import { SURVIVAL } from '../data/expedition.js';

const clamp=(n,low=0,high=1)=>Math.max(low,Math.min(high,n));
import { swimBody, swimBend } from '../data/wild-body.js';
const jaws={
 whale:[[.715,.389],[.78,.32],[.878,.263],[.947,.298],[.998,.367]],
 shark:[[.841,.688],[.885,.66],[.921,.673],[.968,.63],[.996,.579]],
};
const legacyForms={royal:'finfish',manta:'ray',guard:'shell',abyss:'finfish',nightmare:'octopus',jelly:'jelly',tapir:'finfish'};
const strikes=new Set(['rush','lunge','vortex','suction','flash','open']);

function swim(c,art,image,w,h,phase,body,power,heading){
 const strips=art.w>320?10:6;
 // Shear strips between neighboring samples to keep the tail and fins connected.
 const bend=u=>swimBend(body,phase,u,h,power);
 const l=w/strips,bleed=Math.min(.8,l*.06);
 let y0=bend(0);
 for(let i=0;i<strips;i++){
  const u=i/strips,v=(i+1)/strips,nextY=bend(v);
  const before=i?bleed:0,after=i+1<strips?bleed:0;
  const sourceU=heading>0?u-before/w:1-v-after/w;
  const length=l+before+after;
  c.save();c.transform(1,(nextY-y0)/l,0,1,(u-.5)*w,y0);
  if(heading<0){c.translate(l,0);c.scale(-1,1);}
  c.drawImage(image,art.x+sourceU*art.w,art.y,length/w*art.w,art.h,-(heading>0?before:after),-h/2,length,h);
  c.restore();y0=nextY;
 }
}

function curve(c,points){
 for(let i=1;i<points.length-1;i++){
  const [x,y]=points[i],[nextX,nextY]=points[i+1];
  c.quadraticCurveTo(x,y,(x+nextX)/2,(y+nextY)/2);
 }
 c.lineTo(...points.at(-1));
}

function jawClip(c,lip,w,h){
 c.moveTo(...lip[0]);curve(c,lip);
 c.lineTo(.53*w,.56*h);c.lineTo(lip[0][0],.56*h);c.closePath();
}

function openJaw(c,art,image,w,h,lip,angle,teeth){
 const [x,y]=lip[0];
 const cos=Math.cos(angle),sin=Math.sin(angle);
 const lower=lip.map(([xx,yy])=>[x+(xx-x)*cos-(yy-y)*sin,y+(xx-x)*sin+(yy-y)*cos]).reverse();
 c.beginPath();c.moveTo(x,y);curve(c,lip);
 c.lineTo(...lower[0]);curve(c,lower);c.closePath();
 const mouth=c.createLinearGradient(x,y,lip.at(-1)[0],lower[0][1]);
 mouth.addColorStop(0,'#171118');mouth.addColorStop(1,'#442938');c.fillStyle=mouth;c.fill();
 if(teeth){
  c.save();c.clip();c.fillStyle='#f9e5bf';
  for(let i=1;i<lip.length;i++){
   const [tx,ty]=lip[i-1];
   c.beginPath();c.moveTo(tx,ty);c.lineTo(tx+w*.022,ty-h*.015);c.lineTo(tx+w*.014,ty+h*.05);c.fill();
  }
  c.restore();
 }
 c.save();c.translate(x,y);c.rotate(angle);c.translate(-x,-y);
 c.beginPath();jawClip(c,lip,w,h);c.clip();
 c.drawImage(image,art.x,art.y,art.w,art.h,-w/2,-h/2,w,h);c.restore();
}

export function drawWildPose(c,f,art,w,h,time,golden){
 const legacy=!f.spec,form=f.spec?.form??legacyForms[f.kind],body=swimBody(form);
 const tell=legacy?f.tellT>0:f.mode==='tell';
 const attack=legacy?!tell&&strikes.has(f.action):f.mode==='attack';
 const recover=(f.mode??f.action)==='recover',age=f.age??f.stateT??0;
 const phase=time*body.rate+f.phase+(attack?age*7:0);
 const power=f.stun>0?.22:attack?1.38:tell?.48:recover?.72:1;
 const facing=legacy?1:f.facing??f.dir;
 const direction=Math.sign(facing||f.dir);
 const heading=f.key==='bellSquid'?-1:1;
 const pitch=clamp(f.vy/330,-.34,.34);
 const points=jaws[form];
 const mouth=points&&(tell?clamp(age/(f.windup??.28))*.23:attack?.15+.32*Math.sin(clamp(age/.26)*Math.PI*.74):0);
 const image=golden?goldImage(art.image):art.image;

 c.save();
 c.rotate(pitch*(legacy?f.dir:direction)+Math.sin(phase)*.026);
 c.scale(direction*clamp(Math.abs(facing),.13)*(attack?1.12:tell?.91:1),attack?.94:tell?1.08:1);
 if(f.hitFlash>0)c.filter='brightness(1.65)';
 if(mouth>.02&&heading===1){
  const lip=points.map(([u,v])=>[(u-.5)*w,(v-.5)*h]);
  c.save();c.beginPath();c.rect(-w*.78,-h*.95,w*1.55,h*1.9);jawClip(c,lip,w,h);c.clip('evenodd');
  swim(c,art,image,w,h,phase,body,power,heading);c.restore();
  openJaw(c,art,image,w,h,lip,mouth,form==='shark');
 }else swim(c,art,image,w,h,phase,body,power,heading);
 if(attack){
  c.globalAlpha*=.35*(1-clamp(age/.6));c.strokeStyle=f.spec?.marks??'#c5ebf7';c.lineWidth=2;
  for(let i=0;i<3;i++){
   const y=(i-1)*h*.29;
   c.beginPath();c.moveTo(-w*(.58+i*.05),y);c.quadraticCurveTo(-w*.45,y-h*.03,-w*.29,y);c.stroke();
  }
 }
 c.restore();
}

export function drawPreyHealth(c,f,time,canExecute){
 const r=f.r;
 if(f.maxHp>0&&f.hp>0&&f.hp<f.maxHp){
  const ratio=f.hp/f.maxHp,bw=Math.max(36,Math.min(110,r*1.15)),by=-r-14;
  const exec=canExecute&&ratio<=SURVIVAL.biteDownThreshold;
  c.fillStyle='#081822cc';c.fillRect(-bw/2-1,by-1,bw+2,7);
  c.fillStyle=exec?'#ffe169':'#ff7d73';c.fillRect(-bw/2,by,bw*ratio,5);
  if(exec){
   c.strokeStyle='#fff4a8';c.lineWidth=1.4;c.globalAlpha=.7+.3*Math.sin(time*12);
   c.strokeRect(-bw/2-2,by-2,bw+4,9);
  }
 }
}

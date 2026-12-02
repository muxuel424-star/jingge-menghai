import {drawCycle,prepareFormFrames} from './animation.js';
import {preview,silhouette} from '../data/voyage-art.js';
import {FORMS} from '../data/forms.js';
const image=url=>{const im=new Image();im.src=url;return im;};
export class HomeParallax{
 constructor(home,renderer,progress){
   this.home=home;this.renderer=renderer;this.progress=progress;
   this.surface=home.querySelector('.home-parallax');this.hero=home.querySelector('.home-idle');
   this.motion=matchMedia('(prefers-reduced-motion: reduce)');this.dx=this.dy=0;
   this.pointer=e=>{const b=home.getBoundingClientRect();this.dx=((e.clientX-b.left)/b.width-.5)*16;this.dy=((e.clientY-b.top)/b.height-.5)*16;};
   this.tilt=e=>{if(Number.isFinite(e.gamma)){this.dx=Math.max(-8,Math.min(8,e.gamma*.25));this.dy=Math.max(-8,Math.min(8,(e.beta??0)*.12));}};
   this.resize=new ResizeObserver(()=>this.draw(0));this.resize.observe(home);
   home.addEventListener('pointermove',this.pointer);window.addEventListener('deviceorientation',this.tilt);
   this.change(Math.min(4,progress.checkpoint+1));this.animate=this.animate.bind(this);this.frame=requestAnimationFrame(this.animate);
 }
 setForm(key){
   if(this.key===key)return;this.key=key;const art=this.renderer.formArt,sprite=art?.sprites.get(key);
   this.clip=sprite?(art.cycles.get(key)??prepareFormFrames(sprite,key)).idle:this.renderer.hero.idle;
   this.still=false;
 }
 change(id){if(this.id===id)return;this.id=id;this.back=image(preview[id]);this.boss=image(silhouette[id]);this.back.onload=()=>this.draw(0);this.boss.onload=()=>this.draw(0);}
 animate(now){if(!this.home.isConnected)return;
   if(!document.hidden&&(!this.motion.matches||!this.still)){this.draw(this.motion.matches?0:now*.001);this.still=this.motion.matches;}
   this.frame=requestAnimationFrame(this.animate);
 }
 draw(t){
   const canvas=this.surface,w=this.home.clientWidth,h=this.home.clientHeight;if(!w||!h)return;
   const density=Math.min(1,1120/w),width=Math.round(w*density),height=Math.round(h*density);
   if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
   const c=canvas.getContext('2d');c.setTransform(density,0,0,density,0,0);c.clearRect(0,0,w,h);
   const dx=this.motion.matches?0:this.dx,dy=this.motion.matches?0:this.dy;
   if(this.back?.naturalWidth){c.globalAlpha=.20;c.drawImage(this.back,w*.17+dx*.25,dy*.2,w*.75,h*.76);}
   if(this.boss?.naturalWidth){c.globalAlpha=.30;c.drawImage(this.boss,w*.46+dx*.65,h*.13+dy*.6+Math.sin(t)*2,h*.36,h*.36);}
   c.globalAlpha=.67;
   for(let i=0;i<16;i++){const x=(w*((i*.618)%1)+dx+i*4+Math.sin(t*.32+i)*12)%w,y=h-((h*i*.167+t*(5+i%4))%h);c.fillStyle=i%3?'#d9f5ed':'#f4d49c';c.beginPath();c.arc(x,y,1+i%3,0,Math.PI*2);c.fill();}
   for(let i=0;i<7;i++){const a=t*.4+i*.58,x=w*.405+Math.cos(a)*w*.076+dx,y=h*.65+Math.sin(a)*h*.029+dy;
     c.fillStyle='#94cbbf';c.beginPath();c.ellipse(x,y,5,1.6,-.12,0,Math.PI*2);c.fill();c.beginPath();const d=Math.sin(a)>0?1:-1;c.moveTo(x+d*4,y);c.lineTo(x+d*9,y-3);c.lineTo(x+d*8,y+2);c.fill();}
   const hc=this.hero.getContext('2d');hc.clearRect(0,0,this.hero.width,this.hero.height);
   hc.save();hc.filter=FORMS[this.progress.form]?.tint||'none';
   drawCycle(hc,this.clip??this.renderer.hero.idle,t*.72,256+dx*.5,253+dy*.5,432);hc.restore();
 }
 destroy(){cancelAnimationFrame(this.frame);this.resize.disconnect();this.home.removeEventListener('pointermove',this.pointer);window.removeEventListener('deviceorientation',this.tilt);this.back.onload=this.boss.onload=null;}
}
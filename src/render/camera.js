import { VIEW, CAMERA } from '../data/render.js';
import { TUNING as T } from '../data/tuning.js';
export class Camera {
 constructor(){this.x=0;this.y=0;this.scale=1;this.shake=0;this.kick=0;this.sx=0;this.sy=0;this.clock=0;this.ready=false;this.lookX=0;}
 reset(p){this.x=p.x;this.y=p.y;this.ready=false;this.shake=0;}
 impulse(amount){this.shake=Math.max(this.shake,Math.min(CAMERA.maxShake,amount));}
 step(game,dt,settings,reduced=false){
  const p=game.player,scene=game.scene;if(!p||!scene)return;
  if(this.scene!==scene){this.scene=scene;this.reset(p);this.lookX=0;}
  this.clock+=dt;
  if(game.deathScene&&!game.boss){
   const cut=game.deathScene;
   if(this.finalCut?.cut!==cut)this.finalCut={cut,scale:this.scale,x:this.x,y:this.y};
   const u=Math.min(1,cut.elapsed/cut.duration),ease=u*u*(3-2*u);
   this.scale=this.finalCut.scale*(1-(reduced?0:.23)*ease);
   this.x=this.finalCut.x+(cut.origin.x-this.finalCut.x)*ease*.75;
   this.y=this.finalCut.y+(cut.origin.y-this.finalCut.y)*ease*.75;
   this.sx=this.sy=0;return;
  }
  this.finalCut=null;
  let zoom=1/(1+p.tier*CAMERA.tierZoom);
  if(game.exploration)zoom=Math.min(zoom,1/(1+Math.max(0,p.r-T.player.radius)*.0055));
  if(game.evolutionTimer>0)zoom*=1+Math.sin((1-game.evolutionTimer/1.2)*Math.PI)*.08;
  // Keep the swimmer readable as the camera follows a fight across the room.
  if(game.boss?.duel)zoom=Math.max(.82,Math.min(1,zoom));
  const altitude=scene.openWater&&p.airborne?Math.max(0,scene.waterline-p.y):0;
  const launched=Boolean(p.jetAssist);
  if(launched)zoom*=.79;
  zoom*=Math.max(.54,1-altitude/1530);
  const moving=Math.min(1,Math.abs(p.vx)/195),lead=(.5-(p.dir>0?CAMERA.leadForward:CAMERA.leadBack))*VIEW.w*moving;
  this.lookX+=(lead-this.lookX)*(1-Math.exp(-dt*4));
  this.scale+=(zoom-this.scale)*(1-Math.exp(-dt*(altitude?9:6)));
  const intro=game.exploration&&game.state==='BOSS'?Math.max(0,Math.min(1,(T.boss.intro-game.boss.timer)/game.boss.introLength)):0;
  const focus=intro*intro*.83;
  const tx=p.x+this.lookX*(1-focus)+(game.boss?.x-p.x||0)*focus;
  const ty=p.y+altitude*.48+(game.boss?.y-p.y||0)*focus+(launched?Math.max(-125,Math.min(125,p.vy*.047)):0);
  if(!this.ready){this.x=tx;this.y=ty;this.ready=true;}
  const ease=1-Math.exp(-dt*(launched?17:CAMERA.ease));
  const stayX=launched?6:CAMERA.deadX;
  if(Math.abs(tx-this.x)>stayX)this.x+=(tx-this.x-Math.sign(tx-this.x)*stayX)*ease;
  const stayY=launched?6:altitude?14:CAMERA.deadY,yEase=altitude&&!launched?1-Math.exp(-dt*12):ease;
  if(Math.abs(ty-this.y)>stayY)this.y+=(ty-this.y-Math.sign(ty-this.y)*stayY)*yEase;
  const hw=VIEW.w/2/this.scale,hh=VIEW.h/2/this.scale;
  this.x=scene.width<2*hw?scene.width/2:Math.max(hw,Math.min(scene.width-hw,this.x));
  const top=game.boss?.duel?0:CAMERA.top;
  this.y=scene.height<2*hh?scene.height/2:Math.max(hh+top,Math.min(scene.height-hh,this.y));
  if(scene.openWater&&game.region===3&&game.biome?.eventUntil>game.time)
    this.impulse(3.5*(game.biome.eventUntil-game.time)/3);
  this.shake*=Math.exp(-dt*12);
  this.sx=Math.sin(this.clock*83)*this.shake*settings.shake;
  this.sy=Math.sin(this.clock*97+.7)*this.shake*.65*settings.shake;
  if(game.boss?.duel){
   this.sx=Math.max((this.x+hw-scene.width)*this.scale,Math.min((this.x-hw)*this.scale,this.sx));
   this.sy=Math.max((this.y+hh-scene.height)*this.scale,Math.min((this.y-hh)*this.scale,this.sy));
  }
 }
 begin(c){c.save();c.translate(VIEW.w/2+this.sx,VIEW.h/2+this.sy);c.scale(this.scale,this.scale);c.translate(-this.x,-this.y);}
 end(c){c.restore();}
 visible(x,y,r=0){return Math.abs(x-this.x)<VIEW.w/2/this.scale+VIEW.cull+r&&Math.abs(y-this.y)<VIEW.h/2/this.scale+VIEW.cull+r;}
 screenX(x){return (x-this.x)*this.scale+VIEW.w/2;}
 screenY(y){return (y-this.y)*this.scale+VIEW.h/2;}
}

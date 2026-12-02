import {W,H,clamp,lerp} from '../sim/systems/duel-common.js';
import {bossBar} from '../data/duel-beats.js';
import {text} from '../data/dialogue.js';
import {duelFrame,duelToWorld} from '../sim/systems/duel-stage.js';

export {BEAT} from '../data/duel-beats.js';
const TAU=Math.PI*2,keys=['grok','qwen','gemini','zhipu','claude'];
const phaseInk=['#154c51','#243e75','#542b70','#583d42','#413657'];
const shakePower=[13,9,8,14,10];
const eased=n=>{const t=clamp(n,0,1);return t*t*(3-2*t)};
const roomGreys=new WeakMap();
export function greyRoom(room){
  let grey=roomGreys.get(room);
  if(!grey){
    grey=document.createElement('canvas');grey.width=room.naturalWidth||room.width||W;grey.height=room.naturalHeight||room.height||H;
    const ctx=grey.getContext('2d');ctx.filter='grayscale(1) brightness(.55)';ctx.drawImage(room,0,0,grey.width,grey.height);
    roomGreys.set(room,grey);
  }
  return grey;
}
export function director(s,{reduced=false,shake=1,loss=0}={}){
  const score=s.score,beat=score?.beat??'settle',elapsed=score?s.time-score.start:1;
  const u=score?.progress??1;
  let zoom=1,jitter=0,flash=0,tilt=0;
  if(beat==='tell')zoom=1+.12*eased(u/.545);
  if(beat==='charge'){zoom=1.12;jitter=1.5;}
  if(beat==='strike'){
    const impact=Math.exp(-Math.max(0,elapsed)*16);
    zoom=1.12+.06*impact;jitter=shakePower[s.id]*impact;
    flash=elapsed<1/30?.21*(1-elapsed*30):0;
    if(s.id===3)tilt=.05236*impact;
  }
  if(beat==='settle')zoom=1+.12*Math.exp(-Math.max(0,elapsed)*5);
  const cutTime=1.2-(score?.phaseLeft??0);
  if(score?.phaseLeft>0&&cutTime>=.4&&cutTime<.66){
    const wave=Math.exp(-14*(cutTime-.4));jitter=Math.max(jitter,10*wave);zoom=Math.max(zoom,1+.09*wave);
  }
  const focus={
    x:lerp(W/2,s.b.x,.35),y:lerp(H/2,s.b.y,.35)
  };
  if(loss){const q=eased(loss/.6);zoom=1+.32*q;focus.x=lerp(W/2,s.p.x,q);focus.y=lerp(H/2,s.p.y,q);}
  // At the room boundary keep the swimmer and the next escape lane visible.
  if(zoom>1&&!loss)for(const [axis,max] of [['x',W],['y',H]]){
    const pos=s.p[axis],margin=Math.min(26,pos,max-pos);
    const lo=(pos*zoom-(max-margin))/(zoom-1),hi=(pos*zoom-margin)/(zoom-1);
    focus[axis]=clamp(focus[axis],Math.max(0,lo),Math.min(max,hi));
  }
  const t=s.time,amp=reduced?0:jitter*shake;
  return {zoom:reduced?1:zoom,focus,shake:amp,dx:amp*Math.sin(81*t),dy:amp*.57*Math.sin(99*t+.8),
    tilt:reduced?0:tilt,flash:reduced?0:flash,timeScale:t-(score?.bellAt??-20)<.08?0:1,
    vignette:loss?Math.min(.87,loss/.6):0,tint:phaseInk[s.id],beat,elapsed};
}
export function applyCamera(c,d){
  const {x,y}=d.focus;
  c.translate(x+d.dx,y+d.dy);c.scale(d.zoom,d.zoom);
  if(d.tilt)c.transform(1,0,Math.sin(d.tilt)*.25,Math.cos(d.tilt),0,0);
  c.translate(-x,-y);
}
// Hold the last painted impact frame. Simulation and input keep their clocks.
export function holdImpact(actors,s,reduced){
  const at=s.score?.bellAt;
  if(reduced||at==null||s.time-at<0||s.time-at>=.08||s.score.phaseLeft>0)return false;
  if(actors.heldState===s&&actors.heldAt===at)return true;
  actors.heldState=s;actors.heldAt=at;return false;
}
export function sceneWash(c,s,d,loss=0,player=s.p,width=W){
  if(s.phase>1){c.save();c.globalAlpha=s.phase===2?.065:.1;c.fillStyle=d.tint;c.fillRect(0,0,width,H);c.restore();}
  if(d.flash){c.fillStyle='rgba(246,243,216,'+d.flash+')';c.fillRect(0,0,width,H);}
  if(!loss)return;
  const vignette=c.createRadialGradient(player.x,player.y,24,player.x,player.y,Math.max(width,H)*.72);
  vignette.addColorStop(0,'#38111a00');vignette.addColorStop(1,'rgba(113,12,30,'+d.vignette+')');
  c.fillStyle=vignette;c.fillRect(0,0,width,H);
  c.fillStyle='rgba(4,9,15,'+eased((loss-.36)/.4)+')';c.fillRect(0,0,width,H);
}
export function drawPhaseScene(c,s,actors,room,clip,reduced,captions=true,camera,width=W){
  const left=s.score?.phaseLeft??0;if(left<=0)return;
  const t=1.2-left,still=s.score.phasePose;
  let x=still.x,y=still.y;
  if(camera){
    const world=duelToWorld(duelFrame(camera.scene,s),x,y);
    x=camera.screenX(world.x);y=camera.screenY(world.y);
  }
  c.save();
  if(t<.4){
    if(room){
      const grey=greyRoom(room);
      if(camera)c.drawImage(grey,camera.screenX(0),camera.screenY(0),grey.width*camera.scale,grey.height*camera.scale);
      else c.drawImage(grey,0,0,W,H);
    }
    c.fillStyle='#10233174';c.fillRect(0,0,width,H);
    c.save();c.translate(x,y);c.scale(camera?.scale??1,camera?.scale??1);
    c.filter='brightness(0.18)';actors.draw(c,s,0,0,1,s.score.phaseAt,3,1);c.restore();
  }else{
    const u=eased((t-.4)/.8);
    if(clip?.readyState>=2&&!reduced){c.globalAlpha=.68*(1-u);c.drawImage(clip,(width-W)/2,0,W,H);}
    c.globalAlpha=.55*(1-u);c.fillStyle=phaseInk[s.id];c.fillRect(0,0,width,H);
    c.globalAlpha=1-u;c.strokeStyle=s.accent;c.lineWidth=3+12*(1-u);
    c.beginPath();c.ellipse(x,y,5+u*width,4+u*H,0,0,TAU);c.stroke();
  }
  if(!captions){c.restore();return;}
  c.globalAlpha=Math.min(1,left*7);
  c.textAlign='center';c.font='bold 21px "Microsoft YaHei UI",sans-serif';c.lineWidth=5;c.strokeStyle='#101c2ae8';c.fillStyle='#fff2d6';
  const line=text('boss.'+keys[s.id]+'.phase'+s.phase);
  if(line){c.strokeText(line,width/2,H*.75);c.fillText(line,width/2,H*.75);}
  c.font='bold 15px "Microsoft YaHei UI",sans-serif';c.fillStyle=s.accent;
  const name=bossBar(s).phaseLabel,labelY=H*.75+(line?29:0);
  c.strokeText(name,width/2,labelY);c.fillText(name,width/2,labelY);
  c.restore();
}
export function drawVictory(c,s,actors,hero,screen=s,width=W){
  const t=s.endT??0;if(t<=0||t>=2.8)return;
  const enter=eased(t/.44),bite=eased((t-.22)/.80),swallow=eased((t-.72)/.48);
  const x=lerp(screen.b.x,width/2+116,enter),y=lerp(screen.b.y,258,enter);
  c.save();c.fillStyle='rgba(8,18,33,'+(.44*enter*(1-eased((t-2.42)/.38)))+')';c.fillRect(0,0,width,H);
  if(swallow<1){
    c.save();c.translate(x,y);const size=(1+enter*.82)*(1-swallow);c.scale(size,size);
    actors.draw(c,s,0,0,1,t,5,1);c.restore();
  }
  const heroX=lerp(screen.p.x,x-57,bite),heroY=lerp(screen.p.y,y,bite);
  hero(heroX,heroY,88+82*enter,clamp((t-.20)/1.0,0,.999));
  if(t>=.9){
    c.save();c.globalAlpha=eased((t-.9)/.25);
    c.fillStyle='#17323a';c.strokeStyle='#e0c587';c.lineWidth=1.7;
    c.beginPath();c.moveTo(44,25);c.quadraticCurveTo(42,15,48,15);c.quadraticCurveTo(51,9,57,13);
    c.quadraticCurveTo(62,6,67,13);c.quadraticCurveTo(77,9,78,19);c.quadraticCurveTo(81,28,62,37);
    c.quadraticCurveTo(54,37,44,25);c.fill();c.stroke();
    c.fillStyle='#fff0bd';c.beginPath();c.arc(61,24,5,0,TAU);c.fill();
    if(s.prize){c.font='bold 16px monospace';c.textAlign='left';c.fillText('+'+Math.round(s.prize*eased((t-1.5)/1.03)),84,30);}
    c.restore();
  }
  for(let i=0;i<16;i++){
    const age=t-.94-i*.023;if(age<0)continue;
    const u=clamp(age/1.21,0,1);if(u>=1)continue;
    const angle=i*2.39996,blast=Math.sin(Math.PI*Math.min(1,u*2.2));
    const px=lerp(x,60,eased(u))+Math.cos(angle)*(48+i%4*14)*blast;
    const py=lerp(y,25,eased(u))-(62+i%5*12)*Math.sin(Math.PI*u)+Math.sin(angle)*40*blast;
    const radius=3.4+2.2*(1-u);c.fillStyle='#eabc6f';c.beginPath();c.arc(px,py,radius,0,TAU);c.fill();
    c.fillStyle='#fff7db';c.beginPath();c.arc(px-1.1,py-1.3,radius*.56,0,TAU);c.fill();
  }
  c.restore();
}

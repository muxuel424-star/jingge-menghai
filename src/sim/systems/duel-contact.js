import { touchesBody } from './bite-contact.js';
import { inMouth } from './feeding.js';
import { W, H, firstCover, lerp, stage, spark, sound } from './duel-common.js';
import { actorTransform, duelActorScale, duelBodyScale } from './duel-pose.js';
import { duelBodies } from '../../data/duel-bodies.js';

export function duelBiteContact(player,boss,s,width=W,height=H,{bodyOnly=false,terrain}={}) {
  const sx=width/W,sy=height/H;
  const prevX=boss.prevX??boss.x,prevY=boss.prevY??boss.y;
  const hasJumped=Math.hypot((boss.x-prevX)/sx,(boss.y-prevY)/sy)>=80;
  const clock=s.id===2&&s.step==='silk'?s.time*1.12+s.real*.13:s.time;
  const pose=actorTransform(s,clock);
  const cos=Math.cos(pose.tilt),sin=Math.sin(pose.tilt);
  const scaleX=duelBodyScale*pose.spread,scaleY=duelBodyScale/pose.spread;
  const radiusScale=Math.min(sx,sy)*Math.min(scaleX,scaleY);
  const target={r:0,x:0,y:0,prevX:0,prevY:0};
  // A roof or lane switch is an instant relocation. No hit is possible in the
  // water between the old and new positions, even when a bite overlaps it.
  const p=hasJumped?{...player,prevX:player.x,prevY:player.y}:player;
  let closest=null,best=Infinity;
  for(const [cx,cy,r] of duelBodies[s.id][pose.cel]){
    const dx=cx*scaleX,dy=cy*scaleY;
    const ox=s.b.dir*sx*(dx*cos-dy*sin),oy=sy*(pose.lift+dx*sin+dy*cos);
    target.x=boss.x+ox;target.y=boss.y+oy;
    target.prevX=hasJumped?target.x:prevX+ox;
    target.prevY=hasJumped?target.y:prevY+oy;
    target.r=r*radiusScale;
    if(bodyOnly?touchesBody(p,target):inMouth(p,target,true)) {
      const x=p.x-target.x,y=p.y-target.y,ratio=Math.min(1,target.r/(Math.hypot(x,y)||1));
      const impact={x:target.x+x*ratio,y:target.y+y*ratio};
      const distance=(impact.x-p.x)**2+(impact.y-p.y)**2;
      if(distance<best&&(!terrain||clearBitePath(terrain,p,impact))){
        closest=impact;best=distance;
        if(distance===0)return impact;
      }
    }
  }
  return closest;
}

// Cast only to the surface actually struck. The centre of a large boss can
// sit behind cover while the near side of its sprite is still exposed.
function clearBitePath(terrain,p,impact) {
  const dx=impact.x-p.x,dy=impact.y-p.y;
  const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/5));
  for(let i=1;i<=count;i++){
    if(terrain.contains(p.x+dx*i/count,p.y+dy*i/count,2,p.tier))return false;
  }
  return true;
}

// A charging runner or diving cat hurts only during the released attack.
// Use its drawn pose and relative travel against the swimmer's smaller core.
export function chargingContact(s,previous){
  s.fitActor?.(s.b);
  const player={...s.p,r:(s.p.r??14.5)*.62};
  const boss={...s.b,prevX:previous.x,prevY:previous.y};
  const scale=s.arenaScale??1;
  return duelBiteContact(player,boss,s,W/scale,H/scale,{bodyOnly:true})&&
    !s.cover?.(boss.x,boss.y,player.x,player.y,1);
}

export function chargeStopped(s,previous){
  const at=firstCover(s,previous.x,previous.y,s.b.x,s.b.y,12*duelActorScale(s));
  if(!Number.isFinite(at))return false;
  const u=Math.max(0,at-.01);
  s.b.x=lerp(previous.x,s.b.x,u);s.b.y=lerp(previous.y,s.b.y,u);
  stage(s,'rest',.85);s.b.weak=.65;
  spark(s,'impact',s.b.x,s.b.y);sound(s,'stone');
  return true;
}

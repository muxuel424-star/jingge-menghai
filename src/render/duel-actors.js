import { clamp } from '../sim/systems/duel-common.js';
import { actorTransform, duelHeights, smooth } from '../sim/systems/duel-pose.js';
export { bossPose } from '../sim/systems/duel-pose.js';
import { EXPEDITION } from '../data/expedition.js';
import { TUNING } from '../data/tuning.js';

export function defeatTime(g){
  const duration=g.exploration?EXPEDITION.bossDefeat:TUNING.run.defeat;
  return 4*clamp(1-g.boss.defeatTimer/duration,0,1);
}

// The single working surface is at atlas resolution. Only the lower clothing
// and the tips of the hair lag behind; the eyes and face keep their ink lines.
// Adjacent scan bands own complete source rows, so rotation cannot open seams.
function movingCloth(sheet,frame,s,state,clock) {
  const pad=Math.ceil(frame.w*.04)+2, width=frame.w+2*pad;
  if(sheet.width!==width||sheet.height!==frame.h){sheet.width=width;sheet.height=frame.h;}
  const c=sheet.getContext('2d');
  c.clearRect(0,0,width,frame.h);
  const phase=clock*(2.65+s.id*.12), step=Math.max(6,Math.round(frame.h/23));
  for(let sy=0;sy<frame.h;sy+=step) {
    const rows=Math.min(step,frame.h-sy),z=(sy+rows*.5)/frame.h;
    const hem=smooth((z-.43)/.57),tip=.15*(1-smooth(z/.18));
    const ripple=Math.sin(phase-z*4.7)+.22*Math.sin(phase*1.7-z*7);
    const offset=Math.round(frame.w*(hem+tip)*.013*state.drag*ripple);
    c.drawImage(frame.image,frame.x,frame.y+sy,frame.w,rows,pad+offset,sy,frame.w,rows);
  }
  return pad;
}

export class DuelActors {
  constructor(frames,effects=null) {
    this.frames=frames;
    this.effects=effects;
    this.sheet=document.createElement('canvas');
    this.last=null;
  }
  draw(c,s,x,y,opacity=1,clock=s.time,override,arenaScale=s.arenaScale??1) {
    const state=actorTransform(s,clock,override);
    const frame=this.frames[s.id][state.cel]??this.frames[s.id][state.baseCel];
    if(!this.last||this.last.frame!==frame||this.last.clock!==clock||this.last.drag!==state.drag) {
      this.pad=movingCloth(this.sheet,frame,s,state,clock);
      this.last={frame,clock,drag:state.drag};
    }
    const scale=frame.ratio?duelHeights[s.id]*frame.ratio/frame.h:duelHeights[s.id]/this.frames[s.id][0].h;
    const pivotX=frame.w*(frame.ax??.5),pivotY=frame.h*(frame.ay??.53);
    c.save();
    c.globalAlpha*=opacity;
    c.translate(x,y+state.lift/arenaScale);
    c.scale(s.b.dir/arenaScale,1/arenaScale);
    c.rotate(state.tilt);
    c.scale(scale*state.spread,scale/state.spread);
    c.imageSmoothingEnabled=true;
    c.imageSmoothingQuality='high';
    c.drawImage(this.sheet,-this.pad-pivotX,-pivotY);
    c.restore();
  }
}

import { clamp, eaves } from './duel-common.js';

const idle = 0, ready = 1, strike = 2;
// The atlas and its sampled contact discs share the same authored dimensions.
export const duelBodyScale = 1.3;
// Actor offsets authored in world pixels, expressed in the attack grid.
export const duelActorScale = s => duelBodyScale/(s.arenaScale??1);
export const duelHeights = [105, 106, 97, 105, 109].map(height => height * duelBodyScale);
export const smooth = n => { const t=clamp(n,0,1); return t*t*(3-2*t); };
const pose = (cel,tilt=0,width=1,lift=0,drag=1) => ({cel,tilt,width,lift,drag});

function runner(s,u) {
  if(s.step==='relayTell')return pose(ready,-.18*smooth(u),1+.08*u,4*u,1.4);
  if(s.step==='relayRun')return pose(strike,.12*Math.cos(Math.PI*u),1.09,-3,1.85);
  if(s.step==='surgeTell')return pose(ready,-.10-u*.13,.98,-7*smooth(u),1.3);
  if(s.step==='surgeWave')return pose(strike,.19*Math.exp(-4*u),1+.12*Math.exp(-5*u),5*Math.exp(-3*u),1.6);
  if(s.step==='aim') {
    const brace=smooth(u/.85);
    return pose(ready,-.13*brace,1+.075*brace,5*brace,1.35);
  }
  if(s.step==='run') {
    const launch=smooth(u/.10),brake=smooth((u-.78)/.22);
    return pose(strike,.13*launch-.19*brake,1+.095*launch-.11*brake,-5*Math.sin(Math.PI*u),1.9);
  }
  return pose(idle);
}
function potter(s,u) {
  if(s.step==='jarTell')return pose(ready,-.13*smooth(u),.98,-5*u);
  if(s.step==='jarBurst')return pose(strike,.19*Math.exp(-4*u),1.035,3,1.3);
  if(s.step==='glazeTell')return pose(ready,.10*smooth(u),.97,3*u);
  if(s.step==='glazeSweep')return pose(strike,-.15+.18*u,1.03,-4*Math.sin(Math.PI*u),1.35);
  if(s.step==='fanTell'||s.step==='kilnTell') {
    const gather=smooth(u);
    return pose(ready,-.12*gather,.99,-6*gather,1.12);
  }
  if(s.step==='rest'&&s.turn>0&&s.age<.42) {
    const follow=Math.exp(-s.age*8);
    return pose(strike,.15*follow,1+.07*follow,-4+4*smooth(s.age/.42),1.48);
  }
  return pose(idle);
}
function cat(s,u) {
  if(s.step==='loomTell')return pose(ready,-.13*smooth(u),.96,-4*u,1.25);
  if(s.step==='loomSweep')return pose(strike,.14*Math.sin(Math.PI*u),1.04,-3,1.5);
  if(s.step==='chimeTell')return pose(ready,-.16*smooth(u),1+.10*u,6*u);
  if(s.step==='chimeDive')return pose(strike,.26-.45*u,1+.12*Math.sin(Math.PI*u),-3,1.9);
  if(s.step==='silk') {
    const taut=smooth((u-.38)/.62);
    return pose(taut>.12?ready:idle,-.105*taut,1+.065*taut,5*taut,1.2);
  }
  if(s.step==='pounce') {
    const dy=2*(1-u)*(s.curve.y-eaves[s.real].y)+2*u*(s.aim.y-s.curve.y);
    return pose(strike,clamp(dy/800,-.23,.32),1+.12*Math.sin(u*Math.PI),-1,1.75);
  }
  if(s.step==='tailTell') return pose(ready,-.18*smooth(u),1+.04*u,3*u);
  if(s.step==='tail') return pose(strike,.25*Math.sin(Math.PI*u),1.08,0,1.7);
  return pose(idle);
}
function stoneSetter(s,u) {
  if(s.step==='ladderTell'||s.step==='koTell')return pose(ready,-.11*smooth(u),.98,-4*u);
  if(s.step==='ladderMarch')return pose(strike,.12*Math.abs(Math.sin(4*Math.PI*u)),1.035,2,1);
  if(s.step==='koPulse')return pose(strike,.11*Math.cos(2*Math.PI*u),1.03,1,1.3);
  if(s.step==='trace') return pose(ready,-.08*smooth(u),.975,-3*smooth(u),.85);
  if(s.step==='drop') {
    const cast=smooth(u/.27),follow=1-smooth((u-.52)/.48);
    return pose(strike,.14*cast*follow,1+.05*follow,4*cast,.9);
  }
  return pose(idle);
}
function musician(s) {
  if(s.step!=='music') return pose(idle);
  if(s.harpMove){
    const wave=Math.sin(s.meter*Math.PI);
    if(['tell','listen'].includes(s.harpMove.stage))return pose(ready,-.09+wave*.035,.98,-3+wave,1.15);
    return pose(strike,.10+.055*wave,1.025,-2*wave,1.5);
  }
  const beat=s.meter%1;
  if(beat<.34) {
    const recoil=1-smooth(beat/.34);
    return pose(strike,.11*recoil,1+.037*recoil,2*recoil,1.3);
  }
  if(beat>.54) {
    const up=smooth((beat-.54)/.46);
    return pose(ready,-.09*up,1-.025*up,-4*up);
  }
  return pose(idle);
}
const choreography=[runner,potter,cat,stoneSetter,musician];
export function bossPose(s) {
  if(s.step==='open') {
    const impact=Math.exp(-s.age*6);
    return pose(idle,-.26*impact-.055,1-impact*.045,3*impact,1.25);
  }
  return choreography[s.id](s,clamp(s.age/s.span,0,1));
}

// The atlas drawing and its contact discs use exactly the same pose, pivot and clock.
export function actorTransform(s,clock=s.time,override) {
  const state=bossPose(s),beat=s.score?.beat;
  const cel=override??(s.b.flash>0||s.step==='open'&&s.age<.55?4:beat==='charge'?3:state.cel);
  const breath=Math.sin(clock*(2.35+s.id*.19));
  const punch=beat==='strike'?.15*Math.exp(-Math.max(0,s.time-s.score.start)*16):0;
  return {cel,baseCel:state.cel,drag:state.drag,lift:state.lift+breath*1.65,tilt:state.tilt+breath*.016,
    spread:state.width+.007*breath+punch};
}

import { duelGuide, extraMoveName } from './duel-moves.js';

export const BEAT=Object.freeze({tell:0,charge:1,strike:2,settle:3});
const names=['tell','charge','strike','settle'];
const primary=[
  ['折返冲钟','假起跑','跑道回浪'],['青花分锋','翻釉回刃','开窑落瓷'],
  ['檐下牵丝','三影回扫','残丝绊索'],['借子提链','横向气墙','纵横封盘'],['鲸弦领奏','三弦轮唱','暗殿重音']
];
const signatures=['钟','瓷','丝','棋','弦'];
const motifs=[
  [207,522,831],[483,1120,1512],[370,554,785],[119,238,351],[294,370,494]
];
const voices=['sine','sine','triangle','triangle','sine'];
// Frequency, envelope and timbre are shared with the offline exercise.
export function beatSound(cue){
  if(!cue.startsWith('score.'))return null;
  const [,idText,part]=cue.split('.'), id=Number(idText),notes=motifs[id];
  if(!notes)return null;
  const line=(frequency,end,duration,volume,delay=0,wave=voices[id],attack=.006)=>
    ({frequency,end,duration,volume,delay,wave,attack,wet:.42});
  switch(part){
    case 'tell':return [line(notes[1],notes[1],.19,.058),line(notes[2],notes[2],.12,.024,.07)];
    case 'charge':return [line(notes[0]*.46,notes[0]*.78,.28,.069,0,'triangle',.15)];
    case 'strike':return [line(notes[0]*1.3,notes[0]*.45,.18,.09),line(notes[2],notes[1],.24,.04,.028)];
    case 'settle':return [line(notes[1],notes[1]*.98,.48,.037),line(notes[0],notes[0],.61,.025,.075)];
    default:return null;
  }
}
const clamp=n=>Math.max(0,Math.min(1,n));
const winding=step=>step.endsWith('Tell')||['aim','trace','silk'].includes(step);

// Phrasing follows the existing lock and collision clocks. A launched fan
// lives in "rest", a Go strike lands at the end of "drop", and each harp beat
// attacks on its downbeat. Treating those names uniformly would mistime hits.
export function updateBeats(s,dt){
  const d=s.score??={beat:'settle',start:s.time,key:'',phaseLeft:0,bellAt:-20,fallAt:-20,
    plucks:[-20,-20,-20],broken:0,phaseAt:-20};
  d.phaseLeft=Math.max(0,d.phaseLeft-dt);
  let name=s.step,part=3,u=1,remaining=0,active=true;
  const m=s.harpMove;
  if(m){
    name=m.kind;
    const listening=m.stage==='listen'||m.stage==='tell';
    const wind=m.kind==='gliss'?m.windup:3.25;
    if(listening||m.age<wind){u=clamp(m.age/wind);part=u<.545?0:1;remaining=(wind-m.age)*s.period;}
    else{u=clamp(m.kind==='gliss'?m.progress:(m.age-wind)/2.5);part=u<.223?2:3;}
  }else if(s.step==='music'){
    name='music'+Math.floor(s.meter+.55);
    u=(s.meter+.55)%1;
    part=u<.30?0:u<.55?1:u<.65?2:3;remaining=part<2?(.55-u)*s.period:0;
  }else if(winding(s.step)){
    u=clamp(s.age/s.span);part=u<.545?0:1;remaining=Math.max(0,s.span-s.age);
  }else if(s.step==='drop'){
    // The stone is still sailing down until contact.
    u=clamp(s.age/s.span);part=1;remaining=Math.max(0,s.span-s.age);
  }else if(s.step==='rest'||s.step==='open'){
    const impact=s.sounds.includes('slice')&&s.id===1||s.sounds.includes('stone')&&s.id===3;
    if(impact)d.fallAt=s.time;
    if(s.time-d.fallAt<.13){name='impact';part=2;u=clamp((s.time-d.fallAt)/.13);}
    else{u=clamp(s.age/Math.max(.24,s.span));active=s.round>0||s.step==='open';}
  }else{
    u=clamp(s.age/s.span);part=u<.223?2:3;
  }
  if(s.sounds.includes('counter0')&&s.ringCool>=7.9)d.bellAt=s.time;
  if(s.id===4&&s.sounds.some(n=>n==='note'+s.activeString))d.plucks[s.activeString]=s.time;
  if(s.id===1)for(let i=0;i<s.plateHp.length;i++){
    if(s.plateHp[i]===0&&!(d.broken&(1<<i))){
      d.broken|=1<<i;
      s.fx.push({kind:'chips',x:92+i*42,y:498,t:0,life:.66,color:'#b4d9ff'});
    }
  }
  const next=names[part];
  if(active&&(next!==d.beat||(next==='tell'&&name!==d.key))){
    d.start=s.time;s.sounds.push('score.'+s.id+'.'+next);
  }
  d.beat=next;d.key=name;d.progress=u;d.remaining=remaining;
}

export function phaseCut(s){
  s.score.phaseAt=s.time;s.score.phaseLeft=1.2;
  s.score.phasePose={x:s.b.x,y:s.b.y,dir:s.b.dir};
}
export function bossBar(s){
  const slot=s.id===4?(s.harpMove?.kind==='gliss'?1:s.harpMove?2:0):Math.max(0,s.lastMove);
  const detail=originalMoves[s.step]||(s.id===0&&s.extra?'假起跑':s.id===4&&s.dark?'暗殿重音':null);
  const name=s.step==='open'?'失衡':slot?extraMoveName(s.id,slot):detail||primary[s.id][0];
  const progress=s.score?.progress??0;
  return {name,guide:s.tipT>0?s.tip:duelGuide(s),progress,remaining:s.score?.remaining??0,
    beat:s.score?.beat??'settle',phaseLabel:signatures[s.id]+' · '+primary[s.id][s.phase-1],phaseRemaining:s.score?.phaseLeft??0};
}
const originalMoves={kilnTell:'开窑落瓷',pounce:'屋脊影扑',tailTell:'回身扫尾',tail:'回身扫尾',drop:'白子坠落'};

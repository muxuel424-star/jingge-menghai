import { W, H, nearProp, clamp, dist, lerp, hurt, wound, say, sound, spark } from './duel-common.js';

const phraseBeats=16;
const tunePegs=[[170,472,794],[230,566,835],[139,421,737]];
const noteColors=['#8ae6db','#ffcc7e','#e6b7ff'];

// Solo phrases replace the travelling wall. The underlying playable melody never stops.
export function harpSoloBeat(meter) {
  const beat=meter%phraseBeats;
  return (beat>=2&&beat<6)||(beat>=9&&beat<15);
}

export function glissY(move,x) {
  const {progress,descending}=move;
  const origin=descending?-10:H+10, end=descending?H+10:-10;
  return lerp(origin,end,progress)+Math.sin(x*.012+progress*4)*10*Math.sin(Math.PI*progress);
}

function counter(s,x,y,tip) {
  spark(s,'chord',x,y,'#b6fff2');
  spark(s,'break',s.b.x,s.b.y);
  sound(s,'counter4');
  say(s,tip);
  s.counter++;
  wound(s,8);
  s.b.weak=Math.max(s.b.weak,1.25);
  s.harpMove=null;
}

function startGliss(s,cycle) {
  const descending=(cycle+s.phase)%2===1;
  const pegs=tunePegs[(cycle+(s.p.x>W/2?1:0))%tunePegs.length];
  s.harpMove={kind:'gliss',stage:'tell',descending,pegs,progress:0,
    gap:60-(s.phase-1)*5,windup:1.25,release:2.25-(s.phase-1)*.17};
  say(s,descending?'滑弦向下，穿缺口或贴弦结咬断':'滑弦向上，穿缺口或贴弦结咬断');
  sound(s,'note2');
}

function playGliss(s,age,bite) {
  const m=s.harpMove;
  m.age=age;
  if(age<m.windup)return;
  if(m.stage==='tell'){m.stage='sweep';sound(s,'note0');}
  m.progress=clamp((age-m.windup)/m.release,0,1);
  if(m.progress>=1){s.harpMove=null;return;}
  const radius=Math.abs(s.p.y-glissY(m,s.p.x));
  const peg=m.pegs.find(x=>Math.abs(x-s.p.x)<m.gap);
  if(peg!==undefined){
    if(bite&&nearProp(s,{x:peg,y:glissY(m,peg)},48)){
      s.biteSpent=true;
      counter(s,peg,glissY(m,peg),'弦结松脱，反震击中了守灯人');
    }
  }else if(radius<18)hurt(s,16);
}

function startReprise(s) {
  // A fixed resonator stays where the player first saw it for the entire phrase.
  // Pick the one on this side of the room so it can be reached before the last recording.
  const socket={x:s.p.x<W/2?308:654,y:s.p.y<276?173:362};
  const recordAt=s.phase===1?[.95,2.10]:[.9,1.75,2.60];
  s.harpMove={kind:'reprise',stage:'listen',socket,recordAt,notes:[],radius:57+4*s.phase};
  say(s,'留声叉正在记位；留下音印后游开，也可引它击中叉尖');
  sound(s,'note1');
}

function playReprise(s,age) {
  const m=s.harpMove;
  m.age=age;
  const count=m.notes.length;
  if(count<m.recordAt.length&&age>=m.recordAt[count]){
    m.notes.push({x:s.p.x,y:s.p.y,at:3.25+count*.91,color:noteColors[count],fired:false});
    sound(s,'note'+count);
    spark(s,'glint',s.p.x,s.p.y,noteColors[count]);
  }
  if(age>=3){m.stage='replay';}
  for(const [index,n] of m.notes.entries()){
    if(n.fired||age<n.at)continue;
    n.fired=true;
    sound(s,'note'+((index+1)%3));
    spark(s,'wave',n.x,n.y,n.color);
    if(dist(s.p,n)<m.radius)hurt(s,15);
    if(dist(n,m.socket)<m.radius+8){
      counter(s,m.socket.x,m.socket.y,'留声印撞响共鸣叉，守灯人失拍');
      return;
    }
  }
  if(m.notes.length&&age>m.notes.at(-1).at+.42&&m.stage==='replay')s.harpMove=null;
}

export function tickHarp(s,dt,{bite=false}={}) {
  const beat=s.meter%phraseBeats,cycle=Math.floor(s.meter/phraseBeats);
  if(!harpSoloBeat(s.meter)){s.harpMove=null;return;}
  const which=beat<6?'gliss':'reprise',start=which==='gliss'?2:9,phrase=cycle*phraseBeats+start;
  if(s.harpPhrase!==phrase){
    s.harpPhrase=phrase;
    if(which==='gliss')startGliss(s,cycle);
    else startReprise(s);
  }
  if(!s.harpMove)return;
  if(which==='gliss')playGliss(s,beat-start,bite);
  else playReprise(s,beat-start);
}

import {chargingContact,chargeStopped} from './duel-contact.js';
import {duelActorScale} from './duel-pose.js';
import {W,H,nearProp,nearCord,firstCover,barrierEdge,contactTime,insideStage,fieldHalfWidth,stoneImpactRadius,clamp,dist,lerp,segment,bell,bells,plates,eaves,strings,grid,tile,COLS,ROWS,stage,say,sound,spark,hurt,wound,opening} from './duel-common.js';
import {startRunnerPotter,tickRunnerPotter} from './duel-runner-potter.js';
import {startCatGo,tickCatGo} from './duel-cat-go.js';
import {tickHarp,harpSoloBeat} from './duel-harp.js';
import {updateBeats,phaseCut} from '../../data/duel-beats.js';
export {W,H,clamp,dist,lerp,segment,bell,bells,plates,eaves,strings,grid,tile} from './duel-common.js';
const accents=['#ffd476','#94dfff','#e2a4ff','#ffe3a6','#ffe8a0'];
export const tailReach=s=>110*duelActorScale(s);
export function fanOrigin(s){
  const b=s.b,scale=duelActorScale(s);
  return {x:b.x+b.dir*24*scale,y:b.y-4*scale};
}
export function createDuel(id){
  return {
    id,phase:1,time:0,p:{x:0,y:0},b:{x:id===4?731:787,y:280,dir:-1,weak:0,flash:0},
    step:'rest',age:0,span:.9,turn:0,shots:[],fields:[],fx:[],sounds:[],counter:0,tip:'',tipT:0,accent:accents[id],
    plateHp:[3,3,3],bellsLit:[],bellTimer:0,cycle:0,beat:0,scoreBeat:-1,lastBeat:-1,
    activeString:0,nextString:1,meter:0,ringCool:0,phrase:[],phraseSize:2,
    hurt:0,counterDamage:0,pendingSong:false,lastBite:-1,
    lastMove:-1,round:0,lastPlayed:[-1,-1,-1],motion:0
  };
}
function grok(s,dt){
  const b=s.b,p=s.p;
  if(s.step==='rest'&&s.age>=s.span){
    s.runFrom=b.x>W/2?888:72;b.x=s.runFrom;b.dir=s.runFrom>W/2?-1:1;s.lane=p.y;
    s.extra=s.phase>1&&s.turn%3===1;s.turn++;stage(s,'aim',s.extra?1.3:1.04);sound(s,'whistle');
  }else if(s.step==='aim'){
    if(s.age<s.span-.43&&(!s.extra||s.age<.25||s.age>.57))s.lane=clamp(p.y,36,H-32);
    b.y=lerp(b.y,s.lane,1-Math.exp(-dt*15));
    if(s.age>=s.span){b.y=s.lane;s.startX=b.x;stage(s,'run',[.96,.81,.69][s.phase-1]);sound(s,'rush')}
  }else if(s.step==='run'){
    const old={x:b.x,y:b.y};b.x=lerp(s.startX,W-s.startX,clamp(s.age/s.span,0,1));
    if(chargeStopped(s,old))return;
    if(s.ringCool<=0&&segment(bell,old,b)<48){b.x=bell.x;b.y=bell.y+18;s.ringCool=8;opening(s,'撞钟失衡，贴近咬击',12,2.35);return}
    if(chargingContact(s,old))hurt(s,20);
    if(s.age>=s.span){
      if(s.phase===3)s.fields.push({kind:'wake',y:s.lane,age:0,tell:.68,life:1.12,damage:12});
      stage(s,'rest',s.turn%3===0?1.35:.32);
    }
  }
}
function shard(s,x,y,angle,speed,opts={}){s.shots.push({kind:'shard',x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,age:0,life:opts.returns?4.2:3.4,...opts})}
function qwen(s,dt){
  const b=s.b,p=s.p;b.x=480+Math.sin(s.time*.58)*90;b.y=261+Math.sin(s.time*.93)*23;b.dir=p.x>b.x?1:-1;
  if(s.step==='rest'&&s.age>=s.span){
    s.rain=s.phase===3&&s.turn%3===2;s.turn++;
    const hand=fanOrigin(s);s.angle=Math.atan2(p.y-hand.y,p.x-hand.x);
    stage(s,s.rain?'kilnTell':'fanTell',s.rain?1.12:.85);sound(s,'ceramic');
  }else if((s.step==='fanTell'||s.step==='kilnTell')&&s.age>=s.span){
    if(s.rain){for(let j=0;j<14;j++){const x=30+j*69;shard(s,x,-8-(j%3)*20,Math.PI/2,248,{rain:true})}}
    else {
      const hand=fanOrigin(s);
      for(const a of [-.76,-.48,-.24,.24,.48,.76])shard(s,hand.x,hand.y,s.angle+a,235,{returns:s.phase>=2});
    }
    sound(s,'slice');stage(s,'rest',s.rain?2.6:1.65);
  }
}
function porcelainHits(s,dt){
  for(const q of s.shots){q.age+=dt;
    if(q.returns&&!q.turned&&q.age>=1.2){q.turned=true;q.vx*=-1;q.vy*=-1;spark(s,'glint',q.x,q.y,'#bceeff')}
    const x=q.x,y=q.y;
    q.x+=q.vx*dt;q.y+=q.vy*dt;
    const player=s.p, hit=contactTime(x-player.prevX,y-player.prevY,q.x-player.x,q.y-player.y,8+(player.r??14.5)*.72);
    let shield=-1,shieldAt=Infinity;
    plates.forEach((c,j)=>{
      if(!s.plateHp[j])return;
      const t=contactTime(x-c.x,y-c.y,q.x-c.x,q.y-c.y,c.rx,c.ry);
      if(t<shieldAt){shield=j;shieldAt=t;}
    });
    const first=Math.min(hit,shieldAt,1),endX=lerp(x,q.x,first),endY=lerp(y,q.y,first);
    const wall=firstCover(s,x,y,endX,endY,3);
    if(Number.isFinite(wall)){
      q.dead=true;spark(s,'chips',lerp(x,endX,wall),lerp(y,endY,wall),'#dceeff');sound(s,'chip');
    }else if(shield>=0&&shieldAt<=hit){
      s.plateHp[shield]--;q.dead=true;spark(s,'chips',lerp(x,q.x,shieldAt),lerp(y,q.y,shieldAt),'#dceeff');sound(s,'chip');
    }else if(Number.isFinite(hit)){q.dead=true;hurt(s,13)}
    if(q.x< -20||q.x>W+20||q.y>H+22)q.dead=true;
  }
  s.shots=s.shots.filter(q=>!q.dead&&q.age<q.life);
}
function ringPorcelain(s){
  const n=bells.findIndex(c=>nearProp(s,c,54));
  if(n<0||s.ringCool>0||s.bellsLit.includes(n))return false;
  s.bellsLit.push(n);s.bellTimer=5;spark(s,'wave',bells[n].x,bells[n].y);sound(s,'ceramic');
  if(s.bellsLit.length===2){s.bellsLit=[];s.bellTimer=0;s.ringCool=7;s.plateHp=[3,3,3];opening(s,'双铃共鸣，残瓷重新合拢',12,2)}
  else say(s,'一只已响，五秒内咬另一只瓷铃');
  return true;
}
function catAnchor(s){return eaves[s.real]}
function gemini(s){
  if(s.step==='rest'&&s.age>=s.span){
    s.real=(s.turn*2+1)%3;s.turn++;s.b.x=catAnchor(s).x;s.b.y=catAnchor(s).y;
    s.copies=s.phase===1?[s.real,(s.real+1)%3]:[0,1,2];
    s.anchor={x:s.b.x<470?s.b.x+139:s.b.x-140,y:s.b.y>300?s.b.y-82:s.b.y+94};
    s.aim={x:clamp(s.p.x,46,W-46),y:clamp(s.p.y,38,H-38)};s.b.dir=s.aim.x>s.b.x?1:-1;
    stage(s,'silk',s.phase===1?3.25:s.phase===2?2.85:2.5);sound(s,'glass');
  }else if(s.step==='silk'&&s.age>=s.span){
    const a=catAnchor(s);s.curve={x:(a.x+s.aim.x)/2,y:clamp(Math.min(a.y,s.aim.y)-89,20,H-20)};
    if(s.phase===3)s.fields.push({kind:'silk',a:{...a},b:{...s.anchor},age:0,tell:.62,life:2.6,damage:13});
    stage(s,'pounce',.59);sound(s,'slice');
  }else if(s.step==='pounce'){
    const a=catAnchor(s),u=clamp(s.age/s.span,0,1),v=1-u,old={x:s.b.x,y:s.b.y};
    s.b.x=v*v*a.x+2*u*v*s.curve.x+u*u*s.aim.x;s.b.y=v*v*a.y+2*u*v*s.curve.y+u*u*s.aim.y;
    if(chargeStopped(s,old))return;
    if(chargingContact(s,old))hurt(s,20);
    if(u>=1){s.b.dir=s.aim.x>a.x?1:-1;stage(s,'tailTell',.65);sound(s,'glass')}
  }else if(s.step==='tailTell'&&s.age>=s.span){stage(s,'tail',.44);sound(s,'slice')}
  else if(s.step==='tail'){
    if(nearProp(s,s.b,tailReach(s))&&(s.p.x-s.b.x)*s.b.dir>=-8/(s.arenaScale??1))hurt(s,16);
    if(s.age>=s.span)stage(s,'rest',.82);
  }
}
const cellId=(c,r)=>r*COLS+c;
function stoneGroup(s){
  const col=2+(s.turn*2)%4,row=1+s.turn%3;
  const coords=[[col,row],[col+1,row]];if(s.phase===3)coords.push([col+1,row===3?row-1:row+1]);
  const ids=new Set(coords.map(([c,r])=>cellId(c,r))),adj=new Map();
  for(const [c,r] of coords)for(const [dc,dr] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const x=c+dc,y=r+dr,id=cellId(x,y);if(x>=0&&x<COLS&&y>=0&&y<ROWS&&!ids.has(id))adj.set(id,grid(x,y));
  }
  const liberties=[...adj.values()];s.liberty=liberties.splice(s.turn%liberties.length,1)[0];
  s.black=coords.map(([c,r])=>grid(c,r));s.white=liberties;
}
function zhipu(s){
  if(s.step==='rest'&&s.age>=s.span){
    stoneGroup(s);s.b.x=s.liberty.x>470?248:734;s.b.y=210;s.b.dir=s.liberty.x>s.b.x?1:-1;
    s.turn++;stage(s,'trace',s.phase===1?3.1:s.phase===2?2.65:2.4);sound(s,'stone');
  }else if(s.step==='trace'){
    const at=tile(s.p);s.target=grid(at.col,at.row);
    if(s.age>=s.span){s.drop={...s.target};stage(s,'drop',.95);sound(s,'tock')}
  }else if(s.step==='drop'&&s.age>=s.span){
    spark(s,'impact',s.drop.x,s.drop.y);sound(s,'stone');
    if(dist(s.p,s.drop)<=stoneImpactRadius)hurt(s,19);
    if(dist(s.drop,s.liberty)<2){
      for(const c of s.black)spark(s,'ink',c.x,c.y);
      opening(s,'提子！借来的白子封住了最后一气',17,2.05);return;
    }
    if(s.phase>=2)s.fields.push({kind:'row',y:s.drop.y,age:0,tell:.65,life:1.03,damage:16});
    if(s.phase===3)s.fields.push({kind:'col',x:s.drop.x,age:0,tell:1.14,life:1.48,damage:16});
    stage(s,'rest',1.18);
  }
}
const melody=[0,1,2,1,0,2];
function barString(bar,phase){return phase===1?[0,1][bar%2]:melody[bar%melody.length]}
function claude(s,dt){
  s.step='music';s.period=[1.14,1.03,.94][s.phase-1];s.meter+=dt/s.period;
  const solo=harpSoloBeat(s.meter);
  if(solo&&s.shots.length)s.shots.length=0;
  const beat=Math.floor(s.meter),bar=Math.floor(beat/2);s.beat=beat;s.activeString=barString(bar,s.phase);s.nextString=barString(bar+1,s.phase);
  s.b.x=725+Math.sin(s.time*.60)*64;s.b.y=276+Math.sin(s.time*.81)*90;
  if(beat!==s.lastBeat){
    s.lastBeat=beat;sound(s,'note'+s.activeString);
    if(!solo&&beat>0&&beat%2===0){const y=strings[s.activeString];s.shots.push({kind:'echo',x:W+10,gap:y,age:0,speed:240+s.phase*24})}
  }
  for(const wave of s.shots){
    const start=wave.x-s.p.prevX;
    wave.age+=dt;wave.x-=wave.speed*dt;
    const end=wave.x-s.p.x,u=clamp(start/(start-end||1),0,1);
    const y=lerp(s.p.prevY,s.p.y,u),x=lerp(s.p.prevX,s.p.x,u);
    if(Math.abs(lerp(start,end,u))<=14&&Math.abs(y-wave.gap)>57&&x>=barrierEdge(s,y,-1))hurt(s,12);
  }
  s.shots=s.shots.filter(a=>a.x> -40);
  s.dark=!solo&&s.phase===3&&bar%3===2;s.lampY=strings[s.activeString]+Math.sin(s.meter*Math.PI)*12;
  if(s.dark&&s.meter%1>.78&&s.meter%1<.90&&Math.abs(s.p.y-s.lampY)>76)hurt(s,12);
}
function sing(s){
  spark(s,'wave',s.p.x,s.p.y,'#acfff2');sound(s,'song');
  if(s.id===4&&s.step==='music'){
    const n=Math.round(s.meter),lane=barString(Math.floor(n/2),s.phase);
    if(Math.abs(n-s.meter)*s.period<=.23&&Math.abs(s.p.y-strings[lane])<47&&n!==s.scoreBeat){
      s.scoreBeat=n;
      const fresh=s.phase===1||!s.phrase.includes(lane);
      if(fresh)s.phrase.push(lane);
      s.phraseSize=s.phase===3?3:2;spark(s,'chord',s.p.x,strings[lane]);sound(s,'note'+lane);
      if(s.phrase.length>=s.phraseSize){
        s.phrase=[];s.counter++;s.shots=[];wound(s,15);s.b.weak=1.0;sound(s,'counter4');say(s,'和弦完成，声墙消散');
      }else{say(s,fresh?'已接住一音，准备下一拍':'这根弦已有回音，等换弦')}
    }else say(s,'靠近将响的弦，让两道拍圈重合');
  }else if(s.id===2&&s.step==='silk'){s.reveal=.9;say(s,'鲸歌照亮了牵住真身的线')}
}
function biteProp(s){
  const p=s.p;
  if(s.id===1&&s.step!=='open'&&ringPorcelain(s))return true;
  if(s.id===2&&s.step==='silk'&&nearCord(s,catAnchor(s),s.anchor,44)){
    spark(s,'snip',p.x,p.y);opening(s,'牵线断裂，真身跌出屋檐',13,2.1);return true;
  }
  if(s.id===2&&s.phase>=2&&s.step==='silk'&&s.copies.some(n=>n!==s.real&&nearProp(s,eaves[n],49))){
    s.age=Math.max(s.age,s.span-.75);spark(s,'chips',p.x,p.y,'#ce9ae7');say(s,'咬中了假身，注意真身的扑击弧线');return true;
  }
  if(s.id===3&&s.step==='drop'&&s.span-s.age<=.25&&nearProp(s,{x:480,y:160},57)){
    stage(s,'rest',1.0);s.fields=[];spark(s,'impact',480,160);sound(s,'counter3');say(s,'铜钟截拍，白子停落一手');return true;
  }
  for(const f of s.fields)if(f.kind==='silk'&&nearCord(s,f.a,f.b,38)){f.life=0;spark(s,'snip',p.x,p.y);return true;}
}
// Position and recent swimming speed break ties. Four turns without a move
// override that preference so camping one corner cannot suppress a mechanic.
function chooseMove(s){
  let slot=0;
  if(s.round>0){
    const near=dist(s.p,s.b)<285;
    const byCover=s.id===1&&plates.some((p,i)=>s.plateHp[i]>0&&dist(s.p,p)<125);
    const preferFirst=[!near,s.motion<85&&!byCover,!near,near][s.id];
    const preferred=preferFirst?1:2;
    let best=-Infinity;
    for(let i=0;i<3;i++){
      if(i===s.lastMove)continue;
      const age=s.round-s.lastPlayed[i];
      const score=(s.lastPlayed[i]<0?20:0)+(age>=4?10:0)+age+(i===preferred?1.55:0);
      if(score>best){best=score;slot=i;}
    }
  }
  s.lastPlayed[slot]=s.round++;s.lastMove=slot;
  if(slot){
    if(s.id===1)s.shots.length=0;
    if(s.id<2)startRunnerPotter(s,slot);else startCatGo(s,slot);
  }
}
// Coordinates in the painted rooms are expressed on a 960 by 540 canvas.
// Movement, collision, progression and damage are owned by the expedition.
export function tickDuel(s,dt,{player,phase,bite,biteId,sing:singNow,stunned,cover}){
  s.hurt=0;s.counterDamage=0;s.sounds.length=0;
  if(s.cover!==cover){s.cover=cover;s.rayEdges=null;}
  const changed=phase!==s.phase;
  const speed=s.time>0&&dt>0?dist(s.p,player)/dt:0;
  s.motion+=(speed-s.motion)*(1-Math.exp(-3*dt));
  const px=player.prevX??s.p.x,py=player.prevY??s.p.y;
  const continuous=s.time>0&&Math.hypot(player.x-px,player.y-py)<=80;
  s.p.prevX=continuous?px:player.x;s.p.prevY=continuous?py:player.y;
  s.p.x=player.x;s.p.y=player.y;
  if(player.r!=null)s.p.r=player.r;
  const biteNow=bite&&insideStage(s.p)&&(biteId==null||biteId!==s.lastBite);
  s.biteSpent=false;
  s.tipT=Math.max(0,s.tipT-dt);
  s.reveal=Math.max(0,(s.reveal||0)-dt);
  s.ringCool=Math.max(0,s.ringCool-dt);
  s.b.flash=Math.max(0,s.b.flash-dt);
  for(const fx of s.fx)fx.t+=dt;
  s.fx=s.fx.filter(fx=>fx.t<fx.life);
  if(phase!==s.phase){
    s.phase=phase;s.phrase=[];s.phraseSize=phase===3?3:2;
    if(phase===3&&s.id===1)s.turn=2;
    spark(s,'wave',s.b.x,s.b.y);
  }
  // The cathedral's beat continues through defensive skills. Its sound walls
  // are on the same clock as the visible moving rings.
  if(!stunned||s.id===4){
    s.time+=dt;s.age+=dt;s.b.weak=Math.max(0,s.b.weak-dt);
    if(s.bellTimer>0){s.bellTimer-=dt;if(s.bellTimer<=0)s.bellsLit=[]}
    if(s.id<4&&s.step==='rest'&&s.age>=s.span)chooseMove(s);
    const inputs={bite:biteNow,sing:singNow};
    if(s.step==='open'){if(s.age>=s.span)stage(s,'rest',.55)}
    else if(s.id<2){if(!tickRunnerPotter(s,dt,inputs)){if(s.id===0)grok(s,dt);else qwen(s,dt)}}
    else if(s.id<4){if(!tickCatGo(s,dt,inputs)){if(s.id===2)gemini(s);else zhipu(s)}}
    else {claude(s,dt);tickHarp(s,dt,inputs);}
    if(s.id===1)porcelainHits(s,dt);
    for(const f of s.fields){
      f.age+=dt;
      if(f.age<f.tell||f.age>=f.life)continue;
      const near=f.kind==='silk'?segment(s.p,f.a,f.b)<15:(f.kind==='col'?Math.abs(s.p.x-f.x):Math.abs(s.p.y-f.y))<=fieldHalfWidth(f.kind);
      if(near)hurt(s,f.damage);
    }
    s.fields=s.fields.filter(f=>f.age<f.life);
  }
  // Only a counter that actually connects spends this bite. An active jaw can
  // enter a bell or sever a moving knot several ticks after the button press.
  s.fitActor?.(s.b);
  if(biteNow&&(s.biteSpent||biteProp(s))&&biteId!=null)s.lastBite=biteId;
  if(singNow&&insideStage(s.p))sing(s);
  updateBeats(s,dt);
  if(changed)phaseCut(s);
  // The picture is briefly occluded on a phase cut; attacks and input keep
  // advancing but hidden contact cannot take health from the swimmer.
  if(s.score.phaseLeft>0)s.hurt=0;
}

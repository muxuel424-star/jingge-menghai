import { chargingContact, chargeStopped } from './duel-contact.js';
import { W,H,nearProp,clamp,dist,lerp,segment,grid,tile,stage,say,sound,spark,hurt,opening } from './duel-common.js';

// These clocks run in room coordinates. The renderer reads the same knots,
// footprints and expanding wavefronts that the collision checks use.
export function loomGate(s, progress) {
  const loom=s.loom, u=clamp(progress,0,1);
  return {
    x:lerp(loom.startX,W-loom.startX,u),
    y:lerp(loom.fromY,loom.toY,u*u*(3-2*u)),
    half:loom.half
  };
}

function startLoom(s) {
  const dir=s.p.x<W/2?-1:1;
  const fromY=clamp(s.p.y+(s.p.y>H/2?-42:42),105,H-105);
  s.loom={
    startX:dir===1?42:W-42,fromY,
    toY:clamp(fromY+(fromY>H/2?-1:1)*[0,72,126][s.phase-1],100,H-100),
    half:[58,52,47][s.phase-1],hit:false
  };
  s.b.x=s.loom.startX+36*dir;s.b.y=fromY-78;s.b.dir=dir;
  stage(s,'loomTell',1.32);say(s,'织潮梭 · 游过丝幕缺口，或咬断下沿活结');sound(s,'glass');
}

function tickLoom(s,dt,input) {
  const moving=s.step==='loomSweep';
  const u=moving?s.age/s.span:0, gate=loomGate(s,u), dir=s.loom.startX<W/2?1:-1;
  const knot={x:gate.x,y:gate.y+gate.half};
  if(input.bite&&nearProp(s,knot,44)) {
    spark(s,'snip',knot.x,knot.y);
    opening(s,'织梭脱线，紫猫被活结拽落',11,1.75,true);return;
  }
  if(!moving) {
    if(s.age>=s.span){stage(s,'loomSweep',[2.65,2.35,2.15][s.phase-1]);sound(s,'slice')}
    return;
  }
  const prev=loomGate(s,(s.age-dt)/s.span);
  const fraction=clamp((s.p.x-prev.x)/(gate.x-prev.x||1),0,1);
  const gapY=lerp(prev.y,gate.y,fraction);
  const withinSweep=s.p.x>=Math.min(prev.x,gate.x)-15&&s.p.x<=Math.max(prev.x,gate.x)+15;
  if(!s.loom.hit&&withinSweep&&Math.abs(s.p.y-gapY)>gate.half-9){
    s.loom.hit=true;hurt(s,15);
  }
  s.b.x=clamp(gate.x-29*dir,34,W-34);s.b.y=gate.y-82;
  if(s.age>=s.span)stage(s,'rest',.88);
}

const roofBells=[{x:440,y:94},{x:218,y:432},{x:426,y:466}];
function chimeDestination(start,aim) {
  const angle=Math.atan2(aim.y-start.y,aim.x-start.x);
  const dx=Math.cos(angle),dy=Math.sin(angle);
  // Extend the dive past the bait, stopping on its trajectory at the room edge.
  const edgeX=dx>.001?(W-32-start.x)/dx:dx<-.001?(32-start.x)/dx:Infinity;
  const edgeY=dy>.001?(H-33-start.y)/dy:dy<-.001?(33-start.y)/dy:Infinity;
  const length=Math.max(0,Math.min(dist(start,aim)+155,edgeX,edgeY));
  return {x:start.x+dx*length,y:start.y+dy*length};
}
function aimChime(s,followUp) {
  const chime=s.chime;
  chime.from={x:s.b.x,y:s.b.y};
  chime.end=chimeDestination(chime.from,s.p);
  chime.locked=false;chime.hit=false;
  s.b.dir=chime.end.x>=s.b.x?1:-1;
  stage(s,'chimeTell',followUp?1.15:1.7);
  say(s,followUp?'回身再扑 · 铃声停时向侧面游开':'追铃坠 · 绕到风铃背后，等扑线锁定再侧闪');sound(s,'glass');
}
function startChime(s) {
  s.chime={bells:roofBells,passes:s.phase===1?1:2};
  s.b.x=s.p.x<W/2?W-68:68;s.b.y=s.p.y>H/2?H-94:93;
  s.fitActor?.(s.b);
  aimChime(s,false);
}
function tickChime(s,dt) {
  const chime=s.chime;
  if(s.step==='chimeTell') {
    if(!chime.locked) {
      chime.end=chimeDestination(chime.from,s.p);
      s.b.dir=chime.end.x>=s.b.x?1:-1;
      if(s.span-s.age<=.72){chime.locked=true;sound(s,'tock')}
    }
    if(s.age>=s.span){stage(s,'chimeDive',s.phase===3?.59:.72);sound(s,'slice')}
    return;
  }
  const u=clamp(s.age/s.span,0,1),prev={x:s.b.x,y:s.b.y};
  s.b.x=lerp(chime.from.x,chime.end.x,u*u*(2-u));
  s.b.y=lerp(chime.from.y,chime.end.y,u*u*(2-u));
  if(chargeStopped(s,prev))return;
  const caught=chime.bells.find(b=>segment(b,prev,s.b)<30);
  if(caught) {
    s.b.x=caught.x;s.b.y=caught.y+14;spark(s,'wave',caught.x,caught.y,'#a9f5f2');
    opening(s,'风铃缠住猫爪，趁落地咬击',13,1.9);return;
  }
  if(!chime.hit&&chargingContact(s,prev)){chime.hit=true;hurt(s,15)}
  if(s.age>=s.span){
    chime.passes--;
    if(chime.passes>0)aimChime(s,true);
    else {s.b.weak=.75;stage(s,'rest',1)}
  }
}

function startLadder(s) {
  const cell=tile(s.p),steps=[5,6,7][s.phase-1],dx=cell.col<4?1:-1,dy=cell.row<2?1:-1;
  let col=clamp(cell.col,dx>0?0:Math.ceil((steps-1)/2),dx>0?8-Math.ceil((steps-1)/2):8);
  let row=clamp(cell.row,dy>0?0:Math.floor((steps-1)/2),dy>0?4-Math.floor((steps-1)/2):4);
  const cells=[grid(col,row)];
  for(let i=1;i<steps;i++){
    if(i%2)col+=dx;else row+=dy;
    cells.push(grid(col,row));
  }
  s.ladder={cells,beat:[.51,.46,.41][s.phase-1],struck:-1,hit:false};
  const end=cells.at(-1);
  s.b.x=clamp(end.x+dx*75,64,W-64);s.b.y=clamp(end.y-62,65,H-58);s.b.dir=-dx;
  stage(s,'ladderTell',1.31);say(s,'征子长梯 · 避开依次砸落的棋子，抢咬末端金色断点');sound(s,'stone');
}
function tickLadder(s,input) {
  const ladder=s.ladder,end=ladder.cells.at(-1),march=s.step==='ladderMarch';
  if(input.bite&&ladder.struck<ladder.cells.length-1&&nearProp(s,end,44)){
    spark(s,'ink',end.x,end.y);opening(s,'断梯！长链失去支撑',12,1.85,true);return;
  }
  if(!march) {
    if(s.age>=s.span){stage(s,'ladderMarch',ladder.cells.length*ladder.beat);sound(s,'tock')}
    return;
  }
  const current=Math.min(Math.floor(s.age/ladder.beat),ladder.cells.length-1);
  if(current!==ladder.struck) {
    const stone=ladder.cells[current];ladder.struck=current;
    spark(s,'ink',stone.x,stone.y);sound(s,'stone');
  }
  if(!ladder.hit&&s.age-current*ladder.beat<ladder.beat*.69&&dist(s.p,ladder.cells[current])<42){
    ladder.hit=true;hurt(s,16);
  }
  if(s.age>=s.span){s.b.weak=.65;stage(s,'rest',.88)}
}

function startKo(s) {
  const cell=tile(s.p),col=clamp(cell.col,1,7),row=clamp(cell.row,1,3);
  const first=grid(col,row),dx=col>4?-1:1;
  const second=grid(col+dx*2,row+(s.phase>=2?(row>=2?-1:1):0));
  // Capturing an eye parts its outgoing wave for the swim to the other eye.
  const launches=[0,[1.68,1.57,1.46][s.phase-1]];
  if(s.phase===3)launches.push(launches[1]*2);
  s.ko={eyes:[first,second],launches,speed:155+s.phase*9,life:1.67,fired:0,held:0,hits:[]};
  s.b.x=clamp((first.x+second.x)/2+dx*130,70,W-70);s.b.y=clamp(Math.min(first.y,second.y)-82,65,H-65);s.b.dir=-dx;
  stage(s,'koTell',1.55);say(s,'双劫回声 · 先站进黑眼，再赶到白眼接下一拍');sound(s,'tock');
}
export function koRadius(ko,age,i) {
  const elapsed=age-ko.launches[i];
  return elapsed<0||elapsed>ko.life?null:32+ko.speed*elapsed;
}
function tickKo(s,dt) {
  const ko=s.ko;
  if(s.step==='koTell') {
    if(s.age<s.span)return;
    stage(s,'koPulse',ko.launches.at(-1)+ko.life);
  }
  for(let i=0;i<ko.launches.length;i++){
    const eye=ko.eyes[i%2],radius=koRadius(ko,s.age,i);
    if(radius===null)continue;
    if(i>=ko.fired) {
      ko.fired=i+1;sound(s,'stone');spark(s,'ink',eye.x,eye.y);
      if(ko.held===i&&i<2&&dist(s.p,eye)<37){
        ko.held++;ko.hits[i]=true;spark(s,'glint',eye.x,eye.y,'#ffe9a6');
        if(ko.held===2){opening(s,'双眼相连，劫阵瓦解',14,1.95);return}
        say(s,'黑眼已守住，白眼亮起时游入中心');sound(s,'glass');
      }
    }
    const distance=dist(s.p,eye),previous=koRadius(ko,s.age-dt,i)??radius;
    if(!ko.hits[i]&&distance>36&&distance>=previous-9&&distance<=radius+9){
      ko.hits[i]=true;hurt(s,12);
    }
  }
  if(s.age>=s.span){s.b.weak=.65;stage(s,'rest',.82)}
}

export function startCatGo(s,slot) {
  if(slot!==1&&slot!==2)return false;
  if(s.id===2) {if(slot===1)startLoom(s);else startChime(s)}
  else if(s.id===3){if(slot===1)startLadder(s);else startKo(s)}
  else return false;
  return true;
}
export function tickCatGo(s,dt,input={}) {
  switch(s.step){
    case 'loomTell':case 'loomSweep':tickLoom(s,dt,input);return true;
    case 'chimeTell':case 'chimeDive':tickChime(s,dt);return true;
    case 'ladderTell':case 'ladderMarch':tickLadder(s,input);return true;
    case 'koTell':case 'koPulse':tickKo(s,dt);return true;
    default:return false;
  }
}

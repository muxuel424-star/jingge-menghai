const W=960,H=540;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const lerp=(a,b,u)=>a+(b-a)*u;
function createFight(id,phase=1){
  const sim=new PracticeDuel.Expedition().start();
  sim.loadSea(id);sim.enterBoss();sim.diveTimer=0;sim.transit=null;
  const boss=sim.boss,duel=boss.duel;
  duel.zoneIndex=phase-1;duel.phase=boss.phase=phase;
  boss.timer=PracticeDuel.TUNING.boss.intro;boss.recovery=0;
  boss.hp=boss.maxHp*[1,.65,.32][phase-1];duel.phraseSize=phase===3?3:2;
  if(id===1&&phase===3)duel.turn=2;
  const zone=PracticeDuel.duelFrame(sim.scene,duel);
  const start=phase===1?sim.scene.spawn:PracticeDuel.duelToWorld(zone,175,269);
  sim.place(start);
  Object.assign(duel.p,PracticeDuel.worldToDuel(zone,sim.player.x,sim.player.y));
  Object.assign(boss,PracticeDuel.duelToWorld(zone,duel.b.x,duel.b.y));
  boss.prevX=boss.x;boss.prevY=boss.y;sim.blockHeld=false;
  const camera=new PracticeDuel.Camera();camera.step(sim,0,{shake:0});
  const fight={id,sim,camera,duel,state:'play',sounds:[],lossT:0};
  sim.bus.on('duel.cue',e=>fight.sounds.push(e.cue));
  sim.bus.on('bite',e=>{if(!e.hit)fight.sounds.push('bite');});
  sim.bus.on('bite.impact',()=>fight.sounds.push('chomp'));
  sim.bus.on('hurt',()=>fight.sounds.push('hurt'));
  sim.bus.on('boss.phase',()=>fight.sounds.push('phase'));
  sim.bus.on('boss.down',()=>fight.sounds.push('win'));
  return fight;
}
function tick(fight,dt,input){
  const sim=fight.sim;
  fight.sounds.length=0;
  if(input.interact&&sim.doorTarget?.kind==='retreat'){fight.state='retreated';return;}
  sim.step(dt,input);
  fight.camera.step(sim,dt,{shake:1},matchMedia('(prefers-reduced-motion: reduce)').matches);
  if(sim.boss.down)fight.state='won';
  else if(sim.deathScene||sim.ended)fight.state='lost';
}
const designs=[
 {room:'沉水校场',boss:'Grok 前辈',verb:'诱导冲锋',icon:'铃',accent:'#f4d185',
  hook:'站到校钟同一高度，等跑道预警变成实线，再向上或向下闪开。她会替你撞响那口钟。',
  stages:['直线冲刺在最后 0.43 秒锁定高度。她会穿插折旗接力与拍岸回潮，站位会影响下一招。','第二趟先停一下，再重新对齐你的高度。第一次停顿时提前闪避，会把冲锋引离校钟。','冲刺掠过的水道会再翻起一道尾浪。过线后继续向侧面游，别立刻折回原位。'],
  read:'起跑哨拉长时，粉笔虚线仍会跟人；变成实线后，银鱼全部翻身朝同一个方向。路线锁定后才横切，哪怕关掉声音也能判断。',
  punish:'撞钟扣除 12 点首领体力，并留下 2.35 秒近身窗口。钟要八秒才重新悬稳。盯住钟旁的弧线，冷却期间靠横切和擦身咬击周旋。',
  art:'银鱼贴着跑道转身，冲锋把鱼群压成三缕细长水尾。撞钟时金属低音压过哨声，钟下泛开金屑，角色的头和裙摆一起失去平衡。'},
 {room:'青花窑心',boss:'千问前辈',verb:'管理掩体',icon:'瓷',accent:'#a9d6ff',
  hook:'月牙瓷片会消耗残盘的釉层。需要反攻时，沿窑壁游过去，五秒内咬响两只不同的瓷铃。',
  stages:['六枚瓷刃展开扇面，中央留一道窄缝。面对扇心穿过去，或者绕到残盘背后。','没有被残盘接住的瓷刃在飞出 1.2 秒后掉头。去路已空，回路仍危险。','窑顶亮起一排碎尖时，碎瓷雨会垂直落下。三块残盘各能挡三片，先给下一轮留一面完整掩体。'],
  read:'出手前六条釉蓝细痕先张开。回刃翻面露出紫釉并闪一道白光；窑顶出现一排向下的碎尖，代表下一招改从上方落下。',
  punish:'咬响双铃会清掉在场瓷刃、修好三面残盘，扣除 12 点首领体力并留下 2 秒反击时间。七秒后可以再次连铃，每块残盘下的小釉点表示还能挡几次。',
  art:'瓷刃带弯月轮廓和钴蓝釉纹。撞盘时出现分叉细裂、白色瓷屑和短促脆响。两只铃连响才叠出完整双音。'},
 {room:'悬晶屋脊',boss:'Gemini 前辈',verb:'辨影断线',icon:'线',accent:'#e3b6ff',
  hook:'盯住屋檐，不必追着猫影跑。真身会拉紧一根有光珠流动的实线，咬它的中段就能把她从檐下拽出来。',
  stages:['两个猫影同时现身。真线振动，假线断续。错过断线时机，真身沿预告的弧线扑向你。','第三个猫影加入，辨认真线的窗口由 3.25 秒降至 2.85 秒。扑空以后她会朝前方扫尾，身后可钻。','窗口缩至 2.5 秒，扑出去以后，原来的真线仍会绷紧一次。可以回身咬断这根绊线，或者沿另一侧撤离。'],
  read:'真正被牵动的风铃响出一高一低两声，实线上的光珠向线端移动。最后 0.75 秒出现扑击弧迹，尾扫前半圆边缘先亮起。',
  punish:'真线任意一段都能咬断。断线扣除 13 点首领体力，真身在原檐位失衡 2.1 秒。后两阶段咬中假身会提前引出扑击，鲸歌可以短暂照亮真线。',
  art:'假身只留薄薄的晶紫轮廓，真线有粗暗芯和明亮丝边。断线时两端各自回弹，随后是一声很短的拨弦音。'},
 {room:'天元冷铸场',boss:'智谱前辈',verb:'借子提链',icon:'子',accent:'#ebd6ac',
  hook:'黑子相连，四周已经被白子围住。站到唯一空着的金色交点，引白子锁定这里，看见实圈后立刻游开。',
  stages:['两颗黑子只剩最后一气。白子先跟随你所在的交点，再锁定 0.95 秒后落下。人要离开，落点要留下。','引错位置时，落子会沿所在行横扫。观察亮带，先离开这一行，再找下一手。','黑链增加到三颗。失手后先横扫，再沿落点纵扫，两次预警错开，可以斜着穿出去。'],
  read:'金色四瓣标记是最后一气。虚圈跟人，实圈锁点，棋子随即从头顶落下。落子本身只击中交点附近，躲开仍能完成提子。',
  punish:'成功提链扣除 17 点首领体力，留下 2.05 秒近身窗口。引错且刚好靠近铜钟时，可在落子前最后 0.25 秒咬钟，跳过这一手。',
  art:'白子升起时留一道椭圆水影，落下只响一声硬石。被提走的黑子在原交点散成几滴墨，危险行列再沿棋盘刻线亮起。'},
 {room:'鲸骨琴殿',boss:'Claude 女仆长',verb:'听拍换弦',icon:'弦',accent:'#ffe4a0',
  hook:'找正在振动的金弦，游到同一高度。左侧外圈缩到内圈时按 F，鲸歌会沿整根弦反击；横向站在哪里都可以。',
  stages:['上弦与中弦轮流领奏，每根持续两拍。完整节拍为 1.14 秒，先听一拍，再用下一拍回应。','下弦加入，拍长缩成 1.03 秒。横穿房间的声墙在新领奏弦处留下缺口，换弦也就是躲避。','拍长变为 0.94 秒。每三个乐句有一段熄灯，琴弦和拍圈仍然可见，暗场的重音只伤到提灯光带外的玩家。'],
  read:'内圈固定，外圈向内收；下一根弦左侧提前点亮半环。低、中、高弦分别奏不同音高。失拍可以从下一拍接回。',
  punish:'靠近目标弦 47 像素内，在拍点前后 0.23 秒瞬发鲸歌。首段接两拍，中段接两根不同弦，终段集齐三根弦。完成一句扣 15 点体力并打散声墙，同一拍只能记一次。',
  art:'平时琴弦只作细微起伏；唱准时整条弦同时掀起三股金色驻波。三音和声响起，声墙散去，玩家能立刻听出自己是否唱准。'}
];
function arc(c,x,y,r,a,b,col,width){c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=col;c.lineWidth=width;c.stroke()}
function atlasFrame(c,image,col,row,cols,rows,x,y,size,flip=1,angle=0,squash=1){
  if(!image.naturalWidth)return;const w=image.width/cols,h=image.height/rows;
  c.save();c.translate(x,y);c.rotate(angle);c.scale(flip*squash,1/squash);c.drawImage(image,col*w,row*h,w,h,-size*.5,-size*.5,size,size);c.restore()
}
function drawHero(c,sim,imgs,alpha){
  const p=sim.player,swimming=Math.hypot(p.vx,p.vy)>20;
  const name=p.biteTimer>0?'bite':p.dashing?'dash':'swim',cols=name==='swim'?4:3,count=name==='swim'?8:6;
  const chewing=1-p.biteTimer/(p.biteSpan||.38);
  const f=name==='bite'?clamp(Math.floor(chewing*6),0,5):Math.floor(sim.time*(p.dashing?14:swimming?11:4))%count;
  const x=lerp(p.prevX,p.x,alpha),y=lerp(p.prevY,p.y,alpha),size=p.r*4.85;
  if(p.dashing){for(let i=3;i>0;i--){c.save();c.globalAlpha=(4-i)*.07;atlasFrame(c,imgs[name],f%cols,Math.floor(f/cols),cols,2,x-p.vx*.023*i,y-p.vy*.023*i,size,p.dir);c.restore()}}
  c.save();c.shadowColor=p.hurtTimer>0?'#ec9b7b':'#1c4358';c.shadowBlur=p.hurtTimer>0?12:5;
  atlasFrame(c,imgs[name],f%cols,Math.floor(f/cols),cols,2,x,y,size,p.dir,clamp(p.vy/700,-.23,.23)*p.dir);c.restore();
  if(p.biteWindow>0){const bx=x+p.dir*24;arc(c,bx,y,29,p.dir>0?-.7:2.4,p.dir>0?.7:3.9,'#fff5d1',2.4)}
}
function resizePracticeCanvas(){
  const width=canvas.getBoundingClientRect().width;
  const density=Math.min(3,Math.max(1,width*(window.devicePixelRatio||1)/W));
  const w=Math.round(W*density),h=Math.round(H*density);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
}
function render(c,fight,imgs){
  const {sim,duel:s,camera:cam}=fight, p=sim.player;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,loss=fight.lossT||0;
  if(mode==='running'&&PracticeDuel.holdImpact(imgs.duelActors,s,reduced))return;
  const shot=PracticeDuel.director(s,{reduced,loss}),zoom=(!s.travel&&!s.waiting)||loss;
  const zone=PracticeDuel.duelFrame(sim.scene,s);
  const focus=loss?p:PracticeDuel.duelToWorld(zone,shot.focus.x,shot.focus.y);
  shot.focus={x:clamp(cam.screenX(focus.x),110,W-110),y:clamp(cam.screenY(focus.y),80,H-80)};
  const ink=imgs.rooms[s.id],alpha=mode==='running'?clamp(accum*60,0,1):1;
  c.save();c.setTransform(c.canvas.width/W,0,0,c.canvas.height/H,0,0);
  c.lineCap='round';c.lineJoin='round';c.imageSmoothingQuality='high';
  c.fillStyle='#0a1d29';c.fillRect(0,0,W,H);
  c.save();if(zoom)PracticeDuel.applyCamera(c,shot);cam.begin(c);
  PracticeDuel.drawRoomWater(c,sim,cam,sim.time,ink);
  PracticeDuel.drawRoomArchitecture(c,sim,cam,sim.time,ink);
  PracticeDuel.drawEncounterFixtures(c,sim,cam,ink);
  PracticeDuel.oceanPortals(c,sim,cam,sim.time);
  PracticeDuel.drawDuel(c,sim,imgs.duelActors,alpha);
  if(!s.endT)drawHero(c,sim,imgs,alpha);
  PracticeDuel.drawRoomForeground(c,sim,cam,sim.time,ink);
  cam.end(c);c.restore();
  if(zoom)PracticeDuel.sceneWash(c,s,shot,loss,{x:cam.screenX(p.x),y:cam.screenY(p.y)});
  if(!s.endT&&!loss&&s.score?.phaseLeft>0){
    const clip=imgs.phaseClips[s.id];
    if(clip&&!reduced&&(clip._state!==s||clip._stamp!==s.score.phaseAt)){
      clip._state=s;clip._stamp=s.score.phaseAt;clip.currentTime=0;clip.play().catch(()=>{});
    }
    if(fight.freeze?.at!==s.score.phaseAt){
      const snapshot=document.createElement('canvas');
      snapshot.width=c.canvas.width;snapshot.height=c.canvas.height;
      snapshot.getContext('2d').drawImage(c.canvas,0,0);
      fight.freeze={at:s.score.phaseAt,snapshot};
    }
    PracticeDuel.drawPhaseScene(c,s,imgs.duelActors,fight.freeze.snapshot,clip,reduced);
  }
  if(s.endT)PracticeDuel.drawVictory(c,s,imgs.duelActors,(x,y,h,u)=>{
    const f=Math.min(5,Math.floor(u*6));atlasFrame(c,imgs.bite,f%3,Math.floor(f/3),3,2,x,y,h);
  },{b:{x:cam.screenX(sim.boss.x),y:cam.screenY(sim.boss.y)},p:{x:cam.screenX(p.x),y:cam.screenY(p.y)}});
  c.restore();
}
function makeSound(samples){
  let context,master,muted=false;const buffers={},last={};
  function enable(){if(!context){context=new AudioContext();master=context.createGain();master.gain.value=muted?0:.55;master.connect(context.destination);
    for(const [key,uri] of Object.entries(samples)){const raw=atob(uri.split(',')[1]),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));context.decodeAudioData(bytes.buffer).then(b=>buffers[key]=b).catch(()=>{})}}
    if(context.state==='suspended')context.resume().catch(()=>{});
  }
  function tone(f,t,len,vol=.17,type='sine',end=f){
    const osc=context.createOscillator(),gain=context.createGain();
    osc.type=type;osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(end,t+len);
    gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(vol,t+.012);gain.gain.exponentialRampToValueAtTime(.001,t+len);
    osc.connect(gain);gain.connect(master);osc.start(t);osc.stop(t+len+.02);
  }
  function sample(k,vol=1,rate=1){if(!buffers[k])return;const n=context.createBufferSource(),g=context.createGain();n.buffer=buffers[k];n.playbackRate.value=rate;g.gain.value=vol;n.connect(g);g.connect(master);n.start()}
  function play(k){
    if(!context||muted)return;const t=context.currentTime;if(t-(last[k]??-1)<.045)return;last[k]=t;
    const score=PracticeDuel.beatSound(k);
    if(score){for(const n of score)tone(n.frequency,t+n.delay,n.duration,n.volume,n.wave,n.end);return;}
    if(k==='hurt'){sample('hurt',.7);return}if(k==='chomp'){sample('chomp',.8);return}
    if(k==='bite'){sample('rustle',.12,1.32);return}if(k==='rush'||k==='slice'){sample('rustle',k==='rush'?.75:.37,k==='rush'?.8:1.45);return}
    if(k==='whistle'){tone(960,t,.14,.08,'sine',1360);tone(1400,t+.12,.16,.05);return}
    if(k==='stone'||k==='tock'){sample('impact',k==='stone'?.6:.28,k==='stone'?.72:1.4);tone(k==='stone'?155:330,t,.1,.12,'triangle',83);return}
    if(k==='ceramic'||k==='chip'){tone(k==='chip'?1620:972,t,.22,.115);tone(k==='chip'?2210:2450,t,.12,.045);return}
    if(k==='glass'){tone(1220,t,.22,.1);tone(924,t+.12,.26,.085);return}
    if(k==='song'){tone(294,t,.27,.065,'sine',392);return}
    if(k.startsWith('note')){const f=[294,392,494][Number(k.slice(-1))];tone(f,t,.34,.13);tone(f*2,t,.16,.035);return}
    if(k==='counter0'){sample('impact',.42);for(const f of [157,412,735])tone(f,t,.72,.14);return}
    if(k==='counter1'){tone(740,t,.5);tone(1108,t+.08,.54);sample('chime',.38);return}
    if(k==='counter2'){tone(880,t,.18,.17,'triangle',240);tone(370,t+.08,.22,.10,'sine',160);return}
    if(k==='counter3'){sample('impact',.65);tone(116,t,.3,.21);tone(232,t+.10,.28,.1);return}
    if(k==='counter4'||k==='win'){[294,370,440].forEach((f,j)=>tone(f,t+j*.055,.65,.15));if(k==='win')sample('chime',.6);return}
    if(k==='phase')tone(220,t,.35,.1,'triangle',440);
  }
  return {enable,play,mute(v){muted=v;if(master)master.gain.setTargetAtTime(v?0:.55,context.currentTime,.025)}};
}

const el=id=>document.getElementById(id), canvas=el('screen'),ctx=canvas.getContext('2d');
const imgs={rooms:[]}, audio=makeSound(ASSETS.sounds), pressed=new Set(), touch={x:0,y:0,dash:false,bite:false,interact:false};
let game,mode='ready',chosenPhase=1,loaded=false,muted=false,song=false,stick=null,origin=null,frameTime=0,accum=0,hudTime=0;
const phaseLabels=['第一阶段','第二阶段','第三阶段'];
function resetKeys(){pressed.clear();song=false;stick=null;origin=null;Object.assign(touch,{x:0,y:0,dash:false,bite:false,interact:false});el('joy').hidden=true}
function populate(){
  const d=designs[game.id];document.documentElement.style.setProperty('--accent',d.accent);
  el('area').textContent=d.boss+'  /  '+d.verb;el('title').textContent=d.room;el('hook').textContent=d.hook;el('bosslabel').textContent=d.boss;
  [...el('nav').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===game.id));
  [...el('phases').children].forEach((b,i)=>b.setAttribute('aria-pressed',i+1===chosenPhase));
  el('sections').replaceChildren();for(const [title,text] of [...PracticeDuel.practiceMoves(game.id),['怎样读招',d.read],['反打窗口',d.punish],['动作与声效',d.art]]){
    const block=document.createElement('section'),heading=document.createElement('h3'),p=document.createElement('p');
    heading.textContent=title;p.textContent=text;block.append(heading,p);el('sections').append(block)}
  el('stageList').replaceChildren();d.stages.forEach((text,i)=>{const li=document.createElement('li');li.textContent=phaseLabels[i]+'　'+text;el('stageList').append(li)});
}
function hud(){
  const g=game.duel,sim=game.sim,p=sim.player,b=sim.boss;
  const hp=100*p.hp/p.maxHp,bhp=100*b.hp/b.maxHp;
  el('hp').textContent=Math.ceil(hp);el('bhp').textContent=Math.ceil(bhp);
  el('hpbar').style.width=hp+'%';el('bhpbar').style.width=bhp+'%';
  el('phaseDesc').textContent=phaseLabels[b.phase-1]+'　'+designs[g.id].stages[b.phase-1];
  const extra=g.ringCool>0?'　·　钟恢复 '+g.ringCool.toFixed(1)+' 秒':g.id===4?'　·　乐句 '+g.phrase.length+' / '+g.phraseSize:'';
  el('resource').textContent='冲刺 '+Math.round(p.dash)+'%　·　鲸歌 '+(p.songCharge>=1?'就绪':Math.round(p.songCharge*100)+'%')+'　·　机制反击 '+g.counter+' 次'+extra;
  const destination=sim.scene.duelZones[g.travel?g.travel.to:g.zoneIndex].name;
  el('status').textContent=mode==='running'?(g.travel||g.waiting?'跟随水流标记前往'+destination:g.tipT>0?g.tip:PracticeDuel.duelGuide(g)):'';
  el('pause').disabled=!['running','paused'].includes(mode);el('pause').textContent=mode==='paused'?'继续':'暂停';
}
function overlay(){
  el('cover').hidden=mode==='running';
  el('coverTitle').textContent=({ready:designs[game.id].room,paused:'已暂停',won:'首领已击退',lost:'大肥鱼力竭'})[mode]||'';
  el('play').textContent=loaded?({ready:'开始交手',paused:'继续交手',won:'再次挑战',lost:'再次挑战'})[mode]||'开始交手':'载入原画';
  el('play').disabled=!loaded;hud();
}
function choose(id,phase=1){resetKeys();chosenPhase=phase;game=createFight(id,phase);mode='ready';accum=0;populate();overlay()}
function play(){if(!loaded)return;if(mode==='won'||mode==='lost')choose(game.id,chosenPhase);if(!['paused','ready'].includes(mode))return;
  try{audio.enable()}catch{}mode='running';accum=0;frameTime=0;resetKeys();overlay();canvas.focus({preventScroll:true})}
function pause(){if(mode==='paused'){play();return}if(mode==='running'){mode='paused';resetKeys();overlay()}}
designs.forEach((d,i)=>{const b=document.createElement('button');b.textContent=d.room;b.onclick=()=>choose(i);el('nav').append(b)});
phaseLabels.forEach((label,i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>choose(game.id,i+1);el('phases').append(b)});
el('pause').onclick=pause;el('again').onclick=()=>choose(game.id,chosenPhase);el('play').onclick=play;
el('audio').onclick=()=>{muted=!muted;audio.mute(muted);el('audio').textContent=muted?'声音关':'声音开';el('audio').setAttribute('aria-pressed',!muted)};
window.addEventListener('blur',()=>{if(mode==='running')pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='running')pause()});
document.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();if(k==='escape'){if(!e.repeat)pause();return}if(mode!=='running')return;
  if([' ','arrowleft','arrowright','arrowup','arrowdown','shift','j','f','e','w','a','s','d'].includes(k)){e.preventDefault();pressed.add(k)}
  if((k==='f'||k===' ')&&!e.repeat)song=true;
});document.addEventListener('keyup',e=>pressed.delete(e.key.toLowerCase()));
canvas.onpointerdown=e=>{if(mode!=='running'||stick!==null||e.button!==0)return;stick=e.pointerId;canvas.setPointerCapture(stick);origin={x:e.clientX,y:e.clientY};
  const r=canvas.getBoundingClientRect(),joy=el('joy');joy.hidden=false;joy.style.left=(e.clientX-r.left)+'px';joy.style.top=(e.clientY-r.top)+'px';joy.firstElementChild.style.transform='translate(0,0)'};
canvas.onpointermove=e=>{if(stick!==e.pointerId||!origin)return;const dx=e.clientX-origin.x,dy=e.clientY-origin.y,len=Math.hypot(dx,dy),k=Math.max(36,len);
  touch.x=dx/k;touch.y=dy/k;el('joy').firstElementChild.style.transform='translate('+touch.x*24+'px,'+touch.y*24+'px)'};
canvas.onpointerup=canvas.onpointercancel=e=>{if(stick===e.pointerId){stick=null;touch.x=touch.y=0;el('joy').hidden=true}};
document.querySelectorAll('[data-touch]').forEach(b=>{const act=b.dataset.touch;b.onpointerdown=e=>{if(mode!=='running')return;e.preventDefault();b.setPointerCapture(e.pointerId);if(act==='sing')song=true;else touch[act]=true};
  b.onpointerup=b.onpointercancel=()=>{if(act!=='sing')touch[act]=false}});
function read(){const has=(k,alt)=>pressed.has(k)||pressed.has(alt);return{x:touch.x+Number(has('d','arrowright'))-Number(has('a','arrowleft')),y:touch.y+Number(has('s','arrowdown'))-Number(has('w','arrowup')),bite:pressed.has('j')||touch.bite,dash:pressed.has('shift')||touch.dash,interact:pressed.has('e')||touch.interact,sing:song}}
function frame(now){
  if(mode==='running'){
    const dt=frameTime?Math.min((now-frameTime)/1000,.12):0;accum+=dt;
    while(accum>=1/60&&game.state==='play'){tick(game,1/60,read());for(const cue of game.sounds)audio.play(cue);song=false;accum-=1/60}
    if(game.state==='retreated'){choose(game.id,chosenPhase);}
    else if(game.state==='won'){mode='ending';game.duel.endT=.001;resetKeys();hud()}
    else if(game.state==='lost'){mode='losing';game.lossT=.001;resetKeys();hud()}
    if(now-hudTime>70){hud();hudTime=now}
  }else if(mode==='ending'){const dt=Math.min((now-frameTime)/1000,.1);game.duel.endT+=dt;game.duel.time+=dt;
    for(const f of game.duel.fx)f.t+=dt;game.duel.fx=game.duel.fx.filter(f=>f.t<f.life);
    if(game.duel.endT>=2.8){mode='won';overlay()}}
  else if(mode==='losing'){game.lossT+=Math.min((now-frameTime)/1000,.1);if(game.lossT>=.8){mode='lost';overlay()}}
  frameTime=now;if(loaded)render(ctx,game,imgs);requestAnimationFrame(frame);
}
function imageLoad(url){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=url})}
async function boot(){choose(0);const pictures=await Promise.all(ASSETS.rooms.map(imageLoad));imgs.rooms=pictures;
  imgs.phaseClips=ASSETS.phaseClips.map(src=>src?Object.assign(document.createElement('video'),{src,preload:'metadata',muted:true,playsInline:true}):null);
  await Promise.all(Object.entries(ASSETS.actors).map(async([k,v])=>imgs[k]=await imageLoad(v)));
  imgs.duelActors=new PracticeDuel.DuelActors(ASSETS.poseFrames.map((row,i)=>[
    ...row.map(f=>({image:imgs.poses,...f})),...ASSETS.extraFrames[i].map(f=>({image:imgs.extra,...f}))
  ]),imgs.effects);
  resizePracticeCanvas();new ResizeObserver(resizePracticeCanvas).observe(canvas);
  window.addEventListener('resize',resizePracticeCanvas);loaded=true;overlay();requestAnimationFrame(frame)}
boot().catch(()=>{el('coverTitle').textContent='原画载入失败';el('play').textContent='请重新打开此文件'});

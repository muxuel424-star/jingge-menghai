import {drawJournalRoute} from './render/voyage-log.js';
import {voyage} from './data/voyage.js';
import { ABILITIES, EXPEDITION, FORMS, upgradeCost } from './data/expedition.js';
import { TUNING as T } from './data/tuning.js';
import { Expedition, formAvailable } from './sim/expedition.js';
import { EventBus } from './sim/bus.js';
import { Meta } from './ui/meta.js';
import { Renderer } from './render/renderer.js';
import { AudioEngine } from './audio/engine.js';
import { expeditionSamples } from './audio/expedition-samples.js';
import { ExpeditionHome } from './ui/expedition-home.js';
import { bindExpeditionTouch } from './ui/expedition-touch.js';

const frame=document.querySelector('#frame'),canvas=document.querySelector('#game');
const viewport=document.querySelector('#viewport');
const root=document.querySelector('#screens'),loading=document.querySelector('#loading');
const bus=new EventBus(),meta=new Meta();
const game=new Expedition({seed:267125,meta:meta.data,bus});
const renderer=new Renderer(canvas,bus,meta.settings),audio=new AudioEngine({bus,samples:expeditionSamples});
renderer.adaptiveLandscape=true;
const home=new ExpeditionHome(root,renderer);
const keys=new Set();
const controls=Object.fromEntries(['bite','sing','skill','interact'].map(name=>[name,{pointers:new Set(),taps:new Set()}]));
const controlList=Object.values(controls);
const tapKeys={j:'bite',f:'sing',' ':'sing',r:'skill',e:'interact'};
const phone=matchMedia('(pointer: coarse)');
const portrait=matchMedia('(orientation: portrait)');
const skillButton=document.querySelector('.touch-skill');
const metrics={frames:0,simMs:0,frameMs:0,maxSimMs:0,maxFrameMs:0};
let mode='TITLE',ready=false,last=0,interactTarget=null;
const touch=bindExpeditionTouch({
  canvas,stick:document.querySelector('#stick'),
  canvasPoint:(x,y)=>renderer.canvasPoint(x,y),
  active:()=>phone.matches&&mode==='PLAY'&&!game.transit&&!game.deathScene,
  tap:name=>controls[name].taps.add('touch'),
  onTapTarget(x,y){
    if(toggleTaskHUD(x,y))return true;
    const target=renderer.touchTarget(game,x,y);
    if(target)interactTarget=target;
    return Boolean(target);
  },
  unlockAudio,
});

function pressPointer(name,id){
  controls[name].pointers.add(id);
  controls[name].taps.add(id);
}
function releasePointer(name,id,cancelled){
  // A normal pointerup keeps a fast tap until the next simulation tick.
  // Its following lostpointercapture must leave that tap intact.
  if(controls[name].pointers.delete(id)&&cancelled)controls[name].taps.delete(id);
}
function controlActive(name){
  const control=controls[name];
  return control.pointers.size>0||control.taps.size>0;
}

function clearInput(){
  keys.clear();touch.clear();interactTarget=null;
  for(const control of controlList){control.pointers.clear();control.taps.clear();}
  game.hudExpanded=false;
  game.cancelHeld();
  // The input layer has already released every control, even between simulation ticks.
  game.blockHeld=game.interactHeld=game.songKeyHeld=game.formKeyHeld=false;
}
function show(next){
  if(next!=='TITLE')home.unmount();
  if(next!==mode)clearInput();
  mode=next;frame.dataset.play=String(mode==='PLAY');
  frame.dataset.home=String(mode==='TITLE');
  renderer.resize();
  audio.suspend(mode==='PAUSE');
  if(mode==='PLAY'){
    const skill=FORMS[game.player.form]?.skill;
    skillButton.disabled=!skill;
    skillButton.title=skill?.name??'当前形态没有主动技能';
    root.replaceChildren();return;
  }
  if(mode==='PAUSE'){
    root.innerHTML='<section class="panel" aria-label="暂停"><h2>暂停</h2><div class="actions"><button class="primary" data-action="resume">继续</button><button data-action="home">结束本局</button></div></section>';
    return;
  }
  if(mode==='RESULT'){
    const {outcome,starved,score,eaten,maxDepth,earned,newRecord}=game.result;
    const log=game.result;
    const title=outcome==='CLEARED'?'五海通关':outcome==='RETURNED'?'本次探索结束':starved?'饱食耗尽':'本次探索结束';
    root.innerHTML=`<div class="result-veil"><section class="result-panel" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <div class="log-heading">航海日志</div><h2 id="result-title">${title}</h2>
      <canvas class="log-map" width="480" height="48" aria-hidden="true"></canvas><div class="log-route" aria-label="本次航线">${voyage.map((sea,i)=>'<span class="'+(log.route.includes(i)?'visited':'')+'">'+sea.name+'</span>').join('')}</div>
      ${log.killer?'<p class="loss-line">'+(log.starved?'因饥饿力竭':'最后一击来自'+log.killer)+' · '+(log.lost?log.lost+' 颗珍珠留在原地，下次靠近有 20 秒拾回。':'本局没有珍珠散落。')+'</p>':''}
      <dl>
        <div><dt>${newRecord?'新纪录':'得分'}</dt><dd>${score.toLocaleString('en-US')}</dd></div>
        <div><dt>吞食</dt><dd>${eaten} 只</dd></div>
        <div><dt>最深</dt><dd>${maxDepth} m</dd></div>
        <div><dt>珍珠</dt><dd>+${earned}</dd></div>
        <div><dt>最高连击</dt><dd>×${log.maxCombo}</dd></div>
        <div><dt>最大猎物</dt><dd>${log.largest?.name??'无'}</dd></div>
      </dl><div class="log-size" aria-label="本局体型变化"><i></i><i style="transform:scale(${(log.displaySize/log.initialSize).toFixed(3)})"></i><span>${log.initialSize.toFixed(2)}× → ${log.displaySize.toFixed(2)}×</span></div><button class="primary" data-action="continue-home">返回养成</button></section></div>`;
    drawJournalRoute(root.querySelector('.log-map'),log.route);
    return;
  }
  const first=!game.progress.titleSeen;home.mount(game.progress,meta.pearls,meta.settings,game.result);if(first){game.progress.titleSeen=true;meta.save(true);}
}

let audioPending;
function unlockAudio(){
  audioPending??=audio.init().then(()=>audio.setMuted(meta.settings.muted)).catch(()=>{audioPending=null;});
  return audioPending;
}
let titleSung=false;
function titleSong(){if(titleSung)return;titleSung=true;unlockAudio().then(()=>bus.emit('duel.cue',{cue:'song'}));}
home.onTitleGesture=titleSong;
async function enterPhoneFullscreen(){
  if(!phone.matches)return;
  try {
    if(!document.fullscreenElement&&viewport.requestFullscreen)await viewport.requestFullscreen({navigationUI:'hide'});
    if(document.fullscreenElement)await screen.orientation?.lock?.('landscape');
  }catch{
    // Safari and embedded webviews can still fill the landscape viewport.
  }
}
function action(name,{key}={}){
  const audioReady=unlockAudio();
  if(name==='begin'&&mode==='TITLE'){
    enterPhoneFullscreen();
    if(game.runSerial===0)titleSong();
    game.start({withIntro:true});return;
  }
  if(name==='continue-home'&&mode==='RESULT'){show('TITLE');return;}
  if(name==='home'&&mode==='PAUSE'){game.finish('RETURNED');return;}
  if(name==='pause'&&mode==='PLAY'){
    if(game.diveTimer>0){game.diveTimer=0;return;}
    if(!game.transit)show('PAUSE');
    return;
  }
  if((name==='resume'||name==='pause')&&mode==='PAUSE'){show('PLAY');return;}
  if(name==='mute'){
    meta.settings.muted=!meta.settings.muted;audio.setMuted(meta.settings.muted);
    meta.save(true);if(mode==='TITLE')home.updateSound(meta.settings.muted);
    return;
  }
  if(mode!=='TITLE')return;
  const {showroom}=home;
  if(name==='show-forms'||name==='form'&&!formAvailable(game.progress,key)){
    showroom.open(home.element,key??game.progress.form,game.progress,meta.pearls);return;
  }
  if(name==='close-forms'){showroom.close();return;}
  if(name==='preview-form'){showroom.select(key,game.progress,meta.pearls);return;}
  if(name==='replay-skill'){showroom.replay();return;}
  const isPurchase=name==='buy-form'&&game.purchaseForm(key);
  if(name==='buy'&&Object.hasOwn(ABILITIES,key)){
    const level=game.progress.levels[key],price=upgradeCost(level);
    if(level>=EXPEDITION.upgradeLimit||meta.pearls<price)return;
    meta.data.pearls-=price;game.progress.levels[key]++;
    meta.save(true);
    const streak=home.purchased(key,game.progress,meta.pearls,price);
    audioReady.then(()=>{
      if(mode==='TITLE')bus.emit('ui.upgrade',{key,level:level+1,streak,max:level+1===EXPEDITION.upgradeLimit});
    });
  }else if((isPurchase||name==='form'||name==='equip-form')&&game.progress.form!==key&&formAvailable(game.progress,key)){
    game.progress.form=key;meta.save(true);home.changedForm(game.progress);
    home.updateValues(game.progress,meta.pearls);
    showroom.update(game.progress,meta.pearls);
    if(isPurchase){home.rollWallet(meta.pearls);showroom.unlocked();}
    audioReady.then(()=>{if(mode==='TITLE')bus.emit(isPurchase?'ui.form.unlock':'ui.form.select');});
  }
}

bus.on('state.change',({to})=>{
  if(to==='DEEP'||to==='BOSS'){if(mode!=='PLAY')show('PLAY');}
  if(to==='DAWN')show('RESULT');
});
bus.on('expedition.save',()=>meta.save(true));
bus.on('run.finish',({outcome})=>{
  if(outcome==='DEVOURED')renderer.animator.trigger('hurt');
  if(outcome==='CLEARED')renderer.animator.trigger('evolve');
});
bus.on('expedition.region',()=>{renderer.camera.ready=false;renderer.terrain.clear();game.hudExpanded=false;game.missionPopup=null;game.hudTaskHotspot=null;});
bus.on('expedition.portal',()=>{touch.clear();interactTarget=null;});
bus.on('mission.complete',({title})=>{game.missionPopup={title,until:game.time+2};});
function toggleTaskHUD(clientX,clientY){
  if(mode!=='PLAY'||game.boss||!game.hudTaskHotspot)return false;
  const t=game.hudTaskHotspot,{x,y}=renderer.canvasPoint(clientX,clientY);
  if(x<t.x-2||x>t.x+t.w+2||y<t.y-5||y>t.y+t.h+5)return false;
  game.hudExpanded=!game.hudExpanded;return true;
}
frame.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch'||event.target.closest('button')||!toggleTaskHUD(event.clientX,event.clientY))return;
  event.preventDefault();event.stopPropagation();
},true);
root.addEventListener('click',e=>{
  const button=e.target.closest('button[data-action]');
  if(button)action(button.dataset.action,{key:button.dataset.key});
});
document.querySelector('.pause-button').addEventListener('click',()=>action('pause'));
document.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(k==='escape'){
    if(e.repeat)return;
    if(mode==='RESULT')action('continue-home');
    else if(game.boss?.down&&game.boss.defeatTimer>0)game.skipDescent();
    else if(mode==='PLAY'||mode==='PAUSE')action('pause');
    return;
  }
  if(k==='m'&&!e.repeat){action('mute');return;}
  if(mode!=='PLAY')return;
  if(k==='tab'){e.preventDefault();if(!e.repeat)game.hudExpanded=!game.hudExpanded;return;}
  if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();
  if(e.repeat&&!keys.has(k))return;
  if(!e.repeat&&Object.hasOwn(tapKeys,k))controls[tapKeys[k]].taps.add(k);
  keys.add(k);unlockAudio();
});
document.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{clearInput();if(mode==='PLAY'&&!game.transit)show('PAUSE');});
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden)clearInput();});
window.addEventListener('resize',()=>renderer.resize());
document.addEventListener('fullscreenchange',()=>renderer.resize());
portrait.addEventListener('change',()=>{if(phone.matches){last=0;clearInput();renderer.resize();}});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  if(mode!=='PLAY'||e.pointerType==='touch'||e.button>2)return;
  if(e.button!==0&&e.button!==2)return;
  pressPointer(e.button===0?'bite':'sing',e.pointerId);
  canvas.setPointerCapture(e.pointerId);unlockAudio();e.preventDefault();
});
for(const event of ['pointerup','pointercancel','lostpointercapture']){
  canvas.addEventListener(event,e=>{
    releasePointer('bite',e.pointerId,event!=='pointerup');
    releasePointer('sing',e.pointerId,event!=='pointerup');
  });
}
skillButton.addEventListener('pointerdown',e=>{
  if(mode!=='PLAY'||e.pointerType==='touch')return;
  e.preventDefault();skillButton.setPointerCapture(e.pointerId);pressPointer('skill',e.pointerId);
  unlockAudio();
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])
  skillButton.addEventListener(event,e=>releasePointer('skill',e.pointerId,event!=='pointerup'));
skillButton.addEventListener('touchstart',e=>{
  if(mode!=='PLAY'||skillButton.disabled)return;
  e.preventDefault();
  for(const contact of Array.from(e.changedTouches))pressPointer('skill','touch-'+contact.identifier);
  unlockAudio();
},{passive:false});
for(const type of ['touchend','touchcancel']){
  skillButton.addEventListener(type,e=>{
    if(e.cancelable)e.preventDefault();
    for(const contact of Array.from(e.changedTouches))releasePointer('skill','touch-'+contact.identifier,type==='touchcancel');
  },{passive:false});
}
skillButton.addEventListener('click',e=>{
  if(e.detail===0&&mode==='PLAY')controls.skill.taps.add('keyboard');
});
function animate(now){
  const begin=performance.now(),dt=last?Math.min(T.sim.maxDt,(now-last)/1000):0;last=now;
  if(mode==='PLAY'){
    const {x,y,dash}=touch.input;
    const consumeTap=game.accumulator+dt+T.sim.epsilon>=T.sim.step;
    game.step(dt,{x:Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'))+x,
      y:Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'))+y,
      dash:keys.has('shift')||dash,bite:keys.has('j')||controlActive('bite'),sing:keys.has('f')||keys.has(' ')||controlActive('sing'),
      skill:keys.has('r')||controlActive('skill'),interact:keys.has('e')||controlActive('interact'),interactTarget});
    if(consumeTap){
      for(const control of controlList)control.taps.clear();
      interactTarget=null;
    }
    metrics.simMs=performance.now()-begin;metrics.maxSimMs=Math.max(metrics.maxSimMs,metrics.simMs);
  }
  if(mode!=='TITLE'){
    renderer.step(game,mode==='PAUSE'?0:dt);
    renderer.draw(game,Math.min(1,game.accumulator/T.sim.step),mode,meta);
  }
  audio.update(game);
  metrics.frames++;metrics.frameMs=performance.now()-begin;metrics.maxFrameMs=Math.max(metrics.maxFrameMs,metrics.frameMs);
  requestAnimationFrame(animate);
}
window.addEventListener('pagehide',()=>meta.flush());
window.__jg2d={game,meta,renderer,audio,metrics,action,get screen(){return mode;},get ready(){return ready;},
  step(n,input={}){for(let i=0;i<n;i++)game.step(T.sim.step,input);}
};
Promise.all([renderer.init(),home.prepare()]).then(()=>{
  ready=true;loading.textContent='';show('TITLE');requestAnimationFrame(animate);
}).catch(error=>{console.error(error);loading.textContent='加载失败';});

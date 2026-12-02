import {validPearlDrop,trackVoyage,settleLog,logHit,logMeal,coastAfterDefeat} from './systems/voyage-log.js';
import { updateChartForage } from './systems/chart-forage.js';
import { loadBiome,tickBiome,biomeSong,sonarPulse } from './systems/biome.js';
import { songRadiusIn } from './systems/refraction.js';
import {beginTraining,tickTraining,endTraining} from './systems/training-buoys.js';
import { ABILITIES, ABILITY_GROWTH as GROWTH, EXPEDITION as E, EXPEDITION_MISSIONS, FORMS, OPEN_SEAS, SONG_PULSE } from '../data/expedition.js';
import { LEVELS } from '../data/index.js';
import { TUNING as T } from '../data/tuning.js';
import { Game } from './game.js';
import { RNG } from './rng.js';
import { createPlayer } from './entities/player.js';
import { setupWorld } from './systems/world.js';
import { createStats } from './systems/scoring.js';
import { distance } from './math.js';
import { loadSeaFacilities, tickSeaFacilities } from './systems/sea-facilities.js';
import { createDuel } from './systems/chart-duel.js';
import { duelHeights } from './systems/duel-pose.js';
import { makeDuelRoom } from '../data/duel-rooms.js';
import { tickRoomDevices } from './systems/duel-room.js';
import { duelFrame, duelToWorld, worldToDuel } from './systems/duel-stage.js';
import { voyage } from '../data/voyage.js';
import { tickFormSkill } from './systems/form-skills.js';

const limit = (n, max) => Math.max(0,Math.min(max,Math.floor(Number(n)||0)));

export function expeditionProgress(raw = {}, legacy = {}) {
  const clears=limit(raw.clears,OPEN_SEAS.length);
  const progress={
    clears, checkpoint:limit(raw.checkpoint,Math.min(clears,OPEN_SEAS.length-1)),
    levels:Object.fromEntries(Object.keys(ABILITIES).map((key,i)=>[
      key,limit(raw.levels?.[key]??legacy[['fat','belly','fin'][i]],E.upgradeLimit),
    ])),
    form:'basic',
    ownedForms:Array.isArray(raw.ownedForms)?[...new Set(raw.ownedForms.filter(key=>Object.hasOwn(FORMS,key)&&FORMS[key].price>0))]:[],
    bestDepth:limit(raw.bestDepth,100000),titleSeen:Boolean(raw.titleSeen),pearlDrop:validPearlDrop(raw.pearlDrop),
    bestScore:Math.max(0,Math.floor(Number(raw.bestScore)||0)),
    bestSize:Math.max(1,Number(raw.bestSize)||1),
    bestEaten:Math.max(0,Math.floor(Number(raw.bestEaten)||0)),
    missionsDone:Array.isArray(raw.missionsDone)?[...new Set(raw.missionsDone)]:[],
    biomeChallenges:{...raw.biomeChallenges},biomeHints:[...new Set(Array.isArray(raw.biomeHints)?raw.biomeHints:[])],
    tutorialDone:Boolean(raw.tutorialDone),
  };
  if(formAvailable(progress,raw.form))progress.form=raw.form;
  return progress;
}

export class Expedition extends Game {
  constructor(options={}) {
    super(options);
    this.exploration=true;
    this.meta.expedition ??= expeditionProgress({},this.meta.upg);
    this.region=0;
    this.seenBossArrivals=new Set();
    this.bus.on('eat',e=>logMeal(this,e.species??e.kind,e.size??e.radius));
  }
  get progress(){return this.meta.expedition;}
  get songRadius(){return songRadiusIn(this,SONG_PULSE.radius)*(FORMS[this.player?.form]?.songRadius??1);}

  purchaseForm(key){
    if(!['TITLE','DAWN'].includes(this.state)||!Object.hasOwn(FORMS,key))return false;
    const form=FORMS[key],progress=this.progress;
    if(!form.price||formAvailable(progress,key)||progress.clears<form.unlock||(this.meta.pearls??0)<form.price)return false;
    this.meta.pearls-=form.price;
    (progress.ownedForms??=[]).push(key);
    return true;
  }

  start({withIntro=false}={}) {
    this.cancelHeld();
    this.rng=new RNG(`${this.seed}:${++this.runSerial}`);
    this.ended=false;this.result=null;this.deathScene=null;this.boss=null;this.transit=null;this.diveTimer=0;
    this.accumulator=this.time=this.deepTime=this.surfaceTime=this.pearls=0;
    this.hitstop=this.mealSlow=this.evolutionTimer=0;this.counterkill=null;
    this.nextId=1;this.events.length=0;this.stats=createStats();
    this.seen.clear();this.storyFragments.clear();this.melodies.clear();this.usedShortcuts.clear();
    this.conditions={};this.interactHeld=false;
    this.songKeyHeld=false;
    this.formKeyHeld=false;
    this.facilitiesBySea=new Map();
    this.forageBySea=new Map();
    this.biomesVisited=new Map();
    this.weatherRoute=null;
    this.tutorial=null;
    this.progress.biomeChallenges??={};this.progress.biomeHints??=[];
    this.completedMissions=[];
    this.missionQueue=this.buildMissionQueue();
    this.dailyMissions=this.missionQueue.splice(0,3).map(m=>({...m,base:0}));
    this.region=this.progress.checkpoint;
    this.player=createPlayer(OPEN_SEAS[this.region].spawn);
    const {levels}=this.progress,form=formAvailable(this.progress,this.progress.form)?this.progress.form:'basic';
    const trait=FORMS[form];
    const size=(trait.bodySize??1)*(1+levels.power*GROWTH.body/100);
    Object.assign(this.player,{
      form, size, r:T.player.radius*size, tier:Math.floor(levels.power/3),
      healthMul:trait.hp*(1+levels.power*GROWTH.health/100),
      powerMul:1+levels.power*GROWTH.power/100, biteMul:trait.bite*(1+levels.bite*GROWTH.bite/100),
      mouthMul:1+levels.bite*GROWTH.mouth/100, frenzyCooldown:0, frenzyFade:0, songCharge:1,
      formSkillCd:0,formCast:null,formBursts:[],formDriven:false,
      biteReach:levels.bite*GROWTH.reach, speedMul:trait.speed*(1+levels.speed*GROWTH.speed/100),
      dashDrain:E.dashDrain/(1+levels.speed*GROWTH.dashTime/100), airborne:false,
    });
    this.log={route:[this.region],initialSize:size,maxSize:size,largest:null,reclaimOffer:Boolean(this.progress.pearlDrop)};
    this.player.girth=1;this.stats.maxRadius=this.player.r;
    this.player.maxHp*=this.player.healthMul;this.player.hp=this.player.maxHp;
    this.transition('DEEP');
    if(withIntro&&!this.progress.tutorialDone&&this.region===0&&!this.progress.clears)beginTraining(this);
    if(withIntro&&this.region===0&&this.runSerial===1)this.diveTimer=E.diveMovie;
    return this;
  }
  retry(){
    if(this.state!=='TITLE')this.transition('TITLE');
    return this.start();
  }
  enterDeep(){this.loadSea(this.region,this.arrival);this.arrival=null;}

  loadSea(index, position) {
    if(this.tutorial)endTraining(this);
    this.region=index;if(this.log&&this.log.route.at(-1)!==index)this.log.route.push(index);this.level=LEVELS[index];this.levelKey=this.level.key;this.setPressure();
    this.boss=null;this.deepTime=0;this.currentBeat=null;
    const scene=OPEN_SEAS[index];
    setupWorld(this,scene);this.createSong();
    this.forageCenter=null;this.activeForage=new Map();
    if(!this.forageBySea.has(index))this.forageBySea.set(index,new Map());
    this.visitedForage=this.forageBySea.get(index);
    loadSeaFacilities(this);
    this.player.invuln=this.player.hurtTimer=0;
    this.place(position??scene.spawn);
    loadBiome(this);
    updateChartForage(this);
    this.clearFormCast();
    const advance=index>this.progress.checkpoint;
    if(advance){this.progress.checkpoint=index;this.emit('expedition.save');}
    this.emit('expedition.region',{region:index});
  }
  place(position){
    const p=this.player;
    // A gate or mirror ends contact with the previous shoal.
    this.hitstop=0;this.mealSlow=0;
    Object.assign(p,{x:position.x,y:position.y,vx:0,vy:0,airborne:false,dashing:false,jetAssist:null,biteWindow:0,biteBuffer:0});
    this.terrain.resolve(p);
    p.prevX=p.x;p.prevY=p.y;this.targetGrace=2.4;
  }
  get activePortals(){
    if(this.state!=='BOSS')return this.scene.portals??[];
    return this.boss.down?(this.boss.defeatTimer>0?[]:[this.scene.portals[1]]):[this.scene.portals[0]];
  }
  get doorTarget(){
    return this.activePortals.find(door=>distance(door,this.player)<=E.doorRadius+this.player.r);
  }
  startTransfer(door){
    const movie=door.kind==='exit'&&this.region<OPEN_SEAS.length-1;
    const duration=movie?E.gateMovie:E.transferSeconds;
    this.cancelHeld();this.transit={time:0,duration,door,movie,passed:false};
    this.emit('expedition.portal',{kind:door.kind,x:door.x,y:door.y,movie});
  }
  usePortal(door){
    if(door.kind==='boss'&&(this.region>=this.progress.clears||this.region===OPEN_SEAS.length-1)){
      this.enterBoss();return;
    }
    if(door.kind==='exit'&&this.region===OPEN_SEAS.length-1){
      this.finish('CLEARED');return;
    }
    if(door.kind==='retreat'){
      const gate=OPEN_SEAS[this.region].gate;
      this.arrival={x:gate.x-225,y:gate.y-85};this.transition('DEEP');return;
    }
    const index=this.region+(door.kind==='back'?-1:1);
    const previous=OPEN_SEAS[index];
    const target=door.kind==='back'?{x:previous.gate.x-230,y:previous.gate.y-100}:previous.spawn;
    if(this.state==='BOSS'){
      this.region=index;this.arrival=target;this.transition('DEEP');
    }else this.loadSea(index,target);
  }
  enterBoss(){
    if(!super.enterBoss(makeDuelRoom))return false;
    this.clearFormCast();
    this.player.jetAssist=null;
    const firstArrival=!this.seenBossArrivals.has(this.region);
    this.seenBossArrivals.add(this.region);
    const duration=firstArrival?E.bossIntro:E.bossReentry;
    const duel=createDuel(this.region),boss=this.boss;
    boss.duel=duel;
    duel.zoneIndex=0;
    const frame=duelFrame(this.scene,duel),spawn=duelToWorld(frame,duel.b.x,duel.b.y);
    Object.assign(duel.p,worldToDuel(frame,this.player.x,this.player.y));
    boss.x=boss.prevX=spawn.x;
    boss.y=boss.prevY=spawn.y;
    duel.arenaScale=frame.scale;
    boss.r=duelHeights[duel.id]/2;
    this.boss.firstArrival=firstArrival;this.boss.introLength=duration;
    this.boss.timer=T.boss.intro-duration;this.boss.recovery=duration+.3;
    return true;
  }
  onBossDown(){
    const first=this.region===this.progress.clears;
    const prize=first?voyage[this.region].pearls:0;
    if(this.boss?.duel)this.boss.duel.prize=prize;
    if(first){
      this.progress.clears++;this.meta.pearls=(this.meta.pearls??0)+prize;
      this.emit('expedition.save');
    }
  }
  tickSong(dt){
    const p=this.player, pressed=this.input.sing&&!this.songKeyHeld;
    this.songKeyHeld=Boolean(this.input.sing);
    if(pressed)sonarPulse(this);
    this.song.step(dt,{x:p.x,y:p.y});
    p.songCharge=Math.min(1,p.songCharge+dt/SONG_PULSE.recharge+1e-9);
    tickFormSkill(this,dt);
    if(pressed&&this.boss?.duel?.id===4)this.boss.duel.pendingSong=true;
    if(!pressed||p.songCharge<1)return;
    p.songCharge=0;
    this.castWhaleSong();
  }
  castWhaleSong(){
    const p=this.player;
    if(this.scene.openWater&&p.buffs.some(b=>b.key==='boneWhistle'))this.boneEcho={x:p.x,y:p.y,at:this.time+.8};
    this.song.resonance=1.8;
    this.onSong('song.release',this.song.payload({instant:true,quality:'perfect',radius:songRadiusIn(this,SONG_PULSE.radius),stun:T.fish.stunPerfect}));
    biomeSong(this);
    const boss=this.boss,radius=this.songRadius;
    if(boss?.duel){
      boss.duel.pendingSong=true;
      if(boss.duel.id===1){
        const frame=duelFrame(this.scene,boss.duel),origin=worldToDuel(frame,p.x,p.y);
        boss.duel.shots=boss.duel.shots.filter(q=>distance(q,origin)>radius/(frame.scale??1));
      }
    }
    if(!boss||boss.down||distance(boss,p)>radius+boss.r)return;
    boss.attack=null;
    boss.bullets=boss.bullets.filter(bullet=>distance(p,bullet)>radius);
    boss.stun=Math.max(boss.stun,SONG_PULSE.bossStun);
    boss.recovery=Math.max(boss.recovery,SONG_PULSE.bossStun);
  }
  clearFormCast(){
    Object.assign(this.player,{formCast:null,formBursts:[],formDriven:false});
  }
  damagePlayer(amount,by='unknown',source=null){
    if(this.deathScene)return false;
    const prior=this.stats.lastKiller;
    logHit(this,by);
    const hit=super.damagePlayer(amount,by,source);
    if(!hit)this.stats.lastKiller=prior;
    return hit;
  }
  tick(dt){
    if(this.deathScene){
      coastAfterDefeat(this,dt);
      this.deathScene.elapsed+=dt;
      if(this.deathScene.elapsed>=this.deathScene.duration)this.finish('DEVOURED',true);
      return;
    }
    if(this.diveTimer>0){this.diveTimer=Math.max(0,this.diveTimer-dt);return;}
    if(this.transit){
      const transition=this.transit;
      transition.time+=dt;
      if(!transition.passed&&transition.time>=transition.duration/2){
        transition.passed=true;this.usePortal(transition.door);
      }
      if(transition.time>=transition.duration)this.transit=null;
      return;
    }
    const interact=this.input.interact&&!this.interactHeld;
    const target=this.input.interactTarget;
    this.input.interactTarget=null;
    this.interactHeld=Boolean(this.input.interact);
    const door=target
      ?target.kind==='portal'&&this.activePortals.includes(target.item)&&distance(target.item,this.player)<=E.doorRadius+this.player.r&&target.item
      :interact&&this.doorTarget;
    if(door){this.startTransfer(door);return;}
    if(this.state==='DEEP')updateChartForage(this);
    const previousTime=this.time;
    if(this.player.airSlow>0){this.player.airSlow=Math.max(0,this.player.airSlow-dt);dt*=.45;}
    super.tick(dt);
    if(this.deathScene)return;
    if(!this.ended)trackVoyage(this,dt);
    if(!this.ended&&this.state==='DEEP'){
      tickBiome(this,this.time-previousTime,target?target.kind==='passage':interact,target);
      tickSeaFacilities(this,target?target.kind==='facility':interact&&!this.biome.passage,target?.kind==='facility'?target.item:null);
      this.tickMissions();
    }
    if(!this.ended&&this.state==='BOSS'&&this.boss.timer>=T.boss.intro)
      tickRoomDevices(this,this.time-previousTime,target?target.kind==='roomDevice':interact,target?.item);
    if(this.tutorial)tickTraining(this);
  }
  buildMissionQueue(){
    const done=new Set(this.progress.missionsDone??[]);
    const fresh=EXPEDITION_MISSIONS.filter(m=>!done.has(m.id));
    const repeat=EXPEDITION_MISSIONS.filter(m=>done.has(m.id));
    return [...fresh,...repeat];
  }
  missionValue(m){return m.regional?this.progress.biomeChallenges[m.id]??0:Math.max(0,Math.floor((this.stats[m.stat]??0)-(m.base??0)));}
  tickMissions(){
    for(let i=0;i<this.dailyMissions.length;i++){
      const m=this.dailyMissions[i];
      if(this.missionValue(m)<m.target)continue;
      this.pearls+=m.pearls;
      this.completedMissions.push(m.id);
      if(!this.progress.missionsDone.includes(m.id))this.progress.missionsDone.push(m.id);
      this.emit('mission.complete',{id:m.id,title:m.title,pearls:m.pearls});
      const next=this.missionQueue.shift();
      if(next){
        const cumulative=['eaten','birds','bittenDown','frenzies','goldenEaten','rallyHits','onBeat','scavenged','shipRaids','giants'].includes(next.stat);
        this.dailyMissions[i]={...next,base:cumulative?Math.floor(this.stats[next.stat]??0):0};
      }else this.dailyMissions.splice(i--,1);
    }
  }
  finish(outcome='RETURNED',settling=false) {
    if(this.ended||this.state==='TITLE')return false;
    if(this.deathScene&&!settling)return false;
    if(outcome==='DEVOURED'&&!settling){
      this.deathScene={elapsed:0,duration:.8,rate:.28,origin:{x:this.player.x,y:this.player.y}};this.cancelHeld();
      this.emit('voyage.death',{x:this.player.x,y:this.player.y});return true;
    }
    const score=Math.floor(this.stats.score??0);
    const maxSize=Math.round((Math.max(this.stats.maxRadius??this.player.r,this.player.r)/T.player.radius)*10)/10;
    const newRecord=score>(this.progress.bestScore??0)&&score>0;
    this.progress.bestScore=Math.max(this.progress.bestScore??0,score);
    this.progress.bestSize=Math.max(this.progress.bestSize??1,maxSize);
    this.progress.bestEaten=Math.max(this.progress.bestEaten??0,this.stats.eaten);
    const result={
      outcome,earned:Math.floor(this.stats.eaten/3)+this.pearls,
      score,bestScore:this.progress.bestScore,newRecord,maxSize,
      maxCombo:this.stats.maxCombo??0,birds:this.stats.birds??0,giants:this.stats.giants??0,
      missions:this.completedMissions.length,eaten:this.stats.eaten,seconds:this.time,
      maxDepth:this.stats.maxDepth??0, starved:outcome==='DEVOURED'&&this.stats.lastKiller==='hunger',
    };
    settleLog(this,result);this.deathScene=null;
    this.meta.pearls=(this.meta.pearls??0)+result.earned;
    this.result=result;this.ended=true;this.transit=null;
    this.transition('DAWN');this.emit('run.finish',result);this.emit('expedition.save');
    return result;
  }
}

export function formAvailable(progress,key){
  if(!Object.hasOwn(FORMS,key))return false;
  const form=FORMS[key];
  return progress.clears>=form.unlock&&(!form.price||Boolean(progress.ownedForms?.includes(key)));
}

import { HABITAT_RULES as R, FOOD_WEB, GREAT_SHARK, OPEN_HUNT, WILDLIFE } from '../../data/habitats.js';
import { TUNING as T } from '../../data/tuning.js';
import { RNG } from '../rng.js';
import { floorAt } from '../terrain.js';
import { isBehind } from '../math.js';
import { fitsMouth, inMouth, swimMeal, tryDashBite } from './feeding.js';
import { biteDamage } from './prey-damage.js';
import { wildBiteContact } from './wild-contact.js';
import { FORMS, FRENZY, SURVIVAL } from '../../data/expedition.js';
import { currentAt } from '../../data/chart-life.js';
import { catchMeal, frenzyActive } from './frenzy.js';

const squared=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hunters=new Set(['shoalHunter','ambush','patrol','giant']);
const magmaBeast={...GREAT_SHARK,name:'熔渊巨兽',artKey:'smelt',r:97,damage:24,marks:'#ff945b',color:'#723e34',territory:650};
const preyCount={drift:13,school:12,graze:6,shoalHunter:3,ambush:2,patrol:2,giant:1};
const openGirth=(spec,variant)=>spec.guild==='giant'?Math.round(spec.r*(spec.form==='whale'?2.5:2.18)):
  Math.round(spec.r*[.94,1.19,1.43][spec.tier]*variant);
const wildMaxHp=(spec,r)=>spec.guild==='giant'?Math.round(r*2.2):Math.max(20,Math.round(r*1.15));
const whaleAttack={windup:.68,reach:205,chase:245,lunge:680,length:.64};
const guarded=(p,f)=>f.spec.armour&&!f.armorBroken&&f.stun<=0&&(p.x-f.x)*f.dir>0;
export const canEatWild=(p,f,frenzy=false)=>
  (fitsMouth(p,f,frenzy)||(f.maxHp>0&&f.hp<=f.maxHp*SURVIVAL.biteDownThreshold))&&!guarded(p,f);

export function whalePatrol(terrain,scene,fish){
  const margin=fish.r+56,left=fish.site.from+margin,right=fish.site.to-margin;
  const nearStart=scene.spawn&&squared(fish,scene.spawn)<920**2;
  const preferred=nearStart?fish.x+790:fish.x;
  const free=(at,y)=>!terrain.contains(at,y,margin,2)&&y>scene.waterline+margin;
  let lane=null, score=-Infinity;
  for(const dx of [0,-355,355,-710,710,-1065,1065,-1420,1420]){
    const x=clamp(preferred+dx,left,right);
    for(const dy of [0,-170,170,-340,340,-510,510,-680,680,-850,850,-1020,1020,-1360,1360]){
      const y=fish.y+dy;
      if(!free(x,y))continue;
      let from=x,to=x;
      while(from-112>=Math.max(left,x-900)&&free(from-112,y))from-=112;
      while(to+112<=Math.min(right,x+900)&&free(to+112,y))to+=112;
      const route={x,y,from,to,dir:to-x>=x-from?1:-1};
      const crowded=nearStart&&squared(route,scene.spawn)<940**2;
      if(to-from>=1120&&!crowded)return route;
      const value=to-from-(crowded?260:0);
      if(to-from>=224&&value>score){lane=route;score=value;}
    }
  }
  return lane;
}

export function populateHabitats(game,scene) {
  const env={units:[],schools:[],remains:[],ink:[],active:[],threats:[],clock:0,hunts:0,meals:0};
  if(!scene.habitats)return env;
  const rng=new RNG(`${game.seed}:${scene.theme}:habitats`);
  const stations=scene.openWater?[...scene.habitats,...scene.migrants,...(scene.deepShoals??[]),...(scene.landmarkShoals??[])]:scene.habitats;
  for(const [siteIndex,site] of stations.entries()){
    const flow=game.entities.hazards.find(h=>h.habitat===site.id);
    for(const [i,key] of site.animals.entries()){
      const spec=key==='greatShark'?GREAT_SHARK:key==='magmaBeast'?magmaBeast:WILDLIFE[key], group={x:site.x,y:site.y,n:0,phase:scene.openWater?rng.range(0,Math.PI*2):0};
      env.schools.push(group);
      const baseX=site.x+(i-2)*(site.deepShoal?62:173);
      const baseY = scene.openWater ? Math.max(scene.waterline+75,Math.min(floorAt(baseX,scene)-100,site.y+(i-1)*(site.deepShoal?42:124))) : i===0
        ? Math.max(1500,site.entryY-160)
        : Math.min(floorAt(baseX,scene)-70,site.y+rng.range(-185,195));
      const count=site.landmark&&spec.guild==='giant'?1:site.deepShoal?spec.guild==='school'?4:2:
        scene.openWater&&spec.guild!=='giant'?Math.ceil(preyCount[spec.guild]*(site.migrant?1.33:1.52)):preyCount[spec.guild];
      for(let j=0;j<count;j++){
        const span=site.deepShoal?215:scene.openWater?420:200;
        const x=baseX+rng.range(-span,span),r=scene.openWater?openGirth(spec,rng.range(.9,1.12)):spec.r;
        const y=Math.max((scene.waterline??0)+r,baseY+rng.range(-110,110));
        const maxHp=scene.openWater?wildMaxHp(spec,r):0;
        const golden=scene.openWater&&spec.guild!=='giant'&&!spec.spiny
          &&((j===0&&i===1&&!site.migrant)||rng.next()<FRENZY.goldenChance);
        const fish={id:'wild-'+siteIndex+'-'+i+'-'+j,key,spec,site,group,flow,x,y,prevX:x,prevY:y,
          r,vx:0,vy:0,dir:rng.int(0,1)?1:-1,phase:rng.range(0,Math.PI*2),
          time:0,age:0,cd:rng.range(0,R.contactCooldown),stun:0,dead:0,target:null,mode:'roam',fed:0,
          maxHp,hp:maxHp,hitFlash:0,enraged:0,armorBroken:false,armourHits:0,golden,charmed:0,rallyTarget:null};
        game.terrain.resolve(fish,fish.r,2);
        if(scene.openWater&&spec.territory){
          fish.patrol=whalePatrol(game.terrain,scene,fish);
          if(fish.patrol){
            fish.x=fish.patrol.x;fish.y=fish.patrol.y;fish.vx=fish.vy=0;fish.dir=fish.patrol.dir;
          }
        }
        fish.facing=fish.dir;
        fish.homeX=fish.prevX=fish.x;fish.homeY=fish.prevY=fish.y;
        env.units.push(fish);
      }
    }
    // Each cache is out of the main progression. Two ledges below each habitat
    // entrance guarantee recovery options for exploration on higher pressures.
    if(site.migrant)continue;
    const first=game.terrain.resolve({x:site.x-230,y:site.y+120},18,2);
    const second=game.terrain.resolve({x:site.x+130,y:site.entryY},18,2);
    game.entities.pickups.push({id:site.id+'-cache',key:site.reward,...first,collected:false,habitat:true});
    game.entities.pickups.push({id:site.id+'-ledge',key:'heal',...second,collected:false,habitat:true});
  }
  return env;
}

function command(f,x,y,speed,dt,agility=0) {
  const dx=x-f.x,dy=y-f.y,len=Math.hypot(dx,dy)||1;
  const easing=Math.min(1,agility?agility*dt:R.turnRate*dt*(f.mode==='attack'?4:1));
  f.vx+=(dx/len*speed-f.vx)*easing;
  f.vy+=(dy/len*speed-f.vy)*easing;
  f.x+=f.vx*dt;f.y+=f.vy*dt;
  if(Math.abs(f.vx)>5)f.dir=Math.sign(f.vx);
}
function lineClear(game,a,b,radius=5) {
  for(const t of [.25,.5,.75])if(game.terrain.contains(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,radius,2))return false;
  return true;
}
function bitePathClear(game,from,to) {
  const samples=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/10));
  for(let i=1;i<=samples;i++){
    const t=i/samples;
    if(game.terrain.contains(from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t,3,2))return false;
  }
  return true;
}
function preyFor(game,env,f) {
  const valid=FOOD_WEB[f.spec.guild];
  if(!valid)return null;
  let best=null, nearest=R.senseRadius**2;
  for(const other of env.active){
    if(other===f||other.dead||other.frenzyMeal||other.site!==f.site)continue;
    const chain=f.site.contractChain?f.site.animals:null;
    if(chain?chain.indexOf(f.key)!==chain.indexOf(other.key)+1:!valid.includes(other.spec.guild)||other.r>=f.r*.82)continue;
    const d=squared(other,f);
    if(d<nearest&&lineClear(game,f,other)){best=other;nearest=d;}
  }
  return best;
}
function recover(f) { f.mode='recover';f.age=0;f.target=null;f.cd=R.recoverTime; }
function spawnEdibleRemains(env,f,count=1){
  for(let i=0;i<count;i++){
    const a=i*2.1+(f.phase??0),dist=count>1?28+i*18:0;
    env.remains.push({
      x:f.x+Math.cos(a)*dist,y:f.y+Math.sin(a)*dist,t:SURVIVAL.remainLife,
      r:Math.max(11,Math.min(22,f.r*.42)),site:f.site,color:f.spec.marks,
      edible:true,food:Math.max(7,Math.round((f.spec.food||8)*.65)),
      mem:Math.max(6,Math.round((f.spec.mem||6)*.8)),pearls:count>1||f.r>=32?1:0,
    });
  }
}
function consume(game,env,f,by,golden=false,bittenDown=false) {
  f.dead=R.respawnSeconds;f.target=null;f.mode='roam';f.vx=f.vy=0;f.charmed=0;f.rallyTarget=null;
  const open=Boolean(game.scene.openWater);
  if(by==='player'){
    const isGolden=golden||Boolean(f.golden);
    env.remains.push({x:f.x,y:f.y,t:3,r:f.r,site:f.site,color:f.spec.marks});
    if(open&&f.spec.guild==='giant')spawnEdibleRemains(env,f,3);
    if(f.golden){
      game.pearls+=FRENZY.goldenPearls;
      game.stats.goldenEaten=(game.stats.goldenEaten??0)+1;
    }
    if(f.spec.pearls)game.pearls+=f.spec.pearls;
    if(f.spec.guild==='giant')game.stats.giants=(game.stats.giants??0)+1;
    if(bittenDown)game.stats.bittenDown=(game.stats.bittenDown??0)+1;
    if(golden&&frenzyActive(game)){
      game.stats.frenzyKills=(game.stats.frenzyKills??0)+1;
      if(game.stats.frenzyKills%3===0)game.pearls++;
    }
    game.addMem(f.spec.mem,f.spec.food,f.key,f.golden?FRENZY.goldenCharge:0,f.r);game.stats.eaten++;
    game.emit('eat',{kind:f.key,mem:f.spec.mem,x:f.x,y:f.y,combo:game.player.combo,
      wildlife:true,golden:isGolden,giant:f.spec.guild==='giant',size:f.r});
  }else{
    if(open)spawnEdibleRemains(env,f,1);
    else env.remains.push({x:f.x,y:f.y,t:3,r:f.r,site:f.site,color:f.spec.marks});
    env.meals++;by.fed++;by.cd=R.contactCooldown;recover(by);
    if(squared(by,game.player)<R.senseRadius**2)
      game.emit('habitat.predation',{hunter:by.key,prey:f.key,x:f.x,y:f.y});
  }
}
const eatGold=(game,prey)=>consume(game,game.habitat,prey,'player',true,!fitsMouth(game.player,prey,true));
function clearHunt(f) { f.mode='roam';f.age=0;f.target=null; }
function pressure(game,env,f,dt) {
  const p=game.player,s=f.spec,target=f.target;
  if(f.mode==='recover'){
    if(f.cd<=0)clearHunt(f);
    command(f,f.homeX,f.homeY,s.speed/2,dt);return true;
  }
  const range=game.scene.openWater?1.8:1;
  if(!target||target.dead||target.frenzyMeal||target.inkTime>0||f.age>R.seekSeconds*range||Math.abs(f.x-f.homeX)>R.chaseLimit*range){
    if(target||f.mode!=='roam')recover(f);
    return false;
  }
  const at=squared(f,target);
  const chasing=game.scene.openWater&&target===p;
  const whale=chasing&&Boolean(s.territory);
  const windup=whale?whaleAttack.windup:chasing?OPEN_HUNT.tell:R.alertTime;
  if(f.mode==='hunt'&&at<(f.r+target.r+(whale?whaleAttack.reach:chasing?OPEN_HUNT.strike:34))**2){
    f.mode='tell';f.age=0;f.tellX=target.x;f.tellY=target.y;f.windup=windup;
    if(target===p)game.emit('fish.tell',{kind:s.charge?'royal':'abyss',predator:f.key,windup,x:f.x,y:f.y});
  }
  const chase=whale?whaleAttack.chase:chasing?Math.max(s.speed*R.huntSpeed,OPEN_HUNT.chase[s.guild]??0):s.speed*R.huntSpeed;
  if(f.mode==='tell'){
    // Open-sea predators keep closing while their jaws open; the tell is the cue to sprint.
    if(whale){
      f.tellX=p.x;f.tellY=p.y;
      command(f,p.x,p.y,chase*.16,dt,OPEN_HUNT.agility);
    }else if(chasing)command(f,p.x,p.y,chase,dt,OPEN_HUNT.agility);
    else{f.vx*=.8;f.vy*=.8;}
    if(f.age>=windup){
      f.mode='attack';f.age=0;
      if(whale){
        // Commit to a heading so a player who dodges the tell can escape.
        const dx=p.x+p.vx*.18-f.x,dy=p.y+p.vy*.18-f.y;
        const length=Math.hypot(dx,dy)||1;
        f.tellX=f.x+dx/length*540;f.tellY=f.y+dy/length*540;
      }
      if(target===p)game.emit('fish.attack',{kind:s.charge?'royal':'abyss',predator:f.key,x:f.x,y:f.y});
    }
    return true;
  }
  if(f.mode==='attack'){
    // The lunge homes on where the player is heading, not where it was.
    if(chasing&&!whale){f.tellX=p.x+p.vx*OPEN_HUNT.lead;f.tellY=p.y+p.vy*OPEN_HUNT.lead;}
    command(f,f.tellX,f.tellY,whale?whaleAttack.lunge:chasing?chase*OPEN_HUNT.lungeMul:s.speed*(s.charge?2.6:2.1),dt,chasing?OPEN_HUNT.attackAgility:0);
    if((!whale||f.age>=.085)&&squared(f,target)<(f.r+target.r+R.preyReach)**2&&lineClear(game,f,target)){
      if(target===p){game.damagePlayer((s.damage??5)*(chasing?OPEN_HUNT.damageMul:1),f.key,f);recover(f);}
      else consume(game,env,target,f);
    }else if(f.age>=(whale?whaleAttack.length:chasing?OPEN_HUNT.attackTime:R.attackTime))recover(f);
    return true;
  }
  command(f,target.x,target.y,chase,dt,chasing?OPEN_HUNT.agility:0);
  return true;
}

function roam(game,env,f,dt) {
  const p=game.player,s=f.spec,d=squared(f,p),home=f.site;
  const lane=f.patrol;
  if(lane){
    if(lane.dir>0&&f.x>=lane.to-45)lane.dir=-1;
    else if(lane.dir<0&&f.x<=lane.from+45)lane.dir=1;
    command(f,lane.dir>0?lane.to:lane.from,lane.y+Math.sin(f.time*.75+f.phase)*21,lane.migrationSpeed??s.cruiseSpeed,dt);
    return;
  }
  const threat=env.active.find(other=>other.target===f&&!other.dead&&squared(other,f)<R.wakeRadius**2);
  const startled= p.dashing&&d<R.wakeRadius**2;
  if(threat||startled){
    const from=threat??p;
    if(s.ink&&f.inkTime<=0&&!f.cd){
      f.inkTime=2.2;f.cd=R.contactCooldown+R.recoverTime;
      env.ink.push({x:f.x,y:f.y,t:f.inkTime});
    }
    command(f,f.x+(f.x-from.x),f.y+(f.y-from.y),s.speed*R.fleeSpeed,dt);
    return;
  }
  if(s.guild==='graze'){
    const remain=env.remains.find(item=>item.site===home&&squared(item,f)<R.senseRadius**2);
    if(remain){command(f,remain.x,remain.y,s.speed*1.3,dt);if(squared(remain,f)<f.r**2)remain.t=0;return;}
    const x=f.homeX+Math.sin(f.time*.45+f.phase)*130;
    const floor=floorAt(x,game.scene)-f.r-32;
    const bottom=s.form==='crab'||s.form==='shell';
    const y=bottom?Math.max(f.homeY,Math.min(f.homeY+380,floor)):Math.min(f.homeY+100,floor);
    command(f,x,y,s.speed,dt);return;
  }
  if(s.guild==='school'){
    const group=f.group;
    const phase=f.time/R.migrationSeconds+f.phase;
    const centerX=group.n>1 ? (group.x-f.x)/(group.n-1) : f.homeX;
    const centerY=group.n>1 ? (group.y-f.y)/(group.n-1) : f.homeY;
    if(game.scene.openWater){
      const leg=f.time*.062+group.phase, width=home.deepShoal?390:home.migrant?1220:610;
      const x=home.x+Math.sin(leg)*width+(f.homeX-home.x)*.62;
      const y=home.y+Math.sin(leg*.69)*(home.deepShoal?85:250)+(f.homeY-home.y)*.62;
      command(f,centerX*.26+x*.74,centerY*.26+y*.74,s.speed*1.19,dt);
    }else command(f,centerX*.68+f.homeX*.32+Math.cos(phase)*128,
      centerY*.68+f.homeY*.32+Math.sin(phase*2)*44,s.speed,dt);
    return;
  }
  const stretch=s.guild==='ambush'?36:s.guild==='giant'?310:176;
  if(game.scene.openWater&&(s.guild==='giant'||s.guild==='patrol')){
    const giant=s.guild==='giant', phase=f.time*(giant?.037:.11),range=giant?1560:650;
    command(f,f.homeX+Math.sin(phase)*range,f.homeY+Math.sin(phase*.76)*(giant?300:195),s.speed*1.16,dt);
  }else command(f,f.homeX+Math.cos(f.time*.43+f.phase)*stretch,f.homeY+Math.sin(f.time*.8+f.phase)*88,s.speed,dt);
}

function driftInWater(f,dt){
  const h=f.flow;
  if(!h||Math.abs(f.x-h.x)>h.w/2||Math.abs(f.y-h.y)>h.h/2)return;
  const drag=dt*(f.spec.guild==='giant'?.13:.6);
  if(h.kind==='current'||h.kind==='reverseCurrent')f.x+=T.hazards.flow*drag*(h.kind==='reverseCurrent'?-1:1);
  if(h.kind==='upcurrent'||h.kind==='thermalVent'&&h.active)f.y-=T.hazards.upflow*drag;
  if(h.kind==='downcurrent'||h.kind==='weightCurrent')f.y+=T.hazards.downflow*drag;
}

function rallySwim(game,env,f,dt){
  const p=game.player,target=f.rallyTarget;
  if(target&&!target.dead&&target.hp>0&&squared(target,p)<720**2){
    command(f,target.x,target.y,470,dt,10);
    if(squared(f,target)<(f.r+target.r+14)**2){
      target.hp=Math.max(0,target.hp-OPEN_HUNT.rallyDamage);
      target.hitFlash=.18;
      if(target.mode==='tell')target.age=Math.max(0,target.age-.12);
      game.stats.rallyHits=(game.stats.rallyHits??0)+1;
      game.emit('wild.hurt',{kind:target.key,amount:OPEN_HUNT.rallyDamage,rally:true,x:target.x,y:target.y,hp:target.hp,maxHp:target.maxHp});
      f.rallyTarget=null;
      if(target.hp<=0)consume(game,env,target,'player',false,true);
    }
    return;
  }
  f.rallyTarget=null;
  const angle=f.phase+f.time*2.6,orbit=p.r+34+(f.r%13)*2;
  const tx=p.x+Math.cos(angle)*orbit-p.dir*18,ty=p.y+Math.sin(angle)*orbit*.75;
  command(f,tx,ty,Math.max(360,Math.hypot(p.vx,p.vy)*1.12),dt,7.5);
}

export function tickHabitats(game,dt) {
  const env=game.habitat;
  if(!env?.units.length)return;
  const open=game.scene.openWater,p=game.player,near=(open?1350:R.activeRadius)**2;
  const trait=FORMS[p.form],inFrenzy=frenzyActive(game),lure=p.buffs.find(b=>b.key==='planktonLure');
  for(const group of env.schools){group.x=group.y=group.n=0;}
  env.active.length=0;
  env.threats.length=0;
  for(const f of env.units){
    if(f.frenzyMeal)continue;
    if(f.dead>0){
      f.dead=Math.max(.001,f.dead-dt);
      if(f.dead<=.001&&((p.x-f.homeX)**2+(p.y-f.homeY)**2)>R.respawnDistance**2){
        f.dead=0;f.x=f.prevX=f.homeX;f.y=f.prevY=f.homeY;
        f.hp=f.maxHp;f.enraged=0;f.hitFlash=0;f.armorBroken=false;f.armourHits=0;f.charmed=0;f.rallyTarget=null;
      }
      continue;
    }
    if(!f.patrol?.migrationSpeed&&squared(f,p)>near+(open?f.r*f.r*18:0)){if(f.target)clearHunt(f);if(f.charmed>0)f.charmed=0;continue;}
    env.active.push(f);f.group.x+=f.x;f.group.y+=f.y;f.group.n++;
  }
  for(let i=env.remains.length-1;i>=0;i--){
    const rem=env.remains[i];
    rem.t-=dt;
    if(rem.edible){
      rem.y=Math.max((game.scene.waterline??0)+16,rem.y-10*dt);
      const pull=p.r+rem.r+(inFrenzy?FRENZY.reach+24:18);
      if(squared(rem,p)<=pull*pull){
        rem.t=0;
        game.pearls+=rem.pearls??0;
        game.stats.scavenged=(game.stats.scavenged??0)+1;
        game.stats.eaten++;
        game.addMem(rem.mem,rem.food,'remains',0,rem.r);
        game.emit('eat',{kind:'remains',mem:rem.mem,x:rem.x,y:rem.y,combo:p.combo,wildlife:true,golden:inFrenzy,size:rem.r});
      }
    }
    if(rem.t<=0)env.remains.splice(i,1);
  }
  for(let i=env.ink.length-1;i>=0;i--)if((env.ink[i].t-=dt)<=0)env.ink.splice(i,1);
  env.clock-=dt;
  if(env.clock<=0){
    env.clock=R.huntInterval;
    let hunts=env.active.reduce((total,f)=>total+Number(Boolean(f.target)),0);
    const hidden=game.targetGrace>0||p.buffs.some(buff=>buff.key==='smoke')||inFrenzy;
    for(const f of env.active){
      if(f.cd>0||f.stun>0||f.charmed>0||f.mode!=='roam'||!FOOD_WEB[f.spec.guild])continue;
      if(f.patrol?.migrationSpeed&&!(f.enraged>0))continue;
      if(open&&f.spec.territory){
        const range=f.spec.territory+(f.enraged>0?240:0);
        if(!hidden&&p.y>game.scene.waterline+165&&squared(f,p)<range**2&&lineClear(game,f,p,f.r*.58)){
          f.target=p;f.mode='hunt';f.age=0;env.hunts++;
        }
        if(f.target||!f.site.contractChain)continue;
      }
      if(hunts>=(open?OPEN_HUNT.maxHunts:R.maxHunts))continue;
      const aggressive=hunters.has(f.spec.guild);
      const hostile=!f.spec.peaceful||f.enraged>0;
      const canThreaten=aggressive&&hostile&&!hidden&&f.spec.damage&&(open?!fitsMouth(p,f):f.spec.tier<0||f.spec.tier>p.tier)
        &&squared(f,p)<(open?OPEN_HUNT.sense:R.senseRadius*.82)**2&&lineClear(game,f,p);
      f.target=canThreaten?p:preyFor(game,env,f);
      if(f.target&&(!aggressive&&squared(f,f.target)>(f.r+f.target.r+32)**2))f.target=null;
      if(f.target){f.mode='hunt';f.age=0;hunts++;env.hunts++;}
    }
  }
  for(const f of env.active){
    if(f.dead||f.frenzyMeal)continue;
    f.prevX=f.x;f.prevY=f.y;
    f.time+=dt;f.age+=dt;f.cd=Math.max(0,f.cd-dt);
    f.hitFlash=Math.max(0,(f.hitFlash??0)-dt);
    f.enraged=Math.max(0,(f.enraged??0)-dt);
    f.charmed=Math.max(0,(f.charmed??0)-dt);
    f.inkTime=Math.max(0,(f.inkTime??0)-dt);
    const stunned=f.stun>0;
    if(stunned){
      f.stun=Math.max(0,f.stun-dt);
      if(!open)continue;
    }else if(f.charmed>0){
      rallySwim(game,env,f,dt);
      game.terrain.resolve(f,f.r,2);
      continue;
    }
    if(!stunned){
      if(f.target===p&&(game.targetGrace>0||inFrenzy||p.buffs.some(buff=>buff.key==='smoke')))recover(f);
      if(f.patrol?.migrationSpeed&&!(f.enraged>0)){
        if(f.target||f.mode!=='roam')clearHunt(f);
        roam(game,env,f,dt);
      }else if(!pressure(game,env,f,dt))roam(game,env,f,dt);
      if(lure&&canEatWild(p,f,inFrenzy)&&squared(f,p)<lure.radius**2&&lineClear(game,p,f)){
        const distance=Math.hypot(p.x-f.x,p.y-f.y)||1,pull=Math.min(1,185*dt/distance);
        f.x+=(p.x-f.x)*pull;f.y+=(p.y-f.y)*pull;
      }
      if(open&&(f.target===p||f.enraged>0)&&!fitsMouth(p,f))env.threats.push(f);
      driftInWater(f,dt);
      if (f.site.landmark && game.scene.chartCurrents.length && !f.spec.territory) {
        const current = currentAt(game.scene.chartCurrents, f.x, f.y, game.time);
        if (current) {
          const drag = f.spec.guild === 'drift' ? .75 : .28;
          f.x += current.x * drag * dt;
          f.y += current.y * drag * dt;
        }
      }
    }
    // Tide form wake pulls small edible fish while sprinting.
    if(open&&p.dashing&&trait?.wakePull&&canEatWild(p,f,inFrenzy)){
      const d2=squared(f,p),pullR=trait.wakePull+p.r+f.r;
      if(d2<pullR*pullR&&d2>1){
        const d=Math.sqrt(d2),pull=Math.min(1,220*dt/d);
        f.x+=(p.x-f.x)*pull;f.y+=(p.y-f.y)*pull;
      }
    }
    f.x=clamp(f.x,f.site.from+f.r,f.site.to-f.r);
    f.y=Math.max(f.y,f.patrol?0:f.site.entryY-280,(game.scene.waterline??0)+f.r);
    game.terrain.resolve(f,f.r,2);
    const looking=f.mode==='tell'?Math.sign(f.tellX-f.x)||f.dir:f.dir;
    f.facing+=(looking-f.facing)*Math.min(1,dt*(f.spec.territory?5.5:10));
    if(game.ended)return;
    const gold=inFrenzy&&canEatWild(p,f,true);
    const reach=p.r+f.r+(gold?FRENZY.reach:p.biteWindow>0?R.biteReach+(p.biteReach??0):0);
    // Broad phase also covers the player's travel this frame. Only nearby
    // wildlife needs its animated outline sampled; target size stays unchanged.
    const contactRange=f.r*2.55+p.r*4+(p.biteReach??0);
    const nearBody=open&&!gold&&(p.biteWindow>0||p.dashing||fitsMouth(p,f))
      &&Math.abs(p.x-f.x)<=contactRange+Math.abs(p.x-p.prevX)+Math.abs(f.x-f.prevX)
      &&Math.abs(p.y-f.y)<=contactRange+Math.abs(p.y-p.prevY)+Math.abs(f.y-f.prevY);
    const point=nearBody?wildBiteContact(p,f,game.time):null;
    const mouth=point&&inMouth(p,point,p.biteWindow>0);
    if(!mouth&&squared(f,p)>reach*reach)continue;
    if(mouth?!bitePathClear(game,p,point):!lineClear(game,p,f))continue;
    if(mouth&&p.dashing&&!p.biteWindow)tryDashBite(game,point,f);
    if(gold){catchMeal(game,f,eatGold);continue;}
    // Armour form sprint stuns medium/small creatures on collision.
    if(open&&p.dashing&&trait?.ramStun&&f.r<=p.r*1.35&&f.stun<=0){
      f.stun=trait.ramStun;recover(f);
    }
    const bite=p.biteWindow>0&&(!open||mouth), pass=guarded(p,f);
    const edible=open?canEatWild(p,f,false):f.spec.tier>=0&&p.tier>=f.spec.tier;
    const passive=open?mouth&&swimMeal(p,f,point):f.spec.tier===0;
    if(edible&&!pass&&(bite||passive&&!f.spec.spiny)
      &&(!bite||!p.hitIds.has(f.id))){
      if(bite)p.hitIds.add(f.id);
      const execute=open&&!fitsMouth(p,f);
      consume(game,env,f,'player',false,execute);
      if(game.evolutionTimer>0)return;
    }else if(open&&bite&&!p.hitIds.has(f.id)&&f.maxHp>0){
      // Bite-down: chip bigger prey and giants until they can be swallowed or slain.
      p.hitIds.add(f.id);
      const back=isBehind(p,f);
      let dmg=biteDamage(p,{...f,action:f.mode==='recover'?'recover':f.mode,stun:f.stun});
      if(pass){
        dmg*=.4;f.armourHits=(f.armourHits??0)+1;
        if(f.armourHits>=2){f.armorBroken=true;f.stun=1.4;game.emit('fish.crack',{kind:f.key,x:f.x,y:f.y});}
      }
      f.hp=Math.max(0,f.hp-dmg);f.hitFlash=.24;f.enraged=OPEN_HUNT.enragedTime;
      for(const ally of env.active)if(ally.charmed>0&&!ally.rallyTarget)ally.rallyTarget=f;
      game.emit('wild.hurt',{kind:f.key,amount:dmg,back,x:point.x,y:point.y,hp:f.hp,maxHp:f.maxHp});
      game.emit('bite',{hit:true,target:f.key,x:point.x,y:point.y});
      game.hitstop=T.player.hitstop*.65;
      if(f.hp<=0){
        consume(game,env,f,'player',false,true);
        if(game.evolutionTimer>0)return;
      }else if(hunters.has(f.spec.guild)&&f.stun<=0){
        f.target=p;f.mode='hunt';f.age=0;
      }
    }else if(!stunned&&f.spec.spiny&&!f.cd){
      f.cd=R.contactCooldown;game.damagePlayer(f.spec.damage??5,f.key,f);
    }else if(!stunned&&open&&!inFrenzy&&!edible&&!f.spec.territory&&hunters.has(f.spec.guild)&&(!f.spec.peaceful||f.enraged>0)
      &&f.spec.damage&&!f.cd&&squared(f,p)<(p.r+f.r*.85)**2){
      f.cd=R.contactCooldown;
      game.damagePlayer((f.spec.damage??8)*OPEN_HUNT.damageMul*OPEN_HUNT.contactMul,f.key,f);
    }
  }
}

export function singToHabitats(game,quality,radius){
  if(!game.habitat?.units.length)return;
  const p=game.player,open=Boolean(game.scene.openWater);
  const rallyCap=FORMS[p.form]?.rallyCap??8;
  const wildlife=open?game.habitat.units:game.habitat.active;
  let rallied=wildlife.filter(f=>f.charmed>0).length;
  for(const f of wildlife){
    if(f.dead||f.frenzyMeal)continue;
    const d2=squared(f,p);
    if(d2>(radius*1.2)**2||open&&!lineClear(game,p,f))continue;
    if(open&&quality!=='Miss'&&rallied<rallyCap&&!f.charmed&&!f.spec.spiny
      &&['drift','school','graze'].includes(f.spec.guild)&&f.r<=24&&d2<=(radius*1.2)**2){
      f.charmed=OPEN_HUNT.rallyDuration;f.target=null;f.mode='roam';rallied++;
      continue;
    }
    if(d2>radius*radius)continue;
    f.stun=quality==='Perfect'?T.fish.stunPerfect:quality==='Good'?T.fish.stunGood:0;
    if(f.stun)recover(f);
  }
}

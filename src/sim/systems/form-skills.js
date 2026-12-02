import { FORMS } from '../../data/forms.js';
import { clamp, distance, normalize, pointSegmentDistance } from '../math.js';
import { duelFrame, duelToWorld } from './duel-stage.js';
import { damageBoss } from './combat.js';

const turn=(dir,angle)=>({x:dir.x*Math.cos(angle)-dir.y*Math.sin(angle),y:dir.y*Math.cos(angle)+dir.x*Math.sin(angle)});
const aim=({input,player:p})=>input.x||input.y?normalize(input.x||0,input.y||0):{x:Math.cos(p.angle??0),y:Math.sin(p.angle??0)};
const along=(point,dir,len)=>({x:point.x+dir.x*len,y:point.y+dir.y*len});
const angle=dir=>Math.atan2(dir.y,dir.x);
const living=f=>!f.dead&&!f.frenzyMeal&&f.hp>0;
const foes=game=>game.habitat?.units??[];
const tracks=(a,b,target,padding)=>distance(a,target)<=distance(a,b)+target.r+padding&&pointSegmentDistance(target,a,b)<=target.r+padding;

function clearDistance(game,start,dir,len,r){
  // Frequent samples also cover thin interior walls while moving at dash speed.
  const slices=Math.ceil(len/Math.max(5,r*.5));
  for(let i=1;i<=slices;i++){
    const point=along(start,dir,len*i/slices);
    if(game.terrain.contains(point.x,point.y,r,game.player.tier))return len*(i-1)/slices;
  }
  return len;
}

function visible(game,from,to){
  const len=distance(from,to);
  return clearDistance(game,from,normalize(to.x-from.x,to.y-from.y),len,5)>=len;
}

function strike(game,cast,target,amount,stun=0){
  if(cast.hit.has(target))return false;
  cast.hit.add(target);
  const p=game.player;
  const damage=amount*Math.sqrt((p.biteMul??1)*(p.powerMul??1));
  if(target===game.boss){
    if(!damageBoss(game,damage))return false;
    if(stun&&!target.down){
      target.attack=null;
      target.stun=Math.max(stun,target.stun);
      target.recovery=Math.max(stun,target.recovery);
    }
  }else{
    const actual=Math.min(target.hp-1,damage);
    target.hp-=Math.max(0,actual);target.hitFlash=.24;
    if(stun){
      target.mode='recover';target.age=0;target.target=null;
      target.cd=Math.max(.65,target.cd??0);
      target.stun=Math.max(stun,target.stun??0);
    }
    if(actual>0)game.emit('wild.hurt',{kind:target.key,amount:actual,x:target.x,y:target.y,hp:target.hp,maxHp:target.maxHp,ability:true});
  }
  return true;
}

function candidates(game,test){
  const result=foes(game).filter(f=>living(f)&&test(f));
  if(game.boss&&!game.boss.down&&!game.boss.hidden&&test(game.boss))result.push(game.boss);
  return result;
}

function tell(game,key,phase,point,dir,options={}){
  const {player:p}=game;
  const flash={key,phase,x:point.x,y:point.y,angle:angle(dir),age:0,life:.48,...options};
  p.formBursts.push(flash);
  game.emit(phase==='block'?'form.block':'form.impact',flash);
}

function castAt(game,key,phase,dir,options={}){
  const p=game.player;
  const previous=p.formCast;
  if(key==='prism'&&options.second&&previous?.ribbonEnd){
    tell(game,key,'dashAfter',previous.ribbonEnd,previous.dir,{size:previous.travel+62,life:.29});
  }
  p.formCast={key,phase,x:p.x,y:p.y,dir,age:0,travel:0,hit:new Set(),...options};
  game.emit('form.skill',{key,phase,x:p.x,y:p.y});
  return p.formCast;
}

function releaseCoral(game,cast,skill){
  const {player:p}=game,strength=clamp(cast.age/skill.charge,.12,1);
  const radius=skill.range*(.48+strength*.52),spread=.49;
  const cone=t=>{
    const d=distance(p,t);
    return d<=radius+(t.r??0)&&((t.x-p.x)*cast.dir.x+(t.y-p.y)*cast.dir.y)>=d*Math.cos(spread)-(t.r??0)&&visible(game,p,t);
  };
  for(const target of candidates(game,cone))strike(game,cast,target,skill.damage*(.34+strength*.66),strength>.91?1.12:.17);
  if(strength>.91&&game.boss){
    game.boss.bullets=game.boss.bullets.filter(bullet=>!cone(bullet));
    const duel=game.boss.duel;
    if(duel?.id===1){
      const frame=duelFrame(game.scene,duel);
      duel.shots=duel.shots.filter(q=>!cone({...duelToWorld(frame,q.x,q.y),r:10*frame.scale}));
    }
  }
  tell(game,'coral','blast',p,cast.dir,{size:radius,strength});
  p.formSkillCd=skill.cooldown;
  p.formCast=null;
}

function placeStar(game,dir,skill){
  const p=game.player,reach=clearDistance(game,p,dir,skill.range,18);
  const target=along(p,dir,reach);
  castAt(game,'astral','vortex',dir,{...target});
  tell(game,'astral','seed',target,dir);
}

function detonateStar(game,cast,skill){
  for(const target of candidates(game,t=>distance(cast,t)<=skill.radius+t.r&&visible(game,cast,t))){
    strike(game,cast,target,skill.damage,1.3);
  }
  tell(game,'astral','detonate',cast,cast.dir,{size:skill.radius,life:.72});
  game.player.formCast=null;
}

function tickPrism(game,cast,skill,dt){
  const p=game.player;
  const len=Math.min(skill.speed*dt,skill.range-cast.travel);
  const step=clearDistance(game,p,cast.dir,len,p.r);
  const next=along(p,cast.dir,step);
  for(const target of candidates(game,t=>tracks(p,next,t,14)&&visible(game,p,t)))strike(game,cast,target,skill.damage,.45);
  p.formDriven=true;
  if(Math.abs(cast.dir.x)>.06)p.dir=Math.sign(cast.dir.x);
  p.angle=angle(cast.dir);p.dashing=true;p.vx=cast.dir.x*skill.speed;p.vy=cast.dir.y*skill.speed;
  if(!cast.trail.length||distance(p,cast.trail.at(-1))>26){
    cast.trail.push({x:p.x,y:p.y});
    if(cast.trail.length>10)cast.trail.shift();
  }
  cast.travel+=step;
  Object.assign(p,next);
  if(game.scene?.openWater&&p.y<game.scene.waterline)p.airborne=true;
  if(cast.travel>=skill.range-.01||step<len){
    cast.ribbonEnd=next;
    if(step<len)tell(game,'prism','break',p,cast.dir,{life:.36});
    if(cast.queued){
      castAt(game,'prism','dash',cast.queued,{second:true,trail:[]});
      return;
    }
    cast.phase='chain';cast.age=0;p.vx*=.2;p.vy*=.2;p.dashing=false;
  }
}

function tickHook(game,cast,skill,dt){
  const p=game.player,target=cast.target;
  if(!living(target)||!visible(game,p,target)||distance(p,target)>skill.range*1.35||cast.age>1.1){
    p.formCast=null;return;
  }
  const gap=distance(target,p),dir=normalize(p.x-target.x,p.y-target.y);
  const reach=p.r+target.r+5;
  const step=Math.min(Math.max(0,gap-reach),700*dt);
  Object.assign(target,along(target,dir,clearDistance(game,target,dir,step,target.r)));
  target.vx=target.vy=0;target.stun=.18;
  cast.x=target.x;cast.y=target.y;
  if(gap<=reach+1){
    target.stun=.8;
    tell(game,'gold','catch',target,dir,{life:.36});
    p.formCast=null;
  }
}

function tickBlade(game,cast,skill,dt){
  const p=game.player;
  if(cast.phase==='back'&&(distance(cast,p)<skill.speed*dt+18||cast.age>2.3)){
    tell(game,'moon','catch',p,cast.dir,{life:.22});
    p.formCast=null;return;
  }
  const returning=cast.phase==='back';
  const dir=returning?normalize(p.x-cast.x,p.y-cast.y):cast.dir;
  const len=returning?skill.speed*dt:Math.min(skill.range-cast.travel,skill.speed*dt);
  const step=returning?len:clearDistance(game,cast,dir,len,15),next=along(cast,dir,step);
  cast.trail.push({x:cast.x,y:cast.y});
  if(cast.trail.length>11)cast.trail.shift();
  for(const target of candidates(game,t=>tracks(cast,next,t,23)&&visible(game,cast,t))){
    if(strike(game,cast,target,skill.damage,.27))tell(game,'moon','slice',target,dir,{life:.28});
  }
  Object.assign(cast,next);cast.travel+=step;
  if(!returning&&(cast.travel>=skill.range-.01||step<len)){
    cast.phase='back';cast.hit.clear();
  }
}

function tickAnchor(game,cast,skill,dt){
  const p=game.player,len=Math.min(skill.range-cast.travel,skill.speed*dt);
  const step=clearDistance(game,cast,cast.dir,len,9),next=along(cast,cast.dir,step);
  const target=candidates(game,t=>tracks(cast,next,t,9)&&visible(game,cast,t)).sort((a,b)=>distance(a,cast)-distance(b,cast))[0];
  if(target){
    const heavy=target===game.boss||target.spec?.guild==='giant'||target.r>p.r*3.1;
    strike(game,cast,target,skill.damage,heavy?.26:.6);
    tell(game,'gold','latch',target,cast.dir,{life:.38});
    if(heavy){p.formCast=null;return;}
    cast.phase='reel';cast.target=target;cast.age=0;cast.x=target.x;cast.y=target.y;return;
  }
  Object.assign(cast,next);cast.travel+=step;
  if(cast.travel>=skill.range-.01||step<len){
    tell(game,'gold','miss',cast,cast.dir,{life:.3});
    p.formCast=null;
  }
}

function tickShards(game,cast,skill,dt){
  const step=skill.speed*dt;
  for(const shard of cast.shards){
    if(shard.dead)continue;
    const moved=clearDistance(game,shard,shard.dir,step,8),next=along(shard,shard.dir,moved);
    const target=candidates(game,t=>!cast.hit.has(t)&&tracks(shard,next,t,13)&&visible(game,shard,t))
      .sort((a,b)=>distance(a,shard)-distance(b,shard))[0];
    if(target){
      strike(game,cast,target,skill.damage,.85);
      tell(game,'diamond','shatter',target,shard.dir,{life:.48});
    }
    Object.assign(shard,next);shard.dead=Boolean(target)||moved<step;
  }
  cast.travel+=step;
  if(cast.travel>=skill.range||cast.shards.every(shard=>shard.dead))game.player.formCast=null;
}

export function tickFormSkill(game,dt){
  const p=game.player,key=p.form,skill=FORMS[key]?.skill;
  if(!skill)return;
  p.formBursts??=[];
  p.formDriven=false;
  p.formSkillCd=Math.max(0,(p.formSkillCd??0)-dt);
  for(const burst of p.formBursts)burst.age+=dt;
  p.formBursts=p.formBursts.filter(burst=>burst.age<burst.life);
  const previous=Boolean(game.formKeyHeld),held=Boolean(game.input.skill),pressed=held&&!previous;
  game.formKeyHeld=held;
  let cast=p.formCast;
  if(pressed&&cast?.phase==='chain'&&!cast.second){
    castAt(game,key,'dash',aim(game),{second:true,trail:[]});
  }else if(pressed&&cast?.phase==='dash'&&!cast.second){
    cast.queued=aim(game);
  }else if(pressed&&cast?.phase==='vortex'){
    detonateStar(game,cast,skill);
  }else if(pressed&&!cast&&p.formSkillCd===0&&!p.jetAssist){
    p.formSkillCd=skill.cooldown;
    const dir=aim(game);
    switch(key){
      case 'moon': castAt(game,key,'out',dir,{trail:[]});break;
      case 'coral': castAt(game,key,'charge',dir);break;
      case 'prism': castAt(game,key,'dash',dir,{second:false,trail:[]});break;
      case 'gold': castAt(game,key,'shoot',dir);break;
      case 'diamond': castAt(game,key,'guard',dir);break;
      case 'astral': placeStar(game,dir,skill);break;
    }
  }
  cast=p.formCast;
  if(!cast)return;
  cast.age+=dt;
  switch(cast.phase){
    case 'out': case 'back': tickBlade(game,cast,skill,dt);break;
    case 'charge':
      cast.dir=aim(game);
      if(!held)releaseCoral(game,cast,skill);
      else cast.age=Math.min(cast.age,skill.charge);
      break;
    case 'dash': tickPrism(game,cast,skill,dt);break;
    case 'chain':
      if(cast.age>(cast.second?.23:skill.window))p.formCast=null;
      break;
    case 'shoot': tickAnchor(game,cast,skill,dt);break;
    case 'reel': tickHook(game,cast,skill,dt);break;
    case 'guard':
      if(cast.age>skill.window)p.formCast=null;
      break;
    case 'shards': tickShards(game,cast,skill,dt);break;
    case 'vortex':
      if(cast.age>=skill.duration){detonateStar(game,cast,skill);break;}
      for(const fish of foes(game)){
        if(!living(fish)||fish.spec.guild==='giant'||distance(cast,fish)>skill.radius||!visible(game,cast,fish))continue;
        const dir=normalize(cast.x-fish.x,cast.y-fish.y),step=Math.min(distance(cast,fish),255*dt);
        Object.assign(fish,along(fish,dir,clearDistance(game,fish,dir,step,fish.r)));
        fish.stun=Math.max(.08,fish.stun??0);
      }
      break;
  }
}

export function absorbFormHit(game,source){
  const p=game.player,cast=p.formCast;
  if(cast?.phase!=='guard')return false;
  let dir=source?normalize(source.x-p.x,source.y-p.y):cast.dir;
  if(!dir.x&&!dir.y)dir=cast.dir;
  if(dir.x*cast.dir.x+dir.y*cast.dir.y<.16)return false;
  const shards=[-.27,0,.27].map(rotation=>({x:p.x,y:p.y,dir:turn(dir,rotation),dead:false}));
  Object.assign(cast,{phase:'shards',age:0,travel:0,dir,shards});
  p.invuln=.38;
  tell(game,'diamond','block',p,dir,{life:.58});
  return true;
}


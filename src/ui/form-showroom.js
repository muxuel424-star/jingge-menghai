import { FORMS } from '../data/forms.js';
import { formAvailable } from '../sim/expedition.js';
import { Animator } from '../render/animation.js';
import { drawFormPortrait, drawFormHero } from '../render/forms.js';
import { drawFormMagic, drawFormUnderlay } from '../render/form-magic.js';
import { paintSprite } from '../render/habitat-art.js';
import { absorbFormHit, tickFormSkill } from '../sim/systems/form-skills.js';

const percent=ratio=>Math.round(ratio*100)+'%';
const TAU=Math.PI*2;
const legacySkillNames={basic:'瞬发鲸歌',tide:'冲刺尾流',armour:'冲刺撞晕'};
const arenaTargets={
  basic:[[205,-100],[295,-41],[348,66],[182,82]],
  tide:[[125,-101],[214,108],[281,-87]],
  armour:[[235,0],[293,-90]],
  moon:[[265,-5],[413,24]],coral:[[226,-32],[302,36],[154,-128]],
  prism:[[226,5],[405,-155]],gold:[[333,0],[424,0]],
  diamond:[[260,0],[206,64],[225,-64]],astral:[[206,87],[430,76],[453,-63],[301,-140]],
};
const demoDuration={basic:2.9,tide:2.45,armour:2.45,moon:2.5,coral:2.45,prism:2.1,gold:2.75,diamond:2.45,astral:3.02};
const spriteKeys=['porcelainShark','needle','ribbon'];

function previewArena(player){
  Object.assign(player,{x:0,y:0,formSkillCd:0,formCast:null,formBursts:[],formDriven:false,vx:0,vy:0,angle:0,tier:0,r:23,dir:1,dashing:false});
  const units=(arenaTargets[player.form]??[]).map(([x,y],i)=>({
    x,y,r:player.form==='tide'?15:26+i%2*4,key:spriteKeys[player.form==='tide'?1+i%2:i%spriteKeys.length],
    hp:105,maxHp:105,stun:0,hitFlash:0,spec:{guild:'patrol'},
  }));
  return {player,habitat:{units},terrain:{contains:()=>false},scene:{},
    input:{},formKeyHeld:false,emit(){},shot:false};
}

function stepLegacyDemo(game,dt,t,form,animator){
  const {player:p,habitat:{units}}=game;
  if(p.form==='basic'){
    if(t>=.36&&!game.shot){game.shot=true;animator.trigger('pulse');}
    if(!game.shot)return;
    for(const [i,fish] of units.entries()){
      const phase=(t-.36)*1.8+i*TAU/units.length;
      const targetX=Math.cos(phase)*83+24,targetY=Math.sin(phase)*68;
      const ease=1-Math.exp(-dt*3.2);
      fish.x+=(targetX-fish.x)*ease;fish.y+=(targetY-fish.y)*ease;
    }
    return;
  }
  p.dashing=t>.32&&t<1.24;
  p.vx=p.dashing?328:0;
  p.x+=p.vx*dt;
  if(!p.dashing)return;
  for(const fish of units){
    const dx=p.x-fish.x,dy=p.y-fish.y,gap=Math.hypot(dx,dy);
    if(form.wakePull&&gap<p.r+fish.r+form.wakePull&&gap>24){
      const step=Math.min(.64,220*dt/gap);
      fish.x+=dx*step;fish.y+=dy*step;
    }else if(form.ramStun&&gap<p.r+fish.r&&!fish.rammed){
      fish.rammed=true;fish.stun=form.ramStun;fish.hitFlash=.23;
      game.impact={x:fish.x,y:fish.y,time:t};
    }
  }
}

function drawLegacySkill(c,game,t,form){
  const {player:p}=game;
  c.save();
  c.strokeStyle=form.color;
  c.lineCap='round';
  if(p.form==='basic'&&game.shot){
    const phase=(t-.36)/.82;
    for(let i=0;i<3;i++){
      const progress=phase-i*.145;
      if(progress<=0||progress>=1)continue;
      const radius=25+(1-(1-progress)**2)*252;
      c.globalAlpha=(1-progress)*.9;c.lineWidth=4-progress*3;
      c.beginPath();c.arc(p.x,p.y,radius,0,TAU);c.stroke();
    }
  }else if(p.form==='tide'&&p.dashing){
    for(let i=0;i<4;i++){
      const fade=(t*3+i*.19)%1,radius=p.r+fade*form.wakePull;
      c.globalAlpha=(1-fade)*.82;c.lineWidth=2.5;
      c.beginPath();c.ellipse(p.x-34*fade,p.y,radius,radius*.74,0,.57,TAU-.57);c.stroke();
    }
  }else if(p.form==='armour'&&game.impact){
    const {x,y,time}=game.impact,age=(t-time)/.38;
    if(age<1){
      c.globalAlpha=1-age;c.lineWidth=3;
      for(let i=0;i<9;i++){
        const a=i*TAU/9,inner=22+24*age,outer=inner+19*(1-age);
        c.beginPath();c.moveTo(x+Math.cos(a)*inner,y+Math.sin(a)*inner);
        c.lineTo(x+Math.cos(a)*outer,y+Math.sin(a)*outer);c.stroke();
      }
    }
    c.globalAlpha=1;c.fillStyle='#ffe699';
    for(const fish of game.habitat.units){
      if(fish.stun<=0)continue;
      for(let i=0;i<3;i++){
        const a=t*5+i*TAU/3,x=fish.x+Math.cos(a)*21,y=fish.y-26+Math.sin(a)*5;
        c.fillRect(x-1,y-4,2,8);c.fillRect(x-4,y-1,8,2);
      }
    }
  }
  c.restore();
}

export class FormShowroom {
  constructor(renderer){
    this.renderer=renderer;
    this.reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  }
  open(container,key,progress,pearls){
    if(!this.dialog?.isConnected){
      const dialog=document.createElement('dialog');
      dialog.className='form-showroom';
      dialog.setAttribute('aria-labelledby','showroom-title');
      dialog.innerHTML=`<header class="showroom-header">
        <h2 id="showroom-title">大肥鱼形态</h2>
        <div class="showroom-wallet"></div>
        <button class="showroom-close" type="button" data-action="close-forms" aria-label="关闭形态展示">×</button>
      </header>
      <div class="showroom-body">
        <div class="showroom-list" role="group" aria-label="选择预览形态">
          ${Object.entries(FORMS).map(([id,form])=>`<button type="button" data-action="preview-form" data-key="${id}" aria-label="预览${form.name}" style="--card-accent:${form.color}">
            <canvas width="72" height="64" aria-hidden="true"></canvas><span><strong>${form.short}</strong><small></small></span>
          </button>`).join('')}
        </div>
        <div class="showroom-stage">
          <canvas class="showroom-animation" width="620" height="450" role="img" aria-label="大肥鱼技能演示"></canvas>
          <div class="showroom-replay">
            <button type="button" data-action="replay-skill">重播技能</button>
          </div>
        </div>
        <section class="showroom-detail" aria-label="形态数值">
          <h3></h3>
          <dl class="showroom-stats"><div><dt>生命</dt><dd></dd></div><div><dt>咬击</dt><dd></dd></div><div><dt>游速</dt><dd></dd></div></dl>
          <div class="showroom-skill"><strong></strong><p></p></div>
          <div class="showroom-shop"><p role="status"></p><button type="button"></button></div>
        </section>
      </div>`;
      this.dialog=dialog;
      this.cards=[...dialog.querySelectorAll('[data-action="preview-form"]')];
      this.context=dialog.querySelector('.showroom-animation').getContext('2d');
      for(const card of this.cards){
        const {key}=card.dataset,icon=card.querySelector('canvas').getContext('2d'),form=FORMS[key];
        if(!drawFormPortrait(icon,this.renderer.formArt,key,36,32,66)){
          icon.fillStyle=form.color;
          icon.beginPath();icon.ellipse(40,33,16,11,-.2,0,TAU);icon.fill();
          icon.beginPath();icon.moveTo(30,33);icon.lineTo(12,22);icon.quadraticCurveTo(19,35,12,44);icon.closePath();icon.fill();
          icon.fillStyle='#153a52';icon.beginPath();icon.arc(46,30,2.5,0,TAU);icon.fill();
        }
      }
      dialog.addEventListener('close',()=>{if(!dialog.open)cancelAnimationFrame(this.frame);});
      container.append(dialog);
    }
    this.select(key,progress,pearls,true);
    if(this.dialog.open)return;
    this.dialog.showModal();
    this.cards.find(card=>card.dataset.key===this.key)?.focus();
    this.draw(performance.now());
  }
  close(){
    cancelAnimationFrame(this.frame);
    if(this.dialog?.open)this.dialog.close();
  }
  unlocked(){
    const button=this.dialog.querySelector('.showroom-shop button');
    button.classList.remove('showroom-unlocked');
    requestAnimationFrame(()=>button.classList.add('showroom-unlocked'));
  }
  select(key,progress,pearls,reset=false){
    if(!Object.hasOwn(FORMS,key))return;
    const changed=key!==this.key;
    this.key=key;
    this.update(progress,pearls);
    if(changed||reset)this.replay();
  }
  update(progress,pearls){
    if(!this.dialog?.isConnected)return;
    const {key,dialog}=this,form=FORMS[key],owned=formAvailable(progress,key),equipped=progress.form===key;
    dialog.style.setProperty('--form-accent',form.color);
    for(const card of this.cards){
      const id=card.dataset.key,item=FORMS[id];
      card.setAttribute('aria-pressed',String(key===id));
      card.querySelector('small').textContent=progress.form===id?'已装备':formAvailable(progress,id)?'已解锁':item.price?`${item.price} 珍珠`:'Boss 解锁';
    }
    dialog.querySelector('.showroom-wallet').textContent=`珍珠 ${pearls}`;
    dialog.querySelector('.showroom-detail h3').textContent=form.name;
    dialog.querySelectorAll('.showroom-stats dd').forEach((item,i)=>{item.textContent=percent([form.hp,form.bite,form.speed][i]);});
    const skillName=form.skill?.name??legacySkillNames[key];
    this.context.canvas.setAttribute('aria-label',`${form.name} · ${skillName}演示`);
    dialog.querySelector('.showroom-skill strong').textContent=form.skill?`${skillName} · ${form.skill.cooldown} 秒冷却`:skillName;
    dialog.querySelector('.showroom-skill p').textContent=form.skill?.desc??form.desc;
    const shop=dialog.querySelector('.showroom-shop'),button=shop.querySelector('button');
    const requirement=progress.clears<form.unlock?`需击败 ${form.unlock} 个 Boss（${progress.clears}/${form.unlock}）`:
      !owned&&pearls<form.price?`还差 ${form.price-pearls} 珍珠`:'';
    shop.querySelector('p').textContent=requirement;
    button.dataset.key=key;
    button.dataset.action=owned?'equip-form':'buy-form';
    button.disabled=equipped||Boolean(requirement)||(!owned&&!form.price);
    button.textContent=equipped?'当前装备':owned?'装备形态':form.price?`解锁并装备 · ${form.price} 珍珠`:'击败 Boss 后解锁';
  }
  replay(){
    this.animator=new Animator();
    this.demo={form:this.key,biteId:0,airborne:false};
    this.arena=null;
    this.demoTime=0;
    this.start=this.last=performance.now();
  }
  draw(now){
    if(!this.dialog.open)return;
    const c=this.context,{width:w,height:h}=c.canvas,form=FORMS[this.key];
    const time=Math.max(0,(now-this.start)/1000),dt=Math.min(.05,Math.max(0,(now-this.last)/1000));
    this.last=now;
    this.drawCombat(c,w,h,dt,time,form);
    this.frame=requestAnimationFrame(next=>this.draw(next));
  }
  drawCombat(c,w,h,dt,time,form){
    this.demoTime+=dt;
    if(!this.arena||this.demoTime>demoDuration[this.key]){
      this.arena=previewArena(this.demo);
      this.demoTime=0;
    }
    const game=this.arena,p=game.player,t=this.demoTime;
    const between=(start,end)=>t>=start&&t<end;
    const combo=this.key==='prism'&&between(.76,.97),second=this.key==='astral'&&between(1.55,1.75);
    game.input={
      x:combo?.58:1,y:combo?-.82:0,
      skill:this.key==='diamond'?between(.61,.81):this.key==='coral'?between(.22,1.18):between(.24,.44)||combo||second,
    };
    // Use the combat simulation so preview timing and impact match the live cast.
    if(form.skill)tickFormSkill(game,dt);
    else stepLegacyDemo(game,dt,t,form,this.animator);
    const boltX=game.habitat.units[0].x-Math.max(0,t-.14)*320;
    if(this.key==='diamond'&&!game.shot&&boltX<31){
      game.shot=true;absorbFormHit(game,game.habitat.units[0]);
    }
    if(form.skill&&!p.formDriven){p.vx=0;p.vy=0;p.dashing=false;}
    this.animator.step(p,dt);
    c.clearRect(0,0,w,h);
    this.drawPool(c,w,h,time,form.color);
    const reduced=this.reduceMotion.matches,effects=this.renderer.formEffects;
    const impact=!reduced&&p.formBursts.find(b=>b.age<.20&&(b.phase==='blast'||b.phase==='detonate'||b.phase==='block'));
    const shake=impact?Math.sin(impact.age*84)*(1-impact.age/.20)*(impact.phase==='detonate'?5:3):0;
    c.save();
    c.translate((this.key==='basic'?209:this.key==='astral'?105:126)+shake,h*.55+shake*.33);
    c.scale(.84,.84);
    if(form.skill)drawFormUnderlay(c,p,time,effects,reduced);
    for(const fish of game.habitat.units){
      const art=this.renderer.habitats.art.wildlife.get(fish.key)??this.renderer.habitats.art.wildlife.values().next().value;
      fish.hitFlash=Math.max(0,fish.hitFlash-dt);fish.stun=Math.max(0,fish.stun-dt);
      c.save();
      c.translate(fish.x,fish.y+Math.sin(t*4+fish.y)*3);c.scale(-1,1);
      c.globalAlpha=fish.hp<=1?.56:.93;
      if(fish.hitFlash>0)c.filter=`brightness(${1+fish.hitFlash*6})`;
      paintSprite(c,art,0,0,fish.r*2.4,fish.r*2.4*art.h/art.w);
      c.restore();
    }
    if(this.key==='diamond'&&t>.14&&!game.shot){
      const bolt=c.createLinearGradient(boltX,0,boltX+47,0);
      bolt.addColorStop(0,'#fffadd');bolt.addColorStop(.25,'#f5a260');bolt.addColorStop(1,'#b3426100');
      c.fillStyle=bolt;c.beginPath();c.ellipse(boltX+15,0,23,5,0,0,TAU);c.fill();
    }
    drawFormHero(c,this.animator,this.renderer.hero,{...p,r:43},p.x,p.y,this.renderer.formArt);
    if(form.skill)drawFormMagic(c,p,p.x,p.y,time,effects,reduced);
    else drawLegacySkill(c,game,t,form);
    c.restore();
  }
  drawPool(c,w,h,time,color){
    const motion=this.reduceMotion.matches?0:time;
    c.save();
    const floor=c.createRadialGradient(w*.5,h*.83,15,w*.5,h*.83,w*.53);
    floor.addColorStop(0,color+'19');floor.addColorStop(.58,color+'07');floor.addColorStop(1,color+'00');
    c.save();c.translate(0,h*.53);c.scale(1,.36);c.fillStyle=floor;c.fillRect(0,0,w,h*1.35);c.restore();
    c.fillStyle=color;
    for(let i=0;i<35;i++){
      const x=(i*103+33)%w+Math.sin(motion*.67+i)*9,y=(h+(i*73-motion*(9+i%9))%h)%h;
      c.globalAlpha=.08+(i%4)*.08;
      c.beginPath();c.arc(x,y,.55+(i%5)*.41,0,TAU);c.fill();
    }
    c.restore();
  }
}

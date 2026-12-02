import { voyage,nextForm } from '../data/voyage.js';
import { mountVoyage } from './voyage-rail.js';
import { HomeParallax } from '../render/home-parallax.js';
import { getV3Movie } from '../data/v3-movies.js';
import { ABILITIES, ABILITY_GROWTH as GROWTH, EXPEDITION, FORMS, upgradeCost } from '../data/expedition.js';
import { formAvailable } from '../sim/expedition.js';
import { FormShowroom } from './form-showroom.js';
import { drawFormPortrait } from '../render/forms.js';
import coveURL from '../../assets/side/home-cove.webp';
import heroineURL from '../../assets/side/home-heroine.webp';

const MAX=EXPEDITION.upgradeLimit;
const labels={power:'生命 / 伤害 / 体型',bite:'咬击伤害 / 范围 / 张口',speed:'游速 / 冲刺时长'};
const benefit={
  power:level=>`生命 +${GROWTH.health*level}% · 伤害 +${GROWTH.power*level}% · 体型 +${GROWTH.body*level}%`,
  bite:level=>`咬击 +${GROWTH.bite*level}% · 张口 +${GROWTH.mouth*level}%`,
  speed:level=>`游速 +${GROWTH.speed*level}% · 冲刺 +${GROWTH.dashTime*level}%`,
};
const accent={power:'#ffd683',bite:'#a5eeff',speed:'#87ffe1'};
const ink={
  power:'M8 36Q12 25 17 21L24 13Q28 8 33 10L37 13L33 19H26L24 25Q31 20 38 26Q45 30 42 38Q38 45 29 44L15 44Q7 43 8 36Z M10 35Q14 39 19 38 M24 25Q27 28 27 31',
  bite:'M6 22Q15 9 26 10Q38 11 45 22Q38 35 26 38Q14 37 6 25Z M9 21L15 25L18 17L25 24L29 15L34 23L39 17 M11 30L17 27L21 36L27 28L32 34L37 26L40 29',
  speed:'M3 22L18 15L16 11L42 16Q49 20 46 27Q43 32 33 34L15 39L20 30L5 30 M2 38H10 M6 13H12 M38 21H39',
  pearl:'M12 37C3 30 6 19 11 16Q11 9 18 10Q22 4 28 9Q36 6 39 13Q46 14 46 24Q48 33 36 38L30 44H23Z M16 16L24 35 M25 11L27 35 M35 15L31 35 M10 25L21 36 M41 25L34 36',
  sound:'M7 20H15L26 10V41L15 32H7Z M33 18Q43 25 33 33 M39 12Q53 25 39 40',
  mute:'M7 20H15L26 10V41L15 32H7Z M35 20L46 31 M46 20L35 31',
  lock:'M15 23V17C15 5 37 5 37 17V23 M13 23H39V43H13Z M26 29V35',
};
const icon=(name,css='')=>`<canvas class="home-icon ${css}" data-glyph="${name}" width="64" height="64" aria-hidden="true"></canvas>`;
function drawIcon(canvas,name=canvas.dataset.glyph){
  const c=canvas.getContext('2d');
  c.clearRect(0,0,64,64);c.save();c.scale(64/52,64/52);
  c.lineWidth=name==='lock'?3:name==='pearl'?2.15:2.8;c.lineJoin='round';c.lineCap='round';
  c.strokeStyle=name==='pearl'?'#fff0fc':'#a2f6ff';
  const path=new Path2D(ink[name]);
  if(name==='pearl'){
    const gradient=c.createLinearGradient(8,8,41,41);
    gradient.addColorStop(0,'#e6fcff');gradient.addColorStop(.55,'#bfb6ff');gradient.addColorStop(1,'#9d7bd6');
    c.fillStyle=gradient;c.fill(path);
  }
  c.stroke(path);c.restore();
}
const load=url=>{const img=new Image();img.src=url;return img.decode();};
const center=(el,origin)=>{
  const r=el.getBoundingClientRect();
  return {x:r.left+r.width/2-origin.left,y:r.top+r.height/2-origin.top};
};

export class ExpeditionHome {
  constructor(root,renderer){
    this.root=root;
    this.renderer=renderer;
    this.showroom=new FormShowroom(renderer);
    this.reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
    this.animations=new Set();
  }
  prepare(){return Promise.all([load(coveURL),load(heroineURL)]);}
  mount(progress,pearls,settings,result){
    const upgrades=Object.entries(ABILITIES).map(([key,name])=>`
      <div class="ability-row" data-ability="${key}" style="--accent:${accent[key]}">
        <div class="ability-glyph">${icon(key)}</div>
        <div class="ability-label"><strong>${name}</strong><small class="ability-effect"></small></div>
        <div class="ability-rank"><span class="ability-level"></span><span class="rank-pips" aria-hidden="true">${'<i></i>'.repeat(MAX)}</span></div>
        <button class="upgrade-button" type="button" data-action="buy" data-key="${key}" aria-label="升级${name}">
          ${icon('pearl')}<span class="upgrade-price"></span><span class="upgrade-plus" aria-hidden="true">+</span>
        </button>
        <span class="row-shine" aria-hidden="true"></span>
      </div>`).join('');
    const forms=Object.entries(FORMS).map(([key,form])=>`
      <button class="form-card" type="button" data-action="show-forms" data-key="${key}" aria-label="${form.name}">
        <span class="form-portrait" style="--form-tint:${form.tint||'none'}"></span><span class="form-name">${form.short??form.name}</span><small class="form-require"></small>
      </button>`).join('');
    this.root.innerHTML=`<section class="home-screen" aria-label="探索准备">
      <div class="home-scene" aria-hidden="true"></div><canvas class="home-parallax" aria-hidden="true"></canvas>
      <div class="home-layout">
      <header class="home-header"><h1></h1><div class="home-top-actions">
        <div class="home-wallet" role="group">${icon('pearl')}<span class="wallet-number" aria-hidden="true"></span></div>
        <button class="home-sound" type="button" data-action="mute">${icon('sound')}</button>
      </div></header>
      <div class="home-voyage"><nav class="voyage-rail" aria-label="五海航程"></nav><section class="voyage-card" aria-live="polite"></section></div>
      <div class="home-art" aria-hidden="true">
        <span class="hero-halo"></span><span class="hero-ring"></span>
        <div class="hero-drift"><div class="hero-react"><img class="home-hero" src="${heroineURL}" alt="" draggable="false"><canvas class="home-idle" width="512" height="512"></canvas><canvas class="home-form-hero" width="640" height="640" hidden></canvas></div></div>
        <div class="upgrade-toast"></div>
      </div>
      <section class="ability-panel" aria-labelledby="ability-title"><h2 id="ability-title">能力养成</h2>
        <p class="next-form"></p><div class="ability-list">${upgrades}</div>
        <p class="home-result" hidden></p>
      </section>
      <section class="home-forms" aria-labelledby="forms-title"><div class="forms-top"><h2 id="forms-title">形态</h2><div class="form-list">${forms}</div><button class="showroom-open" type="button" data-action="show-forms">形态展示</button></div><p class="form-trait"></p></section>
      <div class="home-start"><button class="begin-button" type="button" data-action="begin">继续航程 · ${voyage[progress.checkpoint].name}<span aria-hidden="true">▶</span></button>
        <p class="voyage-last">${progress.checkpoint?'上一站 '+voyage[progress.checkpoint-1].name+' ✓':'启航地 · '+voyage[0].name}　·　最深 ${progress.bestDepth??0} m</p><p class="home-keyboard-hint">WASD 游动 · Shift 冲刺 · J 咬击 · F 鲸歌 · R 技能 · E 互动</p>
        <p class="home-touch-hint">左边拖动游泳 · 右边按住冲刺、轻点咬击<br>双击放鲸歌 · 点设施互动 · 右侧「技」释放形态技能</p>
      </div>
      </div>
      <div class="home-effects" aria-hidden="true"></div><div class="home-status" role="status"></div>
    </section>`;
    this.element=this.root.firstElementChild;
    this.element.querySelector('h1').textContent=document.title;
    this.parallax=new HomeParallax(this.element,this.renderer,progress);
    mountVoyage(this.element,progress,(i,initial)=>this.parallax.change(initial?Math.min(4,i+1):i));
    const next=nextForm(progress);
    this.element.querySelector('.next-form').textContent=next?'距离'+next.name+'还差 '+(next.unlock-progress.clears)+' 场首领战':'五海形态均已开放';
    if(!progress.titleSeen&&!this.reduceMotion.matches){
      const intro=document.createElement('div');intro.className='title-arrival';
      const url=getV3Movie('home-title');
      intro.innerHTML=(url?'<video autoplay muted playsinline></video>':'')+'<b></b><button type="button" aria-label="跳过片头">跳过</button>';
      intro.querySelector('b').textContent=document.title;
      if(url)intro.firstElementChild.src=url;
      const layout=this.element.querySelector('.home-layout');
      layout.inert=true;
      this.element.append(intro);
      const close=()=>{clearTimeout(this.titleTimer);layout.inert=false;intro.remove();};
      intro.querySelector('button').onclick=close;
      intro.onanimationend=e=>{if(e.target===intro)close()};this.titleTimer=setTimeout(close,4000);
      this.element.addEventListener('pointerdown',()=>{close();this.onTitleGesture?.();},{once:true,capture:true});
      progress.titleSeen=true;
    }
    this.element.style.setProperty('--home-cove',`url("${coveURL}")`);
    this.element.style.setProperty('--home-hero',`url("${heroineURL}")`);
    this.rows=new Map([...this.element.querySelectorAll('.ability-row')].map(row=>[row.dataset.ability,{
      row,level:row.querySelector('.ability-level'),pips:[...row.querySelectorAll('.rank-pips i')],
      button:row.querySelector('.upgrade-button'),price:row.querySelector('.upgrade-price'),
      effect:row.querySelector('.ability-effect'),shine:row.querySelector('.row-shine'),
    }]));
    this.wallet=this.element.querySelector('.home-wallet');
    this.number=this.wallet.querySelector('.wallet-number');
    this.hero=this.element.querySelector('.home-hero');this.reaction=this.element.querySelector('.hero-react');
    this.formHero=this.element.querySelector('.home-form-hero');
    this.halo=this.element.querySelector('.hero-halo');this.ring=this.element.querySelector('.hero-ring');
    this.toast=this.element.querySelector('.upgrade-toast');this.effects=this.element.querySelector('.home-effects');
    this.status=this.element.querySelector('.home-status');
    this.formCards=[...this.element.querySelectorAll('.form-card')];
    this.formTrait=this.element.querySelector('.form-trait');
    this.sound=this.element.querySelector('.home-sound');
    this.element.querySelectorAll('canvas[data-glyph]').forEach(item=>drawIcon(item));
    this.streak=0;this.lastPurchase=-Infinity;this.groups=[];
    this.walletValue=pearls;this.number.textContent=String(pearls);
    this.updateValues(progress,pearls);
    this.updateSound(settings.muted);
    this.updateForm(progress);
    const line=this.element.querySelector('.home-result');
    if(result){
      const outcome=result.outcome==='CLEARED'?'全部 Boss 已击败':result.outcome==='RETURNED'?'本局收获':'体力耗尽';
      const parts=[
        `${outcome}${result.newRecord?' · 新纪录!':''}`,
        `得分 ${(result.score??0).toLocaleString('en-US')}`,
        `吞食 ${result.eaten}`,
        `体型 ${result.maxSize??1}×`,
        ...(result.missions?[`目标 ×${result.missions}`]:[]),
        ...(result.giants?[`巨兽 ×${result.giants}`]:[]),
        `+${result.earned} 珍珠`,
      ];
      line.textContent=parts.join(' · ');line.hidden=false;
    }else if(progress.bestScore>0){
      line.textContent=`最高分 ${progress.bestScore.toLocaleString('en-US')} · 单局最多吞食 ${progress.bestEaten}`;
      line.hidden=false;
    }
  }
  unmount(){
    this.parallax?.destroy();clearTimeout(this.titleTimer);
    this.showroom.close();
    cancelAnimationFrame(this.walletFrame);
    for(const animation of this.animations)animation.cancel();
    this.animations.clear();
    this.groups=[];
  }
  updateSound(muted){
    this.sound.setAttribute('aria-label',muted?'开启声音':'静音');
    this.sound.setAttribute('aria-pressed',String(muted));
    drawIcon(this.sound.querySelector('canvas'),muted?'mute':'sound');
  }
  updateValues(progress,pearls){
    this.wallet.setAttribute('aria-label',`珍珠 ${pearls}`);
    for(const [key,data] of this.rows){
      const level=progress.levels[key],cost=upgradeCost(level);
      const max=level>=MAX;
      data.level.textContent=`Lv. ${level+1}`;
      data.effect.textContent=level?benefit[key](level):labels[key];
      for(let i=0;i<data.pips.length;i++)data.pips[i].classList.toggle('filled',i<level);
      data.price.textContent=max?'满级':pearls<cost?'差 '+(cost-pearls):String(cost);
      data.button.disabled=max||pearls<cost;
      data.button.toggleAttribute('data-max',max);
      data.button.title=max?'已满级':pearls<cost?`需要 ${cost} 珍珠`:`${cost} 珍珠 · ${benefit[key](1)}`;
    }
  }
  updateForm(progress){
    const form=FORMS[progress.form];
    const c=this.formHero.getContext('2d');
    c.clearRect(0,0,640,640);c.imageSmoothingQuality='high';
    this.parallax.setForm(progress.form);
    this.hero.hidden=true;this.formHero.hidden=true;
    this.hero.style.filter=form.tint||'';
    this.hero.style.setProperty('--form-w',form.bodyX??1);
    this.hero.style.setProperty('--form-h',form.bodyY??1);
    this.formTrait.textContent=`${form.name} · ${form.skill?.name??form.desc}`;
    for(const card of this.formCards){
      const key=card.dataset.key,available=formAvailable(progress,key);
      card.classList.toggle('form-locked',!available);
      const f=FORMS[key];card.querySelector('.form-require').textContent=available?(key===progress.form?'已装备':'可装备'):progress.clears<f.unlock?f.unlock+' 场首领':f.price+' 珍珠';
      const pic=card.querySelector('.form-portrait');
      if(!pic.firstChild&&f.price){const cv=document.createElement('canvas');cv.width=cv.height=88;drawFormPortrait(cv.getContext('2d'),this.renderer.formArt,key,44,44,83);pic.append(cv);}
      card.setAttribute('aria-pressed',String(key===progress.form));
      card.setAttribute('aria-label',available?FORMS[key].name:`预览${FORMS[key].name}`);
      card.title=available?`${FORMS[key].name} · ${FORMS[key].desc??''}`:`击败 ${FORMS[key].unlock} 场 Boss 解锁 · ${FORMS[key].desc??''}`;
    }
  }
  play(element,frames,options,cleanup){
    const animation=element.animate(frames,options);
    this.animations.add(animation);
    const finish=()=>{this.animations.delete(animation);cleanup?.();};
    animation.finished.then(finish,finish);
    return animation;
  }
  rollWallet(total){
    cancelAnimationFrame(this.walletFrame);
    const start=this.walletValue,at=performance.now(),duration=290;
    if(this.reduceMotion.matches){this.number.textContent=String(this.walletValue=total);return;}
    const tick=now=>{
      const t=Math.max(0,Math.min(1,(now-at)/duration));
      this.walletValue=Math.round(total+(start-total)*(1-t)**3);
      this.number.textContent=String(this.walletValue);
      if(t<1)this.walletFrame=requestAnimationFrame(tick);
    };
    this.walletFrame=requestAnimationFrame(tick);
  }
  purchased(key,progress,pearls,price){
    const now=performance.now();
    this.streak=now-this.lastPurchase<580?Math.min(9,this.streak+1):1;
    this.lastPurchase=now;
    const level=progress.levels[key],row=this.rows.get(key);
    this.updateValues(progress,pearls);
    this.rollWallet(pearls);
    this.status.textContent=`${ABILITIES[key]}升至 ${level+1} 级，花费 ${price} 珍珠，剩余 ${pearls}`;
    this.toast.replaceChildren(document.createTextNode(`${ABILITIES[key]} Lv. ${level+1}`));
    if(this.streak>1){
      const mark=document.createElement('b');mark.textContent=`×${this.streak}`;this.toast.append(mark);
    }
    this.toast.style.setProperty('--accent',accent[key]);
    this.toastAnimation?.cancel();
    const lowMotion=this.reduceMotion.matches;
    this.toastAnimation=this.play(this.toast,lowMotion?
      [{opacity:1},{opacity:1,offset:.7},{opacity:0}]:
      [{opacity:0,transform:'translate(-50%,14px) scale(.83)'},{opacity:1,transform:'translate(-50%,-5px) scale(1.12)',offset:.19},
        {opacity:1,transform:'translate(-50%,-8px) scale(1)',offset:.66},{opacity:0,transform:'translate(-50%,-26px) scale(.98)'}],
      {duration:lowMotion?770:880,easing:'ease-out'});
    if(lowMotion){
      row.flare?.cancel();
      row.flare=this.play(row.row,[{boxShadow:`inset 0 0 0 2px ${accent[key]}`},{boxShadow:'inset 0 0 0 2px transparent'}],{duration:350});
      return this.streak;
    }
    row.pop?.cancel();
    row.pop=this.play(row.level,[{transform:'scale(.89)',color:'#f9fbff'},{transform:'scale(1.29)',color:accent[key],offset:.3},{transform:'scale(1)',color:'#f9fbff'}],{duration:380,easing:'cubic-bezier(.2,.8,.25,1)'});
    this.play(row.pips[level-1],[{transform:'scale(.45)'},{transform:'scale(1.6)',offset:.42},{transform:'scale(1)'}],{duration:340});
    row.flare?.cancel();
    row.flare=this.play(row.shine,[{opacity:.92,transform:'translateX(-85%)'},{opacity:0,transform:'translateX(85%)'}],{duration:465,easing:'ease-out'});
    this.walletPop?.cancel();
    this.walletPop=this.play(this.wallet,[{transform:'scale(.96)'},{transform:'scale(1.065)',offset:.27},{transform:'scale(1)'}],{duration:315,easing:'ease-out'});
    this.hitHero(key);
    this.scatter(row.button,price,accent[key]);
    return this.streak;
  }
  changedForm(progress){
    this.updateForm(progress);
    this.status.textContent=`已切换至${FORMS[progress.form].name}`;
    if(!this.reduceMotion.matches)this.hitHero('speed');
  }
  hitHero(key){
    const movements={
      power:['translateY(8px) scale(1.035,.96)','translateY(-16px) scale(1.085,1.06)'],
      bite:['translate(-5px,3px) rotate(-3deg) scale(.97)','translate(17px,-9px) rotate(4deg) scale(1.08)'],
      speed:['translate(-14px,7px) rotate(-4deg) scale(.97)','translate(23px,-18px) rotate(5deg) scale(1.08)'],
    };
    for(const running of this.heroMotion??[])running.cancel();
    this.halo.style.setProperty('--accent',accent[key]);this.ring.style.setProperty('--accent',accent[key]);
    this.heroMotion=[
      this.play(this.reaction,[{transform:'none'},{transform:movements[key][0],offset:.12},
        {transform:movements[key][1],offset:.37},{transform:'none'}],{duration:575,easing:'cubic-bezier(.16,.72,.2,1)'}),
      this.play(this.halo,[{opacity:0,transform:'scale(.85)'},{opacity:.82,transform:'scale(1.03)',offset:.25},
        {opacity:0,transform:'scale(1.29)'}],{duration:585,easing:'ease-out'}),
      this.play(this.ring,[{opacity:0,scale:.38},{opacity:.9,scale:.65,offset:.24},{opacity:0,scale:1.36}],{duration:600,easing:'ease-out'}),
    ];
  }
  scatter(button,price,color){
    const group=document.createElement('div');group.className='fx-group';
    group.style.setProperty('--accent',color);this.effects.append(group);
    this.groups.push(group);
    if(this.groups.length>4)this.groups.shift().remove();
    const bounds=this.effects.getBoundingClientRect();
    const spot=center(button,bounds),bank=center(this.wallet,bounds);
    const from=(className,point)=>{
      const part=document.createElement('i');part.className=className;
      part.style.left=`${point.x}px`;part.style.top=`${point.y}px`;
      group.append(part);return part;
    };
    const ripple=from('fx-ripple',spot);
    this.play(ripple,[{opacity:.95,transform:'translate(-50%,-50%) scale(.36)'},{opacity:0,transform:'translate(-50%,-50%) scale(2.25)'}],{duration:405,easing:'ease-out'});
    for(let i=0;i<11;i++){
      const angle=i*2.39996,distance=24+i%4*10;
      const spark=from(i%3?'fx-spark':'fx-cross',spot);
      this.play(spark,[{opacity:0,transform:'translate(-50%,-50%) scale(.3)'},{opacity:1,offset:.16},
        {opacity:0,transform:`translate(${Math.cos(angle)*distance}px,${Math.sin(angle)*distance}px) rotate(${i*31}deg) scale(.2)`}],
        {duration:340+i*17,easing:'ease-out'});
    }
    for(let i=0;i<5;i++){
      const pearl=from('fx-pearl',bank),dx=spot.x-bank.x,dy=spot.y-bank.y;
      this.play(pearl,[{opacity:0,transform:'translate(0,0) scale(.5)'},{opacity:1,offset:.15},
        {opacity:.85,transform:`translate(${dx*.49-24+i*7}px,${dy*.34-15-i*5}px) scale(1.1)`,offset:.52},
        {opacity:0,transform:`translate(${dx}px,${dy}px) scale(.15)`}],{duration:290,delay:i*35,easing:'ease-in'});
    }
    const debit=from('fx-debit',bank);debit.textContent=`−${price}`;
    this.play(debit,[{opacity:1,transform:'translate(-50%,7px) scale(.9)'},{opacity:1,transform:'translate(-50%,22px) scale(1.12)',offset:.3},
      {opacity:0,transform:'translate(-50%,37px) scale(.96)'}],{duration:620,easing:'ease-out'},()=>{
        group.remove();this.groups=this.groups.filter(current=>current!==group);
      });
  }
}

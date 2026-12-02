import { drawMeal } from './meal-fx.js';
import { growthWake } from './voyage-log.js';
import { P } from './palette.js';
import { FX,VIEW,ARCADE as A } from '../data/render.js';
import { text,fmt,SPECIES,BOSSES,DIALOGUE } from '../data/index.js';
import { TUNING as T } from '../data/tuning.js';
const TAU=Math.PI*2,UI='"Microsoft YaHei UI","Microsoft YaHei",sans-serif';
const JUDGE={perfect:{color:'lamp',size:36},good:{color:'dream',size:28},miss:{color:'fear',size:24}};
const ease=v=>{const t=Math.max(0,Math.min(1,v));return t*t*(3-2*t);};
// Arcade text with an ink outline so it stays readable over any sea palette.
function loud(c,line,x,y,size,color,scale=1){
 c.save();c.translate(x,y);c.scale(scale,scale);c.font='bold '+size+'px '+UI;c.lineJoin='round';
 c.lineWidth=A.outline;c.strokeStyle=P.ink;c.strokeText(line,0,0);c.fillStyle=color;c.fillText(line,0,0);c.restore();
}
const pop=(remaining,ttl)=>1+A.pop*Math.max(0,(remaining-(ttl-A.popTime))/A.popTime);
export class Effects {
 constructor(bus,camera,animator){
  this.camera=camera;
  this.pool=Array.from({length:FX.limit},()=>({ttl:0}));this.next=0;this.notice='';this.noticeT=0;this.story='';this.storyT=0;this.flash=0;this.hurtAngle=0;this.hurtT=0;
  this.clock=0;this.judge='';this.judgeKind='good';this.judgeT=0;this.callout='';this.counterHint='';this.calloutT=0;
  this.card=null;this.cardT=0;this.big='';this.bigT=0;this.areaBeat='';this.areaT=0;this.hurtLineAt=-Infinity;
  const add=(type,p)=>this.add(type,p);
  bus.on('voyage.growth',p=>add('voyage.growth',p));
  for(const name of ['eat','dream.collect','dream.deliver','song.release','hurt','bite','evolve','boss.hurt','boss.down','shield.break','melody.collect','splash','wild.hurt','frenzy.beat','ship.raid','helicopter.catch','jet.bounce','form.block'])bus.on(name,p=>add(name,p));
  bus.on('facility.use',p=>{if(p.kind==='jet'){add('jet.launch',p);camera.impulse(6);}});
  bus.on('jet.bounce',p=>camera.impulse(3+p.power*7));
  for(const name of Object.keys(FX.shake))bus.on(name,p=>{if(name==='bite'&&(!p.hit||p.meal))return;camera.impulse(p.shake??FX.shake[name]);});
  bus.on('bite.tooBig',p=>{add('bite.tooBig',p);camera.impulse(2);});
  bus.on('bite.impact',p=>{add('bite.impact',p);camera.impulse(p.shake);});
  bus.on('wild.hurt',p=>{if(!p.rally&&!p.ability)camera.impulse(3.5);});
  bus.on('ship.raid',()=>{camera.impulse(5);this.big='游轮梦珠雨!';this.bigT=1.4;});
  bus.on('mission.complete',p=>{this.missionBanner=`任务完成：${p.title}  +${p.pearls} 珍珠`;this.missionT=2.8;});
  bus.on('notify',p=>{this.notice=p.text||'';this.noticeT=p.ttl||3;if(p.beat){this.areaBeat=p.beat;this.areaT=A.areaTtl;}});
  bus.on('fragment.collect',p=>{this.story=text('fx.fragment')+' '+text(p.textKey);this.storyT=A.fragmentTtl;});
  bus.on('item.pickup',p=>{
   const key='item.'+p.key,name=text(key);
   if(name!==key){this.notice=name+' GET!';this.noticeT=A.noticeTtl;}
  });
  bus.on('melody.collect',()=>{this.notice=text('ui.melody');this.noticeT=A.noticeTtl;});
  bus.on('song.release',p=>{
   if(p.instant){animator.trigger('pulse');camera.impulse(3.5);return;}
   const kind=String(p.quality).toLowerCase();if(!JUDGE[kind])return;
   this.judge=text('ui.'+kind);this.judgeKind=kind;this.judgeT=A.judgeTtl;
  });
  bus.on('frenzy',()=>{this.big=text('fx.fever');this.bigT=A.bigTtl;});
  bus.on('helicopter.catch',()=>camera.impulse(6));
  for(const name of ['eat','hurt','evolve','boss.down'])bus.on(name,()=>animator.trigger(name));
  bus.on('boss.enter',p=>{
   this.card={tag:fmt('fx.bossTag',{n:BOSSES[p.key]?.level??''}),role:text('boss.'+p.key+'.role'),name:text('boss.'+p.key+'.name')};
   this.cardT=A.cardTtl;this.dialogue(p.key,'enter');
  });
  bus.on('boss.phase',p=>{this.big=p.phase>=3?text('fx.final'):fmt('fx.phase',{n:p.phase});this.bigT=A.bigTtl;this.dialogue(p.key,'phase'+p.phase);this.calloutT=0;});
  bus.on('boss.gate',p=>{this.dialogue(p.key,'gate');this.calloutT=0;});
  bus.on('boss.tell',p=>{
   if(p.audioOnly)return;
   const skill=BOSSES[p.key]?.skills.find(s=>s.key===p.skill);if(!skill)return;
   this.callout='「'+text(skill.nameKey)+'」';this.counterHint=DIALOGUE['counter.'+skill.counter]?'→ '+text('counter.'+skill.counter):'';this.calloutT=A.calloutTtl;
  });
  bus.on('boss.hurt',p=>{
   const key='boss.'+p.key+'.hurt';
   if(p.back&&DIALOGUE[key]&&this.storyT<=0&&this.clock-this.hurtLineAt>A.hurtLineCd){this.story=text(key);this.storyT=A.hurtLineTtl;this.hurtLineAt=this.clock;}
  });
  bus.on('instrument.hit',p=>{const key='boss.'+p.boss+'.instrument';if(p.success&&DIALOGUE[key]){this.story=text(key);this.storyT=A.hurtLineTtl;}});
  bus.on('boss.down',()=>{this.calloutT=0;this.cardT=0;this.judgeT=0;this.bigT=0;this.noticeT=0;this.storyT=0;});
  bus.on('state.change',({to})=>{this.calloutT=0;this.cardT=0;this.judgeT=0;this.bigT=0;this.areaT=0;this.storyT=0;if(to!=='DEEP')this.noticeT=0;});
 }
 dialogue(key,line){this.story=text('boss.'+key+'.'+line);this.storyT=A.storyTtl;}
 add(type,p){
  if(type==='bite'&&!p.hit&&!Number.isFinite(p.x))return;
  const e=this.pool[this.next++%FX.limit];e.type=type;e.x=p.x||0;e.y=p.y||0;e.ttl=type==='song.release'?.9:type==='evolve'?1.2:.5;e.life=e.ttl;e.radius=p.radius||80;e.quality=p.quality;
  if(type==='splash'){e.ttl=e.life=.92;e.power=p.power;e.exit=p.exit;}
  if(type==='jet.launch'||type==='jet.bounce'){
   e.ttl=e.life=type==='jet.launch'?.55:.47;
   e.power=p.power??1;e.angle=p.angle??Math.atan2(p.ny,p.nx);
  }
  e.instant=Boolean(p.instant);
  e.tier=p.tier;e.combo=p.combo;e.mouthX=p.mouthX;e.mouthY=p.mouthY;e.angle=p.angle??0;e.airBite=type==='bite'&&!p.hit;
  if((type==='eat'||type==='bite.impact')&&p.tier>=2){this.mealFlash=p.tier===3?.08:1/60;this.deepFlash=p.tier===3;}
  e.golden=Boolean(p.golden);
  const amount=Math.round(p.amount??0);
  e.label=type==='eat'?(p.kind==='helicopter'?'吞下直升机!':p.giant?'巨兽吞噬!':p.aerial?'空中捕猎!':fmt('fx.mem',{n:SPECIES[p.kind]?.mem||p.mem||3}))
    :type==='dream.deliver'?fmt('fx.dream',{n:p.count}):type==='melody.collect'?'♫'
    :type==='boss.hurt'?(p.back?fmt('fx.back',{n:amount}):String(amount))
    :type==='wild.hurt'?(p.back?`背咬 -${amount}!`:`-${amount}`)
    :type==='frenzy.beat'?'♪ 踩拍 ×1.5!':type==='form.block'?'精准反击':type==='bite.tooBig'?'太大':'';
  if(type==='bite.tooBig')e.ttl=e.life=.6;
  if(type==='voyage.growth'){e.ttl=e.life=.95;e.milestone=p.milestone;}
  e.labelColor=type==='wild.hurt'?(p.rally?'#88ffe6':p.back?P.lamp:'#ff9e93')
    :type==='frenzy.beat'||e.golden||type==='boss.hurt'&&p.back?P.lamp:P.bone;
  e.labelBold=e.golden||type==='boss.hurt'||type==='wild.hurt'&&!p.rally||type==='frenzy.beat'||Boolean(p.giant);
  if(type==='frenzy.beat'){e.ttl=e.life=.65;e.golden=true;}
  if(type==='ship.raid'){e.ttl=e.life=.85;e.golden=true;}
  if(type==='hurt'){this.flash=.05;this.hurtT=.4;this.hurtAngle=Math.atan2((p.fromY??p.y)-p.y,(p.fromX??p.x)-p.x);}
 }
 step(dt){
  for(const e of this.pool)if(e.ttl>0)e.ttl-=dt;
  this.clock+=dt;this.noticeT-=dt;this.storyT-=dt;this.flash-=dt;this.hurtT-=dt;
  this.judgeT-=dt;this.calloutT-=dt;this.cardT-=dt;this.bigT-=dt;this.areaT-=dt;
  this.missionT=Math.max(0,(this.missionT??0)-dt);
 }
 world(c){
  c.textAlign='center';
  for(const e of this.pool){
   if(e.ttl<=0)continue;const age=1-e.ttl/e.life;
   c.save();c.globalAlpha=Math.min(1,e.ttl*4);
   if(e.type==='voyage.growth')growthWake(c,e,age);
   else if((e.type==='eat'||e.type==='bite.impact')&&e.tier!=null){drawMeal(c,e,age);}
   else if(e.airBite){c.translate(e.x,e.y);c.rotate(e.angle);c.lineWidth=1.6;c.strokeStyle='#d0fff2';
    for(const side of [-1,1]){c.beginPath();c.moveTo(9,side*9);c.quadraticCurveTo(22,side*(13-age*9),31+age*14,side*4);c.stroke();}
   }else if(e.type==='splash'){
    const spread=(26+130*age)*e.power;
    c.strokeStyle='#e8fff8';c.lineWidth=2;
    c.beginPath();c.ellipse(e.x,e.y,spread,4+age*8,0,0,TAU);c.stroke();
    c.fillStyle='#e6fff6';
    for(let i=0;i<17;i++){
     const dx=(i-8)*(8+i%4*2)*age*e.power, arc=(70+i%5*22)*age*(1-age);
     const y=e.y-arc*e.power*4;
     c.beginPath();c.ellipse(e.x+dx,y,1.7+(i%3)*.5,3.5-age*1.5,.21*(i-8),0,TAU);c.fill();
    }
   }else if(e.type==='jet.launch'||e.type==='jet.bounce'){
    const bounce=e.type==='jet.bounce', power=.62+e.power*.38, spread=11+age*159*power;
    c.translate(e.x,e.y);c.rotate(e.angle);c.globalAlpha=(1-age)*.91;
    c.strokeStyle=bounce?'#ffe1a2':'#a8f9ff';c.lineWidth=2+3*(1-age);
    for(let i=0;i<2;i++){
     c.beginPath();c.ellipse(spread*.21+i*21,0,Math.max(5,spread*.18-i*6),Math.max(9,spread*.72-i*16),0,0,TAU);c.stroke();
    }
    c.strokeStyle='#e4ffff';c.lineWidth=1.9;
    for(let i=0;i<16;i++){
     const a=(i-7.5)*.19,d=(22+age*(118+i%4*26))*power;
     const x=Math.cos(a)*d,y=Math.sin(a)*d;
     c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*(17+20*(1-age)),y+Math.sin(a)*13);c.stroke();
    }
   }else if(e.type==='song.release'){
    c.strokeStyle=e.instant?'#b8fffb':P.dream;c.lineWidth=e.instant?4*(1-age)+1:2;
    const wave=e.instant?e.radius*(1-(1-age)**2):e.radius*age;
    for(let i=0;i<3;i++){c.beginPath();c.arc(e.x,e.y,Math.max(1,wave-i*16),0,TAU);c.stroke();}
    for(let i=0;i<4;i++){const a=i/4*TAU;c.beginPath();c.moveTo(e.x+Math.cos(a)*e.radius*age,e.y+Math.sin(a)*e.radius*age);c.lineTo(e.x+Math.cos(a)*(e.radius*age+15),e.y+Math.sin(a)*(e.radius*age+15));c.stroke();}
   }else if(e.type==='helicopter.catch'){
    c.translate(e.x,e.y);c.strokeStyle='#fff0a4';c.lineWidth=2.2;
    c.beginPath();c.arc(0,0,21+age*89,0,TAU);c.stroke();
    for(let i=0;i<13;i++){
     const a=i*2.39,l=25+age*(75+i%3*25),x=Math.cos(a)*l,y=Math.sin(a)*l;
     c.beginPath();c.moveTo(x,y);c.lineTo(x-8*Math.cos(a),y-8*Math.sin(a));c.stroke();
    }
   }else if(e.type==='hurt'||e.type==='bite'||e.type==='boss.hurt'||e.type==='wild.hurt'||e.type==='shield.break'||e.type==='form.block'){
    c.strokeStyle=e.type==='hurt'?P.fear:P.white;c.lineWidth=2;
    for(let i=0;i<8;i++){const a=i/8*TAU+.15*Math.sin(i*31);c.beginPath();c.moveTo(e.x+Math.cos(a)*(12+age*25),e.y+Math.sin(a)*(12+age*25));c.lineTo(e.x+Math.cos(a)*(25+age*38),e.y+Math.sin(a)*(25+age*38));c.stroke();}
   }else if(e.golden){
    const ring=14+age*69;
    c.strokeStyle='#ffd75d';c.lineWidth=2.4*(1-age);
    c.beginPath();c.arc(e.x,e.y,ring,0,TAU);c.stroke();
    c.fillStyle='#fff0a5';
    for(let i=0;i<10;i++){
     const a=i*2.39996+age,dist=ring*(.62+i%3*.21),x=e.x+Math.cos(a)*dist,y=e.y+Math.sin(a)*dist*.8;
     c.beginPath();c.ellipse(x,y,2+i%3,1.4+i%2,0,0,TAU);c.fill();
    }
   }else if(e.type==='eat'||e.type==='dream.collect'||e.type==='dream.deliver'){
    c.strokeStyle=P.dream;c.lineWidth=2;c.beginPath();
    for(let i=0;i<25;i++){const a=i*.4+age*6,r=(25-i)*(1-age);const x=e.x+Math.cos(a)*r,y=e.y+Math.sin(a)*r;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
   }
   if(e.label)loud(c,e.label,e.x,e.y-25-age*30,e.labelBold?18:13,e.labelColor);
   c.restore();
  }
 }
 screen(c,game,settings){
  if(this.mealFlash>0&&!settings.contrast){
   c.save();c.globalAlpha=this.deepFlash?.25:.15;
   if(this.deepFlash){const light=c.createRadialGradient(VIEW.w/2,VIEW.h/2,16,VIEW.w/2,VIEW.h/2,VIEW.w*.65);light.addColorStop(0,'#fff');light.addColorStop(1,'#d4ffff00');c.fillStyle=light;}
   else c.fillStyle='#fff';c.fillRect(0,0,VIEW.w,VIEW.h);c.restore();this.mealFlash-=1/60;
  }
  if(!settings.contrast&&game.player?.stability<30&&game.state!=='TITLE'){
   c.save();c.globalAlpha=(1-game.player.stability/30)*.18;c.fillStyle=P.night;c.fillRect(0,0,VIEW.w,VIEW.h);c.restore();
  }
  if(this.flash>0){c.save();c.globalAlpha=.12;c.fillStyle=P.white;c.fillRect(0,0,VIEW.w,VIEW.h);c.restore();}
  if(this.hurtT>0){c.save();c.translate(VIEW.w/2,VIEW.h/2);c.rotate(this.hurtAngle);c.strokeStyle=P.fear;c.lineWidth=5;c.beginPath();c.arc(0,0,95,-.22,.22);c.stroke();c.restore();}
  c.textAlign='center';
  if(!game.exploration&&this.noticeT>0){c.font='bold 14px '+UI;const w=Math.min(680,c.measureText(this.notice).width+38);c.fillStyle=P.paper;c.fillRect((VIEW.w-w)/2,88,w,32);c.fillStyle=P.ink;c.fillText(this.notice,VIEW.w/2,109);}
  if(!game.exploration&&this.storyT>0){c.font='bold 17px '+UI;const w=Math.min(760,c.measureText(this.story).width+48);c.fillStyle=P.ink;c.globalAlpha=.86;c.fillRect((VIEW.w-w)/2,VIEW.h-150,w,48);c.globalAlpha=1;c.fillStyle=P.paper;c.fillText(this.story,VIEW.w/2,VIEW.h-120);}
  this.arcade(c,game);
 }
 arcade(c,game){
  const p=game.player;c.textAlign='center';
  // Song judgement pops above the play field.
  if(this.judgeT>0){const j=JUDGE[this.judgeKind];c.save();c.globalAlpha=Math.min(1,this.judgeT*4);loud(c,this.judge,VIEW.w/2,VIEW.h*.3,j.size,P[j.color],pop(this.judgeT,A.judgeTtl));c.restore();}
  // Combo counter comes straight from the sim's score multiplier.
  if(!game.exploration&&p&&p.combo>=A.comboMin&&p.comboTimer>0){
   const mul=Math.min(T.combo.maxMul,1+Math.floor(p.combo/T.combo.step)*T.combo.scoreStep),hot=p.combo>=A.comboHot||p.frenzy>0;
   c.save();c.textAlign='right';c.globalAlpha=Math.min(1,p.comboTimer*2);
   loud(c,fmt('fx.combo',{n:p.combo}),VIEW.w-28,VIEW.h*.42,hot?34:28,hot?P.lamp:P.paper);
   if(mul>1)loud(c,fmt('fx.comboMul',{mul}),VIEW.w-28,VIEW.h*.42+24,14,P.dream);
   c.restore();
  }
  if(this.areaT>0&&this.areaBeat){
   const a=Math.min(1,this.areaT*2,(A.areaTtl-this.areaT)*4),idx=String(this.areaBeat);
   c.save();c.globalAlpha=a;c.textAlign='left';
   loud(c,fmt('fx.area',{n:game.level.level,i:idx}),26,92,11,P.dream);
   loud(c,text('level.'+game.level.level+'.'+idx),26,114,18,P.paper);c.restore();
  }
  if(!game.exploration&&this.calloutT>0&&this.callout){
   c.save();c.globalAlpha=Math.min(1,this.calloutT*3);
   loud(c,this.callout,VIEW.w/2,150,22,P.fear,pop(this.calloutT,A.calloutTtl));
   if(this.counterHint)loud(c,this.counterHint,VIEW.w/2,176,15,P.lamp);c.restore();
  }
  if(!game.exploration&&this.missionT>0&&this.missionBanner){
   c.save();c.globalAlpha=Math.min(1,this.missionT*3);c.textAlign='center';
   c.font='bold 14px '+UI;const w=Math.min(540,c.measureText(this.missionBanner).width+40);
   c.fillStyle='#082230e8';c.beginPath();c.roundRect((VIEW.w-w)/2,62,w,32,10);c.fill();
   c.strokeStyle='#ffe17d';c.lineWidth=1.8;c.stroke();
   c.fillStyle='#fff4b8';c.fillText(this.missionBanner,VIEW.w/2,83);c.restore();
  }
  if(this.bigT>0&&this.big){
   c.save();c.globalAlpha=Math.min(1,this.bigT*3);
   loud(c,this.big,VIEW.w/2,VIEW.h*(game.exploration?.24:.4),game.exploration?36:46,P.lamp,pop(this.bigT,A.bigTtl));c.restore();
  }
  if(!game.exploration&&this.cardT>0&&this.card)this.bossCard(c);
 }
 bossCard(c){
  const age=A.cardTtl-this.cardT,slide=ease(age/A.cardIn),fade=Math.min(1,this.cardT/A.cardOut),y=VIEW.h/2,h=A.cardBand;
  c.save();c.globalAlpha=fade;
  c.fillStyle=P.ink;c.globalAlpha=fade*.88;c.fillRect(0,y-h/2,VIEW.w,h);c.globalAlpha=fade;
  c.fillStyle=P.fear;c.fillRect(0,y-h/2,VIEW.w,4);c.fillRect(0,y+h/2-4,VIEW.w,4);
  const off=(1-slide)*VIEW.w;c.textAlign='center';
  c.globalAlpha=fade*(.55+.45*Math.abs(Math.sin(age*A.blink)));loud(c,text('fx.warning'),VIEW.w/2+off,y-30,26,P.fear);
  c.globalAlpha=fade;loud(c,this.card.tag+' · '+this.card.role,VIEW.w/2-off,y+2,14,P.bone);
  loud(c,this.card.name,VIEW.w/2+off,y+40,34,P.paper);
  c.restore();
 }
}

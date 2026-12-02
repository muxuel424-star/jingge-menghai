import {createFish} from '../entities/fish.js';
import {FRENZY} from '../../data/expedition.js';
const prompts=['游向浮标','对准银鱼，按咬击','咬金色练习鱼，发动狂吃'];
function wetAhead(g,length){
  const p=g.player;
  for(const delta of [0,.42,-.42,.9,-.9,Math.PI]){
    const a=(p.angle??0)+delta,x=p.x+Math.cos(a)*length,y=Math.max(g.scene.waterline+p.r+16,p.y+Math.sin(a)*length);
    if(!g.terrain.contains(x,y,p.r+12,2))return {x,y};
  }
  return {x:p.x,y:p.y};
}
export function beginTraining(g){
  const mark=wetAhead(g,100);
  g.tutorial={stage:0,title:prompts[0],mark,origin:{x:g.player.x,y:g.player.y},until:g.time+30,fish:null};
}
function offer(g,stage){
  const b=g.tutorial,p=g.player,at=wetAhead(g,120),fish=createFish('fry',at.x,at.y,g.nextId++,g.rng);
  fish.r=p.r*.42;fish.training=true;fish.stun=30;fish.lessonStage=stage;
  g.fish.push(fish);Object.assign(b,{stage,title:prompts[stage],mark:fish,fish});
}
export function prepareTrainingMeal(g,prey){
  const t=g.tutorial;
  if(t?.stage===2&&t.fish===prey&&g.player.biteWindow>0&&!g.progress.tutorialDone)
    g.player.satiety=Math.max(g.player.satiety,FRENZY.target-1);
}
export function tickTraining(g){
  const t=g.tutorial;if(!t)return;
  if(g.region!==0||g.time>=t.until||g.state!=='DEEP'){endTraining(g);return;}
  const p=g.player;
  if(!t.stage){
    if((g.input.x||g.input.y)&&Math.hypot(p.x-t.origin.x,p.y-t.origin.y)>=45&&Math.hypot(p.x-t.mark.x,p.y-t.mark.y)<85)offer(g,1);
    return;
  }
  if(!t.fish.eaten)return;
  const hit=p.hitIds.has(t.fish.id);
  if(!hit){offer(g,t.stage);return;}
  if(t.stage===1){offer(g,2);return;}
  if(!p.frenzy)return;
  if(!g.progress.tutorialDone){
    g.progress.tutorialDone=true;g.meta.pearls=(g.meta.pearls??0)+5;
    g.biome.tip='浮标训练完成 · 珍珠 +5';g.biome.tipUntil=g.time+2;
    g.emit('mission.complete',{id:'first-voyage',title:'浮标训练完成',pearls:5});
    g.emit('expedition.save');
  }
  endTraining(g);
}
export function endTraining(g){
  if(!g.tutorial)return;
  let write=0;for(const f of g.fish)if(!f.training)g.fish[write++]=f;
  g.fish.length=write;g.tutorial=null;
}

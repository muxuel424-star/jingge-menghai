import { TUNING as T } from '../../data/tuning.js';
import { PREY_NUTRITION, SURVIVAL } from '../../data/expedition.js';

function preyNutrition(radius){
  for(let i=1;i<PREY_NUTRITION.length;i++){
    const [end,points]=PREY_NUTRITION[i];
    if(radius>end)continue;
    const [start,previous]=PREY_NUTRITION[i-1];
    return previous+(points-previous)*(radius-start)/(end-start);
  }
  return PREY_NUTRITION.at(-1)[1];
}

export function expeditionFill(game,meal){
  const radius=typeof meal==='number'?meal:meal?.radius;
  if(!Number.isFinite(radius)||radius<=0)return 0;
  const fill=preyNutrition(radius);
  if(radius>SURVIVAL.smallPreyRadius)return fill;
  const p=game.player;
  const room=SURVIVAL.smallPreyCeiling-p.stability;
  if(room<=0)return 0;
  // A shoal shares one allowance even across successive bites and frenzy catches.
  const elapsed=Math.max(0,game.time-(p.lastSmallMealAt??game.time));
  const available=Math.min(SURVIVAL.smallMealBurst,(p.smallMealLeft??SURVIVAL.smallMealBurst)+elapsed*SURVIVAL.smallMealPerSecond);
  const taken=Math.min(fill,available,room);
  p.smallMealLeft=available-taken;p.lastSmallMealAt=game.time;
  return taken;
}

export function mealTier(player,prey){
  const index=T.feel.mealLimits.findIndex(limit=>prey.r<=player.r*limit);
  return index<0?3:index;
}
export const mealPitch=combo=>2**((combo%12)/12);
export function mealFeedback(game,data){
  const p=game.player, size=data.size??p.r*.3;
  const tier=mealTier(p,{r:size});
  const stop=T.feel.hitstop[tier],shake=T.feel.shake[tier];
  // A bite through a shoal gets the strongest pause on the impact frame.
  // Subsequent fish still animate and sound without repeatedly stopping travel.
  const school=p.dashing||size<=SURVIVAL.smallPreyRadius;
  const impact=!school||p.schoolImpactAt===game.time||game.time-(p.schoolImpactAt??-Infinity)>=T.feel.minCd;
  if(impact&&stop){
    game.hitstop=Math.max(game.hitstop||0,stop);
    p.passiveMealAt=p.biteWindow>0?null:game.time;
    if(tier===3)game.mealSlow=.12;
    if(school)p.schoolImpactAt=game.time;
  }
  if(!p.chew||p.chew.t>0||tier>=p.chew.tier)p.chew={tier,t:0};
  p.feelChain=Math.min(8,(p.feelChain||0)+1);p.bitePace=1;
  if(p.biteWindow>0)p.biteConnected=true;
  const mouthAngle=p.angle??0;
  return {...data,tier,shake,stop,pitch:mealPitch(p.combo),angle:mouthAngle,
    mouthX:p.x+Math.cos(mouthAngle)*p.r*.55,mouthY:p.y+Math.sin(mouthAngle)*p.r*.55};
}

import { FRENZY } from '../../data/expedition.js';

const foodSizes={clam:10,crystal:13,chest:17};
export const foodRadius=prey=>prey.r??foodSizes[prey.key];
export const frenzyActive=game=>game.exploration&&game.player.frenzy>0;
export const frenzyFood=item=>Object.hasOwn(foodSizes,item.key);
export const foodAvailable=(player,item)=>!item.collected&&(item.key!=='chest'||player.tier>=1)
  &&(!item.hidden||player.buffs.some(b=>b.key==='lamp'));

export function catchMeal(game,prey,finish,{resolveOnRelease=true}={}){
  const p=game.player;
  if(!frenzyActive(game)||prey.frenzyMeal||p.frenzyMeals.length>=FRENZY.maxMeals)return false;
  const radius=foodRadius(prey);
  const duration=.14+radius*.014;
  prey.frenzyMeal={x:prey.x,y:prey.y,radius,duration,age:0,resolveOnRelease};
  if(prey.target){prey.target=null;prey.mode='roam';}
  p.frenzyMeals.push({prey,finish});
  return true;
}

export function clearMeals(game,release=false){
  for(const {prey} of game.player.frenzyMeals){
    const meal=prey.frenzyMeal;prey.frenzyMeal=null;
    if(release){
      prey.x=meal.x;prey.y=meal.y;
      if(meal.resolveOnRelease)game.terrain.resolve(prey,prey.r??meal.radius,2);
      prey.prevX=prey.x;prey.prevY=prey.y;
    }
  }
  game.player.frenzyMeals.length=0;
}

export function tickMeals(game,dt){
  const p=game.player;
  if(!p.frenzyMeals.length)return;
  if(!frenzyActive(game)){clearMeals(game,true);return;}
  for(let i=p.frenzyMeals.length-1;i>=0;i--){
    const {prey,finish}=p.frenzyMeals[i],meal=prey.frenzyMeal;
    meal.age+=dt;
    const progress=Math.min(1,meal.age/meal.duration);
    const pull=progress*progress*(3-2*progress);
    prey.prevX=prey.x;prey.prevY=prey.y;
    prey.x=meal.x+(p.x+p.dir*p.r*.43-meal.x)*pull;
    prey.y=meal.y+(p.y-meal.y)*pull;
    if(progress>=1){
      prey.frenzyMeal=null;p.frenzyMeals.splice(i,1);
      finish(game,prey,true,meal);
    }
  }
}

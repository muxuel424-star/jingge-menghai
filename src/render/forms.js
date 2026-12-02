import { FORMS } from '../data/forms.js';
import { cell, prepareFormFrames } from './animation.js';
import formsURL from '../../assets/side/atlas-fatfish-materials.webp';

const variants=['moon','coral','prism','gold','diamond','astral'];

export async function loadFormArt(load){
  const image=await load(formsURL);
  return {sprites:new Map(variants.map((key,i)=>[key,cell(image,i,3,2)])),cycles:new Map()};
}

export function drawFormPortrait(c,art,key,x,y,size){
  const sprite=art.sprites.get(key);
  if(!sprite)return false;
  c.drawImage(sprite,x-size/2,y-size/2,size,size);
  return true;
}

export function drawFormHero(c,animator,hero,p,x,y,art){
  const key=p.form,sprite=art?.sprites.get(key);
  if(sprite){
    let cycles=art.cycles.get(key);
    if(!cycles){
      cycles=prepareFormFrames(sprite,key);
      if(art.cycles.size>=2)art.cycles.delete(art.cycles.keys().next().value);
    }else art.cycles.delete(key);
    art.cycles.set(key,cycles);
    animator.draw(c,cycles,p,x,y);
  }else{
    c.save();if(FORMS[key]?.tint)c.filter=FORMS[key].tint;
    animator.draw(c,hero,p,x,y);c.restore();
  }
}

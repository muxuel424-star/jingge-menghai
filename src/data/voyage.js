import { OPEN_SEAS,FORMS } from './expedition.js';
const stops=[
 ['珊瑚潮池','潮汐水轮','潮水一退，银针鱼就挤进珊瑚间的水道。'],
 ['断桅货甲板','船钟','船钟穿过黑暗的船腹，鱼群和鲨鱼都会循声前来。'],
 ['回声晶洞','共鸣晶石','鲸歌在晶面之间折返，同一条游路会响两声。'],
 ['玄武热泉','热压喷口','熔岩裂隙亮起时，热流把猎物推向上方。'],
 ['鲸骨灯径','鲸骨声呐','穿过最后一盏灯，骨拱背后还藏着一座琴殿。']
];
export const voyage=OPEN_SEAS.map((sea,id)=>({id,name:sea.name,landmark:stops[id][0],specialty:stops[id][1],hint:stops[id][2],pearls:16+9*id,
  unlock:Object.values(FORMS).filter(f=>f.unlock===id+1&&!f.price).map(f=>f.name)}));
export function nextForm(progress){return Object.values(FORMS).filter(f=>f.unlock>progress.clears).sort((a,b)=>a.unlock-b.unlock||a.price-b.price)[0];}

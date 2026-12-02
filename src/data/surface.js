export const WEATHER={
  clear:{name:'晴',icon:'☀',waves:1,birds:1,ships:1},
  rain:{name:'雨',icon:'☂',waves:1.7,birds:.76,ships:.85},
  fog:{name:'雾',icon:'≋',waves:.72,birds:.65,ships:.72},
  storm:{name:'风暴',icon:'ϟ',waves:3.8,birds:.43,ships:.42},
};
export const DAY_PHASES=['日出','正午','黄昏','夜'];
export const SKY_RULES={oxygenGain:18,oxygenDrain:.48,dashGain:12,tailCost:10,netBites:3,
  spotSeconds:1.2,bombTell:3,humanSize:2,daySeconds:180,weatherSeconds:240,breachBonus:1.35};
export function weatherRoute(rng){
  const values=Object.keys(WEATHER);
  for(let i=values.length-1;i>0;i--){const j=rng.int(0,i);[values[i],values[j]]=[values[j],values[i]];}
  return values;
}
export function coastalLandmarks(scene){
  const x=scene.spawn.x;
  return Array.from({length:Math.ceil(scene.width/6500)},(_,i)=>({
    x:Math.min(scene.width-580,x+420+i*6500),y:scene.waterline-28,nestX:Math.min(scene.width-160,x+730+i*6500),nestY:Math.max(75,scene.waterline-1050),ready:0,nestReady:0,
  }));
}

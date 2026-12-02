import { floorAt } from '../sim/terrain.js';

export const SEA_FACILITIES = {
  jet: { name:'喷流环', width:178, range:128, cooldown:5, color:'#83ecff' },
  refuge: { name:'休整舱', width:213, range:148, cooldown:36, color:'#8ef0c4' },
  sonar: { name:'声呐塔', width:145, range:120, cooldown:20, color:'#97d6ff' },
  vault: { name:'沉底货柜', width:120, range:108, color:'#ffd58a' },
};
export const SEA_ITEMS = {
  planktonLure:{key:'planktonLure',nameKey:'item.planktonLure',duration:12,radius:360,color:'#a0ffc6'},
  echoCharge:{key:'echoCharge',nameKey:'item.echoCharge',color:'#e6bdff'},
};

export const REGION_DEVICES = [
  {kind:'tideWheel',name:'潮汐水轮',item:'foamPearl',label:'浮沫珠',color:'#83f5dc',cooldown:7,duration:30},
  {kind:'salvageWinch',name:'沉船绞盘',item:'ballastWeight',label:'压舱坠',color:'#ffc07a',cooldown:14,duration:32},
  {kind:'prismMirror',name:'对映晶镜',item:'echoPrism',label:'折光晶',color:'#dcb4ff',cooldown:5,duration:24},
  {kind:'ventBoiler',name:'地热锅炉',item:'heatCore',label:'耐热炉心',color:'#ff935e',cooldown:11,duration:32},
  {kind:'boneLantern',name:'鲸骨引航灯',item:'boneWhistle',label:'鲸骨哨',color:'#ffe3a2',cooldown:21,duration:36},
];
for(const def of REGION_DEVICES){
  SEA_FACILITIES[def.kind]={...def,width:218,range:152};
  SEA_ITEMS[def.item]={key:def.item,nameKey:'item.'+def.item,duration:def.duration,color:def.color};
}

export function buildSeaFacilities(region,scene,interiors,wet,chart){
  return [
    {kind:'jet',...wet(chart.jet),angle:chart.jet[2]},
    {kind:'jet',...wet([chart.gate[0]-4,chart.gate[1]-12]),angle:-1.05},
    {kind:'refuge',...interiors[0].openings[0]},
    {kind:'sonar',...interiors[2].openings[0]},
    {kind:'vault',...interiors[1].openings.at(-1)},
  ].map((site,i)=>({...site,id:scene.id+'-facility-'+i}));
}

export function buildDeepShoals(scene){
  const slots=Math.ceil(scene.width/1430),shoals=[];
  for(let i=0;i<slots;i++){
    const x=scene.width*(i+.5)/slots, depth=floorAt(x,scene)-scene.waterline;
    if(depth<1350)continue;
    const add=(y,animals,suffix)=>{
      shoals.push({id:scene.id+'-bottom-'+i+'-'+suffix,x,y,animals,deepShoal:true,migrant:true,
        from:Math.max(0,x-740),to:Math.min(scene.width,x+740),entryY:y-350});
    };
    add(scene.waterline+depth-200-(i%3)*43,
      i%3===0?['ribbon','lanternShrimp','chimneyCrab']:i%3===1?['needle','ghost']:['ribbon','lanternShrimp'],'floor');
    if(depth>4600&&i%2===0)add(scene.waterline+depth*(.72+i%3*.035),['ghost','ribbon'],'slope');
  }
  return shoals;
}

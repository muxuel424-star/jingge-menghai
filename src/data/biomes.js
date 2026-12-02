export const worldUnitsPerMetre=10;
const waterColors=[
  ['#96dd88','#34ad5a','#388128','#1f5c38','#15423d','#11232d'],
  ['#acb479','#698b55','#62683b','#37472e','#31331f','#181f14'],
  ['#c181e4','#583cbe','#6c2985','#281a5b','#32143d','#150e2f'],
  ['#47947c','#2b6673','#215441','#183a3f','#103226','#0a1f22'],
  ['#5d59c9','#245399','#292267','#162b4b','#161235','#09162a'],
];

// Distances are the same metres shown on the dive gauge. The shorter seas
// fit the last two deep-water colours between the 700 m shelf and their bed.
export function waterStops(fullDepth){
  const shelf=Math.min(700,fullDepth*.88);
  const lower=fullDepth>1600?1600:(shelf+fullDepth)/2;
  return [0,Math.min(120,shelf*.36),Math.min(320,shelf*.72),shelf,lower,fullDepth];
}

const spec = [
  ['bay','翡翠浅湾','阳光、珊瑚和潮池','潮汐','退潮了，鱼都躲进潮池','dust needle jadeDolphin','潮汐水轮','wheel','coralSpawn',120,20,'#7ef0c8',[.76,1],'sunlit',[392,494,659],['开动水轮三圈','在退潮潮池吞食 5 尾','聚群产卵时吞食 8 尾'],[1,5,8]],
  ['wreck','沉船古渡','桅索、青花和渔火','船舱视锥','船舱压暗视野，鲸歌或提灯能照亮前路','lanternShrimp porcelainShark greatShark','沉船船钟','shipBell','deckFall',60,5,'#e4ba83',[.22,.74],'timber',[130.81,196,293.66],['咬响船钟召来鱼群','借鲸歌照亮船舱','穿过断裂甲板的新通道'],[1,1,1]],
  ['crystal','幽影晶海','紫晶、折射和回声','晶洞折射','在晶洞吟唱，回声沿晶面折返','glassEel dart riftSquid','发声晶石','chimeCrystal','resonance',45,3,'#c9b6ff',[.41,.76],'prism',[523.25,659.25,987.77],['在拍点敲亮晶石通路','洞中一声鲸歌命中 5 尾','趁晶簇共振吞食 3 尾'],[1,5,3]],
  ['magma','玄墨熔渊','黑岩、热泉和矿脉','热压','热泉十二秒喷发一次；咬阀泄压后可安全捕食','chimneyCrab smelt magmaBeast','冷却阀','valve','quake',75,3,'#ff967c',[.33,.95],'vent',[55,82.41,110],['咬开冷却阀','喷口冷却时吞食 4 尾','无热伤抵达熔渊首领门'],[1,4,1]],
  ['abyss','远灯海沟','鲸骨、暗潮和生物光','黑暗声呐','短按鲸歌发出声呐，暗处轮廓会短暂显现','lanternShrimp bellSquid archiveWhale','共鸣鲸骨','whaleBone','migration',90,7,'#a4e6ef',[.08,1],'whalefall',[73.42,110,146.83],['敲响鲸骨开启夹廊','用声呐发现 5 尾暗处猎物','乘一次骨鲸迁徙的尾流'],[1,5,1]],
];
export const BIOMES=spec.map(([key,name,motif,rule,tip,chain,device,kind,event,period,duration,hudTint,danger,bed,notes,titles,targets],i)=>({
  key,name,motif,rule,tip,chain:chain.split(' '),hudTint,danger,waterColors:waterColors[i],
  interact:{kind,name:device},event:{kind:event,period,duration},audio:{bed,notes,reverb:[.18,.52,.68,.26,.86][i]},
  challenges:titles.map((title,j)=>({id:key+'-challenge-'+j,title,target:targets[j],pearls:8+i*2+j*3,regional:true})),
}));
export const TIDE={period:90,amplitude:520,poolBonus:2};
export const HOT_VENT={period:12,duration:4,radius:250,density:1.8};

export function chartContract(index,spawn,interiors,facilities) {
  const contract=BIOMES[index];
  const landmarkNames=[['珊瑚潮池','水轮暗渠','鲸骨浅床'],['渔火靠岸处','断桅货甲板','龙窑出货口'],['折光螺台','月镜晶洞','猫耳晶隙'],['冷灰脊','断炉栈道','方闸泄压井'],['浅灯骨廊','鲸脊暗流','远灯喉口']][index];
  const entries=[spawn,interiors[0],interiors[2]];
  const landmarks=entries.map((v,i)=>({x:v.x+(i===0?150:0),y:v.y,name:landmarkNames[i]}));
  const devices=facilities.filter(f=>f.kind===['tideWheel','salvageWinch','prismMirror','ventBoiler','boneLantern'][index]);
  const loop=interiors[1].openings;
  return {contract,landmarks,devices,passages:[{from:loop[0],to:loop.at(-1)},{from:interiors[0].openings[0],to:interiors[0].openings.at(-1)}]};
}

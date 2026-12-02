import { P, SEA } from './palette.js';

export const HABITAT_RULES = {
  minWidth: 12800, height: 4600, widthScale: 1.78,
  activeRadius: 970, senseRadius: 270, maxHunts: 2, huntInterval: .22,
  respawnSeconds: 22, respawnDistance: 650, chaseLimit: 640,
  contactCooldown: 2.1, turnRate: 1.8, huntSpeed: 1.65, fleeSpeed: 1.85,
  alertTime: .72, attackTime: .28, recoverTime: 1.2, seekSeconds: 4.6,
  preyReach: 7, biteReach: 16, wakeRadius: 200, migrationSeconds: 13,
};

// Open-sea predators must be able to catch a cruising player; only a sprint escapes.
export const OPEN_HUNT = {
  sense: 560, maxHunts: 7, tell: .28, strike: 175, lead: .22, lungeMul: 2.05,
  attackTime: .48, damageMul: 1.85, agility: 8.5, attackAgility: 12,
  contactMul: .9, enragedTime: 9, rallyDuration: 14, rallyDamage: 6,
  chase: { shoalHunter: 350, ambush: 300, patrol: 380, giant: 345 },
};

// Food links are defined by guild, with additional depth and radius checks at runtime.
export const FOOD_WEB = {
  graze: ['drift'], school: ['drift'], shoalHunter: ['school','drift'],
  ambush: ['school','graze','drift'], patrol: ['school','shoalHunter','graze'],
  giant: ['patrol','ambush','shoalHunter','school','drift'],
};
const reef=SEA[0], wreck=SEA[1], cave=SEA[2], vent=SEA[3], bone=SEA[4];
const animal=(name,form,guild,tier,r,speed,food,mem,color,marks,extra={}) =>
  ({name,form,guild,tier,r,speed,food,mem,color,marks,...extra});
export const WILDLIFE = {
  dust: animal('潮粒','plankton','drift',0,5,19,2,1,reef.hi,P.dream),
  needle: animal('银针鱼','minnow','school',0,11,71,4,3,wreck.hi,P.white),
  ribbon: animal('缎带鱼','ribbon','school',0,14,54,5,4,cave.hi,cave.soul),
  lanternShrimp: animal('灯须虾','shrimp','graze',0,12,45,6,4,vent.hi,P.lamp),
  horse: animal('珊瑚海马','horse','graze',0,14,25,6,5,vent.hi,wreck.soul),
  kelpCrab: animal('礁背蟹','crab','graze',0,16,41,8,5,reef.mid,P.bone),
  reefPuffer: animal('刺团河豚','puffer','graze',1,18,35,12,8,vent.soul,vent.hi,{spiny:true,damage:5}),
  comb: animal('虹梳水母','jelly','drift',1,19,26,9,7,cave.hi,reef.hi,{spiny:true,damage:6,glow:true}),
  ghost: animal('幽帆鱼','ray','school',1,23,67,12,9,wreck.mid,wreck.hi,{glow:true}),
  armouredClam: animal('页岩甲贝','shell','graze',1,22,17,14,11,bone.mid,P.bone,{spiny:true,damage:5}),
  snout: animal('长吻梭鱼','needle','shoalHunter',1,23,98,15,13,wreck.mid,P.bone,{damage:6}),
  glassEel: animal('玻璃鳗','eel','ambush',1,24,64,13,11,reef.mid,reef.hi,{damage:7}),
  inkOctopus: animal('瓶栖章鱼','octopus','ambush',1,24,60,15,12,cave.mid,cave.soul,{damage:5,ink:true}),
  chimneyCrab: animal('热泉红蟹','crab','ambush',1,24,52,15,10,vent.mid,vent.hi,{spiny:true,damage:7}),
  dart: animal('电鳍猎鱼','needle','shoalHunter',1,25,114,14,13,cave.mid,cave.hi,{damage:8,charge:true}),
  sapphire: animal('青瓷鳐','ray','graze',2,34,48,17,16,wreck.hi,P.paper,{armour:true}),
  shellTurtle: animal('苔壳海龟','turtle','graze',2,33,44,19,17,reef.mid,reef.hi,{armour:true}),
  bellSquid: animal('钟须乌贼','squid','ambush',2,34,67,21,19,bone.mid,bone.hi,{damage:9,ink:true}),
  porcelainShark: animal('锯瓷鲨','shark','patrol',2,43,87,22,20,wreck.mid,wreck.hi,{damage:11}),
  smelt: animal('炉脊鲨','shark','patrol',2,48,105,25,22,vent.mid,vent.hi,{damage:13,charge:true}),
  jadeDolphin: animal('翡翠海豚','dolphin','patrol',2,36,113,22,18,reef.mid,reef.hi,{damage:7}),
  veilRay: animal('长纱巨鳐','ray','giant',-1,60,59,42,68,cave.mid,cave.hi,{damage:10,glow:true,pearls:3}),
  archiveWhale: animal('守夜骨鲸','whale','giant',-1,78,44,60,105,bone.mid,bone.hi,{damage:14,territory:610,cruiseSpeed:92,pearls:5}),
  riftSquid: animal('裂谷灯王','squid','giant',-1,65,60,52,86,cave.base,cave.hi,{damage:13,glow:true,ink:true,pearls:4}),
};
export const GREAT_SHARK=animal('深洋巨鲨','shark','giant',-1,83,79,58,100,wreck.mid,P.bone,{damage:21,charge:true,artKey:'porcelainShark',pearls:5});
const patch=(name, terrain, tint, animals, hazard, reward) => ({name,terrain,tint,animals,hazard,reward});
// Each night has separate resident populations and a distinct sequence of terrain.
export const HABITATS = {
  bay: [
    patch('珊瑚花园','garden',reef,['dust','needle','horse','kelpCrab','shellTurtle'],'current','bait'),
    patch('海草隧道','kelp',reef,['needle','ribbon','lanternShrimp','glassEel','jadeDolphin'],'upcurrent','haste'),
    patch('月潮礁环','bridge',wreck,['needle','reefPuffer','ghost','snout','jadeDolphin'],'reverseCurrent','magnet'),
    patch('沉钟石穴','cavern',bone,['ribbon','comb','armouredClam','bellSquid','archiveWhale'],'echoRing','heal'),
  ],
  porcelain: [
    patch('瓷礁码头','garden',wreck,['dust','needle','lanternShrimp','sapphire','snout'],'current','magnet'),
    patch('断桅回廊','bridge',wreck,['needle','ghost','armouredClam','glassEel','porcelainShark'],'fallingTimber','shield'),
    patch('船骨货舱','wreck',reef,['ribbon','lanternShrimp','inkOctopus','shellTurtle','porcelainShark'],'swingingDoor','sonar'),
    patch('青花窑沟','trench',vent,['ribbon','comb','armouredClam','chimneyCrab','smelt'],'steam','heal'),
  ],
  violet: [
    patch('垂纱草床','kelp',cave,['dust','ribbon','horse','ghost','glassEel'],'upcurrent','bait'),
    patch('月镜晶洞','cavern',cave,['ribbon','comb','inkOctopus','dart','veilRay'],'vortex','lamp'),
    patch('悬晶裂廊','bridge',wreck,['needle','ghost','reefPuffer','dart','bellSquid'],'ricochetShards','smoke'),
    patch('夜幕裂谷','trench',cave,['ribbon','comb','glassEel','veilRay','riftSquid'],'weightCurrent','heal'),
  ],
  magma: [
    patch('温泉苔床','garden',reef,['dust','lanternShrimp','kelpCrab','reefPuffer','chimneyCrab'],'thermalVent','heal'),
    patch('落灰窟','cavern',vent,['needle','lanternShrimp','armouredClam','chimneyCrab','glassEel'],'steam','shield'),
    patch('断炉工场','wreck',vent,['ribbon','needle','inkOctopus','dart','smelt'],'fallingTimber','haste'),
    patch('玄武岩热谷','trench',vent,['ribbon','comb','chimneyCrab','smelt','riftSquid'],'thermalVent','heal'),
  ],
  sanctuary: [
    patch('鲸骨苔园','garden',bone,['dust','lanternShrimp','horse','shellTurtle','sapphire'],'current','bait'),
    patch('遗骨叠廊','bridge',bone,['needle','ribbon','armouredClam','bellSquid','archiveWhale'],'echoRing','sonar'),
    patch('灯影穹室','cavern',wreck,['ghost','comb','sapphire','dart','veilRay'],'lightGrate','lamp'),
    patch('远灯海沟','trench',bone,['ribbon','comb','bellSquid','archiveWhale','riftSquid'],'downcurrent','heal'),
  ],
};

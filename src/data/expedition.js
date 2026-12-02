import { LEVELS } from './index.js';
import { chartWorld } from './chart-world.js';
import { populateChartSites } from './chart-life.js';
export { FORMS } from './forms.js';

export const EXPEDITION = Object.freeze({
  waterline: 1560, dashDrain: 15.5, swimSpeed: 320, dashSpeed: 575,
  gravity: 650, breachSpeed: 1040, doorRadius: 122, transferSeconds: 1.25,
  gateMovie: 3, diveMovie: 1.95, bossIntro: 4, bossReentry: .92, bossDefeat: 2.8, upgradeLimit: 6,
});

export const ABILITIES = Object.freeze({ power: '力量', bite: '咬合', speed: '加速' });
export const upgradeCost = level => 8 + 6 * level + 2 * level * level;
export const ABILITY_GROWTH = Object.freeze({ health: 18, power: 13, body: 9, bite: 22, reach: 3.5, mouth: 8, speed: 6, dashTime: 12 });
export const SONG_PULSE = Object.freeze({ recharge:14, radius:368, bossStun:1.15, biteCharge:.025 });
export const AIR_HUNT = Object.freeze({ helicopterRadius:48, respawn:38, pearls:5, food:36, mem:44 });
export const FRENZY = Object.freeze({
  target:820, chargePerMeal:6, maxMealBonus:5, cooldown:22, exitFade:.85,
  maxMeals:10, reach:35, bpm:148,
  mouthMul:1.28, scoreMul:3, beatWindow:.095, beatExtend:.24, maxExtend:1.7,
  goldenCharge:18, goldenChance:.045, goldenPearls:2,
});
export const SURVIVAL = Object.freeze({
  hungerBase: 2.35, hungerDash: .32, hungerDepth: .00008, bossHunger: .55,
  healPerFood: .21, starveDamage: .077, lowHunger: 25,
  smallPreyRadius: 20, smallPreyCeiling: 80, smallMealBurst: 2, smallMealPerSecond: .85,
  biteDownThreshold: .35, remainLife: 9,
});
// World-space prey radius and hunger points restored by a whole catch.
export const PREY_NUTRITION = [
  [0,0],[8,.12],[16,.8],[SURVIVAL.smallPreyRadius,1.5],[26,6],[34,13],
  [50,24],[72,35],[130,48],[210,63],
];
export const EXPEDITION_MISSIONS = Object.freeze([
  { id: 'eat25', title: '吞食 25 只猎物', stat: 'eaten', target: 25, pearls: 8 },
  { id: 'bird3', title: '跃水捕获 3 只海鸟', stat: 'birds', target: 3, pearls: 12 },
  { id: 'combo12', title: '达成 12 连击', stat: 'maxCombo', target: 12, pearls: 10 },
  { id: 'biteBig1', title: '以小搏大咬倒 1 只大猎物', stat: 'bittenDown', target: 1, pearls: 14 },
  { id: 'frenzy1', title: '触发 1 次黄金狂吃', stat: 'frenzies', target: 1, pearls: 10 },
  { id: 'golden2', title: '吃掉 2 只金色梦鱼', stat: 'goldenEaten', target: 2, pearls: 14 },
  { id: 'rally1', title: '鲸歌召群围猎大猎物', stat: 'rallyHits', target: 4, pearls: 12 },
  { id: 'depth350', title: '下潜至 350 米深海', stat: 'maxDepth', target: 350, pearls: 10 },
  { id: 'onBeat3', title: '狂吃时踩拍进食 3 次', stat: 'onBeat', target: 3, pearls: 14 },
  { id: 'scavenge3', title: '捡食生态残骸 3 次', stat: 'scavenged', target: 3, pearls: 12 },
  { id: 'ship1', title: '飞跃游轮震落梦珠', stat: 'shipRaids', target: 1, pearls: 12 },
  { id: 'giant1', title: '狩猎 1 只深海巨兽', stat: 'giants', target: 1, pearls: 24 },
  { id: 'eat80', title: '单局吞食 80 只猎物', stat: 'eaten', target: 80, pearls: 18 },
  { id: 'score12k', title: '单局得分达到 12000', stat: 'score', target: 12000, pearls: 20 },
]);

export const OPEN_SEAS = LEVELS.map((level,index)=>populateChartSites(chartWorld(index,level,EXPEDITION.waterline),index));

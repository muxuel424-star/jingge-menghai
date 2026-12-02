// 深海猎场 · 数值与内容表
// 设计原则：一切为了「游、吃、长大」的循环服务。

export const VIEW = { w: 1280, h: 720 };

export const WORLD = {
  width: 12800,
  height: 4600,
  surface: 150,          // 水面 y
  spawn: { x: 760, y: 640 },
  bottomMargin: 30,
};

// 玩家体型的六个进化阶。mass 决定「能吞下什么」。
export const TIERS = [
  { name: '幼鲨', r: 20, mass: 1.0, biomass: 0, hp: 100, speed: 208, maxDepth: 1700, desc: '见什么吃什么，先活下来。' },
  { name: '灰鲨', r: 27, mass: 1.9, biomass: 300, hp: 150, speed: 218, maxDepth: 2400, desc: '海豹和海龟开始进你的食谱。' },
  { name: '虎鲨', r: 35, mass: 3.2, biomass: 1000, hp: 225, speed: 227, maxDepth: 3100, desc: '可以和锤头鲨正面碰一碰。' },
  { name: '大白鲨', r: 45, mass: 5.5, biomass: 2500, hp: 325, speed: 236, maxDepth: 3700, desc: '沉船区再没有能挡住你的东西。' },
  { name: '巨齿鲨', r: 58, mass: 9.0, biomass: 5500, hp: 470, speed: 245, maxDepth: 4300, desc: '整片海都是餐盘。' },
  { name: '利维坦', r: 74, mass: 15.0, biomass: 11000, hp: 660, speed: 254, maxDepth: 4700, desc: '抹香鲸也只是大号午餐。' },
  { name: '深渊之主', r: 92, mass: 26.0, biomass: 20000, hp: 920, speed: 264, maxDepth: 5200, desc: '海面之下，你说了算。' },
];

export const BIOMES = [
  {
    key: 'reef', name: '珊瑚浅滩', x0: 0, x1: 3200, floor: 1520, amp: 230,
    water: ['#7df0f4', '#0d9cc0', '#04334f'],
    sand: '#e9d6a6', sandDeep: '#b39a6c', rock: '#2d7a80', rockHi: '#4ea9a8',
    accent: '#ff7a59', accent2: '#ffc44d', kelp: false,
    tag: '阳光、珊瑚、成群的小鱼。',
  },
  {
    key: 'kelp', name: '海藻森林', x0: 3200, x1: 6400, floor: 2240, amp: 280,
    water: ['#63e0bf', '#0d7d6a', '#03261f'],
    sand: '#cbbc8b', sandDeep: '#8a7d52', rock: '#2b4a3a', rockHi: '#48785c',
    accent: '#7bd44f', accent2: '#d7f26a', kelp: true,
    tag: '巨藻丛里藏着乌贼和海豹。',
  },
  {
    key: 'wreck', name: '沉船坟场', x0: 6400, x1: 9600, floor: 3020, amp: 320,
    water: ['#86b4e8', '#27507c', '#060f20'],
    sand: '#989a86', sandDeep: '#5f6557', rock: '#2b3348', rockHi: '#4c5a76',
    accent: '#c96a44', accent2: '#e8b45c', kelp: false,
    tag: '沉船、矿雷和带鱼枪的潜水员。',
  },
  {
    key: 'abyss', name: '深渊裂谷', x0: 9600, x1: 12800, floor: 4000, amp: 420,
    water: ['#7a6ae0', '#2a1c5e', '#03020c'],
    sand: '#4c4069', sandDeep: '#2a2344', rock: '#1b1630', rockHi: '#3a3160',
    accent: '#5ef0e0', accent2: '#ff4fd8', kelp: false,
    tag: '没有光，只有更大的嘴。',
  },
];

export const BIOME_BY_KEY = Object.fromEntries(BIOMES.map(b => [b.key, b]));

// 物种：mass 决定谁能吃谁；food 决定回饱食与成长；coins 决定掉落。
export const SPECIES = {
  plankton: {
    name: '浮游生物', kind: 'plankton', r: 7, mass: 0.012, food: 1, coins: 0,
    biomes: ['reef', 'kelp', 'wreck'], depth: [200, 1400], groups: 4, groupSize: 22,
    behavior: 'drift', speed: 16, flee: 0, sting: 0, color: { body: '#bff6e3', fin: '#7fe3c8', belly: '#ffffff', accent: '#4cc7a8' },
  },
  sardine: {
    name: '沙丁鱼', kind: 'fish', r: 9, mass: 0.05, food: 5, coins: 2,
    biomes: ['reef', 'kelp', 'wreck'], depth: [260, 1500], groups: 12, groupSize: 13,
    behavior: 'school', speed: 82, flee: 210, sting: 0, color: { body: '#dcf7fb', fin: '#8adbe8', belly: '#ffffff', accent: '#2d9db4' },
  },
  seahorse: {
    name: '海马', kind: 'seahorse', r: 10, mass: 0.09, food: 6, coins: 2,
    biomes: ['reef'], depth: [500, 1400], groups: 8, groupSize: 2,
    behavior: 'graze', speed: 22, flee: 90, sting: 0, color: { body: '#ffb44d', fin: '#ff8a3d', belly: '#ffe2a8', accent: '#a8541a' },
  },
  crab: {
    name: '珊瑚蟹', kind: 'crab', r: 14, mass: 0.24, food: 13, coins: 3,
    biomes: ['reef', 'kelp'], depth: [1100, 2600], groups: 12, groupSize: 1,
    behavior: 'graze', speed: 44, flee: 130, sting: 0, color: { body: '#ff7a59', fin: '#ff5a3c', belly: '#ffd0b0', accent: '#8f2f1c' },
  },
  jelly: {
    name: '水母', kind: 'jelly', r: 16, mass: 0.12, food: 9, coins: 2,
    biomes: ['reef', 'kelp', 'abyss'], depth: [260, 3200], groups: 5, groupSize: 2,
    behavior: 'drift', speed: 18, flee: 0, sting: 6, spiky: true, glow: true,
    color: { body: '#ff9ee6', fin: '#ff7ad9', belly: '#ffd6f4', accent: '#a83a8f' },
  },
  puffer: {
    name: '河豚', kind: 'puffer', r: 16, mass: 0.4, food: 22, coins: 4,
    biomes: ['reef', 'kelp'], depth: [300, 1600], groups: 4, groupSize: 1,
    behavior: 'drift', speed: 26, flee: 120, sting: 8, spiky: true,
    color: { body: '#ffe08a', fin: '#ffc44d', belly: '#fff6d8', accent: '#a8781a' },
  },
  turtle: {
    name: '玳瑁', kind: 'turtle', r: 20, mass: 0.6, food: 26, coins: 5,
    biomes: ['reef', 'kelp'], depth: [240, 1300], groups: 7, groupSize: 1,
    behavior: 'graze', speed: 34, flee: 120, sting: 0, color: { body: '#7fbf5a', fin: '#4f8f3a', belly: '#e8dfa8', accent: '#2f5f22' },
  },
  gull: {
    name: '海鸥', kind: 'gull', r: 13, mass: 0.18, food: 15, coins: 3,
    biomes: ['reef', 'kelp', 'wreck'], depth: [40, 120], groups: 5, groupSize: 3,
    behavior: 'fly', speed: 110, flee: 260, sting: 0, color: { body: '#ffffff', fin: '#dfe8ee', belly: '#ffffff', accent: '#ffc44d' },
  },
  grouper: {
    name: '石斑鱼', kind: 'fish', r: 24, mass: 1.15, food: 30, coins: 6,
    biomes: ['reef', 'kelp'], depth: [600, 2000], groups: 6, groupSize: 1,
    behavior: 'hunt', speed: 74, flee: 130, sting: 0, hunter: true, dmg: 6,
    color: { body: '#9d7a5a', fin: '#7a5a3e', belly: '#e0cba8', accent: '#4a3320' },
  },
  barracuda: {
    name: '梭鱼', kind: 'fish', r: 20, mass: 1.05, food: 27, coins: 6,
    biomes: ['reef', 'kelp', 'wreck'], depth: [500, 2200], groups: 4, groupSize: 5,
    behavior: 'school', speed: 128, flee: 170, sting: 0, hunter: true, dmg: 7,
    color: { body: '#b9c9d2', fin: '#7f94a0', belly: '#f2f7fa', accent: '#3c5560' },
  },
  eel: {
    name: '海鳗', kind: 'eel', r: 15, mass: 0.5, food: 25, coins: 6,
    biomes: ['reef', 'kelp', 'wreck'], depth: [800, 2600], groups: 4, groupSize: 1,
    behavior: 'ambush', speed: 60, flee: 0, sting: 9, hunter: true, dmg: 9,
    color: { body: '#8a9f5a', fin: '#6d7f42', belly: '#d8dfa8', accent: '#3f4a22' },
  },
  octopus: {
    name: '章鱼', kind: 'octopus', r: 20, mass: 1.1, food: 33, coins: 8,
    biomes: ['reef', 'kelp', 'wreck'], depth: [700, 2400], groups: 6, groupSize: 1,
    behavior: 'graze', speed: 40, flee: 150, sting: 4,
    color: { body: '#e88a8a', fin: '#c96060', belly: '#ffd6d6', accent: '#7a2f2f' },
  },
  seal: {
    name: '海豹', kind: 'seal', r: 26, mass: 1.3, food: 42, coins: 10,
    biomes: ['kelp', 'wreck'], depth: [200, 1500], groups: 6, groupSize: 2,
    behavior: 'graze', speed: 96, flee: 210, sting: 0,
    color: { body: '#9aa7b2', fin: '#6f7d88', belly: '#e8eef2', accent: '#3f4c56' },
  },
  dolphin: {
    name: '海豚', kind: 'dolphin', r: 30, mass: 2.1, food: 55, coins: 13,
    biomes: ['reef', 'kelp', 'wreck'], depth: [240, 1700], groups: 2, groupSize: 3,
    behavior: 'school', speed: 165, flee: 240, sting: 0,
    color: { body: '#7fb8d8', fin: '#4f88a8', belly: '#e8f6ff', accent: '#245a78' },
  },
  swordfish: {
    name: '剑鱼', kind: 'sword', r: 28, mass: 1.9, food: 50, coins: 12,
    biomes: ['wreck', 'kelp'], depth: [600, 2200], groups: 2, groupSize: 1,
    behavior: 'hunt', speed: 150, flee: 180, sting: 0, hunter: true, dmg: 15, charge: true,
    color: { body: '#7c8ea6', fin: '#4f6480', belly: '#dfe8f2', accent: '#1f3048' },
  },
  tuna: {
    name: '金枪鱼', kind: 'fish', r: 24, mass: 1.6, food: 40, coins: 9,
    biomes: ['kelp', 'wreck'], depth: [350, 1900], groups: 5, groupSize: 6,
    behavior: 'school', speed: 150, flee: 230, sting: 0,
    color: { body: '#3c5f8f', fin: '#ffd24d', belly: '#dfe9f2', accent: '#1f3350' },
  },
  manta: {
    name: '蝠鲼', kind: 'ray', r: 40, mass: 3.6, food: 95, coins: 22,
    biomes: ['reef', 'kelp', 'wreck'], depth: [300, 1800], groups: 3, groupSize: 1,
    behavior: 'drift', speed: 62, flee: 160, sting: 0,
    color: { body: '#2f3f55', fin: '#26344a', belly: '#e6eef4', accent: '#8fa8c0' },
  },
  orca: {
    name: '虎鲸', kind: 'orca', r: 50, mass: 7.2, food: 210, coins: 55,
    biomes: ['kelp', 'wreck'], depth: [250, 2200], groups: 2, groupSize: 2,
    behavior: 'school', speed: 175, flee: 0, sting: 0, hunter: true, dmg: 22,
    color: { body: '#15181f', fin: '#0f1218', belly: '#f4f7fa', accent: '#f4f7fa' },
  },
  oarfish: {
    name: '皇带鱼', kind: 'eel', r: 30, mass: 4.6, food: 130, coins: 30,
    biomes: ['wreck', 'abyss'], depth: [1600, 3600], groups: 3, groupSize: 1,
    behavior: 'drift', speed: 40, flee: 120, sting: 0,
    color: { body: '#d8dfe8', fin: '#ff4a5a', belly: '#f4f7fa', accent: '#8a97a8' },
  },
  glowfish: {
    name: '深渊灯鱼', kind: 'fish', r: 11, mass: 0.35, food: 12, coins: 3,
    biomes: ['abyss'], depth: [2500, 4300], groups: 9, groupSize: 9,
    behavior: 'school', speed: 90, flee: 200, sting: 0, glow: true,
    color: { body: '#2a3a5e', fin: '#5ef0e0', belly: '#9ffbff', accent: '#5ef0e0' },
  },
  hammerhead: {
    name: '锤头鲨', kind: 'hammer', r: 38, mass: 2.7, food: 78, coins: 20,
    biomes: ['wreck', 'kelp'], depth: [900, 2800], groups: 2, groupSize: 1,
    behavior: 'hunt', speed: 138, flee: 0, sting: 0, hunter: true, dmg: 14,
    color: { body: '#8d9fb2', fin: '#62768c', belly: '#e6eef6', accent: '#2d3e52' },
  },
  leopard: {
    name: '豹纹鲨', kind: 'shark', r: 32, mass: 1.75, food: 58, coins: 14,
    biomes: ['kelp'], depth: [600, 2200], groups: 2, groupSize: 1,
    behavior: 'hunt', speed: 120, flee: 0, sting: 0, hunter: true, dmg: 11,
    color: { body: '#c2b088', fin: '#a08c62', belly: '#efe6c8', accent: '#5a4a2a' },
  },
  tiger: {
    name: '虎鲨', kind: 'shark', r: 46, mass: 4.0, food: 110, coins: 28,
    biomes: ['wreck', 'abyss'], depth: [1000, 3400], groups: 2, groupSize: 1,
    behavior: 'hunt', speed: 145, flee: 0, sting: 0, hunter: true, dmg: 19,
    color: { body: '#7a8570', fin: '#5a6452', belly: '#d8ddc8', accent: '#2f3628' },
  },
  greatwhite: {
    name: '大白鲨', kind: 'shark', r: 56, mass: 6.2, food: 170, coins: 42,
    biomes: ['wreck', 'abyss'], depth: [1200, 3800], groups: 1, groupSize: 1,
    behavior: 'hunt', speed: 168, flee: 0, sting: 0, hunter: true, dmg: 25,
    color: { body: '#8a99a8', fin: '#5f7080', belly: '#f2f7fa', accent: '#22303e' },
  },
  whaleshark: {
    name: '鲸鲨', kind: 'whaleshark', r: 70, mass: 8.4, food: 240, coins: 60,
    biomes: ['reef', 'kelp', 'wreck'], depth: [300, 2000], groups: 1, groupSize: 1,
    behavior: 'drift', speed: 46, flee: 0, sting: 0,
    color: { body: '#4c6f8f', fin: '#36536e', belly: '#cfe0ec', accent: '#d8f0ff' },
  },
  diver: {
    name: '潜水员', kind: 'diver', r: 17, mass: 1.0, food: 46, coins: 38,
    biomes: ['wreck'], depth: [700, 2600], groups: 4, groupSize: 2,
    behavior: 'hunt', speed: 86, flee: 120, sting: 0, hunter: true, dmg: 12, ranged: true,
    color: { body: '#2c3e50', fin: '#ffb03a', belly: '#8fb8c8', accent: '#ff5a3c' },
  },
  sub: {
    name: '深潜器', kind: 'sub', r: 30, mass: 3.2, food: 85, coins: 66,
    biomes: ['wreck'], depth: [1200, 3000], groups: 1, groupSize: 1,
    behavior: 'hunt', speed: 70, flee: 0, sting: 0, hunter: true, dmg: 17, armored: true, ranged: true,
    color: { body: '#e8b23a', fin: '#8a6a1a', belly: '#fff0c0', accent: '#3a3020' },
  },
  angler: {
    name: '灯笼鱼', kind: 'angler', r: 18, mass: 0.7, food: 30, coins: 8,
    biomes: ['abyss'], depth: [2600, 4400], groups: 10, groupSize: 1,
    behavior: 'ambush', speed: 50, flee: 90, sting: 7, hunter: true, dmg: 9, glow: true,
    color: { body: '#3e3552', fin: '#2a2340', belly: '#6f5f8a', accent: '#5ef0e0' },
  },
  ghostshark: {
    name: '幽灵鲨', kind: 'shark', r: 34, mass: 2.4, food: 68, coins: 16,
    biomes: ['abyss'], depth: [2800, 4300], groups: 5, groupSize: 1,
    behavior: 'hunt', speed: 122, flee: 0, sting: 0, hunter: true, dmg: 16, glow: true,
    color: { body: '#b8d4e8', fin: '#7fa8c4', belly: '#eefaff', accent: '#5ef0e0' },
  },
  magmacrab: {
    name: '熔岩蟹', kind: 'crab', r: 19, mass: 0.8, food: 38, coins: 9,
    biomes: ['abyss'], depth: [3500, 4500], groups: 8, groupSize: 1,
    behavior: 'graze', speed: 38, flee: 100, sting: 10,
    color: { body: '#ff5a3c', fin: '#c02a1a', belly: '#ffb08a', accent: '#ffc44d' },
  },
  colossal: {
    name: '大王乌贼', kind: 'squid', r: 72, mass: 10.5, food: 300, coins: 85,
    biomes: ['abyss'], depth: [3000, 4400], groups: 1, groupSize: 1,
    behavior: 'ambush', speed: 92, flee: 0, sting: 0, hunter: true, dmg: 24,
    color: { body: '#b05ad8', fin: '#7a3aa0', belly: '#e8b8ff', accent: '#4a1a68' },
  },
  spermwhale: {
    name: '抹香鲸', kind: 'whale', r: 96, mass: 18.5, food: 480, coins: 130,
    biomes: ['abyss'], depth: [2400, 4200], groups: 1, groupSize: 1,
    behavior: 'drift', speed: 60, flee: 0, sting: 0, hunter: true, dmg: 32, ram: true,
    color: { body: '#5a6b7a', fin: '#3f4d5a', belly: '#a8b8c4', accent: '#1f2a33' },
  },
  leviathan: {
    name: '利维坦', kind: 'leviathan', r: 126, mass: 36, food: 1600, coins: 420,
    biomes: ['abyss'], depth: [4000, 4600], groups: 1, groupSize: 1,
    behavior: 'hunt', speed: 132, flee: 0, sting: 0, hunter: true, dmg: 52, boss: true, glow: true,
    color: { body: '#26304a', fin: '#182038', belly: '#4a5878', accent: '#5ef0e0' },
  },
};

export const SPECIES_ORDER = Object.keys(SPECIES);

export const UPGRADES = [
  { key: 'bite', name: '咬合力', icon: 'jaw', max: 6, base: 90, mul: 1.75, desc: '咬得更狠，能一口吞下的猎物更大。', stat: lv => `咬伤 ${16 + lv * 18} · 吞咽上限 ${Math.round((0.85 + lv * 0.035) * 100)}%` },
  { key: 'speed', name: '尾鳍', icon: 'fin', max: 6, base: 80, mul: 1.7, desc: '游得更快，冲刺更远。', stat: lv => `游速 +${lv * 4}%` },
  { key: 'vital', name: '心脏', icon: 'heart', max: 6, base: 100, mul: 1.75, desc: '更耐咬，能硬扛大家伙。', stat: lv => `生命 +${lv * 20}` },
  { key: 'belly', name: '胃袋', icon: 'belly', max: 6, base: 85, mul: 1.7, desc: '饿得更慢，跑得更远。', stat: lv => `饱食 +${lv * 12} · 饥饿 -${Math.round(lv * 5.5)}%` },
  { key: 'magnet', name: '侧线', icon: 'wave', max: 6, base: 70, mul: 1.65, desc: '感知水流，嘴边的猎物自动吸进来。', stat: lv => `吸食范围 +${lv * 11}` },
];

export const MISSION_POOL = [
  { id: 'sardine', kind: 'count', key: 'sardine', need: 15, text: '吞下 15 条沙丁鱼', reward: 40 },
  { id: 'turtle', kind: 'count', key: 'turtle', need: 3, text: '吃掉 3 只玳瑁', reward: 60 },
  { id: 'jelly', kind: 'count', key: 'jelly', need: 4, text: '吃掉 4 只水母', reward: 50 },
  { id: 'seal', kind: 'count', key: 'seal', need: 3, text: '吃掉 3 只海豹', reward: 90 },
  { id: 'diver', kind: 'count', key: 'diver', need: 2, text: '吞掉 2 名潜水员', reward: 120 },
  { id: 'shark', kind: 'killShark', need: 1, text: '咬死 1 条敌对鲨鱼', reward: 140 },
  { id: 'combo', kind: 'combo', need: 12, text: '打出 12 连吃', reward: 70 },
  { id: 'depth', kind: 'depth', need: 250, text: '下潜到 250 米', reward: 80 },
  { id: 'biomass', kind: 'biomass', need: 220, text: '吃掉 220 生物量', reward: 60 },
  { id: 'tier', kind: 'tier', need: 3, text: '成长到虎鲨', reward: 150 },
  { id: 'whale', kind: 'count', key: 'whaleshark', need: 1, text: '吃掉 1 条鲸鲨', reward: 200 },
  { id: 'breach', kind: 'breach', need: 3, text: '跃出水面 3 次', reward: 50 },
  { id: 'gull', kind: 'count', key: 'gull', need: 2, text: '跳出水面抓 2 只海鸥', reward: 90 },
  { id: 'squid', kind: 'count', key: 'colossal', need: 1, text: '吃掉 1 只大王乌贼', reward: 180 },
  { id: 'tuna', kind: 'count', key: 'tuna', need: 6, text: '追上并吃掉 6 条金枪鱼', reward: 90 },
  { id: 'orca', kind: 'count', key: 'orca', need: 1, text: '反杀 1 头虎鲸', reward: 260 },
  { id: 'rush', kind: 'rush', need: 2, text: '触发 2 次嗜血狂潮', reward: 100 },
];

export const TUNE = {
  sim: { step: 1 / 60, maxDt: 0.25, maxSteps: 5 },
  player: {
    accel: 6.5, drag: 2.2, boostMul: 1.62, boostDrain: 30, boostRegen: 20,
    biteCd: 0.42, biteTime: 0.2, lunge: 330, biteReach: 1.15,
    autoEatCd: 0.09, hurtInvuln: 0.85, knockback: 280,
    hungerDrain: 1.25, starveDamage: 5, pressureDamage: 4.5,
    eatHungerMul: 1.25, eatHeal: 0.16, maxHungerBase: 100,
  },
  combo: { window: 2.6, step: 4, mulStep: 0.35, maxMul: 5 },
  rush: { fill: 0.45, duration: 7, speed: 1.3, score: 2, eatMargin: 1.35 },
  economy: { scorePerFood: 10, coinMul: 1.0, chestCoins: 45, pearlCoins: 12 },
  eco: { predatorInterval: 0.45, corpseTime: 12, respawnMin: 6, respawnMax: 14, despawnRadius: 5200 },
  camera: { lookAhead: 0.22, smooth: 5.5 },
};

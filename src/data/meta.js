export const SAVE_KEY = 'jg_save_v2';
export const LEGACY_KEY = 'jg_hunt_save_v1';
export const RANKS = ['C', 'B', 'A', 'S'];
export const UPGRADE_NAMES = { belly: '大胃袋', fin: '鳍力', fat: '厚脂肪', echo: '回声鲸歌' };
export const MISSION_NAMES = {
  fry60: '吃掉60条小荧鱼', frag3: '集齐 3 段心事', chain12: '梦链达到12条', perfect3: '鲸歌 PERFECT ×3',
  clean: '无伤通关', abyss1: '反杀 1 只巨口鮟鱇', melody: '集齐 3 段旋律', nohitboss: 'BOSS 战无伤',
  fast: '10 分钟内通关', tapir: '唱睡 2 只梦貘', hidden: '找到隐藏战利品', win: '通关第 5 关',
};
export const ACHIEVEMENTS = [
  { id: 'first', name: '首次通关', test: (r) => r.win },
  { id: 'clean', name: '无伤通关', test: (r) => r.win && r.hits === 0 },
  { id: 'noDash', name: '不冲刺通关', test: (r) => r.win && r.dashSeconds === 0 },
  { id: 'calm', name: '催眠大师', test: (r) => r.nightmaresSlept >= 3 },
  { id: 'abyss', name: '巨口反杀', test: (r) => r.abyss >= 1 },
  { id: 'abyss5', name: '巨口克星', test: (_, m) => m.stats.totalAbyss >= 5 },
  { id: 'perfect3', name: '应答 3 连 PERFECT', test: (r) => r.maxGatePerfects >= 3 },
  { id: 'souvenirs', name: '战利品全收集', test: (_, m) => m.souvenirs.length === 5 },
  { id: 'stories', name: '心事全收集', test: (_, m) => m.codex.fragments.length === 15 },
  { id: 'species', name: '图鉴全开', test: (_, m) => m.codex.species.length === 9 },
  { id: 'allDreams', name: '全关卡通关', test: (_, m) => Object.values(m.levels).every((l) => l.cleared) },
  { id: 'rankS', name: 'S 评价', test: (r) => r.rank === 'S' },
  { id: 'chain12', name: '12 连梦链', test: (r) => r.maxChain >= 12 },
  { id: 'fry60', name: '一局吃 60 条小鱼', test: (r) => r.fry >= 60 },
  { id: 'melody', name: '旋律全收集', test: (r) => r.melodies >= 3 },
  { id: 'giant', name: '最终形态', test: (r) => r.tier === 2 },
  { id: 'shortcuts', name: '近道达人', test: (r) => r.shortcuts >= 2 },
  { id: 'delivery', name: '累计送梦 100', test: (_, m) => m.stats.totalDreams >= 100 },
  { id: 'perfect10', name: 'PERFECT ×10', test: (r) => r.perfects >= 10 },
  { id: 'bossClean', name: 'BOSS 无伤', test: (r) => r.win && r.bossHits === 0 },
];
export const META_RULES = { debounce: 500, minWage: 5, maxWage: 25, scorePerPearl: 400, failurePay: 0.3, firstClear: 30 };


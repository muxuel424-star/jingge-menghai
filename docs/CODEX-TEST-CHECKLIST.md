# 《鲸歌梦海·自由探索》对标饥饿鲨 + 创新 · Codex 测试清单

> 对应本次改动文件：
> - 数据层：[expedition.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/data/expedition.js)、[habitats.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/data/habitats.js)
> - 模拟层：[game.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/sim/game.js)、[expedition.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/sim/expedition.js)、[habitats.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/sim/systems/habitats.js)、[movement.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/sim/systems/movement.js)、[feeding.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/sim/systems/feeding.js)、[world.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/sim/systems/world.js)、[surface.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/sim/systems/surface.js)
> - 渲染 / UI / 音频：[expedition.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/render/expedition.js)、[habitats.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/render/habitats.js)、[surface-life.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/render/surface-life.js)、[fx.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/render/fx.js)、[renderer.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/render/renderer.js)、[camera.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/render/camera.js)、[expedition-home.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/ui/expedition-home.js)、[explore.css](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/ui/explore.css)、[sfx.js](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/src/audio/sfx.js)
> - 工具：[balance-probe.mjs](file:///C:/Users/鹿与溪/Desktop/ai项目/鲸歌梦海/tools/balance-probe.mjs)

---

## 一、回归命令清单（直接执行）

1. **单文件打包 & 体积预算检查（≤ 9 MiB）**
   ```bash
   npm run build:whale
   ```
2. **原有探索 & 生态 & 战役单元测试回归**
   ```bash
   node --test test/expedition.test.js
   node --test test/habitat.test.js
   node --test test/sim.test.js
   ```
3. **无头平衡探针检查**
   ```bash
   node tools/balance-probe.mjs 8
   ```
   - 验收基准：
     - `idleStarve.hungry` 在 **70–95s**，`idleStarve.dead` 在 **80–105s**
     - 8 组随机种子冲刺到门 `avgDamage > 15`、`avgTells >= 8`
     - 休闲不冲刺巡游（`dash: false`）在第一片海有真实死亡风险
4. **浏览器端到端冒烟 & 截图回归**
   ```bash
   node tools/capture-expedition.cjs
   node tools/capture-home.cjs
   ```
   - 验收基准：`pageErrors / consoleErrors / failures` 全为空，首屏、跃水、Boss 战、切海域、养成购买与存档读写全通过。

---

## 二、建议 Codex 补齐到 `test/expedition.test.js` 的新增单元测试

### 1. 生存与天敌威胁
- [ ] **空腹饿死节奏**：清空鱼群原地挂机，确认 `p.stability` 在 ~80s 内归零，随后按 `maxHp * SURVIVAL.starveDamage` 持续掉血并在 ~90s 结算 `DEVOURED`；体型变大后饥饿掉速确实快于初始体型。
- [ ] **天敌追击与接触撕咬**：非狂吃状态下，让 `porcelainShark` / `greatShark` 处于 `OPEN_HUNT.sense (560)` 内，确认进入 `hunt -> tell -> attack` 且能命中静止/巡游玩家；即使非 `attack` 阶段，玩家正面撞入大于嘴部尺寸的激进掠食者也会触发接触咬伤。
- [ ] **骨鲸中立与记仇机制**：`archiveWhale` 默认不主动追击出生点附近玩家；玩家主动咬击它后 `enraged > 0` 并转入追击反击。
- [ ] **威胁预警列表**：被追击或激怒且塞不进嘴的掠食者进入 `game.habitat.threats`。

### 2. 以小搏大、体型反转与生态借刀
- [ ] **大猎物血量与咬伤**：初始体型咬击 `greatShark`（`!fitsMouth`）不会无效，触发 `wild.hurt` 事件、扣减 `hp`、置 `hitFlash > 0` 与 `enraged > 0`；从背后咬击享有 `backMul (1.4x)` 伤害加成。
- [ ] **残血斩杀与巨兽吞噬**：将 `greatShark` / `archiveWhale` 血量压到 `<= 35%`（`SURVIVAL.biteDownThreshold`）后，`canEatWild` 返回 `true`，咬击直接整只吞噬，`stats.giants++`、`stats.bittenDown++`，获得 `spec.pearls`、`spec.mem`，并在周围生成 3 块 `edible: true` 残骸。
- [ ] **甲壳破甲**：正面咬击带 `armour` 物种（如 `shellTurtle` / `sapphire`）造成 40% 伤害，累计 2 次破甲（`armorBroken = true`）并眩晕 1.4s，触发 `fish.crack`。
- [ ] **生态借刀（残骸捡食）**：当掠食者捕食另一条野生鱼时生成 `edible: true` 残骸，玩家靠近可直接捡食并增加 `stats.scavenged`、`stats.eaten`、`mem` 和饱食度。
- [ ] **开放海域成长上限**：高 `mem` 下 `p.r` 按 `23 + 122*(1 - e^{-mem/980})` 持续成长突破原 89 上限（最高趋近 145），同时 `mem=270` 时仍满足原测试（能吃 `r=41`、不能吃 `r=150`）。

### 3. 黄金梦鱼 & 节奏狂潮（Frenzy）
- [ ] **黄金梦鱼充能**：地图中存在 `f.golden === true` 的非巨兽非带刺野生鱼；吞食后获得 `FRENZY.goldenPearls (+2)`、大幅增加 `satiety (+85)` 且 `stats.goldenEaten++`。
- [ ] **狂吃无敌与大嘴判定**：开放海域 `p.frenzy > 0` 时调用 `damagePlayer` 返回 `false` 且不扣血（Boss 战内仍正常受击）；狂吃期间嘴部半径放大至 `×1.28`（小体型 `r=40` 依然不吸 `r=130` 巨兽）。
- [ ] **148 BPM 踩拍进食（创新点）**：`p.frenzy > 0` 且 `p.frenzyElapsed` 落在拍点 `±0.11s` 窗口内进食（`amount > 0`），触发 `frenzy.beat`、`stats.onBeat++`、得分额外 `×1.5` 且延长 `p.frenzy`（总延长不超过 `FRENZY.maxExtend = 6s`）；离拍进食不触发。

### 4. 跃水水面交互（`src/sim/systems/surface.js`）
- [ ] **海鸟空中连跳捕食**：`p.airborne === true` 撞到 `surface.birds` 时吃掉海鸟（`bird.dead = 16`），`stats.birds++`，且给予向上连跳速度 `p.vy <= -240`；鹈鹕额外掉 `+1` 珍珠。
- [ ] **游轮梦珠雨**：玩家跃水掠过 `surface.ships` 甲板区域（`raidCd <= 0`），触发 `ship.raid`、`stats.shipRaids++`、`ship.shake > 0`，并喷出 6 颗可拾取 `orb`。
- [ ] **直升机空投箱**：直升机在玩家 1200px 范围内周期投放降落伞 `crate`；空中接住收益为水面拾取的 **2 倍**（珍珠与狂吃充能）。

### 5. 鲸歌召群（创新点）& 形态被动
- [ ] **鲸歌召群围猎**：释放 `Good` / `Perfect` 鲸歌后，附近 `r <= 24` 且非带刺小鱼进入 `charmed = 14` 状态（数量受 `FORMS[form].rallyCap` 限制），不会被玩家误吞；咬击大猎物时所有已召群小鱼自动锁敌冲锋造成 `OPEN_HUNT.rallyDamage (6)` 伤害并累加 `stats.rallyHits`，可补刀击杀目标。
- [ ] **三形态差异化被动**：
  - `basic`（大肥鱼）：`songRadius` 为基础的 `1.25x`，召群上限 `10`
  - `tide`（潮鳍）：冲刺时 `115px` 内可吃小鱼被尾流吸向玩家；向上跃水初速为 `1.15x`
  - `armour`（岩甲）：受到伤害减少 `20%`；冲刺撞到 `r <= p.r * 1.35` 生物造成 `1.2s` 眩晕

### 6. 实时任务、最高分与战报存档
- [ ] **3 条实时任务轮换**：开局自动分配 3 条 `EXPEDITION_MISSIONS`；任一任务达成后立即加珍珠、发 `mission.complete`、记录进 `progress.missionsDone` 并无缝补位下一条（累计型任务从当前基数重新计数）。
- [ ] **最高纪录与战报结算**：`finish()` 正确计算并持久化 `progress.bestScore / bestSize / bestEaten`，首次破纪录 `result.newRecord === true`，返回字段包含 `score / maxSize / maxCombo / birds / giants / missions / earned`。

---

## 三、浏览器视觉与手测核对项（截图人工/脚本复查）

- [ ] **主页（`expedition-home`）**：左下角形态栏清晰显示当前形态被动文案；无遮挡、与 `capture-home.cjs` 交互不冲突；结束一局回到主页后 `.home-result` 显示完整多指标战报，刷新页面后仍保留最高分纪录。
- [ ] **海面 & 跃水截图**：海鸟、游轮、直升机与实际碰撞位置一致；跃过游轮可见船身晃动与金色梦珠抛物线喷出；直升机下可见橙色降落伞空投箱。
- [ ] **水下 HUD & 反馈**：
  - 左上角得分 / 最高分 / 珍珠 / 体型倍数清晰可读，召群时出现 `♪ 鲸歌召群 ×N`
  - 右上角 3 条任务条不与右上角暂停按钮重叠，Boss 战自动隐藏
  - 饱食 `< 25%` 时左下角面板红框闪烁并提示 `饥饿!`
  - 狂吃期间玩家周围出现 148 BPM 扩散金环、狂吃条旁出现节拍脉冲点，踩拍进食弹出 `♪ 踩拍 ×1.5!`
  - 咬击大鱼/巨兽出现头顶血条（低于 35% 变金闪烁）与浮动伤害数字（背咬金色高亮）
  - 屏幕外有掠食者追击时，屏幕边缘出现红色闪烁箭头 `!`
  - 体型变大后镜头平滑拉远，无裁切或卡墙异常

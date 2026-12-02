# 鲸歌梦海 · 体验重制方案 v3

> 交付对象：Codex（按工作包顺序执行）
> 依据：2026-12-02 对 `src/expedition-main.js` 全链路代码审阅 + `dist/鲸歌梦海-自由探索.html` 实机截图
> 目标：把"能玩"变成"想玩、停不下来、记得住"

---

## 0. 一句话诊断

游戏现在**骨架已经完整**（五海、五首领、形态、吞食、狂吃、海面、任务、养成全都有），
问题全部集中在**表现层与反馈层**：玩家做一件事，游戏没有用足够强、足够准、足够有节奏的方式回应他。

六个问题归到三条根：

| 根因 | 对应问题 | 本质 |
| --- | --- | --- |
| **判定与表现不一致** | 3 吞食没反馈 | 视觉体积 ≫ 判定体积；按了没出招；出招了没命中；命中了没分量 |
| **同质化** | 2 海域没特色 / 4 首领没特色 | 五片海共用一套规则、一套镜头、一套节奏；首领共用一套"几何图形"视觉语言 |
| **信息与欲望缺位** | 1 首页 / 6 HUD / 5 水面 | 首页不展示"下一个是什么"；HUD 不制造紧迫；水面没有系统，只是背景 |

因此改造顺序不是"先美化"，而是：

**P0 手感（吞食）→ P0 信息（HUD）→ P0 欲望（首页）→ P1 差异（五海生态）→ P1 演出（首领）→ P1 新系统（海面）→ P2 收尾**

理由：吞食是每秒发生 3～8 次的动作，改它收益最高；HUD 是每一帧都在看的东西，改它成本最低；首页决定"要不要进第二局"，是留存闸门。

---

## 1. 总设计原则（所有工作包共同遵守）

1. **先准，再爽**：判定必须和玩家看到的身体一致。所有"打不到/吃不到"优先修判定，不许用特效掩盖。
2. **每一次反馈分四层**：判定层（对错）→ 触觉层（顿帧/震屏）→ 听觉层（音高/音色）→ 视觉层（粒子/字形）。四层缺一层，手感就"飘"。
3. **五海必须有三样不同**：规则不同、猎食链不同、镜头/声音不同。只换贴图不算不同。
4. **首领的每一招都要有"预告—蓄力—爆发—余韵"四拍**，且四拍各配一种声音与一种镜头语言。
5. **HUD 只回答三个问题**：我还能活多久？我现在多强？下一步干什么？其余全部收起。
6. **单文件预算**：`dist/鲸歌梦海-自由探索.html` 不得超过 9 MiB（`build.mjs` 硬限制）。新增美术一律 webp/avif 压缩，新增视频单条 ≤ 1.2 MiB、总时长 ≤ 30 秒。
7. **不许破坏**：`npm test`、`node --test test/expedition.test.js`、竖屏布局、`window.__jg2d` 调试钩子。

---

## 2. P0-1 吞食手感重构（对应问题 3）

### 2.1 现状与根因（逐条对应"碰到了却没触发"）

| # | 现象 | 代码原因 |
| --- | --- | --- |
| 1 | 视觉上明明贴上了，没吃掉 | 判定用圆心距离：`tickFeeding` 里 `reach = T.tiers[p.tier].reach(28/34/42) + f.r`（`src/sim/systems/feeding.js:47`）。玩家 `r = 23×size`（`src/sim/expedition.js:77`），最大约 35px；而角色贴图绘制高度约 90–110px（`src/render/animation.js` 的 `A.height` 档位）。**视觉半径约为判定半径的 2.5 倍**，嘴上咬到、判定圈没到。 |
| 2 | 按了咬没反应 | `startBite` 在 `p.dash < 6` 时直接 `return false`（`feeding.js:35`），没有任何提示音/动作。冲刺耗尽后玩家会以为"咬键坏了"。 |
| 3 | 咬过去了但空 | 咬击只开 0.18 秒窗口（`T.bite.hurtWindow`），冷却 0.48 秒（`T.bite.cd`），且判定是**以角色为圆心的圆**，不是"嘴的方向"。游动时身体朝前、判定在身后也算命中；斜向冲过去反而擦不到。 |
| 4 | 太小/太大都是"没反应" | `canEat` 用 `fitsMouth`（`prey.r ≤ r×mouthMul`）静默返回 false，玩家咬比自己嘴大的鱼，既不掉血也无提示，像 Bug。 |
| 5 | 吃到了但没分量 | 命中只给 `hitstop = 0.06`（`T.player.hitstop`），一律相同；`camera.impulse` 的 `bite` 值固定；无音高阶梯；只出一个 `chewRing`。 |
| 6 | 连击反馈在屏幕最右边 | `fx.js:170` 把 COMBO 画在 `VIEW.w-28, VIEW.h*.42`，字号 28，玩家视线在角色身上，看不到。 |

### 2.2 判定重做：嘴部胶囊 + 前向吸附

在 `src/sim/systems/feeding.js` 新增：

```js
// 嘴部位置：从身体中心沿朝向推出 0.55r，宽度 0.9r，长度 1.25r
export function mouthOf(p){
  return { x: p.x + Math.cos(p.angle)*p.r*.55, y: p.y + Math.sin(p.angle)*p.r*.55,
           r: p.r*.92, angle: p.angle };
}
export function inMouth(p, prey, extra=0){
  const m = mouthOf(p), dx = prey.x-m.x, dy = prey.y-m.y;
  const reach = m.r + prey.r + extra;
  if (dx*dx+dy*dy > reach*reach) return false;
  // 前方 ±72° 锥，避免"背后吞鱼"
  const a = Math.atan2(dy,dx), d = Math.abs(((a-m.angle+Math.PI*3)%(Math.PI*2))-Math.PI);
  return d < 1.26;
}
```

`tickFeeding` 用 `inMouth` 替换 `distance(p,f) > reach+f.r`。

**数值**（写进 `src/data/tuning.js` 的新段 `feel`，不要散落硬编码）：

```js
feel: {
  mouthLen: 1.25, mouthWide: .92, cone: 1.26,      // 弧度，±72°
  aimAssist: 1.35, aimCone: 1.9,                    // 咬击时吸附：1.35 倍判定、±109°
  autoEatRatio: .34, autoEatSpeed: 55,              // 猎物 ≤34% 体型且游速>55 时自动吞
  biteWindow: .24, biteCd: .38, biteCost: 3,        // 原 .18/.48/6
  lunge: 300, whiffGrace: .12,                      // 空咬后 120ms 内再按可重试
}
```

### 2.3 三条"预期必须成立"的规则

1. **贴脸即吃**：任何 `prey.r ≤ p.r×0.34` 的猎物，只要玩家在移动（速度>55）且进入嘴部胶囊，**不按咬也立刻吞下**。小鱼群不再需要玩家疯狂点 J。按 J 的意义变成"大口"：咽下 `≤p.r×0.55` 的，并带前冲。
2. **咬一定出动作**：`dash` 不足时照样播放咬击动画 + 水线 + 低音 whoosh，只减少伤害与突进距离；发 `bite.whiff` 事件，不静默失败。
3. **咬不动要有回应**：撞到 `prey.r > p.r×0.55` 的猎物，播"闷响 + 牙震 + 角色后坐 6px"，发 `bite.tooBig`，在猎物头顶冒 0.6 秒小字"太大"。这一条直接消灭"我明明咬了"的困惑。

### 2.4 四层反馈（按猎物 / 玩家体型比分级）

| 等级 | 体型比 | 顿帧 | 震屏 | 音效 | 视觉 |
| --- | --- | --- | --- | --- | --- |
| 小鱼 | ≤0.18 | 0 | 1 | "啵"，音高按连击 +半音 | 3 条鱼形残影吸入嘴部 |
| 中鱼 | 0.18–0.35 | .04 | 3 | "咔"，+2 半音 | 嘴部两段弧线闭合 + 4 个气泡 |
| 大鱼 | 0.35–0.6 | .08 | 7 | "咚"，低频 60Hz 尾音 | 白闪 1 帧 + 6 片鳞光 + 角色鼓身 |
| 巨物/首领 | >0.6 | .13 | 11 | "轰"，120ms 混响 | 全屏径向白闪 + 80ms 微抖 + 慢镜 0.12 倍速 |

实现方式：
- 新增 `src/sim/systems/mealsize.js`：`mealTier(player, prey)` 返回 0–3，供 sim 与 render 共用，保证"判定"和"表现"同一套分级。
- `game.addMem` 里按 tier 写 `p.chew = {tier, t}`，render 读取；不要用随机数决定强度。
- 音高：`audio/engine.js` 的 eat 音效增加 `pitch = 2^(combo%12/12)`，2.8 秒无进食复位（复用 `comboTimer`）。
- 连击大字：从右侧移到**角色右上方 1.2r 处**（世界坐标转屏幕），字号 34→42，`hot` 时金色描边；每 5 连击来一次 0.25 秒的浪花碎裂环。

### 2.5 输入缓冲与节奏

- 按键缓存 120ms：`p.biteBuffer` 在 `step` 里衰减，冷却结束取用。解决"我按了但它没吃"的时序错觉。
- 连续吞食时把 `bite.cd` 从 .38 逐次降到 .26（最多降 30%），维持"越吃越快"的节奏；断连击后 1 秒恢复。

### 2.6 验收

新增 `test/feeding-feel.test.js`：

1. 50 条不同半径的猎物，在"视觉接触"（圆心距离 = 视觉半径之和 × 0.8）时 100% 可吞。
2. `dash=0` 时按咬：`bite.whiff` 事件触发、动画状态进入 `bite`、无异常抛错。
3. 体型比 0.2 / 0.4 / 0.7 三档分别产生 `.04/.08/.13` 顿帧与 `3/7/11` 震屏。
4. 自动吞食：速度 0 不触发，速度 80 触发。
5. 连击音高序列在 12 次后回到原点。
6. 机器人 3×420 秒平衡冒烟仍通过（`npm test`），且平均吞食数不低于改造前的 90%。

人工验收：连续玩 2 分钟，主观"每一次咬都有回应"，且不再出现"贴脸没吃"。

---

## 3. P0-2 局内 HUD 重构（对应问题 6）

### 3.1 现状问题

`src/render/expedition.js:220` 的 `expeditionHUD`：全部是 canvas 画的深色圆角矩形，10px 字号，五条等宽横条堆在左下；分数在左上小字；任务常驻右上；COMBO 在右侧边缘。结果：
- 信息密度高但**优先级平**，玩家一眼抓不到"我快死了"。
- 全是横条，**没有形状语言**，看不出这是"潮汐/鲸歌"的游戏。
- 没有**紧迫感**：饥饿只是条变红，没有画面级反应；没有心跳、没有边缘压暗。
- 没有**爽感**：狂吃、连击、巨物吞噬都只是数字变化。

### 3.2 新布局（1280×720 基准，所有尺寸按 `VIEW.w/1280` 缩放）

```
┌─────────────────────────────────────────────────────────────┐
│ ◆ 12,480        [ 翡翠浅湾 · 潮汐花园 ]           ♪ 暂停   │  顶部：分数 / 海域名 / 暂停
│   最高 31,200                                               │
│                                                             │
│                    ✦ COMBO ×14 ✦                            │  中上：连击（世界坐标跟随）
│                                                             │
│                                                             │
│                                                             │
│  ┌ 潮汐血条 ┐                                  ▐ 深度      │  左下：生命+饱食合并     右下：深度尺
│  │ ███████ │                                   ▐ 120m     │
│  └─────────┘                                   ▐          │
│   ◯咬   ◯冲   ◯歌   ◯技                                  │  中下：四技能环（CD 环形）
└─────────────────────────────────────────────────────────────┘
```

**潮汐血条**（代替现在 5 条横条里的前两条）：
- 外框：一枚横向贝壳/浪形（canvas path，不是圆角矩形），宽 240、高 26。
- 内层：饱食度（青绿）铺满；被生命值以红色覆盖——生命越低，红色从两侧向内挤压，视觉上像"被吃掉"。
- 饥饿 < 25：血条抖动 1px、边框红光呼吸（0.8s 周期）、屏幕四角红色 vignette 渐显、心跳音 72bpm 渐强。

**四技能环**（代替冲刺/狂吃/鲸歌三根条）：
- 4 个 36px 圆环，间距 14，居中偏下。
- 环内图标：咬（牙）/ 冲（尾）/ 歌（音符）/ 技（形态色）。
- CD 用**顺时针擦除**（不用数字），就绪时环外发光 + 一秒一次微呼吸。
- 鲸歌环额外显示节拍点（4 个点，跟随歌曲 BPM 72 亮起）——把"等节拍"这件事变成可视节奏。

**深度尺**：右侧竖条 6px，从水线到海床；当前深度一个发光刻度，危险深度（压力层）用暗红区间标出；深度数字只显示在刻度旁，字号 12。

**连击**：世界坐标跟随角色右上方，`���` 级 34px / 金 40px / 红 46px；每次 +1 弹一下（scale 1.35→1，180ms）；5 连击触发一次浪花环（在角色位置画 1 个扩散椭圆）。

**任务**：默认**收起**为右上角一条 18px 的窄条"本局目标 2/3"；新任务完成时滑出 2 秒卡片；按 Tab 全展开。不要长期占屏。

**海域标题**：进入海域 1.2 秒大字（"沉船古渡 · 断桅货甲板"），从下方 12px 上浮 + 淡入，然后缩到顶部小字。

**首领血条**：见 P1-2，改成"三段式 + 当前招式名 + 蓄力倒计时刻度"，而不是一条粉条。

### 3.3 视觉语言

- 全部改用**手绘描边 + 半透明水彩底**，禁止纯 `roundRect` 深蓝块。
- 新增 `assets/side/hud/skin.avif`（2048×1024）：9 宫格外框（贝壳纹）、血条槽、技能环、刻度针。用 GPT 生成，见 §8。
- 字体：标题用"霞鹜文楷 / 思源宋体"子集（若打包体积不允许，用 canvas 描边模拟笔锋）；数字用等宽粗体。字号下限 12px。
- 关键颜色：生命 `#ff8f86`、饱食 `#7ef0c8`、狂吃 `#ffd66b`、鲸歌 `#c9b6ff`、危险 `#ff4f5e`。

### 3.4 实现方式

**保持 canvas 绘制**（不改成 DOM，避免重构风险与移动端适配成本），但拆成三层文件：

- `src/render/hud/skin.js`：加载 `skin.avif`，提供 `nineSlice(c, key, x,y,w,h)`、`icon(name,x,y,size)`。
- `src/render/hud/layout.js`：纯布局与动画状态，输入 `g`，输出 `{bars, rings, combo, depthScale}`，便于单测。
- `src/render/expedition.js` 的 `expeditionHUD` 只负责画，不再算数值。

新增 `test/hud-layout.test.js`：给定玩家状态断言各元素位置、字号、可见性（例如饥饿时 vignette alpha>0、任务收起时高度 ≤ 18）。

### 3.5 验收

- 1280×720 与 390×844 竖屏下：无重叠、无小于 12px 的文字、所有信息不超出安全区。
- 饥饿到 0 前的最后 5 秒，画面必须"看起来危险"（边缘压暗 + 血条抖动 + 心跳音）。
- 连击断掉时，COMBO 以 0.2 秒缩小淡出，不硬切。

---

## 4. P0-3 首页与养成重构（对应问题 1）

### 4.1 现状

`src/ui/expedition-home.js:69` 的 `mount()` 输出：一张静态 cove 壁纸 + 一张静态立绘 + 右侧"能力养成"三行 + 左下"形态"三格（两格挂锁）+ 右下大黄按钮「开始探索」。
问题不在"丑"，在**没有叙事、没有下一步、没有预览**：

1. 静态图，没有纵深与生命感（气泡/光斑有，但都在背景层）。
2. 「形态」未解锁只有一把锁，不告诉你它长什么样、强在哪 —— 这正是"没有想解锁下一个的兴趣"的直接原因。
3. 「开始探索」不告诉你**去哪**。玩家不知道下一站是哪个海、有什么。
4. 没有"距离下一个奖励还有多远"。
5. 没有任何一局的结果可视化（只有一行小字）。

### 4.2 新首页：「潮汐剧场」四层视差 + 航程条

**画面分层**（全部在 `.home-screen` 内，CSS 视差，鼠标/陀螺仪轻微位移 ±8px）：

| 层 | 内容 | 素材 |
| --- | --- | --- |
| L0 远景 | 当前海域水下远景（雾化、低饱和） | 现有 `home-cove.webp` 加 0.82 亮度 |
| L1 中景 | **下一片海**的轮廓剪影 + 首领剪影（半透明，随呼吸微微起伏） | 复用 `artifacts/五海与首领房设计图册/0X-海域.png`，压成 webp，加 60% 蓝罩 |
| L2 主体 | 主角 ** idle 动画循环**（用现有 `act-hero-idle.webp` 8 帧），脚边鱼群环绕、气泡上升 | 现有素材 |
| L3 前景 | 水草/珊瑚/漂浮光尘（CSS 动画，20 个粒子封顶） | 现有 |
| L4 UI | 航程条 / 形态轮盘 / 能力面板 / CTA | 见下 |

**航程条（左侧竖排，核心新增）**：
五枚海域徽记竖排，像一张展开的航海图：

```
   ◉ 翡翠浅湾   ✓ 已通关
   ◉ 沉船古渡   ← 当前
   ○ 幽影晶海   🔒 击败 2 场首领
   ○ 玄墨熔渊   🔒
   ○ 远灯海沟   🔒
```

- 悬停/点击任一徽记：右侧扇形展开一张「海域卡」——海域原画缩略图、首领剪影、特产、一句文案（如"断桅之间，瓷与骨一起下沉"）、奖励（"首次通关：珍珠 ×25 · 解锁 潮鳍"）。
- 未解锁海域：**不显示锁**，显示**剪影 + 问号纹章**，点击仍可看卡，但奖励一行写"击败前一处首领后揭晓"。让人好奇，而不是被拦。
- 当前海域徽记带呼吸光环与"继续"箭头。

**形态轮盘（底部中间）**：
- 已有 `FormShowroom` 可以直接复用——把「形态展示」从角落的小按钮升级成**主入口**：点击任意形态卡（含未解锁）→ 打开 showroom 预览，可以试技能。
- 未解锁形态卡：显示 45% 透明度的彩色剪影（不是黑锁），下方一行"击败 N 场首领解锁"。
- 这是"想解锁下一个"的第二钩子：**能看、能试、不能带出场**。

**能力面板（右侧）**：
- 保留三行，但每行增加"离下一级还差 X 珍珠"的就近提示；钱包不足时按钮变灰但**显示差额**，而不是纯禁用。
- 顶部加一条"本局目标"：`距离 潮鳍形态 还差 1 场首领战`。

**CTA**：
- 文案从「开始探索」改为 **「继续航程 · 沉船古渡」**；下方小字"上一站 翡翠浅湾 ✓ · 最深 812m"。
- 首次进入时播放 4 秒标题演出（可跳过）：水波推开 → 鲸影掠过 → logo 落版 → 鲸歌一声 → CTA 出现。用 Google Flow 生成 6 秒循环，见 §8。

### 4.3 视觉规范

- 主色从现在的"蓝 + 黄按钮"改为"深海蓝绿 + 珍珠白 + 一点金"；金色只给"奖励与 CTA"。
- 面板不再是纯色块：水彩纸质感 + 细金线描边 + 内阴影；圆角 18px；模糊 8px 的玻璃底。
- 字：标题"鲸歌梦海"用手写体/宋体，字重 900；正文用系统无衬线；数字等宽。
- 动效预算：同屏最多 3 个循环动画（idle、气泡、光尘），其余用一次性入场动画。`prefers-reduced-motion` 下全部停。

### 4.4 实现

- 重写 `src/ui/expedition-home.js` 的 `mount()` 模板与 `src/ui/explore.css` 的 `.home-*` 段；保留现有的 `purchased()` / `scatter()` / `rollWallet()`（这些反馈做得不错，别动）。
- 新增 `src/data/voyage.js`：海域文案、奖励、卡片数据（从 `OPEN_SEAS` + `FORMS` 派生，避免重复）。
- 新增 `src/ui/voyage-rail.js`：航程条组件（纯 DOM + CSS）。
- 新增 `src/render/home-parallax.js`：把 L0–L3 用 canvas 叠起来（比 CSS 多层背景更好控视差与雾化），`requestAnimationFrame` 但只在 TITLE 模式跑。

### 4.5 验收

- 首次进入 4 秒内能说清"我现在在哪、下一步去哪、打赢能得到什么"。
- 任一未解锁形态可点开预览并试技能。
- 1024×640、1280×720、1920×1080、390×844 四档无溢出。
- 首页帧率 ≥ 50fps（低端核显）。

---

## 5. P1-1 五海生态契约（对应问题 2）

### 5.1 现状为什么"不成生态"

- `src/data/habitats.js:58` 的 `HABITATS` 给每片海 4 个"斑块"，但动物池高度重叠（`needle`/`ribbon`/`comb` 到处都有），只是换色。
- 危险物是同一套 `hazard` 类型（current / upcurrent / steam / thermalVent / fallingTimber），换名字。
- 任务池 `EXPEDITION_MISSIONS` 14 条是全海域通用。
- 镜头、水色、粒子、声音只在 `chartWater` 和 `skyPalettes` 里换色阶。
- 结果：玩家穿过门之后，感觉是"换了一张壁纸"，不是"进入另一个生态"。

### 5.2 契约表（每海必须五样俱全）

| 海域 | 视觉母题 | 独有生存规则 | 独有猎食链（3 级） | 独有交互物 | 专属生态事件 |
| --- | --- | --- | --- | --- | --- |
| 翡翠浅湾 | 阳光/珊瑚/潮池 | **潮汐**：90 秒涨落，退潮露出浅滩，鱼群被赶进潮池，密度 ×2 | 潮粒 → 银针鱼 → 翡翠海豚 | 潮汐水轮：咬住转 3 圈，开启暗渠捷径 | 珊瑚产卵：满月时段全海飘粉，所有鱼聚集 20 秒 |
| 沉船古渡 | 木构/瓷器/渔火 | **能见度**：进入船体内部视野收窄为 320px 锥形，灯光/鲸歌可照亮 | 灯须虾 → 锯瓷鲨 → 深洋巨鲨 | 船钟：咬响吸引鱼群，也会招来掠食者 | 船体断裂：每 60 秒某段甲板坠落，砸出通道与尘雾 |
| 幽影晶海 | 紫晶/折射/回声 | **声学**：鲸歌在晶洞内半径 ×2 并折射，洞外衰减 30% | 玻璃鳗 → 电鳍猎鱼 → 裂谷灯王 | 发声晶石：按拍敲击，点亮一条通路 | 晶簇共振：整片海每 45 秒共鸣一次，所有晶体发亮、鱼群短暂僵直 |
| 玄墨熔渊 | 黑岩/热泉/矿脉 | **热压**：热泉每 12 秒喷发；高温区每秒 -3HP，但食物密度 ×1.8 | 热泉红蟹 → 炉脊鲨 → 熔渊巨兽 | 冷却阀：咬住泄压，关闭一个喷口 20 秒 | 地壳震动：屏幕抖 3 秒，岩壁裂开新缝隙 |
| 远灯海沟 | 鲸骨/黑暗/生物光 | **黑暗**：默认视野 260px；声呐脉冲（F 短按）揭示 1.5 秒轮廓 | 灯须虾 → 钟须乌贼 → 守夜骨鲸 | 鲸骨：敲击发声，骨鲸回应并开路 | 巨鲸迁徙：一头骨鲸横穿，水流把玩家推开 900px |

### 5.3 实现结构

新增 `src/data/biomes.js`：

```js
export const BIOMES = [{
  key:'bay', name:'翡翠浅湾', motto:'阳光把每一条鱼都照得很清楚',
  tide:{ period:90, amplitude:520, poolBonus:2 },
  vision:{ mode:'clear' },
  food:{ density:1.0, bonus:0 },
  chain:['dust','needle','jadeDolphin'],
  interact:{ kind:'wheel', cooldown:20, reward:'shortcut' },
  event:{ kind:'coralSpawn', period:120, duration:20 },
  audio:{ bed:'sunlit', motif:'major-pentatonic', reverb:.18 },
  hudTint:'#7ef0c8'
}, ...];
```

新增系统（每海一个文件，互不干扰，便于并行开发）：

- `src/sim/systems/tide.js`：维护 `game.biome.tide = {phase, level}`；`tickTide` 移动 `scene.waterline` 的**渲染偏移**（不改物理水线，避免地形重算），并调整 `spawns` 密度；退潮时在浅滩生成 `poolBonus` 倍鱼群。
- `src/sim/systems/refraction.js`：`songRadiusIn(game) = base × (inCrystalCave ? 2 : 0.7)`；鲸歌命中晶石产生反射段（第二次命中判定沿法线弹一次）。
- `src/sim/systems/heat.js`：喷口 `period/duration` 状态机；高温区用 `game.terrain` 的圆形区域判定；每秒扣血走 `damagePlayer` 但 `by='heat'`（已有 `heatCore` buff 免伤钩子，`game.js:231`）。
- `src/sim/systems/darkness.js`：区域黑暗遮罩（类似首领的 `darkness`，`renderer.js:194` 已有实现，抽成通用函数）；`sonarPulse` 记录最近一次脉冲时间与半径。
- `src/sim/systems/vision.js`：沉船内部的视锥裁剪（render 层用 `c.clip()` 一次，成本低）。

渲染层：
- `src/render/biome/fx.js`：每海的标志性粒子（珊瑚粉、木屑、晶尘、火山灰、鲸落光点）。
- `src/render/biome/landmarks.js`：每海 3 个"签名地标"，进入 800px 内 HUD 弹出地名（复用 §3 的海域标题组件）。
- 声音：`src/audio/biome.js` 每海一条环境床（低频 + 偶发事件），与现有 `audio/engine.js` 的总线对接。

### 5.4 让"变化"被看见的三件事

1. **进门第一眼**：跨海转场（已有 `gateMovie`）之后 1.5 秒内，必须出现该海独有的地标 + 独有粒子 + 独有环境音。玩家第一秒就知道"我到了别处"。
2. **规则被教学**：第一次遇到本海规则时弹一条 2 秒提示（"退潮了，鱼都躲进潮池"），只在首次出现。
3. **HUD 变色**：血条/技能环/边框随海变色（`hudTint`），深度尺显示该海专属危险层。

### 5.5 验收

- `test/biome-contract.test.js`：五海数据完整性（五样俱全）+ 规则可观测（潮汐改变鱼群数量、晶洞内鲸歌半径 ×2、热区扣血、黑暗下无光不显示鱼、沉船内部视锥）。
- 人工走查：五片海各待 60 秒，闭眼听声音能分辨出是哪片海。

---

## 6. P1-2 首领演出导演系统（对应问题 4）

### 6.1 现状

- 首领是**一张立绘 + 3 个姿势 cel**（idle/ready/strike），靠 `movingCloth` 做布料扭曲（`src/render/duel-actors.js:104`）。
- 招式视觉是几何图元：线、弧、飘带（`src/render/chart-duel.js` 的 `grokVfx/qwenVfx/catVfx/zhipuVfx/claudeVfx`）。
- 没有镜头语言：`drawDuel` 只做 `c.scale(sceneW/960, sceneH/540)`，无推拉摇移、无慢镜、无定格。
- 没有阶段演出：`phase` 变化只清空 `phrase`。
- 音效是每招一个 key，没有"预告音—爆发音—余韵音"的分层。

所以"虽然不一样，但没特色、不震撼"是必然的：**同样的镜头、同样的图元、同样的节奏**，换谁都一样。

### 6.2 导演系统：四拍 + 三镜头

新增 `src/render/duel-director.js`：

```js
export const BEAT = { tell:0, charge:1, strike:2, settle:3 };
export function director(s, dt){            // 每帧更新
  return {
    zoom, focus:{x,y}, shake, flash, timeScale, vignette, tint
  };
}
export function applyCamera(c, d){ c.translate(...); c.scale(d.zoom,...); }
```

**每一招强制四拍**（用现有 `stage(s, step, span)` 的 span 切分，不改 sim 语义）：

| 拍 | 时长占比 | 镜头 | 声音 | 画面 |
| --- | --- | --- | --- | --- |
| 预告 tell | 30% | 推近到 1.12，焦点偏首领 35% | 单一辨识音（钟/瓷/丝/子/弦） | 地面/空间出现**危险语言**：红=伤害区、金=可反击窗、蓝=安全 |
| 蓄力 charge | 25% | 轻微手持抖动 ±1.5px | 低频渐强 + 粒子被吸入 | 粒子汇聚、水面扭曲、首领 cel 切 ready、轮廓光 |
| 爆发 strike | 10% | 震屏 8–14，缩放 1.18 一次 | 冲击音 + 混响 | 1–2 帧白闪/色闪，首领沿运动方向拉伸 15%，飞出速度线 |
| 余韵 settle | 35% | 缓拉回 1.0 | 尾音衰减 | 尘/泡/碎屑飘散，危险区淡出 |

**实施点**：`drawDuel`（`chart-duel.js:160`）最外层加 `applyCamera`；`tickDuel` 里 `stage()` 调用不改，仅根据 `s.step/s.age/s.span` 推导拍位（不侵入 sim）。

### 6.3 五位首领的"签名视觉语言"

| 首领 | 母题 | 现有招式 | 演出升级（必做） |
| --- | --- | --- | --- |
| Grok · 沉水校场 | **钟与浪** | 撞钟冲锋、横扫浪 | 钟体随每次撞击物理摆动（角度 = 力度），金色声波环三级扩散；冲锋前地面出现"音轨"（两条平行波纹）；撞钟时整屏 0.08 秒停格 + 钟口喷出气泡 |
| Qwen · 青花窑心 | **瓷与刃** | 扇形瓷刃、瓷雨、瓷盘护盾、双铃 | 瓷片飞行拖青花尾迹；破碎时按真实碎块数生成 3–7 片带纹样的碎片；护盾碎裂露出内部釉裂纹；背景瓷瓶逐个炸裂 |
| Gemini · 悬晶屋脊 | **线与偶** | 牵丝、扑击、尾扫、真假身 | 所有分身脚下有**丝线**连到真身，真身呼吸频率略快；咬假身时纸屑爆开、丝线绷断；扑击时屋顶瓦片被蹬落 |
| Zhipu · 天元冷铸场 | **子与气** | 落子、提子、横纵气墙 | 棋盘随落子亮格；提子时黑白子飞向首领口中；气墙出现前有"气"的呼吸光点；镜头在落子瞬间俯视 3° |
| Claude · 鲸骨琴殿 | **弦与声** | 声墙、暗场、独奏、应弦 | 每根弦被拨动时有**弦振动画**（振幅衰减曲线）；声墙推进时空气折射（横向位移贴图）；暗场里灯随节拍摆动；应弦成功时整殿共鸣、骨梁震动 |

### 6.4 阶段转换（HP 1/3、2/3）

新增 1.2 秒的 `phaseBreak` 演出（不打断 sim，只冻结渲染时间）：
1. 全屏去色 0.4 秒，只留首领剪影。
2. 首领一句台词（`src/data/dialogue.js` 已有文案池，选取）。
3. 背景色偏移到该海第二色（如青花从青转靛）。
4. 震屏 + 一次全屏冲击波。
5. 新招式解锁提示（HUD 顶部的招式名条更新）。

### 6.5 失败与胜利

- 玩家被击败：0.6 秒慢镜，镜头推近到"被咬住"的位置，画面边缘变红，然后黑场。避免现在直接切结算。
- 首领被击败：已有 `closingImage`，增加"主角一口吞下"的特写（1.2 秒）+ 珍珠爆发（16 颗沿抛物线飞向 HUD 钱包）。

### 6.6 素材（GPT / Flow）

见 §8.2 与 §8.3：每位首领需要 **charge / hurt / defeat 三个额外姿势 cel**（现有 3 → 6），以及 **5 张专属 VFX 图集**（声波、瓷片、丝线、墨子、弦振）。

### 6.7 验收

- 每一招都能在**不看 HUD** 的情况下，仅凭画面判断"下一击打哪、哪里安全"。
- 五场首领战各录 10 秒，遮住 UI 给不玩的人看，能说出"这是五个不同的 Boss"。
- 阶段转换时帧率不低于 45fps。

---

## 7. P1-3 海面系统（对应问题 5）

### 7.1 现状

`src/sim/systems/surface.js` 已有：游轮（撞船掉珠）、直升机（投补给箱）、海鸥/燕鸥/鹈鹕（跃水捕食）、补给箱/梦珠。
`src/render/surface-life.js` 画船、乘客、直升机、鸟、海岸剪影。
但它只是**水面上的装饰 + 三个随机奖励**，没有系统：

- 没有"为什么要上去"的长期理由（上去只为吃鸟/撞船）。
- 没有"上去有什么风险"（除了错过水下时间）。
- 没有天气、没有昼夜、没有人类威胁、没有高度感。
- 水面是平的：跃出后只有一条抛物线，没有"天空"这个空间。

### 7.2 新系统：「潮上世界」四层

```
        ☁ 天空层：云 / 雨 / 闪电 / 飞鸟 / 直升机 / 海雕
   ───────────────────────────  水面线（可跃出）
        🌊 浪层：浪高 / 白沫 / 船只 / 渔网 / 灯塔光
        🐟 水下层：已有的全部内容
```

**核心循环**：水下吃饱 → 上浮换气（回氧、回冲刺） → 空中捕猎（鸟/补给） → 躲避人类 → 带着奖励下潜。
形成"水下-水面"的呼吸节奏，而不是一条直线。

### 7.3 六个子系统

1. **氧气与跃水物理**
   - 水面以上缓慢回氧（+18/s）、回冲刺（+12/s）；水下开始消耗。
   - 跃水：出水速度决定高度；空中可按住方向键微调（±0.35 加速度）；落水时按咬可"尾拍二段跳"（消耗 10 冲刺，高度 +35%）。
   - 滞空时间计入 `stats.airTime`，超过 1.2 秒触发"滞空"加分与慢镜 0.2 秒。

2. **空中生态**
   - 海鸥（低空、成群）、燕鸥（快速、直线）、鹈鹕（高空、大）、**海雕（掠食者）**：会俯冲抓玩家，被咬可反杀（高奖励）。
   - 鸟群有迁徙方向，跟随洋流；天气影响出现率。

3. **人类威胁**
   - 渔船：拖网（网会缠住玩家，需连咬 3 次挣脱，期间移动受限）。
   - 直升机：探照灯锥（照到 1.2 秒后投深水炸弹，炸弹有 3 秒预告圈）。
   - 潜水员：鱼枪（已有，可保留）。
   - 逻辑：人类威胁**只在玩家体型 ≥ 2.0× 时出现**（"你大到被人类注意到了"），把成长变成风险来源。

4. **天气与昼夜**
   - 晴 / 雨 / 雾 / 风暴，每局随机一条 4 分钟时间线；影响：浪高、能见度、鸟群数量、船出现率、闪电（雷击水面造成范围伤害）。
   - 昼夜：水面是唯一能看到天空的地方。日出/正午/黄昏/夜四段，每段 3 分钟；黄昏是"金色时刻"，所有水面奖励 ×2，但掠食者最多。昼夜也给玩家"这局过了多久"的直觉。

5. **地标与方向**
   - 远处岛屿剪影（下一片海的入口）、灯塔（光柱旋转，可作为方向参考）、鲸群跃水（每 90 秒一次，壮观且给奖励）。
   - 玩家在水面时，HUD 切换成"天空仪表"：高度、滞空、氧气、天气图标、最近的船/灯塔方位。

6. **水面专属奖励**
   - 游轮宴会（撞船掉金珠）、直升机补给（空投箱）、海雕巢（高处，需二段跳）、灯塔岛（降落回氧+珍珠）。
   - 奖励不只是珍珠：给"风羽"buff（空中可控 + 跳跃 +25%，持续 30 秒），让水面能力反哺水下。

### 7.4 实现

- `src/data/surface.js`（新）：天气表、船/直升机/鸟/海雕参数、昼夜时间线、灯塔与岛屿位置。
- `src/sim/systems/surface.js` 扩展：`airTime`、`weather`、`net`、`searchlight`、`bomb`、`eagle`、`dayPhase`。
- `src/render/surface-life.js` 扩展：雨/雾/闪电、浪高分层、灯塔光柱、鲸群、远景岛屿、炸弹预告圈。
- `src/render/sky.js`（新）：天空层（云、日/月、闪电），只在 `p.airborne` 或相机接近水面时绘制。
- HUD：`p.y < waterline` 时切"天空仪表"（见 §3 的布局变体）。

### 7.5 验收

- 一局中至少有 3 次"为了上浮而做的决策"（氧气、奖励、躲避）。
- 天气 4 分钟内可见变化；黄昏时段画面明显不同。
- 空中二段跳、挣脱渔网、躲炸弹各有独立音效与提示。
- `test/surface-v2.test.js`：氧气回复、滞空计分、渔网挣脱、天气时间线、炸弹预告时长。

---

## 8. 我另外发现的 8 个问题（你没提，但会拖后腿）

### 8.1 结算太轻，死亡没有代价感

- 现状：`expedition.js:248` 的 `finish()` 直接切 `DAWN`，只显示 4 个数字。
- 问题：死亡是这类游戏最重要的情绪峰值，现在被浪费。
- 方案：
  - 死亡演出：0.8 秒慢镜 + 镜头拉远 + 画面去色 + "被 XX 吞下"一行字（用 `stats.lastKiller`，在 `damagePlayer` 里记录来源）。
  - **珍珠掉落**：本局珍珠的 30% 变成可拾回的光球，在死亡位置停留 20 秒；下一局路过可捡回。贪婪与风险。
  - 结算页改为"航海日志"：航线小地图（走过哪些海）、最深点、最大体型剪影对比、本局高光（最高连击/最大猎物）。
- 验收：死亡后 3 秒内玩家知道"是谁杀了我、我损失了什么、下次能拿回什么"。

### 8.2 任务与海域脱节

- 现状：14 条通用任务（`data/expedition.js:28`），在哪片海都能做，和"五海"叙事无关。
- 方案：每海 3 条**专属挑战**（"用潮汐水轮开启暗渠"、"在晶洞内一次鲸歌命中 5 条鱼"、"不碰到热泉通过熔渊"），完成给该海专属奖励（形态碎片/皮肤/珍珠）。通用任务池降级为"日常"。
- 验收：每片海第一次进入时，右上角任务条显示的是本海专属目标。

### 8.3 大地图没有方向感

- 现状：单海 25000–35000px 宽，只有门和零散地标；玩家容易在中间段"不知道往哪游"。
- 方案：罗盘（HUD 顶部细条）指向"最近的有趣事物"：首领门、宝箱、专属地标、鱼群。距离 < 600px 时淡出。Tab 海图保留。
- 验收：任意位置按 Tab 前，玩家都知道"往哪走"。

### 8.4 成长不可见

- 现状：体型只体现在 HUD 小字"体型 1.4×"；吞食不会让角色变大。
- 方案：`player.girth` 随 `stats.eaten` 缓慢增长（视觉 only，上限 +12%），大猎物触发"鼓一下"；每到 `maxSize` 整数节点播一次"成长"金光 + 音效。让"我变强了"看得见。
- 验收：一局结束回看录屏，能看出角色由小变大。

### 8.5 声音层次不足

- 现状：吞食/咬击音效单一，首领招式各一个 key，环境音是程序化底噪。
- 方案：
  - 吞食音高阶梯（§2.4）。
  - 首领每招"预告—爆发—余韵"三音（§6.2）。
  - 每海一条环境床 + 3 个偶发事件音（§5.3）。
  - 低血/饥饿时心跳与呼吸，随血量加速。
- 验收：静音看画面能懂，闭眼听声音也能懂。

### 8.6 首次启动没有教学

- 现状：进游戏直接下水，只有底部一行按键提示。
- 方案：前 30 秒的"引导浮标"：三个情境提示（游动 → 咬第一口 → 第一次狂吃），用世界内浮标而不是弹窗；完成给 5 珍珠。
- 验收：新玩家 30 秒内完成第一次吞食、第一次狂吃。

### 8.7 移动端

- 现状：摇杆固定在左下，右侧 5 个按钮排一列，HUD 面板会盖住角色。
- 方案：摇杆浮动（按下位置生成）；按钮改为 2×2 弧形拇指区；HUD 缩小 15% 并上移；横屏锁定提示。
- 验收：iPhone SE 尺寸下所有按钮可拇指触及，无遮挡。

### 8.8 性能与包体

- 现状：单文件 8.98MB（上限 9MB），鱼 40+、多层背景、首领战 4×DPR。
- 方案：
  - 新增素材一律 webp q=82 / avif q=50；视频单条 ≤1.2MB。
  - 鱼群渲染加视锥剔除（已有 `cam.visible`，补充"同屏 >60 条时降采样"）。
  - 首领战 DPR 上限 3（现在是 4，`renderer.js:99`）。
  - 目标：包体 ≤ 9MB，首屏 ≤ 2.5 秒，战斗中 ≥ 55fps（核显）。

---

## 9. 素材生产清单（GPT 生图 / Google Flow 生视频）

> 统一风格锚：日系水彩厚涂 + 手绘描边 + 高饱和 + 深海蓝绿主调 + 中国风元素（青花、编钟、围棋、鲸骨）。所有素材无文字、无水印、透明或可裁切。
> 落盘路径统一 `assets/side/v3/`，命名见下表；生成后用 `node tools/optimize-assets.mjs`（需新建）压成 webp/avif。

### 9.1 图片（GPT Image）

| 编号 | 文件 | 尺寸 | Prompt（可直接粘贴） |
| --- | --- | --- | --- |
| A1 | `crest-bay.webp` | 512² | "Anime watercolor game icon, a coral-and-sunlight crest shaped like a scallop shell, emerald and gold, thick ink outline, deep-sea palette, centered, no text, transparent background" |
| A2 | `crest-wreck.webp` | 512² | "Anime watercolor game icon, a ship's anchor entangled with blue-and-white porcelain shards, teal and bone white, thick ink outline, centered, no text, transparent" |
| A3 | `crest-crystal.webp` | 512² | "Anime watercolor game icon, a violet crystal cluster with a sound ripple inside, purple and cyan glow, thick ink outline, centered, no text, transparent" |
| A4 | `crest-magma.webp` | 512² | "Anime watercolor game icon, a black basalt vent with ember cracks and rising steam, orange and charcoal, thick ink outline, centered, no text, transparent" |
| A5 | `crest-abyss.webp` | 512² | "Anime watercolor game icon, a whale bone arch with a single tiny lantern, deep navy and pale gold, thick ink outline, centered, no text, transparent" |
| B1–B5 | `boss-silhouette-{0..4}.webp` | 1024² | "Pure silhouette of an anime sea-witch boss, [bell / porcelain / silk-puppet / go-stone / harp] motif, rim light only, deep teal background removed, dramatic pose, no facial detail, no text" |
| C1–C5 | `boss-cel-{id}-charge/hurt/defeat.webp` | 1024² | 在现有 `sea-charts/duel-poses.avif` 的单帧基础上重绘：`charge`=压低重心蓄力，`hurt`=受击后仰、发丝散开，`defeat`=跪坐/仰倒。保持同一角色、同一服装、同一描边粗细 |
| D1–D5 | `vfx-{bell/porcelain/silk/stone/string}.webp` | 1024×1024 图集（4×4 格，每格 256） | "Hand-painted 2D VFX sprite sheet, 16 frames of [golden bell shockwave / blue-white porcelain shards / violet silk threads / black ink stones / warm harp string vibration], watercolor and ink, on transparent background, evenly spaced grid" |
| E1 | `hud-skin.avif` | 2048×1024 | "Hand-painted game HUD skin atlas: shell-shaped health frame, thin gold trim, watercolor paper texture, translucent glass panels, 9-slice friendly, no text" |
| F1–F5 | `sea-preview-{0..4}.webp` | 1280×720 | 直接用 `artifacts/五海与首领房设计图册/0X-海域.png` 压缩，无需生成 |
| G1 | `title-logo.webp` | 1600×600 | "Chinese game logo '鲸歌梦海', brush calligraphy, teal ink with gold foil edge, water splash, transparent background"（如字体不可控则改用字体渲染，见 §4.3） |
| H1 | `weather-{rain/fog/storm}.webp` | 2048×512 | "Seamless horizontal anime watercolor weather layer: [rain streaks / sea fog / storm clouds], deep teal sky, no characters, tileable" |
| I1 | `lighthouse.webp` | 512×1024 | "Anime watercolor lighthouse on a sea rock at dusk, warm beam, thick outline, transparent background" |

### 9.2 视频（Google Flow）

统一要求：16:9、24fps、无水印、无文字、首尾可循环（loop 类）、风格与 A/B 组一致。

| 编号 | 文件 | 时长 | Prompt |
| --- | --- | --- | --- |
| V1 | `home-title-loop.mp4` | 6s 循环 | "Underwater anime watercolor scene, god rays through turquoise water, a whale silhouette glides slowly from left to right far away, bubbles rise, coral sways gently, particles drift, camera almost still with a slow push-in, seamless loop, no text" |
| V2–V6 | `sea-teaser-{0..4}.mp4` | 4s 循环 | 每海一条：翡翠浅湾=阳光珊瑚与鱼群；沉船古渡=倾斜木船与飘落木屑；幽影晶海=紫晶与折射光斑；玄墨熔渊=黑岩与热泉气泡；远灯海沟=鲸骨与生物光。统一"缓慢横移 + 粒子" |
| V7–V11 | `boss-intro-{0..4}.mp4` | 4s | "Cinematic anime watercolor boss entrance, [bell chamber / porcelain kiln / crystal eaves / go-board foundry / whale-bone harp hall], the boss slowly turns toward camera, rim light, dust and bubbles, dramatic slow push-in, no text" |
| V12–V16 | `boss-phase2-{0..4}.mp4` | 2s | "Same room, sudden color shift and shockwave, debris flies, camera shake, the boss raises a hand, no text" |
| V17 | `surface-storm.mp4` | 5s 循环 | "Above-water anime watercolor sea in a storm, rain and lightning, huge waves, a fishing boat rocking, distant lighthouse beam, seamless loop, no text" |

### 9.3 素材接入

- 图片：`src/render/hud/skin.js`、`src/render/duel-actors.js`、`src/ui/expedition-home.js` 通过 `import url from '../../assets/side/v3/xxx.webp'` 接入（esbuild 的 `dataurl` loader 已配置，见 `build.mjs`）。
- 视频：沿用 `renderer.js` 的 `video()` + `movies` 机制；新增 `home-title`、`sea-teaser`、`boss-intro`、`phase2` 四个 key。总视频体积必须 ≤ 8MB，否则包体超限——超了就只保留 V1 + V7–V11。

---

## 10. 执行顺序（给 Codex 的任务拆分）

> 每个任务独立可验收；先跑 `npm test` 与 `node --test test/expedition.test.js`，绿了再进下一个。

| 序 | 任务 | 主要文件 | 产出 | 验收 |
| --- | --- | --- | --- | --- |
| T1 | 嘴部判定 + 自动吞 + 咬空 | `sim/systems/feeding.js`、`data/tuning.js` | 判定重做 | `feeding-feel.test.js` 1/2/4 通过 |
| T2 | 四层反馈分级 | `data/mealsize.js`、`render/fx.js`、`audio/engine.js` | 顿帧/震屏/音高/残影 | 主观 2 分钟"每咬必有回应" |
| T3 | 连击视觉迁移 | `render/fx.js`、`render/expedition.js` | 世界坐标 COMBO | 5 连击浪花可见 |
| T4 | HUD 布局重构 | `render/hud/layout.js`、`render/hud/skin.js`、`render/expedition.js` | 潮汐血条/技能环/深度尺 | `hud-layout.test.js` + 四档分辨率截图 |
| T5 | HUD 紧迫感 | `render/hud/layout.js`、`audio/engine.js` | 饥饿 vignette/心跳 | 低血 5 秒可感知 |
| T6 | 首页视差 + idle | `ui/expedition-home.js`、`render/home-parallax.js` | 四层视差 | 帧率 ≥50，四档分辨率 |
| T7 | 航程条 + 海域卡 | `ui/voyage-rail.js`、`data/voyage.js` | 五海进度与奖励 | 未解锁可预览 |
| T8 | 形态预览前置 | `ui/expedition-home.js`、`ui/form-showroom.js` | 可点可试 | 任一未解锁可试技能 |
| T9 | 五海契约数据 | `data/biomes.js`、`data/chart-world.js` | 契约表落地 | `biome-contract.test.js` |
| T10 | 潮汐 + 晶洞声学 | `sim/systems/tide.js`、`refraction.js` | 两海规则 | 规则可观测 |
| T11 | 热压 + 黑暗 + 视锥 | `sim/systems/heat.js`、`darkness.js`、`vision.js` | 三海规则 | 规则可观测 |
| T12 | 首领导演系统 | `render/duel-director.js`、`render/chart-duel.js` | 四拍 + 镜头 | 遮 UI 可辨 5 Boss |
| T13 | 首领签名演出 + 立绘扩展 | `render/chart-duel.js`、`duel-actors.js`、`data/duel-moves.js` | 5 套母题 | 5 场各 10 秒录屏 |
| T14 | 阶段转换 + 死亡/胜利演出 | `sim/systems/chart-duel.js`、`render/duel-director.js` | 演出 | 阶段转换 ≥45fps |
| T15 | 海面四层系统 | `data/surface.js`、`sim/systems/surface.js`、`render/sky.js` | 天气/昼夜/人类/空中 | `surface-v2.test.js` |
| T16 | 结算与珍珠掉落 | `sim/expedition.js`、`expedition-main.js` | 航海日志 | 死亡 3 秒说清三件事 |
| T17 | 罗盘 + 海域专属挑战 | `render/hud/layout.js`、`data/expedition.js` | 方向感 | 任意位置知道往哪走 |
| T18 | 移动端与性能收尾 | `ui/explore.css`、`render/renderer.js` | 适配 | 四档设备实测 |

**建议分批提交**：T1–T5（手感+HUD，1 个 PR）→ T6–T8（首页，1 个 PR）→ T9–T11（生态）→ T12–T14（首领）→ T15（海面）→ T16–T18（收尾）。

---

## 11. 风险与约束

1. **包体**：9MB 是硬顶。视频是这个方案里最危险的部分——先接 V1 + 5 条 Boss intro，其余按体积裁剪；所有图片走 webp q82。
2. **判定改动会牵动平衡**：嘴部胶囊 + 自动吞会让吞食量上升，必须同步把 `FRENZY.target` 从 720 上调（建议 820），否则狂吃触发过快。跑 3×420 秒机器人冒烟校准。
3. **首领立绘扩展**：新增 cel 必须与现有 `duel-poses.avif` 同尺寸同锚点（`ax/ay`），否则 `duel-actors.js` 的 `movingCloth` 会错位。
4. **不要动的东西**：`src/ocean/` 是旧版街机模式，仍在 `npm run build` 里；不要顺手重构。`window.__jg2d` 是测试钩子，字段名不能改。
5. **测试基线**：任何改动后 `npm test`、`node --test test/expedition.test.js`、`node tools/capture-home.cjs`、`node tools/capture-expedition.cjs` 必须全绿。
6. **美术一致性**：新素材一律先给一张小样，和现有 `sea-charts` 并排比对，风格不统一就重生成，不要硬接。

---

## 12. 改完之后，玩家应该这样描述这局游戏

> "我是一条越吃越大的鱼。海里每一片区域都有自己的脾气——浅滩会退潮，沉船里黑得看不见，晶洞里唱歌会有回声，熔渊会烫，海沟里只有自己和一点生物光。
> 我咬下去的每一下都有重量，连击会越咬越响。
> 水面之上是另一个世界：有天气，有船，有人想抓我，也有鸟可以吃。
> 每个首领都有自己的一套语言，我死的时候知道是谁杀了我，赢的时候看得见它倒下。
> 回到首页，我能看见下一片海长什么样，也能试下一个形态——所以我总想再来一局。"

如果 Codex 做完之后，玩家的描述和上面这段话对得上，这个方案就算成功。

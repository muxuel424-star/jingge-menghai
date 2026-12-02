// 街机风界面：标题、升级商店、图鉴、海图、暂停、结算。
import { SPECIES, SPECIES_ORDER, TIERS, UPGRADES, WORLD, BIOMES, VIEW } from '../config.js';
import { shade } from '../render/art.js';
import { drawCreatureThumb } from '../thumb.js';

const FONT = '"Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif';

export class Screens {
  constructor(root, { game, onAction, meta }) {
    this.root = root;
    this.game = game;
    this.meta = meta;
    this.onAction = onAction;
    this.current = null;
    this.selectedTab = 'title';
    root.addEventListener('click', e => {
      const btn = e.target.closest('[data-act]');
      if (btn) { e.preventDefault(); onAction(btn.dataset.act, btn.dataset); }
    });
  }

  hide() {
    this.root.innerHTML = '';
    this.current = null;
  }

  show(name, data = {}) {
    if (this.current === name && name !== 'RESULT') return;
    this.current = name;
    const html = this[name]?.(data);
    if (!html) { this.hide(); return; }
    this.root.innerHTML = html;
    this.root.className = 'screens ' + name.toLowerCase();
    if (name === 'CODEX') this.paintThumbs();
    if (name === 'MAP') this.paintMap();
    if (name === 'SHOP') this.paintUpgradeState();
  }

  coinBar() {
    return `<div class="coinbar"><span class="coin"></span><b>${this.meta.coins.toLocaleString('en-US')}</b><span>金币</span></div>`;
  }

  TITLE() {
    const m = this.meta;
    return `
    <div class="screen scrim title-screen">
      <div class="title-logo">
        <div class="kicker">无尽掠食 · 开放海域</div>
        <h1>深海猎场</h1>
        <p class="tagline">吃掉一切，长成深渊本身。</p>
      </div>
      <div class="title-actions">
        <button class="big primary" data-act="start"><span class="play-icon"></span>开始狩猎</button>
        <button class="big" data-act="shop">装备升级</button>
        <button class="big" data-act="codex">物种图鉴</button>
        <button class="big" data-act="map">海域海图</button>
      </div>
      <div class="title-stats">
        <div><span>最高分</span><b>${m.bestScore.toLocaleString('en-US')}</b></div>
        <div><span>最深层</span><b>${m.bestDepth ?? 0}m</b></div>
        <div><span>累计吞食</span><b>${m.totalEaten}</b></div>
      </div>
      <div class="title-foot">
        <span>WASD 游动 · Shift 冲刺 · 空格 / 左键 咬合 · Tab 海图 · Esc 暂停</span>
        <button class="ghost" data-act="settings">设置</button>
        <button class="ghost" data-act="help">玩法</button>
      </div>
    </div>`;
  }

  PLAY() { return null; }
  PAUSE() {
    const m = this.meta;
    return `
    <div class="screen scrim modal-screen">
      <div class="panel pause-panel">
        <h2>暂停</h2>
        <p class="muted">这片海不会等你。</p>
        <div class="stack">
          <button class="big primary" data-act="resume">继续狩猎</button>
          <button class="big" data-act="shop">装备升级</button>
          <button class="big" data-act="codex">物种图鉴</button>
          <button class="big" data-act="map">海域海图</button>
          <button class="big" data-act="settings">设置</button>
          <button class="big danger" data-act="quit">放弃这一局</button>
        </div>
        <div class="coinbar small"><span class="coin"></span><b>${m.coins.toLocaleString('en-US')}</b><span>金币</span></div>
      </div>
    </div>`;
  }

  SHOP() {
    const m = this.meta;
    const cards = UPGRADES.map(u => {
      const lv = m.upgrades[u.key] ?? 0;
      const cost = this.cost(u, lv);
      const maxed = lv >= u.max;
      const can = m.coins >= cost && !maxed;
      return `
      <div class="shop-card ${maxed ? 'maxed' : ''}">
        <div class="up-icon ${u.icon}"></div>
        <h3>${u.name}</h3>
        <div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>
        <p>${u.desc}</p>
        <div class="up-stat"><span>当前</span><b>${u.stat(lv)}</b></div>
        ${maxed ? '' : `<div class="up-stat next"><span>下一级</span><b>${u.stat(lv + 1)}</b></div>`}
        <button data-act="buy" data-key="${u.key}" ${can ? '' : 'disabled'}>
          ${maxed ? '已满级' : `升级 · ${cost} 金币`}
        </button>
      </div>`;
    }).join('');
    return `
    <div class="screen scrim wide-screen">
      <div class="panel big-panel shop-panel">
        <div class="panel-top">
          <div><div class="kicker">狩猎间隙</div><h2>装备升级</h2></div>
          ${this.coinBar()}
          <button class="ghost" data-act="back">返回</button>
        </div>
        <div class="shop-grid">${cards}</div>
        <p class="muted small">升级永久生效。咬合力越高，能直接吞下的体型越大。</p>
      </div>
    </div>`;
  }

  cost(u, lv) {
    return Math.round(u.base * Math.pow(u.mul, lv) / 5) * 5;
  }

  paintUpgradeState() {
    // 由 show() 重绘，无需额外处理
  }

  CODEX() {
    const m = this.meta;
    const seen = Object.keys(m.codex).length;
    const cards = SPECIES_ORDER.map(key => {
      const s = SPECIES[key];
      const count = m.codex[key] ?? 0;
      const known = count > 0;
      const danger = s.mass > 6 ? 'boss' : s.hunter ? 'danger' : s.sting ? 'spiky' : 'safe';
      return `
      <div class="codex-card ${known ? '' : 'locked'}">
        <canvas class="thumb" width="120" height="76" data-key="${key}"></canvas>
        <div class="codex-name">${known ? s.name : '？？？'}</div>
        <div class="codex-meta">
          <span class="tag ${danger}">${danger === 'boss' ? '顶级掠食者' : danger === 'danger' ? '危险' : danger === 'spiky' ? '带刺' : '猎物'}</span>
          <span>${known ? `已吞食 ${count}` : '未发现'}</span>
        </div>
        <div class="codex-bar"><i style="width:${Math.min(100, s.mass / 0.4 * 100)}%"></i></div>
        <div class="codex-sizetxt">体型 ${s.mass < 0.1 ? '微小' : s.mass < 1 ? '小' : s.mass < 3 ? '中' : s.mass < 8 ? '大' : '巨'}</div>
      </div>`;
    }).join('');
    return `
    <div class="screen scrim wide-screen">
      <div class="panel big-panel">
        <div class="panel-top">
          <div><div class="kicker">海域档案</div><h2>物种图鉴 <small>${seen}/${SPECIES_ORDER.length}</small></h2></div>
          <button class="ghost" data-act="back">返回</button>
        </div>
        <div class="codex-grid">${cards}</div>
      </div>
    </div>`;
  }

  paintThumbs() {
    const canvases = this.root.querySelectorAll('canvas.thumb');
    canvases.forEach(cv => {
      const key = cv.dataset.key;
      const known = (this.meta.codex[key] ?? 0) > 0;
      drawCreatureThumb(cv, key, known);
    });
  }

  MAP() {
    return `
    <div class="screen scrim wide-screen">
      <div class="panel big-panel map-panel">
        <div class="panel-top">
          <div><div class="kicker">12800 × 4600 米</div><h2>海域海图</h2></div>
          <div class="legend">
            <span><i class="dot gold"></i>地标</span>
            <span><i class="dot red"></i>强敌</span>
            <span><i class="dot white"></i>你</span>
          </div>
          <button class="ghost" data-act="back">返回</button>
        </div>
        <canvas id="bigmap" width="1120" height="430"></canvas>
        <div class="biome-strip">${BIOMES.map(b => `<div><b style="color:${b.water[0]}">${b.name}</b><span>${b.tag}</span></div>`).join('')}</div>
      </div>
    </div>`;
  }

  paintMap() {
    const cv = this.root.querySelector('#bigmap');
    if (!cv) return;
    const c = cv.getContext('2d');
    const g = this.game, w = g.world;
    const sx = cv.width / WORLD.width, sy = cv.height / WORLD.height;
    c.clearRect(0, 0, cv.width, cv.height);
    for (const b of BIOMES) {
      const bx = b.x0 * sx, bw = (b.x1 - b.x0) * sx;
      const grad = c.createLinearGradient(0, 0, 0, cv.height);
      grad.addColorStop(0, b.water[0]); grad.addColorStop(0.55, b.water[1]); grad.addColorStop(1, b.water[2]);
      c.fillStyle = grad; c.fillRect(bx, 0, bw, cv.height);
      c.fillStyle = 'rgba(2,8,14,0.62)';
      c.beginPath(); c.moveTo(bx, cv.height);
      for (let s = 0; s <= 30; s++) {
        const wx = b.x0 + (b.x1 - b.x0) * s / 30;
        c.lineTo(bx + (wx - b.x0) * sx, w.floorAt(wx) * sy);
      }
      c.lineTo(bx + bw, cv.height); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.font = `800 15px ${FONT}`; c.textAlign = 'left';
      c.fillText(b.name, bx + 14, 26);
    }
    // 地标
    c.font = `700 12px ${FONT}`;
    for (const lm of w.landmarks) {
      if (lm.key === 'grotto') continue;
      const x = lm.x * sx, y = lm.y * sy;
      c.save();
      c.fillStyle = '#ffd166'; c.strokeStyle = '#241a08'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#ffffff'; c.textAlign = 'center';
      c.shadowColor = '#021018'; c.shadowBlur = 6;
      c.fillText(lm.name, x, y - 11);
      c.restore();
    }
    // 宝箱
    for (const ch of w.chests) {
      c.fillStyle = 'rgba(255,209,102,0.8)';
      c.fillRect(ch.x * sx - 3, ch.y * sy - 3, 6, 6);
    }
    // 强敌
    for (const cr of g.eco.creatures) {
      if (!cr.boss) continue;
      c.strokeStyle = '#ff4fd8'; c.lineWidth = 2;
      c.beginPath(); c.arc(cr.x * sx, cr.y * sy, 9, 0, Math.PI * 2); c.stroke();
    }
    // 玩家
    const px = g.player.x * sx, py = g.player.y * sy;
    c.save(); c.translate(px, py);
    const pulse = 1 + Math.sin(performance.now() / 300) * 0.2;
    c.scale(pulse, pulse);
    c.fillStyle = '#ffffff'; c.strokeStyle = '#0a2230'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(9, 0); c.lineTo(-7, -8); c.lineTo(-3, 0); c.lineTo(-7, 8); c.closePath(); c.fill(); c.stroke();
    c.restore();
    // 深度尺
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.font = `600 10px ${FONT}`; c.textAlign = 'right';
    for (let m = 0; m <= 460; m += 100) c.fillText(`${m}m`, cv.width - 6, m * 10 * sy + 4);
  }

  RESULT(res) {
    const best = res.newBest ? '<span class="newbest">新纪录</span>' : '';
    return `
    <div class="screen scrim modal-screen">
      <div class="panel result-panel">
        <div class="kicker">这一局结束</div>
        <h2>你被吃掉了</h2>
        <div class="score-big">${res.score.toLocaleString('en-US')} ${best}</div>
        <div class="result-grid">
          <div><span>最终体型</span><b>${res.tierName}</b></div>
          <div><span>获得金币</span><b class="gold">+${res.coins}</b></div>
          <div><span>吞食数量</span><b>${res.totalEaten}</b></div>
          <div><span>最高连吃</span><b>${res.maxCombo}</b></div>
          <div><span>最深层数</span><b>${res.depthMax}m</b></div>
          <div><span>最大猎物</span><b>${res.biggest ? res.biggest.name : '—'}</b></div>
          <div><span>咬死鲨鱼</span><b>${res.kills}</b></div>
          <div><span>存活时间</span><b>${formatTime(res.time)}</b></div>
        </div>
        <div class="stack row">
          <button class="big primary" data-act="again">再吃一局</button>
          <button class="big" data-act="shop">升级装备</button>
          <button class="big" data-act="home">回到海面</button>
        </div>
      </div>
    </div>`;
  }

  SETTINGS() {
    const s = this.meta.settings;
    return `
    <div class="screen scrim modal-screen">
      <div class="panel">
        <h2>设置</h2>
        <div class="settings-list">
          <label>音效与音乐<input type="checkbox" data-set="muted" ${s.muted ? '' : 'checked'}></label>
          <label>镜头震动<input type="checkbox" data-set="shake" ${s.shake ? 'checked' : ''}></label>
          <label>自动吞食提示<input type="checkbox" data-set="hints" ${s.hints === false ? '' : 'checked'}></label>
        </div>
        <div class="stack"><button class="big primary" data-act="back">返回</button></div>
      </div>
    </div>`;
  }

  HELP() {
    return `
    <div class="screen scrim modal-screen">
      <div class="panel help-panel">
        <div class="kicker">生存手册</div>
        <h2>怎么吃</h2>
        <div class="help-grid">
          <div><h3>游动</h3><p>WASD / 方向键。按住 Shift 冲刺，冲刺会消耗青色能量。</p></div>
          <div><h3>吞食</h3><p>碰到比你小的生物直接吃掉。水母、河豚、海胆带刺，得用咬的。</p></div>
          <div><h3>咬合</h3><p>空格 / 鼠标左键。能咬伤比你大的生物，咬死之后照样吞下。</p></div>
          <div><h3>长大</h3><p>生物量满一阶就进化：体型、生命、可下潜深度一起提升。</p></div>
          <div><h3>活着</h3><p>饥饿条见底会持续掉血；超过体型上限的深度会把你压碎。</p></div>
          <div><h3>狂潮</h3><p>连续吞食攒满红条，触发嗜血狂潮：更快、分数翻倍、能吞下更大的猎物，环境伤害全免。</p></div>
          <div><h3>跃出水面</h3><p>贴着水面冲刺能跃出海面，空中的海鸥也是食物。</p></div>
          <div><h3>生态</h3><p>大鱼吃小鱼是真的在发生：虎鲸会追金枪鱼，鲨鱼会吞海豹。越往深处，嘴越大。</p></div>
          <div><h3>深海</h3><p>超出体型承受的深度会被水压挤伤；深渊没有光，只能看清身边。</p></div>
        </div>
        <div class="stack"><button class="big primary" data-act="back">明白了</button></div>
      </div>
    </div>`;
  }

  DAWN() { return null; }
}

function formatTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

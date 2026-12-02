// 入口：模式切换、输入、主循环。
import { Game, defaultMeta, mergeMeta } from './game.js';
import { Renderer } from './render/renderer.js';
import { Screens } from './ui/screens.js';
import { Audio } from './audio.js';
import { VIEW } from './config.js';

const SAVE_KEY = 'deepsea_hunt_save_v1';

function loadMeta() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? mergeMeta(JSON.parse(raw)) : defaultMeta();
  } catch { return defaultMeta(); }
}
function writeMeta(meta) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(meta)); } catch { /* 隐私模式忽略 */ }
}

const canvas = document.querySelector('#game');
const root = document.querySelector('#screens');
const meta = loadMeta();
const bus = { emit() {} };
const game = new Game({ seed: 20261128, meta, bus });
const renderer = new Renderer(canvas, meta.settings);
const audio = new Audio(meta.settings);
let mode = 'TITLE';
let menuBack = 'TITLE';
let last = 0;
let saveClock = 0;
const held = { x: 0, y: 0, bite: false, boost: false };
const keys = new Set();

const screens = new Screens(root, {
  game, meta,
  onAction(name, data) {
    unlock();
    switch (name) {
      case 'start':
      case 'again': startRun(); break;
      case 'pause': if (mode === 'PLAY') openPause(); break;
      case 'resume': resume(); break;
      case 'quit': game.abandon(); finishRun(); break;
      case 'shop': case 'codex': case 'map': case 'settings': case 'help':
        openMenu(name.toUpperCase()); break;
      case 'back': back(); break;
      case 'buy': buy(data.key); break;
      case 'home': goHome(); break;
      default: break;
    }
  },
});

function save() { writeMeta(meta); }
function unlock() {
  audio.resume();
  audio.setMuted(meta.settings.muted);
}

function startRun() {
  unlock();
  game.start((Math.random() * 1e9) | 0);
  mode = 'PLAY';
  menuBack = 'PLAY';
  screens.hide();
  document.body.classList.add('playing');
  clearInput();
  renderer.fx.biomeT = 0;
  renderer.fx.toastT = 0;
}
function openPause() {
  mode = 'PAUSE';
  screens.show('PAUSE');
  document.body.classList.remove('playing');
  clearInput();
}
function resume() {
  mode = 'PLAY';
  screens.hide();
  document.body.classList.add('playing');
  clearInput();
}
function openMenu(name) {
  menuBack = mode;
  mode = name;
  screens.current = null;
  screens.show(name);
  document.body.classList.remove('playing');
  clearInput();
}
function back() {
  if (menuBack === 'PAUSE') { mode = 'PAUSE'; screens.current = null; screens.show('PAUSE'); }
  else if (menuBack === 'RESULT') { mode = 'RESULT'; screens.current = null; screens.show('RESULT', game.result); }
  else goHome();
}
function goHome() {
  mode = 'TITLE';
  menuBack = 'TITLE';
  game.reset();
  game.attract = true;
  screens.current = null;
  screens.show('TITLE');
  document.body.classList.remove('playing');
  save();
}
function buy(key) {
  const up = meta.upgrades;
  const def = { bite: { base: 90, mul: 1.75, max: 6 }, speed: { base: 80, mul: 1.7, max: 6 }, vital: { base: 100, mul: 1.75, max: 6 }, belly: { base: 85, mul: 1.7, max: 6 }, magnet: { base: 70, mul: 1.65, max: 6 } }[key];
  if (!def) return;
  const lv = up[key] ?? 0;
  const cost = Math.round(def.base * Math.pow(def.mul, lv) / 5) * 5;
  if (lv >= def.max || meta.coins < cost) return;
  meta.coins -= cost;
  up[key] = lv + 1;
  if (key === 'vital' && mode === 'PAUSE') game.player.maxHp += 20;
  audio.play('chest');
  save();
  screens.current = null;
  screens.show('SHOP');
}
function finishRun() {
  save();
  mode = 'RESULT';
  menuBack = 'RESULT';
  screens.show('RESULT', game.result);
  document.body.classList.remove('playing');
  clearInput();
}

function clearInput() {
  keys.clear();
  held.x = held.y = 0; held.bite = false; held.boost = false;
}

function input() {
  if (mode !== 'PLAY') return { x: 0, y: 0, boost: false, bite: false };
  const x = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0) + held.x;
  const y = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0) + held.y;
  return {
    x, y,
    boost: keys.has('shift') || held.boost,
    bite: keys.has(' ') || keys.has('j') || held.bite,
  };
}

const attractStart = performance.now();
function attractInput() {
  const t = (performance.now() - attractStart) / 1000;
  return { x: Math.sin(t * 0.32) * 0.75 + 0.35, y: Math.sin(t * 0.21 + 1.4) * 0.4, boost: false, bite: false };
}

function frame(now) {
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  const attract = mode === 'TITLE';
  game.attract = attract;
  if (mode === 'PLAY') game.step(dt, input());
  else if (attract) game.step(dt, attractInput());

  const events = game.events;
  if (events.length) {
    renderer.handleEvents(events, game);
    audio.handle(events);
    events.length = 0;
  }
  if (mode === 'PLAY') renderer.fx.setBiome(game.biome.name);
  try {
    renderer.draw(game, dt, mode, meta);
  } catch (error) {
    if (!window.__renderError) { window.__renderError = String(error?.stack ?? error); console.error(error); }
  }
  audio.update(game);

  if (game.ended && mode === 'PLAY') finishRun();

  saveClock += dt;
  if (saveClock > 5) { saveClock = 0; save(); }
  requestAnimationFrame(frame);
}

// —— 输入 ——
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  unlock();
  if (e.repeat) { if (mode === 'PLAY') keys.add(k); return; }
  if (k === 'm') {
    meta.settings.muted = !meta.settings.muted;
    audio.setMuted(meta.settings.muted);
    save();
    return;
  }
  if (k === 'escape') {
    if (mode === 'PLAY') openPause();
    else if (['PAUSE', 'SHOP', 'CODEX', 'MAP', 'SETTINGS', 'HELP'].includes(mode)) back();
    return;
  }
  if (k === 'tab' && (mode === 'PLAY' || mode === 'PAUSE' || mode === 'MAP')) {
    if (mode === 'PLAY') openMenu('MAP');
    else back();
    return;
  }
  if (k === 'enter' && mode === 'RESULT') { startRun(); return; }
  if (mode === 'PLAY') keys.add(k);
});
document.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => {
  clearInput();
  if (mode === 'PLAY') openPause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInput();
    if (mode === 'PLAY') openPause();
  }
  last = 0;
});

canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (mode !== 'PLAY' || e.pointerType === 'touch') return;
  unlock();
  if (e.button === 0) held.bite = true;
  if (e.button === 2) held.boost = true;
  canvas.setPointerCapture?.(e.pointerId);
  e.preventDefault();
});
const release = e => {
  if (e.button === 0) held.bite = false;
  if (e.button === 2) held.boost = false;
};
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, release);

const stick = document.querySelector('#stick');
const knob = stick?.querySelector('span');
let stickId = null;
if (stick) {
  const move = e => {
    const r = stick.getBoundingClientRect();
    const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    const d = Math.max(r.width * 0.42, Math.hypot(x, y));
    held.x = x / d; held.y = y / d;
    if (knob) knob.style.transform = `translate(${held.x * 24}px,${held.y * 24}px)`;
  };
  stick.addEventListener('pointerdown', e => {
    e.preventDefault(); unlock();
    stickId = e.pointerId; stick.setPointerCapture(e.pointerId); move(e);
  });
  stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) move(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) stick.addEventListener(ev, () => {
    stickId = null; held.x = held.y = 0;
    if (knob) knob.style.transform = '';
  });
}
for (const b of document.querySelectorAll('[data-hold]')) {
  b.addEventListener('pointerdown', e => { e.preventDefault(); unlock(); b.setPointerCapture(e.pointerId); held[b.dataset.hold] = true; });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { held[b.dataset.hold] = false; });
}
document.querySelector('[data-action="pause"]')?.addEventListener('click', () => { if (mode === 'PLAY') openPause(); });

root.addEventListener('change', e => {
  const key = e.target?.dataset?.set;
  if (!key) return;
  if (key === 'muted') { meta.settings.muted = !e.target.checked; audio.setMuted(meta.settings.muted); }
  else meta.settings[key] = e.target.checked;
  save();
});

window.addEventListener('resize', () => renderer.resize());
window.addEventListener('pagehide', () => save());

async function boot() {
  await audio.init().catch(() => false);
  audio.setMuted(meta.settings.muted);
  screens.show('TITLE');
  const loading = document.querySelector('#loading');
  if (loading) loading.textContent = '';
  requestAnimationFrame(frame);
}

// 测试与调试入口
window.__deepsea = {
  game, meta, renderer, screens, audio,
  action: (name, data) => screens.onAction(name, data),
  get mode() { return mode; },
  get ready() { return true; },
  step: (n, input = {}) => { for (let i = 0; i < n; i++) game.step(1 / 60, input); },
};
window.__jg2d = window.__deepsea;

boot().catch(error => {
  console.error(error);
  const loading = document.querySelector('#loading');
  if (loading) loading.textContent = '启动失败：' + (error?.message ?? error);
});

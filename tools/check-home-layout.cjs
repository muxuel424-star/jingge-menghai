const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const option = name => process.argv.find(value => value.startsWith('--' + name + '='))?.split('=').slice(1).join('=');
const entry = path.resolve(root, option('entry') || 'dist/鲸歌梦海-自由探索.html');
const output = option('out');
const profiles = [
  { touch: false, sizes: [[1920,1080], [1280,720], [1024,640], [960,540], [900,700], [820,1180], [700,980], [681,820], [640,550], [480,620], [280,460]] },
  { touch: true, sizes: [[1024,768], [768,1024], [844,390], [812,375], [640,360], [568,320], [480,320], [390,844], [375,667], [320,568], [280,460]] }
];

// Use the nontransparent bounds of the rendered idle cel. The transparent
// area surrounding the sprite is decorative and can safely extend under a panel.
function heroBounds() {
  const image = document.querySelector('.home-idle');
  const rect = image.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const thumb = document.createElement('canvas');
  thumb.width = thumb.height = 64;
  const ctx = thumb.getContext('2d');
  ctx.drawImage(image, 0, 0, 64, 64);
  const { data } = ctx.getImageData(0, 0, 64, 64);
  let left = 64, top = 64, right = 0, bottom = 0;
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      if (data[(y*64+x)*4+3] < 96) continue;
      left = Math.min(left, x); right = Math.max(right, x+1);
      top = Math.min(top, y); bottom = Math.max(bottom, y+1);
    }
  }
  if (right <= left || bottom <= top) return null;
  const side = Math.min(rect.width, rect.height);
  const x = rect.left + (rect.width-side)/2, y = rect.top + (rect.height-side)/2;
  return { left: x+left*side/64, right: x+right*side/64,
    top: y+top*side/64, bottom: y+bottom*side/64 };
}

function measure(hero) {
  const home = document.querySelector('.home-screen');
  const scroller = home.querySelector('.home-layout') || home;
  const issues = [];
  const rect = selector => home.querySelector(selector).getBoundingClientRect();
  const regions = ['.home-header h1', '.home-top-actions', '.voyage-rail', '.voyage-card',
    '.ability-panel', '.home-forms', '.home-start'].map(key => [key, rect(key)]);
  if (hero) regions.push(['hero', hero]);
  else issues.push('animated heroine is invisible');
  const bounds = scroller.getBoundingClientRect();
  for (let i = 0; i < regions.length; i++) {
    const [name, box] = regions[i];
    if (box.right - box.left < 1 || box.bottom - box.top < 1) issues.push(name + ' is invisible');
    if (box.left < bounds.left-1 || box.right > bounds.right+1) issues.push(name + ' overflows horizontally');
    if (box.top < bounds.top-1 || box.bottom > bounds.top+scroller.scrollHeight+1) issues.push(name + ' is unreachable by scrolling');
    for (const [other, prev] of regions.slice(0,i)) {
      const width = Math.min(box.right, prev.right) - Math.max(box.left, prev.left);
      const height = Math.min(box.bottom, prev.bottom) - Math.max(box.top, prev.top);
      if (width > 1 && height > 1) issues.push(name + ' overlaps ' + other + ' (' + Math.round(width) + '×' + Math.round(height) + ')');
    }
  }
  if (scroller.scrollWidth > scroller.clientWidth+1) issues.push('homepage scrolls horizontally');

  // Range measures painted text, including wrapping. On a constrained card
  // the label box can fit correctly even while its text reaches the level column.
  function checkText(selector, parentSelector) {
    for (const el of home.querySelectorAll(selector)) {
      if (!el.getClientRects().length || !el.textContent.trim()) continue;
      const limit = el.closest(parentSelector).getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(el);
      for (const line of range.getClientRects()) {
        if (line.width && (line.left < limit.left-1 || line.right > limit.right+1 || line.top < limit.top-2 || line.bottom > limit.bottom+2)) {
          issues.push(selector + ' text spills from ' + parentSelector);
          break;
        }
      }
    }
  }
  checkText('.ability-effect', '.ability-label');
  checkText('.wallet-number', '.home-wallet');
  checkText('.form-name, .form-require', '.form-card');
  checkText('.voyage-caption p, .voyage-caption small', '.voyage-card');
  checkText('.home-result', '.ability-panel');
  const button = home.querySelector('.begin-button');
  const last = home.querySelector('.voyage-last');
  const shadows = getComputedStyle(button).boxShadow.replace(/rgba?\([^)]*\)/g,'').split(',');
  const baseHeight = Math.max(0,...shadows.filter(value => !value.includes('inset')).map(value => {
    const [x,y,blur,spread] = value.trim().split(/\s+/).map(parseFloat);
    return x === 0 && blur === 0 && spread === 0 ? y : 0;
  }));
  if (last.offsetHeight && last.getBoundingClientRect().top < button.getBoundingClientRect().bottom+baseHeight-1) {
    issues.push('launch button base overlaps voyage history');
  }

  // Scroll each control into view before hit-testing; both the page and the
  // horizontal form carousel may legitimately need to scroll on small screens.
  const controls = [...home.querySelectorAll('button')].filter(el => el.getClientRects().length);
  for (const control of controls) {
    control.scrollIntoView({ block:'nearest', inline:'nearest', behavior:'instant' });
    const b = control.getBoundingClientRect();
    const target = document.elementFromPoint((b.left+b.right)/2, (b.top+b.bottom)/2);
    if (!control.contains(target)) {
      issues.push('covered control: ' + (control.getAttribute('aria-label') || control.textContent.trim()));
    }
  }
  home.querySelector('.form-list').scrollLeft = 0;
  scroller.scrollTo(0,0);
  return { issues: [...new Set(issues)], controls: controls.length, scroll: scroller.scrollHeight - scroller.clientHeight };
}

async function returningPlayer(page) {
  await page.locator('.begin-button').click();
  await page.waitForFunction(() => window.__jg2d.screen === 'PLAY');
  await page.evaluate(() => {
    const { game, meta } = window.__jg2d;
    meta.data.pearls = 12345678;
    Object.assign(game.progress, { checkpoint:4, clears:4, bestDepth:8675 });
    Object.assign(game.stats, { score:7654321, eaten:1234 });
    game.pearls = 1200;
    game.finish('RETURNED');
  });
  await page.locator('[data-action="continue-home"]').click();
  assert.match(await page.locator('.home-result').innerText(), /本局收获/);
  assert.ok(Number(await page.locator('.wallet-number').innerText()) > 12345678);
}

async function run() {
  const browser = await chromium.launch({ channel:'chrome', headless:true });
  const failures = [], results = [];
  try {
    for (const {touch, sizes} of profiles) {
      const context = await browser.newContext({ hasTouch:touch, isMobile:touch, reducedMotion:'reduce', viewport:{width:1280,height:720} });
      const page = await context.newPage();
      page.on('pageerror', error => failures.push(error.message));
      await page.goto(pathToFileURL(entry).href);
      await page.waitForFunction(() => window.__jg2d?.ready);
      for (const state of ['fresh','returned']) {
        if (state === 'returned') {
          await page.setViewportSize({width:1280,height:720});
          await returningPlayer(page);
        }
        for (const [width,height] of sizes) {
          await page.setViewportSize({width,height});
          await page.evaluate(() => {
            (document.querySelector('.home-layout') || document.querySelector('.home-screen')).scrollTo(0,0);
            return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          });
          const hero = await page.evaluate(heroBounds);
          const result = await page.evaluate(measure, hero);
          const label = [touch?'touch':'mouse', width+'x'+height, state].join('-');
          results.push({label,...result});
          if (result.issues.length) failures.push(label + ': ' + result.issues.join('; '));
          if (output) {
            const out = path.resolve(root,output);
            await fs.mkdir(out,{recursive:true});
            await page.screenshot({path:path.join(out,label+'.jpg'),type:'jpeg',quality:80});
          }
        }
      }
      // Use a real pointer on the last card, which starts offscreen on narrow layouts.
      await page.locator('.form-card').last().click();
      await page.locator('[data-action="replay-skill"]').click();
      await page.locator('[data-action="close-forms"]').click();
      await context.close();
    }
  } finally { await browser.close(); }
  if (output) await fs.writeFile(path.resolve(root,output,'layout.json'), JSON.stringify(results,null,2));
  if (failures.length) throw Error(failures.join('\n'));
  console.log(results.length + ' home layouts pass region, sprite, text and control hit-tests.');
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });


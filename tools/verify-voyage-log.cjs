const {openBrowser}=require('./browser.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
async function run(){
 const out=path.resolve('artifacts/v3验收/航海日志');
 const h=await openBrowser({entry:'dist/鲸歌梦海-自由探索.html',shots:true,out});
 const {page}=h;
 try{
   await h.load();const title=page.locator('.title-arrival button');if(await title.count())await title.click();
   const forms=await page.locator('.form-card').evaluateAll(cards=>cards.map(c=>c.dataset.key));
   for(const key of forms){
     await page.locator('.form-card[data-key="'+key+'"]').click();await page.locator('[data-action="replay-skill"]').click();
     await page.waitForFunction(k=>document.querySelector('.form-showroom[open] [data-action="preview-form"][data-key="'+k+'"]')?.getAttribute('aria-pressed')==='true',key);
     await page.locator('[data-action="close-forms"]').click();
   }
   await page.locator('[data-sea="4"]').click();assert.match(await page.locator('.voyage-card').innerText(),/击败前一处/);
   assert.match(await page.locator('[data-action="begin"]').innerText(),/翡翠浅湾/);
   await page.locator('[data-action="begin"]').click();
   await page.waitForFunction(()=>__jg2d.screen==='PLAY');
   await page.evaluate(()=>{const g=__jg2d.game;g.diveTimer=0;g.pearls=100;g.player.invuln=0;g.damagePlayer(100000,'needle')});
   await page.waitForSelector('.log-map');const loss=await page.evaluate(()=>__jg2d.game.result);
   assert.equal(loss.killer,'银针鱼');assert.equal(loss.lost,30);
   await h.shot('力竭与返航日志');
   await page.locator('[data-action="continue-home"]').click();await page.reload();await page.waitForFunction(()=>__jg2d.ready);
   assert.equal(await page.locator('.title-arrival').count(),0);
   await page.locator('[data-action="begin"]').click();
   const reclaimed=await page.evaluate(()=>{const g=__jg2d.game;g.diveTimer=0;const d=g.progress.pearlDrop,old=g.meta.pearls;
     if(d){g.place(d);__jg2d.step(2,{});}return g.meta.pearls-old;});
   // If the second voyage spawns on the orb it is already in the wallet.
   assert.ok(reclaimed===30||reclaimed===0&&await page.evaluate(()=>!__jg2d.game.progress.pearlDrop&&__jg2d.game.meta.pearls>=100));
   assert.deepEqual(h.pageErrors,[]);assert.deepEqual(h.consoleErrors,[]);assert.deepEqual(h.failures,[]);
   fs.writeFileSync(path.join(out,'开航与返航.json'),JSON.stringify({forms,loss,reclaimed,testSetup:'定位第一海域死亡位置并给予100本局珍珠，以验证跨重载拾回。'},null,2));
 }finally{await h.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
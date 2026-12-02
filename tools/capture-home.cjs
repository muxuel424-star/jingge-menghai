const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {openBrowser}=require('./browser.cjs');

async function run(){
  const out=process.argv.find(x=>x.startsWith('--out='))?.slice(6);
  const clip=process.argv.find(x=>x.startsWith('--video='))?.slice(8);
  const h=await openBrowser({out,shots:true,viewport:{width:1280,height:720},
    entry:'dist/鲸歌梦海-自由探索.html',legacy:{pearls:240},
    recordVideo:clip?{dir:path.resolve(out??'.','recording'),size:{width:1280,height:720}}:undefined});
  const {page}=h,videoPath=clip?await h.page.video().path():null;
  const ability=name=>page.getByRole('button',{name:'升级'+name});
  const wallet=total=>page.waitForFunction(n=>document.querySelector('.wallet-number')?.textContent===String(n),total);
  try{
    await h.load();
    const arrival=page.locator('.title-arrival button');
    if(await arrival.count()){
      assert.equal(await page.locator('.home-layout').evaluate(el=>el.inert),true);
      await arrival.click();
    }
    await page.evaluate(recordSound=>{
      window.upgradeEvents=[];
      __jg2d.game.bus.on('ui.upgrade',e=>window.upgradeEvents.push(e));
      window.walletTicks=[];
      new MutationObserver(()=>{
        window.walletTicks.push(Number(document.querySelector('.wallet-number').textContent));
      }).observe(document.querySelector('.wallet-number'),{childList:true});
      if(!recordSound)return;
      const audio=__jg2d.audio,init=audio.init.bind(audio);
      audio.init=async()=>{
        const ok=await init();
        if(!ok||window.upgradeRecording)return ok;
        const mix=audio.ctx.createMediaStreamDestination();
        const recorder=new MediaRecorder(mix.stream,{mimeType:'audio/webm;codecs=opus'});
        const chunks=[];
        audio.compressor.connect(mix);
        recorder.ondataavailable=event=>chunks.push(event.data);
        window.upgradeRecording=()=>{
          return new Promise(resolve=>{
            recorder.onstop=async()=>{
              audio.compressor.disconnect(mix);
              const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());
              resolve(Array.from(bytes));
            };
            recorder.stop();
          });
        };
        recorder.start();
        return ok;
      };
    },Boolean(clip));
    await wallet(240);
    assert.equal(await page.getByRole('heading',{name:'能力养成'}).count(),1);
    assert.equal(await page.locator('.home-hero').evaluate(img=>img.naturalWidth>600),true);
    await h.shot('01-养成主页');
    if(clip)await page.waitForTimeout(380);
    await ability('力量').click();
    await page.waitForFunction(()=>document.querySelector('.hero-react').getAnimations().length>0);
    if(clip)await page.waitForTimeout(470);
    else await h.shot('02-升级力量');
    await ability('咬合').click();
    await ability('加速').click();
    await wallet(216);
    await page.waitForFunction(()=>window.upgradeEvents.length===3&&__jg2d.audio.stats.created>0);
    assert.equal(await page.locator('.home-status').textContent(),'加速升至 2 级，花费 8 珍珠，剩余 216');
    assert.deepEqual(await page.evaluate(()=>__jg2d.game.progress.levels),{power:1,bite:1,speed:1});
    let events=await page.evaluate(()=>window.upgradeEvents);
    assert.deepEqual(events.map(e=>e.key),['power','bite','speed']);
    assert.ok(events.at(-1).streak>=2);
    assert.equal(await page.evaluate(()=>window.walletTicks.some((n,i,seq)=>n>240||n<216||i>0&&n>seq[i-1])),false);
    if(clip)await page.waitForTimeout(410);
    await ability('加速').focus();
    await page.keyboard.press('Enter');
    await wallet(200);
    assert.equal(await ability('加速').evaluate(el=>el===document.activeElement),true);
    if(clip){
      await page.waitForTimeout(730);
      const sound=await page.evaluate(()=>window.upgradeRecording());
      fs.writeFileSync(clip+'.audio.webm',Buffer.from(sound));
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('.home-effects').children.length===0);
    await ability('力量').click();await wallet(184);
    assert.equal(await page.locator('.home-effects').evaluate(container=>container.children.length),0);
    assert.equal(await page.locator('.hero-drift').evaluate(el=>getComputedStyle(el).animationName),'none');
    await page.evaluate(()=>{
      __jg2d.meta.data.pearls=90;
      __jg2d.game.progress.levels.power=5;
      __jg2d.meta.save(true);
    });
    await page.reload();await page.waitForFunction(()=>__jg2d.ready);
    await wallet(90);
    await ability('力量').click();await wallet(2);
    assert.equal(await ability('力量').isDisabled(),true);
    assert.equal(await ability('咬合').isDisabled(),true);
    await page.evaluate(()=>__jg2d.action('buy',{key:'power'}));
    await page.evaluate(()=>__jg2d.action('buy',{key:'bite'}));
    assert.equal(await page.evaluate(()=>__jg2d.meta.pearls),2);
    assert.deepEqual(await page.evaluate(()=>__jg2d.game.progress.levels),{power:6,bite:1,speed:2});
    await page.setViewportSize({width:390,height:844});
    await h.shot('03-竖屏养成');
    assert.equal(await page.locator('.home-screen').evaluate(el=>el.scrollWidth===el.clientWidth),true);
    await page.getByRole('button',{name:/继续航程/}).click();
    await page.waitForFunction(()=>__jg2d.game.state==='DEEP');
    assert.equal(await page.evaluate(()=>__jg2d.game.player.powerMul),1.78);
    await page.keyboard.press('Escape');
    assert.deepEqual(h.pageErrors,[]);assert.deepEqual(h.consoleErrors,[]);assert.deepEqual(h.failures,[]);
    fs.writeFileSync(path.join(h.output,'home-report.json'),JSON.stringify({rapid:events,audio:true,wallet:2,portrait:true},null,2)+'\n');
    console.log('Upgrade feedback, audio, save, max level, balance and portrait layout passed.');
  }finally{
    await h.close();
    if(clip&&videoPath)fs.copyFileSync(videoPath,clip);
  }
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});

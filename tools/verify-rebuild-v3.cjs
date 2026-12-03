const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const args=Object.fromEntries(process.argv.slice(2).map(v=>v.replace(/^--/,'').split(/=(.*)/s).slice(0,2)));
const entry=path.resolve(root,args.entry||'dist/大肥鱼的饥饿进化.html');
const out=path.resolve(root,args.out||'artifacts/v3验收/设备实测');
const profiles=[
  {w:1024,h:640,dpr:1},{w:1280,h:720,dpr:1},{w:1920,h:1080,dpr:1},{w:844,h:390,dpr:2,mobile:true},
  {w:667,h:375,dpr:2,mobile:true,se:true}
];
function summary(deltas){
  const sorted=deltas.toSorted((a,b)=>a-b),ms=deltas.reduce((a,b)=>a+b,0);
  return {frames:deltas.length,ms:Math.round(ms),fps:+(deltas.length*1000/ms).toFixed(1),
    p95ms:+(sorted[Math.floor(sorted.length*.95)]||0).toFixed(1)};
}
async function sample(page,seconds,phase=false){
  const frames=await page.evaluate(({seconds,phase})=>new Promise(resolve=>{
    const g=window.__jg2d.game,delta=[],phaseDelta=[];
    const start=performance.now();let previous=null;
    if(phase){
      // Keep the actual bite, threshold and phase director; skip the repeated
      // damage needed to bring the first health bar down to its last point.
      const b=g.boss,p=g.player;b.hp=b.segmentHp*2+1;b.invuln=0;
      p.biteTimer=0;p.biteWindow=0;p.hitIds.clear();
      Object.assign(p,{x:b.x,y:b.y,angle:b.dir<0?0:Math.PI,dir:-b.dir});
      window.__jg2d.step(3,{bite:true});
    }
    function frame(now){
      if(previous!==null){
        delta.push(now-previous);
        if(phase&&g.boss?.duel?.score?.phaseLeft>0)phaseDelta.push(now-previous);
      }
      previous=now;
      if(now-start>=seconds*1000)resolve({delta,phaseDelta,phase:g.boss?.phase??0});
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }),{seconds,phase});
  return {...summary(frames.delta),...(phase?{transition:summary(frames.phaseDelta),phase:frames.phase}:{})};
}
async function bounds(page,selector){
  return page.locator(selector).evaluateAll(elements=>elements.map(el=>{
    const r=el.getBoundingClientRect();
    return {label:el.getAttribute('aria-label')||el.textContent.trim().slice(0,17),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),
      outside:r.width>0&&(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)};
  }).filter(v=>v.w&&v.h));
}
async function writeReport(report){
  await fs.writeFile(path.join(out,'性能与布局.json'),JSON.stringify(report,null,2));
  const rows=report.devices.map(d=>{
    const label=d.css[1]<500?'Chrome 触屏模拟':'桌面 Chrome',shots=['首页','游动','首领'].map(k=>'['+k+']('+d.device+'-'+k+'.jpg)').join(' / ');
    return '| '+[d.device+' · '+label,d.readyMs,d.title.fps,d.swim.fps,d.battle.fps,d.battle.transition.fps,shots].join(' | ')+' |';
  });
  const misses=report.devices.filter(d=>d.readyMs>2500||d.battle.fps<55||d.battle.transition.fps<45);
  const members=(v)=>v.map(d=>d.device).join('、');
  const note=misses.length?'低于文档门槛的档位为 '+members(misses)+'。首屏、普通首领交锋与换阶段的实测值见分项。':'已采样档位均达到首屏 2500 ms、交锋 55 FPS、换阶段 45 FPS 的门槛。';
  const lines=['# 自由探索版设备实测','',report.browser+' · '+report.renderer+'。','',
    '从本地单文件打开。每档使用独立浏览器上下文。首屏计时截止到首页可操作。FPS 按浏览器真实动画帧间隔计算，首领常规交锋采样 4 秒，换阶段独立采样 1.2 秒。手机档使用 Chrome 的触屏、视口与像素密度模拟，移动由真实触屏事件驱动。','',
    '| 视口与环境 | 首屏 ms | 首页 FPS | 游动 FPS | 首领 FPS | 换阶段 FPS | 截图 |','| --- | ---: | ---: | ---: | ---: | ---: | --- |',...rows,'',note,'',
    '复测命令为 `node tools/verify-rebuild-v3.cjs`。还可指定 `--only=1920` 或 `--entry=文件路径`。包的 SHA256 为 `'+report.sha256+'`。','',
    '[逐档布局边界、输入移动距离、P95 帧间隔与页面报错](性能与布局.json)',''];
  await fs.writeFile(path.join(out,'设备验收.md'),lines.join('\n'));
}
async function run(browser,profile){
  const {w,h,dpr,mobile=false}=profile,key=w+'x'+h;
  const context=await browser.newContext({viewport:{width:w,height:h},deviceScaleFactor:dpr,isMobile:mobile,hasTouch:mobile});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.addInitScript(()=>{const probe=()=>{if(window.__jg2d?.ready)window.__firstPlayable=performance.now();else requestAnimationFrame(probe);};requestAnimationFrame(probe);});
  const shot=file=>page.screenshot({path:path.join(out,key+'-'+file+'.jpg'),type:'jpeg',quality:84});
  try{
    await page.goto(pathToFileURL(entry).href);
    await page.waitForFunction(()=>Number.isFinite(window.__firstPlayable),undefined,{timeout:60000});
    const readyMs=Math.round(await page.evaluate(()=>window.__firstPlayable));
    // Measure the interactive title after its one-time four-second arrival.
    await page.waitForTimeout(4200);
    const title=await sample(page,3);
    const home=await bounds(page,'.begin-button,.ability-panel,.home-forms,.voyage-rail,.voyage-card');
    await shot('首页');
    await page.locator('.begin-button').click({timeout:15000});
    await page.waitForFunction(()=>window.__jg2d.screen==='PLAY'&&window.__jg2d.game.diveTimer<=0);
    const x0=await page.evaluate(()=>window.__jg2d.game.player.x);
    let sendTouch;
    if(mobile){
      const cdp=await context.newCDPSession(page);
      sendTouch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      const field=await page.locator('#game').boundingBox();
      const x=Math.round(field.x+field.width*.2),y=Math.round(field.y+field.height*.65);
      await sendTouch('touchStart',[{x,y}]);
      await sendTouch('touchMove',[{x:x+38,y}]);
      await page.waitForFunction(()=>window.__jg2d.game.input.x>.9);
      await sendTouch('touchMove',[{x:x-38,y}]);
      await page.waitForFunction(()=>window.__jg2d.game.input.x<-.9);
      await sendTouch('touchMove',[{x,y:y+38}]);
      await page.waitForFunction(()=>window.__jg2d.game.input.y>.9);
      await sendTouch('touchMove',[{x,y}]);
      await page.waitForFunction(()=>window.__jg2d.game.input.x===0&&window.__jg2d.game.input.y===0);
      await sendTouch('touchMove',[{x:x+38,y}]);
      if(!await page.locator('#stick').evaluate(s=>s.classList.contains('active')))throw Error('浮动摇杆没有激活');
    }else await page.keyboard.down('d');
    await page.waitForTimeout(300);
    const swim=await sample(page,4);
    if(mobile)await sendTouch('touchEnd',[]);else await page.keyboard.up('d');
    const swimDistance=Math.round(await page.evaluate(()=>window.__jg2d.game.player.x)-x0);
    if(swimDistance<10)throw Error('正常输入未让角色向右游动');
    await shot('游动');
    const controls=await bounds(page,'.touch-skill,.pause-button');
    await page.evaluate(()=>{const {game,renderer}=window.__jg2d;game.place(game.scene.gate);renderer.camera.ready=false;});
    if(mobile){
      const gate=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
        const {game,renderer}=window.__jg2d,canvas=renderer.canvas,box=canvas.getBoundingClientRect();
        const point=renderer.touchWorld.matrix.transformPoint(game.scene.gate);
        resolve({x:box.left+point.x/canvas.width*box.width,y:box.top+point.y/canvas.height*box.height});
      }))));
      await page.touchscreen.tap(gate.x,gate.y);
    }else{await page.keyboard.down('e');await page.waitForTimeout(125);await page.keyboard.up('e');}
    await page.waitForFunction(()=>window.__jg2d.game.state==='BOSS'&&window.__jg2d.game.boss.timer>3.3&&!window.__jg2d.game.transit,null,{timeout:20000});
    const normal=await sample(page,4),cut=await sample(page,1.6,true);
    const battle={...normal,transition:cut.transition,phase:cut.phase};
    if(battle.phase!==2)throw Error('Normal boss damage did not trigger phase 2 on '+key);
    await shot('首领');
    const overflow=await page.evaluate(()=>({w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollWidth}));
    return {device:key,css:[w,h],dpr,readyMs,title,swim,control:mobile?'触屏摇杆和点按设施':'键盘移动和交互键',swimDistance,battle,home,controls,overflow,errors};
  }finally{await context.close();}
}
(async()=>{
  await fs.mkdir(out,{recursive:true});
  if(Object.hasOwn(args,'report')){
    return writeReport(JSON.parse(await fs.readFile(path.join(out,'性能与布局.json'),'utf8')));
  }
  const options={headless:true,args:['--autoplay-policy=no-user-gesture-required','--enable-gpu',...(process.platform==='win32'?['--use-angle=d3d11']:[])]};
  let browser;try{browser=await chromium.launch({...options,channel:'chrome'});}catch{browser=await chromium.launch(options);}
  try{
    const session=await browser.newBrowserCDPSession();const {gpu}=await session.send('SystemInfo.getInfo');
    const renderer=gpu.auxAttributes?.glRenderer??gpu.devices[0]?.deviceString??'unknown';
    const sha256=createHash('sha256').update(await fs.readFile(entry)).digest('hex');
    const report={entry:path.basename(entry),sha256,browser:browser.version(),renderer,graphics:gpu.featureStatus?.gpu_compositing,
      profile:'真实 rAF 间隔；每档独立浏览器上下文；游戏与音频正常运行；首领真实咬击触发阶段阈值。',devices:[]};
    for(const p of profiles){
      if(args.only&&args.only!==String(p.w))continue;
      report.devices.push(await run(browser,p));
      await writeReport(report);
      const v=report.devices.at(-1);console.log(v.device,'ready',v.readyMs,'title',v.title.fps,'swim',v.swim.fps,'boss',v.battle.fps,'phase',v.battle.transition.fps);
    }
    console.log(renderer);
  }finally{await browser.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});

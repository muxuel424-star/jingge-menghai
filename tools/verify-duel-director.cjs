const fs=require('node:fs');
const path=require('node:path');
const {openBrowser}=require('./browser.cjs');

async function run(){
  const entry='dist/鲸歌梦海-自由探索.html';
  const app=await openBrowser({entry,hardware:true,viewport:{width:1280,height:720}});
  try{
    const {page}=app;
    // An optional local build allows testing the same source while other
    // work packages are still staging their assets.
    if(process.argv[2]){await page.goto(require('node:url').pathToFileURL(path.resolve(process.argv[2])).href);await page.waitForFunction(()=>window.__jg2d?.ready);}
    else await app.load();
    await page.evaluate(()=>__jg2d.action('begin'));
    const results=await page.evaluate(async()=>{
      const {game:g,renderer:r}=__jg2d;
      const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve)),runs=[];
      for(let id=0;id<5;id++){
        g.state='DEEP';g.loadSea(id);g.diveTimer=0;g.transit=null;g.enterBoss();g.boss.timer=4;
        for(let i=0;i<24;i++)await raf();
        const b=g.boss,s=b.duel;b.phase=2;b.hp=b.maxHp*.64;
        while(!s.score?.phaseLeft)await raf();
        const intervals=[],draw=[];let last=await raf();
        while(s.score.phaseLeft>0){
          const now=await raf();intervals.push(now-last);draw.push(r.metrics.drawMs);last=now;
          if(intervals.length>170)throw Error('phase scene did not finish');
        }
        const sum=intervals.reduce((a,b)=>a+b,0),fps=1000*intervals.length/sum;
        draw.sort((a,b)=>a-b);runs.push({room:id,frames:intervals.length,fps:+fps.toFixed(2),p95DrawMs:+draw[Math.floor(draw.length*.95)].toFixed(2)});
      }
      return {rooms:runs,viewport:[innerWidth,innerHeight],canvas:[r.canvas.width,r.canvas.height],userAgent:navigator.userAgent};
    });
    if(app.pageErrors.length||app.consoleErrors.length)throw Error(JSON.stringify([app.pageErrors,app.consoleErrors]));
    const dir=path.resolve(__dirname,'../artifacts/首领导演验收');fs.mkdirSync(dir,{recursive:true});
    fs.writeFileSync(path.join(dir,'阶段转换帧率.json'),JSON.stringify(results,null,2)+'\n');
    console.log(JSON.stringify(results.rooms));
    if(results.rooms.some(q=>q.fps<45))process.exitCode=1;
  }finally{await app.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});

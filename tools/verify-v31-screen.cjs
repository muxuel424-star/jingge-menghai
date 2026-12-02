const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {openBrowser,project}=require('./browser.cjs');

const entry='dist/鲸歌梦海-自由探索.html';
const output=path.join(project,'artifacts/v3.1验收/HUD与转场');

// Read the rendered plate and independently measure the nontransparent player pixels.
function measureCombo(){
  const {game:g,renderer:r,meta}=window.__jg2d,p=g.player,c=r.c;
  g.loadSea(0);g.diveTimer=0;g.transit=null;g.deepTime=10;
  r.camera.reset(p);r.step(g,1/60);
  p.combo=14;p.comboTimer=2.8;r.animator.trigger('eat');r.step(g,.12);
  const mask=document.createElement('canvas');
  mask.width=c.canvas.width;mask.height=c.canvas.height;
  const ink=mask.getContext('2d',{willReadFrequently:true});
  const draw=r.animator.draw,roundRect=c.roundRect,fillText=c.fillText;
  let rect,plate;
  r.animator.draw=function(ctx,...args){
    ink.setTransform(ctx.getTransform());draw.call(this,ink,...args);
    return draw.call(this,ctx,...args);
  };
  c.roundRect=function(x,y,w,h,...args){
    const m=this.getTransform();
    rect={left:m.a*x+m.e,top:m.d*y+m.f,right:m.a*(x+w)+m.e,bottom:m.d*(y+h)+m.f};
    return roundRect.call(this,x,y,w,h,...args);
  };
  c.fillText=function(label,...args){if(label==='连击')plate=rect;return fillText.call(this,label,...args);};
  try{r.draw(g,1,'PLAY',meta);}finally{r.animator.draw=draw;c.roundRect=roundRect;c.fillText=fillText;}
  const w=mask.width,h=mask.height,{data}=ink.getImageData(0,0,w,h);
  const hero={left:w,right:0,top:h,bottom:0};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(data[(y*w+x)*4+3]<4)continue;
    hero.left=Math.min(hero.left,x);hero.right=Math.max(hero.right,x+1);
    hero.top=Math.min(hero.top,y);hero.bottom=Math.max(hero.bottom,y+1);
  }
  if(!plate||hero.right<=hero.left)throw Error('角色或连击背板没有画出');
  const crossed=Math.max(0,Math.min(hero.right,plate.right)-Math.max(hero.left,plate.left))*
    Math.max(0,Math.min(hero.bottom,plate.bottom)-Math.max(hero.top,plate.top));
  if(crossed||plate.left<0||plate.right>w||plate.top<0||plate.bottom>h)throw Error(JSON.stringify({hero,plate,crossed}));
  return {canvas:[w,h],hero,plate,overlapPixels:crossed};
}

function stageChange(id){
  const {game:g,renderer:r,meta}=window.__jg2d,c=r.c,labels=[];
  g.state='DEEP';g.loadSea(id);g.enterBoss();g.diveTimer=0;g.transit=null;
  const p=g.player,b=g.boss;
  b.timer=5;b.stun=5;b.invuln=0;g.hitstop=g.mealSlow=0;g.blockHeld=false;
  g.step(1/60,{});b.hp=2*b.segmentHp+1;
  g.place(b);Object.assign(p,{angle:0,biteTimer:0,biteWindow:0});p.hitIds.clear();
  for(let n=0;n<40&&!(b.duel.score?.phaseLeft>0);n++)g.step(1/60,{bite:true});
  if(b.phase!==2||!(b.duel.score?.phaseLeft>0))throw Error('咬击未触发换场 '+b.key);
  r.step(g,1/60);
  const draw=c.fillText;c.fillText=function(label,...rest){labels.push(String(label));return draw.call(this,label,...rest);};
  try{r.draw(g,1,'PLAY',meta);}finally{c.fillText=draw;}
  return {boss:b.key,phase:b.duel.phase,labels};
}

async function run(){
  await fs.mkdir(output,{recursive:true});
  const app=await openBrowser({entry}),report={hud:[],transitions:[]};
  const {DIALOGUE}=await import('../src/data/dialogue.js');
  try{
    for(const [w,h] of [[1280,720],[1920,1080],[390,844]]){
      const context=await app.browser.newContext({viewport:{width:w,height:h},isMobile:w===390,hasTouch:w===390,deviceScaleFactor:w===390?2:1});
      try{
        const page=await context.newPage(),errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        await page.goto(pathToFileURL(path.join(project,entry)).href);
        await page.waitForFunction(()=>window.__jg2d?.ready);
        // Control the next render explicitly, leaving the live game and input paths intact.
        await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
        await page.evaluate(()=>window.__jg2d.action('begin'));
        await page.waitForTimeout(80);
        const metrics=await page.evaluate(measureCombo);
        report.hud.push({viewport:[w,h],...metrics});
        await page.screenshot({path:path.join(output,'连击-'+w+'x'+h+'.jpg'),quality:86});
        if(w===1280)for(let id=0;id<5;id++){
          const row=await page.evaluate(stageChange,id);
          assert.ok(row.labels.includes(DIALOGUE['boss.'+row.boss+'.phase'+row.phase]),JSON.stringify(row));
          assert.ok(row.labels.every(s=>!/[a-z]+\.[a-z]+/i.test(s)),JSON.stringify(row));
          assert.ok(!row.labels.includes('连击'),'定格画面中没有角色可供连击面板跟随');
          report.transitions.push(row);
          await page.screenshot({path:path.join(output,'换段-'+row.boss+'.jpg'),quality:84});
        }
        assert.deepEqual(errors,[]);
      }finally{await context.close();}
    }
    await fs.writeFile(path.join(output,'画面判定.json'),JSON.stringify(report,null,2));
    console.log(report.hud.map(v=>[v.viewport,v.overlapPixels]),report.transitions.map(v=>[v.boss,v.phase]));
  }finally{await app.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});

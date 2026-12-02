
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {openBrowser}=require('./browser.cjs');

function swimToFirstDoor(){
  const {game:g,step,renderer}=window.__jg2d,p=g.player,door=g.scene.gate;
  const gap=132,nx=Math.floor(g.scene.width/gap),ny=Math.floor(g.scene.height/gap);
  const cell=(x,y)=>Math.round(x/gap)+nx*Math.round(y/gap);
  const start=cell(p.x,Math.max(g.scene.waterline+75,p.y)),end=cell(door.x,door.y);
  const prev=new Int32Array(nx*ny).fill(-1),queue=[start];prev[start]=start;
  const legal=(x,y)=>y*gap>=g.scene.waterline+32&&!g.terrain.contains(x*gap,y*gap,44,0);
  for(let i=0;i<queue.length&&prev[end]<0;i++){
    const here=queue[i],x=here%nx,y=Math.floor(here/nx);
    for(const [tx,ty] of [[x+1,y],[x,y+1],[x,y-1],[x-1,y]]){
      const next=tx+nx*ty;
      if(tx<=0||tx>=nx||ty<=0||ty>=ny||prev[next]>=0||!legal(tx,ty)||!legal((x+tx)/2,(y+ty)/2))continue;
      prev[next]=here;queue.push(next);
    }
  }
  if(prev[end]<0)throw new Error('No route to the first deep door');
  const route=[];
  for(let at=end;at!==start;at=prev[at])route.push({x:at%nx*gap,y:Math.floor(at/nx)*gap});
  route.reverse();route.push(door);
  let i=0,frames=0;
  while(i<route.length&&frames<110*60&&!g.ended){
    const target=route[i],dx=target.x-p.x,dy=target.y-p.y,length=Math.hypot(dx,dy);
    if(length<24){i++;continue;}
    step(1,{x:dx/length,y:dy/length,dash:length>88&&p.dash>21});
    if(frames%10===0)renderer.step(g,10/60);
    frames++;
  }
  return {reached:i===route.length,elapsed:frames/60,depth:p.y-g.scene.waterline,hp:p.hp,food:g.stats.eaten};
}

async function run(){
  const h=await openBrowser({out:process.argv.find(x=>x.startsWith('--out='))?.slice(6),shots:true,entry:'dist/鲸歌梦海-自由探索.html'});
  const {page}=h;
  const isPlaying=()=>page.waitForFunction(()=>__jg2d.screen==='PLAY');
  const activeVideo=name=>page.waitForFunction(key=>{
    const r=__jg2d.renderer,video=r.movies[key];
    return r.activeMovie===key&&video.readyState>=2&&video.currentTime>.33&&video.videoWidth>0;
  },name);
  try{
    await h.load();
    await page.locator('.title-arrival').waitFor({state:'detached'});
    assert.equal(await page.getByRole('button',{name:/继续航程/}).count(),1);
    assert.equal(await page.locator('[data-action="select"],[data-action="map"],#map').count(),0);
    await page.getByRole('button',{name:/继续航程/}).click();await isPlaying();
    await activeVideo('dive');await h.shot('01-角色下水过场');
    await page.waitForFunction(()=>__jg2d.game.diveTimer===0);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>__jg2d.screen),'PLAY');
    await h.shot('02-起始海面');
    await page.keyboard.down('w');await page.keyboard.down('Shift');
    await page.waitForFunction(()=>__jg2d.game.player.airborne);
    await page.keyboard.up('w');await page.keyboard.up('Shift');
    await page.waitForFunction(()=>__jg2d.game.scene.waterline-__jg2d.game.player.y>700);
    await h.shot('03-冲出水面');
    await page.waitForFunction(()=>!__jg2d.game.player.airborne);
    const sea=await page.evaluate(swimToFirstDoor);assert.ok(sea.reached,JSON.stringify(sea));
    await h.shot('04-深处入口');
    await page.keyboard.down('e');await page.waitForFunction(()=>__jg2d.game.transit?.door.kind==='boss');await page.keyboard.up('e');
    await page.waitForFunction(()=>{
      const {game:g,renderer:r}=__jg2d;
      const b=g.boss;
      return !g.transit&&b?.firstArrival&&b.timer>3-b.introLength+.8&&b.timer<3&&r.duelPoses[g.region][2].image.complete;
    });
    await h.shot('05-Boss入场');
    await page.waitForFunction(()=>__jg2d.game.boss?.duel?.step==='aim');
    await h.shot('06-Boss战');
    const defeat=await page.evaluate(()=>{
      const a=__jg2d,g=a.game,p=g.player,b=g.boss,phases=new Set();
      // Controlled distance and health make the phase sequence reproducible.
      for(let i=0;i<160&&!b.down;i++){
        phases.add(b.phase);
        g.place({x:b.x-45,y:b.y});p.hp=p.maxHp;p.dash=100;p.invuln=2;
        b.hidden=0;
        a.step(1,{});a.step(24,{bite:true});
      }
      return {won:b.down,phases:[...phases],melodies:g.melodyCount,remaining:b.hp};
    });
    assert.ok(defeat.won,JSON.stringify(defeat));
    assert.deepEqual(defeat.phases,[1,2,3]);assert.equal(defeat.melodies,0);
    await page.waitForFunction(()=>__jg2d.game.boss.defeatTimer===0);
    await page.evaluate(()=>__jg2d.game.place(__jg2d.game.activePortals[0]));
    await page.keyboard.down('e');await page.waitForFunction(()=>__jg2d.game.transit?.movie);await page.keyboard.up('e');
    await activeVideo('gate');await h.shot('07-海底门过场');
    await page.waitForFunction(()=>__jg2d.game.region===1&&!__jg2d.game.transit);
    await h.shot('08-相邻海域');
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'结束本局'}).click();
    await page.getByRole('button',{name:'返回养成'}).click();
    await page.getByRole('button',{name:'升级咬合'}).click();
    await page.locator('.form-card[data-key="tide"]').click();
    await page.locator('[data-action="equip-form"][data-key="tide"]').click();
    await page.locator('[data-action="close-forms"]').click();
    await page.reload();await page.waitForFunction(()=>__jg2d.ready);
    await page.getByRole('button',{name:/继续航程/}).click();await isPlaying();
    const persistent=await page.evaluate(()=>({
      region:__jg2d.game.region,level:__jg2d.game.progress.levels.bite,
      form:__jg2d.game.player.form,bite:__jg2d.game.player.biteMul,
    }));
    assert.equal(persistent.region,1);assert.equal(persistent.level,1);assert.equal(persistent.form,'tide');assert.ok(persistent.bite>1);
    assert.deepEqual(h.pageErrors,[]);assert.deepEqual(h.consoleErrors,[]);assert.deepEqual(h.failures,[]);
    const report={sea,defeat,persistent};
    fs.writeFileSync(path.join(h.output,'expedition-report.json'),JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify(report));
  }finally{await h.close();}
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});


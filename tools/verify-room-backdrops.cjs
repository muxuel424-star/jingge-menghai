// Capture the shipped renderer at a fixed clock, including its collision scenery and actors.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const {openBrowser,project}=require('./browser.cjs');

const flag=key=>process.argv.find(arg=>arg.startsWith('--'+key+'='))?.slice(key.length+3);
const entry='dist/鲸歌梦海-自由探索.html';
const file=path.resolve(project,flag('entry')??entry);
const out=path.resolve(flag('out')??path.join(project,'artifacts/首领房完整原画'));
const before=flag('before');
async function save(name,url){await fs.writeFile(path.join(out,name),Buffer.from(url.split(',')[1],'base64'));}

async function captureRoom({id,old}){
  const {game:g,renderer:r,meta}=__jg2d;
  g.state='DEEP';g.loadSea(id);g.diveTimer=0;g.transit=null;
  if(!g.enterBoss())throw Error('首领战未开始');
  const room=g.scene,b=g.boss,s=b.duel,cam=r.camera,c=r.c;
  const src=r.chartRooms[id],width=room.width,height=room.height;
  const sourceBytes=await (await fetch(src.currentSrc||src.src)).arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',sourceBytes);
  const sourceSHA256=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  b.timer=5;g.blockHeld=false;
  g.place({x:b.x-150,y:b.y+12});r.step(g,0);
  const draw=()=>r.draw(g,1,'PLAY',meta,{hud:false});
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  function view(x,y,scale=1,dpr=1){
    if(r.dpr!==dpr||r.canvas.width!==960*dpr){
      r.dpr=dpr;r.canvas.width=960*dpr;r.canvas.height=540*dpr;
    }
    Object.assign(cam,{x,y,scale,sx:0,sy:0});draw();
  }
  const image=(surface,type='image/jpeg')=>surface.toDataURL(type,.94);
  // Capture the actor in precisely the same transform used by the main canvas.
  const actorCanvas=canvas(960,540),actorContext=actorCanvas.getContext('2d');
  const original=r.duelActors.draw;
  r.duelActors.draw=function(ctx,...args){
    actorContext.setTransform(ctx.getTransform());original.call(this,actorContext,...args);
    return original.call(this,ctx,...args);
  };
  try{view(b.x-70,b.y);}finally{r.duelActors.draw=original;}
  // Follow with the playable camera limits for the published shot. The actor
  // measurement above uses the same subpixel alignment in both builds.
  view(Math.max(480,Math.min(width-480,b.x-70)),Math.max(270,Math.min(height-270,b.y)));
  const battle=image(r.canvas);
  const data=actorContext.getImageData(0,0,960,540).data;
  let x0=960,x1=-1,y0=540,y1=-1;
  for(let y=0;y<540;y++)for(let x=0;x<960;x++)if(data[4*(y*960+x)+3]>24){
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  if(x1<x0)throw Error('首领未出现在实战机位');
  const actor=[x1-x0+1,y1-y0+1];
  if(old){
    view(width/2,height/2,Math.min(960/width,540/height));
    g.time+=.4;draw();
    return {name:room.name,actor,battle,sourceSHA256,overview:image(r.canvas)};
  }

  if(width!==src.naturalWidth||height!==src.naturalHeight)throw Error('房间与原画尺寸不一致 '+[id,width,height,src.naturalWidth,src.naturalHeight]);
  // A pixel in the source, one world unit and a pixel in this diagnostic overview coincide.
  // Keep the in-game camera viewport; the central crop discards only unused screen space.
  const ref=canvas(width,height),reference=ref.getContext('2d');
  reference.drawImage(src,0,0);
  const expected=reference.getImageData(0,0,width,height).data;
  const drawImage=c.drawImage;
  let primaryDraws=0,sourceMaxError=0,transform=null,alignedForeground=true;
  const stack=[];
  let clipped=false;
  const saveState=c.save,restoreState=c.restore,clip=c.clip;
  c.save=function(){stack.push(clipped);saveState.call(this);};
  c.restore=function(){clipped=stack.pop()??false;restoreState.call(this);};
  c.clip=function(...args){clipped=true;return clip.apply(this,args);};
  c.drawImage=function (...args){
    drawImage.apply(this,args);
    if(args[0]!==src||args.length===9&&(args[1]!==0||args[2]!==0||args[3]!==width||args[4]!==height))return;
    if(this.globalCompositeOperation!=='source-over')return;
    const m=this.getTransform();
    const placement=[m.a,m.b,m.c,m.d,m.e,m.f,...args.slice(1)];
    // Solid silhouettes may cover a swimmer in the same position on the same
    // painting. Their clip changes, but their source and placement must not.
    if(clipped&&transform){alignedForeground&&=placement.every((v,i)=>Math.abs(v-transform[i])<1e-6);return;}
    transform=placement;primaryDraws++;
    const rendered=this.getImageData(0,0,width,height).data;
    for(let i=0;i<rendered.length;i++)sourceMaxError=Math.max(sourceMaxError,Math.abs(rendered[i]-expected[i]));
  };
  try{view(960,540,.5,2);}finally{Object.assign(c,{drawImage,save:saveState,restore:restoreState,clip});}
  const full=canvas(width,height),fullContext=full.getContext('2d');
  fullContext.drawImage(r.canvas,0,0,width,height,0,0,width,height);
  const overview=image(full,'image/png');
  const composed=fullContext.getImageData(0,0,width,height).data;
  // Find a textured piece of scenery that is visible above moving actors and
  // effects. Inspect the delivered frame as well as the isolated backdrop.
  const tw=200,th=110;
  let sample=null;
  for(let top=50;top+th<height;top+=th)for(let left=40;left+tw<width;left+=tw){
    let detail=0,error=0;
    for(let y=top;y<top+th;y+=2)for(let x=left;x<left+tw;x+=2){
      const i=4*(width*y+x);
      for(let k=0;k<3;k++){detail+=Math.abs(expected[i+k]-expected[i+4+k]);error+=Math.abs(expected[i+k]-composed[i+k]);}
    }
    const count=3*tw*th/4;
    detail/=count;error/=count;
    if(detail>4&&(!sample||error<sample.error))sample={left,top,detail,error};
  }
  if(!sample)throw Error('未找到可对照的美术纹理 '+room.name);
  const details=[ref,full].map(surface=>{
    const crop=canvas(tw,th);crop.getContext('2d').drawImage(surface,sample.left,sample.top,tw,th,0,0,tw,th);
    return image(crop,'image/png');
  });
  const corners=[];
  for(const [x,y] of [[480,270],[width-480,270],[480,height-270],[width-480,height-270]]){
    view(x,y);corners.push(image(r.canvas));
  }

  // Leave time for normal movement and two damage-triggered cuts. The health setup
  // shortens each bar to its last hit; input, damage, camera and AI still run normally.
  const steps=[];
  for(let phase=1;phase<=3;phase++){
    const start={x:b.x,y:b.y},playerStart={x:g.player.x,y:g.player.y};
    let moved=0,swum=0;
    for(let f=0;f<120;f++){
      g.player.invuln=10;g.step(1/60,{x:g.player.x<width/2?1:-1});r.step(g,1/60);
      moved=Math.max(moved,Math.hypot(b.x-start.x,b.y-start.y));
      swum=Math.max(swum,Math.hypot(g.player.x-playerStart.x,g.player.y-playerStart.y));
    }
    steps.push({phase:b.phase,bossMovement:+moved.toFixed(1),playerMovement:+swum.toFixed(1)});
    if(g.scene!==room||b.phase!==phase)throw Error('首领阶段或地图异常 '+b.key+' '+phase);
    if(phase===3)break;
    b.hp=b.segmentHp*(3-phase)+1;b.stun=2;b.invuln=0;g.hitstop=g.mealSlow=0;
    g.place(b);Object.assign(g.player,{angle:0,biteTimer:0,biteWindow:0});g.player.hitIds.clear();
    for(let f=0;f<50&&b.phase===phase;f++)g.step(1/60,{bite:true});
    if(b.phase!==phase+1)throw Error('首领未被咬入下一阶段 '+JSON.stringify({key:b.key,phase,hp:b.hp,stun:b.stun,step:s.step,travel:!!s.travel,p:[g.player.x,g.player.y],b:[b.x,b.y],inside:g.terrain.contains(b.x,b.y,0)}));
    for(let f=0;f<600;f++){
      g.player.invuln=10;g.step(1/60,{});r.step(g,1/60);
      if(s.phase===phase+1&&!s.travel&&!s.waiting&&s.score?.phaseLeft<=0)break;
    }
  }
  const boundaries=[[width/2,-1],[width/2,height+1],[-1,height/2],[width+1,height/2]]
    .map(([x,y])=>g.terrain.contains(x,y,g.player.r,g.player.tier));
  return {name:room.name,width,height,actor,battle,overview,corners,details,steps,boundaries,sourceSHA256,
    sourceMaxError,primaryDraws,transform,alignedForeground,sample};
}

async function open(page,file){
  await page.goto(pathToFileURL(file).href);
  await page.waitForFunction(()=>window.__jg2d?.ready,null,{polling:100,timeout:60000});
  await page.evaluate(()=>__jg2d.action('begin'));
}

async function sheet(page,rows,cellW,cellH){
  return page.evaluate(async({rows,cellW,cellH})=>{
    const pad=12,header=32,canvas=document.createElement('canvas');
    canvas.width=rows[0].length*(cellW+pad)+pad;
    canvas.height=rows.length*(cellH+header+pad)+pad;
    const c=canvas.getContext('2d');c.fillStyle='#15232a';c.fillRect(0,0,canvas.width,canvas.height);
    c.font='18px "Microsoft YaHei", sans-serif';c.fillStyle='#f0f0eb';
    for(const [j,row] of rows.entries())for(const [i,{label,src}] of row.entries()){
      const image=new Image();image.src=src;await image.decode();
      const x=pad+i*(cellW+pad),y=pad+j*(header+cellH+pad);
      const scale=Math.min(cellW/image.width,cellH/image.height);
      c.fillText(label,x,y+22);
      c.drawImage(image,x+(cellW-image.width*scale)/2,y+header+(cellH-image.height*scale)/2,image.width*scale,image.height*scale);
    }
    return canvas.toDataURL('image/jpeg',.94);
  },{rows,cellW,cellH});
}

async function run(){
  await fs.mkdir(out,{recursive:true});
  const app=await openBrowser({entry,viewport:{width:960,height:540}});
  const {page}=app;
  try{
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    const previous=[];
    if(before){
      await open(page,path.resolve(before));
      for(let id=0;id<5;id++)previous.push(await page.evaluate(captureRoom,{id,old:true}));
    }
    await open(page,file);
    const rows=[],edges=[],sizes=[],detailRows=[],rooms=[];
    for(let id=0;id<5;id++){
      const {overview,battle,corners,details,...metrics}=await page.evaluate(captureRoom,{id,old:false});
      const {name,width,height,actor}=metrics;
      const art=await fs.readFile(path.join(project,'assets/side/sea-charts/room-'+id+'.avif'));
      assert.equal(metrics.sourceSHA256,createHash('sha256').update(art).digest('hex'),name+' 应使用项目原画文件');
      assert.equal(metrics.primaryDraws,1,name+' 应绘制一张完整底图');
      assert.equal(metrics.sourceMaxError,0,name+' 底图与原画解码像素应完全相同');
      assert.ok(metrics.alignedForeground,name+' 前景遮挡与原画应重合');
      assert.ok(metrics.sample.error<=3,name+' 实机可见美术细节应与原图一致');
      assert.ok(metrics.boundaries.every(Boolean),name+' 四侧应阻止通行');
      assert.ok(metrics.steps.some(s=>s.playerMovement>25),name+' 场内可以游动');
      if(previous[id]){
        assert.equal(metrics.sourceSHA256,previous[id].sourceSHA256,name+' 原画字节保持一致');
        assert.deepEqual(actor,previous[id].actor,name+' 标准镜头的首领尺寸');
      }
      await save(name+'-全景.png',overview);
      rooms.push({...metrics,previousActor:previous[id]?.actor});
      const label=name+' · '+width+' × '+height;
      const row=[{label,src:overview},{label:'正常游玩镜头',src:battle}];
      if(previous[id])row.unshift({label:name+' · 改动前全景',src:previous[id].overview});
      rows.push(row);
      detailRows.push([{label:name+' · 原图',src:details[0]},{label:'实机 1:1',src:details[1]}]);
      edges.push(corners.map((src,i)=>({label:name+' · '+['左上','右上','左下','右下'][i],src})));
      if(previous[id])sizes.push([{label:name+' · 改动前',src:previous[id].battle},{label:'当前 · 首领 '+actor.join(' × ')+' px',src:battle}]);
      console.log(name, width,height,'source pixel error',metrics.sourceMaxError,'actor',actor,'phases',metrics.steps);
    }
    await save('五房全景与实战.jpg',await sheet(page,rows,520,293));
    await save('五房四角实机.jpg',await sheet(page,edges,420,236));
    await save('原画与实机细节.jpg',await sheet(page,detailRows,200,110));
    if(sizes.length)await save('同机位角色比例.jpg',await sheet(page,sizes,480,270));
    const hash=createHash('sha256').update(await fs.readFile(file)).digest('hex');
    await fs.writeFile(path.join(out,'实机校验.json'),JSON.stringify({htmlSHA256:hash,rooms},null,2)+'\n');
    assert.deepEqual(app.pageErrors,[]);assert.deepEqual(app.consoleErrors,[]);
  }finally{await app.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

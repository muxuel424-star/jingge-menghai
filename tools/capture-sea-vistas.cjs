// Export scenes from the shipping offline game, using its actual actors, lighting and terrain.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {once} = require('node:events');
const {spawn} = require('node:child_process');
const {openBrowser,project} = require('./browser.cjs');

const argument = name => process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(name.length+3);
const entry = argument('entry') || 'dist/鲸歌梦海-自由探索.html';
const output = path.resolve(project,argument('out') || 'artifacts/五海与首领房设计图册');
const fps = 24, names = ['五海探索近景.jpg','五海探索细节.mp4'];
const bytes = url => Buffer.from(url.slice(url.indexOf(',')+1),'base64');

// Select a second, differently submerged site with a real foreground sprite in each sea.
const secondSites = [
  {kind:'reef',near:[14125,3501]}, {kind:'rigging',near:[5738,7830]}, {kind:'village',near:[18620,2562]},
  {kind:'gantry',near:[9606,3878]}, {kind:'mooring',near:[8477,4198]},
];

function setUpShot({id,main,second,cut}){
  const {game:g,renderer:r,meta} = window.__jg2d;
  g.state='DEEP';g.loadSea(id);g.transit=null;g.diveTimer=0;
  const scene=g.scene,p=g.player;
  r.step(g,0);
  r.draw(g,1,'PLAY',meta,{hud:false});
  let shot={name:main.name,x:main.view.x,y:main.view.y,dir:main.approach.dir,swimmer:main.approach};
  if(cut){
    const pieces=[...r.habitats.dressing.plans.get(scene).values()].flat();
    const candidates=pieces.filter(piece=>piece.primary&&piece.landmarkId?.includes('-'+second.kind+'-'))
      .map(piece=>({...piece,cx:piece.x,cy:piece.y-piece.h*.41}))
      .filter(piece=>!g.terrain.contains(piece.cx,piece.cy,p.r,2));
    assertSite(candidates.length, '找不到可游近的第二景 '+scene.name);
    const distance=o=>Math.hypot(o.cx-second.near[0],o.cy-second.near[1]);
    candidates.sort((a,b)=>distance(a)-distance(b));
    const piece=candidates[0], landmark=scene.chartLandmarks.find(s=>s.id===piece.landmarkId);
    shot={name:landmark.name,x:piece.cx,y:piece.cy,dir:1,
      swimmer:{x:piece.cx-145,y:piece.cy-30}};
  }
  g.place(shot.swimmer);
  Object.assign(p,{dir:shot.dir,angle:shot.dir<0?Math.PI:0});
  for(let f=0;f<12;f++){g.step(1/60,{});r.step(g,1/60);}
  assertSite(Math.hypot(p.x-shot.x,p.y-shot.y)<415,'取景处无法容纳角色 '+scene.name);
  window.__seaCapture={...shot,id,cut,frame:0};
  return {sea:scene.name,name:shot.name,depth:Math.round((shot.y-scene.waterline)/10)};
  function assertSite(ok,message){if(!ok)throw Error(message);}
}

function captureFrames({count,countDown}){
  const {game:g,renderer:r,meta}=window.__jg2d;
  const shot=window.__seaCapture,out=[];
  for(let n=0;n<count;n++){
    const f=shot.frame++,u=f/(countDown-1);
    // The camera tracks a small distance at normal game scale. The swimmer and
    // wildlife advance at the game's fixed step; the last sea uses its own sonar.
    for(let j=0;j<5;j++){
      const dt=1/120;
      g.step(dt,{x:f<6?shot.dir*.42:0,sing:shot.id===4&&f===12});
      r.step(g,dt);
    }
    const drift=shot.dir*29*Math.sin((u-.5)*Math.PI);
    Object.assign(r.camera,{x:shot.x+drift,y:shot.y-5*Math.sin(u*Math.PI),scale:1,sx:0,sy:0});
    r.draw(g,1,'PLAY',meta,{hud:false});
    out.push(r.canvas.toDataURL('image/jpeg',.97));
  }
  return out;
}

async function contactSheet(rows){
  const w=720,h=405,pad=18,head=43;
  const canvas=document.createElement('canvas');
  canvas.width=2*w+3*pad;canvas.height=rows.length*(h+head+pad)+pad;
  const c=canvas.getContext('2d');
  c.fillStyle='#142932';c.fillRect(0,0,canvas.width,canvas.height);
  c.imageSmoothingQuality='high';
  for(let j=0;j<rows.length;j++)for(let i=0;i<2;i++){
    const {meta,frame}=rows[j][i],image=new Image();
    image.src=frame;await image.decode();
    const x=pad+i*(pad+w),y=pad+j*(h+head+pad);
    c.fillStyle='#e3f1ec';c.font='19px "Microsoft YaHei",sans-serif';c.textAlign='left';
    c.fillText(i?meta.name:meta.sea+' · '+meta.name,x,y+27);
    c.fillStyle='#a3c4c8';c.font='16px "Microsoft YaHei",sans-serif';c.textAlign='right';
    c.fillText(meta.depth+' 米',x+w,y+27);
    c.drawImage(image,x,y+head,w,h);
  }
  return canvas.toDataURL('image/jpeg',.94);
}

async function run(){
  const {OPEN_SEAS}=await import('../src/data/expedition.js');
  const {planSeaVistas}=await import('../src/render/sea-vistas.js');
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'jingge-sea-tour-'));
  const movie=path.join(temp,'tour.mp4');
  const ff=spawn('ffmpeg',['-loglevel','error','-f','image2pipe','-framerate',String(fps),
    '-vcodec','mjpeg','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-threads','3',
    '-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',movie],{stdio:['pipe','ignore','inherit']});
  const encoding=once(ff,'close');
  let app;
  try{
    app=await openBrowser({entry,viewport:{width:960,height:540}});
    await app.page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await app.load();await app.page.evaluate(()=>__jg2d.action('begin'));
    const rows=[];
    for(let id=0;id<5;id++){
      const main=planSeaVistas(OPEN_SEAS[id]),row=[];
      for(let cut=0;cut<2;cut++){
        const meta=await app.page.evaluate(setUpShot,{id,main,cut,second:secondSites[id]});
        const countDown=cut?40:56;
        for(let start=0;start<countDown;start+=4){
          const frames=await app.page.evaluate(captureFrames,{count:4,countDown});
          if(start===Math.floor(countDown*.61/4)*4)row.push({meta,frame:frames[1]});
          for(const frame of frames)if(!ff.stdin.write(bytes(frame)))await once(ff.stdin,'drain');
        }
      }
      rows.push(row);
      console.log(row.map(({meta:{name,depth}})=>name+' ('+depth+'m)').join(' / '));
    }
    ff.stdin.end();const [exit]=await encoding;assert.equal(exit,0);
    assert.deepEqual(app.pageErrors,[]);assert.deepEqual(app.consoleErrors,[]);
    const sheet=bytes(await app.page.evaluate(contactSheet,rows));
    await fs.mkdir(output,{recursive:true});
    await fs.writeFile(path.join(output,names[0]),sheet);
    await fs.copyFile(movie,path.join(output,names[1]));
  }finally{
    if(ff.exitCode===null){ff.stdin.destroy();ff.kill();await encoding.catch(()=>{});}
    await app?.close();
    await fs.rm(movie,{force:true});await fs.rmdir(temp);
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});

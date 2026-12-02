// Captures the shipped renderer in four camera positions, then records a
// representative attack, an actual phase cut and the trip into the next court.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {openBrowser,project}=require('./browser.cjs');

async function run(){
  const out=path.resolve(process.argv[2]??path.join(project,'artifacts/v3.1验收/首领房'));
  await fs.mkdir(out,{recursive:true});
  const entry='dist/鲸歌梦海-自由探索.html',app=await openBrowser({entry,viewport:{width:1280,height:720}});
  const page=app.page;
  try{
    // Advance game and renderer from one fixed clock for reproducible pans.
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(app.base+'/'+entry);
    await page.waitForFunction(()=>window.__jg2d?.ready,null,{polling:100});
    await page.evaluate(()=>__jg2d.action('begin'));
    for(let id=0;id<5;id++){
      const data=await page.evaluate(async id=>{
        const {game:g,renderer:r,meta}=__jg2d;
        g.state='DEEP';g.loadSea(id);g.diveTimer=0;g.transit=null;
        if(!g.enterBoss())throw Error('encounter failed to start');
        const b=g.boss,s=b.duel,p=g.player,cam=r.camera;
        b.timer=5;g.blockHeld=false;
        const [first,next,last]=g.scene.duelZones;
        const center=z=>({x:z.x+z.w/2,y:z.y+z.h/2});
        const a=center(first),d=center(last),pass=next.approach[0];
        const locations=[a,{x:a.x+400,y:a.y-84},pass,d];
        const draw=()=>r.draw(g,1,'PLAY',meta,{hud:false});
        r.step(g,0);
        const frames=[],edgeDeltas=[];
        for(const point of locations){
          Object.assign(cam,{...point,scale:1,sx:0,sy:0});
          draw();g.time+=.36;
          const paint=r.c.drawImage;
          let edgePixels;
          if(point===locations[1]||point===pass){
            // Inspect the composited plate immediately before opaque fixtures,
            // ropes and HUD are painted. These correctly have sharp silhouettes.
            r.c.drawImage=function(...args){
              paint.apply(this,args);
              if(args.length!==5||!(args[0] instanceof HTMLCanvasElement)||args[3]!==first.w||args[4]!==first.h)return;
              const m=this.getTransform(),x=Math.round((args[1]+args[3])*m.a+m.e);
              if(x>2&&x<r.canvas.width-2)edgePixels=this.getImageData(x-1,0,2,r.canvas.height).data;
            };
          }
          try{draw();}finally{r.c.drawImage=paint;}
          if(edgePixels){
            const deltas=[];
            for(let y=0;y<r.canvas.height;y+=3){
              const off=y*8;
              deltas.push(Math.max(...[0,1,2].map(k=>Math.abs(edgePixels[off+k]-edgePixels[off+k+4]))));
            }
            deltas.sort((a,b)=>a-b);edgeDeltas.push(deltas[Math.floor(.5*deltas.length)]);
          }
          frames.push(r.canvas.toDataURL('image/jpeg',.9).split(',')[1]);
        }
        const sheet=window.roomSheet??=document.createElement('canvas'),w=320,h=180,row=h+40;
        if(!id){sheet.width=5*w;sheet.height=row*5;}
        const c=sheet.getContext('2d'),y=id*row;
        c.fillStyle='#10242d';c.fillRect(0,y,sheet.width,row);c.fillStyle='#eff5ef';c.font='16px sans-serif';
        [g.scene.name+' · 原画','首战中央','横移 400','两场之间','终场中央'].forEach((t,i)=>c.fillText(t,w*i+9,y+26));
        c.drawImage(r.chartRooms[id],0,y+40,w,h);
        for(const [i,img] of frames.entries()){
          const f=new Image();f.src='data:image/jpeg;base64,'+img;await f.decode();c.drawImage(f,w*(i+1),y+40,w,h);
        }
        // Record the formal canvas output at 20 fps. Streaming a fixed-size
        // copy keeps all five clips portable regardless of the tester's DPR.
        g.place({x:b.x-148,y:b.y+26});cam.reset(p);
        const surface=document.createElement('canvas');surface.width=960;surface.height=540;
        const gc=surface.getContext('2d'),stream=surface.captureStream(20);
        const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1450000});
        const chunks=[],done=new Promise(resolve=>{recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}));});
        recorder.ondataavailable=e=>chunks.push(e.data);recorder.start();
        const observed=new Set();let completed=0;
        for(let f=0;f<300;f++){
          if(f===45){b.hp=.65*b.maxHp;b.phase=2;}
          for(let i=0;i<3;i++){
            p.invuln=1;
            if(s.travel)g.place({x:b.x-78,y:b.y+8});
            g.step(1/60,{});r.step(g,1/60);
          }
          if(s.score?.phaseLeft>0)observed.add('cut');
          if(s.travel)observed.add('travel');
          if(s.zoneIndex===1){observed.add('arrival');completed++;}
          draw();gc.drawImage(r.canvas,0,0,960,540);
          await new Promise(resolve=>setTimeout(resolve,50));
          if(completed>=12)break;
        }
        recorder.stop();const blob=await done;stream.getTracks().forEach(t=>t.stop());
        const video=await new Promise(resolve=>{
          const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.readAsDataURL(blob);
        });
        return {frames,video,observed:[...observed],edgeDeltas,name:g.scene.name};
      },id);
      assert.deepEqual(data.observed,['cut','travel','arrival']);
      assert.ok(data.edgeDeltas.length&&data.edgeDeltas.every(delta=>delta<=4),JSON.stringify(data.edgeDeltas));
      for(const [i,frame] of data.frames.entries())await fs.writeFile(path.join(out,data.name+'-'+(i+1)+'.jpg'),Buffer.from(frame,'base64'));
      await fs.writeFile(path.join(out,data.name+'-换场.webm'),Buffer.from(data.video,'base64'));
      console.log(data.name+' · 4 cameras, transition and arrival; edge deltas '+data.edgeDeltas);
    }
    const sheet=await page.evaluate(()=>roomSheet.toDataURL('image/jpeg',.91).split(',')[1]);
    await fs.writeFile(path.join(out,'五房原画与四机位.jpg'),Buffer.from(sheet,'base64'));
    assert.deepEqual(app.pageErrors,[]);assert.deepEqual(app.consoleErrors,[]);
  }finally{await app.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});

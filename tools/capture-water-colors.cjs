const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {spawnSync}=require('node:child_process');
const {openBrowser,project}=require('./browser.cjs');

const option=key=>process.argv.find(arg=>arg.startsWith('--'+key+'='))?.slice(key.length+3);
const entry=path.resolve(project,option('entry')??'dist/鲸歌梦海-自由探索.html');
const out=path.resolve(project,option('out')??'artifacts/v3.1验收/五海水色');
const update=process.argv.includes('--update-previews');
const difference=(a,b)=>Math.min(Math.abs(a-b),360-Math.abs(a-b));
const bytes=url=>Buffer.from(url.slice(url.indexOf(',')+1),'base64');

async function sample(id){
  const {game:g,renderer:r,meta}=window.__jg2d;
  document.querySelector('.sea-mark[data-sea="'+id+'"]').click();
  const card=document.querySelector('.voyage-card .sea-thumb');await card.decode();
  g.progress.checkpoint=id;g.start();
  r.clock=0;
  // Leave the player at the normal spawn. Let wildlife, light, tide and the
  // camera actually advance. No teleport or palette-only background capture.
  for(let i=0;i<600;i++){g.step(1/60,{});r.step(g,1/60);}
  r.draw(g,1,'PLAY',meta);
  const frame=r.canvas.toDataURL('image/jpeg',.91);
  const thumb=document.createElement('canvas');
  thumb.width=thumb.height=64;
  const ctx=thumb.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';ctx.drawImage(r.canvas,0,0,64,64);
  const data=ctx.getImageData(0,0,64,64).data, rgb=[0,0,0], luminance=Array(16).fill(0);
  let hueX=0,hueY=0;
  function hue(r,g,b){
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
    return d===0?0:((hi===r?(g-b)/d:hi===g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
  }
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2],chroma=Math.max(r,g,b)-Math.min(r,g,b);
    const h=hue(r,g,b)*Math.PI/180;
    hueX+=chroma*Math.cos(h);hueY+=chroma*Math.sin(h);
    rgb[0]+=r;rgb[1]+=g;rgb[2]+=b;
    luminance[Math.min(15,Math.floor((r*.2126+g*.7152+b*.0722)/16))]++;
  }
  const circularHue=(Math.atan2(hueY,hueX)*180/Math.PI+360)%360, meanHue=hue(...rgb);
  const tiny=thumb.toDataURL();
  r.draw(g,1,'PLAY',meta,{hud:false});
  thumb.width=480;thumb.height=270;
  ctx.imageSmoothingQuality='high';ctx.drawImage(r.canvas,0,0,480,270);
  const preview=thumb.toDataURL('image/webp',.87);
  const live=ctx.getImageData(0,0,480,270).data;
  ctx.drawImage(card,0,0,480,270);const home=ctx.getImageData(0,0,480,270).data;
  let error=0;for(let i=0;i<live.length;i++)if(i%4!==3)error+=Math.abs(live[i]-home[i]);
  return {id,name:g.scene.name,frame,tiny,preview,cardMeanPixelError:error/(3*480*270),
    meanHue,circularHue,luminance,metres:Math.round((g.player.y-g.scene.waterline)/10)};
}

async function montage(rows){
  const canvas=document.createElement('canvas');canvas.width=1320;canvas.height=672;
  const c=canvas.getContext('2d');c.fillStyle='#112532';c.fillRect(0,0,canvas.width,canvas.height);
  c.font='bold 28px "Microsoft YaHei",sans-serif';c.fillStyle='#edf5ed';
  c.fillText('五片海域 · 开局第 10 秒',24,40);
  const image=src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src;});
  for(const [n,row] of rows.entries()){
    const x=24+n%3*432,y=64+Math.floor(n/3)*300;
    c.drawImage(await image(row.frame),x,y,412,232);
    c.fillStyle='#eef6f4';c.font='bold 18px "Microsoft YaHei",sans-serif';c.fillText(row.name,x,y+260);
    c.fillStyle='#b0c5ca';c.font='14px "Microsoft YaHei",sans-serif';c.fillText(row.metres+' 米   ·   均值色相 '+row.meanHue.toFixed(1)+'°',x,y+283);
    c.drawImage(await image(row.tiny),x+348,y+236,64,64);
  }
  return canvas.toDataURL('image/jpeg',.94);
}

async function main(){
  fs.mkdirSync(out,{recursive:true});
  const app=await openBrowser({entry:'dist/鲸歌梦海-自由探索.html',viewport:{width:1280,height:720}});
  const rows=[];
  try{
    // Only the disposable browser context is cleared between new games.
    await app.page.addInitScript(()=>localStorage.clear());
    for(let id=0;id<5;id++){
      await app.page.goto(pathToFileURL(entry).href);await app.page.waitForFunction(()=>window.__jg2d?.ready);
      const row=await app.page.evaluate(sample,id);
      fs.writeFileSync(path.join(out,row.name+'.jpg'),bytes(row.frame));rows.push(row);
    }
    fs.writeFileSync(path.join(out,'五海开局十秒.jpg'),bytes(await app.page.evaluate(montage,rows)));
    assert.deepEqual(app.pageErrors,[]);
  }finally{await app.close();}
  let minHue=180,minCircular=180;
  for(let i=0;i<5;i++)for(let j=0;j<i;j++){
    minHue=Math.min(minHue,difference(rows[i].meanHue,rows[j].meanHue));
    minCircular=Math.min(minCircular,difference(rows[i].circularHue,rows[j].circularHue));
  }
  const measures=rows.map(({name,metres,meanHue,circularHue,luminance,cardMeanPixelError})=>({name,metres,meanHue,circularHue,luminance,cardMeanPixelError}));
  fs.writeFileSync(path.join(out,'水色测量.json'),JSON.stringify({size:64,seconds:10,minHue,minCircular,measures},null,2)+'\n');
  console.log(measures.map(r=>r.name+' '+r.meanHue.toFixed(1)+'° / '+r.circularHue.toFixed(1)+'°').join('\n'));
  console.log('Minimum distance',minHue.toFixed(1),minCircular.toFixed(1));
  assert.ok(minHue>=20&&minCircular>=20,'full-frame thumbnail hue separation must be at least 20 degrees');
  if(!update)for(const row of rows)assert.ok(row.cardMeanPixelError<11,row.name+' home preview does not match actual play');
  if(update){
    for(const row of rows)fs.writeFileSync(path.join(project,'assets/side/v3','sea-preview-'+row.id+'.webp'),bytes(row.preview));
    const result=spawnSync('python',['-c',[
      'from pathlib import Path','from PIL import Image','import sys','base=Path(sys.argv[1])',
      'for i in range(5):',' p=base/f"sea-preview-{i}.webp"',' Image.open(p).save(base/"packed"/(p.stem+".avif"),quality=61,speed=7,max_threads=2)'
    ].join('\n'),path.join(project,'assets/side/v3')],{stdio:'inherit'});
    assert.equal(result.status,0,'encoding offline thumbnails');
  }
}
main().catch(e=>{console.error(e);process.exitCode=1;});

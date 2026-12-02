const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {openBrowser}=require('./browser.cjs');

async function run(){
  const out=process.argv.find(a=>a.startsWith('--out='))?.slice(6);
  const h=await openBrowser({out,shots:true,entry:'dist/鲸歌梦海-生态版.html'});
  try{
    await h.context.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await h.load();
    const summary=await h.page.evaluate(()=>{
      const a=__jg2d,g=a.game;
      a.action('orders');a.action('accept');a.action('begin');
      // The complete campaign is validated by full-run.mjs. For this focused
      // route, start from the actual deep entrance and use only swim inputs.
      g.transition('DEEP');
      const p=g.player, site=g.scene.habitats[0], cell=54, margin=p.r+9;
      const cols=Math.ceil(g.scene.width/cell), rows=Math.ceil(g.scene.height/cell);
      const tile=(x,y)=>Math.round(x/cell)+cols*Math.round(y/cell);
      const start=tile(p.x,p.y),goal=tile(site.x,site.y);
      const prev=new Int32Array(cols*rows).fill(-1),queue=[start];prev[start]=start;
      for(let i=0;i<queue.length&&prev[goal]===-1;i++){
        const here=queue[i],x=here%cols,y=Math.floor(here/cols);
        for(const [nx,ny] of [[x+1,y],[x,y+1],[x-1,y],[x,y-1]]){
          const next=ny*cols+nx;
          if(nx<0||nx>=cols||ny<0||ny>=rows||prev[next]>=0
              ||g.terrain.contains(nx*cell,ny*cell,margin,p.tier))continue;
          prev[next]=here;queue.push(next);
        }
      }
      if(prev[goal]===-1)throw Error('No course to '+site.name);
      const polyline=[];
      for(let i=goal;i!==start;i=prev[i])polyline.push([i%cols*cell,Math.floor(i/cols)*cell]);
      polyline.reverse();
      let i=0,n=0;
      for(;i<polyline.length&&n<120*60&&g.state==='DEEP';n++){
        const [x,y]=polyline[i],dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
        if(d<28)i++;
        a.step(1,{x:dx/(d||1),y:dy/(d||1)});
        a.renderer.step(g,1/60);
      }
      const ctx=a.renderer.c,names=new Set(g.habitat.units.map(f=>f.spec.name));
      const wildlifeLabels=[];
      const fillText=ctx.fillText,strokeText=ctx.strokeText;
      ctx.fillText=function(label,...args){
        if(names.has(label))wildlifeLabels.push(label);
        fillText.call(this,label,...args);
      };
      ctx.strokeText=function(label,...args){
        if(names.has(label))wildlifeLabels.push(label);
        strokeText.call(this,label,...args);
      };
      try{a.renderer.draw(g,1,a.screen,a.meta);}
      finally{ctx.fillText=fillText;ctx.strokeText=strokeText;}
      const {wildlife,flora,structures}=a.renderer.habitats.art;
      return {reached:i===polyline.length,time:n/60,depth:p.y,habitat:site.name,state:g.state,
        plants:g.scene.solids.length,near:g.habitat.active.length,wildlifeLabels,
        art:{wildlife:wildlife.size,flora:flora.size,structures:structures.size}};
    });
    assert.ok(summary.reached,JSON.stringify(summary));
    assert.deepEqual(summary.wildlifeLabels,[]);
    assert.deepEqual(summary.art,{wildlife:30,flora:6,structures:6});
    await h.shot('01-真实游入珊瑚花园');
    await h.page.evaluate(()=>__jg2d.action('map'));await h.shot('02-翡翠浅湾海图');
    for(const [level,site] of [[1,1],[2,2],[3,1],[4,3],[5,3]]){
      const label=await h.page.evaluate(({level,site})=>{
        const a=__jg2d,g=a.game;
        g.start(level).begin();g.transition('DEEP');
        const s=g.scene.habitats[site];
        // These scenes are visual fixtures beyond the route gates. The magma
        // loop must already be solved before positioning past its checkpoint.
        if(g.scene.loop)g.conditions.still3s=true;
        Object.assign(g.player,g.terrain.resolve({x:s.x,y:s.y},g.player.r,2));
        g.player.invuln=99;g.player.tier=2;
        for(let i=0;i<210;i++){a.step(1,{});a.renderer.step(g,1/60);}
        g.player.invuln=0;
        a.renderer.camera.ready=false;a.renderer.step(g,1/60);
        a.renderer.draw(g,1,'PLAY',a.meta);
        if(Math.abs(g.player.x-s.x)>650)throw Error('Camera fixture missed '+s.name);
        return s.name;
      },{level,site});
      await h.shot('栖息地-'+level+'-'+label);
    }
    assert.deepEqual(h.pageErrors,[]);assert.deepEqual(h.consoleErrors,[]);assert.deepEqual(h.failures,[]);
    fs.writeFileSync(path.join(h.output,'route-report.json'),JSON.stringify(summary,null,2)+'\n');
    console.log(JSON.stringify(summary));
  }finally{await h.close();}
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});

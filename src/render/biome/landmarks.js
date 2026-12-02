const tau=Math.PI*2;
function symbol(c,id,time){
  c.lineWidth=2.8;c.lineJoin='round';c.beginPath();
  if(id===0){
    for(let i=0;i<8;i++){const a=time*.37+i*tau/8;c.moveTo(0,0);c.quadraticCurveTo(Math.cos(a+.3)*15,Math.sin(a+.3)*15,Math.cos(a)*28,Math.sin(a)*28);}
    c.stroke();c.beginPath();c.arc(0,0,21,0,tau);
  }else if(id===1){
    c.moveTo(-22,13);c.quadraticCurveTo(-12,5,-13,-13);c.quadraticCurveTo(0,-32,13,-13);c.quadraticCurveTo(12,4,22,13);c.closePath();c.fill();c.stroke();c.beginPath();c.arc(0,16,4,0,tau);
  }else if(id===2){
    c.moveTo(0,-30);c.lineTo(14,-5);c.lineTo(8,23);c.lineTo(-9,28);c.lineTo(-16,-5);c.closePath();c.fill();c.stroke();c.beginPath();c.moveTo(0,-30);c.lineTo(-3,2);c.lineTo(8,23);
  }else if(id===3){
    c.rect(-7,9,14,17);c.moveTo(-24,0);c.arc(0,0,24,Math.PI,tau*1.5);c.moveTo(-19,0);c.lineTo(19,0);c.moveTo(0,-19);c.lineTo(0,19);
  }else{
    for(let i=-2;i<=2;i++){c.moveTo(i*10,15);c.quadraticCurveTo(i*11-12,-4,i*10-5,-17-Math.cos(i)*8);}
  }
  c.stroke();
}
export function drawBiomeLandmarks(c,g,cam,time){
  const b=g.biome;if(!b||!g.scene.openWater)return;
  const tint=b.contract.hudTint;
  c.save();c.strokeStyle=tint;c.fillStyle=tint+'70';
  const lesson=g.tutorial;
  if(lesson&&cam.visible(lesson.mark.x,lesson.mark.y,170)){
    const {x,y}=lesson.mark,bob=Math.sin(time*3)*3;
    c.save();c.translate(x,y+bob);c.strokeStyle=lesson.stage===2?'#ffd66b':'#9ff5e6';c.fillStyle='#164a50';
    c.lineWidth=2;c.beginPath();c.ellipse(0,0,18+Math.sin(time*4)*2,12,0,0,tau);c.stroke();
    c.beginPath();c.moveTo(0,-14);c.lineTo(0,-44);c.lineTo(17,-39);c.lineTo(0,-32);c.fill();c.stroke();
    c.font='bold 16px "Microsoft YaHei",sans-serif';c.textAlign='center';c.lineWidth=4;
    c.strokeStyle='#193140';c.fillStyle=lesson.stage===2?'#ffdf80':'#eefff5';c.strokeText(lesson.title,0,-54);c.fillText(lesson.title,0,-54);c.restore();
  }
  // The resident itself is drawn by HabitatView, including hit flash and its HP bar.
  const whale=b.migrant;
  if(whale&&!whale.dead&&!whale.frenzyMeal&&b.current>0&&cam.visible(whale.x,whale.y,whale.r*4.2)){
    c.save();c.translate(whale.x,whale.y);c.scale(whale.dir,1);
    const r=whale.r;
    c.strokeStyle='#a8e2ee';c.lineWidth=2;
    for(let i=0;i<5;i++){
      const u=(time*.52+i*.2)%1,x=-r*(1.25+2.45*u),y=(-.45+.21*i)*r;
      c.globalAlpha=Math.sin(u*Math.PI)*.46;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x-r*.35,y+(i-2)*4,x-r*.65,y+(i-2)*9);c.stroke();
    }
    c.restore();
  }
  const first=b.landmarks[0];if(cam.visible(first.x,first.y,50)){
    c.save();c.translate(first.x,first.y+30);c.globalAlpha=.65;symbol(c,g.region,time);c.restore();
  }
  for(const d of b.devices){
    if(!cam.visible(d.x,d.y,180))continue;
    c.save();c.translate(d.x,d.y-76);
    const wave=g.region===2?1-((g.time+d.beat)/.84+.5)%1:Math.sin(time*2)*.5+.5;
    c.beginPath();c.ellipse(0,0,32+12*wave,29+11*wave,0,0,tau);c.globalAlpha=.5;c.stroke();c.globalAlpha=1;symbol(c,g.region,time+(d.wheel??0)*2);
    if(Math.hypot(g.player.x-d.x,g.player.y-d.y)<155){
      c.font='bold 16px "Microsoft YaHei",sans-serif';c.textAlign='center';c.lineWidth=4;c.strokeStyle='#132733';c.fillStyle=tint;
      const txt=d.coolUntil>g.time?'已共鸣':b.contract.interact.name+(c.canvas.hudViewport?.touch?' · 点按':g.region===0?' · '+Math.floor(d.wheel)+'/3 圈':g.region===2?' · 合拍咬击':' · 咬击');
      c.strokeText(txt,0,-46);c.fillText(txt,0,-46);
    }c.restore();
  }
  for(const [k,route] of b.passages.entries())for(const entry of [route.from,route.to]){
    if(!b.stored.opened[k]||!cam.visible(entry.x,entry.y,145))continue;
    c.save();c.translate(entry.x,entry.y);c.rotate(-.3);c.lineWidth=3;c.beginPath();
    for(let i=0;i<3;i++){const size=38+((i/3+time*.22)%1)*53;c.moveTo(size,0);c.ellipse(0,0,size,size*.64,0,0,tau);}
    c.stroke();c.restore();
    if(entry===b.passage){c.fillStyle='#fff8ce';c.font='bold 16px sans-serif';c.textAlign='center';c.fillText(c.canvas.hudViewport?.touch?'点按 · 穿过暗渠':'E · 穿过暗渠',entry.x,entry.y-75);}
  }
  c.restore();
}

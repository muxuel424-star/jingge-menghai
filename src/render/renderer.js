import {drawPearlDrop,deathWash} from './voyage-log.js';
import faceInlaysURL from '../../assets/side/sea-charts/face-inlays.avif';
import doorsURL from '../../assets/side/sea-charts/doors.avif';
import { VIEW } from '../data/render.js';
import { biomeOverlay } from './biome/fx.js';
import { drawBiomeLandmarks } from './biome/landmarks.js';
import { wildlifeVisible } from '../sim/systems/darkness.js';
import { skyWeather } from './sky.js';
import { drawDuel } from './chart-duel.js';
import { duelFrame,duelToWorld } from '../sim/systems/duel-stage.js';
import { drawTravelWakes } from './duel-wake.js';
import { drawEncounterFixtures } from './duel-fixtures.js';
import { drawRoomArchitecture, drawRoomForeground, drawRoomWater } from './duel-room-world.js';
import {director,applyCamera,holdImpact,sceneWash,drawPhaseScene,drawVictory,greyRoom} from './duel-director.js';
import {getV3Movie} from '../data/v3-movies.js';
import extraCelURL from '../../assets/side/v3/duel-cels.avif';
import extraFrames from '../../assets/side/v3/duel-cels.json';
import duelVfxURL from '../../assets/side/v3/duel-vfx.avif';
import { DuelActors, defeatTime } from './duel-actors.js';
import duelPosesURL from '../../assets/side/sea-charts/duel-poses.avif';
import duelPoseFrames from '../../assets/side/sea-charts/duel-poses.json';
import { Camera } from './camera.js';
import { TerrainRenderer } from './terrain.js';
import { Animator,prepareHeroFrames,drawCycle } from './animation.js';
import { Cinematics } from './cinematics.js';
import { HabitatView } from './habitats.js';
import { loadHabitatArt } from './habitat-art.js';
import { BossRenderer } from './boss.js';
import { Scenery } from './scenery.js';
import { Effects } from './fx.js';
import { HUD } from './hud.js';
import { background,foreground,gates,workplace,prepareBackdrops } from './layers.js';
import { hazards,objectives } from './world.js';
import { fish,dreamTail,setSpriteAtlases } from './sprites.js';
import { P } from './palette.js';
import { text } from '../data/index.js';
import { ecology } from './ecology.js';
import { TUNING as T } from '../data/tuning.js';
import { EXPEDITION as E, FRENZY } from '../data/expedition.js';
import { drawFormHero, loadFormArt } from './forms.js';
import { drawFormMagic, drawFormUnderlay, loadFormEffects } from './form-magic.js';
import { loadSurfaceArt, drawSurfaceLife } from './surface-life.js';
import { loadFacilityArt, drawSeaFacilities } from './sea-facilities.js';
import { SEA_FACILITIES } from '../data/sea-facilities.js';
import { drawFixtureMounts } from './fixture-mounts.js';
import { drawChartCurrents } from './chart-currents.js';
import { drawSeaVistas } from './sea-vistas.js';
import { canEat, fitsMouth } from '../sim/systems/feeding.js';
import { frenzyActive } from '../sim/systems/frenzy.js';
import { frenzyFlash } from './frenzy.js';
import { openBackdrop, surfaceFoam, oceanPortals, expeditionHUD, portalTransition, drawMovie } from './expedition.js';
import { drawBossArrival } from './boss-arrival.js';
import idleURL from '../../assets/side/act-hero-idle.webp';
import swimURL from '../../assets/side/act-hero-swim.webp';
import dashURL from '../../assets/side/act-hero-dash.webp';
import biteURL from '../../assets/side/act-hero-bite.webp';
import singURL from '../../assets/side/act-hero-sing.webp';
import hurtURL from '../../assets/side/act-hero-hurt.webp';
import eatURL from '../../assets/side/act-hero-eat.webp';
import celebrateURL from '../../assets/side/act-hero-celebrate.webp';
import bossURL from '../../assets/side/sea-charts/atlas-boss.avif';
import restURL from '../../assets/side/sea-charts/atlas-boss-rest.avif';
import materialsURL from '../../assets/side/sea-charts/atlas-materials.avif';
import fishURL from '../../assets/side/sea-charts/atlas-fish.avif';
import lootURL from '../../assets/side/atlas-loot.webp';
import landmarkURL from '../../assets/side/sea-charts/atlas-landmark.avif';
import gateURL from '../../assets/side/v3/packed/expedition-gate.mp4';
import diveURL from '../../assets/side/v3/packed/expedition-dive.mp4';
import room0 from '../../assets/side/sea-charts/room-0.avif';
import room1 from '../../assets/side/sea-charts/room-1.avif';
import room2 from '../../assets/side/sea-charts/room-2.avif';
import room3 from '../../assets/side/sea-charts/room-3.avif';
import room4 from '../../assets/side/sea-charts/room-4.avif';
const image=url=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=url;});
const video=url=>Object.assign(document.createElement('video'),{muted:true,playsInline:true,preload:'auto',src:url});
function edibleMarker(player,fish){
 if(fish.tier<0)return null;
 const behind=(player.x-fish.x)*fish.dir<0;
 return fish.kind!=='abyss'&&fish.tier<=player.tier&&(fish.kind!=='royal'||!fish.armored||behind);
}
export class Renderer {
 constructor(canvas,bus,settings){
  this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.settings=settings;this.camera=new Camera();this.animator=new Animator();
  this.terrain=new TerrainRenderer();this.fx=new Effects(bus,this.camera,this.animator);this.hud=new HUD();this.clock=0;
  this.cinema=new Cinematics(bus,canvas);this.metrics={drawImages:0,maxDrawImages:0,drawMs:0};
  this.reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const draw=this.c.drawImage.bind(this.c);this.c.drawImage=(...a)=>{this.metrics.drawImages++;draw(...a);};
  bus.on('state.change',({to})=>{
   this.camera.ready=false;this.terrain.clear();
   const duel=to==='BOSS';
   if(duel!==Boolean(this.hdDuel)){this.hdDuel=duel;this.resize();}
  });
  bus.on('form.impact',({phase,strength})=>{
   if(!this.reduceMotion.matches&&(phase==='blast'||phase==='detonate'))this.camera.impulse(phase==='detonate'?10:4+strength*5);
  });
  bus.on('form.block',()=>{if(!this.reduceMotion.matches)this.camera.impulse(6);});
 }
 async init({backdrops:campaignBackdrops=[],memories:memoryURL=null,scenery:sceneryURL=null}={}){
  const urls=[idleURL,swimURL,dashURL,biteURL,singURL,hurtURL,eatURL,celebrateURL,bossURL,restURL,memoryURL,sceneryURL,materialsURL,fishURL,lootURL,landmarkURL,faceInlaysURL];
  const [images,seas,habitatArt,surfaceArt,facilityArt,formArt,formEffects,rooms,doors,duelSheet,extraSheet,duelVfx]=await Promise.all([
   Promise.all(urls.map(url=>url?image(url):null)),Promise.all(campaignBackdrops.map(image)),
   loadHabitatArt(image),loadSurfaceArt(image),loadFacilityArt(image),loadFormArt(image),loadFormEffects(image),Promise.all([room0,room1,room2,room3,room4].map(image)),image(doorsURL),image(duelPosesURL),image(extraCelURL),image(duelVfxURL),
  ]);
  this.duelPoses=duelPoseFrames.map((row,i)=>[...row.map(f=>({image:duelSheet,...f})),...extraFrames[i].map(f=>({image:extraSheet,...f}))]);
  this.duelActors=new DuelActors(this.duelPoses,duelVfx);
  this.chartDoors=doors;this.chartRooms=rooms;this.hero=prepareHeroFrames(Object.fromEntries(['idle','swim','dash','bite','sing','hurt','eat','celebrate'].map((key,i)=>[key,images[i]])));
  this.bossView=new BossRenderer(images[8],images[9]);this.cinema.init(images[10],images[9]);
  this.backdrop=prepareBackdrops(seas.length?seas:rooms);this.cinema.backdrops=this.backdrop;
  this.scenery=new Scenery(images[11]);this.habitats=new HabitatView(habitatArt);this.terrain.setMaterials(images[12],images[16]);setSpriteAtlases(images[13],images[14],images[15],habitatArt.wildlife);this.resize();
  this.movies={gate:video(gateURL),dive:video(diveURL)};
  this.surfaceArt=surfaceArt;this.facilityArt=facilityArt;this.formArt=formArt;this.formEffects=formEffects;
 }
 resize(){
  const {clientWidth:w,clientHeight:h}=this.canvas,touch=globalThis.matchMedia?.('(pointer:coarse)').matches??false;
  const pixelRatio=globalThis.devicePixelRatio||1;
  this.rotatedViewport=Boolean(this.adaptiveLandscape&&touch&&
    this.canvas.parentElement.dataset.home==='false'&&matchMedia('(orientation: portrait)').matches);
  if(this.adaptiveLandscape)VIEW.w=touch&&h>0?Math.round(VIEW.h*w/h):960;
  const cssScale=w/VIEW.w;
  this.canvas.hudViewport={w,h,touch};
  const dpr=Math.min(this.hdDuel?3:VIEW.dpr,Math.max(1,cssScale*pixelRatio));
  const width=Math.round(VIEW.w*dpr),height=Math.round(VIEW.h*dpr);
  if(this.canvas.width!==width||this.canvas.height!==height){
   this.canvas.width=width;this.canvas.height=height;this.touchWorld=null;
  }
  this.dpr=dpr;
 }
 canvasPoint(clientX,clientY){
  const box=this.canvas.getBoundingClientRect();
  if(this.rotatedViewport)
   return {x:clientY-box.top,y:box.right-clientX,width:box.height,height:box.width};
  return {x:clientX-box.left,y:clientY-box.top,width:box.width,height:box.height};
 }
 touchTarget(game,clientX,clientY){
  const world=this.touchWorld;
  if(!world||world.scene!==game.scene||game.diveTimer>0||game.transit||game.deathScene||
     game.boss?.defeatTimer>0||game.boss?.duel?.score?.phaseLeft>.8)return null;
  const {x,y,width,height}=this.canvasPoint(clientX,clientY);
  const px=x*this.canvas.width/width,py=y*this.canvas.height/height;
  const point=world.matrix.inverse().transformPoint({x:px,y:py});
  const slop=14*VIEW.w/width/this.camera.scale;
  let best=1,selected=null;
  const test=(kind,item,width,height,y=item.y)=>{
   const distance=Math.hypot((point.x-item.x)/(width+slop),(point.y-y)/(height+slop));
   if(distance<best){best=distance;selected={kind,item};}
  };
  for(const portal of game.activePortals)test('portal',portal,game.boss?30:135,game.boss?49:135);
  if(game.boss){
   for(const device of game.scene.roomDevices??[])test('roomDevice',device,36,43,device.y-10);
  }else if(game.scene.openWater&&point.y>=game.scene.waterline){
   for(const facility of game.facilities){
    if(facility.claimed)continue;
    const art=this.facilityArt[facility.kind],width=SEA_FACILITIES[facility.kind].width;
    test('facility',facility,width/2,width*art.h/art.w/2);
   }
   for(const device of game.biome.devices)test('biomeDevice',device,45,68,device.y-46);
   for(const [i,route] of game.biome.passages.entries()){
    if(!game.biome.stored.opened[i])continue;
    for(const entry of [route.from,route.to])test('passage',entry,76,53);
   }
  }
  return selected;
 }
 step(g,dt){
  const visualDt=dt*(g.deathScene?.rate??1);
  this.clock+=visualDt;this.camera.step(g,dt,this.settings,this.reduceMotion.matches);
  this.animator.step(g.player,visualDt);this.fx.step(visualDt);this.cinema.step(visualDt);
 }
 draw(g,alpha,mode,meta,{hud=true}={}){
  const start=performance.now(),c=this.c,cam=this.camera;
  this.metrics.drawImages=0;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.lineJoin='round';c.lineCap='round';c._jgContrast=this.settings.contrast;
  if(['TITLE','ORDERS','SHOP','JOURNAL','ROOM','DAWN'].includes(mode)||mode==='SETTINGS'&&g.state==='TITLE'){
   if(g.exploration){
    const image=this.backdrop.layer(0,false);
    c.drawImage(image,0,0,VIEW.w,VIEW.h);
    c.fillStyle='#07182477';c.fillRect(0,0,VIEW.w,VIEW.h);
   }else workplace(c,this.hero,this.clock,meta.data.souvenirs);
   if(mode==='DAWN'&&this.cinema.lastLineTime>0)this.cinema.caption(c,this.cinema.lastLine,VIEW.h-24);
   this.metrics.drawMs=performance.now()-start;return;
  }
  const duel=g.boss?.duel,loss=g.deathScene?.elapsed??0,reduced=this.reduceMotion.matches;
  if(duel&&mode==='PLAY'&&!g.boss.down&&!loss&&holdImpact(this.duelActors,duel,reduced))return;
  if(duel&&this.preparedRoom!==this.chartRooms[g.region]){
   this.preparedRoom=this.chartRooms[g.region];greyRoom(this.preparedRoom);
   const url=getV3Movie('phase2',g.region);
   if(url&&!reduced)this.movies['phase2'+g.region]??=video(url);
  }
  // The scored freeze completely covers the world. Avoid submitting terrain,
  // fish and magic passes underneath this opaque image during the cut.
  if(duel?.score?.phaseLeft>.8&&!g.boss.down&&!loss&&mode==='PLAY'){
   const frozen=this.frozenDuel;
   if(frozen?.score===duel.score&&frozen.at===duel.score.phaseAt&&frozen.width===this.canvas.width&&frozen.hud===hud)return;
   this.frozenDuel={score:duel.score,at:duel.score.phaseAt,width:this.canvas.width,hud};
   drawPhaseScene(c,duel,this.duelActors,this.preparedRoom,this.duelMovie('phase2',duel.id,duel.score),reduced,hud,cam,VIEW.w);
   if(hud)expeditionHUD(c,g,cam,null);this.metrics.drawMs=performance.now()-start;return;
  }
  this.frozenDuel=null;
  if(g.scene.openWater){openBackdrop(c,g,cam,this.clock,this.backdrop);skyWeather(c,g,cam,this.clock,this.surfaceArt.sky,reduced);surfaceFoam(c,g,cam,this.clock);}
  else if(duel){c.fillStyle='#0a1d29';c.fillRect(0,0,VIEW.w,VIEW.h);}
  else background(c,g,cam,this.clock,this.backdrop);
  const shot=duel&&(!duel.travel&&!duel.waiting||loss)?director(duel,{reduced,shake:this.settings.shake??1,loss}):null;
  if(shot){
   const aim=loss?g.player:duelToWorld(duelFrame(g.scene,duel),shot.focus.x,shot.focus.y);
   // The director operates in screen pixels; the encounter now scrolls.
   shot.focus={x:Math.max(110,Math.min(VIEW.w-110,cam.screenX(aim.x))),
     y:Math.max(80,Math.min(VIEW.h-80,cam.screenY(aim.y)))};
   c.save();applyCamera(c,shot);
  }
  cam.begin(c);
  if(this.adaptiveLandscape&&this.canvas.hudViewport.touch&&mode==='PLAY')
   this.touchWorld={scene:g.scene,matrix:c.getTransform()};
  if(g.scene.openWater){
   const line=g.scene.waterline;
   c.save();c.beginPath();c.rect(0,line,g.scene.width,g.scene.height-line);c.clip();
  }
  if(duel){
   drawRoomWater(c,g,cam,this.clock,this.chartRooms[g.region]);
   drawRoomArchitecture(c,g,cam,this.clock,this.chartRooms[g.region],reduced);
   drawEncounterFixtures(c,g);
   drawTravelWakes(c,g,cam);
  }
  if(!duel){
   this.habitats.behind(c,g,cam,this.clock,reduced);this.scenery.landmarks(c,g,cam,this.clock);
   if(g.scene.chartCurrents)drawChartCurrents(c,g,cam);
   if(g.scene.openWater)drawSeaVistas(c,g,cam,this.habitats.art.vistas,reduced?0:this.clock);
   if(g.scene.openWater)drawFixtureMounts(c,g,cam);
   this.terrain.draw(c,g.scene,cam,g.level.palette,g.scene.layer==='deep',this.settings.contrast);
   this.scenery.edges(c,g,cam,this.clock);this.habitats.edges(c,g,cam,this.clock);gates(c,g,cam);hazards(c,g,cam);
   objectives(c,g,cam,this.clock);ecology(c,g,cam,this.clock);
  }
  if(g.exploration)oceanPortals(c,g,cam,this.clock,this.habitats.art,this.chartDoors);
  if(g.exploration)drawPearlDrop(c,g,this.clock);
  if(g.exploration)drawFormUnderlay(c,g.player,this.clock,this.formEffects,this.reduceMotion.matches);
  let visibleFish=0;
  for(const f of g.fish)if(f!==g.counterkill?.fish&&cam.visible(f.x,f.y,f.r)&&wildlifeVisible(g,f)){
   // Keep nearby targets and all predators readable under crowd pressure.
   if(++visibleFish>60&&f.id%2&&f.r<16&&Math.hypot(f.x-g.player.x,f.y-g.player.y)>230)continue;
   const gold=f.training&&f.lessonStage===2||frenzyActive(g)&&(Boolean(f.frenzyMeal)||canEat(g.player,f,{bySize:true,frenzy:true}));
   const edible=g.state==='DEEP'&&!gold?(g.exploration?fitsMouth(g.player,f)&&!f.armored:edibleMarker(g.player,f)):null;
   fish(c,f,g.level.palette,this.clock,this.settings.contrast,edible,gold);
  }
  for(const f of g.entities.nightmares||[])if(cam.visible(f.x,f.y,f.r))fish(c,f,g.level.palette,this.clock,this.settings.contrast);
  this.habitats.foreground(c,g,cam,this.clock,alpha);
  if(g.exploration&&g.scene.openWater)drawSeaFacilities(c,g,cam,this.clock,this.facilityArt,mode==='PLAY'&&!g.transit);
  if(g.scene.openWater)drawBiomeLandmarks(c,g,cam,this.clock);
  for(const f of g.chain)dreamTail(c,f,this.clock);
  if(g.boss?.duel)drawDuel(c,g,this.duelActors,alpha);
  else if(g.boss)this.bossView.draw(c,g,this.clock);
  if(g.scene.openWater){c.restore();drawSurfaceLife(c,g,cam,this.clock,this.surfaceArt);}
  const p=g.player,x=p.prevX+(p.x-p.prevX)*alpha,y=p.prevY+(p.y-p.prevY)*alpha;
  if(p.jetAssist){
   const length=Math.min(510,Math.hypot(p.vx,p.vy)*.16);
   const streams=this.reduceMotion.matches?6:17;
   c.save();c.translate(x,y);c.rotate(p.angle);c.lineCap='round';
   const wave=c.createLinearGradient(-length,0,-19,0);
   wave.addColorStop(0,'#2bc6ff00');wave.addColorStop(.65,'#48cfefad');wave.addColorStop(1,'#dcffffda');
   c.fillStyle=wave;c.beginPath();c.moveTo(-length,5);
   c.quadraticCurveTo(-120,-33,-15,-14);c.quadraticCurveTo(-8,1,-15,13);
   c.quadraticCurveTo(-120,28,-length,5);c.fill();
   for(let i=0;i<streams;i++){
    const trail=(this.clock*2.3+i*.107)%1,offset=(i%7-3)*12+Math.sin(i+trail*8)*7;
    const tx=-21-trail*length;
    c.strokeStyle=i%3===1?'#4bd6ff':'#d6ffff';c.lineWidth=1+i%3*.55;c.globalAlpha=(1-trail)*.8;
    c.beginPath();c.moveTo(tx,offset);c.lineTo(tx-17-(i%4)*16,offset);c.stroke();
   }
   c.restore();
  }
  if(p.buffs.some(buff=>buff.key==='planktonLure')){
   c.save();c.fillStyle='#aaffbe';
   for(let i=0;i<8;i++){
    const a=this.clock*1.7+i*.786,r=p.r+19+(i%3)*9;
    c.globalAlpha=.42+.22*Math.sin(i+this.clock*5);
    c.beginPath();c.arc(x+Math.cos(a)*r,y+Math.sin(a)*r,1.4+i%3*.35,0,Math.PI*2);c.fill();
   }
   c.restore();
  }
  if(p.singing){c.strokeStyle=P.dream;c.lineWidth=1.5;for(let i=0;i<2;i++){c.beginPath();c.arc(x,y,45+i*19+(g.song.phase%1)*16,0,Math.PI*2);c.stroke();}}
  if(frenzyActive(g)){
   const beat=((p.frenzyElapsed??0)*FRENZY.bpm/60)%1;
   c.save();c.strokeStyle='#ffe787';c.lineWidth=2;c.globalAlpha=.35+(1-beat)*.5;
   c.beginPath();c.arc(x,y,p.r+14+beat*36,0,Math.PI*2);c.stroke();c.restore();
  }
  if(p.shield>0){c.strokeStyle=P.bone;c.lineWidth=2;c.beginPath();c.ellipse(x,y,70*p.size,74*p.size,0,0,Math.PI*2);c.stroke();}
  c.save();
  if(p.invuln>0&&Math.floor(p.invuln*14)%2)c.globalAlpha=.5;
  if(!g.counterkill&&(!g.boss?.down||g.exploration&&!g.boss.defeatTimer)){
   if(g.exploration){c.save();c.translate(x,y);c.scale(p.girth??1,p.girth??1);drawFormHero(c,this.animator,this.hero,p,0,0,this.formArt);c.restore();}
   else this.animator.draw(c,this.hero,p,x,y);
  }
  c.restore();
  if(duel)drawRoomForeground(c,g,cam,this.clock,this.chartRooms[g.region]);
  this.cinema.counter(c,g,this.hero);
  if(g.exploration)drawFormMagic(c,p,x,y,this.clock,this.formEffects,this.reduceMotion.matches);
  this.fx.world(c);cam.end(c);
  if(shot){c.restore();sceneWash(c,duel,shot,loss,{x:cam.screenX(p.x),y:cam.screenY(p.y)},VIEW.w);}
  if(duel?.score?.phaseLeft>0&&!g.boss.down&&!loss){
   const phaseMovie=this.duelMovie('phase2',duel.id,duel.score);
   drawPhaseScene(c,duel,this.duelActors,this.chartRooms[g.region],phaseMovie,reduced,hud,cam,VIEW.w);
  }
  if(g.scene.openWater){biomeOverlay(c,g,cam,this.clock,this.reduceMotion.matches);}
  else if(!g.boss?.duel)foreground(c,g,cam,this.clock);
  if(g.boss?.darkness&&!g.boss.down&&!this.settings.contrast){
   const lamp=p.buffs.some(b=>b.key==='lamp'),x=cam.screenX(lamp?p.x:g.boss.x),y=cam.screenY(lamp?p.y:g.boss.y),r=(lamp?420:T.bossAttack.lampRadius)*cam.scale;
   c.save();c.fillStyle=P.ink;c.globalAlpha=.92;c.beginPath();c.rect(0,0,VIEW.w,VIEW.h);
   const cone=g.boss.lampCone;
   if(lamp||!cone){c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2);}
   else{c.moveTo(x,y);c.arc(x,y,r,cone.angle-cone.halfAngle,cone.angle+cone.halfAngle);c.closePath();}
   c.fill('evenodd');c.restore();
  }
  if(mode==='PLAY'&&!g.transit&&(frenzyActive(g)||p.frenzyFade))
    frenzyFlash(c,p.frenzyElapsed??0,this.reduceMotion.matches||this.settings.contrast,
      p.frenzy>0?Math.min(1,.58+p.frenzy*.5):p.frenzyFade/FRENZY.exitFade*.58);
  if(hud&&mode==='PLAY'&&!g.deathScene&&!g.transit&&(!g.boss?.down||g.exploration&&!g.boss.defeatTimer)){
   if(g.exploration)expeditionHUD(c,g,cam,this.animator.screenBounds);
   else this.hud.draw(c,g);
  }
  if(hud&&!g.boss?.down)this.fx.screen(c,g,this.settings);
  if(!g.exploration){this.cinema.evolution(c,g,this.hero);this.cinema.choirScene(c,g);}
  if(g.state==='DESCENT')this.cinema.descent(c,g,this.hero);
  else if(!g.exploration&&g.state==='DEEP'&&this.cinema.descentLineTime>0)this.cinema.caption(c,text(g.level.client.lineKey));
  if(g.boss?.duel&&g.boss.down&&g.boss.defeatTimer>0){
   drawVictory(c,g.boss.duel,this.duelActors,(xx,yy,h,u)=>drawCycle(c,this.hero.bite,u,xx,yy,h,1),
    {b:{x:cam.screenX(g.boss.x),y:cam.screenY(g.boss.y)},p:{x:cam.screenX(x),y:cam.screenY(y)}},VIEW.w);
  }else if(!g.exploration&&g.state==='BOSS'&&g.boss?.down){
   const b=g.boss,fade=Math.min(1,defeatTime(g)/.84);
   const heroX=cam.screenX(x)*(1-fade)+315*fade,heroY=cam.screenY(y)*(1-fade)+272*fade;
   const bossX=cam.screenX(b.x)*(1-fade)+632*fade,bossY=cam.screenY(b.y)*(1-fade)+248*fade;
   c.save();c.fillStyle=P.night;c.globalAlpha=.32*fade;c.fillRect(0,0,VIEW.w,VIEW.h);c.restore();
   drawCycle(c,this.hero.idle,this.clock/this.hero.idle.duration,heroX,heroY,g.exploration?94+94*fade:188,1);
   this.bossView.ending(c,g,bossX,bossY,heroX,heroY);
   if(!g.exploration)this.cinema.defeatSubtitle(c,b);
  }
  if(g.exploration)this.expeditionMovies(c,g);
  if(g.deathScene&&!duel)deathWash(c,g);
  if(mode==='ENDING')this.cinema.failureScene(c,g,this.hero);
  if(mode==='PAUSE'||mode==='MAP'||mode==='SETTINGS'){c.fillStyle=P.ink;c.globalAlpha=.35;c.fillRect(0,0,VIEW.w,VIEW.h);c.globalAlpha=1;}
  this.metrics.maxDrawImages=Math.max(this.metrics.maxDrawImages,this.metrics.drawImages);this.metrics.drawMs=performance.now()-start;
 }
 duelMovie(kind,id,state){
  if(this.reduceMotion.matches)return null;
  const url=getV3Movie(kind,id);if(!url)return null;
  const key=kind+id,stamp=kind==='phase2'?state.phaseAt:state;
  const clip=this.movies[key]??=video(url);
  if(clip._event!==state||clip._stamp!==stamp){
   clip._event=state;clip._stamp=stamp;clip.currentTime=0;clip.play().catch(()=>{});
  }
  return clip;
 }
 expeditionMovies(c,g){
  const intro=g.state==='BOSS'&&!g.boss.down&&g.boss.timer<T.boss.intro;
  const movie=g.transit?.movie?'gate':g.diveTimer>0?'dive':null;
  if(movie!==this.activeMovie){
   this.movies[this.activeMovie]?.pause();
   this.activeMovie=movie;
   if(movie){
    const clip=this.movies[movie];clip.currentTime=0;clip.play().catch(()=>{});
   }
  }
  if(intro&&!g.transit&&g.boss.firstArrival){
   drawBossArrival(c,g,this.chartRooms[g.region],this.duelPoses[g.region],this.reduceMotion.matches);
   const arrival=this.duelMovie('boss-intro',g.region,g.boss),u=1-(T.boss.intro-g.boss.timer)/g.boss.introLength;
   drawMovie(c,arrival,u);
  }
  if(movie==='dive')drawMovie(c,this.movies.dive,1-g.diveTimer/E.diveMovie);
  portalTransition(c,g,this.movies.gate);
 }
}

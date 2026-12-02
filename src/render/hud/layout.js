import { ANIMATION,VIEW } from '../../data/render.js';
import { TUNING as T } from '../../data/tuning.js';
import { worldUnitsPerMetre } from '../../data/biomes.js';
import { FORMS,FRENZY } from '../../data/expedition.js';
import { SEA_FACILITIES } from '../../data/sea-facilities.js';
import { floorAt } from '../../sim/terrain.js';
import { foodAvailable } from '../../sim/systems/frenzy.js';

const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
export function compassTarget(g){
  if(g.boss)return null;
  const p=g.player;
  let nearest=null;
  function consider(at,label,shoal=false){
    if(!at||at.claimed)return;
    const dx=at.x-p.x,dy=at.y-p.y,distance=Math.hypot(dx,dy);
    if(shoal&&distance<600||nearest&&nearest.distance<=distance)return;
    nearest={x:at.x,y:at.y,label,distance,angle:Math.atan2(dy,dx),alpha:clamp((distance-400)/200)};
  }
  consider(g.scene.gate,'首领门');
  for(const pickup of g.entities?.pickups??[]){
    if(pickup.key==='chest'&&foodAvailable(p,pickup))consider(pickup,'宝箱');
  }
  for(const f of g.facilities??[])consider(f,SEA_FACILITIES[f.kind]?.name??'海底设施');
  for(const m of g.biome?.landmarks??[])consider(m,m.name);
  for(const fish of g.activeForage?.values()??[]){
    if(fish.length>=4){const live=fish.find(f=>!f.eaten);consider(live,'鱼群',true);}
  }
  return nearest;
}
function comboBadge(p,w,h,cam,heroBounds,compact,margin,bottom){
  const size=compact?20:p.combo>=24?46:p.combo>=10?40:34;
  const alpha=clamp(p.comboTimer/.2);
  const scale=(1+.35*clamp(1-(T.combo.window-p.comboTimer)/.18))*(.8+.2*alpha);
  const width=Math.min(w*.38,Math.ceil(size*(.7+String(p.combo).length*.66))+12),height=size+24;
  const badge={n:p.combo,alpha,scale,size,w:width,h:height,visible:false};
  if(p.combo<2||alpha<=0||heroBounds===null)return badge;
  const sx=w/VIEW.w*(cam?.scale??1),sy=h/VIEW.h*(cam?.scale??1);
  const px=(cam?.screenX(p.x)??VIEW.w/2)*w/VIEW.w,py=(cam?.screenY(p.y)??VIEW.h/2)*h/VIEW.h;
  const halfHero=ANIMATION.height[0]*p.r/T.player.radius/2;
  const hero=heroBounds?{left:heroBounds.left*w,right:heroBounds.right*w,top:heroBounds.top*h,bottom:heroBounds.bottom*h}
    :{left:px-halfHero*sx,right:px+halfHero*sx,top:py-halfHero*sy,bottom:py+halfHero*sy};
  const gap=compact?5:8,top=compact?43:70,floor=bottom-(compact?28:45);
  const halfW=width*scale/2,halfH=height*scale/2,maxW=width*1.35;
  const right=Math.max(margin,px+p.r*2.1*sx,hero.right+gap),left=Math.min(w-margin,px-p.r*2.1*sx,hero.left-gap);
  const y=clamp(py-p.r*1.9*sy,top+halfH,floor-halfH);
  // Reserve the full pop width when choosing a side so a new bite cannot flip the badge.
  if(right+maxW<=w-margin)return {...badge,x:right+halfW,y,visible:true};
  if(left-maxW>=margin)return {...badge,x:left-halfW,y,visible:true};
  const x=clamp(px,margin+halfW,w-margin-halfW);
  if(hero.top-gap-height*scale>=top)return {...badge,x,y:hero.top-gap-halfH,visible:true};
  if(hero.bottom+gap+height*scale<=floor)return {...badge,x,y:hero.bottom+gap+halfH,visible:true};
  return badge;
}

export function hudLayout(g,{w=VIEW.w,h=VIEW.h,touch=false,cam,target,heroBounds}={}){
  const p=g.player,small=w<650,compact=small||h<395,margin=compact?9:22;
  const bottom=h-margin-(touch?(compact?26:74):0),r=compact?13:18;
  const gap=compact?6:14,ringWidth=(2*r+gap)*4-gap,barW=compact?Math.min(138,w*.34):Math.min(240,w*.24);
  const ringLeft=compact?Math.max(margin+barW+5,(w-ringWidth)/2):(w-ringWidth)/2;
  const surface=g.surface?.instruments,airborne=Boolean(g.scene.openWater&&(p.airborne||p.y<g.scene.waterline));
  const line=g.scene.waterline??0;
  const depth=g.scene.openWater?Math.max(0,p.y-line):0;
  const floor=g.scene.floor?floorAt(p.x,g.scene):g.scene.height;
  const beat=(g.time*72/60)%1;
  const hp=clamp(p.hp/p.maxHp),food=clamp(p.stability/100),frenzy=p.frenzy>0;
  const heat=clamp(Math.max(1-food/.25,1-hp/.28));
  const form=FORMS[p.form]??FORMS.basic;
  const positions=[1-clamp(p.biteTimer/(p.biteSpan||T.feel.biteCd)),frenzy?1:p.dash/100,g.boss?.duel?.id===4?1:p.songCharge,
    form.skill?1-clamp(p.formSkillCd/form.skill.cooldown):0];
  const colors=['#ffd4b0','#8ad9e8','#c9b6ff',form.color];
  const labels=['咬','冲','歌',form.skill?'技':'形态'];
  const rings=positions.map((v,i)=>({x:ringLeft+r+i*(2*r+gap),y:bottom-r-2,r,
    ready:v>=.995,fill:clamp(v??0),color:colors[i],label:labels[i],index:i}));
  const expanded=Boolean(g.hudExpanded),taskWidth=compact?105:158,missions=g.missions??[];
  const cardWidth=Math.min(360,w-margin*2);
  const intro=g.deepTime??g.stateTime??10;
  const landmark=g.biome?.landmarkTitle;
  const title={x:w/2,y:compact?16:25,text:g.scene.name??'',location:landmark||'',
    intro:!g.boss&&intro<1.2,age:intro};
  const compass=target===undefined?compassTarget(g):target;
  const regional=g.biome?.contract?.challenges;
  const done=regional?.filter(m=>(g.progress.biomeChallenges?.[m.id]??0)>=m.target).length;
  const oxygen=surface?.oxygen??100;
  return {w,h,compact,touch,margin,bottom,title,beat,form,airborne,surface,compass,
    coastNotice:g.scene.openWater?surface?.notice??'':'',lowOxygen:g.scene.openWater&&!airborne&&oxygen<=25?Math.ceil(oxygen):null,
    colors:{health:'#ff8f86',food:'#7ef0c8',frenzy:'#ffd66b',danger:'#ff4f5e',tint:g.biome?.contract?.hudTint??'#86dfcb'},
    bar:{x:margin,y:bottom-(compact?22:28),w:barW,h:compact?20:26,hp,food,shake:heat*Math.sin(g.time*48),
      charge:frenzy?clamp(p.frenzy/T.combo.frenzyHold):clamp(p.satiety/FRENZY.target),frenzy},
    vignette:heat*(.32+.13*Math.cos(g.time*Math.PI*2/.8)),danger:heat,rings,
    depth:{x:w-margin-9,top:h*(compact?.32:.28),h:h*(compact?.35:.43),n:Math.round(depth/worldUnitsPerMetre),at:clamp(depth/Math.max(1,floor-line)),
      danger:g.biome?.contract?.danger??[.78,1]},
    combo:comboBadge(p,w,h,cam,heroBounds,compact,margin,bottom),
    task:{x:w-(compact?42:76)-taskWidth,y:compact?31:13,w:taskWidth,h:18,expanded,missions,done:done??0,total:regional?.length??missions.length,
      card:{x:(w-cardWidth)/2,y:compact?Math.min(52,h*.18):69,w:cardWidth,h:Math.min(242,h*.70)}},
    minFont:12};
}

import {voyage} from '../data/voyage.js';
import {crest,preview,silhouette} from '../data/voyage-art.js';
import {getV3Movie} from '../data/v3-movies.js';
export function mountVoyage(root,progress,onSelect){
  const rail=root.querySelector('.voyage-rail'),card=root.querySelector('.voyage-card');
  const current=progress.checkpoint;
  rail.innerHTML=voyage.map((s,i)=>`<button type="button" class="sea-mark" data-unknown="${i>progress.clears}" data-sea="${i}" aria-label="预览${s.name}" aria-current="${i===current?'step':'false'}"><img src="${crest[i]}" alt=""><span>${s.name}<small>${i<progress.clears?'✓ 已通过':i===current?'当前航程 →':'尚未探索'}</small></span></button>`).join('');
  let selected;
  const select=(i,initial=false)=>{
    if(selected===i)return;selected=i;
    const s=voyage[i],known=i<=progress.clears;
    rail.querySelectorAll('button').forEach((b,n)=>b.setAttribute('aria-pressed',n===i));
    card.innerHTML=`<div class="voyage-photo"><img class="sea-thumb" src="${preview[i]}" alt=""><img class="sea-shadow" src="${silhouette[i]}" alt=""></div><div class="voyage-caption"><strong>${s.landmark}</strong><p>${s.hint}</p><small>${s.specialty} · ${known?'首次胜利　珍珠 ×'+s.pearls+(s.unlock.length?' · '+s.unlock.join('、'):''):'击败前一处首领后揭晓'}</small></div>`;
    const url=getV3Movie('sea-teaser',i);if(url&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
      const vid=document.createElement('video');Object.assign(vid,{src:url,poster:preview[i],autoplay:true,loop:true,muted:true,playsInline:true});card.firstElementChild.prepend(vid);
    }
    if(!initial&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      card.animate([{transform:'perspective(650px) rotateY(-13deg) translateX(-4px)',opacity:.6},{transform:'none',opacity:1}],{duration:220,easing:'ease-out'});
    }
    onSelect?.(i,initial);
  };
  rail.querySelectorAll('button').forEach((b,i)=>{b.onclick=()=>select(i);b.onpointerenter=e=>{if(e.pointerType==='mouse')select(i)};b.onfocus=()=>select(i);});
  select(current,true);
}

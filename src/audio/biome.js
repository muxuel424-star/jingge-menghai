import {BIOMES} from '../data/biomes.js';
const voices=['sine','triangle','sine','sawtooth','sine'];
function tone(engine,frequency,duration,volume,extra){
  engine.tone({frequency,duration,volume,bus:'ambient',wet:.34,attack:.035,priority:1,...extra});
}
export function biomeAmbience(engine,game){
  if(!game.exploration||!game.scene?.openWater||game.state!=='DEEP'){engine.seaBed=null;return;}
  const t=engine.ctx.currentTime,i=game.region,rule=BIOMES[i].audio;
  if(engine.seaBed?.id!==i){engine.seaBed={id:i,bed:t,next:t+.26,n:0};}
  const b=engine.seaBed;
  if(t>=b.bed){
    b.bed=t+2.3;
    tone(engine,rule.notes[0]/(i===2?4:2),2.7,.032,{wave:voices[i],attack:.48,wet:rule.reverb,vibrato:i===4?1.3:.36});
  }
  if(t>=b.next){
    const k=b.n++%3,root=rule.notes[k];b.next=t+[4.7,7.3,5.6][k]+i*.23;
    tone(engine,root,[.17,.26,.46,.32,.75][i],.047,{wave:voices[i],end:root*[1.5,.59,1.02,.46,.73][i],wet:rule.reverb,pan:(k-1)*.51});
    if(k===1)tone(engine,root*1.5,.31,.025,{delay:.16,wet:rule.reverb});
    if(k===2)tone(engine,root*.75,.57,.026,{delay:.32,wave:'triangle',wet:rule.reverb});
  }
}
export function coastCue(engine,name,data){
  if(name.startsWith('biome.')){
    const i=data.region??0,root=BIOMES[i].audio.notes[0];
    const factor=name==='biome.sonar'?2:name==='biome.event'?.5:1.5;
    tone(engine,root*factor,.61,.075,{wave:voices[i],end:root,wet:BIOMES[i].audio.reverb});
    tone(engine,root*1.5,.37,.045,{delay:.13});return;
  }
  const pitches={tail:[180,540],hang:[440,740],net:[119,69],tear:[330,192],escape:[288,768],dartAim:[552,780],bomb:[660,360],boom:[86,43],bombDodge:[523,1046],reward:[468,932]};
  const pair=pitches[name.slice(8)];if(!pair)return;
  tone(engine,pair[0],.31,.084,{wave:'triangle',end:pair[1],bus:'sfx',priority:3});
}

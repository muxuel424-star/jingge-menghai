import { SPECIES } from '../../data/species.js';
import { TUNING as T } from '../../data/tuning.js';
import { isBehind } from '../math.js';

export function biteDamage(player,prey){
  let damage=(T.bite.damage+player.tier*T.bite.damagePerTier)*(player.biteMul??1)*(player.powerMul??1);
  if(isBehind(player,prey))damage*=T.bite.backMul;
  if(prey.action==='recover'||prey.stun>0)damage*=T.bite.vulnerableMul;
  if(player.frenzy>0)damage*=T.combo.frenzyDamage;
  return damage*(player.weakBite?.45:1);
}

// The campaign's fish carry a one-point alive marker. Real hit points are
// needed only when an expedition fish is too large to swallow in one bite.
export function chipExpeditionFish(game,fish,contact=fish){
  const spec=fish.kind==='dreamfish'?SPECIES.fry:SPECIES[fish.kind];
  if(!spec||spec.surfaceOnly||spec.neutral)return null;
  const player=game.player,back=isBehind(player,fish);
  if(fish.maxHp==null){
    fish.maxHp=Math.max(T.bite.damage*2,Math.ceil(fish.r*1.4));
    fish.hp=fish.maxHp;
  }
  const armored=fish.kind==='royal'&&fish.armored&&!back;
  let damage=biteDamage(player,fish);
  if(armored){
    damage*=.4;
    if(++fish.armorHits>=spec.armorHits){fish.armored=false;fish.action='recover';fish.stateT=0;game.emit('fish.crack',{kind:fish.kind,x:contact.x,y:contact.y});}
  }
  fish.hp=Math.max(0,fish.hp-damage);fish.hitFlash=.24;
  game.emit('wild.hurt',{kind:fish.kind,amount:damage,back,x:contact.x,y:contact.y,hp:fish.hp,maxHp:fish.maxHp});
  game.emit('bite',{hit:true,target:fish.kind,armor:armored,x:contact.x,y:contact.y});
  game.hitstop=Math.max(game.hitstop,T.player.hitstop*.65);
  if(fish.hp>0)return false;
  game.stats.bittenDown=(game.stats.bittenDown??0)+1;
  return true;
}

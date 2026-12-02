// The HUD and the offline practice booklet describe the same simulated moves.
const moves=[
  ['relay','折旗接力','避开两段折线，抢先咬断转向旗'],
  ['surge','拍岸回潮','从浪圈的缺口穿出去'],
  ['jar','三足裂釉盏','认准裂纹，咬碎那只瓷盏'],
  ['glaze','横窑照壁','离开火带，或躲到残盘背光处'],
  ['loom','织潮梭','穿过丝幕缺口，靠近活结可咬断'],
  ['chime','追铃坠','在风铃前等她锁定，再侧闪'],
  ['ladder','征子长梯','离开落子的斜阶，抢咬末端断点'],
  ['ko','双劫回声','循亮圈依次游进两个棋眼'],
  ['gliss','滑奏断弦','从弦隙穿过，贴住弦结可咬断'],
  ['reprise','留声复奏','把自己的游迹引到共鸣叉，再游开']
];
const original=['等跑道锁定，再引她撞钟','五秒内咬响两只不同的瓷铃','沿亮珠找到真线，咬断牵丝','引白子封住金色气眼后游开','贴近亮弦，在拍点按鲸歌'];
export function duelGuide(s){
  if(s.step==='open')return '首领失衡，贴近连续咬击';
  const key=s.harpMove?.kind||s.step;
  const move=moves.find(([prefix])=>key.startsWith(prefix));
  return move?move[1]+'　·　'+move[2]:original[s.id];
}
export function practiceMoves(id){return moves.slice(id*2,id*2+2).map(([,name,hint])=>[name,hint]);}
export function extraMoveName(id,slot){return moves[id*2+slot-1][1];}

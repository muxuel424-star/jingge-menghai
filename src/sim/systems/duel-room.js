const settings={
  gong:{cooldown:14,cue:'counter0'},
  sluice:{cooldown:12,cue:'ceramic'},
  lens:{cooldown:10,cue:'glass'},
  press:{cooldown:18,cue:'stone'},
  harp:{cooldown:13,cue:'song'},
};
export const roomDeviceReach=92;
export function roomDeviceReady(game,device){
  const b=game.boss,s=b?.duel;
  return Boolean(s&&!b.down&&!s.travel&&
    game.time>=(b.roomDeviceUses?.[device.id]?.readyAt??0));
}
// Keep the clocks on this particular encounter so retreat, retry and loading an old save start cleanly.
export function tickRoomDevices(game,dt,interact,target=null){
  if(!interact||!game.scene.roomDevices||game.boss?.down)return;
  const p=game.player,b=game.boss;
  const device=game.scene.roomDevices.find(d=>(!target||d===target)&&roomDeviceReady(game,d)&&Math.hypot(d.x-p.x,d.y-p.y)<=roomDeviceReach+p.r);
  if(!device)return;
  const s=b.duel,rule=settings[device.kind];
  switch(device.kind){
    case 'gong':
      b.stun=Math.max(b.stun||0,1.65);
      s.b.weak=Math.max(s.b.weak||0,1.65);
      break;
    case 'sluice':
      s.shots.length=0;
      s.plateHp=s.plateHp.map(hp=>Math.min(3,hp+2));
      break;
    case 'lens':
      s.reveal=4.5;
      s.fields=s.fields.filter(f=>f.kind!=='silk');
      break;
    case 'press':
      p.shield=Math.max(p.shield,1);
      s.fields=s.fields.filter(f=>f.kind!=='row'&&f.kind!=='col');
      break;
    case 'harp':
      p.songCharge=1;
      break;
  }
  b.roomDeviceUses??={};
  b.roomDeviceUses[device.id]={at:game.time,readyAt:game.time+rule.cooldown};
  game.emit('duel.cue',{cue:rule.cue,key:b.key,x:device.x,y:device.y});
}


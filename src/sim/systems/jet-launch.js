import { EXPEDITION as E } from '../../data/expedition.js';
import { TUNING as T } from '../../data/tuning.js';
import { normalize } from '../math.js';

const launchSpeed=3000, duration=3.7, stepLength=10;
const restitution=.89, waterDrag=.24, steer=385;

export function beginJetLaunch(player,angle){
  player.vx=Math.cos(angle)*launchSpeed;
  player.vy=Math.sin(angle)*launchSpeed;
  player.angle=angle;
  player.dir=Math.sign(player.vx)||player.dir;
  player.dashing=false;
  player.dashExhausted=false;
  player.dash=Math.max(player.dash,T.player.dashMax*.62);
  player.jetAssist={remaining:duration,impact:0,bounces:0};
}

function ricochet(game,p,x,y){
  const corrected=game.terrain.resolve({x,y,vx:p.vx,vy:p.vy},p.r+2,p.tier);
  const dvx=corrected.vx-p.vx,dvy=corrected.vy-p.vy;
  // Projection removes inward velocity on rock and slopes. World edges only displace the body.
  const n=Math.hypot(dvx,dvy)>1e-4?normalize(dvx,dvy):normalize(corrected.x-x,corrected.y-y);
  const incoming=p.vx*n.x+p.vy*n.y;
  if(!game.terrain.contains(corrected.x,corrected.y,p.r,p.tier)){
    p.x=corrected.x;
    p.y=corrected.y;
  }
  if(incoming>=0)return;
  p.vx=(p.vx-2*incoming*n.x)*restitution;
  p.vy=(p.vy-2*incoming*n.y)*restitution;
  if(-incoming<115)return;
  const jet=p.jetAssist;
  jet.bounces++;
  jet.impact=.20;
  game.emit('jet.bounce',{
    x:p.x-n.x*p.r,y:p.y-n.y*p.r,nx:n.x,ny:n.y,
    power:Math.min(1,-incoming/2100),count:jet.bounces,
  });
}

export function tickJetLaunch(game,dt,input){
  const p=game.player, jet=p.jetAssist, line=game.scene.waterline;
  const aim=normalize(input.x||0,input.y||0);
  const drag=Math.exp(-dt*(p.airborne?waterDrag*.62:waterDrag));
  p.dashing=false;
  p.vx=p.vx*drag+aim.x*steer*dt;
  p.vy=p.vy*drag+(p.airborne?E.gravity:aim.y*steer)*dt;
  jet.impact=Math.max(0,jet.impact-dt);

  // A full simulation frame can cross a thin wall at launch speed.
  const steps=Math.max(1,Math.ceil(Math.hypot(p.vx,p.vy)*dt/stepLength)), step=dt/steps;
  for(let i=0;i<steps;i++){
    const x=p.x+p.vx*step,y=p.y+p.vy*step;
    if(game.terrain.contains(x,y,p.r+2,p.tier))ricochet(game,p,x,y);
    else {p.x=x;p.y=y;}
    const above=p.y<line;
    if(above!==Boolean(p.airborne)){
      p.airborne=above;
      if(above)p.vy=Math.max(-1380,p.vy);
      else p.breachCooldown=.4;
      game.emit('splash',{x:p.x,y:line,exit:above,power:1.3});
    }
  }

  if(Math.abs(p.vx)>20)p.dir=Math.sign(p.vx);
  p.angle=Math.atan2(p.vy,p.vx);
  p.dash=Math.min(T.player.dashMax,p.dash+T.player.dashRegen*dt);
  jet.remaining-=dt;
  if(jet.remaining<=0)p.jetAssist=null;
}

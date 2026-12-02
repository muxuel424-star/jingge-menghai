import { createFish } from '../entities/fish.js';
import { RNG } from '../rng.js';
import { preyDensity } from './tide.js';
// Cycling ages keep each school stocked with hatchlings, juveniles and adults.
// A young player's automatic swim-through meal and a deliberate bite both have targets.
const schoolSizes=[.20,.26,.32,.40,.52,.68,1];

function makeShoal(game, key, site, count=site.count) {
  const rng = new RNG(game.seed + ':' + game.scene.id + ':' + key);
  const group = [], {breed} = site;
  const heading = site.seed & 1 ? 1 : -1;
  const school = game.scene.id + '-drift-' + key;
  for (let n=0; n<count; n++) {
    const k = n-(count-1)/2, a = site.phase+n*2.39996;
    const distance = 22+Math.sqrt(n)*24, row = n>>1;
    let dx = k*27, dy = (n%3-1)*25;
    switch (breed.formation) {
      case 'wave': dy = Math.sin(n*.83)*39; break;
      case 'wing': dx = (row-count/4)*37; dy = (n%2?1:-1)*row*16; break;
      case 'cloud': dx = Math.cos(a)*distance; dy = Math.sin(a)*distance*.83; break;
    }
    const radius=breed.radius*rng.range(.88,1.14)*schoolSizes[n%schoolSizes.length];
    dx=heading*dx+rng.range(-8,8); dy+=rng.range(-8,8);
    // Move outwards from the known wet point so forked corridors keep their own school.
    let x=site.x, y=site.y;
    if(game.terrain.contains(x,y,radius+2,2))({x,y}=game.terrain.resolve({x,y},radius+3,2));
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/28));
    for (let step=1; step<=steps; step++) {
      const tx=site.x+dx*step/steps, ty=site.y+dy*step/steps;
      if (ty<game.scene.waterline+radius||game.terrain.contains(tx,ty,radius+2,2)) break;
      x=tx; y=ty;
    }
    const f=createFish('fry',x,y,game.nextId++,rng);
    Object.assign(f,{school,forageSite:site,r:radius,dir:heading});
    group.push(f);
  }
  return group;
}

export function swimForage(f, time, dt, waterline) {
  const {breed,phase}=f.forageSite;
  const beat=time*breed.speed/breed.span, t=beat+phase, ripple=t+f.phase*.22;
  const tx=f.homeX+Math.sin(t)*breed.span+Math.cos(ripple*1.7)*9;
  const bob=breed.formation==='cloud'?Math.sin(t*.8+f.phase*.4):Math.sin(ripple*.67);
  const ty=Math.max(waterline+f.r+4,f.homeY+bob*breed.rise);
  const dx=tx-f.x, dy=ty-f.y;
  const length=Math.max(1,Math.hypot(dx,dy)), speed=Math.min(breed.speed*1.22,length*2);
  const ease=Math.min(1,dt*4);
  f.vx+=(dx*speed/length-f.vx)*ease; f.vy+=(dy*speed/length-f.vy)*ease;
  f.x+=f.vx*dt; f.y+=f.vy*dt;
  if (Math.abs(f.vx)>7) f.dir=Math.sign(f.vx);
}

export function updateChartForage(game) {
  const {forage,cellSize,cellHeight,waterline}=game.scene;
  if (!forage) return;
  const col=Math.floor(game.player.x/cellSize), row=Math.floor((game.player.y-waterline)/cellHeight);
  const center=col+','+row+','+Number(Boolean(game.biome?.tide?.low));
  if (game.forageCenter===center) return;
  game.forageCenter=center;
  const departing=new Set();
  for (const [key,shoal] of game.activeForage) {
    const site=forage.get(key);
    if (Math.abs(site.col-col)<=2&&Math.abs(site.row-row)<=2) continue;
    if (shoal.some(f=>f.frenzyMeal)) continue;
    for (const fish of shoal) departing.add(fish);
    game.activeForage.delete(key);
    if (!shoal.some(f=>f.eaten||f.stun>0||f.hp<f.maxHp)) game.visitedForage.delete(key);
  }
  // Preserve the entities array used by feeding, sonar and the renderer.
  if (departing.size) {
    let write=0;
    for (const fish of game.fish) if (!departing.has(fish)) game.fish[write++]=fish;
    game.fish.length=write;
  }
  for (let x=col-2; x<=col+2; x++) for (let y=row-2; y<=row+2; y++) {
    const key=x+','+y, site=forage.get(key);
    if(!site)continue;
    const density=preyDensity(game,site);
    let group=game.activeForage.get(key);
    if(!group){
      group=game.visitedForage.get(key)??makeShoal(game,key,site);
      game.visitedForage.set(key,group);game.fish.push(...group);game.activeForage.set(key,group);
    }
    if(density>1&&group.length===site.count){
      group.seasonal??=makeShoal(game,key+'/season',site,Math.ceil(site.count*(density-1)));
      group.push(...group.seasonal);game.fish.push(...group.seasonal);
    }else if(density===1&&group.length>site.count&&!group.seasonal.some(f=>f.frenzyMeal)){
      const leaving=new Set(group.splice(site.count));
      let n=0;for(const fish of game.fish)if(!leaving.has(fish))game.fish[n++]=fish;
      game.fish.length=n;
    }
  }
}

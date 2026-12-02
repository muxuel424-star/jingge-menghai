import { Terrain } from '../sim/terrain.js';

// Residents are tied to navigable sites so the architecture also determines the hunt.
const residents = {
  pier: ['kelpCrab', 'horse'], reef: ['needle', 'shellTurtle'], mangrove: ['lanternShrimp', 'glassEel'],
  tidal: ['ribbon', 'snout'], bones: ['armouredClam', 'bellSquid'], school: ['ghost', 'kelpCrab'],
  wharf: ['needle', 'snout'], rigging: ['glassEel', 'ribbon'], junk: ['inkOctopus', 'lanternShrimp'],
  cargo: ['inkOctopus', 'sapphire'], kiln: ['sapphire', 'porcelainShark'], silt: ['sapphire', 'needle'],
  garden: ['ribbon', 'horse'], geode: ['veilRay', 'comb'], village: ['ghost', 'ribbon'],
  fault: ['dart', 'ghost'], prism: ['glassEel', 'comb'], trench: ['bellSquid', 'riftSquid'],
  fumarole: ['chimneyCrab', 'lanternShrimp'], gantry: ['glassEel', 'armouredClam'],
  tube: ['glassEel', 'smelt'], vent: ['chimneyCrab', 'smelt'], ash: ['lanternShrimp', 'riftSquid'],
  chimney: ['chimneyCrab', 'smelt'], fossil: ['armouredClam', 'horse'], jaw: ['sapphire', 'bellSquid'],
  ribs: ['ghost', 'lanternShrimp'], mooring: ['lanternShrimp', 'bellSquid'],
  migration: ['archiveWhale', 'ribbon'], cliff: ['riftSquid', 'ghost'],
};
const regionalResidents = [
  ['reefPuffer', 'kelpCrab'], ['lanternShrimp', 'sapphire'], ['ghost', 'comb'],
  ['chimneyCrab', 'lanternShrimp'], ['bellSquid', 'armouredClam'],
];

const flowTypes = {
  tidal: { type: 'tide', radius: 160, speed: 106 },
  cargo: { type: 'silt', radius: 130, speed: 86 },
  junk: { type: 'silt', radius: 140, speed: 76 },
  fumarole: { type: 'plume', radius: 205, speed: 286 },
  vent: { type: 'plume', radius: 235, speed: 308 },
};

function addReach(reaches, from, to, profile) {
  const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
  if (length < 100) return;
  reaches.push({ ...profile, x: from.x, y: from.y, tx: dx / length, ty: dy / length, length });
}

// A current ends at a bulkhead. Resume it only when the surveyed line is in water again.
function survey(reaches, terrain, path, profile) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], dx = b.x - a.x, dy = b.y - a.y;
    const steps = Math.ceil(Math.hypot(dx, dy) / 56);
    let start = null, previous = null;
    for (let j = 0; j <= steps && steps > 0; j++) {
      const point = { x: a.x + dx * j / steps, y: a.y + dy * j / steps };
      if (terrain.contains(point.x, point.y, 34, 2)) {
        if (start) addReach(reaches, start, previous, profile);
        start = null;
      } else if (!start) start = point;
      previous = point;
    }
    if (start) addReach(reaches, start, previous, profile);
  }
}

export function populateChartSites(scene, region) {
  const terrain = new Terrain(scene);
  scene.chartCurrents = [];
  scene.landmarkShoals = [];
  for (const site of scene.chartLandmarks) {
    const animals = residents[site.kind] ?? regionalResidents[region];
    scene.landmarkShoals.push({
      id: site.id + '-residents', animals, x: site.x, y: site.y, entryY: site.y,
      from: Math.max(0, Math.min(site.x - 650, ...site.openings.map(p => p.x))),
      to: Math.min(scene.width, Math.max(site.x + 650, ...site.openings.map(p => p.x))),
      deepShoal: true, migrant: true, landmark: true,
    });
    const profile = flowTypes[site.kind];
    if (!profile) continue;
    const path = site.flow ?? (profile.type === 'plume'
      ? [site.openings[1], site, site.openings[0]]
      : [site.openings[0], site, site.openings[1]]);
    const ascending = profile.type === 'plume' && path[0].y < path.at(-1).y;
    survey(scene.chartCurrents, terrain, ascending ? [...path].reverse() : path, profile);
  }
  return scene;
}

export function currentSpeed(reach, time) {
  if (reach.type === 'tide') return reach.speed * Math.cos(time * .14);
  return reach.speed;
}

export function currentAt(reaches, x, y, time) {
  let result = null, strongest = 0;
  for (const reach of reaches) {
    const dx = x - reach.x, dy = y - reach.y, along = dx * reach.tx + dy * reach.ty;
    if (along < 0 || along > reach.length) continue;
    const side = Math.abs(dy * reach.tx - dx * reach.ty);
    if (side >= reach.radius) continue;
    const weight = 1 - (side / reach.radius) ** 2;
    const speed = currentSpeed(reach, time) * weight;
    if (Math.abs(speed) > strongest) {
      strongest = Math.abs(speed);
      result = { x: reach.tx * speed, y: reach.ty * speed };
    }
  }
  return result;
}

// The shallow coastal drift exists in all five seas. An authored current
// passing through the same spot takes precedence over this background flow.
export function oceanCurrent(scene,x,y,time){
  const surveyed=currentAt(scene.chartCurrents??[],x,y,time);
  if(surveyed||!scene.openWater)return surveyed;
  const depth=y-scene.waterline;
  if(depth<0||depth>=220)return null;
  const phase=time*Math.PI/90+x/6400+scene.width/9000;
  return {x:28*Math.cos(phase)*(1-depth/220),y:0};
}

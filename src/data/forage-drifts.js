// These are juveniles of the sea's resident species. A cell is a water survey
// and a streaming address, not a wall: both the formation and the fish can cross it.
export const FORAGE_CELL = 480;
export const FORAGE_BAND = 336;

const breeds = {
  needle:       { art:'needle',       radius:11, speed:112, span:156, rise:26,  formation:'line',  food:2 },
  ribbon:       { art:'ribbon',       radius:13, speed:86,  span:100, rise:72,  formation:'wave',  food:3 },
  ghost:        { art:'ghost',        radius:16, speed:73,  span:122, rise:62,  formation:'wing',  food:4 },
  lanternShrimp:{ art:'lanternShrimp',radius:10, speed:58,  span:54,  rise:84,  formation:'cloud', food:2 },
  sapphire:     { art:'sapphire',     radius:17, speed:66,  span:137, rise:44,  formation:'wing',  food:4 },
  horse:        { art:'horse',        radius:12, speed:37,  span:40,  rise:62,  formation:'cloud', food:2 },
};
const nurseries = [
  [['needle','needle','ribbon','horse'], ['ribbon','needle','lanternShrimp'], ['lanternShrimp','ghost','ribbon']],
  [['needle','needle','ribbon'], ['ribbon','sapphire','lanternShrimp'], ['sapphire','lanternShrimp','ghost']],
  [['ribbon','ribbon','ghost'], ['ghost','ribbon','needle'], ['ghost','lanternShrimp','ribbon']],
  [['needle','ribbon','lanternShrimp'], ['lanternShrimp','needle','ribbon'], ['lanternShrimp','ghost','needle']],
  [['ribbon','needle','ghost'], ['ghost','sapphire','ribbon'], ['ghost','lanternShrimp','sapphire']],
];
const probes = [[-.29,-.29],[.29,.29],[-.29,.29],[.29,-.29],[0,-.38],[0,.38],[-.39,0],[.39,0]];

export function surveyForage(scene, terrain, region, depth) {
  const cells = new Map();
  for (let col=0; col*FORAGE_CELL<scene.width; col++) {
    for (let row=0; scene.waterline+row*FORAGE_BAND<scene.height; row++) {
      const seed=(Math.imul(col+3,73856093)^Math.imul(row+5,19349663)^Math.imul(region+1,83492791))>>>0;
      const cx=(col+.5)*FORAGE_CELL, cy=scene.waterline+(row+.5)*FORAGE_BAND;
      let x=cx+((seed&255)/255-.5)*95, y=cy+(((seed>>>8)&255)/255-.5)*68;
      if (terrain.contains(x,y,36,2)) {
        const spare=probes.find(([u,v])=>!terrain.contains(cx+u*FORAGE_CELL,cy+v*FORAGE_BAND,36,2));
        if (!spare) continue;
        x=cx+spare[0]*FORAGE_CELL; y=cy+spare[1]*FORAGE_BAND;
      }
      const ratio=(y-scene.waterline)/depth, band=ratio<.24?0:ratio<.67?1:2;
      const species=nurseries[region][band];
      const breed=breeds[species[(seed>>>14)%species.length]];
      const count=[10,7,4][band]+(seed>>>22)%4;
      cells.set(col+','+row,{col,row,x,y,breed,count,phase:seed%628/100,seed});
    }
  }
  return cells;
}

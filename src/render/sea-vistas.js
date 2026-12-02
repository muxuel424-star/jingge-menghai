import {paintVista} from './sea-vista-light.js';

// The wall, edge and fraction identify an actual bank in the named landmark.
// A vista is submerged scenery on the far side of that bank; its open water
// and the swimmer in front of it continue to use the chart's own collision.
const sites = [
  {kind:'pier', name:'潮池扇珊瑚礁', wall:2, edge:0, along:.82, width:504, height:286, embed:.10, approach:1},
  {kind:'junk', name:'破舷瓷货船', wall:0, edge:2, along:.28, width:666, height:337, embed:.12, approach:-1},
  {kind:'geode', name:'透镜晶洞', wall:4, edge:1, along:.64, width:552, height:337, embed:.11, approach:1},
  {kind:'fumarole', name:'白硫烟囱群', wall:1, edge:2, along:.16, width:560, height:358, embed:.10, approach:1},
  {kind:'migration', name:'远灯鲸落骨床', wall:1, edge:4, along:.94, width:720, height:337, embed:.13, approach:-1},
];
const sitesByScene = new WeakMap();

export function planSeaVistas(scene) {
  if (!scene?.openWater || !sites[scene.chart]) return null;
  if (sitesByScene.has(scene)) return sitesByScene.get(scene);
  const spec = sites[scene.chart];
  const landmark = scene.chartLandmarks?.find(site => site.kind === spec.kind);
  const points = landmark?.walls[spec.wall]?.points;
  if (!points?.[spec.edge]) return null;
  const a = points[spec.edge], b = points[(spec.edge+1) % points.length];
  const x = a.x + (b.x-a.x)*spec.along, y = a.y + (b.y-a.y)*spec.along;
  const plan = {
    ...spec, x, y, angle:Math.atan((b.y-a.y)/(b.x-a.x)), landmarkId:landmark.id,
    view:{x:x-spec.approach*24, y:y-spec.height*.47},
    approach:{x:x-spec.approach*spec.width*.40, y:y-spec.height*.53, dir:spec.approach},
  };
  sitesByScene.set(scene,plan);
  return plan;
}

export function drawSeaVistas(c,g,cam,plates,time=0) {
  const site = planSeaVistas(g.scene);
  if (!site || !cam.visible(site.x,site.y-site.height*.45,site.width*.64)) return;
  const plate = plates?.[g.scene.chart];
  const w = plate?.naturalWidth || plate?.width, h = plate?.naturalHeight || plate?.height;
  if (!w || !h) return;
  const scale = Math.min(site.width/w,site.height/h,1);
  const width = w*scale, height = h*scale;
  c.save();
  c.translate(site.x,site.y);
  c.rotate(site.angle);
  c.translate(-width/2,-height*(1-site.embed));
  c.scale(width/500,height/250);
  paintVista(c,g.scene.chart,plate,time);
  c.restore();
}

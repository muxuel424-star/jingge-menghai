import outcrop0 from '../../assets/side/sea-charts/outcrop-0.avif';
import outcrop1 from '../../assets/side/sea-charts/outcrop-1.avif';
import outcrop2 from '../../assets/side/sea-charts/outcrop-2.avif';
import outcrop3 from '../../assets/side/sea-charts/outcrop-3.avif';
import outcrop4 from '../../assets/side/sea-charts/outcrop-4.avif';
import reefVista from '../../assets/side/sea-charts/vista-reef.avif';
import wreckVista from '../../assets/side/sea-charts/vista-wreck.avif';
import geodeVista from '../../assets/side/sea-charts/vista-geode.avif';
import ventVista from '../../assets/side/sea-charts/vista-vents.avif';
import boneVista from '../../assets/side/sea-charts/vista-whalefall.avif';
import ledgeURL from '../../assets/side/sea-charts/ledge-life.avif';
import dressingURL from '../../assets/side/sea-charts/landmark-dressing.avif';
import dressingFrames from '../../assets/side/sea-charts/landmark-dressing.json';
import wildlife from '../../assets/side/sea-charts/atlas-habitat-wildlife.avif';
import plants from '../../assets/side/sea-charts/atlas-habitat-flora.avif';
import structures from '../../assets/side/sea-charts/atlas-habitat-structures.avif';
import giants from '../../assets/side/sea-charts/atlas-expedition-giants.avif';
import jade from '../../assets/side/sea-charts/atlas-jade-bay.avif';
import wildlifeFrames from '../../assets/side/atlas-habitat-wildlife.json';
import plantFrames from '../../assets/side/atlas-habitat-flora.json';
import structureFrames from '../../assets/side/atlas-habitat-structures.json';
import giantFrames from '../../assets/side/atlas-expedition-giants.json';
import { goldImage } from './frenzy.js';

function sprites(image, frames) {
 const entries=Object.entries(frames).map(([key, frame])=>[key,{image,...frame}]);
 return new Map(entries);
}

/** All cropped sprites share the original decoded atlas. */
export async function loadHabitatArt(loadImage) {
 const [[fishImage,floraImage,structureImage,giantImage,jadeImage],
   [ledgeLife,dressingImage,...outcrops],vistas]=await Promise.all([
   Promise.all([wildlife,plants,structures,giants,jade].map(loadImage)),
   Promise.all([ledgeURL,dressingURL,outcrop0,outcrop1,outcrop2,outcrop3,outcrop4].map(loadImage)),
   Promise.all([reefVista,wreckVista,geodeVista,ventVista,boneVista].map(loadImage)),
 ]);
 const w=jadeImage.width/3,h=jadeImage.height/2;
 const jadeFrames=Object.fromEntries(['shelf','ship','arches','crystal','vents','ribs'].map((key,i)=>[key,{x:i%3*w,y:Math.floor(i/3)*h,w,h}]));
 goldImage(fishImage);
 return {
  ledgeLife,outcrops,vistas,dressing:dressingFrames.map(variants=>variants.map(frame=>({image:dressingImage,...frame}))),
  wildlife:sprites(fishImage,wildlifeFrames),
  flora:sprites(floraImage,plantFrames),
  structures:sprites(structureImage,structureFrames),
  giants:sprites(giantImage,giantFrames),
  jade:sprites(jadeImage,jadeFrames),
 };
}

export function paintSprite(c,art,x,y,width,height,bottom=false,gold=false) {
 c.drawImage(gold?goldImage(art.image):art.image,art.x,art.y,art.w,art.h,x-width/2,bottom?y-height:y-height/2,width,height);
}

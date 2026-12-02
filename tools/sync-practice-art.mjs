import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root=fileURLToPath(new URL('../',import.meta.url));
const file=path.join(root,'artifacts/五场首领战/首领对战试玩.html');
const art=path.join(root,'assets/side/sea-charts');
const assetsTag=/<script>const ASSETS=(\{.*?\});<\/script>/s;
const rendererTag=/<script id="practice-duel-renderer">[\s\S]*?<\/script>/;
const runtimeTag=/<script(?: id="practice-runtime")?>\s*const W=960,H=540;[\s\S]*?<\/script>/;
const html=await fs.readFile(file,'utf8'),match=html.match(assetsTag);
if(!match||!rendererTag.test(html)||!runtimeTag.test(html))throw Error('Practice page is missing an inline script slot');
const assets=JSON.parse(match[1]);
async function picture(name){
  const bytes=await fs.readFile(path.join(art,name));
  return 'data:image/avif;base64,'+bytes.toString('base64');
}
assets.rooms=await Promise.all(Array.from({length:5},(_,i)=>picture('room-'+i+'.avif')));
assets.actors.poses=await picture('duel-poses.avif');
assets.poseFrames=JSON.parse(await fs.readFile(path.join(art,'duel-poses.json'),'utf8'));
const extra=path.join(root,'assets/side/v3');
for(const [key,file] of [['extra','duel-cels.avif'],['effects','duel-vfx.avif']])
  assets.actors[key]='data:image/avif;base64,'+(await fs.readFile(path.join(extra,file))).toString('base64');
assets.extraFrames=JSON.parse(await fs.readFile(path.join(extra,'duel-cels.json'),'utf8'));
const movies=await build({entryPoints:[path.join(root,'src/data/v3-movies.js')],bundle:true,write:false,
  format:'esm',loader:{'.mp4':'dataurl'},minify:true,target:'es2022'});
const {getV3Movie}=await import('data:text/javascript;base64,'+Buffer.from(movies.outputFiles[0].contents).toString('base64'));
assets.phaseClips=Array.from({length:5},(_,i)=>getV3Movie('phase2',i));
const bundle=await build({
  stdin:{contents:`
    export {DuelActors} from './src/render/duel-actors.js';
    export {drawDuel} from './src/render/chart-duel.js';
    export {Expedition} from './src/sim/expedition.js';
    export {TUNING} from './src/data/tuning.js';
    export {duelFrame,worldToDuel,duelToWorld} from './src/sim/systems/duel-stage.js';
    export {Camera} from './src/render/camera.js';
    export {drawRoomArchitecture,drawRoomForeground,drawRoomWater} from './src/render/duel-room-world.js';
    export {drawEncounterFixtures} from './src/render/duel-fixtures.js';
    export {oceanPortals} from './src/render/expedition.js';
    export {duelGuide,practiceMoves} from './src/data/duel-moves.js';
    export {bossBar,beatSound} from './src/data/duel-beats.js';
    export {director,applyCamera,holdImpact,sceneWash,drawPhaseScene,drawVictory} from './src/render/duel-director.js';
  `,resolveDir:root},
  bundle:true,write:false,format:'iife',globalName:'PracticeDuel',minify:true,target:'es2022',legalComments:'none',
  loader:{'.avif':'dataurl'},
  plugins:[{name:'practice-render-only',setup(builder){
    // Only the exploration victory clock imports the full expedition data.
    builder.onResolve({filter:/\/data\/expedition\.js$/},args=>({path:path.resolve(args.resolveDir,args.path),sideEffects:false}));
  }}],
});
const js=bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const runtime=(await fs.readFile(path.join(root,'tools/boss-practice.js'),'utf8')).replace(/<\/script/gi,'<\\/script');
const shell=html.includes('rel="icon"')?html:html.replace('</head>','<link rel="icon" href="data:,"></head>');
const controls=shell.includes('data-touch="interact"')?shell:shell
  .replace('<button data-touch="sing">鲸歌</button>','<button data-touch="sing">鲸歌</button><button data-touch="interact">互动</button>')
  .replace('<kbd>F / 空格</kbd> 鲸歌</span>','<kbd>F / 空格</kbd> 鲸歌</span><span><kbd>E</kbd> 互动</span>');
await fs.writeFile(file,controls.replace(assetsTag,()=>'<script>const ASSETS='+JSON.stringify(assets)+';</script>')
  .replace(rendererTag,()=>'<script id="practice-duel-renderer">'+js+'</script>')
  .replace(runtimeTag,()=>'<script id="practice-runtime">'+runtime+'</script>'));
console.log('Updated standalone practice art, duels and controls.');

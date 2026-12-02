import {build} from 'esbuild';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
// Keep the editable source art intact. The compact textures are used only in
// the offline whale build, and always retain the UV grid of the source atlas.
const probe=await build({entryPoints:['src/expedition-main.js'],absWorkingDir:root,bundle:true,write:false,metafile:true,outdir:'dist',
  loader:{'.webp':'file','.avif':'file','.mp4':'file','.mp3':'file'},logLevel:'silent'});
const sourcePaths=Object.keys(probe.metafile.inputs).filter(p=>p.endsWith('.webp'));
const program=String.raw`
from pathlib import Path
from PIL import Image,ImageOps
from concurrent.futures import ThreadPoolExecutor
import sys,json
root=Path(sys.argv[1]); side=root/'assets/side'; out=side/'v3/packed';out.mkdir(exist_ok=True,parents=True)
def encode(p):
    target=out/(p.stem+'.avif')
    if target.exists() and target.stat().st_mtime>=p.stat().st_mtime:return
    im=Image.open(p)
    if p.name.startswith('sea-preview-'): im=ImageOps.fit(im,(480,270))
    if p.name.startswith('boss-silhouette-'): im.thumbnail((320,320))
    if p.name.startswith('crest-'): im.thumbnail((160,160))
    if p.name.startswith('weather-'): im.thumbnail((800,200))
    if p.name=='lighthouse.webp': im.thumbnail((256,512))
    im.save(target,quality=50,speed=7,max_threads=2)
files=[root/p for p in json.loads(sys.argv[2])]
with ThreadPoolExecutor(max_workers=3) as workers:list(workers.map(encode,files))
print('Prepared',len(files),'offline textures')
`;
const result=spawnSync('python',['-c',program,root,JSON.stringify(sourcePaths)],{stdio:'inherit'});if(result.status!==0)process.exit(result.status??1);

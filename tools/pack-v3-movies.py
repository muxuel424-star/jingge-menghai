"""Trim supplied Flow masters, bake the offline selection, and retain the full library."""
from pathlib import Path
import subprocess, sys, tempfile
ROOT=Path(__file__).resolve().parents[1]
SOURCE=Path(sys.argv[1]) if len(sys.argv)>1 else Path.home()/'Downloads/gflow-cli'
MEDIA=ROOT/'assets/side/v3'
PACK=MEDIA/'packed'
PACK.mkdir(exist_ok=True)
items=[('home','home-title-loop',0,6)]+[(f'boss-{i}',f'boss-intro-{i}',0,4) for i in range(5)]+[(f'boss-{i}',f'boss-phase2-{i}',4.25,2) for i in range(5)]+[(f'sea-{i}',f'sea-teaser-{i}',0,4) for i in range(5)]+[('storm','surface-storm',0,5)]
for src,name,start,duration in items:
    source=SOURCE/('jingge-v3-'+src+'.mp4')
    if not source.exists():continue
    versions=[(MEDIA/(name+'.mp4'),1280,700)]
    for dest,width,rate in versions:
        if dest.exists() and dest.stat().st_mtime>=source.stat().st_mtime:continue
        temp=dest.with_suffix('.tmp.mp4')
        subprocess.run(['ffmpeg','-y','-loglevel','error','-ss',str(start),'-i',str(source),'-t',str(duration),'-map','0:v:0','-an','-filter_threads','1','-vf',f'fps=24,scale={width}:-2:flags=lanczos','-c:v','libx264','-threads','2','-preset','medium','-b:v',f'{rate}k','-maxrate',f'{rate*2}k','-bufsize',f'{rate*2}k','-pix_fmt','yuv420p','-movflags','+faststart',str(temp)],check=True)
        if temp.stat().st_size>1.2*1024**2:raise RuntimeError(f'{name} exceeds 1.2 MiB')
        temp.replace(dest)

# Encode the playable movies directly from the original Flow downloads. Encoding
# the previously packed 352px gate or 896px boss shot would preserve their blur.
def offline(source, dest, start, duration, rate=None):
    if not source.exists():
        return
    temp = dest.with_suffix('.tmp.mp4')
    with tempfile.TemporaryDirectory() as work:
        fps=20 if rate is None else 24
        target=rate or (260 if dest.stem=='home-title-loop' else 300)
        base=['ffmpeg','-y','-loglevel','error','-ss',str(start),'-i',str(source),
              '-t',str(duration),'-map','0:v:0','-an','-vf',f'fps={fps},scale=1280:720:flags=lanczos',
              '-c:v','libaom-av1','-cpu-used','4' if dest.stem=='expedition-dive' else '5',
              '-row-mt','1','-threads','4','-pix_fmt','yuv420p',
              '-b:v',f'{target}k','-passlogfile',str(Path(work)/'stats')]
        if rate is None:
            # Cap the bytes for busy scenes without forcing quiet shots to use them.
            base+=['-crf','30']
        subprocess.run(base+['-pass','1','-f','null','-'],check=True)
        subprocess.run(base+['-pass','2','-tag:v','av01','-movflags','+faststart',str(temp)],check=True)
    temp.replace(dest)

offline_items = [(SOURCE / ('jingge-v3-'+src+'.mp4'), name, start, duration, None)
                 for src,name,start,duration in items[:6]]
offline_items += [(SOURCE / 'whale-hero-breach.mp4', 'expedition-dive', 142/24, 47/24, 1800),
                  (SOURCE / 'whale-gate-reveal.mp4', 'expedition-gate', 68/24, 71/24, 460)]
for source,name,start,duration,rate in offline_items:
    dest = PACK / (name+'.mp4')
    if dest.exists() and dest.stat().st_mtime >= max(source.stat().st_mtime if source.exists() else 0, Path(__file__).stat().st_mtime):
        continue
    offline(source,dest,start,duration,rate)
if all((PACK/(name+'.mp4')).exists() for _,name,_,_ in items[:6]):
    js=[];names=[]
    for i,(_,name,_,_) in enumerate(items[:6]):
        var=f'clip{i}';names.append(var);js.append(f"import {var} from '../../assets/side/v3/packed/{name}.mp4';")
    js.append("export const embeddedMovies={'home-title':[clip0],'boss-intro':["+','.join(names[1:])+"]};")
    (ROOT/'src/data/v3-movie-urls.js').write_text('\n'.join(js)+'\n',encoding='utf-8')
print('Complete clips',sum((MEDIA/(n+'.mp4')).exists() for _,n,_,_ in items),'of',len(items))

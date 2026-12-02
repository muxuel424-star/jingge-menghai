import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

export function whaleTextures(fallbacks) {
  return {
    name: 'whale-textures',
    setup(build) {
      build.onLoad({ filter: /\.(webp|avif)$/ }, ({ path: file }) => {
        let source = file;
        if (file.endsWith('.webp')) {
          const packed = path.resolve('assets/side/v3/packed', path.basename(file, '.webp') + '.avif');
          if (!fs.existsSync(packed) || fs.statSync(packed).size >= fs.statSync(file).size) return;
          source = packed;
        } else if (!fallbacks) {
          return;
        }
        const bytes = fs.readFileSync(source);
        let expression = JSON.stringify('data:image/avif;base64,' + bytes.toString('base64'));
        if (fallbacks) {
          const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
          const name = path.basename(source, '.avif') + '-' + hash + '.webp';
          fallbacks.set(name, source);
          expression = '__whaleSupportsAvif ? ' + expression + ' : ' + JSON.stringify('./textures/' + name);
        }
        return { loader: 'js', contents: 'export default ' + expression };
      });
    },
  };
}

// A transparent 2x2 AVIF exercises the same color and alpha decoder as the atlases.
const probeBytes = 'AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAGGbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAACxpbG9jAAAAAEQAAAIAAQAAAAEAAAHBAAAAJwACAAAAAQAAAa4AAAATAAAAQmlpbmYAAAAAAAIAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAABppbmZlAgAAAAACAABhdjAxQWxwaGEAAAAAGmlyZWYAAAAAAAAADmF1eGwAAgABAAEAAADDaXBycAAAAJ1pcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAAA5waXhpAAAAAAEIAAAADGF2MUOBABwAAAAAOGF1eEMAAAAAdXJuOm1wZWc6bXBlZ0I6Y2ljcDpzeXN0ZW1zOmF1eGlsaWFyeTphbHBoYQAAAAAeaXBtYQAAAAAAAAACAAEEAQKDBAACBAEFhgcAAABCbWRhdBIACgQYADYVMgkXACCBAAF1UOYSAAoIGAA2iAhoNCAyGRiHh4YhhhhhhoAAAJA/mwxhSsrJjmaa7FI=';

export function startWithTextureProbe(js) {
  return `(() => {
    const probe = new Image();
    function start(__whaleSupportsAvif) { ${js} }
    probe.onload = () => start(probe.naturalWidth === 2 && probe.naturalHeight === 2);
    probe.onerror = () => start(false);
    probe.src = 'data:image/avif;base64,${probeBytes}';
  })();`;
}

export function writeWebpFallbacks(directory, fallbacks) {
  const output = path.join(directory, 'textures');
  fs.mkdirSync(output, { recursive: true });
  const missing = [];
  for (const [name, source] of fallbacks) {
    const destination = path.join(output, name);
    if (!fs.existsSync(destination)) missing.push([source, destination]);
  }
  if (missing.length) {
    // Transcode the actual packed image to preserve its dimensions, alpha, and atlas UVs.
    const program = `
import json, os, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

def convert(pair):
    source, destination = pair
    with tempfile.NamedTemporaryFile(dir=Path(destination).parent, delete=False) as handle:
        temp = handle.name
    try:
        with Image.open(source) as image:
            image.save(temp, format="WEBP", quality=88, method=4)
        os.replace(temp, destination)
    finally:
        Path(temp).unlink(missing_ok=True)

with ThreadPoolExecutor(max_workers=2) as workers:
    list(workers.map(convert, json.loads(sys.stdin.buffer.read())))
`;
    const result = spawnSync('python', ['-c', program], { input: JSON.stringify(missing), encoding: 'utf8' });
    if (result.status !== 0) throw new Error('Cannot generate WebP textures. Python with AVIF-capable Pillow is required.\n' + (result.stderr || result.error || ''));
  }
  console.log(`WebP fallback: ${fallbacks.size} textures, ${missing.length} generated.`);
}

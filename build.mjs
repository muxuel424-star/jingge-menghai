import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { whaleTextures, startWithTextureProbe, writeWebpFallbacks } from './tools/whale-textures.mjs';

const whale = process.argv.includes('--whale');
const entry = whale ? 'src/expedition-main.js' : 'src/ocean/main.js';
const style = whale ? 'src/ui/explore.css' : 'src/ocean/ui/style.css';
const bundle = fallbacks => esbuild.build({
  plugins: whale ? [whaleTextures(fallbacks)] : [],
  entryPoints: [entry], bundle: true, format: 'iife', minify: true,
  write: false, metafile: whale, target: 'es2022', legalComments: 'none', loader: { '.avif': 'dataurl', '.webp': 'dataurl', '.mp4': 'dataurl', '.mp3': 'dataurl' },
});
const result = await bundle();
const readText = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const css = readText(style);
const template = readText(whale ? 'whale.html' : 'index.html')
  .replace('<link rel="stylesheet" href="./' + style + '">', () => '<style>\n' + css + '\n</style>');
const renderHtml = js => template.replace('<script type="module" src="./' + entry + '"></script>',
  () => '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>');
const html = renderHtml(result.outputFiles[0].text);
const MiB = 1024 ** 2;
const budget = (whale ? 11 : 6) * MiB;
const size = Buffer.byteLength(html);
if (whale) {
  const movies = Object.entries(result.metafile.inputs).filter(([file]) => file.endsWith('.mp4'));
  const movieBytes = movies.reduce((sum, [, input]) => sum + input.bytes, 0);
  console.log(`Embedded video: ${movies.length} clips, ${(movieBytes / MiB).toFixed(2)} / 4 MiB before base64.`);
  if (movieBytes > 4 * MiB) throw new Error('Embedded video exceeds 4 MiB.');
}
const free = budget - size;
const percent = 100 * free / budget;
console.log(`Bundle: ${size} bytes, ${budget / MiB} MiB limit, ${free} bytes of headroom (${percent.toFixed(1)}%).`);
if (free < 0) throw new Error('The single-file game exceeds the bundle limit.');
if (percent < 5) console.warn((process.env.GITHUB_ACTIONS ? '::warning::' : 'Warning: ') + 'Less than 5% of the bundle budget remains.');
fs.mkdirSync('dist', { recursive: true });
const names = whale ? ['鲸歌梦海-自由探索.html'] : ['深海猎场.html', 'play.html'];
for (const name of names) fs.writeFileSync('dist/' + name, html);
console.log(names.map(name => 'dist/' + name).join(' + '), (size / MiB).toFixed(2), 'MiB');
if (process.argv.includes('--pages')) {
  const directory = whale ? 'docs/explore' : 'docs';
  fs.mkdirSync(directory, { recursive: true });
  let publishedHtml = html;
  if (whale) {
    const fallbacks = new Map();
    const pages = await bundle(fallbacks);
    publishedHtml = renderHtml(startWithTextureProbe(pages.outputFiles[0].text));
    const publishedSize = Buffer.byteLength(publishedHtml);
    if (publishedSize > budget) throw new Error('The Pages entry exceeds the bundle limit.');
    writeWebpFallbacks(directory, fallbacks);
    console.log(`Pages entry: ${publishedSize} bytes, ${budget - publishedSize} bytes of headroom.`);
  }
  fs.writeFileSync(directory + '/index.html', publishedHtml);
  fs.writeFileSync('docs/.nojekyll', '');
  console.log(directory + '/index.html');
}
if (process.argv.includes('--serve')) await import('./tools/serve.cjs');

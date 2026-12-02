import * as esbuild from 'esbuild';
import fs from 'node:fs';
import { whaleTextures } from './tools/whale-textures.mjs';

const whale = process.argv.includes('--whale');
const entry = whale ? 'src/expedition-main.js' : 'src/ocean/main.js';
const style = whale ? 'src/ui/explore.css' : 'src/ocean/ui/style.css';
const result = await esbuild.build({
  plugins:whale?[whaleTextures]:[],
  entryPoints: [entry], bundle: true, format: 'iife', minify: true,
  write: false, target: 'es2022', legalComments: 'none', loader: { '.avif': 'dataurl', '.webp': 'dataurl', '.mp4': 'dataurl', '.mp3': 'dataurl' },
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(style, 'utf8');
const html = fs.readFileSync(whale ? 'whale.html' : 'index.html', 'utf8')
  .replace('<link rel="stylesheet" href="./' + style + '">', () => '<style>\n' + css + '\n</style>')
  .replace('<script type="module" src="./' + entry + '"></script>', () => '<script>' + js + '</script>');
const budget = whale ? 9 : 6;
if (Buffer.byteLength(html) > budget * 1048576) throw new Error(`The single-file game exceeds the ${budget} MiB budget.`);
fs.mkdirSync('dist', { recursive: true });
const names = whale ? ['鲸歌梦海-自由探索.html'] : ['深海猎场.html', 'play.html'];
for (const name of names) fs.writeFileSync('dist/' + name, html);
console.log(names.map(name => 'dist/' + name).join(' + '), (Buffer.byteLength(html) / 1048576).toFixed(2), 'MB');
if (process.argv.includes('--pages') && !whale) {
  fs.mkdirSync('docs', { recursive: true }); fs.writeFileSync('docs/index.html', html); fs.writeFileSync('docs/.nojekyll', '');
  console.log('docs/index.html');
}
if (process.argv.includes('--serve')) await import('./tools/serve.cjs');

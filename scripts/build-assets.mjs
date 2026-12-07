import { copyFile, mkdir } from 'node:fs/promises';

const assets = ['index.html', 'preguntas.html', 'wiki.css', 'wiki.js', 'search.mjs', 'knowledge.json', 'wiki.md'];
const output = new URL('../dist/', import.meta.url);
await mkdir(output, { recursive: true });
await Promise.all(assets.map(asset =>
  copyFile(new URL('../' + asset, import.meta.url), new URL(asset, output))
));

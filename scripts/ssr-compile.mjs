import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { compile } from 'svelte/compiler';

const srcFile = resolve('src/Console.svelte');
const outFile = resolve('src/console/Console.ssr.js');

const src = await readFile(srcFile, 'utf8');
const { js, warnings } = compile(src, {
  filename: 'Console.svelte',
  generate: 'ssr',
  format: 'esm',
  css: false,
  hydratable: false,
  dev: false
});
if (warnings?.length) {
  console.warn('[svelte-ssr warnings]');
  for (const w of warnings) console.warn(w.message);
}
await mkdir(dirname(outFile), { recursive: true });
await writeFile(outFile, js.code);
console.log('✔ wrote', outFile);

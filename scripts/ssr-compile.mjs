import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { compile } from 'svelte/compiler';

const SRC_DIR = path.resolve('src');
const OUT_DIR = path.resolve('src/console/ssr');

async function* walk(dir) {
  for (const dirent of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, dirent.name);
    if (dirent.isDirectory()) {
      // skip our output dir and node_modules
      if (p.startsWith(OUT_DIR) || dirent.name === 'node_modules') continue;
      yield* walk(p);
    } else if (dirent.isFile() && dirent.name.endsWith('.svelte')) {
      yield p;
    }
  }
}

function rewriteSvelteImports(code) {
    const toSSR = (spec) => {
      let s = spec.replace(/\.svelte$/i, '.ssr.js');
      // If it doesn't start with ./, ../, /, a protocol (foo:), or alias (#,@),
      // treat it as relative and prefix "./" so Node can resolve it.
      if (!/^(?:\.{1,2}\/|\/|[a-zA-Z]+:|#|@)/.test(s)) {
        s = './' + s;
      }
      return s;
    };
  
    return code
      // import X from '...'
      .replace(/(\bfrom\s+['"])([^'"]+\.svelte)(['"])/g,
        (_, a, spec, z) => a + toSSR(spec) + z)
      // export { ... } from '...'
      .replace(/(\bexport\s+[^;]*\s+from\s+['"])([^'"]+\.svelte)(['"])/g,
        (_, a, spec, z) => a + toSSR(spec) + z)
      // side-effect import '...'
      .replace(/(\bimport\s+['"])([^'"]+\.svelte)(['"])/g,
        (_, a, spec, z) => a + toSSR(spec) + z);
  }

const files = [];
for await (const file of walk(SRC_DIR)) files.push(file);

let ok = 0;
for (const inFile of files) {
  const src = await readFile(inFile, 'utf8');
  const { js, warnings } = compile(src, {
    filename: path.relative(SRC_DIR, inFile),
    generate: 'ssr',
    format: 'esm',
    css: false,
    hydratable: false,
    dev: false
  });
  if (warnings?.length) {
    for (const w of warnings) console.warn('[svelte-ssr]', w.message, 'at', inFile);
  }

  let out = rewriteSvelteImports(js.code);

  const rel = path.relative(SRC_DIR, inFile).replace(/\.svelte$/, '.ssr.js');
  const outFile = path.join(OUT_DIR, rel);
  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, out);
  ok++;
}
console.log(`✔ Compiled ${ok} Svelte components → ${OUT_DIR}`);

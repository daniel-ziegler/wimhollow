// node concept/walk/build.mjs PICTURES OUT : puts the page together. PICTURES is what bake.cjs made.
import { build } from 'vite'; import { cpSync, mkdirSync, readdirSync } from 'node:fs'; import { join } from 'node:path';
const [, , from, out] = process.argv, here = import.meta.dirname; mkdirSync(out, { recursive: true });
await build({ configFile: false, logLevel: 'warn', root: here, publicDir: false, define: { __TRY__: '""', __BUILD__: '"x"' }, build: { outDir: out, emptyOutDir: false, assetsInlineLimit: 1e8, target: 'es2022', lib: { entry: join(here, 'play.js'), formats: ['es'], fileName: () => 'play.js' } } });
cpSync(join(here, 'index.html'), join(out, 'index.html')); for (const f of readdirSync(from)) if (/^(color|depth|plant|move)-\d+\.webp$|^ground\.png$/.test(f)) cpSync(join(from, f), join(out, f));

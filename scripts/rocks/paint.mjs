// "node scripts/rocks/paint.mjs" paints rocks.webp, shore.webp, the bag's stone.webp the path's slabs.webp and slab-ids.png, and the ruin's walls.webp, floor.webp and tablet.webp, and everything in waterfall/ again, or only those you name: "paint.mjs slabs ids". It needs Playwright with Chromium, which cloud sessions have.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url)), find = createRequire(import.meta.url);
let playwright;
try { playwright = find('playwright'); } catch { playwright = find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); }

const FILES = { rocks: 'src/client/view/forest/rocks.webp', shore: 'src/client/view/forest/shore.webp', stone: 'src/client/ui/items/stone.webp', slabs: 'src/client/view/forest/slabs.webp', ids: 'src/client/view/forest/slab-ids.png', walls: 'src/client/view/ruin/walls.webp', floor: 'src/client/view/ruin/floor.webp', tablet: 'src/client/view/ruin/tablet.webp', ring: 'src/client/view/shrine/ring.webp', ...Object.fromEntries(['falls', 'fallsDepth', 'spring', 'springDepth'].map(name => [name, `src/client/view/waterfall/${name}.webp`])), water: 'src/client/view/waterfall/water.json', feet: 'src/rules/rock-feet.json', boulders: 'src/rules/boulder-feet.json' }, named = process.argv.slice(2);
const made = await build({ root, configFile: false, logLevel: 'warn', build: { write: false, target: 'es2022', lib: { entry: `${root}scripts/rocks/page.js`, formats: ['iife'], name: 'rocks' } }, plugins: [{ name: 'no-pictures-yet', enforce: 'pre', resolveId: id => (/\.(webp|png)$/.test(id) ? '\0none' : null), load: id => (id === '\0none' ? 'export default ""' : null) }] });
const code = [made].flat()[0].output[0].code, browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
page.on('pageerror', e => { throw e; }); page.on('console', m => { if (m.type() === 'error' || m.type() === 'log') console.log(m.text()); });
await page.addScriptTag({ content: code });
for (const [name, file] of Object.entries(FILES)) {
  // What stops people belongs to a land that people may live in, so it is only worked out again when you name it.
  if (named.length ? !named.includes(name) : name === 'feet' || name === 'boulders') continue;
  if (file.endsWith('.json')) { writeFileSync(root + file, await page.evaluate(n => JSON.stringify(window.pictures[n]()), name)); console.log(file); continue; }
  const url = await page.evaluate(([n, kind]) => window.pictures[n]().toDataURL(kind, 0.9), [name, file.endsWith('.png') ? 'image/png' : 'image/webp']);
  writeFileSync(root + file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  console.log(file);
}
await browser.close();

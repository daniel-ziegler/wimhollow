// "node scripts/items/paint.mjs bloom_staff raindrop" draws the bag pictures of those items from their shapes, and the white outline of any that have a recipe.
// With --flat it draws a long weapon lying down for the patchwork, into items/parts/.
// Without names it draws all items of worlds with gear, except for patches: their pictures are drawn by hand (docs/guide/gear.md). It needs Playwright with Chromium, which cloud sessions have.
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url)), find = createRequire(import.meta.url);
let playwright;
try { playwright = find('playwright'); } catch { playwright = find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); }

const made = await build({ root, configFile: false, logLevel: 'warn', define: { __TRY__: '""', __BUILD__: '""', __LINK__: '""' }, build: { write: false, target: 'es2022', lib: { entry: `${root}scripts/items/page.ts`, formats: ['iife'], name: 'items' } }, plugins: [{ name: 'no-pictures', enforce: 'pre', resolveId: id => (/\.(webp|png)$/.test(id) ? '\0none' : null), load: id => (id === '\0none' ? 'export default ""' : null) }] });
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
page.on('pageerror', e => { throw e; }); page.on('console', m => { if (m.type() === 'error') console.log(m.text()); });
await page.addScriptTag({ content: [made].flat()[0].output[0].code });
const [GEAR_ITEMS, GEAR_RECIPES] = await page.evaluate(() => JSON.parse(JSON.stringify(window.all)));
const flat = process.argv.includes('--flat'), named = process.argv.slice(2).filter(a => a !== '--flat'), made2 = new Set([...Object.values(GEAR_RECIPES).map(r => r.makes), 'workbench', 'storage_chest']);
for (const item of named.length ? named : Object.keys(GEAR_ITEMS).filter(i => GEAR_ITEMS[i].group !== 'weapons' || GEAR_ITEMS[i].wear)) {
  if (flat) { const url = await page.evaluate(i => window.draw(i, false, true), item); writeFileSync(`${root}src/client/ui/items/parts/${item}.webp`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); continue; }
  for (const outlined of made2.has(item) ? [false, true] : [false]) {
    const url = await page.evaluate(([i, o]) => window.draw(i, o), [item, outlined]);
    writeFileSync(`${root}src/client/ui/items/${item}${outlined ? '-line' : ''}.webp`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  }
  console.log(item, ...await page.evaluate(i => window.weigh(i), item));
}
await browser.close();

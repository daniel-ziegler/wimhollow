// "node scripts/rocks/paint.mjs" paints rocks.webp, shore.webp and the bag's stone.webp again. It needs Playwright with Chromium, which cloud sessions have.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url)), find = createRequire(import.meta.url);
let playwright;
try { playwright = find('playwright'); } catch { playwright = find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); }

const FILES = { rocks: 'src/client/view/forest/rocks.webp', shore: 'src/client/view/forest/shore.webp', stone: 'src/client/ui/items/stone.webp' };
const made = await build({ root, configFile: false, logLevel: 'warn', build: { write: false, target: 'es2022', lib: { entry: `${root}scripts/rocks/page.js`, formats: ['iife'], name: 'rocks' } }, plugins: [{ name: 'no-pictures-yet', enforce: 'pre', resolveId: id => (id.endsWith('.webp') ? '\0none' : null), load: id => (id === '\0none' ? 'export default ""' : null) }] });
const code = [made].flat()[0].output[0].code, browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
page.on('pageerror', e => { throw e; }); page.on('console', m => { if (m.type() === 'error') console.error(m.text()); });
await page.addScriptTag({ content: code });
for (const [name, file] of Object.entries(FILES)) {
  const url = await page.evaluate(n => window.pictures[n]().toDataURL('image/webp', 0.9), name);
  writeFileSync(root + file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  console.log(file);
}
await browser.close();

// "node scripts/small-ruins/paint.mjs" paints every small ruin again, or only those you name: "paint.mjs woods lake". It writes src/client/view/small-ruins/ (pictures and drawing.json) and src/rules/small-ruins-solid.json, which says what stops people there.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('../../', import.meta.url)), find = createRequire(import.meta.url), OUT = `${root}src/client/view/small-ruins/`, SOLID = `${root}src/rules/small-ruins-solid.json`;
let playwright; try { playwright = find('playwright'); } catch { playwright = find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); }
const read = file => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}), save = (file, all) => writeFileSync(file, `{\n${Object.entries(all).map(([id, v]) => `"${id}": ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
for (const file of [`${OUT}drawing.json`, SOLID]) if (!existsSync(file)) writeFileSync(file, '{}\n');
const made = await build({ root, configFile: false, logLevel: 'warn', build: { write: false, target: 'es2022', lib: { entry: `${root}scripts/small-ruins/page.ts`, formats: ['iife'], name: 'ruins' } }, define: { __LINK__: '""', __ALPHA__: 'false', __TRY__: '""', __BUILD__: '"x"' }, plugins: [{ name: 'no-pictures-yet', enforce: 'pre', resolveId: id => (/\.(webp|png)$/.test(id) ? '\0empty' : null), load: id => (id === '\0empty' ? 'export default ""' : null) }] });
const browser = await playwright.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
page.on('pageerror', e => console.log(`ERR ${e.stack}`)); page.on('console', m => { if (m.type() === 'error') console.log(m.text().slice(0, 900)); });
await page.addScriptTag({ content: [made].flat()[0].output[0].code });
const ids = process.argv.length > 2 ? process.argv.slice(2) : ['woods', 'hollow', 'spool', 'shore', 'birches', 'giants', 'brook', 'flowers', 'caps', 'shelves', 'puffs', 'glow', 'foot', 'larch', 'bridges', 'springs', 'firs', 'lake', 'crystal', 'peaks'];
for (const id of ids) {
  const began = Date.now(), all = await page.evaluate(i => window.paintRuin(i), id);
  for (const what of ['color', 'near', 'read', 'water']) if (all[what]) writeFileSync(`${OUT}${id}-${what}.webp`, Buffer.from(all[what].split(',')[1], 'base64'));
  // Read again each time, so that two of these can run at once.
  save(`${OUT}drawing.json`, { ...read(`${OUT}drawing.json`), [id]: all.drawing }); save(SOLID, { ...read(SOLID), [id]: all.solids });
  console.log(id, `${Date.now() - began} ms`, all.solids.length, 'solid,', all.drawing.shades.length, 'shades, letters', all.size, all.lines.join(' / '));
}
await browser.close();

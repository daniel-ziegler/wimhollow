// "npm run smooth" fails when dragging a patch has become heavy again. GitHub runs it after each merge.
// Computers differ too much for a limit in milliseconds, so it counts what the browser has to do: how many elements each step draws anew, and how many it styles again.
// If the first is too high, something in client/ui/features/patchwork.ts draws everything instead of only what changed (drawnIn in client/ui/drawn.ts).
// If the second is, look for a new style with :has() that is about much of the page. Written as `body:has(…)` or `#hud:has(…)` it costs nothing, see scripts/states.ts.
// "npm run smooth -- http://localhost:8787/" tries a game that runs already.
import { readFileSync } from 'node:fs';
import { serveBuilt } from './built.mjs';
import { open, SIZES } from './look.mjs';

/** The most elements for one step. In December 2026 the most were about 710 and 530, and before it was made smooth 2100 and 3000. */
const MOST = { drawn: 1000, styled: 2000 };
SIZES.desk = { width: 1440, height: 860 };

const given = process.argv.find(a => a.startsWith('http')), built = given ? null : await serveBuilt(), url = given ?? `${built.url}/`;
const game = await open(url, { out: '/tmp/smooth' }), { page, loaded } = await game.player('smooth');
await page.goto(`${url}?test=patch-tips`); await page.waitForSelector('canvas'); await loaded(); await page.waitForTimeout(1200);
const browser = page.context().browser(), board = page.locator('#bag .patchwork');
for (let i = 0; i < 3 && !await board.isVisible(); i++) { await page.keyboard.press('p'); await page.waitForTimeout(900); }
await page.getByRole('button', { name: 'Full board' }).click(); await page.waitForTimeout(900);
// The sliders would lie over the list of patches, where they stay open beside it.
const fold = page.getByRole('button', { name: 'Fold the left side away' });
if (await fold.isVisible()) { await fold.click(); await page.waitForTimeout(400); }
await page.evaluate(() => {
  window.drawn = 0;
  new MutationObserver(all => { for (const m of all) for (const n of m.addedNodes) if (n instanceof Element) window.drawn += 1 + n.querySelectorAll('*').length; }).observe(document.querySelector('.patchwork'), { childList: true, subtree: true });
});
const square = (x, y) => page.evaluate(([x, y]) => { const svg = document.querySelector('.patchwork .cloths'), { left, top, width } = svg.getBoundingClientRect(), one = width / svg.viewBox.baseVal.width; return [left + (x * 64 + 38) * one, top + (y * 64 + 38) * one]; }, [x, y]);
const patch = page.locator('.patchwork .tray [data-spare]').nth(4);
await patch.scrollIntoViewIfNeeded();
const { x, y, width, height } = await patch.boundingBox(), from = [x + width / 2, y + height / 2];
await page.mouse.move(...from); await page.waitForTimeout(500);

const places = [await square(1, 2), await square(2, 2), await square(4, 4)];
const steps = [
  ['Pressing a patch in the list', () => page.mouse.down()],
  ['Beginning to drag it', () => page.mouse.move(from[0] + 9, from[1] + 3)],
  ['Onto the board', () => page.mouse.move(...places[0])],
  ['One square on', () => page.mouse.move(...places[1])],
  ['Turning it', () => page.mouse.wheel(0, 120)],
  ['Further on', () => page.mouse.move(...places[2])],
  ['Letting go', () => page.mouse.up()],
];
let most = 0;
for (const [name, run] of steps) {
  await page.evaluate(() => { window.drawn = 0; });
  await browser.startTracing(page, { path: '/tmp/smooth.json', categories: ['devtools.timeline', 'blink'] });
  await run(); await page.waitForTimeout(350);
  await browser.stopTracing();
  // The rest of the game styles something in every picture too, so only the largest counts.
  const styled = Math.max(0, ...JSON.parse(readFileSync('/tmp/smooth.json', 'utf8')).traceEvents.filter(e => e.name === 'UpdateLayoutTree').map(e => e.args.elementCount ?? 0)), drawn = await page.evaluate(() => window.drawn);
  most = Math.max(most, drawn);
  const heavy = drawn > MOST.drawn || styled > MOST.styled;
  console.log(`${heavy ? 'TOO HEAVY ' : ''}${name}: ${drawn} elements drawn, ${styled} styled`);
  if (heavy) process.exitCode = 1;
}
if (process.exitCode) console.log(`At most ${MOST.drawn} drawn and ${MOST.styled} styled in one step. The first lines of scripts/smooth.mjs say where to look.`);
if (!most) { console.log('Nothing was dragged, so this says nothing. Does something lie over the list of patches?'); process.exitCode = 1; }
if (game.errors.length) process.exitCode = 1;
await game.close(); built?.close();

// "npm run thumbs" fails when a button that people need to play is missing on a phone, stands outside its screen or lies under something else. GitHub runs it after each merge into dev. Run "npm run build" first.
// It opens the game on a phone held upright and one on its side, and there looks at the buttons of every weapon that has a right click, one after the other. That is what went wrong once: a style for
// the harp pushed the button for the right click off every phone's screen, and nothing else noticed (PR 2308).
// A new button that people can't play without belongs into ALWAYS or PLACES. `npm run thumbs -- --pictures folder` also saves how the screens look.
import { mkdirSync, readFileSync } from 'node:fs';
import { serveBuilt } from './built.mjs';
import { open } from './look.mjs';

/** With any weapon in hand: how each is found in the page, and what it is for. */
const ALWAYS = { '#punch': 'attack', '#offhand': 'right click', '#dash': 'dash', '#pendant': 'pendant' };
/** More buttons, each where it shows up: the address, and what has to be there. All of `ALWAYS` too. */
const PLACES = {
  'beside a workbench': ['test=thumbs&time=day&wear=moonsliver,leather_boots,yellow_pendant&bag=pickaxe_stone,axe_stone,pail,builders_wand,homeward_button,branch*9&put=workbench', {
    '.over': 'use what is beside you', '.unfold': 'inventory', '#menus .menu, #hotbar .menu': 'menus', '#worn .for-weapon .slot': 'weapon', '#hotbar .strap .slot': 'item bar', '#worn .kit .slot': 'tools', '#menu-way': 'menu', '#homeward': 'go home',
  }],
  'with the Spirit Mount': ['stage=statue&time=day', { '#steed': 'ride', '#map .opener': 'map', '#menu-way': 'menu' }],
};
const SIZES = ['phone', 'wide'], READY_MS = 1500, AFTER_MS = 500;
/** Every weapon with a right click, from the list that the game itself uses. */
const WEAPONS = [...readFileSync(new URL('../src/rules/clicks.ts', import.meta.url), 'utf8').matchAll(/^ {2}(\w+): \{ left: .*right: \{/gm)].map(found => found[1]);

/** In the page: what is wrong with each of these buttons. */
function faults(wanted) {
  const wrong = [];
  for (const [find, use] of Object.entries(wanted)) {
    const all = [...document.querySelectorAll(find)].filter(e => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width);
    if (!all.length) { wrong.push(`${use} (${find}) is missing`); continue; }
    for (const e of all) {
      const b = e.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
      if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) { wrong.push(`${use} (${find}) stands outside the screen, at ${Math.round(b.x)}, ${Math.round(b.y)}`); continue; }
      // Its middle, and halfway to each side, where a thumb lands too.
      for (const [dx, dy] of [[0, 0], [-.25, 0], [.25, 0], [0, -.25], [0, .25]]) {
        const top = document.elementFromPoint(x + dx * b.width, y + dy * b.height);
        if (top && !e.contains(top)) { const by = top.closest('[id], button') ?? top; wrong.push(`${use} (${find}) lies under ${by.id ? `#${by.id}` : `.${by.className}`}`); break; }
      }
    }
  }
  return wrong;
}

const given = process.argv.slice(2), at = given.indexOf('--pictures'), pictures = at < 0 ? '' : given[at + 1], from = Date.now(), wrong = new Map(), broken = [];
if (pictures) mkdirSync(pictures, { recursive: true });
const server = await serveBuilt(); let looked = 0;
const visit = async (size, name, link, does) => {
  const game = await open(`${server.url}/version.json`, { out: '/tmp/thumbs' });
  try {
    const { page } = await game.player(name, size);
    await page.goto(`${server.url}/?${link}`); await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120_000 }); await page.waitForTimeout(READY_MS);
    // What only the team has may lie anywhere.
    await page.addStyleTag({ content: '.feel-tab, #feel-lab, .stages, #stages, #go-to, #write-note { display: none !important; } *, *::before, *::after { transition: none !important; }' });
    const look = async (what, wanted) => { looked++; for (const fault of await page.evaluate(faults, wanted)) { const held = `${size === 'phone' ? 'upright' : 'on its side'}: ${fault}`; wrong.set(held, [...(wrong.get(held) ?? []), what]); } if (pictures) await page.screenshot({ path: `${pictures}/${size}-${what.replace(/\W+/g, '-')}.png`, timeout: 90_000 }); };
    await does(page, look);
    if (game.errors.length) return `${name}: the page had an error`;
  } catch (error) { return `${name}: ${error.message.split('\n')[0]}`; } finally { await game.close(); }
  return '';
};
const jobs = SIZES.flatMap(size => [
  // The lab's own buttons put each weapon on.
  [size, 'weapons', 'test=feel&time=day', async (page, look) => { for (const weapon of WEAPONS) {
    if (!await page.evaluate(id => { const b = document.querySelector(`.pick[data-tip="${id}"]`); b?.click(); return !!b; }, weapon)) throw new Error(`the lab has no button for ${weapon}`);
    await page.waitForFunction(id => document.querySelector('#worn .for-weapon .slot')?.dataset.tip === id, weapon, { timeout: 10_000 }); await page.waitForTimeout(AFTER_MS); await look(weapon, ALWAYS);
  } }],
  ...Object.entries(PLACES).map(([name, [link, more]]) => [size, name, link, (_, look) => look(name, { ...ALWAYS, ...more })]),
]);
await Promise.all([0, 1].map(async () => { for (let job; (job = jobs.shift());) {
  // A slow computer may miss something once, so whatever couldn't be looked at gets a second try.
  if (await visit(...job)) { const again = await visit(...job); if (again) broken.push(`${job[0]}, ${again}`); }
} }));
server.close();
// The same fault with many weapons is one line.
const lines = [...wrong].map(([fault, all]) => `${fault}, with ${[...new Set(all)].slice(0, 3).join(', ')}${all.length > 3 ? ` and ${all.length - 3} more` : ''}`);
for (const line of lines) console.log(`CAN'T TAP  ${line}`);
for (const b of broken) console.log(`COULDN'T LOOK  ${b}`);
if (process.env.GITHUB_ACTIONS) for (const line of [...lines, ...broken]) console.log(`::error::${line}`);
console.log(`${WEAPONS.length} weapons, ${looked} screens, ${lines.length} buttons out of reach (${Math.round((Date.now() - from) / 1000)} s)`);
process.exit(lines.length || broken.length || !WEAPONS.length ? 1 : 0);

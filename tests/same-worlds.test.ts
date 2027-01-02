// The world that everyone shares and a world for friends are the same game, so that a playtest in one says something about the other. Once the shared one
// showed the whole map and opened every waystone, and nobody knew until a group played there.
// If this fails, make the new thing the same in both, or put it behind DEV (client/ui/features/screen.ts). Only tools, the way in and the reset may differ.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { UNLIKE_SHARED } from '../src/rules/friends';
import { HOME } from '../src/rules/lands';
import { MAX_PLAYERS } from '../src/rules/config';
import { makeNewWorld } from '../src/server/new-world';

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
async function page(address: string, host = 'prototype-wimhollow.example.workers.dev', devMode = false) {
  vi.resetModules();
  const { search } = new URL(address, `https://${host}`);
  vi.stubGlobal('__TRY__', ''); vi.stubGlobal('__LINK__', ''); vi.stubGlobal('location', { search, hostname: host, protocol: 'https:' });
  vi.stubGlobal('localStorage', { getItem: (key: string) => (devMode && key === 'dev-mode' ? 'on' : null), setItem() {}, removeItem() {} });
  const { WORLD } = await import('../src/client/address'), { JUMPS, WHOLE } = await import('../src/client/played'), { BEGINS } = await import('../src/client/intro');
  return { WORLD, JUMPS, WHOLE, BEGINS };
}

it('opens the same game at the plain address, alone and with friends', async () => {
  const friends = await page('/?alpha&friends=abc');
  expect(friends).toEqual({ WORLD: HOME, JUMPS: false, WHOLE: false, BEGINS: true });
  expect(await page('/')).toEqual(friends);
  expect(await page('/?solo')).toEqual(friends);
  // The team still gets its helps by asking for them.
  expect(await page('/?whole')).toMatchObject({ JUMPS: true, WHOLE: true });
  expect(await page('/', undefined, true)).toMatchObject({ JUMPS: true, WHOLE: true });
  expect(await page('/?alone')).toMatchObject({ JUMPS: true, WHOLE: true });
  expect(await page('/?whole', 'wimhollow.example.workers.dev')).toMatchObject({ JUMPS: false, WHOLE: false });
});

it('starts both with the same things, recipes and notes', () => {
  // Nothing but tools, the reset and what the team gets to read.
  expect(UNLIKE_SHARED).toStrictEqual({ testing: false, attempts: undefined, think: undefined, startOver: undefined, bringBack: undefined, most: MAX_PLAYERS });
  const { testing: _, ...shared } = makeNewWorld(HOME, undefined, undefined, undefined, true), { testing: __, ...friends } = makeNewWorld(HOME, undefined, undefined, undefined, false);
  expect(shared.things.length).toBeGreaterThan(100);
  expect(shared).toEqual(friends);
});

/** Every file below a folder that asks for one of these words, leaving out imports and comments. In the page only those that have them from address.ts. */
function asking(folder: string, words: RegExp, from = ''): string[] {
  return (readdirSync(folder, { recursive: true }) as string[]).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.ts')).filter(f => {
    const text = readFileSync(join(folder, f), 'utf8');
    return text.includes(from) && text.split('\n').some(line => !/^\s*(import|\/\/|\/?\*)/.test(line) && words.test(line));
  });
}
/** What each of them asks it for. Add a file only for something that doesn't change the game for whoever plays. */
const PAGE: Readonly<Record<string, string>> = {
  'address.ts': 'finds out which kind it is', 'played.ts': 'the helps for looking a world over, which nobody gets unasked', 'main.ts': 'the way in and out, and what is recorded', 'intro.ts': 'the beginning, which the first test compares',
  'speed-watch.ts': 'speeds for the team', 'makings/new-sounds.ts': 'only by the address', 'ui/dev-mode.ts': 'dev mode', 'ui/notes.ts': 'notes to Claude', 'ui/report.ts': 'the Feedback button', 'ui/speed.ts': 'F2', 'ui/opens-window.ts': 'only by the address',
  'ui/features/bag.ts': 'only by the address', 'ui/features/trader.ts': 'only by the address', 'ui/features/goals.ts': 'in which box the browser keeps them', 'ui/features/testing.ts': 'the reset', 'ui/features/folk.ts': 'who answers, while FOLK is off',
};
const RULES: Readonly<Record<string, string>> = {
  'adventure.ts': 'leaves out the test tools', 'features/homeward.ts': 'only for a page with the whole map', 'features/waystones.ts': 'only for a page with the whole map', 'features/tips.ts': 'only for ?tips', 'features/rose.ts': 'a test tool', 'features/levels.ts': 'a test tool',
  'features/guide.ts': 'a test tool', 'features/rain.ts': 'a test tool', 'features/build.ts': 'a test tool', 'features/farming.ts': 'a test tool',
};
it('asks which kind of world it is only where that changes nothing for whoever plays', () => {
  expect(asking('src/client', /\b(OURS|AS_ALPHA|KEEPS|SOLO)\b/, "/address'").filter(f => !PAGE[f])).toEqual([]);
  expect(asking('src/rules', /\.testing\b/).filter(f => !RULES[f])).toEqual([]);
});

// V opened Cooking and called the Spirit Mount at once, so whoever came first in the list of features had it, and the other's button lied.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { KEY } from '../src/client/keys';

/** Walking, using, putting away, the pendant, punching and notes. */
const ELSEWHERE = [...'WASDEQFJN'];
/** Those that use such a key for something of their own, only while their window or tooltip is open, or in the sound lab, which takes keys before the game does. */
const ONLY_WHILE_OPEN = ['client/keys.ts', 'client/errand.ts', 'client/input.ts', 'client/ui/notes.ts', 'client/ui/sounds/page.ts', 'client/ui/brief.ts', 'client/ui/features/crafting.ts', 'client/ui/features/bag.ts', 'client/ui/features/tray.ts', 'client/ui/features/knacks.ts'];

it('gives no key to two things', () => {
  const all = [...Object.values(KEY), ...ELSEWHERE];
  expect(all.filter((key, i) => all.indexOf(key) !== i)).toEqual([]);
});
it('has every feature take these keys from the list in keys.ts', () => {
  const taken = new RegExp(`'Key[${Object.values(KEY).join('')}]'`);
  const files = readdirSync('src/client', { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.ts')).map(file => `client/${file.replaceAll('\\', '/')}`);
  expect(files.filter(file => !ONLY_WHILE_OPEN.includes(file) && taken.test(readFileSync(`src/${file}`, 'utf8')))).toEqual([]);
});

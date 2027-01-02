// V opened Cooking and called the Spirit Mount at once, so whoever came first in the list of features had it, and the other's button lied.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { KEY, LAB, SOUND_KEYS } from '../src/client/keys';

/** Walking, using, putting away, the pendant and punching. */
const ELSEWHERE = [...'WASDEQFJ'];
/** Those that use such a key for something of their own, only while their window or tooltip is open, or while the piece or patch in hand turns. board-watch.ts only writes down what people do, and uses no key. */
const ONLY_WHILE_OPEN = ['client/keys.ts', 'client/board-watch.ts', 'client/errand.ts', 'client/input.ts', 'client/ui/brief.ts', 'client/ui/features/crafting.ts', 'client/ui/features/bag.ts', 'client/ui/features/tray.ts', 'client/ui/features/knacks.ts', 'client/ui/features/patchwork.ts', 'client/ui/features/placing.ts', 'client/ui/open-sides.ts', 'client/ui/features/new-board-try.ts'];

const FILES = readdirSync('src/client', { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.ts')).map(file => `client/${file.replaceAll('\\', '/')}`);

/** Every key that a file names, also in patterns such as /^(KeyI|Digit[0-9])$/. */
const keysIn = (file: string) => {
  const text = readFileSync(`src/${file}`, 'utf8'), named = text.match(/\b(?:Key[A-Z]|Digit[0-9]|Bracket(?:Left|Right)|Backslash|Intl\w+|Semicolon|Quote|Backquote|Slash|Comma|Period|Minus|Equal)\b(?=['|)$/])/g) ?? [];
  const sets = [...text.matchAll(/\bKey\[([A-Z]+)\]/g)].flatMap(([, letters]) => [...letters!].map(letter => `Key${letter}`));
  return [...new Set([...named, ...sets])];
};
/** The pages for trying things and the comments. scene.ts is left out, because it presses the game's own keys for a sound. */
const LABS = FILES.filter(file => /^client\/ui\/(notes|newer|to-try|to-test|sides|speed-check)\.ts$|^client\/ui\/sounds\/(?!scene)|\/(slow|[\w-]+-(try|knobs))\.ts$/.test(file));

it('gives no key to two things', () => {
  const all = [...Object.values(KEY), ...ELSEWHERE];
  expect(all.filter((key, i) => all.indexOf(key) !== i)).toEqual([]);
});
it('has every feature take these keys from the list in keys.ts', () => {
  const taken = new RegExp(`'Key[${Object.values(KEY).join('')}]'`);
  expect(FILES.filter(file => !ONLY_WHILE_OPEN.includes(file) && taken.test(readFileSync(`src/${file}`, 'utf8')))).toEqual([]);
});
it('gives the pages for trying things and the comments only keys that the game never uses: B built and dictated at once', () => {
  const game = new Set([...Object.values(KEY).map(key => `Key${key}`), ...ELSEWHERE.map(key => `Key${key}`), ...FILES.filter(file => file !== 'client/keys.ts' && !LABS.includes(file)).flatMap(keysIn)]);
  // Proof that the search finds them: turning a piece, attacking and searching for one.
  expect(['KeyR', 'KeyX', 'Period', 'Slash'].filter(key => !game.has(key))).toEqual([]);
  for (const keys of [LAB, SOUND_KEYS]) {
    const all = Object.values(keys);
    expect(all.filter(key => game.has(key))).toEqual([]);
    expect(new Set(all).size).toBe(all.length);
  }
  // Whatever a lab file listens to by name is one of its keys. E there only folds the text once somebody uses something in the game, and the speed test presses the attack itself. R turns a patch in hand, as on the game's own board.
  const own = new Set<string>([...Object.values(LAB), 'KeyE', 'KeyR', 'Period']);
  expect(LABS.flatMap(file => keysIn(file).filter(key => !own.has(key)).map(key => `${file}: ${key}`))).toEqual([]);
});

// What the address asks for. A page made with "npm run try" has it built in, and ?test=knives stands for a whole situation from test-links.ts.
import { isLone } from '../rules/lone-worlds';
import { SPIRIT } from '../rules/spirit';
import { TEST_LINKS } from './test-links';

const given = new URLSearchParams(__TRY__ || location.search);
/** The situation that this page opens in, or null in the ordinary game. '' is one that the address describes by itself. */
export const TEST: string | null = __TRY__ ? null : given.get('test');
function whole(): URLSearchParams {
  if (TEST === null) return given;
  // Whatever the address says itself goes before what the link stands for.
  const all = new URLSearchParams({ world: 'meadow', time: 'day' });
  for (const [key, value] of [...new URLSearchParams(Object.hasOwn(TEST_LINKS, TEST) ? TEST_LINKS[TEST] : ''), ...given]) all.set(key, value);
  // Always in this page only: a test link never reaches a world that anyone else is in.
  all.set('alone', '');
  return all;
}
export const query = whole();
// Before anything asks what goes in which slot. It only counts on the page for trying fights, where the rules run in this page too.
SPIRIT.on = query.get('show') === 'feel' && query.get('gear') === 'new';
/** Whether this is a world with nothing in it but what the link names. Then the page also leaves out what takes long and can't come up there. */
export const APART = TEST !== null && isLone(query.get('world'));
/** The same as text, for pages that show one thing: `show=mining` and so on. Empty in the ordinary game. */
export const TRY = __TRY__ || (TEST === null ? '' : `?${decodeURIComponent(query.toString())}`);

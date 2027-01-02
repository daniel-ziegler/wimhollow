// What the server says about your levels in every profession but cooking. A new level comes up as a small card.
import { bigsOf, CRAFTS, isBigJump, levelAt, newAt, picksAt, titleOf, type Craft } from '../../rules/professions';
import type { SkillNews } from '../../rules/features/skills';
import { KEY } from '../keys';
import { hands } from '../hands';
import { learned } from '../skills';
import { trades } from '../trades';
import { cookbook, PICK_IT } from './cooking-page';
import { moments } from './moments';
import { picture } from './pictures';

const TOOL = { gathering: 'golden_acorn', farming: 'heartbeet', cooking: 'star_stew' } as const;
const FOUND: Readonly<Record<Craft, string>> = { gathering: 'Every tree, rock and wild plant makes you better at it.', farming: 'Every harvest at home makes you better at it.', cooking: 'Every dish makes you better at it.' };
/** The first time that you did anything of it. Only then is it in the menu (trades.ts). */
export function tellFound(craft: Craft) {
  trades.fresh.add(craft);
  moments.tell({ title: `New profession: ${CRAFTS[craft].name}`, rows: [{ picture: picture(TOOL[craft], false, true), text: FOUND[craft] }], after: hands.touch ? 'It’s in Menus, under Professions.' : `Press ${KEY.professions} to see what it brings.` });
}
export function hearSkill(now: SkillNews) {
  const { craft } = now, before = levelAt(craft, learned[craft]);
  learned[craft] = now.learned;
  if (now.found) tellFound(craft);
  // An open bag shows the levels too.
  cookbook.heard();
  const { level } = now;
  if (!level) return;
  // A large harvest can go past a level with a pick. Then the card is about that one, and says the newer level below it.
  const big = bigsOf(craft).findLast(b => b > before && b <= level), says = big ?? level, row = (at: number, name = picksAt(craft, at)) => ({ picture: picture(TOOL[craft], false, true), name, gains: newAt(craft, at) });
  moments.tell({ title: big ? `${titleOf(craft, big)}!` : `${CRAFTS[craft].name} level ${level}!`, rows: [row(says), ...(level > says && !isBigJump(level) ? [row(level, `Level ${level}`)] : [])], ...(big && { after: PICK_IT }) });
}

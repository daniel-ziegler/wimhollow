// What the server says about your levels in every profession but cooking. A new level comes up as a small card.
import { bigsOf, bringsAt, CRAFTS, isBigJump, levelAt, titleOf } from '../../rules/professions';
import type { SkillNews } from '../../rules/features/skills';
import { hands } from '../hands';
import { learned, trial } from '../skills';
import { cookbook } from './cooking-page';
import { menus } from './menus-on';
import { moments } from './moments';
import { picture } from './pictures';

/** Where people pick. */
const pickIt = () => (menus.small ? hands.touch ? 'Open Menus, then Professions.' : 'Press K for Professions.' : 'Open your bag and click the level at the top.');
const TOOL = { farming: 'pail', gathering: 'golden_acorn' } as const;
export function hearSkill(now: SkillNews) {
  const { craft } = now, before = levelAt(craft, learned[craft]);
  learned[craft] = now.learned;
  // An open bag shows the levels too.
  cookbook.heard();
  const { level } = now;
  if (!level) return;
  // A large harvest can go past a level with a pick. Then the card is about that one, and says the newer level below it.
  const big = bigsOf(craft).findLast(b => b > before && b <= level), says = big ?? level, row = (at: number) => ({ picture: picture(TOOL[craft], false, true), name: bringsAt(craft, at, trial.on) });
  moments.tell({ title: big ? `${titleOf(craft, big)}!` : `${CRAFTS[craft].name} level ${level}!`, rows: [row(says), ...(level > says && !isBigJump(level) ? [{ ...row(level), name: `Level ${level}: ${bringsAt(craft, level, trial.on)}` }] : [])], ...(big && { after: pickIt() }) });
}

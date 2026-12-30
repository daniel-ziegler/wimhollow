// What the server says about your levels in every profession but cooking. A new level comes up as a small card, after chopping or mining once you put the tool down.
import { hands } from '../hands';
import { BIG, bringsAt, CRAFTS, isBigJump, levelAt, titleOf } from '../../rules/professions';
import { menus } from './menus-on';
import type { SkillNews } from '../../rules/features/skills';
import { learned } from '../skills';
import { cookbook } from './cooking-page';
import { moments } from './moments';
import { picture } from './pictures';

/** Where people pick. */
export const pickIt = () => (menus.small ? hands.touch ? 'Open Professions to pick one.' : 'Press K to pick one.' : 'Open your bag and click the level at the top.');
const TOOL = { woodcutting: 'axe_silver', mining: 'pick_silver', farming: 'pail', gathering: 'golden_acorn' } as const;
export function hearSkill(now: SkillNews) {
  const { craft } = now, before = levelAt(learned[craft]);
  learned[craft] = now.learned;
  // An open bag shows the levels too.
  cookbook.heard();
  const { level } = now;
  if (!level) return;
  // A large harvest can go past a level with a pick. Then the card is about that one, and says the newer level below it.
  const big = BIG.findLast(b => b > before && b <= level), says = big ?? level, row = (at: number) => ({ picture: picture(TOOL[craft], false, true), name: bringsAt(craft, at) });
  moments.tell({ title: big ? `${titleOf(craft, big)}!` : `${CRAFTS[craft].name} level ${level}!`, rows: [row(says), ...(level > says && !isBigJump(level) ? [{ ...row(level), name: `Level ${level}: ${bringsAt(craft, level)}` }] : [])], ...(big && { after: pickIt() }) });
}

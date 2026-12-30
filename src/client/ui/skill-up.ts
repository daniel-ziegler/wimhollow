// What the server says about your levels in every profession but cooking. A new level comes up as a small card, after chopping or mining once you put the tool down.
import { hands } from '../hands';
import { BIG, bringsAt, CRAFTS, isBigJump, levelAt, titleOf } from '../../rules/professions';
import { menus } from './menus-on';
import type { Learning, SkillNews } from '../../rules/features/skills';
import { learned } from '../skills';
import { cookbook } from './cooking-page';
import { moments } from './moments';
import { picture } from './pictures';

/** Where people pick. */
export const pickIt = () => (menus.small ? hands.touch ? 'Open Professions to pick one.' : 'Press K to pick one.' : 'Open your bag and click the level at the top.');
const TOOL = { woodcutting: 'axe_silver', mining: 'pick_silver', farming: 'pail', gathering: 'golden_acorn' } as const;
export function hearSkill(now: SkillNews) {
  const { craft } = now;
  learned[craft] = now.learned;
  // An open bag shows the levels too.
  cookbook.heard();
  const { level } = now;
  if (level) moments.tell({ title: isBigJump(level) ? `${titleOf(craft, level)}!` : `${CRAFTS[craft].name} level ${level}!`, rows: [{ picture: picture(TOOL[craft], false, true), name: bringsAt(craft, level) }], ...(isBigJump(level) && { after: pickIt() }) });
}

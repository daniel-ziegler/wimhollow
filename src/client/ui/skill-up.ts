// What the server says about your levels in every profession but cooking. A new level comes up as a small card.
import { bigsOf, CRAFTS, isBigJump, levelAt, newAt, picksAt, titleOf } from '../../rules/professions';
import type { SkillNews } from '../../rules/features/skills';
import { learned } from '../skills';
import { cookbook, PICK_IT } from './cooking-page';
import { moments } from './moments';
import { picture } from './pictures';

const TOOL = { gathering: 'golden_acorn', farming: 'heartbeet' } as const;
export function hearSkill(now: SkillNews) {
  const { craft } = now, before = levelAt(craft, learned[craft]);
  learned[craft] = now.learned;
  // An open bag shows the levels too.
  cookbook.heard();
  const { level } = now;
  if (!level) return;
  // A large harvest can go past a level with a pick. Then the card is about that one, and says the newer level below it.
  const big = bigsOf(craft).findLast(b => b > before && b <= level), says = big ?? level, row = (at: number, name = picksAt(craft, at)) => ({ picture: picture(TOOL[craft], false, true), name, gains: newAt(craft, at) });
  moments.tell({ title: big ? `${titleOf(craft, big)}!` : `${CRAFTS[craft].name} level ${level}!`, rows: [row(says), ...(level > says && !isBigJump(level) ? [row(level, `Level ${level}`)] : [])], ...(big && { after: PICK_IT }) });
}

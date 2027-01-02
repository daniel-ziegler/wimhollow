// Ten scratched tally marks for how hard an enemy camp is, as many of them glowing as it is hard: the same as on the board at its horn (`hardBoard` in view/features/isle-shapes.ts).
import { treasureOf } from '../../rules/features/camp-grounds/treasures';
import { itemInfo } from '../../rules/items';
import { picture } from './pictures';
import { HARDNESS, MARKS } from '../../rules/features/camp-grounds/hardness';
import type { GameIsle } from '../../rules/isles-land';
import './hard-marks.css';
import { rankSign } from '../hover/rank-sign';

/** What the last chest of this camp gives everyone, for innerHTML. Nothing for small camps. */
export function treasureSign(camp: GameIsle): string {
  const has = treasureOf(camp);
  return has ? `<span class="camp-treasure">${picture(has.item, false, true)}<b>${has.many} × ${itemInfo(has.item).name}</b></span>` : '';
}
/** The symbol of its strongest enemy and the marks, for innerHTML. */
export function hardMarks(camp: GameIsle): string {
  const { marks, rank } = HARDNESS[camp], all = Array.from({ length: MARKS }, (_, i) => { const x = 5 + i * 7.5 + (i < MARKS / 2 ? 0 : 5), lean = [1.2, -0.6, 0.8, 1.6, 0][i % 5]!; return `<path d="M${x + lean} 3.5L${x - lean} 18.5"${i < marks ? ' class="on"' : ''}/>`; });
  return `<span class="hard-marks" role="img" aria-label="Difficulty ${marks} of ${MARKS}">${rankSign(rank)}<svg viewBox="0 0 83 22" aria-hidden="true">${all.join('')}</svg></span>`;
}

// What someone reads who clicks a red piece: the reason from the rules, said plainly, and below it what to do about it.
// The reasons themselves are in rules/spots.ts, features/building-plan.ts and furniture.ts. One without a line here shows as it is.
import { NEAR_PUZZLE } from '../../rules/features/building-plan';
import { NOT_BUILDING } from '../../rules/features/in-combat';
import { hands } from '../hands';

/** The ground that a puzzle keeps free, drawn as a red circle (view/features/building.ts) while a piece is refused because of it. */
export const closedGround: { at: { x: number; z: number; radius: number } | null } = { at: null };

/** Nothing turns by itself, so these say what to do where a piece would fit if it were rotated. */
export const WALL_TURNED = 'This wall goes another way', ROOF_TURNED = 'This roof faces another way', FLOOR_TURNED = 'These stairs go another way than this floor';
const PUZZLE = ['This ground belongs to a puzzle', 'It can still be under the grass. Build outside the red circle, or here once everyone has solved it, unless it’s the first puzzle.'] as const, ASIDE = 'Build a little further away';
export const MEANS: Readonly<Record<string, readonly [why: string, help: string]>> = {
  [NOT_BUILDING]: [NOT_BUILDING, 'You can go on as soon as the fight is over'],
  [NEAR_PUZZLE]: PUZZLE, 'Too close to a puzzle or its path': PUZZLE,
  'It would lie over another turned floor': ['Turned floors already cover this ground', 'Take one back first to change it'],
  'It would lie over another turned roof': ['Another turned roof is in the way', 'Take it back first, or build beside it'],
  'Another wall is in the way': ['Another wall is in the way', 'Take it back first, or build beside it'],
  'This ground has to stay free': ['A big fight needs this ground', ASIDE], 'A big fight needs this place': ['A big fight needs this ground', ASIDE],
  'This is where everyone arrives': ['Everyone who joins arrives here', ASIDE],
  'Too close to a rock for mining': ['A rock for mining comes back here', ASIDE], 'A rock grows back here': ['A rock for mining comes back here', ASIDE],
  'A rock is in the way. You can mine it': ['A rock is in the way', 'Mine it with a pickaxe, or build beside it'],
  'Too close to a rare tree': ['A rare tree needs this ground', ASIDE],
  'Something grows back here': ['Something to gather comes back here', ASIDE],
  'A tree, bush or rock is in the way': ['A tree, bush or rock is in the way', 'Build beside it'],
  'Too close to the water': ['The water is too close', 'Build further from the shore'],
  'It’s too steep here': ['The ground is too steep here', 'Build where it’s flat'],
  'Someone is standing here': ['Someone is standing here', 'Wait until they step aside'],
  'You’re standing in the way': ['You’re standing in the way', 'Step aside and try again'],
  'This goes on a wall': ['A window goes on a wall', 'Build a wall first, then point at it'],
  'This goes on a roof': ['This goes on a roof', 'Point at a roof that you built'],
  'A window needs a slope, not the ridge or a corner': ['A roof window needs a slope', 'Point below the top of the roof, away from its corners'],
  'There’s no floor under it': ['A roof up here needs floor under it', 'Lay the floor first'],
  'The stairs need this place': ['People come up the stairs here', 'Leave the space over the stairs open'], 'The stairs come up here': ['People come up the stairs here', 'Lay the floor beside the stairs or past their top step'],
  'Something stands on it': ['Something stands on this floor', 'Take that back first'],
  'Someone is still up there': ['Someone is still upstairs', 'Wait until they come down'],
};
/** The reason and what helps, each on a line of its own. */
export const whyRed = (why: string): string => (why === WALL_TURNED || why === ROOF_TURNED || why === FLOOR_TURNED ? [why, hands.touch ? 'Tap Rotate until it fits' : 'Press R until it fits'] : MEANS[why] ?? [why]).map((line, i) => (i ? `<em>${line}</em>` : `<span>${line}</span>`)).join('');

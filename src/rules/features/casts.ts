// The spells that patches cast by themselves once something sets them off (chains.ts): what pendants and off-hands did before there was spirit energy.
// Each has a line here, and its patch in PIECES (patchwork.ts) says which one it casts.
import type { Adventure } from '../adventure';
import type { Element, Spell } from '../patchwork';
import type { Player } from '../world';
import { callElement, cast, hurtNear, mend } from './elements';
import { FIREBALL, send } from './fireball';
import { flungAt } from './flung';
import { fan, KNIVES } from './offhands';

/** Needs somebody to hit, or somebody who is hurt. Without, nothing happens and it costs nothing. */
const heals: readonly Spell[] = ['heals'];
export const canCast = (adventure: Adventure, player: Player, spell: Spell, foes: boolean): boolean => (heals.includes(spell) ? hurtNear(adventure, player) !== null : foes);
/** Those that fly. Each leaves along with the blow that sets it off, at full speed and never later: a moment after the blow, the blade has long stopped. */
export const FLIES: readonly Spell[] = ['fireball', 'knives'];
/** blow: the way of the blow that set it off, or null. power: how strong. own: what element patches add. */
export const SPELLS: { readonly [S in Spell]: (adventure: Adventure, player: Player, dir: number, power: number, own: readonly Element[], blow: number | null) => void } = {
  fireball: (adventure, player, _, power, own, blow) => { const { way, to } = flungAt(adventure, player, blow, FIREBALL.speed); send(adventure, player, way, 1, power, own, to); },
  bolt: (adventure, player, dir, power, own) => { cast(adventure, player, dir, power, 1, own); },
  heals: (adventure, player, _, power) => { const to = hurtNear(adventure, player); if (to) mend(adventure, player, to, power); },
  whirlwind: (adventure, player, _, power, own) => { callElement(adventure, player, 'whirlwind', power, own); },
  claw: (adventure, player, _, power, own) => { callElement(adventure, player, 'claw', power, own); },
  sunbeam: (adventure, player, _, power, own) => { callElement(adventure, player, 'sunbeam', power, own); },
  knives: (adventure, player, _, power, own, blow) => { fan(adventure, player, flungAt(adventure, player, blow, KNIVES.fast).way, power, own); },
};

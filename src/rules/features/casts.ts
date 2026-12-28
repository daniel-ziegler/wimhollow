// The spells that patches cast by themselves once something sets them off (chains.ts): what pendants and off-hands did before there was spirit energy.
// Each has a line here, and its patch in PIECES (patchwork.ts) says which one it casts.
import type { Adventure } from '../adventure';
import type { Element, Spell } from '../patchwork';
import type { Player } from '../world';
import { cast, hurtNear, mend } from './elements';
import { send } from './fireball';
import { fan } from './offhands';

/** Needs somebody to hit, or somebody who is hurt. Without, nothing happens and it costs nothing. */
const heals: readonly Spell[] = ['heals'];
export const canCast = (adventure: Adventure, player: Player, spell: Spell, foes: boolean): boolean => (heals.includes(spell) ? hurtNear(adventure, player) !== null : foes);
/** power: how strong. own: what element patches add. */
export const SPELLS: { readonly [S in Spell]: (adventure: Adventure, player: Player, dir: number, power: number, own: readonly Element[]) => void } = {
  fireball: (adventure, player, dir, power, own) => { send(adventure, player, dir, 1, power, own); },
  bolt: (adventure, player, dir, power, own) => { cast(adventure, player, dir, power, 1, own); },
  heals: (adventure, player, _, power) => { const to = hurtNear(adventure, player); if (to) mend(adventure, player, to, power); },
  knives: (adventure, player, dir, power, own) => { fan(adventure, player, dir, power, own); },
};

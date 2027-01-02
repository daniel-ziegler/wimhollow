// The spells that patches cast by themselves once something sets them off (chains.ts): what pendants and off-hands did before there was spirit energy.
// Each has a line here, and its patch in PIECES (patchwork.ts) says which one it casts.
import { WISP } from '../patch-touch';
import { sendWisp } from './healing-wisp';
import type { Adventure } from '../adventure';
import type { Element, Spell } from '../patchwork';
import type { Player } from '../world';
import { callElement, cast, hurtNear, mend } from './elements';
import { FIREBALL, send } from './fireball';
import { flungAt } from './flung';
import { glowOf } from './glow';
import { BOLTS, flingBolt } from './magic-bolt';
import { fan, KNIVES } from './offhands';

/** Needs somebody to hit, or somebody who is hurt. Without, nothing happens and it costs nothing. */
const heals: readonly Spell[] = ['heals'];
export const canCast = (adventure: Adventure, player: Player, spell: Spell, foes: boolean): boolean => (heals.includes(spell) ? hurtNear(adventure, player) !== null : foes);
/** Those that fly. Each leaves along with the blow that sets it off, at full speed and never later: a moment after the blow, the blade has long stopped. */
export const FLIES: readonly Spell[] = ['spirit', 'fireball', 'knives'];
/** A Spirit Bolt without an element hits so much harder, since it puts nothing on anybody. */
export const PLAIN = 1.5;
/** blow: the way of the blow that set it off, or null. power: how strong. own: what element patches add. might: the level of its element, which is how many stacks it puts on, see soak(). */
export const SPELLS: { readonly [S in Spell]: (adventure: Adventure, player: Player, dir: number, power: number, own: readonly Element[], blow: number | null, might: number) => void } = {
  // Without an element it is a plain bolt, and each element makes its own spell of it.
  spirit: (adventure, player, dir, power, own, blow, might) => {
    const [first] = own;
    if (first === 'fire') { const { way, to } = flungAt(adventure, player, blow, FIREBALL.speed); send(adventure, player, way, 1, power, own, to, might); }
    else if (first === 'lightning') cast(adventure, player, dir, power, 1, own, might);
    else if (first === 'wind' || first === 'shadow' || first === 'radiance') callElement(adventure, player, first === 'wind' ? 'whirlwind' : first === 'shadow' ? 'claw' : 'sunbeam', power, own, might);
    else flingBolt(adventure, player, flungAt(adventure, player, blow, BOLTS.none!.speed).way, FIREBALL.damage * (first ? 1 : PLAIN) * power * glowOf(adventure, player), own, might);
  },
  fireball: (adventure, player, _, power, own, blow, might) => { const { way, to } = flungAt(adventure, player, blow, FIREBALL.speed); send(adventure, player, way, 1, power, own, to, might); },
  bolt: (adventure, player, dir, power, own, _, might) => { cast(adventure, player, dir, power, 1, own, might); },
  heals: (adventure, player, _, power) => { const to = hurtNear(adventure, player); if (to && WISP.on) sendWisp(adventure, player, to, power); else if (to) mend(adventure, player, to, power); },
  whirlwind: (adventure, player, _, power, own, __, might) => { callElement(adventure, player, 'whirlwind', power, own, might); },
  claw: (adventure, player, _, power, own, __, might) => { callElement(adventure, player, 'claw', power, own, might); },
  sunbeam: (adventure, player, _, power, own, __, might) => { callElement(adventure, player, 'sunbeam', power, own, might); },
  knives: (adventure, player, _, power, own, blow, might) => { fan(adventure, player, flungAt(adventure, player, blow, KNIVES.fast).way, power, own, might); },
};

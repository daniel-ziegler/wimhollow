// The Silver Spear takes both hands, so the right mouse button belongs to it too: it is held to charge, and let go to dash ahead with up to three stabs. The longer it was held, the more of them, and each carries them on.
// It is of the second tier, see tiers.ts. Its combo and the stabs of the dash are in WEAPONS in combat.ts, which also runs them (`flurry`). The dash is one long lunge, with the stabs in it. The browser sends its steps, and the server lends that many tiles for it (`Adventure.lunge`).
import type { Adventure } from '../adventure';
import { PULL, STEP_MS } from '../config';
import type { ItemId } from '../items';
import { round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { cutShort, flurry, isDown, moveIn, SWUNG, WEAPONS, weaponOf } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { tellTier } from './tier-news';

/** Milliseconds. wait: the cooldown. held: from when on there is a second stab, and from when on a third. grace: so much of that may get lost on the way to the server. */
export const RUSH = { wait: 3500, held: [350, 850], grace: 200 } as const;
/** How many stabs there are after so many milliseconds. */
export const stabsAfter = (ms: number) => 1 + RUSH.held.filter(at => ms >= at).length;
/** How far it is charged, from 0 to 1. */
export const rushCharge = (ms: number) => Math.max(0, Math.min(1, ms / RUSH.held[1]));
const FIRST = WEAPONS.edelweiss_spear.moves.length;
/** Which moves these stabs are. The last is always the strong one. */
export const stabsOf = (many: number): readonly number[] => [FIRST, FIRST + 1].slice(0, many - 1).concat(FIRST + 2);

/** How far the lunge goes with one stab, with two and with three, in tiles, and how fast. Sliders on test links change it. */
export const LUNGE = { one: 3, two: 4.8, three: 6.5, speed: 1 };
export const lungeOf = (stabs: number) => (stabs === 1 ? LUNGE.one : stabs === 2 ? LUNGE.two : LUNGE.three);
/** When the last stab lands, in milliseconds after they let go. */
export const lungeLasts = (moves: readonly number[]) => moves.reduce((sum, move, i) => sum + (i < moves.length - 1 ? moveIn('edelweiss_spear', move).time : moveIn('edelweiss_spear', move).contact), 0);
/** How far each step of it goes: a burst at first, and slower and slower until the last stab lands. */
export function lungeSteps(moves: readonly number[], far: number, quick: number): number[] {
  const many = Math.max(4, Math.round(lungeLasts(moves) / quick / LUNGE.speed / STEP_MS), Math.ceil(2 * far / PULL.step)), all = many * (many + 1) / 2;
  return Array.from({ length: many }, (_, i) => far * (many - i) / all);
}

/** Who holds the button, since when, and how many stabs their browser showed as they let go. */
const holding = new WeakMap<Adventure, Map<Player, { since: number; stabs?: number }>>();
const holdingIn = (adventure: Adventure) => holding.get(adventure) ?? holding.set(adventure, new Map()).get(adventure)!;
function letGo(adventure: Adventure, player: Player) {
  if (holdingIn(adventure).delete(player)) tellTier(adventure, { t: 'charge', by: player.id, x: round(player.x), z: round(player.z), on: false });
}
const holds = (adventure: Adventure, player: Player) => !isDown(adventure, player) && weaponOf(wornBy(adventure, player)) === 'edelweiss_spear';

const rush: Ability = {
  wait: RUSH.wait,
  use(adventure, player, { dir }) {
    const held = holdingIn(adventure).get(player), ms = held ? adventure.now - held.since : 0;
    holdingIn(adventure).delete(player);
    const stabs = Math.min(held?.stabs ?? 3, stabsAfter(held?.stabs ? ms + RUSH.grace : ms));
    if (!flurry(adventure, player, dir, stabsOf(stabs))) return false;
    // A second and a bit, because their steps are on their way for a while.
    adventure.lunge(player, lungeOf(stabs) + 0.1, 24);
    return true;
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { edelweiss_spear: rush });

// Nobody stabs and goes on charging. A stab that was on its way already may still land.
SWUNG.push((adventure, { player }) => { if (adventure.now - (holdingIn(adventure).get(player)?.since ?? Infinity) > 400) letGo(adventure, player); });

export const spear: Feature = {
  gear: true,
  left(adventure, player) { holdingIn(adventure).delete(player); },
  /** They began to hold the button, or gave it up. cut: that ended a swing. stabs: they let go, and the press itself comes right after this. */
  ask(adventure, player, { hold, cut, stabs }) {
    const all = holdingIn(adventure), held = all.get(player);
    if (hold === false) letGo(adventure, player);
    if (held && (stabs === 1 || stabs === 2 || stabs === 3)) held.stabs = stabs;
    if (hold !== true || held || !holds(adventure, player)) return;
    if (cut === true) cutShort(adventure, player);
    all.set(player, { since: adventure.now });
    tellTier(adventure, { t: 'charge', by: player.id, x: round(player.x), z: round(player.z), on: true });
  },
  step(adventure) { for (const player of [...holdingIn(adventure).keys()]) if (!holds(adventure, player)) letGo(adventure, player); },
};

// The Silver Spear takes both hands, so the right mouse button belongs to it too: it is held to charge, and let go to dash ahead into the first of up to three stabs. The longer it was held, the more of them, and the further the dash.
// It is of the second tier, see tiers.ts. Its combo and the stabs of the dash are in WEAPONS in combat.ts, which also runs them (`flurry`). The dash ends as the first stab lands, and the others follow on the spot. The browser says how far it goes, because it stops in front of an enemy, and sends its steps. The server lends that many tiles for it (`Adventure.lunge`).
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

/** How far the dash goes with one stab, with two and with three, in tiles, and how fast, in tiles a second. homes: how far it bends to an enemy at most, in radians. stops: how much room it leaves between you and the enemy it stops at. gap: milliseconds from one stab landing to the next. second and last: how far these stabs carry you on after the dash, and near: how close to an enemy at most. Sliders on test links change it. */
export const LUNGE = { one: 3, two: 4.8, three: 6.5, speed: 45, homes: 0.3, stops: 1.5, gap: 170, second: 1, last: 1.5, near: 0.7 };
export const lungeOf = (stabs: number) => (stabs === 1 ? LUNGE.one : stabs === 2 ? LUNGE.two : LUNGE.three);
/** How far each step of it goes. All are as long, so that it hits at full speed. */
export function lungeSteps(far: number, /** Tiles a second. */ speed = LUNGE.speed): number[] {
  const many = far < 0.05 ? 0 : Math.ceil(far / Math.min(PULL.step, speed * STEP_MS / 1000) - 0.01);
  return Array.from({ length: many }, () => far / many);
}
/** For how many milliseconds the point is held out before the first stab lands, so that it lands as the dash ends. */
export const lungeHolds = (far: number, move: number, quick: number) => Math.max(0, lungeSteps(far).length * STEP_MS - moveIn('edelweiss_spear', move).contact / quick);
/** How far a stab that comes after the dash carries them on. */
export const carriesOn = (move: number) => (move === FIRST + 2 ? LUNGE.last : LUNGE.second);
/** Its steps, which are over as it lands. They get shorter and shorter. */
export function carrySteps(far: number, move: number, quick: number): number[] {
  const many = far < 0.05 ? 0 : Math.max(2, Math.round(moveIn('edelweiss_spear', move).contact / quick / STEP_MS)), all = many * (many + 1) / 2;
  return Array.from({ length: many }, (_, i) => far * (many - i) / all);
}
/** After how many milliseconds of one stab the next begins. */
export const stabLasts = (move: number, next: number) => Math.max(0, moveIn('edelweiss_spear', move).contact + LUNGE.gap - moveIn('edelweiss_spear', next).contact);

/** Who holds the button, since when, and how many stabs their browser showed as they let go and how far it goes. */
const holding = new WeakMap<Adventure, Map<Player, { since: number; stabs?: number; far?: number }>>();
const holdingIn = (adventure: Adventure) => holding.get(adventure) ?? holding.set(adventure, new Map()).get(adventure)!;
function letGo(adventure: Adventure, player: Player) {
  if (holdingIn(adventure).delete(player)) tellTier(adventure, { t: 'charge', by: player.id, x: round(player.x), z: round(player.z), on: false });
}
const holds = (adventure: Adventure, player: Player) => !isDown(adventure, player) && weaponOf(wornBy(adventure, player)) === 'edelweiss_spear';

const rush: Ability = {
  wait: RUSH.wait,
  use(adventure, player, { dir, power }) {
    const held = holdingIn(adventure).get(player), ms = held ? adventure.now - held.since : 0;
    holdingIn(adventure).delete(player);
    const stabs = Math.min(held?.stabs ?? 3, stabsAfter(held?.stabs ? ms + RUSH.grace : ms));
    const far = Math.min(held?.far ?? Infinity, lungeOf(stabs));
    if (!flurry(adventure, player, dir, stabsOf(stabs), stabLasts, (move, quick) => lungeHolds(far, move, quick), power)) return false;
    // A second and a bit, because their steps are on their way for a while.
    const later = stabsOf(stabs).slice(1).reduce((sum, move) => sum + carriesOn(move), 0);
    adventure.lunge(player, far + later + 0.1, 30, later);
    return true;
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { edelweiss_spear: rush });

// Nobody stabs and goes on charging. A stab that was on its way already may still land.
SWUNG.push((adventure, { player }) => { if (adventure.now - (holdingIn(adventure).get(player)?.since ?? Infinity) > 400) letGo(adventure, player); });

export const spear: Feature = {
  gear: true,
  left(adventure, player) { holdingIn(adventure).delete(player); },
  /** They began to hold the button, or gave it up. cut: that ended a swing. stabs: they let go, and the press itself comes right after this. far: how far they dash. */
  ask(adventure, player, { hold, cut, stabs, far }) {
    const all = holdingIn(adventure), held = all.get(player);
    if (hold === false) letGo(adventure, player);
    if (held && (stabs === 1 || stabs === 2 || stabs === 3)) held.stabs = stabs;
    if (held && typeof far === 'number' && far >= 0) held.far = far;
    if (hold !== true || held || !holds(adventure, player)) return;
    if (cut === true) cutShort(adventure, player);
    all.set(player, { since: adventure.now });
    tellTier(adventure, { t: 'charge', by: player.id, x: round(player.x), z: round(player.z), on: true });
  },
  step(adventure) { for (const player of [...holdingIn(adventure).keys()]) if (!holds(adventure, player)) letGo(adventure, player); },
};

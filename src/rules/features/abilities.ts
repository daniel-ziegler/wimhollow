// What the off-hand and the pendant do when their button is pressed, in worlds with gear. Each piece adds its own line to ABILITIES.
// This file checks the press, keeps the waits, and tells the browser, whose slots show them (ui/features/abilities.ts).
import type { Adventure, Note } from '../adventure';
import { energyIn, itemInfo, takesBoth, type ItemId } from '../items';
import { waitWith } from '../patchwork';
import type { Player } from '../world';
import { buildOf, used, type Build, type SlotBuild } from './build';
import { beginsAttack, interrupt, isDown } from './combat';
import { brims, keepsBrimming } from './energy';
import type { Feature } from './feature';
import { balm } from './healing';
import { wrap } from './imps';
import { lentTo, refuse, release, surged, surgeOf } from './release';
import { rightCosts, rightOf, rightWait } from '../clicks';
import { RELEASES, SPIRIT, type Energy } from '../spirit';
import { stopEating } from './fed';
import { letGo } from './pulling';
import { canSpend, hasRightClick, spend } from './spirit';

export type PressSlot = 'offhand' | 'pendant';
/** dir: which way. at: the spot that the mouse points at, or the enemy that a key or a tap went for. Null when there is neither. who: whom they point at, themselves included, or null. */
export interface Aim { dir: number; /** How many times as strong a Surge makes this right click (release.ts). It is in the `stronger` of the piece already, so only blows that read the board again need it. */ power: number; at: { x: number; z: number } | null; who: Player | null; /** So many milliseconds ago is what they see, for whatever enemies walk out of meanwhile. */ behind?: number }
export interface Ability {
  /** Milliseconds until it is ready again. The board can make it shorter. 0 for something without a wait, such as a toggle. */
  wait: number;
  /** How many times as long it waits with what is on the piece, such as an element. */
  slower?(piece: SlotBuild): number;
  /** Returns false if nothing came of it, and then there is no wait. */
  use(adventure: Adventure, player: Player, aim: Aim, piece: SlotBuild, build: Build): boolean;
  /** What a second press does while something that it sent out is still there (sent.ts). It costs nothing and has no wait. */
  again?(adventure: Adventure, player: Player, aim: Aim, piece: SlotBuild): void;
}
/** The Fire Pendant isn't here, because fireball.ts has had its own message and button since before there were slots. */
export const ABILITIES: { readonly [I in ItemId]?: Ability } = { yellow_pendant: release('yellow'), blue_pendant: release('blue'), white_pendant: release('white') };

/** What the browser hears: this slot is ready again in `ready` of `every` milliseconds. */
export interface AbilityNews { slot: PressSlot; ready: number; every: number }
/** A press can arrive a little early. */
export const EARLY = 150;
/** For so many milliseconds a press of Shift waits for its cooldown to end, or for the last bit of energy. Browser and server count both by themselves, so the browser can be a little ahead. */
export const REMEMBERS = 400;
const remembered = new WeakMap<Player, { until: number; ask: Record<string, unknown> }>();
/** The same limit as for a swing (combat.ts). */
const LATE = 600;
/** Further than any of them reaches, in tiles. */
const FAR = 40;
/** By person and button. People may change gear in a fight, and Tobias asked that no cooldown starts over by it: whatever they put on waits for as long as what they took off would have. */
const waits = new WeakMap<Adventure, Map<string, number>>();
const waitsIn = (adventure: Adventure) => waits.get(adventure) ?? waits.set(adventure, new Map()).get(adventure)!;
const keyOf = (adventure: Adventure, player: Player, slot: PressSlot) => `${adventure.key(player)}:${slot}`;
/** Why Shift can't go off yet. */
export const notYet = (energy: Energy, left: number): string => { const s = Math.max(1, Math.ceil(left / 1000)); return `${RELEASES[energy].name} is ready again in ${s} second${s === 1 ? '' : 's'}.`; };
const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Makes what someone has in a slot ready at once. */
export function readyAgain(adventure: Adventure, player: Player, slot: PressSlot) {
  const piece = buildOf(adventure, player).slots[slot];
  if (!piece) return;
  waitsIn(adventure).delete(keyOf(adventure, player, slot));
  adventure.news('abilities', { slot, ready: 0, every: 0 } satisfies AbilityNews as Note, player);
}

/** What a press uses: a weapon that takes both hands is its own off-hand. */
const pressed = ({ slots }: Build, press: PressSlot): SlotBuild | null => slots[press] ?? (press === 'offhand' && slots.weapon && takesBoth(slots.weapon.item) ? slots.weapon : null);
/** How long it waits, with its board. With the newer kind of gear the wait of a right click is in clicks.ts. */
const everyOf = (piece: SlotBuild, ability: Ability): number => (ability.slower?.(piece) ?? 1) * waitWith(rightWait(piece.item) || ability.wait, piece);
/** Whether it isn't ready yet. early: so many milliseconds before that is fine too. */
export function isWaiting(adventure: Adventure, player: Player, slot: PressSlot, early = 0): boolean {
  return !!pressed(buildOf(adventure, player), slot) && (waitsIn(adventure).get(keyOf(adventure, player, slot)) ?? 0) - early > adventure.now;
}
/** Makes the right click that somebody has just used wait longer, in milliseconds. */
export function laterRight(adventure: Adventure, player: Player, ms: number) {
  const all = waitsIn(adventure), key = keyOf(adventure, player, 'offhand'), ready = Math.max(adventure.now, all.get(key) ?? 0) + ms, left = ready - adventure.now;
  all.set(key, ready);
  adventure.news('abilities', { slot: 'offhand', ready: left, every: left } satisfies AbilityNews as Note, player);
}
/** Makes it ready this much sooner, in milliseconds. */
export function sooner(adventure: Adventure, player: Player, slot: PressSlot, ms: number) {
  const build = buildOf(adventure, player), piece = pressed(build, slot), ability = piece && ABILITIES[piece.item], all = waitsIn(adventure), key = keyOf(adventure, player, slot), left = Math.max(0, (all.get(key) ?? 0) - adventure.now - ms);
  if (!piece || !ability?.wait || (all.get(key) ?? 0) <= adventure.now) return;
  all.set(key, adventure.now + left);
  adventure.news('abilities', { slot, ready: left, every: Math.max(left, everyOf(piece, ability)) } satisfies AbilityNews as Note, player);
}

export const abilities: Feature = {
  gear: true,
  /** The waits go on while someone loads the page again, so their browser has to hear of them. */
  joined(adventure, player) {
    const build = buildOf(adventure, player);
    for (const slot of ['offhand', 'pendant'] as const) {
      const piece = pressed(build, slot), ability = piece && ABILITIES[piece.item], ready = (waitsIn(adventure).get(keyOf(adventure, player, slot)) ?? 0) - adventure.now;
      if (piece && ability?.wait && ready > 0) adventure.news('abilities', { slot, ready, every: Math.max(ready, everyOf(piece, ability)) } satisfies AbilityNews as Note, player);
    }
  },
  left(_, player) { remembered.delete(player); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const waits = remembered.get(player);
      if (waits) { remembered.delete(player); abilities.ask!(adventure, player, { ...waits.ask, until: waits.until }); }
    }
  },
  ask(adventure, player, asked) {
    const { press, dir, x, z, who, up, cut, seen } = asked;
    if ((press !== 'offhand' && press !== 'pendant') || !number(dir) || isDown(adventure, player)) return;
    const build = buildOf(adventure, player), piece = pressed(build, press);
    if (!piece) return;
    if (up === false) return;
    stopEating(adventure, player); letGo(adventure, player);
    const ability = ABILITIES[piece.item], { now } = adventure, all = waitsIn(adventure), key = keyOf(adventure, player, press), ready = all.get(key) ?? 0;
    if (!ability) { adventure.say(player, `The ${itemInfo(piece.item).name} does nothing yet.`); return; }
    if (asked.again === true) { ability.again?.(adventure, player, { dir: wrap(dir), power: 1, at: number(x) && number(z) ? { x, z } : null, who: null }, piece); return; }
    const energy = SPIRIT.on && press === 'pendant' ? energyIn(piece.item) : null;
    // Shift stops what they do. It goes on being remembered while it can't go off yet.
    if (energy) {
      remembered.delete(player);
      if (cut === true) interrupt(adventure, player);
      if (now < ready - EARLY || !canSpend(adventure, player, RELEASES[energy].costs)) {
        const until = number(asked.until) ? Math.min(asked.until, now + REMEMBERS) : now + REMEMBERS;
        if (now < until) { remembered.set(player, { until, ask: { press, dir } }); return; }
        if (now >= ready - EARLY) spend(adventure, player, RELEASES[energy].costs); else adventure.say(player, notYet(energy, ready - now));
        refuse(adventure, player, energy); return;
      }
    }
    if (now < ready - EARLY) return;
    // With the newer kind of gear the wait of a right click is in clicks.ts.
    const right = SPIRIT.on && press === 'offhand' ? rightOf(piece.item) : null;
    // It costs energy, so without a pendant there is none.
    if (right && !hasRightClick(adventure, player)) return;
    const costs = right ? rightCosts(piece.item) : 0;
    if (!canSpend(adventure, player, costs)) { spend(adventure, player, costs); return; }
    const at = number(x) && number(z) && Math.hypot(x - player.x, z - player.z) < FAR ? { x, z } : null;
    // A right click takes the Surge that is waiting, unless nothing comes of it.
    const power = right ? surgeOf(adventure, player) : 1, full = costs > 0 && brims(adventure, player);
    if (!ability.use(adventure, player, { dir: wrap(dir), power, at, who: (number(who) && adventure.players.get(who)) || null, behind: number(seen) ? Math.max(0, Math.min(LATE, now - seen)) : 0 }, power > 1 ? { ...lentTo(piece, build.slots.pendant, 'blue'), stronger: piece.stronger * (piece.surging ? 1 : power) } : piece, build)) return;
    spend(adventure, player, costs);
    if (right) beginsAttack(adventure, player);
    if (full) keepsBrimming(adventure, player);
    if (power > 1) surged(adventure, player);
    if (!ability.wait) return;
    if (piece.mends) balm(adventure, player);
    const every = everyOf(piece, ability);
    all.set(key, Math.max(now, ready) + every);
    adventure.news('abilities', { slot: press, ready: every, every } satisfies AbilityNews as Note, player);
    used(adventure, player, press);
  },
};

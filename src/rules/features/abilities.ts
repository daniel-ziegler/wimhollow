// What the off-hand and the pendant do when their button is pressed, in worlds with gear. Each piece adds its own line to ABILITIES.
// This file checks the press, keeps the waits, and tells the browser, whose slots show them (ui/features/abilities.ts).
import type { Adventure, Note } from '../adventure';
import { isShield, itemInfo, takesBoth, type ItemId } from '../items';
import type { Player } from '../world';
import { buildOf, used, type Build, type SlotBuild } from './build';
import { isDown } from './combat';
import type { Feature } from './feature';
import { raiseShield } from './guard';
import { balm } from './healing';
import { wrap } from './imps';
import { release, surged, surgeOf } from './release';
import { canPay, payRight, spend } from './spirit';
import { rightOf } from '../clicks';
import { FLOW, SPIRIT } from '../spirit';

export type PressSlot = 'offhand' | 'pendant';
/** dir: which way. at: the spot that the mouse points at, or the enemy that a key or a tap went for. Null when there is neither. who: whom they point at, themselves included, or null. */
export interface Aim { dir: number; /** False for whoever lets go of the button. Only the shield is told. */ up: boolean; /** How many times as strong a Surge makes this right click (release.ts). It is in the `stronger` of the piece already, so only blows that read the board again need it. */ power: number; at: { x: number; z: number } | null; who: Player | null }
export interface Ability {
  /** Milliseconds until it is ready again. The board can make it shorter. 0 for something without a wait, such as a toggle. */
  wait: number;
  /** Returns false if nothing came of it, and then there is no wait. */
  use(adventure: Adventure, player: Player, aim: Aim, piece: SlotBuild, build: Build): boolean;
}
/** The Fire Pendant isn't here, because fireball.ts has had its own message and button since before there were slots. */
export const ABILITIES: { readonly [I in ItemId]?: Ability } = { acorn_shield: raiseShield, silver_shield: raiseShield, yellow_pendant: release('yellow'), blue_pendant: release('blue') };

/** What the browser hears: this slot is ready again in `ready` of `every` milliseconds. */
export interface AbilityNews { slot: PressSlot; ready: number; every: number }
/** A press can arrive a little early. */
const EARLY = 150;
/** Further than any of them reaches, in tiles. */
const FAR = 40;
/** By person and item, so that changing pieces doesn't make one ready sooner. */
const waits = new WeakMap<Adventure, Map<string, number>>();
const waitsIn = (adventure: Adventure) => waits.get(adventure) ?? waits.set(adventure, new Map()).get(adventure)!;
const number = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Makes what someone has in a slot ready at once. */
export function readyAgain(adventure: Adventure, player: Player, slot: PressSlot) {
  const piece = buildOf(adventure, player).slots[slot];
  if (!piece) return;
  waitsIn(adventure).delete(`${adventure.key(player)}:${piece.item}`);
  adventure.news('abilities', { slot, ready: 0, every: 0 } satisfies AbilityNews as Note, player);
}

/** Makes it ready this much sooner, in milliseconds. */
export function sooner(adventure: Adventure, player: Player, slot: PressSlot, ms: number) {
  const piece = buildOf(adventure, player).slots[slot], ability = piece && ABILITIES[piece.item], all = waitsIn(adventure), key = `${adventure.key(player)}:${piece?.item}`, left = Math.max(0, (all.get(key) ?? 0) - adventure.now - ms);
  if (!piece || !ability?.wait) return;
  all.set(key, adventure.now + left);
  adventure.news('abilities', { slot, ready: left, every: ability.wait / piece.quicker } satisfies AbilityNews as Note, player);
}

export const abilities: Feature = {
  gear: true,
  ask(adventure, player, { press, dir, x, z, who, up }) {
    if ((press !== 'offhand' && press !== 'pendant') || !number(dir) || isDown(adventure, player)) return;
    const build = buildOf(adventure, player), { weapon } = build.slots, piece = build.slots[press] ?? (press === 'offhand' && weapon && takesBoth(weapon.item) ? weapon : null);
    if (!piece) return;
    if (up === false && !isShield(piece.item)) return;
    const ability = ABILITIES[piece.item], { now } = adventure, all = waitsIn(adventure), key = `${adventure.key(player)}:${piece.item}`, ready = all.get(key) ?? 0;
    if (!ability) { adventure.say(player, `The ${itemInfo(piece.item).name} does nothing yet.`); return; }
    if (now < ready - EARLY) return;
    // With the newer kind of gear a right click has no wait but a short gap, and costs energy.
    const right = SPIRIT.on && press === 'offhand' ? rightOf(piece.item) : null;
    const { bleeds } = piece;
    if (right && !canPay(adventure, player, right.costs, bleeds)) { spend(adventure, player, right.costs); return; }
    const at = number(x) && number(z) && Math.hypot(x - player.x, z - player.z) < FAR ? { x, z } : null;
    // A right click takes the Surge that is waiting, unless nothing comes of it. A shield keeps it for the blow that it stops.
    const power = right && !isShield(piece.item) ? surgeOf(adventure, player) : 1;
    if (!ability.use(adventure, player, { dir: wrap(dir), up: up !== false, power, at, who: (number(who) && adventure.players.get(who)) || null }, power > 1 ? { ...piece, stronger: piece.stronger * power } : piece, build)) return;
    if (power > 1) surged(adventure, player);
    if (!ability.wait) { if (right) payRight(adventure, player, right.costs, bleeds); return; }
    if (right) payRight(adventure, player, right.costs, bleeds);
    // The shield has no wait: it does this when it blocks, see guard.ts.
    if (piece.mends) balm(adventure, player);
    const every = right ? FLOW.gap : ability.wait / piece.quicker;
    all.set(key, Math.max(now, ready) + every);
    adventure.news('abilities', { slot: press, ready: every, every } satisfies AbilityNews as Note, player);
    // A pendant has done its thing whenever its energy was used for something.
    used(adventure, player, right ? 'pendant' : press);
  },
};

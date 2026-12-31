// The moments between two pieces of gear: when someone uses the piece at the back of a patch, the one in front of it is stronger, ready sooner or heals the next time.
// Which patches do that, and what the others do, is in work() in patchwork.ts. Only what people do themselves sets anything off, and each patch once every MOMENT.every, so nothing goes round in circles.
import type { Adventure, Note } from '../adventure';
import { itemInfo, type ItemId, type WearSlot } from '../items';
import { DAISY, shortestOf, TICK, waitWith, type Daisy, type Moment } from '../patchwork';
import type { Player } from '../world';
import { ABILITIES, isWaiting, sooner } from './abilities';
import { refill } from './spirit';
import { rightWait } from '../clicks';
import { GIVES, SPIRIT } from '../spirit';
import type { ChainNews } from './chains';
import { ACTED, acted, buildOf, FOR_NOW, USED, used, type Build, type SlotBuild } from './build';
import { isDown, STRUCK, SWUNG, WEAPONS, weaponOf } from './combat';
import type { Feature } from './feature';
import { FIREBALL, fireballSooner } from './fireball';
import { wornBy } from './gear';
import { balm, CAST, isLast } from './healing';
import { spareKnife } from './offhands';

/** Milliseconds, and tiles for nothing: each patch sets something off this often at most, how much sooner, and how long the strength of a spell lasts after it is thrown, so that it is there when it lands. */
export const MOMENT = { every: 4000, sooner: 1000, stronger: 1.6, lasts: 1200 } as const;
/** moment: what was just set off. lit: which slots have something waiting for their next use. */
export type BetweenNews = { moment: { back: WearSlot; front: WearSlot; item: ItemId } } | { lit: WearSlot[] };
interface Waits { /** Whose next use is stronger. blows: how many are left of a combo. until: when it ends, once used. */ stronger: Map<WearSlot, { blows: number; until: number; much: number }>; /** How much, with the patch's Efficacy. */ mends: Map<WearSlot, number>; again: Map<string, number>; /** How much sooner each piece's next use is already, and each patch that rests. */ saved: Map<WearSlot, number>; rested: Map<string, number>; /** How often its owner had dashed when `saved` was last looked at. */ dashes: number; /** When a Finisher counts for the Cuckoo Clock again. */ ticks: number; told: string }
const all = new WeakMap<Player, Waits>();
const of = (player: Player): Waits => {
  const mine = all.get(player) ?? all.set(player, { stronger: new Map(), mends: new Map(), again: new Map(), saved: new Map(), rested: new Map(), dashes: player.dashes, ticks: 0, told: '' }).get(player)!;
  // A dash waits again from its first step, and only counts as used after its last. What makes it ready sooner in between belongs to the new wait.
  if (mine.dashes !== player.dashes) { mine.dashes = player.dashes; mine.saved.delete('boots'); }
  return mine;
};
const tell = (adventure: Adventure, player: Player, news: BetweenNews) => adventure.news('between', news as unknown as Note, player);

/** How long a piece waits between two uses by itself. */
export const aloneWait = (item: ItemId): number | undefined => rightWait(item) || (itemInfo(item).dash?.recharge ?? (item === 'fire_pendant' ? FIREBALL.every : ABILITIES[item]?.wait));
/** The same, and with its board. Null for a main hand without a right click that waits. */
function waitOf(player: Player, slot: WearSlot, piece: SlotBuild): { least: number; now: number } | null {
  const alone = aloneWait(piece.item);
  if (!alone || (slot === 'weapon' && !rightWait(piece.item))) return null;
  // What isn't a dash or a right click never got less than half as long, whatever helps it.
  const least = slot === 'boots' || slot === 'weapon' ? shortestOf(alone, slot) : alone / 2;
  return { least, now: slot === 'boots' ? player.boots?.recharge ?? alone : waitWith(alone, piece) };
}
/** How much sooner it may still get. Everything together never leaves less than the shortest that a cooldown gets, so patches can't run away. */
function soonerBy(mine: Waits, wait: { least: number; now: number } | null, slot: WearSlot, ms: number): number {
  const saved = mine.saved.get(slot) ?? 0, more = wait ? Math.max(0, Math.min(ms, wait.now - wait.least - saved)) : 0;
  mine.saved.set(slot, saved + more);
  return more;
}
/** The dash of someone comes back this much sooner. */
function dashSooner(adventure: Adventure, player: Player, ms: number) {
  const { boots } = player;
  if (!boots || player.charge >= boots.charges) return;
  player.charge = Math.min(boots.charges, player.charge + ms / boots.recharge);
  adventure.news('dash', { sooner: ms }, player);
}
function setOff(adventure: Adventure, player: Player, { gives, front, much }: Moment) {
  const mine = of(player), build = buildOf(adventure, player), piece = build.slots[front];
  if (!piece) return;
  if (gives === 'mends') { mine.mends.set(front, Math.max(much, mine.mends.get(front) ?? 0)); return; }
  if (gives === 'stronger') { mine.stronger.set(front, { much: Math.max(much, mine.stronger.get(front)?.much ?? 0), blows: front === 'weapon' ? WEAPONS[weaponOf(wornBy(adventure, player))].moves.length : 0, until: Infinity }); return; }
  if (piece.item === 'silver_knives') { spareKnife(adventure, player); return; }
  if (SPIRIT.on && front === 'pendant') { refill(adventure, player, GIVES.bee * much); return; }
  const ms = soonerBy(mine, waitOf(player, front, piece), front, MOMENT.sooner * much);
  if (!ms) return;
  if (front === 'boots') dashSooner(adventure, player, ms);
  else if (piece.item === 'fire_pendant') fireballSooner(adventure, player, ms);
  else sooner(adventure, player, front === 'weapon' ? 'offhand' : front, ms);
}
/** The Balm Leaf that waits for this piece heals. */
function mendWith(adventure: Adventure, player: Player, slot: WearSlot) {
  const { mends } = of(player), much = mends.get(slot);
  if (much && mends.delete(slot)) balm(adventure, player, player, much);
}
/** What waited for this piece's next use comes true. */
function spend(adventure: Adventure, player: Player, slot: WearSlot) {
  const mine = of(player), lit = mine.stronger.get(slot);
  if (lit && slot !== 'weapon') lit.until = Math.min(lit.until, adventure.now + MOMENT.lasts);
  mendWith(adventure, player, slot);
}
const keyOf = (moment: Moment) => `${moment.item}:${moment.back}:${moment.front}:${moment.from}`;
/** Another patch sets it off, with this much Efficacy more. Returns whether it was ready. */
export function setOffBy(adventure: Adventure, player: Player, moment: Moment, boost: number): boolean {
  const { again } = of(player), key = keyOf(moment);
  if (adventure.now < (again.get(key) ?? 0)) return false;
  again.set(key, adventure.now + MOMENT.every); of(player).rested.delete(key);
  setOff(adventure, player, { ...moment, much: moment.much + boost });
  acted(adventure, player, moment.from);
  return true;
}
/**
 * A Daisy Chain makes whatever is in front of it ready sooner. Nothing happens while nothing there waits.
 * It never counts as using anything or as a patch that acts, so none can set off another or itself. It doesn't rest: `leaves` and the shortest that a cooldown gets limit all of them together.
 */
export function hurry(adventure: Adventure, player: Player, daisy: Daisy, boost = 0) {
  const mine = of(player), { slots, moments } = buildOf(adventure, player), { from, item, at, slot, to } = daisy, much = daisy.much + boost, wants = DAISY.sooner * much;
  if (isDown(adventure, player)) return;
  let ms = 0;
  if (slot) {
    const piece = slots[slot], press = slot === 'weapon' ? 'offhand' : slot;
    if (!piece || (press === 'boots' ? !player.boots || player.charge >= player.boots.charges : !isWaiting(adventure, player, press))) return;
    const wait = waitOf(player, slot, piece);
    ms = soonerBy(mine, wait && { ...wait, least: Math.max(wait.least, wait.now * DAISY.leaves) }, slot, wants);
    if (ms) { if (press === 'boots') dashSooner(adventure, player, ms); else sooner(adventure, player, press, ms); }
  } else {
    // A patch that rests is ready sooner, but never in less than half its time.
    const moment = moments.find(m => m.from === to), key = moment && keyOf(moment), left = key ? (mine.again.get(key) ?? 0) - adventure.now : 0;
    if (!key || left <= 0) return;
    const saved = mine.rested.get(key) ?? 0;
    ms = Math.max(0, Math.min(wants, left, MOMENT.every * (1 - DAISY.leaves) - saved));
    mine.rested.set(key, saved + ms); mine.again.set(key, adventure.now + left - ms);
  }
  if (!ms) return;
  adventure.news('between', { chain: { from, item, back: at, front: slot, ms, ...(to !== null && { to }) } } satisfies ChainNews as unknown as Note, player);
}
ACTED.push((adventure, player, by) => {
  const { daisies, chains } = buildOf(adventure, player);
  // A patch of a chain that points at one hands on what it picked up, which chains.ts does.
  for (const daisy of daisies) if (typeof by === 'number' ? daisy.behind === by && !chains.some(l => l.from === by && l.next.includes(daisy.from)) : daisy.by === by) hurry(adventure, player, daisy);
});
USED.push((adventure, player, slot) => {
  if (isDown(adventure, player)) return;
  const mine = of(player), { moments, slots } = buildOf(adventure, player);
  // What a main hand saves up is about its right click, which counts as the off-hand here. A combo doesn't use it up.
  if (slot !== 'weapon' && (slot !== 'boots' || player.boots?.runs)) mine.saved.delete(slot === 'offhand' && !slots.offhand ? 'weapon' : slot);
  spend(adventure, player, slot);
  for (const moment of moments) {
    const key = keyOf(moment);
    if (moment.back !== slot || adventure.now < (mine.again.get(key) ?? 0)) continue;
    mine.again.set(key, adventure.now + MOMENT.every); mine.rested.delete(key);
    setOff(adventure, player, moment);
    tell(adventure, player, { moment: { back: slot, front: moment.front, item: moment.item } });
    acted(adventure, player, moment.from);
  }
});
STRUCK.push((adventure, { player }) => { mendWith(adventure, player, 'weapon'); });
/** The Cuckoo Clock: a Finisher that hits makes the dash and the right click ready sooner. */
STRUCK.push((adventure, { player, move }) => {
  const { weapon, boots } = buildOf(adventure, player).slots, mine = of(player);
  if (!weapon?.ticks || adventure.now < mine.ticks || !isLast(adventure, player, move)) return;
  mine.ticks = adventure.now + TICK.every;
  const ms = TICK.sooner * weapon.ticks, dash = boots && player.boots && player.charge < player.boots.charges ? soonerBy(mine, waitOf(player, 'boots', boots), 'boots', ms) : 0, right = soonerBy(mine, waitOf(player, 'weapon', weapon), 'weapon', ms);
  if (dash) dashSooner(adventure, player, dash);
  if (right) sooner(adventure, player, 'offhand', right);
  acted(adventure, player, 'cuckoo_clock');
});
SWUNG.push((adventure, { player, move }) => {
  const { stronger } = of(player), lit = stronger.get('weapon');
  if (lit && --lit.blows <= 0) stronger.delete('weapon');
  if (move === WEAPONS[weaponOf(wornBy(adventure, player))].moves.length - 1) used(adventure, player, 'weapon');
});
CAST.push((adventure, player) => {
  of(player).stronger.delete('weapon');
  used(adventure, player, 'weapon');
});

/** Boards as they are while something in them is stronger, so that each is made only once. */
const lits = new WeakMap<Build, Map<string, Build>>();
FOR_NOW.push((_adventure, player, build) => {
  const { stronger } = of(player);
  if (!stronger.size) return build;
  const key = [...stronger].map(([slot, { much }]) => slot + much).join(), made = lits.get(build) ?? lits.set(build, new Map()).get(build)!, old = made.get(key);
  if (old) return old;
  const slots = { ...build.slots };
  for (const [slot, { much }] of stronger) if (slots[slot]) slots[slot] = { ...slots[slot], stronger: slots[slot].stronger * (1 + (MOMENT.stronger - 1) * much) };
  const lit = { ...build, slots };
  made.set(key, lit);
  return lit;
});

/** Forgets everything that waits for someone's next use. What their browser was told stays known, so that `step` tells it that nothing waits any more, or its lights would stay on the blade. */
export function calmDown(player: Player) { const told = all.get(player)?.told; all.delete(player); if (told) of(player).told = told; }

export const between: Feature = {
  gear: true,
  joined(adventure, player) { tell(adventure, player, { lit: [...of(player).stronger.keys()] }); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const mine = all.get(player);
      if (!mine) continue;
      for (const [slot, lit] of mine.stronger) if (adventure.now >= lit.until || !buildOf(adventure, player).slots[slot]) mine.stronger.delete(slot);
      const lit = [...new Set([...mine.stronger.keys(), ...mine.mends.keys()])], told = lit.join();
      if (told !== mine.told) { mine.told = told; tell(adventure, player, { lit }); }
    }
  },
};

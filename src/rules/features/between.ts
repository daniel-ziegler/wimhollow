// The moments between two pieces of gear: when someone uses the piece at the back of a patch, the one in front of it is stronger, ready sooner or heals the next time.
// Which patches do that, and what the others do, is in work() in patchwork.ts. Only what people do themselves sets anything off, so nothing goes round in circles. What makes something stronger or heals does so once every MOMENT.every. What makes a cooldown shorter does it every time.
import { TOUCH } from '../patch-touch';
import type { Adventure, Note } from '../adventure';
import { itemInfo, type ItemId, type WearSlot } from '../items';
import { DAISY, TICK, type Daisy, type Moment } from '../patchwork';
import type { Player } from '../world';
import { ABILITIES, isWaiting, sooner } from './abilities';
import { refill } from './spirit';
import { rightWait } from '../clicks';
import { GIVES, SPIRIT } from '../spirit';
import type { ChainNews } from './chains';
import { ACTED, acted, buildOf, FOR_NOW, USED, used, type Build } from './build';
import { attackOf, isDown, STRUCK, SWUNG, WEAPONS, weaponOf, type WeaponName } from './combat';
import type { Feature } from './feature';
import { FIREBALL, fireballSooner } from './fireball';
import { wornBy } from './gear';
import { balm, CAST, HEALED, isLast, STAFF } from './healing';
import { spareKnife } from './offhands';

/** Milliseconds, and tiles for nothing: a patch that strengthens or heals sets that off this often at most, how much sooner a Queen Bee makes something, and how long the strength of a spell lasts after it is thrown, so that it is there when it lands. */
export const MOMENT = { every: 4000, sooner: 1000, stronger: 1.6, lasts: 1200 } as const;
/** moment: what was just set off. lit: which slots have something waiting for their next use. */
export type BetweenNews = { moment: { back: WearSlot; front: WearSlot; item: ItemId } } | { lit: WearSlot[] };
interface Waits { /** Whose next use is stronger. blows: how many hits are left, see lentHits. hit: the last one that counted. until: when it ends, once used. */ stronger: Map<WearSlot, { blows: number; hit: string; until: number; much: number }>; /** How much, with the patch's Efficacy. */ mends: Map<WearSlot, number>; again: Map<string, number>; /** The last attack that the Cuckoo Clock counted: one is one, however many it hits. */ ticked: number; told: string }
const all = new WeakMap<Player, Waits>();
const of = (player: Player): Waits => all.get(player) ?? all.set(player, { stronger: new Map(), mends: new Map(), again: new Map(), ticked: -1, told: '' }).get(player)!;
const tell = (adventure: Adventure, player: Player, news: BetweenNews) => adventure.news('between', news as unknown as Note, player);

/** How long a piece waits between two uses by itself. */
export const aloneWait = (item: ItemId): number | undefined => rightWait(item) || (itemInfo(item).dash?.recharge ?? (item === 'fire_pendant' ? FIREBALL.every : ABILITIES[item]?.wait));
/** The dash of someone comes back this much sooner. */
function dashSooner(adventure: Adventure, player: Player, ms: number) {
  const { boots } = player;
  if (!boots || player.charge >= boots.charges) return;
  player.charge = Math.min(boots.charges, player.charge + ms / boots.recharge);
  adventure.news('dash', { sooner: ms }, player);
}
/** How many hits a patch makes stronger. Tobias wants a fixed number and no combo, so that nobody has to begin one in time. A fast weapon has more of them than a slow one: about `LENT` milliseconds of hits, which are 3 for a sword. */
const LENT = 1600, PULSING: ReadonlySet<ItemId> = new Set(['bloom_staff', 'cloud_staff', 'moonwood_lantern']);
export function lentHits(item: ItemId): number {
  const moves = WEAPONS[item as WeaponName]?.moves ?? WEAPONS.fists.moves, many = item === 'bloom_staff' ? STAFF.pulses.length : moves.length;
  return Math.max(1, Math.round(LENT * many / moves.reduce((ms, m) => ms + m.time, 0)));
}
/** One of them landed. A swing that hits several counts once, and one that hits nobody not at all. */
function landed(adventure: Adventure, player: Player, pulse: number) {
  const lit = of(player).stronger.get('weapon'), { item } = buildOf(adventure, player).slots.weapon ?? {};
  if (!lit || !item) return;
  const hit = `${attackOf(adventure, player)} ${PULSING.has(item) ? pulse : ''}`;
  if (hit === lit.hit) return;
  lit.hit = hit;
  // It ends with this step, so that everybody whom the same swing hits gets as much.
  if (--lit.blows <= 0) lit.until = adventure.now;
}
function setOff(adventure: Adventure, player: Player, { gives, front, much }: Moment) {
  const mine = of(player), build = buildOf(adventure, player), piece = build.slots[front];
  if (!piece) return;
  if (gives === 'mends') { mine.mends.set(front, Math.max(much, mine.mends.get(front) ?? 0)); return; }
  if (gives === 'stronger') { mine.stronger.set(front, { much: Math.max(much, mine.stronger.get(front)?.much ?? 0), blows: front === 'weapon' ? lentHits(piece.item) : 0, hit: '', until: Infinity }); return; }
  if (piece.item === 'silver_knives') { spareKnife(adventure, player); return; }
  if (SPIRIT.on && front === 'pendant') { refill(adventure, player, GIVES.bee * much); return; }
  const ms = MOMENT.sooner * much;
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
/** Whatever strengthens or heals rests now. */
function rest(adventure: Adventure, again: Map<string, number>, moment: Moment) { if (moment.gives !== 'sooner') again.set(keyOf(moment), adventure.now + (TOUCH.on ? TOUCH.every : MOMENT.every)); }
/** Another patch sets it off, with this much Efficacy more. Returns whether it was ready. */
export function setOffBy(adventure: Adventure, player: Player, moment: Moment, boost: number): boolean {
  const { again } = of(player), key = keyOf(moment);
  if (adventure.now < (again.get(key) ?? 0)) return false;
  rest(adventure, again, moment);
  setOff(adventure, player, { ...moment, much: moment.much + boost });
  acted(adventure, player, moment.from);
  return true;
}
/**
 * A Daisy Chain makes whatever is in front of it ready sooner. Nothing happens while nothing there waits.
 * It never counts as using anything or as a patch that acts, so none can set off another or itself.
 */
export function hurry(adventure: Adventure, player: Player, daisy: Daisy, boost = 0) {
  const mine = of(player), { slots, moments } = buildOf(adventure, player), { from, item, at, slot, to } = daisy, much = daisy.much + boost, wants = DAISY.sooner * much;
  if (isDown(adventure, player)) return;
  let ms = 0;
  if (slot) {
    const piece = slots[slot], press = slot === 'weapon' ? 'offhand' : slot;
    if (!piece || (press === 'boots' ? !player.boots || player.charge >= player.boots.charges : !isWaiting(adventure, player, press))) return;
    ms = wants;
    if (press === 'boots') dashSooner(adventure, player, ms); else sooner(adventure, player, press, ms);
  } else {
    const moment = moments.find(m => m.from === to), key = moment && keyOf(moment), left = key ? (mine.again.get(key) ?? 0) - adventure.now : 0;
    if (!key || left <= 0) return;
    ms = Math.min(wants, left); mine.again.set(key, adventure.now + left - ms);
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
  const mine = of(player), { moments } = buildOf(adventure, player);
  spend(adventure, player, slot);
  for (const moment of moments) {
    const key = keyOf(moment);
    if (moment.back !== slot || adventure.now < (mine.again.get(key) ?? 0)) continue;
    rest(adventure, mine.again, moment);
    setOff(adventure, player, moment);
    tell(adventure, player, { moment: { back: slot, front: moment.front, item: moment.item } });
    acted(adventure, player, moment.from);
  }
});
STRUCK.push((adventure, { player, move }) => { mendWith(adventure, player, 'weapon'); landed(adventure, player, move); });
HEALED.push((adventure, { player, much, pulse }) => { if (much) landed(adventure, player, pulse); });
/** The Cuckoo Clock: a Finisher that hits makes the dash and the right click ready sooner. */
STRUCK.push((adventure, { player, move }) => {
  const { weapon } = buildOf(adventure, player).slots, mine = of(player), attack = attackOf(adventure, player);
  if (!weapon?.ticks || mine.ticked === attack || !isLast(adventure, player, move)) return;
  mine.ticked = attack;
  const ms = TICK.sooner * weapon.ticks;
  dashSooner(adventure, player, ms);
  if (rightWait(weapon.item)) sooner(adventure, player, 'offhand', ms);
  acted(adventure, player, 'cuckoo_clock');
});
SWUNG.push((adventure, { player, move }) => {
  if (move === WEAPONS[weaponOf(wornBy(adventure, player))].moves.length - 1) used(adventure, player, 'weapon');
});
CAST.push((adventure, player) => {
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

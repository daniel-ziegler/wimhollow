// Ondalo's requests: each person has their own three, which wait until they bring what is wanted. The next one of that place comes with the next morning of the game. What it asks for is in rules/requests.ts.
import type { Adventure, Note } from '../adventure';
import { ROUND_MS } from '../daytime';
import type { DishId } from '../dishes';
import { isFood } from '../food';
import { GIFT_EVERY, handsOver, isWishId, isWishPlace, paidFor, PLACES_OF_WISHES, WISH_IDS, wishInfo, type WishId, type WishPlace } from '../requests';
import type { Items } from '../items';
import type { Player } from '../world';
import { isDown } from './combat';
import { knowsCooking } from './cook-stage';
import { anyPage, giveBook } from './cooking';
import { lessSeasoned } from './seasoned';
import type { Feature } from './feature';
import { besideTrader } from './trader';

/** Someone's three requests. from: when Ondalo asks for it, which for the one after a finished one is the next morning. done: those that they have brought at least once. many: all that they ever brought. */
interface Asked { now: { [P in WishPlace]: { id: WishId; from: number } }; done: WishId[]; many: number }
/** in: so many milliseconds until Ondalo asks for it. */
export type RequestsNews =
  | { asked: { [P in WishPlace]: { id: WishId; in: number } }; many: number }
  /** To whoever brought something. page and seed: the gift on top. */
  | { brought: { id: WishId; got: Items; page?: DishId; seed?: true } };

const noteOf = (adventure: Adventure, player: Player) => `requests:${adventure.key(player)}`;
/** The next one of a place: first each that they haven't had yet, in order, and then any but the last. */
function next(adventure: Adventure, place: WishPlace, done: readonly WishId[], last?: WishId): WishId {
  const all = WISH_IDS.filter(id => wishInfo(id).place === place), fresh = all.find(id => !done.includes(id)), others = all.filter(id => id !== last);
  return fresh ?? others[Math.floor(adventure.random() * others.length)]!;
}
function askedOf(adventure: Adventure, player: Player): Asked | null {
  const note = adventure.recall(noteOf(adventure, player)) as Partial<Asked> | undefined;
  if (!note) return null;
  const done = (note.done ?? []).filter(isWishId);
  // One that left the game makes room for another.
  const now = Object.fromEntries(PLACES_OF_WISHES.map(place => { const was = note.now?.[place]; return [place, was && isWishId(was.id) && wishInfo(was.id).place === place ? was : { id: next(adventure, place, done), from: 0 }]; })) as Asked['now'];
  return { now, done, many: Number(note.many) || 0 };
}
function tell(adventure: Adventure, player: Player, { now, many }: Asked) {
  const asked = Object.fromEntries(PLACES_OF_WISHES.map(place => [place, { id: now[place].id, in: Math.max(0, now[place].from - adventure.now) }])) as { [P in WishPlace]: { id: WishId; in: number } };
  adventure.news('requests', { asked, many } satisfies RequestsNews as unknown as Note, player);
}
function keep(adventure: Adventure, player: Player, asked: Asked) { adventure.remember(noteOf(adventure, player), asked as unknown as Note); tell(adventure, player, asked); }

function bring(adventure: Adventure, player: Player, place: WishPlace) {
  const asked = askedOf(adventure, player);
  if (!asked || asked.now[place].from > adventure.now) return;
  const { id } = asked.now[place], wish = wishInfo(id), hands = handsOver(adventure.bag(player), wish);
  if (!hands || !adventure.take(player, { [hands.item]: wish.many })) return;
  const done = asked.done.includes(id) ? asked.done : [...asked.done, id], many = asked.many + 1, got = paidFor(wish, hands.version);
  // Written down before anything is given, so that nothing is paid twice.
  keep(adventure, player, { now: { ...asked.now, [place]: { id: next(adventure, place, done, id), from: (Math.floor(adventure.now / ROUND_MS) + 1) * ROUND_MS } }, done, many });
  if (isFood(hands.item)) lessSeasoned(adventure, player, hands.item);
  const gift = many % GIFT_EVERY === 0, page = gift ? anyPage(adventure, player) : null, seed = gift && !page;
  adventure.give(player, seed ? { ...got, heirloom_seed: 1 } : got);
  adventure.news('requests', { brought: { id, got, ...(page && { page }), ...(seed && { seed: true }) } } satisfies RequestsNews as unknown as Note, player);
}

/** As if so much more time had gone by, on pages made for trying. */
export function hastenRequests(adventure: Adventure, ms: number) {
  for (const player of adventure.players.values()) {
    const asked = askedOf(adventure, player);
    if (!asked || !PLACES_OF_WISHES.some(place => asked.now[place].from > adventure.now)) continue;
    keep(adventure, player, { ...asked, now: Object.fromEntries(PLACES_OF_WISHES.map(place => [place, { ...asked.now[place], from: asked.now[place].from - ms }])) as Asked['now'] });
  }
}

export const requests: Feature = {
  gear: true,
  joined(adventure, player) { const asked = askedOf(adventure, player); if (asked) tell(adventure, player, asked); },
  /** { hear } the first time that someone looks at its requests. They stand on the Cooking page of the bag too, so whoever has no recipe book yet gets it now, except where it comes from the cook in the Mushroom Hollow and they haven't done that quest.
   *  { bring } hands over what one of them is about. */
  ask(adventure, player, { hear, bring: place }) {
    if (isDown(adventure, player) || !besideTrader(adventure, player)) return;
    if (hear === true) {
      if (adventure.recall(noteOf(adventure, player))) return;
      if (knowsCooking(adventure, player) && giveBook(adventure, player)) adventure.news('cooking', { has: true }, player);
      keep(adventure, player, { now: Object.fromEntries(PLACES_OF_WISHES.map(p => [p, { id: next(adventure, p, []), from: 0 }])) as Asked['now'], done: [], many: 0 });
    } else if (isWishPlace(place)) bring(adventure, player, place);
  },
};

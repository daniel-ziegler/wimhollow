// What Ondalo asks you for, as its window and the Cooking page of the bag show it. The rules are in rules/requests.ts, and ui/features/trader.ts hears from the server.
import { DISHES, isDishId, VERSION_NAMES, type DishId } from '../../rules/dishes';
import type { RequestsNews } from '../../rules/features/requests';
import { itemInfo, listItems, type ItemId, type Items } from '../../rules/items';
import { clueOf, GIFT_EVERY, handsOver, paidFor, PLACES_OF_WISHES, wishInfo, TIMES_FOR, type Wish, type WishId, type WishPlace } from '../../rules/requests';
import { MADE } from '../../rules/station';
import { knowsDish } from './cooking-page';
import { picture } from './pictures';

type News = Extract<RequestsNews, { asked: unknown }>;
type Brought = Extract<RequestsNews, { brought: unknown }>['brought'];
/** now: null until you have heard its requests. from: when it asks for that, by the clock of the page. heard, thank: for Ondalo's window, when any of it changes and when you brought something. */
export const asks = { now: null as { [P in WishPlace]: { id: WishId; from: number } } | null, many: 0, heard: (): void => {}, thank: (_: Brought): void => {} };
export function hearAsks({ asked, many }: News) {
  asks.now = Object.fromEntries(PLACES_OF_WISHES.map(place => [place, { id: asked[place].id, from: performance.now() + asked[place].in }])) as typeof asks.now;
  asks.many = many;
}
/** What it asks for right now. */
export const wishesNow = (): { place: WishPlace; wish: Wish }[] => { const { now } = asks; return now ? PLACES_OF_WISHES.filter(place => now[place].from <= performance.now()).map(place => ({ place, wish: wishInfo(now[place].id) })) : []; };
export const canBring = (bag: Readonly<Items>) => wishesNow().filter(({ wish }) => handsOver(bag, wish)).length;
export const wantedDish = (id: DishId): Wish | null => wishesNow().find(({ wish }) => wish.wants === id)?.wish ?? null;

/** What goes into a dish that is asked for, with question marks for what you don't know yet. */
export function clueRow(wants: ItemId): string {
  if (!isDishId(wants)) return '';
  const knows = knowsDish(wants);
  return `<div class="clue" role="img" aria-label="${clueOf(wants, knows).map(part => (part ? itemInfo(part).name : 'unknown')).join(', ')}">${clueOf(wants, knows).map(part => (part ? picture(part, false, true) : '<b>?</b>')).join('')}<small>${knows ? `Made ${MADE[DISHES[wants].how]}` : `Not in your book yet. Made ${MADE[DISHES[wants].how]}`}</small></div>`;
}
/** The requests in Ondalo's window. thanks: what it says to what you just gave it. */
export function askCards(bag: Readonly<Items>, thanks: string): string {
  const { now, many } = asks, open = wishesNow(), left = GIFT_EVERY - many % GIFT_EVERY;
  if (!now) return '';
  const cards = PLACES_OF_WISHES.map(place => {
    const found = open.find(o => o.place === place);
    if (!found) return '<article class="later"><p>Something new tomorrow morning</p></article>';
    const { wish } = found, { wants, many: of } = wish, hands = handsOver(bag, wish), name = itemInfo(wants).name;
    return `<article><div class="art">${picture(wants, false, true)}${of > 1 ? `<b>${Math.min(of, bag[wants] ?? 0)}/${of}</b>` : ''}</div><div><h3>${name}</h3><p>“${wish.says}”</p>${clueRow(wants)}</div><div class="pay gives"><small>${hands && hands.version !== 'plain' ? `${VERSION_NAMES[hands.version]}: ${TIMES_FOR[hands.version]}× as much` : 'For it you get'}</small>${listItems(paidFor(wish, hands?.version ?? 'plain')).map(([item, much]) => `<span title="${itemInfo(item).name}" aria-label="${much} ${itemInfo(item).name}">${picture(item, false, true)}${much}</span>`).join('')}<button type="button" data-bring="${place}" aria-label="Give ${name}" ${hands ? '' : 'disabled'}>Give</button></div></article>`;
  }).join('');
  return `<p class="gift" role="status">${thanks ? `<strong>${thanks}</strong>` : ''}<i>${Array.from({ length: GIFT_EVERY }, (_, i) => `<u class="${i < GIFT_EVERY - left ? 'on' : ''}"></u>`).join('')}</i>${left === 1 ? 'The next one brings a gift on top' : `A gift on top after ${left} more`}</p><div class="all">${cards}</div>`;
}
/** The same in short, for the Cooking page, so that you know at home what to grow and cook. */
export function asksInShort(bag: Readonly<Items>): string {
  const open = wishesNow();
  if (!open.length) return '';
  return `<aside class="makes asks"><h3>Ondalo asks for</h3>${open.map(({ wish }) => { const { wants, many } = wish, has = handsOver(bag, wish) ? many : Math.min(many, bag[wants] ?? 0); return `<div class="${has >= many ? 'enough' : ''}" data-tip="${wants}">${picture(wants)}<p><b>${itemInfo(wants).name}</b> ${has}/${many}<span>“${wish.says}”</span></p></div>`; }).join('')}</aside>`;
}

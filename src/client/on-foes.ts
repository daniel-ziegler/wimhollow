// What may be drawn on an enemy, whoever does it. With a few people and all their elements, enemies were covered in effects that told nobody anything, so nothing is there unless a player acts on it:
// the reaction to your own blow, one sign for your own element, its stun, and what it does itself (warnings, health, who it is after).
// So whatever is new on an enemy asks here first. `&onfoes=before` shows all of it, and so does the switch "On enemies" of ?test=feel.
import type { Element } from '../rules/patchwork';
import { isOther } from './others';

/** few: as in the game. */
export const onFoes = { few: true };
/** How much of the body the one element shows on once it is full, where 1 was usual. Of a region of shadow its own enemies wear less. */
export const WORN = { full: 0.5, region: 0.35 };
/** So much fewer pieces fly off an enemy under your own blow. */
export const PIECES = 0.5;
/** For so long after your last hit an enemy has a sign at all, in milliseconds. */
const YOURS = 3000;

/** Whether what this person does leaves an enemy as it looks. */
export const spares = (by: number | null | undefined): boolean => onFoes.few && isOther(by);
/** Whether an enemy that you hit last at this moment has a sign. */
export const isMarked = (yoursAt: number | undefined, now: number): boolean => !onFoes.few || now - (yoursAt ?? -1e9) < YOURS;

interface Has { readonly element: Element; readonly many: number; readonly most: number; readonly until: number }
/** The one element that shows: one that something of yours puts there, be it your weapon, your boots or a patch, and of those the fullest. What friends put there changes nothing that you do. was: the one until now, which only gives way to one that is clearly fuller, or they would take turns all the time. */
export function leading<H extends Has>(has: readonly H[], yours: readonly string[], now: number, was?: Element): H | undefined {
  const part = (h: H) => h.many / h.most + (h.element === was ? 0.25 : 0);
  return has.filter(h => h.many > 0 && h.until > now && yours.includes(h.element)).reduce<H | undefined>((best, h) => (!best || part(h) > part(best) ? h : best), undefined);
}
/** From the address, by main.ts. */
export function onFoesOf(query: URLSearchParams) { if (query.get('onfoes') === 'before' || query.get('fights') === 'before') onFoes.few = false; }
/** The same for a link, and nothing for what is as in the game. */
export const onFoesText = () => (onFoes.few ? '' : '&onfoes=before');

// On trial, only in the lab (`&tank=hearts`, rules/ringing.ts): each time something beside them goes off, hearts heal their owner a little and a Bluebell makes them tougher for a moment.
// Each ring of the Bluebell has its own time, and a new one doesn't make the others last longer. Neither counts as a patch that goes off, so they never set anything off.
import { BEATS, RINGS } from '../ringing';
import type { ItemId, WearSlot } from '../items';
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { ACTED, buildOf, FOR_NOW, USED } from './build';
import { enemiesNear, isDown, SHELTER } from './combat';
import type { Feature } from './feature';
import { heal } from './healing';

/** beats: so many hearts heal now. bells: how long each ring still lasts, in milliseconds. */
export interface RingingNews { by: number; beats?: number; bells?: number[] }
const bells = new WeakMap<Player, number[]>();
const ringing = (player: Player, now: number): number[] => (bells.get(player) ?? []).filter(until => until > now);

/** by: the number of a patch, or the gear that did it. */
function heard(adventure: Adventure, player: Player, by: number | ItemId | WearSlot) {
  if (!RINGS.on || isDown(adventure, player)) return;
  const mine = buildOf(adventure, player).rings.filter(r => (r.by as readonly unknown[]).includes(by));
  if (!mine.length || !enemiesNear(adventure, player, RINGS.near).length) return;
  const beats = mine.filter(r => r.item in BEATS), rung = mine.length - beats.length, { now } = adventure;
  if (beats.length) heal(adventure, player, player, beats.reduce((sum, r) => sum + BEATS[r.item]! * r.much, 0), 'balm', null);
  if (rung) { const all = ringing(player, now); for (let i = 0; i < rung; i++) { if (all.length >= RINGS.bell.most) all.shift(); all.push(now + RINGS.bell.lasts); } bells.set(player, all); }
  adventure.news('ringing', { by: player.id, ...(beats.length && { beats: beats.length }), ...(rung && { bells: ringing(player, now).map(until => until - now) }) } satisfies RingingNews as unknown as Note);
}
ACTED.push((adventure, player, by) => { heard(adventure, player, by); });
USED.push((adventure, player, slot) => { heard(adventure, player, slot); });
FOR_NOW.push((adventure, player, build) => {
  const many = RINGS.on ? ringing(player, adventure.now).length : 0;
  return many ? { ...build, guards: Math.min(SHELTER.most, build.guards + many * RINGS.bell.guards) } : build;
});
export const ringingHearts: Feature = { gear: true, left(_, player) { bells.delete(player); } };

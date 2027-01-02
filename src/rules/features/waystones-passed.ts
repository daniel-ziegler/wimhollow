// Which waystones someone has run past themselves. Only there do they wake up when they fall (`wakesAt` in revive.ts), which Becca asked for, so that nobody gets to a new place, or to Ondalo or the old spirit, by being beaten.
// It is each person's own, and has nothing to do with travelling: one can be powered, or sold by Ondalo, without this.
import type { Adventure } from '../adventure';
import { isWaystoneId, type WaystoneId } from '../waystones';
import type { Player } from '../world';
import { isOnSavedMap } from './map';

const noteOf = (adventure: Adventure, player: Player) => `waystones-passed:${adventure.key(player)}`;
/** Those that they have been past. Whoever played before this was written down has those that they had been near, and those on the land that their map shows. */
export function passedBy(adventure: Adventure, player: Player): ReadonlySet<WaystoneId> {
  const saved = adventure.recall(noteOf(adventure, player));
  if (Array.isArray(saved)) return new Set(saved.filter(isWaystoneId));
  const { lit } = (adventure.recall(`waystones:${adventure.key(player)}`) ?? {}) as { lit?: unknown }, near: unknown[] = Array.isArray(lit) ? lit : [], isSeen = isOnSavedMap(adventure, player);
  const passed = [...adventure.thingsOf('waystone')].filter(s => near.includes(s.state.stone) || isSeen(s)).map(s => s.state.stone).filter(isWaystoneId);
  adventure.remember(noteOf(adventure, player), passed);
  return new Set(passed);
}
/** They are past it now. Says whether that is new. */
export function pass(adventure: Adventure, player: Player, id: WaystoneId): boolean {
  const passed = passedBy(adventure, player);
  if (passed.has(id)) return false;
  adventure.remember(noteOf(adventure, player), [...passed, id]);
  return true;
}

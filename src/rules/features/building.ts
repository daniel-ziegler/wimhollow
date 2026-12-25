// Building walls, floors and doors with the builder's wand. What is allowed where is in building-plan.ts.
import type { Adventure } from '../adventure';
import { USE_SLACK } from '../config';
import { doorwayClear, COST, inReach, isPiece, planFor } from './building-plan';
import type { Feature } from './feature';

/** What everyone hears when a piece appears or is taken back. */
export interface BuildingNews { x: number; z: number; gone: boolean }

/** Room for a small village. Everything here is sent to each person who arrives. */
const MOST_PIECES = 1500;
/** Doors that someone wants shut while a person is still in them, and when to stop waiting. */
const closing = new WeakMap<Adventure, Map<number, number>>();
const PATIENCE_MS = 6000;

const tell = (adventure: Adventure, news: BuildingNews) => adventure.news('building', { ...news });

export const building: Feature = {
  /** { build, x, z, turn } puts up a piece, and { take } takes back the piece with that number. The browser shows what is allowed, so a no needs no words. */
  ask(adventure, player, { build, x, z, turn, take }) {
    if (!adventure.bag(player).builders_wand) return;
    if (isPiece(build) && Number.isFinite(x) && Number.isFinite(z)) {
      const at = { x: Number(x), z: Number(z) };
      if (!inReach(player, at, USE_SLACK)) return;
      const plan = planFor(adventure.land, adventure.players.values(), build, at.x, at.z);
      if (!plan) return;
      if (plan.instead) adventure.remove(plan.instead);
      else if (adventure.things.size >= MOST_PIECES || !adventure.take(player, COST)) return;
      adventure.clearGround(plan.x, plan.z);
      adventure.add(build, plan.x, plan.z, build === 'floor' ? {} : { turn: plan.instead ? plan.instead.state.turn ?? 0 : turn === 1 ? 1 : 0 });
      tell(adventure, { x: plan.x, z: plan.z, gone: false });
    } else if (typeof take === 'number') {
      const thing = adventure.things.get(take);
      if (!thing || !isPiece(thing.kind) || !inReach(player, thing, USE_SLACK)) return;
      adventure.remove(thing);
      adventure.give(player, COST);
      tell(adventure, { x: thing.x, z: thing.z, gone: true });
    }
  },
  use: {
    door(adventure, _player, door) {
      const waiting = closing.get(adventure) ?? new Map<number, number>();
      closing.set(adventure, waiting);
      if (!door.state.open) adventure.change(door, { open: true });
      else if (doorwayClear(door, adventure.players.values())) adventure.change(door, { open: false });
      else waiting.set(door.id, adventure.now + PATIENCE_MS); // shuts behind them
    },
  },
  step(adventure) {
    const waiting = closing.get(adventure);
    if (!waiting?.size) return;
    for (const [id, until] of waiting) {
      const door = adventure.things.get(id);
      if (door?.state.open && adventure.now < until && !doorwayClear(door, adventure.players.values())) continue;
      if (door?.state.open && adventure.now < until) adventure.change(door, { open: false });
      waiting.delete(id);
    }
  },
};

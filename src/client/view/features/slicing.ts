// The boards of cooking stations, with their knives and ghosts. Each one is a scene of its own, made when somebody comes near: view/slicing/table.ts.
import * as THREE from 'three';
import { hasBoard } from '../../../rules/features/slicing';
import { beside, stepOf, TURN } from '../../../rules/station';
import type { Game } from '../../game';
import { boardAt } from '../kitchen';
import { stumpSide, stumpTop } from '../slicing/shapes';
import { makeTable, SIZE, YAW, type Table } from '../slicing/table';
import { heightAt } from '../mountain/ground';
import { join, put } from '../shapes';
import type { Lamp } from '../sky';
import type { FeatureView, Scene } from './scene';

/** At which step of its station each was made. */
const steps = new WeakMap<Table, unknown>();
const all = new WeakMap<Game, Map<number, Table>>();
const tables = (game: Game) => all.get(game) ?? all.set(game, new Map()).get(game)!;
/** The table with this number, for its screen. Nothing if it is gone. */
export function tableOf(game: Game, id: number): Table | undefined {
  const mine = tables(game), thing = game.land.things.get(id);
  if (!hasBoard(thing)) return undefined;
  let table = mine.get(id);
  // A station that has grown gets a new one, with better knives.
  if (table && steps.get(table) !== thing.state.step) { table.group.removeFromParent(); mine.delete(id); table = undefined; }
  if (!table) {
    const y = heightAt(thing.x, thing.z), on = boardAt(stepOf(thing)), at = beside(thing, on.x, on.z);
    mine.set(id, table = makeTable(at.x, y + on.y, at.z, { yaw: TURN, size: on.size, ground: -on.y / on.size, rest: on.rest }));
    steps.set(table, thing.state.step);
  }
  return table;
}

function live(game: Game): Scene {
  const group = new THREE.Group(), mine = tables(game);
  let lamps: Lamp[] = [];
  return {
    group, grounded: true, get lamps() { return lamps; },
    frame(_, elapsed, near) {
      lamps = [];
      for (const [id, table] of mine) if (!hasBoard(game.land.things.get(id))) { table.group.removeFromParent(); mine.delete(id); }
      for (const thing of game.land.ofKind('cooking_fire')) if (hasBoard(thing)) {
        const shows = !near || near(thing.x, thing.z, 2.5), table = shows ? tableOf(game, thing.id)! : mine.get(thing.id);
        if (!table) continue;
        if (!table.group.parent) group.add(table.group);
        table.group.visible = shows;
        if (!shows) continue;
        for (let left = Math.min(0.1, elapsed / 1000); left > 0.0001; left -= 1 / 60) table.step(Math.min(left, 1 / 60));
        lamps.push(...table.lamps());
      }
    },
  };
}

export const slicing = {
  // Every kind needs a shape, but a table from before never stays, see given-back.ts.
  shapes: { chopping_table: { draw: () => ({ solid: put(join([stumpSide(), stumpTop()]), [0, 0, 0], [0, YAW, 0], SIZE) }) } },
  live: game => (game.gear ? live(game) : { group: new THREE.Group() }),
} satisfies FeatureView;

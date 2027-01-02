// Building walls, floors and doors with the builder's wand, and stone walls and gates with a stone wall in hand. What is allowed where is in building-plan.ts.
import type { Adventure } from '../adventure';
import { USE_SLACK } from '../config';
import { hasPlaced } from './bag';
import { hasMadeRoom } from './first-room';
import { pairsOf } from '../double-doors';
import { straighten } from '../floor-lines';
import { storyOf, TOP_STORY } from '../flights';
import { roofsFor, whyStay } from '../spots';
import { finishFor, finishOf, isStyle, WINDOW_COST, type Cut, type Finish } from '../house';
import { isPack } from '../furniture';
import { furnishedBy } from './furnishing';
import { costOf, costOver, doorwayClear, inReach, isPiece, isStone, onOthers, planFor, roofSwap } from './building-plan';
import { pastWalls, turnsWith } from '../roofs';
import type { Thing } from '../things';
import { formOf, isForm, STRAIGHT } from '../wall-forms';
import type { Player } from '../world';
import type { Feature } from './feature';
import { inCombat } from './in-combat';

/** What everyone hears when a piece appears or is taken back. */
export interface BuildingNews { x: number; z: number; gone: boolean; story?: number }

/** Room for a small village. Everything here is sent to each person who arrives. */
const MOST_PIECES = 1500;
/** Only what people built. A new world begins with more than a thousand other things, such as flowers to pick. */
const countPieces = ({ things }: Adventure) => { let n = 0; for (const { kind } of things.values()) if (isPiece(kind)) n++; return n; };
/** Doors that someone wants shut while a person is still in them, and when to stop waiting. */
const closing = new WeakMap<Adventure, Map<number, number>>();
const PATIENCE_MS = 6000;
/** How many ways the stones of a wall lie, so that a long one doesn't repeat itself. */
export const STONE_SHAPES = 4;

const tell = (adventure: Adventure, news: BuildingNews) => adventure.news('building', { ...news });

/** A door with the other half of a double door. */
const bothOf = (adventure: Adventure, door: Thing) => { const pair = door.kind === 'door' ? pairsOf(adventure.thingsOf('door')).get(door.id) : undefined; return pair ? [door, pair.door] : [door]; };

function swing(adventure: Adventure, _player: Player, door: Thing) {
  const waiting = closing.get(adventure) ?? new Map<number, number>();
  closing.set(adventure, waiting);
  const both = bothOf(adventure, door), open = !door.state.open;
  if (open || both.every(d => doorwayClear(d, adventure.players.values()))) { for (const d of both) if (d.state.open !== open) adventure.change(d, { open }); }
  else waiting.set(door.id, adventure.now + PATIENCE_MS); // shuts behind them
}

export const building: Feature = {
  /** Floors that people laid half a tile off from each other before the game did this by itself. */
  open: straighten,
  /** `form` and `turn` say how a wall stands, see wall-forms.ts. { build, x, z } puts up a piece on that tile or its nearest edge, { build: 'roof', over } makes all of the roof with that tile another kind (roofSwap), and { take } takes back the piece with that number. The browser shows what is allowed, so a no needs no words. */
  ask(adventure, player, { build, x, z, take, form, turn, style, pane, up, gable, cut, on, over, turns }) {
    // The browser says why (client/ui/features/building.ts).
    if (inCombat(adventure, player)) return;
    const wand = Boolean(adventure.bag(player).builders_wand);
    if (build === 'roof' && typeof over === 'number') {
      const tile = adventure.things.get(over);
      if (!wand || tile?.kind !== 'roof' || !inReach(player, tile, USE_SLACK) || (isPack(style) && !furnishedBy(adventure, player).packs.includes(style))) return;
      const past = pastWalls(adventure.things.values());
      if (past.has(tile)) return;
      const swap = roofSwap([...adventure.thingsOf('roof')].filter(t => !past.has(t)), tile, finishFor(build, { style: isStyle(style) ? style : '', pane: false, up: false, gable: gable === true }), Number.isInteger(turn) ? Math.abs(Number(turn)) % 2 : 0, turns === true);
      if (!swap.changes.length || !adventure.take(player, swap.takes)) return;
      for (const { thing, state } of swap.changes) adventure.change(thing, state);
      adventure.give(player, swap.gives);
      hasPlaced(adventure, player, 'builders_wand');
      tell(adventure, { x: tile.x, z: tile.z, gone: false, ...(storyOf(tile) && { story: storyOf(tile) }) });
    } else if (isPiece(build) && (wand || isStone(build)) && Number.isFinite(x) && Number.isFinite(z)) {
      const how = isForm(form) ? form : STRAIGHT, way = Number.isInteger(turn) ? Math.abs(Number(turn)) % 4 : 0;
      // A style comes with its pack of furniture.
      if (isPack(style) && !furnishedBy(adventure, player).packs.includes(style)) return;
      const asked: Finish = finishFor(build, { style: isStyle(style) ? style : '', pane: pane === true, up: up === true, gable: gable === true, cut: cut as Cut });
      const at = { x: Number(x), z: Number(z) };
      // They build on the story that they are on. What goes on a roof goes on any, as it is seen from outside.
      const story = build === 'roof' && asked.cut && Number.isInteger(on) && Number(on) >= 0 && Number(on) <= TOP_STORY ? Number(on) : player.story ?? 0, land = adventure.land.on(story);
      const set = Math.hypot(at.x, at.z) < 1e5 ? onOthers(land, build, at.x, at.z, how, way, asked) : null;
      if (!set || typeof set === 'function') return;
      const { finish } = set, plan = planFor(land, adventure.players.values(), build, set.x, set.z, set.form, set.turn, finish);
      if (!plan || !inReach(player, plan, USE_SLACK)) return;
      const was = plan.instead && isPiece(plan.instead.kind) && !plan.instead.state.spare ? costOf(plan.instead.kind, formOf(plan.instead.state), finishOf(plan.instead.state)) : {};
      const { takes, gives } = costOver(costOf(build, plan.form, finish), was);
      if ((!plan.instead && countPieces(adventure) >= MOST_PIECES) || !adventure.take(player, takes)) return;
      // A roof turns as a whole.
      const old = plan.instead;
      if (old && build === 'roof') for (const tile of turnsWith(adventure.thingsOf('roof'), old)) if (tile !== old && ((Number(tile.state.turn) || 0) !== (plan.turn ?? 0) || (tile.state.gable === true) !== (finish.gable === true))) adventure.change(tile, { turn: plan.turn ?? 0, gable: finish.gable === true });
      if (old) adventure.remove(old);
      // A floor or stairs over a room take the place of its roof.
      if (build === 'floor' || build === 'stairs') for (const roof of roofsFor(land, { kind: build, x: plan.x, z: plan.z, state: { turn: plan.turn ?? 0, form: plan.form ?? STRAIGHT } })) { adventure.remove(roof); adventure.give(player, costOf('roof', formOf(roof.state), finishOf(roof.state))); }
      const made = adventure.add(build, plan.x, plan.z, { ...(story && { story }), ...(adventure.intro && !story && { by: String(old?.state.by || adventure.key(player)) }), ...(build === 'stairs' && { tall: true }), ...(finish.style && { style: finish.style }), ...(finish.pane && { pane: true, ...(finish.frame !== undefined && finish.frame !== finish.style && { frame: finish.frame }) }), ...(finish.up && { up: true }), ...(finish.gable && { gable: true }), ...(finish.cut && { cut: finish.cut }), ...(plan.turn === undefined ? {} : { turn: plan.turn, ...(plan.form && { form: plan.form }), ...(build === 'stone_wall' && { shape: Math.floor(adventure.random() * STONE_SHAPES) }) }) });
      // The second half of a double door joins the first as that is.
      if (build === 'door') { const [, other] = bothOf(adventure, made); if (other?.state.open) adventure.change(made, { open: true }); }
      adventure.give(player, gives);
      hasPlaced(adventure, player, isStone(build) ? 'stone_wall' : 'builders_wand');
      if (!story && adventure.intro) hasMadeRoom(adventure, made);
      // It becomes one with the floors that it touches.
      if (made.kind === 'floor' && formOf(made.state)) straighten(adventure);
      tell(adventure, { x: plan.x, z: plan.z, gone: false, ...(story && { story }) });
    } else if (typeof take === 'number') {
      const thing = adventure.things.get(take);
      if (!thing || !isPiece(thing.kind) || !(wand || isStone(thing.kind)) || !inReach(player, thing, USE_SLACK) || whyStay(adventure.land, adventure.players.values(), thing)) return;
      // From any story, because people see the roof and the upper walls of a house from outside.
      const finish = finishOf(thing.state), was = thing.state.spare ? {} : costOf(thing.kind, formOf(thing.state), finish);
      // First what is on a roof, and then the roof.
      if (thing.kind === 'roof' && finish.cut) { adventure.change(thing, { cut: '' }); adventure.give(player, costOver(was, costOf('roof', formOf(thing.state), { ...finish, cut: '' })).takes); }
      // And first the window of a wall.
      else if (finish.pane) { adventure.change(thing, { pane: false, cut: '' }); adventure.give(player, WINDOW_COST); }
      else { adventure.remove(thing); adventure.give(player, was); }
      tell(adventure, { x: thing.x, z: thing.z, gone: true, ...(storyOf(thing) && { story: storyOf(thing) }) });
    }
  },
  use: { door: swing, stone_gate: swing },
  step(adventure) {
    const waiting = closing.get(adventure);
    if (!waiting?.size) return;
    for (const [id, until] of waiting) {
      const door = adventure.things.get(id);
      const both = door?.state.open && adventure.now < until ? bothOf(adventure, door) : [];
      if (!both.every(d => doorwayClear(d, adventure.players.values()))) continue;
      for (const d of both) if (d.state.open) adventure.change(d, { open: false });
      waiting.delete(id);
    }
  },
};

// The fence puzzles: draw a fence through a garden beside the road, so that no mouse can reach a seed.
// Two small gardens teach it, one after the other. Finishing the third opens the chest, which teaches the builder's wand.
// Everyone sees the same fences, except on the longer first trail and wherever puzzles lie in the ground, where each person has their own (own-puzzles.ts). See puzzle-board.ts for the rules of a fence.
import type { Adventure } from '../adventure';
import { CAVE, CAVE_ROOM, gotNoteOf, isEachOwn, isUp, SIGN_REACH, signOf } from '../cave';
import { leaveCaves, oldPuzzles, takeInCaves, thingOfOld } from './cave-doors';
import { far } from '../numbers';
import type { Thing } from '../things';
import type { Player } from '../world';
import { openChest, openOwn } from './chest';
import { isDown } from './combat';
import type { Feature } from './feature';
import { bramblesOn, FLAG, flagWay, hedgeOf, isShutIn, lengthOf, spotAlong, trailFrom } from './grove';
import { allFences, drawsFrom, fenceText, GARDENS, holds, isFence, isFinished, nearEnough, pulledBack, reachOf, readFence, REPLACED, toLand, type Garden } from './puzzle-board';
import { changeGarden, changePuzzle, chestFor, forgetOwn, gardenFor, puzzleFor, sharing, whose } from './own-puzzles';
import { ALL_GARDENS, clearFinds, endWaiting, gardensOf, isBuiltOn, isMissing, keepWaiting, placeOfGarden, shrinesAside } from './puzzle-places';
import { solvedAlone } from './levels';
import { teach, teachOwn } from './teaching';

/** What everyone hears: someone is drawing, or a finished fence doesn't hold and is about to be pulled back. */
export type PuzzleNews = { garden: string } & ({ drawing: number[]; by: number } | { raid: number[] });

/** What attempts at a garden call their moves: the corners after the start post. */
const movesOf = (fence: readonly number[]) => fence.slice(1);
const MOST_TRAIL = 80;
/**
 * Writes down where the fence went since the last message. The browser says it as pairs in `trail`: how many milliseconds ago, and the corner
 * that was added, or, below 0, how many corners were left. If that doesn't lead to this fence, only the fence itself counts.
 */
function track(adventure: Adventure, player: Player, { id, board }: Garden, from: unknown, trail: unknown, fence: readonly number[]) {
  const steps: { ago: number; fence: number[] }[] = [];
  if (isFence(board, from) && Array.isArray(trail) && trail.length <= MOST_TRAIL && trail.length % 2 === 0 && trail.every(n => Number.isInteger(n))) {
    let at = [...from];
    for (let i = 0; i < trail.length; i += 2) {
      const ago = Number(trail[i]), to = Number(trail[i + 1]);
      at = to < 0 ? at.slice(0, -to) : [...at, to];
      steps.push({ ago: Math.max(0, Math.min(5000, ago)), fence: at });
    }
    if (at.join() !== fence.join() || !steps.every(s => isFence(board, s.fence))) steps.length = 0;
  }
  for (const step of steps) adventure.attempts.now(player, 'fence', id, movesOf(step.fence), step.ago);
  adventure.attempts.now(player, 'fence', id, movesOf(fence));
}

const REACH = 5; // tiles from the edge of a garden
const slept = (id: string) => `puzzle:slept:${id}`;
const HOLD_MS = 2500; // how long one person's hand keeps others from drawing, after its last move
type Hand = { by: number; until: number };
const allHands = new WeakMap<Adventure, Map<string, Hand>>();
function handsOf(adventure: Adventure) {
  let hands = allHands.get(adventure);
  if (!hands) allHands.set(adventure, hands = new Map());
  return hands;
}
const thingOf = (adventure: Adventure, { id }: Garden): Thing | undefined => adventure.thingsOf('garden').find(t => t.state.board === id);
/** The chest that the last garden locks. */
const chestOf = (adventure: Adventure) => adventure.thingsOf('chest').find(c => c.state.lock === 'garden' || (adventure.intro && c.state.recipe === 'builders_wand'));
/** Whether every garden before this one is solved. */
const gardensIn = (adventure: Adventure) => gardensOf(adventure.land.map, adventure.gear).filter(g => !isMissing(adventure.land.map, g.id));
/** On the longer first trail no garden waits for another, so that nothing people pass looks as if it could be used and then can't. */
const isOpen = (adventure: Adventure, garden: Garden) => (adventure.intro && !(garden.alone && !garden.lesson)) || garden.alone === true || (!garden.alone && GARDENS.slice(0, GARDENS.indexOf(garden)).every(g => thingOf(adventure, g)?.state.solved));

/** Whether solving it opens the brambles on the way to the next. */
const leadsOn = (garden: Garden) => !garden.chest && !garden.alone;

function show(adventure: Adventure, { id, board }: Garden, thing: Thing, to?: Player) {
  for (const player of to ? [to] : adventure.players.values()) adventure.news('puzzle', { garden: id, drawing: readFence(board, gardenFor(adventure, player, thing).fence), by: 0 }, player);
}
/** Tells whoever sees the same fences as this person. */
const tell = (adventure: Adventure, player: Player, news: PuzzleNews) => { for (const p of sharing(adventure, player)) adventure.news('puzzle', news, p); };
/** Whose hand is at which garden, for each set of fences. */
const handAt = (adventure: Adventure, player: Player, id: string) => `${id} ${whose(adventure, player)}`;
/** Puts a garden where GARDENS says. `old` is the same one from a save in which it lay elsewhere: it keeps its fence. The chest comes along. `solved`: the one that lay here before was solved, so this one counts as solved too. `waited`: how it was before something stood in its way. */
function lay(adventure: Adventure, garden: Garden, old?: Thing, solved = false, waited?: Thing['state']) {
  const { id, board, wide, deep } = garden, [endX, endY] = board.at[board.end]!;
  clearFinds(adventure, garden, reachOf(garden) + 0.5);
  if (garden.alone) shrinesAside(adventure, garden, reachOf(garden) + 2);
  if (old) adventure.remove(old);
  adventure.add('garden', garden.x, garden.z, old?.state ?? waited ?? { board: id, fence: fenceText((solved && [...allFences(board)].find(f => holds(board, f))) || [board.start]), solved, up: !garden.cave, waits: garden.cave?.after !== undefined });
  if (garden.chest) {
    const before = adventure.thingsOf('chest').find(c => c.state.recipe === 'builders_wand'), { x, z } = toLand(garden, [endX + 62, endY]);
    if (before) adventure.remove(before);
    adventure.add('chest', x, z, ((old ?? solved) && before?.state) || { lock: 'garden', recipe: 'builders_wand' });
  }
  // Nothing hides the sign of an old one.
  if (garden.cave) { const sign = signOf(garden); for (const [x, z] of [[0, 0], [1.6, 1.6]] as const) adventure.clearGround(sign.x + x, sign.z + z); }
  // Each call clears three tiles by three.
  for (let across = -0.3; across <= wide + 0.3; across += 0.9) for (let down = -0.3; down <= deep + 0.3; down += 0.9) {
    const spot = [across / wide * 1000, down / deep * 1000] as const;
    if (Math.hypot(spot[0] - 500, spot[1] - 500) > 510) continue;
    const at = toLand(garden, spot);
    adventure.clearGround(at.x, at.z);
  }
}

// ---- the way into the forest ----
/** Plants the brambles and makes room for the gardens between them. Those that stand right already stay as they are, open or not. */
function plant(adventure: Adventure) {
  const spots = bramblesOn(adventure.land), right = new Set<number>();
  for (const old of adventure.thingsOf('bramble')) {
    const i = spots.findIndex(({ x, z, gate }) => gate === old.state.gate && Math.hypot(old.x - x, old.z - z) < 0.05);
    if (i < 0) adventure.remove(old); else right.add(i);
  }
  spots.forEach(({ x, z, gate }, i) => {
    if (right.has(i)) return;
    for (const lying of adventure.thingsOf('pickup')) if (Math.hypot(lying.x - x, lying.z - z) < 0.8) adventure.remove(lying);
    // In the way of something that people built, or right beside it: their building stays, and closes the gap just as well.
    if (adventure.land.isFree(x, z, 0.1)) adventure.add('bramble', x, z, { gate, shape: i % 3, turn: (i * 7) % 4 });
  });
  adventure.remember('puzzle:brambles', hedgeOf(adventure.land.map).planted);
}
/** When each garden that was solved since the start began to open the path behind it, and how far along that is. */
const allOpening = new WeakMap<Adventure, Map<string, { began: number; tiles: number }>>();
/** Opens the path behind a garden as far as this many tiles from its last post. Returns whether that was all of it. */
function openPath(adventure: Adventure, garden: Garden, from: number, to: number): boolean {
  const { map } = adventure.land, way = flagWay(map, garden, GARDENS[GARDENS.indexOf(garden) + 1]!), long = lengthOf(way), [mouth] = trailFrom(map, garden.id);
  for (let at = from; at <= Math.min(to, long); at += 0.5) {
    const spot = spotAlong(way, at);
    adventure.clearGround(spot.x, spot.z);
    if (Math.hypot(spot.x - mouth!.x, spot.z - mouth!.z) > 2.2) continue;
    for (const thing of adventure.thingsOf('bramble')) if (thing.state.gate === garden.id && !thing.state.open) adventure.change(thing, { open: true });
  }
  return to >= long;
}

/** Sets someone who stands among closed brambles in front of the first garden. */
function letOut(adventure: Adventure, player: Player) {
  if (!allOpening.has(adventure) || adventure.land.map.places || !isShutIn(player, id => thingOf(adventure, GARDENS.find(g => g.id === id)!)?.state.solved === true)) return;
  const first = GARDENS[0]!, { x, z } = adventure.land.nearestFree(first.x - 2, first.z + 1.8);
  adventure.moveTo(player, x, z);
}
/** Starts all gardens over for everyone, with the brambles and the chest closed again. What people learned and carry stays. */
export function startOver(adventure: Adventure) {
  leaveCaves(adventure);
  if (isEachOwn(adventure)) forgetOwn(adventure, 'garden');
  for (const garden of gardensIn(adventure)) {
    const thing = thingOf(adventure, garden);
    endWaiting(adventure, garden.id);
    if (!thing) continue;
    adventure.attempts.over('fence', garden.id, 'reset');
    const none = { fence: fenceText([garden.board.start]), solved: false, clues: 0, gone: false, up: !garden.cave, cave: CAVE.none };
    adventure.change(thing, none);
    for (const player of adventure.players.values()) if (whose(adventure, player)) changeGarden(adventure, player, thing, none);
    show(adventure, garden, thing);
  }
  handsOf(adventure).clear();
  allOpening.get(adventure)?.clear();
  if (!adventure.land.map.places) for (const thing of adventure.thingsOf('bramble')) if (thing.state.open) adventure.change(thing, { open: false });
  const chest = adventure.thingsOf('chest').find(c => c.state.recipe === 'builders_wand');
  if (chest) adventure.change(chest, { open: false, lock: 'garden' });
  for (const player of adventure.players.values()) letOut(adventure, player);
}

/** The sign beside an old puzzle brings it out of the ground, for whoever asks. Someone who stands there is carried up with it (client/view/discs.ts). */
function wakeOld(adventure: Adventure, player: Player, id: unknown) {
  const old = oldPuzzles(adventure).find(g => g.id === id), thing = old && thingOfOld(adventure, old), state = thing && puzzleFor(adventure, player, thing);
  if (!old || !thing || !state || state.up !== false || state.gone || state.waits || isDown(adventure, player) || far(player, signOf(old)) > SIGN_REACH + 0.5) return;
  // Where the others have built once they were all through with it, it can't come up. Whoever is new gets what it keeps right away (cave.ts).
  changePuzzle(adventure, player, thing, isBuiltOn(adventure, old, CAVE_ROOM) ? { solved: true, gone: true } : { up: true });
}

/** Worlds from before a puzzle had a sign have it out of the ground already. Each goes to sleep once, just as it is. Where one was solved, its cave has been there and gone, and what it gave stays given. */
function layDown(adventure: Adventure) {
  takeInCaves(adventure);
  for (const old of oldPuzzles(adventure)) {
    const thing = thingOfOld(adventure, old), { id, cave } = old;
    if (!thing || adventure.recall(slept(id))) continue;
    adventure.remember(slept(id), true);
    if (thing.state.gone || thing.state.cave) continue;
    // What the one near the Wartlock keeps came only with its cave, so that still comes up.
    if (thing.state.solved && cave.after) { adventure.change(thing, { waits: true }); continue; }
    adventure.change(thing, thing.state.solved ? { up: false, gone: true, cave: CAVE.left } : { up: false, waits: cave.after !== undefined });
    if (thing.state.solved && cave.gives) for (const key of adventure.known) adventure.remember(gotNoteOf(key, id), true);
  }
}

export const puzzle: Feature = {
  seen: { garden: gardenFor, chest: chestFor },
  open(adventure) {
    // The spots were picked for this land. Another land needs spots of its own.
    if (!adventure.land.map.wild || adventure.land.map.size < 128) return;
    // One by one, because a world saved earlier has only some of them, or has them in other places.
    const solved = new Set<string>();
    for (const thing of adventure.thingsOf('garden')) {
      const now = REPLACED[String(thing.state.board)];
      if (!now) continue;
      if (thing.state.solved) solved.add(now);
      adventure.remove(thing);
    }
    // A board that was swapped for another goes.
    if (adventure.gear) for (const thing of adventure.thingsOf('garden')) if (!ALL_GARDENS.some(g => g.id === thing.state.board) || isMissing(adventure.land.map, thing.state.board)) adventure.remove(thing);
    for (const garden of gardensIn(adventure)) {
      const thing = thingOf(adventure, garden);
      if (thing?.x === garden.x && thing.z === garden.z) continue;
      // It waits until that is gone. One that lay elsewhere waits too, because another puzzle may lie there now.
      if (garden.alone && isBuiltOn(adventure, garden, reachOf(garden) + 1)) { if (thing) { keepWaiting(adventure, garden.id, thing.state); adventure.remove(thing); } continue; }
      const waited = thing ? undefined : endWaiting(adventure, garden.id);
      lay(adventure, garden, thing, solved.has(garden.id), waited);
    }
    layDown(adventure);
    if (oldPuzzles(adventure).length) for (const chest of adventure.thingsOf('chest')) if (chest.state.recipe === 'builders_wand') adventure.remove(chest);
    // The longer first trail has no hedges at all: Wim leads the way there instead.
    if (adventure.intro) for (const old of adventure.thingsOf('bramble')) adventure.remove(old);
    else if (adventure.recall('puzzle:brambles') !== hedgeOf(adventure.land.map).planted) plant(adventure);
    const opening = new Map<string, { began: number; tiles: number }>();
    allOpening.set(adventure, opening);
    for (const garden of gardensIn(adventure)) if (leadsOn(garden) && thingOf(adventure, garden)?.state.solved) { openPath(adventure, garden, 0, Infinity); opening.set(garden.id, { began: 0, tiles: Infinity }); }
  },
  step(adventure) {
    const opening = allOpening.get(adventure);
    if (!opening || opening.size === 0) return;
    for (const [id, one] of opening) {
      if (one.tiles === Infinity) continue;
      // Just ahead of the flag.
      const tiles = (adventure.now - one.began - FLAG.wait) / FLAG.hop * FLAG.far + 2;
      if (tiles < one.tiles + 0.5) continue;
      one.tiles = openPath(adventure, GARDENS.find(g => g.id === id)!, one.tiles, tiles) ? Infinity : tiles;
    }
  },
  /** Someone who last stood where brambles grow now comes in front of them. */
  joined: letOut,
  left(adventure, player) {
    const hands = handsOf(adventure);
    for (const garden of gardensIn(adventure)) {
      const thing = thingOf(adventure, garden), at = handAt(adventure, player, garden.id);
      if (thing && hands.get(at)?.by === player.id) {
        hands.delete(at);
        show(adventure, garden, thing);
        // What they had drawn and not let go of is gone.
        adventure.attempts.now(player, 'fence', garden.id, movesOf(readFence(garden.board, gardenFor(adventure, player, thing).fence)));
      }
    }
  },
  boards(adventure) {
    return gardensIn(adventure).flatMap(garden => {
      const thing = thingOf(adventure, garden), { id, board, x, z } = garden;
      if (!thing || !isOpen(adventure, garden)) return [];
      const one = (of: string, { fence, solved, ...rest }: Thing['state']) => (solved || !isUp(rest as Thing['state']) ? [] : [{ puzzle: 'fence', board: id, of, x, z, come: nearEnough(garden, false), go: drawsFrom(garden), layout: board, moves: movesOf(readFence(board, fence)) }]);
      return [...one('', thing.state), ...[...adventure.players.values()].flatMap(p => { const of = whose(adventure, p); return of ? one(of, gardenFor(adventure, p, thing)) : []; })];
    });
  },
  /** { garden, fence, done }: where the fence goes now, and whether the hand let go of it. { from, trail }: how it got there, see track. */
  ask(adventure, player, { garden: id, fence, done, from, trail, wake }) {
    if (wake !== undefined) { wakeOld(adventure, player, wake); return; }
    const garden = gardensIn(adventure).find(g => g.id === id), thing = garden && thingOf(adventure, garden);
    if (!garden || !thing) return;
    const state = gardenFor(adventure, player, thing), at = handAt(adventure, player, garden.id);
    if (state.solved || !isUp(state) || !isFence(garden.board, fence) || !isOpen(adventure, garden)) return;
    if (Math.hypot(player.x - garden.x, player.z - garden.z) > reachOf(garden) + REACH) return;
    const hands = handsOf(adventure), hand = hands.get(at);
    if (hand && hand.by !== player.id && adventure.now < hand.until) { if (done === true) show(adventure, garden, thing, player); return; }
    track(adventure, player, garden, from, trail, fence);
    if (done !== true) {
      hands.set(at, { by: player.id, until: adventure.now + HOLD_MS });
      tell(adventure, player, { garden: garden.id, drawing: fence, by: player.id });
      return;
    }
    hands.delete(at);
    const finished = isFinished(garden.board, fence), solved = finished && holds(garden.board, fence), wrong = finished && !solved;
    if (wrong) adventure.attempts.wrong(player, 'fence', garden.id);
    if (solved) adventure.attempts.over('fence', garden.id, 'solved', player);
    // What is saved is the fence pulled back already. Everyone hears of the raid first, and sees it pulled back once the mice have eaten.
    if (wrong) tell(adventure, player, { garden: garden.id, raid: fence });
    const text = fenceText(wrong ? pulledBack(fence) : fence);
    // Before whatever it brings, so that the screens of those it is for know whose it is.
    if (solved) for (const one of sharing(adventure, player)) adventure.news('bag', { solved: player.id }, one);
    if (text !== state.fence) changeGarden(adventure, player, thing, { fence: text, solved });
    else if (!wrong) show(adventure, garden, thing);
    if (solved && whose(adventure, player)) {
      const place = placeOfGarden(garden.id), chest = garden.chest && chestOf(adventure);
      solvedAlone(adventure, player, thing);
      // Where it opens a cave, that gives it.
      if (place && !garden.cave) teachOwn(adventure, player, place);
      if (chest) { adventure.show(player, chest); openOwn(adventure, player, chest); }
      if (leadsOn(garden)) allOpening.get(adventure)?.set(garden.id, { began: adventure.now, tiles: 0 });
      return;
    }
    if (solved && adventure.gear) { const place = placeOfGarden(garden.id); if (place) teach(adventure, place); }
    if (solved && leadsOn(garden)) allOpening.get(adventure)?.set(garden.id, { began: adventure.now, tiles: 0 });
    if (solved && garden.chest) { const chest = chestOf(adventure); if (chest) openChest(adventure, chest); }
  },
};

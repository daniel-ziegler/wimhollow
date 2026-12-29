// The crows beside the puzzles, what people feed them, and the marks they leave in a fence garden. The move they show at the cairns is drawn with the stones, in cairns.ts.
import { discAt } from '../discs';
import * as THREE from 'three';
import { beside, cairnsIn, slabAcross } from '../../../rules/features/cairns';
import { CLUES, cluesIn, crowAt, FOOD, hintsAt, perchAt, perchAtCairns, waitsAt, type Clue, type CrowNews } from '../../../rules/features/crow';
import { lineBetween, toLand, type Garden } from '../../../rules/features/puzzle-board';
import { CAIRN_PLACE_IDS, type CairnPlace } from '../../../rules/features/puzzle-places';
import type { ItemId } from '../../../rules/items';
import { along, FENCINGS, furrow, type Fencing } from '../../fencing';
import type { Game } from '../../game';
import { STACKINGS } from '../../stacking';
import { Batch } from '../ink';
import { shapeOfItem } from '../items';
import { groundAt, heightAt } from '../mountain/ground';
import { isUp, risesOn } from '../../../rules/cave';
import { COLORS } from '../palette';
import { bare, join, part } from '../shapes';
import { heights } from './cairns';
import { Crow, PERCH, type Pose } from './crow-figure';
import type { FeatureView, Scene } from './scene';

const { corals, teals, golds } = COLORS, CREAM = 0xfbf3e2;
const FACING_YOU = 0.733;
const FLY_MS = 620, PECK_MS = 520, FOOD_MS = 460, GULP_MS = 420, NO_MS = 900, GROW_MS = 320;
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);

/** Two plain coral sticks laid across each other: no fence here. */
const twigs = () => join([0.78, -0.72].flatMap((turn, i) => [
  part(new THREE.CylinderGeometry(0.028, 0.036, 0.5, 7).rotateX(Math.PI / 2).rotateY(turn), corals[1], 0, 0.035 + i * 0.045),
  bare(part(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 7).rotateX(Math.PI / 2).translate(0, 0, 0.25).rotateY(turn), corals[3], 0, 0.035 + i * 0.045)),
]));
/** Small pegs along a furrow with teal string between them: the fence goes here. */
function pegs(garden: Garden, line: number) {
  const { board } = garden, { a, b } = board.lines[line]!, curve = furrow(board, a, b), at = (s: number) => { const { x, z } = toLand(garden, along(curve, s)); return new THREE.Vector3(x - garden.x, 0, z - garden.z); };
  let long = 0;
  for (let i = 1; i <= 20; i++) long += at(i / 20).distanceTo(at((i - 1) / 20));
  const count = Math.max(2, Math.round(long / 0.3)), parts: THREE.BufferGeometry[] = [], spots = Array.from({ length: count }, (_, i) => at((i + 0.5) / count));
  for (const { x, z } of spots) parts.push(part(new THREE.CylinderGeometry(0.036, 0.03, 0.24, 8), CREAM, x, 0.14, z), bare(part(new THREE.CylinderGeometry(0.041, 0.041, 0.045, 8), golds[1], x, 0.235, z)));
  parts.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spots.map(p => p.clone().setY(0.18))), count * 5, 0.017, 6), teals[1]));
  return join(parts);
}

/** Where the crow of each place is right now, for the button over it: a garden's id, or `cairns`. */
/** The crow that comes by when you first find what crows eat. The screen sets `wants`, and then says when it `leaves`. */
export const visitor = { wants: null as { x: number; z: number } | null, leaves: false, /** Whether it sits there now, and where. */ at: null as { x: number; y: number; z: number } | null };
export const crows = new Map<string, { figure: THREE.Object3D; x: number; z: number; /** Busy with an answer. */ busy: boolean }>();

type Doing = 'fly' | 'peck' | 'wait' | 'gulp' | 'no';
interface Act { what: Doing; ms: number; to?: THREE.Vector3; done?(now: number): void; began?: number; from?: THREE.Vector3 }
/** One crow, with what it still has to do. */
class Bird {
  readonly crow = new Crow();
  readonly at = new THREE.Vector3();
  private acts: Act[] = [];
  private turn = FACING_YOU;
  get busy() { return this.acts.length > 0; }
  sit(at: THREE.Vector3) { this.acts = []; this.at.copy(at); this.turn = FACING_YOU; }
  add(...acts: Act[]) { this.acts.push(...acts); }
  flyTo(to: THREE.Vector3, done?: (now: number) => void) { this.add({ what: 'fly', ms: FLY_MS, to: to.clone(), ...(done && { done }) }); }
  frame(now: number, elapsed: number, size: number) {
    const pose: Pose = { fly: 0, peck: 0, no: 0, hop: 0 };
    let act = this.acts[0];
    while (act) {
      act.began ??= now; act.from ??= this.at.clone();
      if (now - act.began < act.ms) break;
      // Pictures can be far apart, so each one ends where it should.
      if (act.to) this.at.copy(act.to);
      const ended: number = act.began + act.ms;
      this.acts.shift(); act.done?.(now);
      act = this.acts[0];
      if (act) act.began ??= Math.max(ended, now - 200);
    }
    let goal = FACING_YOU;
    if (act) {
      const t = Math.max(0, Math.min(1, (now - act.began!) / act.ms));
      if (act.what === 'fly') {
        const { from, to } = act as Required<Act>, far = Math.hypot(to.x - from.x, to.z - from.z);
        this.at.lerpVectors(from, to, ease(t)); this.at.y += Math.sin(t * Math.PI) * Math.min(1.1, 0.35 + far * 0.18);
        pose.fly = Math.min(1, Math.sin(t * Math.PI) * 2.4);
        if (far > 0.1) goal = Math.atan2(to.x - from.x, to.z - from.z);
      } else if (act.what === 'peck') pose.peck = Math.abs(Math.sin(t * Math.PI * 2)); else if (act.what === 'gulp') pose.hop = t; else if (act.what === 'no') pose.no = t;
    }
    const by = Math.atan2(Math.sin(goal - this.turn), Math.cos(goal - this.turn));
    this.turn += by * (1 - Math.exp(-elapsed / 70));
    this.crow.frame(now, this.at, this.turn, size, pose);
  }
}

/** What one place asks of its crow in each picture. */
interface Place { readonly id: string; readonly food: ItemId; readonly group: THREE.Group; readonly bird: Bird; /** Whether it is there, and where it sits. */ now(): { perch: THREE.Vector3; rest: THREE.Vector3 } | null; frame?(now: number, here: boolean): void; forget?(): void }
type Things = Pick<Game, 'land' | 'people' | 'intro'>;
const boardOf = (game: Things, id: string) => { for (const t of game.land.ofKind('garden')) if (t.state.board === id) return t; return undefined; };

function gardenPlace(game: Things, fencing: Fencing): Place {
  const { garden } = fencing, { board, id } = garden, group = new THREE.Group(), bird = new Bird(), crossed = new Batch(twigs()), strings = new Map<number, Batch>();
  const spot = perchAt(garden), perch = new THREE.Vector3(spot.x, PERCH, spot.z);
  const middle = (line: number) => { const { a, b } = board.lines[line]!, { x, z } = toLand(garden, along(furrow(board, a, b), 0.5)); return new THREE.Vector3(x, 0.1, z); };
  const mine = () => boardOf(game, id);
  /** The marks you see, and since when. `told` also counts those that it is still on its way to. */
  let marks: { clue: Clue; since: number }[] = [], told: number | null = null;
  group.add(crossed.group);
  return {
    id, food: FOOD.garden, group, bird,
    now: () => (mine() && isUp(mine()!.state) && waitsAt(garden, other => boardOf(game, other)?.state.solved === true, game.intro) ? (perch.y = PERCH + groundAt(spot.x, spot.z), { perch, rest: perch }) : null),
    forget() { marks = []; told = null; },
    frame(now, here) {
      // One that came out of the ground is higher than the others.
      const high = discAt(garden.x, garden.z);
      for (const batch of [crossed, ...strings.values()]) batch.group.position.y = high;
      const it = mine(), clues = it && !isUp(it.state) ? [] : cluesIn(garden, it?.state.clues);
      if (told === null || clues.length < told) { marks = clues.map(clue => ({ clue, since: -1e9 })); if (told !== null) bird.sit(perch); told = clues.length; }
      for (const clue of clues.slice(told)) {
        const to = middle(clue.line);
        // It lands beside the furrow's middle, so that you see the mark.
        bird.flyTo(to.clone().add(new THREE.Vector3(-0.24, 0, -0.22)));
        bird.add({ what: 'peck', ms: PECK_MS, done: at => { if (!marks.some(m => m.clue.line === clue.line)) marks.push({ clue, since: at }); } }, { what: 'wait', ms: 260 });
      }
      told = clues.length;
      const fenced = new Set(fencing.fence.slice(1).map((c, i) => lineBetween(board, fencing.fence[i]!, c)));
      crossed.place(!here ? [] : marks.filter(m => !m.clue.fence).map(({ clue, since }) => {
        const p = middle(clue.line);
        // On top of a fence that was drawn there anyway.
        if (fenced.has(clue.line)) p.y = 0.56;
        return new THREE.Matrix4().makeRotationY(FACING_YOU).scale(new THREE.Vector3().setScalar(Math.max(0.001, pop((now - since) / GROW_MS)))).setPosition(p);
      }));
      const pegged = new Map(marks.filter(m => m.clue.fence).map(m => [m.clue.line, m.since]));
      for (const [line, since] of pegged) {
        let batch = strings.get(line);
        if (!batch) { strings.set(line, batch = new Batch(pegs(garden, line))); group.add(batch.group); }
        batch.place([new THREE.Matrix4().makeScale(1, Math.max(0.001, pop((now - since) / GROW_MS)), 1).setPosition(garden.x, 0, garden.z)]);
      }
      for (const [line, batch] of strings) batch.group.visible = here && pegged.has(line);
    },
  };
}
/** At the cairns it can show the next move. At some it is part of the puzzle instead. */
function cairnsPlace(game: Things, at: CairnPlace): Place {
  const stacking = STACKINGS[at], mine = () => cairnsIn(game.land.ofKind('cairns'), at), bird = new Bird();
  let kept = 0;
  return {
    id: crowAt(at), food: FOOD.cairns, group: new THREE.Group(), bird,
    now() {
      const thing = mine();
      const { tip, held, shown } = stacking, { crow } = shown;
      if (!thing || !isUp(thing.state) || thing.state.solved || crow === undefined && !(hintsAt(at, Number(thing.state.step)) && stacking.hasHints)) return null;
      const spot = perchAtCairns(thing, risesOn(game.land.map)), perch = new THREE.Vector3(spot.x, PERCH + heightAt(spot.x, spot.z), spot.z);
      const on = (slab: number) => { const { x, z } = beside(thing, slabAcross(slab), 0), pile = shown.spots[slab]!; return new THREE.Vector3(x, heightAt(x, z) + 0.17 + (pile.length ? heights(pile).at(-1)! + 0.49 : 0), z); };
      // Where it is part of the puzzle, it stays on its slab whatever it has shown.
      if (crow !== undefined) return { perch, rest: on(crow) };
      if (!tip || held) return { perch, rest: perch };
      // It sits on the stones that go next.
      return { perch, rest: shown.spots[tip[0]]!.length ? on(tip[0]) : perch };
    },
    frame() {
      const last = stacking.acts.findLast(act => act.what === 'mine');
      if (last && last.began !== kept) { kept = last.began; if (!bird.busy) bird.add({ what: 'no', ms: NO_MS }); }
    },
  };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), places = [...FENCINGS.filter(f => CLUES[f.garden.id]).map(f => gardenPlace(game, f)), ...CAIRN_PLACE_IDS.map(at => cairnsPlace(game, at))];
  for (const { bird, group: marks } of places) group.add(bird.crow.group, marks);
  const guest = new Bird();
  let coming = false;
  group.add(guest.crow.group); guest.crow.group.visible = guest.crow.stump.visible = false;
  /** It lands where the screen says, looks at what you found, and flies off again. */
  const visit = (now: number, elapsed: number) => {
    const { wants } = visitor, off = new THREE.Vector3(-4.5, 6, -4.5);
    if (wants && !coming) {
      const spot = new THREE.Vector3(wants.x, heightAt(wants.x, wants.z), wants.z);
      coming = true; guest.sit(spot.clone().add(off));
      guest.flyTo(spot, () => { visitor.at = { x: spot.x, y: spot.y, z: spot.z }; });
      guest.add({ what: 'gulp', ms: GULP_MS }, { what: 'peck', ms: PECK_MS });
    }
    if (!coming) return;
    if (visitor.leaves) { visitor.leaves = false; visitor.at = visitor.wants = null; guest.flyTo(guest.at.clone().add(off), () => { coming = false; }); }
    guest.crow.group.visible = coming; guest.crow.stump.visible = false;
    guest.frame(now, elapsed, 1);
    if (!coming) guest.crow.group.visible = false;
  };
  const meals = new Map<ItemId, Batch>();
  let flying: { item: ItemId; from: THREE.Vector3; bird: Bird; began: number }[] = [], here = new Map<string, boolean>(), size = new Map<string, number>();
  return {
    group, grounded: true,
    welcome() { here = new Map(); size = new Map(); flying = []; crows.clear(); coming = false; visitor.wants = visitor.at = null; visitor.leaves = false; guest.crow.group.visible = false; for (const p of places) p.forget?.(); },
    news(news) {
      const said = news as CrowNews, place = places.find(p => p.id === said.at);
      if (!place) return;
      if ('stuck' in said) { place.bird.add({ what: 'no', ms: NO_MS }); return; }
      const from = game.people.get(said.fed)?.shown;
      if (from && !said.free) flying.push({ item: place.food, from: new THREE.Vector3(from.x, 0.7 + heightAt(from.x, from.z), from.z), bird: place.bird, began: performance.now() });
      place.bird.add({ what: 'wait', ms: FOOD_MS }, { what: 'gulp', ms: GULP_MS });
    },
    frame(now, elapsed, near) {
      for (const place of places) {
        const { id, bird } = place, at = place.now(), was = here.get(id);
        if (at && was !== true) { bird.sit(at.rest); if (was === false) { bird.at.add(new THREE.Vector3(-3.4, 4.5, -3.4)); bird.flyTo(at.rest); } }
        // Once the puzzle is solved it hops for joy and flies off.
        if (!at && was) { bird.add({ what: 'gulp', ms: 900 }); bird.flyTo(bird.at.clone().add(new THREE.Vector3(-4.5, 6, -4.5)), () => { size.set(id, 0); }); }
        if (at) size.set(id, 1); else if (was === undefined) size.set(id, 0);
        here.set(id, at !== null);
        place.frame?.(now, at !== null);
        if (at && !bird.busy && bird.at.distanceToSquared(at.rest) > 1e-4) bird.flyTo(at.rest);
        const { crow } = bird;
        crow.group.visible = size.get(id) === 1;
        if (at) crow.stump.position.set(at.perch.x, at.perch.y - PERCH, at.perch.z);
        crow.stump.visible = at !== null;
        if (crow.group.visible) bird.frame(now, elapsed, 1);
        if (near && !near(bird.at.x, bird.at.z, 3)) crow.group.visible = crow.stump.visible = false;
        if (at) crows.set(id, { figure: crow.figure, x: at.perch.x, z: at.perch.z, busy: bird.busy }); else crows.delete(id);
      }
      visit(now, elapsed);
      const lists = new Map<ItemId, THREE.Matrix4[]>([...meals.keys()].map(k => [k, []]));
      flying = flying.filter(f => now - f.began < FOOD_MS);
      for (const { item, from, bird, began } of flying) {
        if (!meals.has(item)) { const batch = new Batch(shapeOfItem(item).solid!); meals.set(item, batch); group.add(batch.group); lists.set(item, []); }
        const t = Math.max(0, (now - began) / FOOD_MS), p = from.clone().lerp(bird.at.clone().add(new THREE.Vector3(0, 0.35, 0)), t);
        lists.get(item)!.push(new THREE.Matrix4().makeRotationY(t * 7).scale(new THREE.Vector3().setScalar(1 - t * 0.35)).setPosition(p.x, p.y + Math.sin(t * Math.PI) * 0.8, p.z));
      }
      for (const [item, list] of lists) meals.get(item)!.place(list);
    },
  };
}

export const crow = { live } satisfies FeatureView;

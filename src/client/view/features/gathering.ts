// Items lying in the world. They use the item shapes in view/items.ts.
// Bright ones float a little and sparkle, so that you notice them. Seeds sparkle too, because they are small and brown. A taken one hops to whoever stands closest,
// and one that someone drops hops out of their hands.
import * as THREE from 'three';
import { chance } from '../../../rules/forest';
import { GEAR_ITEMS } from '../../../rules/gear-items';
import { isItemId, type ItemId } from '../../../rules/items';
import type { Game } from '../../game';
import { floorAt } from '../../../rules/spots';
import { Batch, inkLying } from '../ink';
import { pullsOf } from '../../pulls';
import { heightAt } from '../mountain/ground';
import { soilAt } from '../forest/soil';
import { SILK_STARS } from '../gear/silk';
import { shapeOfItem } from '../items';
import { COLORS } from '../palette';
import { asPulled, roots } from '../pulled';
import { bare, join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';

/** These have a front, so they show it to the camera, give or take a little. */
const FACING_YOU = 0.733;
const HOP_MS = 380, GROW_MS = 450, SPARKLES = 3, SPARKLE_MS = 1700;
/** How big an item lies in the world. The rest are 1. */
export const SIZE: { readonly [I in ItemId]?: number } = { gem_seed: 1.45, branch: 1.25, stone: 1.35, chest_key: 1.5, golden_acorn: 1.3, reed: 1.7, brook_flax: 1.5, amber: 1.15, moon_moss: 1.1, pale_silk: 0.9, blue_silk: 0.9, violet_silk: 0.9, golden_silk: 0.9 };
/** How they lie: leaning back, so that you see them from the front and not from above, and rolled to one side. */
export const LIES: { readonly [I in ItemId]?: readonly [back: number, roll: number] } = { gem_seed: [-0.25, 0], glow_gem: [-0.25, 0], thistle_tuft: [-0.3, 0], glowcap: [-0.22, 0], golden_acorn: [-0.35, 0], chest_key: [-0.35, -0.45], ...Object.fromEntries(Object.keys(GEAR_ITEMS).map(item => [item, [-0.35, 0]])) };
/** Branches lie flat on the ground, so that they can point any way and still look right. The shape stands around a middle at this height. */
const FLAT = -1.3, MIDDLE = 0.21, THICK = 0.09;
/** These sparkle although nothing about them shines. */
const SPARKLING: readonly ItemId[] = ['gem_seed', 'stone', 'reed', 'brook_flax', 'amber', 'edelweiss', 'golden_acorn'];
/** How far the foot of what grows is in the ground, in tiles. */
const STANDS_IN = 0.03;
/** Used again in every picture, because hundreds of new ones each time make the browser stop to clean up. */
const PLACES: THREE.Matrix4[] = [], TURN = new THREE.Euler(), WIDE = new THREE.Vector3(), UPRIGHT = [0, 0] as const;
let used = 0;
/** Only good until the next picture. */
const place = (x: number, y: number, z: number, turn: number, size: number, [back, roll]: readonly [number, number] = UPRIGHT) =>
  (PLACES[used++] ??= new THREE.Matrix4()).makeRotationFromEuler(TURN.set(back, turn, roll, 'YXZ')).scale(WIDE.setScalar(Math.max(0.001, size))).setPosition(x, y, z);
const turnOf = (item: ItemId, id: number) => (LIES[item] ? FACING_YOU + Math.sin(id * 2.4) * 0.28 : id * 2.4);
/** How a branch slants on the screen, where the ground is seen from above at a slant. Its wood runs at 0.585 through its shape. */
const slant = (turn: number) => { const a = turn + 0.585 - FACING_YOU; return Math.atan2(Math.sin(a) * STEEP, Math.cos(a)); };
const LYING = ['pickup', 'loot'] as const;
const NEAR = 14, TRIES = 16, STEEP = 0.56;
/** Turns each branch so that it slants differently from those near it. Each looks only at those with a lower number, which are always there, so everyone sees the same, every time. */
export function turnBranches(things: Iterable<{ id: number; x: number; z: number }>, turns = new Map<number, number>()): Map<number, number> {
  // In squares as wide as they look, because there are thousands of them.
  const done = new Map<number, { x: number; z: number; way: number }[]>(), square = (v: number) => Math.floor(v / NEAR), keyOf = (a: number, b: number) => a * 4096 + b;
  for (const { id, x, z } of [...things].sort((a, b) => a.id - b.id)) {
    let turn = turns.get(id);
    if (turn === undefined) {
      let best = -1;
      turn = 0;
      const near = [-1, 0, 1].flatMap(a => [-1, 0, 1].flatMap(b => done.get(keyOf(square(x) + a, square(z) + b)) ?? [])).map(o => ({ way: o.way, far: Math.hypot(o.x - x, o.z - z) })).filter(o => o.far < NEAR);
      for (let i = 0; i < TRIES; i++) {
        const to = chance(id, i, 23) * Math.PI * 2, way = slant(to);
        let apart = Math.PI;
        for (const o of near) apart = Math.min(apart, Math.abs(Math.asin(Math.sin(way - o.way))) * (1 + o.far / NEAR));
        if (apart > best) { best = apart; turn = to; }
      }
      turns.set(id, turn);
    }
    const key = keyOf(square(x), square(z)), there = done.get(key), it = { x, z, way: slant(turn) };
    if (there) there.push(it); else done.set(key, [it]);
  }
  return turns;
}
/** Lays a branch down around its middle, where it is picked up. */
const layDown = new THREE.Matrix4().makeTranslation(0, THICK, 0).multiply(new THREE.Matrix4().makeRotationX(FLAT)).multiply(new THREE.Matrix4().makeTranslation(0, -MIDDLE, 0));
/** Tall things move in the wind, and lean away from whoever comes past, like the plants around them. */
function sway(at: THREE.Matrix4, now: number, game: Game) {
  const e = at.elements, x = e[12]!, y = e[13]!, z = e[14]!, wind = 0.025 + 0.035 * Math.sin(now / 900 + x * 0.35) + 0.012 * Math.sin(now / 430 + x + z);
  let aside = wind * 0.74, along = -wind * 0.67;
  for (const { shown } of game.people.values()) {
    const dx = x - shown.x, dz = z - shown.z, far = Math.hypot(dx, dz), push = 0.4 * Math.max(0, 1 - far / 1.1);
    if (push) { aside += dx / (far || 1) * push; along += dz / (far || 1) * push; }
  }
  at.premultiply(MOVE.makeTranslation(-x, -y, -z)).premultiply(MOVE.set(1, aside, 0, 0, 0, 1, 0, 0, 0, along, 1, 0, 0, 0, 0, 1)).premultiply(MOVE.makeTranslation(x, y, z));
}
const MOVE = new THREE.Matrix4(), NONE: readonly THREE.Matrix4[] = [];
/** From how many tiles away something shows through what hides it, and from where on fully. MOST_HIDDEN: of one kind at once. */
const THROUGH = { from: 7.5, to: 5.5 } as const, MOST_HIDDEN = 24;
/** From 0 to 1, a little past it and back. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
/** A star with four long points, which looks the same from the camera's side at any turn. */
export const sparkle = (color: number = COLORS.golds[3]) => join([[1, 0.16, 0.16], [0.16, 1, 0.16], [0.16, 0.16, 1]].map(([x, y, z]) => bare(part(put(new THREE.OctahedronGeometry(0.1), [0, 0, 0], [0, 0, 0], [x!, y!, z!]), color))));

function live(game: Game): Scene {
  const group = new THREE.Group(), stars = new Batch(sparkle(), true), pulls = pullsOf(game), hanging = new Batch(roots());
  const drawn = new Map<ItemId, { batches: Batch[]; bright: boolean; tall: number }>(), rising = new Map<ItemId, { stars: Batch; places: THREE.Matrix4[] }>();
  /** By the number of the thing: whether it was gone, and when that changed. */
  const seen = new Map<number, { gone: boolean; since: number; round: number }>();
  /** Counts the pictures, to notice what is no longer there. */
  let round = 0;
  /** What people dropped, as it lay in the last picture, and what of it was just taken. null until you have seen the world once. */
  let piles: Map<number, Pile> | null = null, taken: (Pile & { since: number; by?: number | undefined })[] = [];
  let turns = new Map<number, number>(), turnedAll = false;
  /** What grew in the last picture, for whatever is gone for good once somebody pulled it out. */
  let grew = new Map<number, Pile>();
  /** The same things once more, drawn only where leaves or ferns hide them from someone close by. */
  const through = inkLying(THROUGH), behind = new Map<ItemId, THREE.InstancedMesh[]>();
  const showHidden = (item: ItemId, places: readonly THREE.Matrix4[]) => {
    const { x, z } = game.position; let count = 0, meshes = behind.get(item);
    for (const at of places) {
      if (count === MOST_HIDDEN || Math.hypot(at.elements[12]! - x, at.elements[14]! - z) > THROUGH.from) continue;
      if (!meshes) {
        behind.set(item, meshes = batchesOf(item).batches.map(b => { const mesh = new THREE.InstancedMesh(b.shape, through, MOST_HIDDEN); mesh.frustumCulled = false; mesh.renderOrder = 2.4; group.add(mesh); return mesh; }));
        for (const mesh of meshes) mesh.instanceMatrix = meshes[0]!.instanceMatrix;
      }
      meshes[0]!.setMatrixAt(count++, at);
    }
    for (const mesh of meshes ?? []) { mesh.count = count; mesh.visible = count > 0; }
    if (count) meshes![0]!.instanceMatrix.needsUpdate = true;
  };
  group.add(stars.group, hanging.group);
  /** One that someone dropped comes and goes, so no other branch looks at it. */
  const turned = (item: ItemId, id: number) => {
    if (item !== 'branch') return turnOf(item, id);
    if (!turns.has(id) && game.land.things.get(id)?.kind === 'pickup') turnBranches([...game.land.ofKind('pickup')].filter(t => t.state.item === 'branch'), turns);
    return turns.get(id) ?? chance(id, 0, 23) * Math.PI * 2;
  };

  const batchesOf = (item: ItemId) => {
    let it = drawn.get(item);
    if (!it) {
      const { solid, glow } = shapeOfItem(item);
      it = { batches: [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])], bright: glow !== undefined || item in SILK_STARS, tall: Math.max(...[solid, glow].map(part => { part?.computeBoundingBox(); return part?.boundingBox?.max.y ?? 0; })) };
      const own = SILK_STARS[item];
      if (own) { const it = { stars: new Batch(sparkle(own.color), true), places: [] }; rising.set(item, it); group.add(it.stars.group); }
      group.add(...it.batches.map(b => b.group));
      drawn.set(item, it);
    }
    return it;
  };

  return {
    group, grounded: true, // they stay in place, also while you walk up or down on the mountain
    welcome() { seen.clear(); piles = null; taken = []; turns = new Map(); turnedAll = false; grew = new Map(); },
    frame(now, _elapsed, near) {
      // All branches at once, while the loading screen still hides how long that takes, and not when you come to the first one.
      if (!turnedAll) { turnedAll = true; turnBranches([...game.land.ofKind('pickup')].filter(t => t.state.item === 'branch'), turns); }
      used = 0; round++;
      let there = 0;
      const lying = new Map<ItemId, THREE.Matrix4[]>(), ids = new Map<ItemId, number[]>(), shining: THREE.Matrix4[] = [], lie = new Map<number, Pile>(), under: THREE.Matrix4[] = [], grow = new Map<number, Pile>();
      const placesOf = (item: ItemId) => { batchesOf(item); let places = lying.get(item); if (!places) { lying.set(item, places = []); ids.set(item, []); } return places; };
      for (const kind of LYING) for (const thing of game.land.ofKind(kind)) {
        const { id, x, z, state } = thing;
        if (!isItemId(state.item)) continue;
        const gone = state.gone === true, pile = kind === 'loot';
        let mine = seen.get(id);
        if (pile) lie.set(id, { id, item: state.item, x, z });
        // Its shape is made when it is first seen, also far away, so that it is there before you are.
        if (!mine || mine.gone !== gone) batchesOf(state.item);
        if (!mine) seen.set(id, mine = { gone, since: pile && piles ? now : -1e9, round });
        else if (mine.gone !== gone) { mine.gone = gone; mine.since = now; }
        mine.round = round; there++;
        if (near && !near(x, z, 1)) continue;
        const { bright } = batchesOf(state.item), size = SIZE[state.item] ?? 1, places = placesOf(state.item);
        ids.get(state.item)![places.length] = id; // each one here puts down one copy, or none
        const t = now - mine.since, turn = turned(state.item, id), rooted = pulls.takes(thing), lies = rooted ? UPRIGHT : LIES[state.item];
        if (rooted && !gone) grow.set(id, { id, item: state.item, x, z });
        if (gone) {
          if (t < HOP_MS) { const at = hop(game, x, z, t / HOP_MS, turn, size, lies, pulls.handOn(id)); places.push(at); if (rooted) under.push(at); }
          continue;
        }
        if (pile && state.placed && t < HOP_MS) { places.push(hop(game, x, z, 1 - t / HOP_MS, turn, size, lies)); continue; }
        if (rooted) {
          // It stands right in the ground and holds still, until somebody pulls.
          const high = heightAt(x, z) + soilAt(game.land.map, x, z), at = place(x, high - STANDS_IN, z, turn, size * pop(t / GROW_MS), lies), pull = pulls.stateOf(id);
          if (state.item === 'reed') sway(at, now, game);
          if (pull) { pulls.tall.set(id, batchesOf(state.item).tall * size); asPulled(at, pull); under.push(at); }
          places.push(at);
        }
        const wave = bright ? Math.sin(now / 520 + id) : 0;
        const floor = floorAt(game.land, { x, z }) ? 0.05 : soilAt(game.land.map, x, z), high = heightAt(x, z);
        if (!rooted) places.push(place(x, high + floor + (bright ? 0.07 + wave * 0.045 : 0), z, turn + (bright ? Math.sin(now / 1400 + id) * 0.35 : 0), size * (pile && state.placed ? 1 : pop(t / GROW_MS)), lies));
        if (!(bright || SPARKLING.includes(state.item)) || t < GROW_MS) continue;
        const own = SILK_STARS[state.item];
        if (own) { rise(rising.get(state.item)!.places, own, x, high, z, id, now, size); continue; }
        for (let i = 0; i < SPARKLES; i++) {
          const clock = now / SPARKLE_MS + i / SPARKLES + id * 0.37, round = Math.floor(clock), k = clock - round, a = (round * 2.4 + i * 2.1 + id) % 6.283;
          shining.push(place(x + Math.sin(a) * 0.36 * size, high + 0.2 + k * 0.62 * size, z + Math.cos(a) * 0.36 * size, now / 900, Math.sin(k * Math.PI) * 0.95));
        }
      }
      if (seen.size > there) for (const [id, it] of seen) if (it.round !== round) seen.delete(id);
      for (const [id, pile] of piles ?? []) if (!lie.has(id)) taken.push({ ...pile, since: now });
      piles = lie;
      for (const [id, one] of grew) if (!game.land.things.has(id) && pulls.handOn(id) !== undefined) taken.push({ ...one, since: now, by: pulls.handOn(id) });
      grew = grow;
      taken = taken.filter(({ since }) => now - since < HOP_MS);
      for (const { id, item, x, z, since, by } of taken) { const at = hop(game, x, z, (now - since) / HOP_MS, turned(item, id), SIZE[item] ?? 1, by === undefined ? LIES[item] : UPRIGHT, by); placesOf(item).push(at); if (by !== undefined) under.push(at); }
      for (const branch of lying.get('branch') ?? []) branch.multiply(layDown);
      if (!pulls.on) for (const reed of lying.get('reed') ?? []) sway(reed, now, game);
      hanging.place(under);
      (through.uniforms.uYou!.value as THREE.Vector2).set(game.position.x, game.position.z);
      for (const [item, { batches }] of drawn) { const places = lying.get(item) ?? NONE; for (const b of batches) b.place(places, ids.get(item)); showHidden(item, places); }
      stars.place(shining);
      for (const it of rising.values()) { it.stars.place(it.places); it.places.length = 0; }
    },
  };
}
/** Stars of silk: each comes out of it, drifts up in a slow curl, twinkles on its way and goes out at the top. Some are small and quick, others large and slow. */
function rise(places: THREE.Matrix4[], { count, high }: { count: number; high: number }, x: number, floor: number, z: number, id: number, now: number, size: number) {
  for (let i = 0; i < count; i++) {
    const large = 0.55 + 0.75 * chance(id, i, 31), clock = now / (1500 + 900 * large) + i / count + id * 0.37, round = Math.floor(clock), k = clock - round;
    const along = (chance(id * 8 + i, round, 32) - 0.5) * 0.8, a = i * 2.1 + round * 1.7 + k * 3.2, out = 0.05 + 0.13 * k, twinkle = 0.8 + 0.2 * Math.sin(now / 95 + i * 1.9);
    // Along the strand, which lies across the screen.
    places.push(place(x + (along * SIDE + Math.sin(a) * out) * size, floor + (0.24 + along * 0.35 + k * high) * size, z + (-along * SIDE + Math.cos(a) * out) * size, now / 700 + i, Math.min(1, k * 5) * (1 - k) ** 0.6 * large * twinkle * 2.1));
  }
}
const SIDE = Math.SQRT1_2;
interface Pile { id: number; item: ItemId; x: number; z: number }
/** On its way from where it lies, at 0, to whoever stands closest or pulled it out, at 1. */
function hop(game: Game, x: number, z: number, s: number, turn: number, size: number, lies?: readonly [number, number], by?: number) {
  const to = (by === undefined ? undefined : game.people.get(by)?.shown) ?? closest(game, x, z);
  const from = heightAt(x, z), high = from + (heightAt(to.x, to.z) - from) * s * s;
  return place(x + (to.x - x) * s * s, high + Math.sin(s * Math.PI * 0.75) * 0.95, z + (to.z - z) * s * s, turn + s * 5, size * (1 - s * s * 0.7), lies);
}
function closest(game: Game, x: number, z: number) {
  let best = { x, z }, near = 4;
  for (const { shown } of game.people.values()) { const far = Math.hypot(shown.x - x, shown.z - z); if (far < near) { near = far; best = shown; } }
  return best;
}

export const gathering = {
  // Drawn below instead, because they move.
  shapes: { pickup: { look: () => null, draw: () => ({}) } },
  live,
} satisfies FeatureView;

// Floors on the tiles, walls and doors on the lines between them, and what the wand would do.
import * as THREE from 'three';
import { STONE_SHAPES } from '../../../rules/features/building';
import type { RoofSwap } from '../../../rules/features/building-plan';
import type { Spot } from '../../../rules/spots';
import { thingInfo, type Thing, type ThingKind, type ThingState } from '../../../rules/things';
import { endsOf, formOf, waysOf, type Form } from '../../../rules/wall-forms';
import { wand, type Built } from '../../building';
import type { Game } from '../../game';
import { Batch, inkGhost } from '../ink';
import { COLORS } from '../palette';
import { pairsOf } from '../../../rules/double-doors';
import { cutsOf, isGable, Roofs, roofWord, turnsWith, wallsUnder } from '../../../rules/roofs';
import { finishOf, isArched, skinOf, styleOf, type Style } from '../../../rules/house';
import { baseOf } from '../decks';
import { storyOf } from '../../../rules/flights';
import { closedGround } from '../../ui/why-red';
import { doorSwings } from './door-swings';
import { roomOutline } from './first-room';
import { shownOf, WHOLE, withBelow } from '../../../rules/floor-parts';
import { cutFloor, deckShape, doorBeam, doorShape, flightShape, floorShape, type Half, postShape, roofShape, slabShape, splitFloor, stairsShape, turnedFloor, wallShape, windowAlone } from '../house';
import { endsAt, roofsPast } from '../things';
import { topAlone } from '../house';
import { groundAt, yours } from '../mountain/ground';
import { logLantern, pillar, stoneWall, yardGate } from '../yard';
import { join, part, put } from '../shapes';
import type { Beside, FeatureView, Scene } from './scene';

const QUARTER = Math.PI / 2;

// ---- how walls meet ----
/**
 * Whether a wall draws the post at one of its ends. Where two go on in the same direction there is none, so a circle is smooth,
 * and where several meet only the first of them draws it.
 */
export function hasPost(id: number, own: ThingKind, beside: Beside, end: 0 | 1): boolean {
  const there = beside(end), [a, b] = there, straight = there.length === 2 && Math.hypot(a!.way.x + b!.way.x, a!.way.z + b!.way.z) < 0.01;
  return !straight && there.find(e => e.kind === own)?.id === id;
}
const ENDS = [0, 1] as const;
/** The posts of a wall, as looks: 'post', its form and its end. */
const postsOf = ({ id, kind, state }: Thing, beside: Beside) => ENDS.filter(end => hasPost(id, kind, beside, end)).map(end => ({ look: `post${formOf(state)}${end}` }));
/** Where that post stands, and whether a look is one. */
const postAt = (look: string): readonly [number, number] | null => {
  if (!look.startsWith('post')) return null;
  const at = endsOf({ x: 0, z: 0, state: { form: Number(look[4]), turn: 0 } })[Number(look[5]) as 0 | 1];
  return [at.x, at.z];
};

// ---- shapes ----
/** How long a door is, straight and turned by 45 degrees. */
const doorLong = (form: Form) => (form ? Math.SQRT2 : 1);
/** At which end the other half of a double door is, from its look. */
const halfOf = (word: string): Half => (word.endsWith('R') ? 1 : word.endsWith('L') ? -1 : 0);
/** Turns something along x into the way of a diagonal wall. */
const slanted = (shape: THREE.BufferGeometry, form: Form) => (form ? put(shape, [0, 0, 0], [0, QUARTER / 2, 0]) : shape);
/** A look is a word and the style that it is in. low: it shows only its very bottom (view/low.ts). */
const read = (look: string) => { const low = look.startsWith('low'), [word, skin] = look.slice(low ? 3 : 0).split('~') as [string, string]; return { word, skin, style: skin.split('.')[0] as Style, low }; };

const shapes = {
  wall: {
    look: s => `${s.pane === true ? 'window' : 'boards'}${formOf(s)}~${skinOf({ kind: 'wall', state: s })}`, opens: true, also: (t, beside) => postsOf(t, beside).map(({ look }) => ({ look: `${look}~${styleOf(t.state)}` })),
    draw: look => { const { word, skin, style, low } = read(look), post = postAt(word); return { solid: post ? postShape(style, post[0], post[1], low) : wallShape(skin, Number(word.slice(6)) as Form, word.startsWith('window'), low) }; },
  },
  // Its looks at slanting and curved walls have the names of rules/floor-parts.ts.
  floor: {
    look: s => `${Number(s.story) ? `slab${formOf(s)}` : s.up === true ? `deck${formOf(s)}` : ''}~${skinOf({ kind: 'floor', state: s })}`,
    draw: look => { const { word, skin } = read(look); return { solid: word.startsWith('over') ? splitFloor(skin, word.slice(4)) : word.startsWith('turned') ? turnedFloor(skin, word.slice(6, 14), word[14] === '+') : word.startsWith('slab') ? slabShape(skin, word[4] === '1', word.slice(5, 9) || undefined, word.slice(9, 17) || undefined, word.slice(17, 25) || undefined, word[25] === '+') : word.startsWith('deck') ? deckShape(skin, word === 'deck1') : word ? cutFloor(skin, word) : floorShape(skin) }; },
  },
  stairs: { opens: true, look: s => `${s.tall === true ? 'tall' : 'step'}${formOf(s)}~${styleOf(s)}`, draw: look => { const { word, style } = read(look); return { solid: (word.startsWith('tall') ? flightShape : stairsShape)(style, word.endsWith('1')) }; } },
  // view/things.ts gives it its looks, because they follow from the whole roof.
  roof: { opens: true, draw: look => { const { word, skin } = read(look); return { solid: roofShape(skin, word) }; } },
  // view/things.ts puts L or R behind it for a double door.
  door: {
    look: s => `${s.open ? 'open' : 'shut'}${formOf(s)}~${skinOf({ kind: 'door', state: s })}`, opens: true, also: t => [{ look: `beam${formOf(t.state)}~${isArched(finishOf(t.state).cut!) ? skinOf(t) : styleOf(t.state)}` }],
    draw: look => { const { word, skin, low } = read(look), form = (Number(word.slice(4, 5)) || 0) as Form, long = doorLong(form); return { solid: slanted(word.startsWith('beam') ? doorBeam(skin, long, halfOf(word)) : doorShape(skin, word.startsWith('open'), long, low, halfOf(word)), form) }; },
  },
  // Low enough to look over, so it never opens around anyone.
  stone_wall: {
    look: s => `${Math.abs(Math.floor(Number(s.shape))) % STONE_SHAPES}${formOf(s)}`, also: postsOf,
    draw: look => { const post = postAt(look); return { solid: post ? put(pillar(), [post[0], 0, post[1]]) : stoneWall(Number(look[0]), Number(look[1]) as Form) }; },
  },
  stone_gate: { look: s => (s.open ? 'open' : 'shut'), draw: look => ({ solid: yardGate(look === 'open') }) },
  lantern: { draw: () => logLantern(false) },
} satisfies FeatureView['shapes'];

// ---- the wand ----
const SPARKS = 9, SPARK_MS = 520;

function live(game: Game): Scene {
  const group = new THREE.Group(), made = new Map<string, THREE.BufferGeometry>();
  const shapeOf = (key: string, make: () => THREE.BufferGeometry) => { let s = made.get(key); if (!s) made.set(key, s = make()); return s; };
  // A pale piece where it would stand, a red one where it can't or where it would be taken away, or a faint gray one where it could if there were enough in the bag.
  const paint = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6 }), ghost = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), paint);
  const under = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }), tile = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-QUARTER).translate(0, 0.03, 0), under);
  // Paler where a treetop hides it.
  const veiled = inkGhost(COLORS.teals[3], {}), behind = new THREE.Mesh(ghost.geometry, veiled);
  ghost.renderOrder = 3; behind.renderOrder = 2; ghost.add(behind); ghost.visible = tile.visible = false;
  const sparks = new Batch(part(put(new THREE.OctahedronGeometry(0.075), [0, 0, 0], [0, 0, 0], [0.8, 1.4, 0.8]), COLORS.gem), true);
  let bursts: { x: number; z: number; gone: boolean; story: number; began: number }[] = [], drawn = 0;
  const outline = roomOutline(game), swings = doorSwings(game);
  group.add(swings.group, ghost, tile, sparks.group, outline.group);

  /** What the ghost would meet, by the same rules as the walls themselves. */
  const besides = (ghost: Thing, but?: Thing, also?: Thing, butAlso?: Thing): Beside => end => {
    const { x, z } = endsOf(ghost)[end], there = new Set<Thing>(also ? [also] : []);
    for (const [dx, dz] of [[0, 0], [-1, 0], [0, -1], [-1, -1]] as const) for (const t of game.land.on(storyOf(ghost)).thingsOn(x + dx, z + dz)) if (thingInfo(t.kind).grid === 'edge' && t !== but && t !== butAlso && t.id !== ghost.id && t.id !== also?.id) there.add(t);
    return [ghost, ...there].flatMap(t => { const ways = waysOf(t); return endsOf(t).flatMap((at, i) => (at.x === x && at.z === z ? [{ id: t.id, kind: t.kind, way: ways[i]! }] : [])); });
  };
  /** Which eighths of a turned floor would show here, worked out again only when it or anything around it changes. */
  let last: { floor: string; things: number; shown: string } | null = null;
  const shownBy = (floor: Thing, instead?: Thing) => {
    const word = `${floor.id} ${floor.x} ${floor.z} ${storyOf(floor)}`, { size } = game.land.things;
    if (last?.floor !== word || last.things !== size) last = { floor: word, things: size, shown: shownOf(withBelow([...game.land.things.values()].filter(t => t !== instead && (storyOf(t) === storyOf(floor) || storyOf(t) === storyOf(floor) - 1)).concat(game.land.things.has(floor.id) ? [] : [instead ? { ...floor, id: instead.id } : floor]))).get(instead?.id ?? floor.id) ?? WHOLE };
    return last.shown;
  };
  /** The walls of a story by the middle of their edge, for what a roof or a floor over them asks. */
  const wallOn = (x: number, z: number, story: number) => (story < 0 ? undefined : game.land.on(story).thingsOn(Math.floor(x), Math.floor(z)).find(t => t.x === x && t.z === z && thingInfo(t.kind).grid === 'edge'));
  const walled = (tile: Thing) => wallsUnder(tile, (x, z) => { const wall = wallOn(x, z, storyOf(tile)); return wall?.kind === 'wall' ? styleOf(wall.state) : undefined; });
  const endsOver = (floor: Pick<Thing, 'x' | 'z' | 'state'>) => endsAt(floor, { get: key => { const [x, z, story] = key.split(',').map(Number) as [number, number, number]; return wallOn(x, z, story); } });
  /** The word of a roof tile among the others, which turn along with it. Kept for a moment, because the mouse asks in every picture. */
  let lastRoof = { tile: '', at: 0, word: '' };
  const roofWithin = (tile: Thing, instead?: Thing) => {
    const asked = `${tile.id} ${tile.x} ${tile.z} ${JSON.stringify(tile.state)} ${instead?.id} ${game.land.things.size}`, now = performance.now();
    if (lastRoof.tile === asked && now - lastRoof.at < 250) return lastRoof.word;
    const all = [...game.land.ofKind('roof')].filter(t => t === instead || !roofsPast.has(t)), along = instead && turnsWith(all, instead);
    const roofs = [...all.filter(t => t !== instead && t !== tile).map(t => (along?.has(t) ? { ...t, state: { ...t.state, turn: tile.state.turn ?? 0, gable: isGable(tile) } } : t)), tile];
    lastRoof = { tile: asked, at: now, word: roofWord(new Roofs(roofs, cutsOf(game.land.things.values(), roofs)), tile) + ':' + walled(tile) };
    return lastRoof.word;
  };
  /** A whole roof as another kind, around its middle. Made again only when something about it changes. */
  let swapped: { word: string; shape: THREE.BufferGeometry; at: Spot } | null = null;
  const roofAs = ({ all, changes }: RoofSwap): NonNullable<typeof swapped> => {
    const word = `${game.land.things.size} ${all.map(t => `${t.id}${JSON.stringify(t.state)}`).join()} ${JSON.stringify(changes[0]?.state)} ${changes.map(({ thing, state }) => `${thing.id}.${state.turn}`).join()}`;
    if (swapped?.word === word) return swapped;
    swapped?.shape.dispose();
    const to = new Map(changes.map(({ thing, state }) => [thing, { ...thing, state: { ...thing.state, ...state } }])), tiles = all.map(t => to.get(t) ?? t), others = [...game.land.ofKind('roof')].filter(t => !roofsPast.has(t) && !all.includes(t)), every = [...others, ...tiles], roofs = new Roofs(every, cutsOf(game.land.things.values(), every));
    const at = { x: all.reduce((sum, t) => sum + t.x, 0) / all.length, z: all.reduce((sum, t) => sum + t.z, 0) / all.length };
    return swapped = { word, at, shape: join(tiles.map(t => put(roofShape(skinOf(t), `${roofWord(roofs, t)}:${walled(t)}`).clone(), [t.x - at.x, 0, t.z - at.z], [0, (Number(t.state.turn) || 0) * QUARTER, 0]))) };
  };
  /** The ground that a puzzle keeps free, through whatever stands on it. */
  const line = new THREE.MeshBasicMaterial({ color: COLORS.refused, transparent: true, opacity: 0.75, depthTest: false, depthWrite: false }), fill = new THREE.MeshBasicMaterial({ color: COLORS.refused, transparent: true, opacity: 0.12, depthTest: false, depthWrite: false });
  const closed = new THREE.Group(); closed.visible = false; group.add(closed);
  let round = 0;
  const showClosed = () => {
    const { at } = closedGround;
    closed.visible = at !== null;
    if (!at) return;
    if (at.radius !== round) {
      round = at.radius;
      for (const old of closed.children) (old as THREE.Mesh).geometry.dispose();
      closed.clear();
      const rim = new THREE.Mesh(new THREE.RingGeometry(round - 0.07, round, 72).rotateX(-QUARTER), line), inside = new THREE.Mesh(new THREE.CircleGeometry(round - 0.07, 72).rotateX(-QUARTER), fill);
      rim.renderOrder = 2.7; inside.renderOrder = 2.6; closed.add(inside, rim);
    }
    closed.position.set(at.x, groundAt(at.x, at.z) - yours.lift + 0.03, at.z);
  };
  interface Mate { thing: Thing; instead?: Thing; posts: string[] }
  const mateOf = (aim: NonNullable<typeof wand.aim>): Mate | null => {
    if (!aim.also) return null;
    if ('take' in aim) { const thing = aim.also as Thing; return { thing, posts: thing.kind === 'wall' ? postsOf(thing, besides(thing)).map(p => p.look) : [] }; }
    const stateOf = ({ plan, finish, story }: Built): ThingState => ({ turn: plan.turn ?? 0, form: plan.form ?? 0, ...finish, story }), also = aim.also as Built, thing: Thing = { id: -2, kind: also.build, x: also.plan.x, z: also.plan.z, state: stateOf(also) }, first: Thing = { id: -1, kind: aim.build, x: aim.plan.x, z: aim.plan.z, state: stateOf(aim) }, { instead } = also.plan;
    return { thing, ...(instead && { instead }), posts: also.build === 'wall' ? postsOf(thing, besides(thing, instead, first, aim.plan.instead)).map(p => p.look) : [] };
  };
  /** The shape of a ghost together with its other half. */
  const withMate = (mate: Mate | null, off: number, alone: boolean, shape: THREE.BufferGeometry): THREE.BufferGeometry => {
    if (!mate) return shape;
    const { thing: { kind, state }, posts } = mate, skin = skinOf({ kind, state }), style = styleOf(state), half: Half = off > 0 ? -1 : 1;
    const other = alone ? windowAlone(skin, 0) : kind === 'stone_wall' ? stoneWall(0, 0) : kind === 'door' ? join([doorShape(skin, state.open === true, 1, false, half), doorBeam(skin, 1, half)]) : join([wallShape(skin, 0, state.pane === true), ...posts.map(p => { const [px, pz] = postAt(p)!; return postShape(style, px, pz); })]);
    return join([shape.clone(), put(other, [off, 0, 0])]);
  };
  return {
    group,
    welcome() { bursts = []; swings.welcome(); },
    news(news) { const { x, z, gone, story = 0 } = news as { x: number; z: number; gone: boolean; story?: number }; bursts.push({ x, z, gone, story, began: performance.now() }); },
    frame(now) {
      showClosed(); outline.frame(now); swings.frame(now);
      const { aim } = wand;
      ghost.visible = aim !== null && !('done' in aim && aim.done);
      tile.visible = ghost.visible && aim !== null && ('take' in aim ? aim.take.kind : aim.build) === 'floor';
      if (aim && 'build' in aim && aim.swap) {
        if (ghost.visible) {
          const { shape, at } = roofAs(aim.swap), { tile: { x, z, state } } = aim.swap;
          behind.geometry = ghost.geometry = shape;
          ghost.position.set(at.x, groundAt(x, z) + baseOf({ kind: 'roof', x, z, state }) - yours.lift + 0.04, at.z); ghost.rotation.y = 0; ghost.scale.set(1.01, 1, 1.01);
          const color = aim.allowed ? COLORS.teals[3] : COLORS.stones[3];
          paint.color.set(color); (veiled.uniforms.uColor!.value as THREE.Color).set(color);
          paint.opacity = (aim.allowed ? 0.5 : 0.4) + Math.sin(now / 260) * 0.08;
        }
      } else if (aim) {
        const taking = 'take' in aim, kind = taking ? aim.take.kind : aim.build, { x, z } = taking ? aim.take : aim.plan;
        const state: ThingState = taking ? aim.take.state : { turn: aim.plan.turn ?? 0, form: aim.plan.form ?? 0, ...aim.finish, ...(kind === 'stairs' && { tall: true }), story: aim.story }, form = formOf(state), style = styleOf(state), skin = skinOf({ kind, state });
        // A slanting piece of two halves (client/long-walls.ts). off: how far the other one is along the first.
        const mate = mateOf(aim), dx = mate ? mate.thing.x - x : 0, dz = mate ? mate.thing.z - z : 0, off = [dx, -dz, -dx, dz][Number(state.turn ?? 0) % 4]!;
        const posts = kind === 'wall' ? postsOf(taking ? aim.take : { id: -1, kind, x, z, state }, besides(taking ? aim.take : { id: -1, kind, x, z, state }, taking ? undefined : aim.plan.instead, mate?.thing, mate?.instead)).map(p => p.look) : [];
        // A window goes in and comes out without its wall.
        const alone = kind === 'wall' && (taking ? state.pane === true : aim.asked.pane);
        const word = kind === 'roof' && (taking || !aim.loose) ? roofWithin(taking ? aim.take : { id: -1, kind, x, z, state }, taking ? undefined : aim.plan.instead) : '';
        // Only what will show of a floor, or shows of it now.
        const eighths = kind === 'floor' && form && !state.up ? shownBy(taking ? aim.take : { id: Infinity, kind, x, z, state }, taking ? undefined : aim.plan.instead) : WHOLE;
        const own = kind === 'door' ? pairsOf([...game.land.ofKind('door')].filter(t => taking || t !== aim.plan.instead).filter(t => t !== mate?.instead).concat(taking ? [] : [{ id: Infinity, kind, x, z, state }, ...(mate ? [{ ...mate.thing, id: -2 }] : [])])).get(taking ? aim.take.id : Infinity) : undefined, ends = kind === 'floor' && storyOf({ state }) ? endsOver({ x, z, state }) : '', half: Half = own ? (own.end ? 1 : -1) : 0;
        const loose = taking ? undefined : aim.loose;
        behind.geometry = ghost.geometry = loose ? shapeOf(`top/${skin}/${loose.way}/${loose.away}`, () => topAlone(skin, loose.way, loose.away)) : shapeOf(`${kind}${half}/${form}/${posts.join()}/${state.open ?? ''}/${skin}/${state.pane ?? ''}/${state.up ?? ''}/${state.tall ?? ''}${storyOf({ state }) > 0}/${word}/${eighths}${alone}${ends}${mate ? `/${off}/${skinOf(mate.thing)}/${mate.posts.join()}` : ''}`, () => withMate(mate, off, alone, alone ? windowAlone(skin, form) : kind === 'stone_wall' ? stoneWall(0, form) : kind === 'stone_gate' ? yardGate(state.open === true)
          : kind === 'wall' ? join([wallShape(skin, form, state.pane === true), ...posts.map(p => { const [px, pz] = postAt(p)!; return postShape(style, px, pz); })])
          : kind === 'door' ? slanted(join([doorShape(skin, state.open === true, doorLong(form), false, half), doorBeam(skin, doorLong(form), half)]), form)
          : kind === 'roof' ? roofShape(skin, word) : kind === 'stairs' ? (state.tall === true ? flightShape : stairsShape)(style, form > 0) : storyOf({ state }) ? slabShape(skin, form > 0, ends, eighths) : eighths !== WHOLE ? turnedFloor(skin, eighths) : state.up === true ? deckShape(skin, form > 0) : form ? turnedFloor(skin) : floorShape(skin)));
        if (eighths !== WHOLE) tile.visible = false;
        const base = groundAt(x, z) + baseOf({ kind, x, z, state }) - yours.lift;
        ghost.position.set(x, base + 0.01, z); ghost.rotation.y = loose ? 0 : Number(state.turn ?? 0) * QUARTER;
        ghost.scale.setScalar(alone ? 1 : taking || aim.plan.instead ? 1.03 : 1);
        tile.position.set(x, base, z); tile.rotation.y = form ? QUARTER / 2 : 0; tile.scale.setScalar(form ? Math.SQRT2 : 1);
        const poor = !taking && aim.why === null && aim.lacks !== null, color = poor ? COLORS.stones[3] : taking || !aim.allowed ? COLORS.refused : COLORS.teals[3];
        paint.color.set(color); under.color.set(color); (veiled.uniforms.uColor!.value as THREE.Color).set(color);
        // Many roofs are red themselves, so there the mark is stronger.
        const onRoof = taking && kind === 'roof';
        paint.opacity = (poor ? 0.42 : onRoof ? 0.78 : 0.62) + Math.sin(now / 260) * (onRoof ? 0.2 : 0.08);
      }
      // Gem sparks fly up and out from a new piece, and gather where one was taken away.
      bursts = bursts.filter(b => now - b.began < SPARK_MS);
      if (!bursts.length && !drawn) return;
      const places = bursts.flatMap(({ x, z, gone, story, began }) => Array.from({ length: SPARKS }, (_, i) => {
        const t = Math.max(0, (now - began) / SPARK_MS), a = i * 2.4 + x * 3, out = 0.4 + 0.45 * (gone ? 1 - t : t), up = groundAt(x, z) + baseOf({ kind: 'floor', x, z, state: { story } }) - yours.lift + 0.15 + (i % 3) * 0.35 + (gone ? 0.9 * (1 - t) : 1.1 * t * (1.4 - t * 0.7));
        return new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(a) * out, up, z + Math.sin(a) * out), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a + t * 4), new THREE.Vector3().setScalar(Math.max(0.01, Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)) * (0.8 + (i % 3) * 0.25))));
      }));
      sparks.place(places); drawn = places.length;
    },
  };
}

export const building = { shapes, live } satisfies FeatureView;

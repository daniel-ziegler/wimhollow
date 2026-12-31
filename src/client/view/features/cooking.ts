// The cooking fire: stones, logs and flames, a frame of tied sticks over them, and a pot that hangs from it. Ingredients hop in, it bubbles, and a dish comes out.
import * as THREE from 'three';
import { COOK_MS, COOKING, FLIP, isDishId, isPart, mainPlant, type DishId, type Ingredient, type Part } from '../../../rules/dishes';
import { beside, stepOf, TURN, type How } from '../../../rules/station';
import { clamp, out3 } from '../../../rules/numbers';
import { isItemId, type ItemId } from '../../../rules/items';
import type { Thing } from '../../../rules/things';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { ITEM_SHAPES } from '../items';
import { some } from '../flames';
import { Field } from '../../pack/field';
import { kitchen, OVEN, PAN } from '../kitchen';
import type { CookingNews } from '../../../rules/features/cooking';
import type { GhostNews } from '../../../rules/features/ghost-cook';
import { ghost, ghostArm, hat } from '../slicing/shapes';
import { flips } from '../../flip';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { bare, boulder, join, part, put } from '../shapes';
import { board, hoop, petal, soft, times, TONES, tube, turned, veined, type Three, type Tones } from '../soft';
import type { FeatureView, Scene } from './scene';

const { golds, stones, plums } = COLORS, TAU = Math.PI * 2;
const BAR = 1.3, SIDE = 0.68;
/** Where flames come up: which way, how far out and how big. */
const TONGUES = [[0.73, 0.24, 0.54], [0, 0, 0.54], [2.1, 0.22, 0.62], [3.1, 0.12, 0.54], [4.3, 0.12, 0.54], [5.6, 0.22, 0.62]] as const, PUFFS = 80;
/** A few flames that lick up in front of the pot, by turns. */
const LICKS = [[-0.4, 0.25, 0.5], [0.7, 0.2, 0.56], [1.85, 0.25, 0.5]] as const;
/** Toward the camera, which looks from 40 degrees up. Moving a flame along that way changes nothing in the picture but what it is behind: the living fire is drawn half a tile closer than it is, so BEHIND puts it back to where it is, and BEFORE leaves it in front of the pot. */
const AWAY = { x: 0.5125, y: 0.643, z: 0.569 }, BEHIND = 0.53, BEFORE = 0.1;
/** The dish that comes out is this much closer to the camera than the pot, so that it is in front of whoever cooks and never cuts into them. */
const CLEAR = 1.7;
/** In the pot's own measure, from the bar down: its rim and the soup. */
const RIM = -0.5, SOUP = -0.555;

const stick = (points: readonly Three[], thick: number, tones: Tones = TONES.bark) => soft(tube(points, t => thick * (1 - 0.25 * t), 12, 9), tones, c => times(c, 0.95 + 0.09 * Math.sin(c.p.y * 34 + c.p.x * 21)));
const cutEnd = (at: Three, size: number) => soft(put(new THREE.SphereGeometry(1, 10, 8), at, [0, 0, 0], [size * 0.5, size, size]), TONES.wood);
/** A stick that forks at the top, with another that leans on it, and the twine around both. */
const post = (s: number) => [
  stick([[s * (SIDE + 0.07), -0.03, 0.02], [s * (SIDE + 0.02), 0.6, 0], [s * SIDE, 1.2, -0.01], [s * (SIDE - 0.09), 1.5, -0.03]], 0.052),
  stick([[s * (SIDE + 0.005), 1.1, 0], [s * (SIDE + 0.09), 1.3, 0.03], [s * (SIDE + 0.13), 1.47, 0.03]], 0.04),
  stick([[s * (SIDE + 0.03), -0.03, 0.36], [s * (SIDE + 0.02), 0.45, 0.17], [s * SIDE, 0.95, 0.045]], 0.036, TONES.wood),
  ...[0, 1, 2].map(i => soft(put(hoop(0.066, 0.017), [s * SIDE, 0.88 + i * 0.032, 0.02], [Math.PI / 2 + 0.12 * (i - 1), 0, 0], [1, 1.2, 1]), TONES.cream)),
  ...[0, 1, 2].map(i => soft(put(hoop(0.056, 0.015), [s * (SIDE + 0.03 - i * 0.03), BAR, 0], [0, Math.PI / 2, 0]), TONES.cream)),
];
const frame = () => put(join([
  ...post(-1), ...post(1), stick([[-SIDE - 0.24, BAR + 0.005, 0], [-0.2, BAR - 0.015, 0], [0.2, BAR - 0.015, 0], [SIDE + 0.24, BAR + 0.02, 0]], 0.043, TONES.wood), cutEnd([-SIDE - 0.24, BAR + 0.005, 0], 0.036),
  // The hook sits between two rounds of twine, so that it can't slide.
  ...[-0.085, -0.057, 0.057, 0.085].map(x => soft(put(hoop(0.045, 0.014), [x, BAR - 0.015, 0], [0, Math.PI / 2, 0]), TONES.cream)),
  // Two leaves still grow on it.
  ...[[0.5, 0.3], [-0.6, -0.5]].map(([turn, lean]) => soft(put(petal({ long: 0.16, wide: 0.09, thick: 0.014, bend: 0.4 }), [SIDE + 0.13, 1.45, 0.03], [turn!, 0.4, lean!]), TONES.leaf, veined)),
]), [0, 0, 0], [0, TURN, 0]);
/** It stands on a low bed of ash, because the grass around it is taller than the ground. */
const hearth = () => join([
  ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU + 0.1; return part(boulder(0.125 + 0.025 * (i * 5 % 3), i + 3), stones[1 + i % 3]!, Math.sin(a) * 0.49, 0.1, Math.cos(a) * 0.49); }),
  ...[0.4, 1.5, 2.6].flatMap((a, i) => { const r = 0.046, end = 0.3, y = 0.17; return [stick([[Math.sin(a) * end, y, Math.cos(a) * end], [0, y + 0.03 + i * 0.022, 0], [-Math.sin(a) * end, y, -Math.cos(a) * end]], r), soft(put(new THREE.SphereGeometry(1, 9, 7), [Math.sin(a) * end, y, Math.cos(a) * end], [0, 0, 0], r * 0.9), TONES.wood)]; }),
  bare(part(new THREE.CylinderGeometry(0.42, 0.5, 0.13, 24), plums[0], 0, 0.065)),
]);

const IRON: Tones = [0x2b2748, 0x57527f, 0x948fbe];
/** Half as wide as the pot is on the outside, from its bottom to its rim, from the bar down. */
const SIDES = [[0, -0.86], [0.13, -0.855], [0.25, -0.79], [0.295, -0.67], [0.262, -0.55], [0.285, RIM]] as const;
/** Its handle runs along the bar. */
const HANDLE: readonly Three[] = [[-0.285, -0.52, 0], [-0.29, -0.38, 0], [-0.19, -0.225, 0], [0, -0.185, 0], [0.19, -0.225, 0], [0.29, -0.38, 0], [0.285, -0.52, 0]];
/** A round pot, from the bar down. The hook lies over the bar from behind, and comes up in front of the handle. */
const pot = () => join([
  soft(turned([...SIDES, [0.272, RIM + 0.012], [0.235, -0.545], [0.235, -0.62], [0, -0.64]], 34, 34), IRON),
  soft(put(hoop(0.283, 0.021), [0, RIM, 0], [Math.PI / 2, 0, 0]), [0x3c3762, 0x77719f, 0xb7b2d8]),
  soft(tube(HANDLE, () => 0.016, 26, 8), TONES.iron),
  ...[-1, 1].map(s => soft(put(new THREE.SphereGeometry(0.034, 10, 8), [s * 0.287, -0.53, 0]), TONES.iron)),
  soft(tube([[0, -0.05, -0.062], [0, -0.01, -0.068], [0, 0.042, -0.04], [0, 0.056, 0], [0, 0.042, 0.04], [0, -0.01, 0.066], [0, -0.07, 0.05], [0, -0.125, 0], [0, -0.185, -0.04], [0, -0.226, -0.012], [0, -0.222, 0.03], [0, -0.18, 0.052], [0, -0.15, 0.066]], () => 0.017, 40, 9), [0x4b4676, 0x8f89b6, 0xcbc6e6]),
]);
const GOLD: Tones = [0xa8641f, 0xf0b23a, 0xffe79a];
const spoon = () => join([stick([[0, -0.08, 0], [0, 0.2, 0], [0.01, 0.46, 0]], 0.021, TONES.wood), soft(put(new THREE.SphereGeometry(1, 10, 8), [0, -0.1, 0], [0, 0, 0], [0.055, 0.075, 0.03]), TONES.wood)]);
/** In place of the spoon once the recipe book is full: a deep golden bowl, and a hook at the end of its handle. */
const ladle = () => join([soft(tube([[0, -0.1, 0.05], [0, 0.05, 0.05], [0, 0.3, 0.02], [0.005, 0.5, 0], [0.01, 0.57, 0.03], [0.01, 0.56, 0.08], [0.01, 0.52, 0.09]], () => 0.02, 26, 8), GOLD), soft(put(new THREE.SphereGeometry(1, 16, 10), [0, -0.1, 0], [0, 0, 0], [0.105, 0.075, 0.105]), GOLD), soft(put(new THREE.SphereGeometry(0.028, 10, 8), [0.005, 0.44, 0.01]), GOLD)]);
export const SOUPS: Record<Ingredient | 'water', Tones> = {
  water: [0x2f7f9c, 0x66bccb, 0xb6ecee], starberry: [0xa02a44, 0xec5560, 0xffa38e], dewberry: [0x44348a, 0x7b69cc, 0xb8abf2], cloudberry: [0xcf7430, 0xfbb04c, 0xffe19a],
  bellsquash: [0xb85a34, 0xf28d42, 0xffc27c], moonmorel: [0x6d74b8, 0xaebaf0, 0xe9efff], glowcap: [0x2f86a8, 0x62cfe0, 0xbdf7f0],
  unicorn_carrot: [0xb8562c, 0xf58f45, 0xffcb8c], acorn_squash: [0x8a5a2c, 0xd99a45, 0xf6d08a], elderberry: [0x2c2458, 0x54479c, 0x9a90de], bilberry: [0x26407e, 0x4a78c8, 0x9cc4f4],
  heartbeet: [0x7a1c4e, 0xc93a7c, 0xf490b4], buckwheat: [0x9a7440, 0xe2bd78, 0xfaeab8], edelweiss: [0x7f9a6a, 0xcfe0a8, 0xf6fbe0], starlit_fruit: [0xe08a2c, 0xffd45a, 0xfff6c4], grumble_honey: [0xc9702a, 0xf7a92e, 0xffdc7a], pilfered_sausage: [0x8f2f2c, 0xd9623f, 0xffa878],
};
const disc = (tones: Tones) => bare(soft(new THREE.CylinderGeometry(1, 1, 0.02, 28), tones)), puff = (tones: Tones) => soft(new THREE.IcosahedronGeometry(1, 2), tones);
const starShape = () => { const s = new THREE.Shape(Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, r = i % 2 ? 0.72 : 1; return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r); })); return bare(part(new THREE.ShapeGeometry(s), 0xffe9a0)); };

/** mix: also the seasoning, as the last one. */
interface Cooks { mix: Part[]; dish: DishId | null; how: How; at: number; /** So many times as fast as a beginner cooks. */ quick: number; /** When the server is done with it, which tells one go from the next. */ until: number; from: { x: number; z: number } }
/** When the pot is done and the dish, or what went in, comes out again. */
const DONE = COOKING.hop * 3 + COOKING.simmer;
const M = new THREE.Matrix4(), at = (x: number, y: number, z: number, size: number | Three = 1, turn: Three = [0, 0, 0]) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), typeof size === 'number' ? new THREE.Vector3().setScalar(size) : new THREE.Vector3(...size));
/** Up, over the edge and past it, for things that pop out. */
const spring = (t: number) => (t <= 0 ? 0 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);

const UP = new THREE.Vector3(0, 1, 0);
/** The spoon in the pot. It stirs in the front half and leans to the front, because the handle is over the middle. */
function spoonAt(s: number, hot: number): THREE.Matrix4 {
  const a = s * 5, mix = (rest: number, stirs: number) => rest + (stirs - rest) * hot;
  const way = new THREE.Vector3(mix(0.85, 0.3 * Math.sin(a)), 1, mix(0.5, 0.42 + 0.08 * Math.cos(a))).normalize();
  return new THREE.Matrix4().compose(new THREE.Vector3(mix(0.1, Math.sin(a) * 0.11), SOUP + 0.055, mix(0.115, 0.115 + 0.035 * Math.cos(a))), new THREE.Quaternion().setFromUnitVectors(UP, way), new THREE.Vector3(1, 1, 1));
}

/** What each ghost has just made, and since when. */
const made = new Map<number, { item: ItemId; chest: number; at: number }>(), MADE_MS = 1700;
/** The ghost itself is drawn with its station. */
export const ghostCook: FeatureView = { live: () => ({ group: new THREE.Group(), news(news) { const { fire, item, chest } = news as GhostNews; made.set(fire, { item, chest, at: performance.now() }); } }) };

function live(game: Game): Scene {
  const group = new THREE.Group(), batches = new Map<Batch, THREE.Matrix4[]>();
  const make = (shape: THREE.BufferGeometry, bright = false) => { const b = new Batch(shape, bright); batches.set(b, []); group.add(b.group); return b; };
  const add = (batch: Batch, place: THREE.Matrix4) => batches.get(batch)!.push(place);
  let kit: ReturnType<typeof build> | null = null;
  // Only once somebody sees a fire.
  const build = () => ({
    pot: make(pot()), spoon: make(spoon()), ladle: make(ladle()),
    soup: Object.fromEntries(Object.entries(SOUPS).map(([id, tones]) => [id, make(disc(tones))])) as Record<Ingredient | 'water', Batch>,
    bubble: Object.fromEntries(Object.entries(SOUPS).map(([id, tones]) => [id, make(puff(tones))])) as Record<Ingredient | 'water', Batch>,
    steam: make(bare(puff([0xd9d3e4, 0xfffaf2, 0xffffff]))), soot: make(puff([0x4b4268, 0x8a7fa8, 0xb9aed0])), halo: make(starShape(), true), spark: make(bare(part(new THREE.OctahedronGeometry(1), golds[2])), true),
  });
  const items = new Map<ItemId, Batch[]>(), itemOf = (id: ItemId) => {
    let mine = items.get(id);
    if (!mine) { const { solid, glow } = ITEM_SHAPES[id](); items.set(id, mine = [...(solid ? [make(solid)] : []), ...(glow ? [make(glow, true)] : [])]); }
    return mine;
  };
  /** Only once somebody's ghost cooks (rules/features/ghost-cook.ts). */
  let ghosts: { body: Batch; hat: Batch; arm: Batch } | null = null;
  let hasLadle = false;
  const cooking = new Map<number, Cooks>();
  /** Notices when something starts to cook, and keeps it until the end of the show. */
  function cooks(fire: Thing, now: number): Cooks | null {
    const { mix, dish, by, until, how = 'pot', quick = 1 } = fire.state as { mix: string; dish: string; by: number; until: number; how?: How; quick?: number };
    let mine = cooking.get(fire.id) ?? null;
    if (mix && mine?.until !== until) {
      const who = game.people.get(by)?.shown ?? { x: fire.x + 0.8, z: fire.z + 0.8 };
      cooking.set(fire.id, mine = { mix: mix.split(',').filter(isPart), dish: isDishId(dish) ? dish : null, how, at: now, quick, until, from: { x: who.x - fire.x, z: who.z - fire.z } });
      if (how === 'pan') flips.set(fire.id, { at: now, quick });
    }
    if (mine && now - mine.at > COOK_MS / mine.quick + 100 && !mix) { cooking.delete(fire.id); mine = null; }
    return mine;
  }
  /** The outline of the upper part of each pot, unseen and nearer to the camera, so that no flame is ever drawn over its rim or what is in it. Only the flames in front lick at its lower part. It is drawn after everything solid and before the flames. */
  const screens: THREE.Mesh[] = [], pots: THREE.Matrix4[] = [], unseen = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true });
  const outline = new THREE.LatheGeometry([...SIDES.slice(4).map(([r, y]) => new THREE.Vector2(r * 0.98, y)), new THREE.Vector2(0.3, RIM + 0.015), new THREE.Vector2(0, RIM + 0.015)], 34);
  function screenPots() {
    while (screens.length < pots.length) { const mesh = new THREE.Mesh(outline, unseen); mesh.matrixAutoUpdate = false; mesh.renderOrder = 9; screens.push(mesh); group.add(mesh); }
    screens.forEach((mesh, i) => { mesh.visible = i < pots.length; if (pots[i]) mesh.matrix.makeTranslation(AWAY.x * 0.6, AWAY.y * 0.6, AWAY.z * 0.6).multiply(pots[i]!); });
  }
  /** The game's own living fire: under and behind the pot, and in front of it. One pair for each height that fires stand at. */
  const fields = new Map<string, Field>();
  const fieldAt = (y: number, back: number) => {
    const key = `${y} ${back}`; let field = fields.get(key);
    if (!field) { fields.set(key, field = new Field()); field.mesh.position.y = y - AWAY.y * back; if (back === BEFORE) field.mesh.renderOrder = 10.1; group.add(field.mesh); }
    return field;
  };
  let seconds = 0;
  /** The step that each station had when it was last drawn, and when it grew. */
  const grew = new Map<number, { step: number; at: number }>();
  function burn(x: number, y: number, z: number, s: number, hot: number) {
    const light = (back: number, a: number, far: number, size: number, high: number, up: number, life: number) => {
      const field = fieldAt(y, back), from = { x: x - AWAY.x * back + Math.sin(a) * far, y: high, z: z - AWAY.z * back + Math.cos(a) * far };
      for (let n = some(PUFFS * seconds); n > 0; n--) field.jet(from, 0, up, 0, size, life);
    };
    for (const [a, far, size] of TONGUES) light(BEHIND, a, far, size * (1 + 0.12 * hot), 0.2, 0.35, size * (1.1 + 0.2 * hot));
    LICKS.forEach(([a, far, size], i) => { const on = Math.sin(s * 2.3 + i * 2.1); if (on > -0.2) light(BEFORE, a, far, size * (0.85 + 0.2 * on), 0.3, 0.6, 0.38 + 0.14 * on + 0.05 * hot); });
    fieldAt(y, BEHIND).glow({ x, y: 0.25, z }, 0.22 + 0.1 * hot);
  }
  function draw(fire: Thing, now: number) {
    const k = kit!, { x, z } = fire, y = heightAt(x, z), s = now / 1000 + fire.id * 1.7, job = cooks(fire, now), ms = job ? (now - job.at) * job.quick : -1;
    const step = stepOf(fire), how: How = job?.how ?? 'pot', inPan = how === 'pan', inOven = how === 'oven';
    const boils = job !== null && how === 'pot' ? job : null, busy = job && ms < DONE ? clamp((ms - COOKING.hop * 2) / 600) : 0;
    const landed = boils ? boils.mix.filter((_, i) => ms > COOKING.hop * (i + 1)).map(mainPlant) : [], hot = boils ? busy : 0, out = job ? clamp((ms - DONE) / COOKING.reveal) : 0, isOut = job !== null && ms >= DONE;
    // The pot swings gently, and kicks each time something lands in it.
    const kick = boils ? boils.mix.reduce((sum, _, i) => { const t = ms - COOKING.hop * (i + 1); return sum + (t > 0 ? Math.exp(-t / 260) * Math.sin(t / 55) * 0.07 : 0); }, 0) + (isOut ? Math.exp(-(ms - DONE) / 300) * Math.sin((ms - DONE) / 50) * 0.08 : 0) : 0;
    const swing = 0.022 * Math.sin(s * 1.3) + kick + hot * 0.025 * Math.sin(s * 9), squash = 1 + hot * 0.025 * Math.sin(s * 17);
    const hang = at(x, y + BAR, z, 1, [0, TURN, 0]).multiply(M.makeRotationZ(swing)).multiply(at(0, 0, 0, [1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash)]));
    const inPot = (place: THREE.Matrix4) => hang.clone().multiply(place);
    add(k.pot, hang); pots.push(hang);
    // What is in it: water, and a swirl of every color that went in.
    const colors: (Ingredient | 'water')[] = landed.length && !(isOut && out > 0.25) ? landed : ['water'], [first] = colors;
    add(k.soup[first!], inPot(at(0, SOUP, 0, [0.243, 1, 0.243])));
    if (landed.length && colors[0] !== 'water') colors.forEach((c, i) => { const a = s * (1.2 + hot * 3) + i / colors.length * TAU; add(k.soup[c], inPot(at(Math.sin(a) * 0.105, SOUP + 0.006 + i * 0.004, Math.cos(a) * 0.105, [0.115, 1, 0.115]))); });
    add(hasLadle ? k.ladle : k.spoon, inPot(fire.state.ghost && !fire.state.ghostWaits && !hot ? spoonAt(s * 0.5, 1) : spoonAt(s, hot)));
    // Gold glints now and then.
    if (hasLadle) { const t = (s / 2.6 + fire.id * 0.37) % 1 / 0.3; if (t < 1) add(k.spark, at(x + 0.24 + AWAY.x * 0.2, y + BAR + SOUP + 0.4 + AWAY.y * 0.2, z + 0.2 + AWAY.z * 0.2, 0.06 * Math.sin(Math.PI * t), [0, 0.73 + t, 0])); }
    // Bubbles come up, grow and pop. A few all the time, and many while it cooks.
    for (let i = 0; i < 4 + Math.round(hot * 9); i++) {
      const beat = s * (hot ? 1.7 : 0.55) + i * 0.377, t = beat % 1, a = i * 2.4 + Math.floor(beat) * 1.3, r = 0.19 * Math.sqrt((i * 0.37 + Math.floor(beat) * 0.21) % 1), big = (hot ? 0.055 : 0.028) * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62) * (t > 0.9 ? (1 - t) * 10 : 1) * (0.7 + 0.5 * ((i * 3) % 4) / 3);
      add(k.bubble[colors[i % colors.length]!], inPot(at(Math.sin(a) * r, SOUP + 0.01 + (hot ? 0.13 : 0.02) * t * t, Math.cos(a) * r, big)));
    }
    for (let i = 0; i < 2 + Math.round(hot * 4); i++) {
      const t = (s * (0.32 + hot * 0.25) + i * 0.29) % 1, a = i * 2.1;
      add(k.steam, at(x + Math.sin(a) * 0.1 + 0.07 * Math.sin(t * 5 + i), y + BAR + SOUP + 0.12 + t * (0.62 + hot * 0.25), z + Math.cos(a) * 0.1, (0.04 + 0.024 * hot) * Math.sin(Math.PI * t) ** 0.7 * (1 + t * 0.4)));
    }
    burn(x, y, z, s, hot);
    if (step >= 2) {
      const to = beside(fire, PAN.x, PAN.z), fries = inPan ? busy : 0;
      if (step === 2) for (let i = 0; i < 4; i++) { const field = fieldAt(y, BEHIND), a = i * 1.57 + 0.4; for (let n = some(PUFFS * 0.6 * seconds); n > 0; n--) field.jet({ x: to.x - AWAY.x * BEHIND + Math.sin(a) * 0.2, y: 0.12, z: to.z - AWAY.z * BEHIND + Math.cos(a) * 0.2 }, 0, 0.2, 0, 0.26, 0.3); }
      // It sizzles.
      for (let i = 0; i < 3 + Math.round(fries * 5); i++) { const t = (s * (0.42 + 0.3 * fries) + i * 0.33) % 1, a = i * 2.4; add(k.steam, at(to.x + Math.sin(a) * 0.14, y + PAN.y[step]! + 0.26 + t * (0.42 + 0.2 * fries), to.z + Math.cos(a) * 0.14, (0.034 + 0.02 * fries) * Math.sin(Math.PI * t) ** 0.7)); }
      // What fries shakes a little, and is flipped once: high and all the way round when its cook does it at the right moment, and a little by itself when nobody does.
      const flip = flips.get(fire.id), since = flip ? (now - (flip.flipped ?? flip.at + FLIP.at / flip.quick + FLIP.good)) / (flip.well ? 760 : 480) : -1, toss = since > 0 && since < 1 ? 4 * since * (1 - since) : 0;
      if (job && inPan && !isOut) job.mix.forEach((id, i) => {
        if (ms < COOKING.hop * (i + 1)) return;
        const a = i / job.mix.length * TAU + 0.5, up = Math.max(0, Math.sin(s * 11 + i * 1.9)) * 0.045 * fries + toss * (flip?.well ? 0.95 : 0.3), turn = toss && flip?.well ? since * TAU : 0;
        for (const b of itemOf(id)) add(b, at(to.x + Math.sin(a) * 0.13, y + PAN.y[step]! + 0.27 + up, to.z + Math.cos(a) * 0.13, 0.4 + toss * 0.1, [turn, i * 2, 0]));
      });
      if (inPan && flip?.well && since > 0 && since < 1.3) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, t = out3(clamp(since / 1.3)); add(k.spark, at(to.x + AWAY.x + Math.sin(a) * 0.85 * t, y + PAN.y[step]! + 0.5 + AWAY.y + 0.5 * t * (1 + 0.5 * Math.cos(i * 2.6)), to.z + AWAY.z + Math.cos(a) * 0.85 * t, 0.075 * (1 - clamp(since / 1.3)), [s * 4, s * 3 + i, 0])); }
    }
    // Smoke from the chimney.
    if (step >= 4) { const to = beside(fire, OVEN.x + 0.12, -1.05), bakes = inOven ? busy : 0; for (let i = 0; i < 4 + Math.round(bakes * 4); i++) { const t = (s * (0.2 + 0.16 * bakes) + i * 0.26) % 1; add(k.steam, at(to.x + 0.12 * Math.sin(t * 4 + i), y + 2.2 + t * 0.7, to.z, (0.085 + 0.035 * bakes) * Math.sin(Math.PI * Math.min(1, t + 0.08)) ** 0.7)); } }
    // It has just grown: puffs all along it, and sparks that fly up.
    const was = grew.get(fire.id);
    if (!was || was.step !== step) grew.set(fire.id, { step, at: was ? now : -Infinity });
    const since = (now - grew.get(fire.id)!.at) / 1400;
    if (since < 1) for (let i = 0; i < 22; i++) {
      const p = beside(fire, -2.1 + i * 0.2, 0.5 * Math.sin(i * 2.4)), t = out3(clamp(since * 1.25 - 0.012 * (i % 7)));
      add(k.steam, at(p.x, y + 0.25 + 1.1 * t * (0.5 + 0.5 * ((i * 3) % 5) / 4), p.z, 0.4 * Math.sin(Math.PI * Math.min(1, t + 0.06))));
      add(k.spark, at(p.x, y + 0.4 + 2.1 * t * (0.5 + 0.5 * ((i * 7) % 6) / 5), p.z, 0.075 * (1 - t), [s * 4, s * 3 + i, 0]));
    }
    if (!job) return;
    // Everything hops to where this dish is made, and the dish comes out there.
    const to = inPan ? beside(fire, PAN.x, PAN.z) : inOven ? beside(fire, OVEN.x, OVEN.z + 0.35) : { x, z }, from = { x: x + job.from.x, z: z + job.from.z };
    // In they hop, one after the other, in a high arc from whoever cooks.
    const over = inPan ? y + PAN.y[step]! + 0.26 : inOven ? y + OVEN.y + 0.15 : y + BAR + SOUP;
    job.mix.forEach((id, i) => {
      const t = clamp((ms - COOKING.hop * i) / (COOKING.hop * 1.0));
      if (ms > COOKING.hop * i && t < 1) for (const b of itemOf(id)) add(b, at(from.x + (to.x - from.x) * t, y + 0.7 + (over - y - 0.7) * t + Math.sin(Math.PI * t) * 1.0, from.z + (to.z - from.z) * t, 0.85 * (0.5 + 0.5 * Math.min(1, t * 4)) * (1 - 0.35 * t), [t * 5, i, t * 3]));
      const splash = (ms - COOKING.hop * (i + 1)) / 380;
      if (splash > 0 && splash < 1) for (let n = 0; n < 6; n++) { const a = n / 6 * TAU + i; add(k.bubble[mainPlant(id)], at(to.x + Math.sin(a) * (0.1 + 0.26 * splash), over + 0.05 + Math.sin(Math.PI * splash) * 0.3, to.z + Math.cos(a) * (0.1 + 0.26 * splash), 0.032 * (1 - splash * 0.7))); }
      // A mix that doesn't work throws them back to their cook.
      const back = (ms - DONE - i * 130) / 850;
      if (!job.dish && back > 0 && back < 1) for (const b of itemOf(id)) add(b, at(to.x + (from.x - to.x + (i - 1) * 0.35) * back, over + (y + 0.25 - over) * back + Math.sin(Math.PI * back) * 1.05, to.z + (from.z - to.z - (i - 1) * 0.35) * back, 0.6 + 0.2 * back, [-back * 6, i, back * 4]));
    });
    if (!isOut) return;
    if (!job.dish) {
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, t = out3(out); add(k.soot, at(to.x + Math.sin(a) * (0.12 + 0.3 * t), over + 0.12 + 0.55 * t + 0.1 * (i % 3), to.z + Math.cos(a) * (0.12 + 0.3 * t), 0.13 * Math.sin(Math.PI * Math.min(1, out * 1.1 + 0.08)))); }
      return;
    }
    // Up comes the dish, turning, in a burst of light. It faces the camera, which looks from (1, 1) at 40 degrees.
    const up = spring(clamp(out / 0.42)), gone = clamp((out - 0.86) / 0.14), lift = over + 0.12 + up * 0.4, size = (inPan || inOven ? 0.95 : 1.15) * Math.max(0.01, up) * (1 - gone);
    const ahead = { x: AWAY.x * CLEAR, y: AWAY.y * CLEAR, z: AWAY.z * CLEAR };
    for (const b of itemOf(job.dish)) add(b, at(to.x + ahead.x + 0.5 * up, lift + ahead.y - 0.25 * up, to.z + ahead.z + 0.5 * up, size, [0, 0.73 + (1 - out3(clamp(out / 0.6))) * 7, 0]));
    // The burst stays behind the bar and the pot.
    const tilt = -0.7, away = 0.5;
    add(k.halo, at(to.x + 0.12 - AWAY.x * away, lift - 0.1 - AWAY.y * away, to.z + 0.12 - AWAY.z * away, 0.62 * Math.max(0.01, up) * (1 - gone) * (1 + 0.04 * Math.sin(s * 8)), [tilt, 0.733, s * 0.7]));
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, t = out3(clamp(out * 1.4)); add(k.spark, at(to.x + ahead.x + Math.sin(a) * 0.95 * t, lift + ahead.y + 0.15 + Math.cos(i * 2.6) * 0.45 * t, to.z + ahead.z + Math.cos(a) * 0.95 * t, 0.055 * (1 - clamp(out * 1.25)), [s * 4, s * 3 + i, 0])); }
  }
  /** The ghost floats behind the pot and stirs it. While something is missing it rests, and holds up what it waits for. */
  function drawGhost(fire: Thing, now: number) {
    ghosts ??= { body: make(ghost()), hat: make(hat()), arm: make(ghostArm()) };
    const s = now / 1000 + fire.id, waits = String(fire.state.ghostWaits ?? ''), to = beside(fire, -0.12, -0.5), y = heightAt(fire.x, fire.z) + (waits ? 1.5 : 1.62) + 0.035 * Math.sin(s * (waits ? 1.1 : 1.9)), stir = waits ? 0 : s * 2.4;
    const whole = at(to.x, y, to.z, 1.25, [waits ? 0.16 : 0.08, TURN + 0.1 + (waits ? 0 : 0.07 * Math.sin(stir)), waits ? 0.1 : 0.05 * Math.cos(stir)]), on = (place: THREE.Matrix4) => whole.clone().multiply(place);
    add(ghosts.body, whole); add(ghosts.hat, on(at(0.015, 0.265, -0.02, 1, [-0.12, 0, -0.1])));
    for (const side of [1, -1]) add(ghosts.arm, on(at(side * 0.25, -0.1, 0.13, 1, waits ? [2.5, side * 0.4, 0] : [1.75 + 0.22 * Math.sin(stir + side), side * -0.35 + 0.25 * Math.sin(stir), 0])));
    if (waits && isItemId(waits)) for (const b of itemOf(waits)) add(b, at(to.x + AWAY.x * 0.3, y + 0.72 + 0.03 * Math.sin(s * 2.2), to.z + AWAY.z * 0.3, 0.5, [0, 0.73 + 0.25 * Math.sin(s * 1.3), 0]));
    // What it has made hops out of the pot and into the chest.
    const last = made.get(fire.id), t = last ? (now - last.at) / MADE_MS : 1, home = t < 1 ? game.land.things.get(last!.chest) : undefined;
    if (!last || t >= 1) { made.delete(fire.id); return; }
    const goes = clamp((t - 0.35) / 0.55), end = home ?? { x: fire.x + 0.6, z: fire.z + 0.6 }, high = heightAt(fire.x, fire.z) + BAR, up = spring(clamp(t / 0.3));
    for (const b of itemOf(last.item)) add(b, at(fire.x + (end.x - fire.x) * goes + AWAY.x * 0.8 * (1 - goes), high + 0.35 * up - (high - 0.5) * goes + 0.9 * Math.sin(Math.PI * goes) + AWAY.y * 0.8 * (1 - goes), fire.z + (end.z - fire.z) * goes + AWAY.z * 0.8 * (1 - goes), 0.8 * Math.max(0.01, up) * (1 - 0.5 * goes) * (t > 0.92 ? (1 - t) / 0.08 : 1), [0, 0.73 + goes * 4, 0]));
  }
  let drawn = false;
  return {
    group, grounded: true,
    welcome() { cooking.clear(); grew.clear(); },
    news(news) { const now = news as CookingNews; if ('ladle' in now) hasLadle = now.ladle; },
    frame(now, elapsed, near) {
      const fires = [...game.land.ofKind('cooking_fire')].filter(t => (!near || near(t.x, t.z, 2.5)));
      if (!fires.length && !drawn) return;
      drawn = fires.length > 0;
      kit ??= build();
      for (const places of batches.values()) places.length = 0;
      pots.length = 0;
      seconds = Math.min(0.05, elapsed / 1000);
      for (const fire of fires) { draw(fire, now); if (fire.state.ghost) drawGhost(fire, now); }
      screenPots();
      for (const field of fields.values()) { field.mesh.visible = drawn; field.update(seconds); field.settle(); }
      for (const [batch, places] of batches) batch.place(places);
      // They fly closer to the camera than they seem, so their shadows would lie beside the fire.
      for (const mine of items.values()) for (const { group } of mine) for (const mesh of group.children) mesh.castShadow = false;
    },
  };
}

/** All of the fire that stands still, for the bag and for putting it down. */
export const fireShape = () => join([hearth(), frame(), put(pot(), [0, BAR, 0], [0, TURN, 0])]);

/** An open book on a flat stone, a little toward the camera so that people see its pages. */
function bookShape() {
  const cover: Tones = [0x6e3a34, 0xa8574a, 0xcf8168], paper: Tones = [0xcdb084, 0xf3e4bd, 0xfffaf0], ink: Tones = [0x7a5130, 0x9a6b42, 0xb98a58], stone: Tones = [0x5d6a78, 0x8b98a3, 0xb9c4c8];
  const side = (way: number) => [
    put(soft(board(0.46, 0.035, 0.62), cover), [way * 0.225, 0.02, 0], [0, 0, way * 0.12]), put(soft(board(0.42, 0.07, 0.56, 0.03), paper), [way * 0.21, 0.065, 0], [0, 0, way * 0.12]),
    ...[-0.17, -0.07, 0.03].map((z, i) => put(soft(board(i === 2 ? 0.18 : 0.27, 0.012, 0.026, 0.005), ink), [way * 0.21, 0.106, z], [0, 0, way * 0.12])),
  ];
  const berry = (x: number, z: number) => put(soft(new THREE.SphereGeometry(0.04, 12, 9), [0x9c3563, 0xd05c8c, 0xee9bb4]), [x, 0.13, z]);
  const open = join([...side(-1), ...side(1), berry(0.18, 0.17), berry(0.25, 0.15), put(soft(petal({ long: 0.2, wide: 0.07, bend: 0.3 }), [0x2f7446, 0x4a9a54, 0x7cba62]), [-0.27, 0.12, 0.14], [1.2, 0.9, 0])]);
  return join([put(soft(turned([[0, 0], [0.62, 0.01], [0.6, 0.15], [0.5, 0.2], [0, 0.21]]), stone), [0, 0, 0], [0, 0.4, 0], [1, 1, 0.82]), put(open, [0, 0.27, 0], [0.32, 0.73, 0])]);
}

export const cooking = {
  shapes: { recipe_book: { look: () => 'book', draw: () => ({ solid: bookShape() }) }, cooking_fire: { look: s => String(s.step ?? 1), draw(look) {
    const { solid, glow } = kitchen(Number(look)), turn = (parts: THREE.BufferGeometry[]) => put(join(parts), [0, 0, 0], [0, TURN, 0]);
    return { solid: join([hearth(), frame(), ...(solid.length ? [turn(solid)] : [])]), ...(glow.length ? { glow: turn(glow) } : {}) };
  } } },
  live: game => (game.gear ? live(game) : { group: new THREE.Group() }),
} satisfies FeatureView;

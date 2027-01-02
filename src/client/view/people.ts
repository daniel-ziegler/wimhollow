import { APART as TESTING_ONE } from '../address';
import { tuned } from '../tune';
import * as THREE from 'three';
import type { WeaponName } from '../../rules/features/combat';
import { MAKINGS, MATERIALS, type Material } from '../makings/matter';
import { swapped } from '../makings/mix';
import { isRose, roseOf } from '../rose';
import { remade } from './gear/remade';
import { PAILS, type SickleId } from '../../rules/crops';
import { ducking } from '../../rules/hollow';
import { between as part, clamp } from '../../rules/numbers';
import { BLOOM_BEAM } from './bloom-beam';
import { isWeapon, kinOf, WEAPONS } from '../../rules/features/combat';
import { GIANT } from '../../rules/features/way-numbers';
import type { ItemId } from '../../rules/items';
import { partsOf } from './fused';
import { leansOf } from './features/bow-pose';
import { CORNERS, Sleeve } from './sleeve';
import { CALM_WALK, GAITS, gaits, RUNS } from './moves/gait';
import { spotting, steadies } from './moves/head';
import { isSheathed, LETS_GO, overHead, smooth } from './moves/sheath';
import { slipped } from './moves/slips';
import type { Blade, More, Person, Pose } from '../game';
import { shieldOnArm, straps } from './acorn-shield';
import { bent, Cloth } from './cloth';
import { ahead, gently } from './ahead';
import { cutFor, Dress } from './dress';
import { HOOD_IDS } from './hoods';
import { fitted, fittedItem, GRIP, heldShape, SIZE } from './held-shapes';
import { spared } from './later';
import { closedEyes, type explorer, FIST, JOINTS, outfitOf, PARTS, type Part } from './explorer';
import { glowOf, lit } from './body-light';
import { Aura } from './aura';
import { HIDDEN, ON_GROUND, inkBody, inkFill, inkFlash, inkGhost, inkDream, inkGlow, inkHalo, inkLine, inkShape, MAN, marks, MOST_PARTS, PERSON, SHAPE, paintForParts, shadow, shadowOnBridge, shadowOnRock, SOLID } from './ink';
import { bridgeHigh } from './decks';
import { Joined, type Piece } from './joined';
import { gripOf, ITEM_SHAPES, sheath } from './items';
import { COLORS, INK } from './palette';
import { GREATBOW } from './gear/emberwood-greatbow';
import { harvestSickle } from './gear/worn';
import { formed } from './outfits/shade';
import { Settle, Steady } from './settle';
import { lilyPail, pail } from './planter';
import { clothes, isReady } from './wear';
import { legible, YOU } from '../legible';
import type { Clear } from '../keep-clear';
import { heightAt, isClimb, isUpThere } from './mountain/ground';
import { addBather, bathAt, clearBathers, type Bath } from './mountain/baths';
import { allyBars, AllyBar } from '../ally-bars';
import { NameTag, nameTags } from '../name-tags';
import { OWN_HIT } from '../own-hit';
import { hurtSign, shareOf, inFight, brightbeardAt } from '../others';

export { GRIP, onShield, onWeapon, SIZE } from './held-shapes';

const REST = { up: 0, out: 0 };
/** How far a pose holds up each arm, so that walking doesn't take a punch away. */
function raisedIn(pose: Pose | null): readonly [number, number] { const { arms = [REST, REST], more } = pose ?? {}; return [clamp(arms[0].up), Math.max(clamp(arms[1].up), more?.free.much ?? 0)]; }
/** Where an arm that holds something is joined on: a little further forward, so that it can reach across the chest. */
const SHOULDER = [-6.2, 21, 2] as const;
export const DEEP = 0.24; // how far the water comes up at its deepest

interface Bending { group: THREE.Group; arm: Sleeve }
/** For your line over Brightbeard: only where he is, and not on yourself. */
const OVER_HIM = { depthFunc: THREE.AlwaysDepth, stencilRef: MAN, stencilFuncMask: MAN | SHAPE } as const;
const SHADOWS = [shadow, shadowOnRock, shadowOnBridge];
interface Figure { /** What they held when it was worked out what moves on them, see `settles`. */ settled?: THREE.Object3D; /** The line around them where something hides them, which shows only on you. */ halo: THREE.Mesh[]; /** The same in ink, for when you are behind hair of light: see `over`. */ overs: THREE.Mesh[]; /** Their whole shape, which nobody sees: that line leaves it out. */ wholes: THREE.Mesh[]; /** They are dissolving, so their usual parts don't show. */ faint: boolean; /** How deep they are in a pool, from 0 to 1. */ bath: number; /** All of their own shape at once, or null for those who are drawn part by part. */ joined: Joined | null; /** Their usual arm and the one that holds a sword, of which one shows. */ arms: readonly THREE.Object3D[]; group: THREE.Group; up: THREE.Group; /** What makes them stronger, on their body (body-light.ts). */ light: THREE.ShaderMaterial; lights: THREE.Mesh[]; /** The light around whoever is protected. */ aura: Aura | null; parts: Record<Part, THREE.Group>; label: HTMLElement | null; /** The sign of little health left, while it shows. */ low: HTMLElement | null; /** Their health over their head. */ bar?: AllyBar | null; /** Their name over that. */ tag?: NameTag | null; name: string; /** Their shadow, which is another on the rock by the waterfall and on a bridge. */ shade: THREE.Material; stride: number; sway: number; /** Where they were, and which way they go, smoothed. */ was: { x: number; z: number }; way: { x: number; z: number }; /** How far they duck, from 0 to 1. */ duck: number; held: Held | null; carried: Carried | null; quiver: Slung | null; shield: Strapped | null; flash: THREE.ShaderMaterial; flashes: THREE.Mesh[]; lids: THREE.Mesh; /** Only of someone who chose their own colors. */ dress: Dress | null; /** The outfit they wear in place of their own clothes, with the color of their skin. */ wears: string; cloth: Cloth; /** The arm of the sword while it hangs down, and with a sword in hand. */ swordArms: readonly [THREE.BufferGeometry, THREE.BufferGeometry]; /** The other arm, and the same one in a sleeve that bends while it draws a bow, see `drawWith`. */ freeArm: THREE.BufferGeometry; sleeve: Bending | null; /** And the arm that holds the bow. */ bowSleeve: Bending | null }
/** A weapon with its sheath. The two shining copies show only while it charges. */
interface Held { item: ItemId; /** For a sickle with another blade. */ sharp: SickleId | null; /** What it is made of instead, for trying. */ of: Material | null; ethereal: boolean; shape: THREE.BufferGeometry; joint: THREE.Group; back: THREE.Group; /** The other of two blades, with its own light over it. */ twin: THREE.Group | null; twinShine: THREE.Group; shine: THREE.Group; paints: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial]; /** The two halves of a bow's string. */ string: THREE.Mesh[]; /** How far a bow is further ahead to stay out of the robe, and further up to stay out of the ground, and since when. */ pushed: { much: number; up: number; at: number }; /** What the last step, dash or stop added to the body once the bow was in the hand: how it turned, how it was pressed together, and how much higher it was. */ steps: { turn: THREE.Quaternion; give: THREE.Vector3; high: number }; /** What bends of a bow. */ limbs: Limbs | null }
/** Anything else from the item bar, in the other fist. turn: how it lies in the hand. */
interface Carried { item: ItemId; /** How many waterings are in it. */ water: number; joint: THREE.Group; turn: THREE.Quaternion }

/** What hangs on the back beside a weapon. */
interface Slung { item: ItemId; joint: THREE.Group }

/** A shield on the forearm of the arm that holds no weapon, and its straps. */
interface Strapped { joint: THREE.Group; straps: THREE.Group }
/** The way an arm points and the way its outer side faces, as one turn. The arm's own shape hangs down like `HANGS`. */
const along = (way: readonly [number, number, number], out: readonly [number, number, number]) => {
  const y = new THREE.Vector3(...way).normalize(), x = new THREE.Vector3(...out), z = new THREE.Vector3();
  x.addScaledVector(y, -x.dot(y)).normalize(); z.crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
};
const HANGS = along([FIST[0], FIST[1], FIST[2]], [1, 0, 0]);
/** Nothing of these ever hits the ground, so they stay above it in the middle of an attack too, such as while somebody walks along and leans. */
const PLAYED: ReadonlySet<string> = new Set(['moonwood_lantern', 'cloud_staff', 'bloom_staff']);
/** Over someone who is hurt. */
const FLASH = 0xfff8e4, HURT = new THREE.Color(OWN_HIT.color), RING = new THREE.Color(0xfff3c0);
/** Where the shield sits: so far down the arm and out from it, how big it is, and the arm in front of the chest while it is raised. `roll` keeps the acorn's tip up, hanging and raised. */
const SHIELD = { down: 5.6, out: 5, size: 0.86, shoulder: new THREE.Vector3(5.6, 20.5, 4.6), raised: along([-0.9, 0.16, 0.42], [0.1, 0, 1]).multiply(HANGS.clone().invert()), roll: [0.38, Math.PI / 2] } as const;
/** Turns the shield's face to the outer side of the arm and its tip toward the shoulder. */
const OUTWARD = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)));

/** A sword in hand between two cuts: the arm hangs beside the hip, and the point is up and leans a little outward. `roll` turns its flat side to the body, so that neither edge points there. */
export const CARRY: Blade = { yaw: -0.95, elev: -1.05, wrist: 2.25, roll: -0.2, far: 1, loose: 1 };
/** An axe or a pickaxe on the way: over the shoulder, with its head behind and its edge away from the neck. */
export const SHOULDERED: Blade = { yaw: -2.94, elev: 0.45, wrist: 0, roll: 0, far: 0.9, loose: 0.25, hands: { yaw: -0.3, elev: -0.35 }, second: { at: 0.3, firm: 0 } };
/** On the way from one hold on an axe or a pickaxe to another. */
export function between(a: Blade, b: Blade, t: number): Blade {
  const both = (p = 0, q = 0) => p + (q - p) * t;
  return { yaw: both(a.yaw, b.yaw), elev: both(a.elev, b.elev), wrist: both(a.wrist, b.wrist), roll: both(a.roll, b.roll), far: both(a.far, b.far), loose: both(a.loose, b.loose),
    hands: { yaw: both(a.hands?.yaw, b.hands?.yaw), elev: both(a.hands?.elev, b.hands?.elev) }, second: { at: both(a.second?.at, b.second?.at), firm: both(a.second?.firm, b.second?.firm) } };
}
/** How something lies on the back. `at` is where the hand would hold it, and its last number is how far behind the middle of the body that is. */
interface Lies { at: THREE.Vector3; turn: THREE.Quaternion }
/** Slanted across the back. `down` points along the weapon from the grip, `roll` turns it around itself. */
function slung(at: readonly [number, number, number], down: readonly [number, number, number], roll = 0): Lies {
  const y = new THREE.Vector3(...down).normalize(), x = y.clone().cross(new THREE.Vector3(0, 0, -1)).normalize();
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  return { at: new THREE.Vector3(...at), turn: turn.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll)) };
}
const slanted = (at: readonly [number, number, number], x: number, y: number, z: number, faces = 0): Lies => ({ at: new THREE.Vector3(...at), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), faces)) });
/** White light over a blade. push: how far it stands out from it, in the figure's own units. */
function shining(push: number, side: THREE.Side): THREE.MeshBasicMaterial {
  const paint = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side });
  paint.onBeforeCompile = shader => { shader.vertexShader = `attribute vec3 aOut;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += aOut*${push.toFixed(2)};`); };
  paint.customProgramCacheKey = () => `shine ${push}`;
  return paint;
}
/** A blade that is only light: clear in the middle and bright where it turns away. */
const spirit = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 vN, vAt; void main() { vN = normalize(normalMatrix*normal); vec4 v = modelViewMatrix*vec4(position, 1.); vAt = v.xyz; gl_Position = projectionMatrix*v; }',
  fragmentShader: `varying vec3 vN, vAt; void main() {
    vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))); n = length(vN) > .1 ? normalize(vN) : n;
    float rim = 1. - abs(n.z); gl_FragColor = vec4(mix(vec3(.66, 1., .6), vec3(.97, 1., .93), smoothstep(.2, .7, rim)), .55 + .45*smoothstep(.15, .75, rim)); }`,
});
/** How long a sword is from where it is held, in tiles. */
export const BLADE = 1.1;
/** For those that are longer or shorter. Beside the arm, that is what a swing's marks grow from. */
export const tipOf = (weapon: string) => (weapon === 'nightglass_daggers' ? 0.76 : weapon === 'emberwood_crossbow' ? 0.86 : weapon === 'storm_staff' ? 1 : weapon === 'nightglass_halberd' ? 1.85 : kinOf(weapon) === 'greatsword' ? 1.6 : weapon === 'edelweiss_spear' ? 1.7 : weapon === 'bellringer' ? 0.9 : weapon === 'moonwood_lantern' ? 1.18 : weapon === 'cloud_staff' ? 0.98 : kinOf(weapon) === 'thorn_sword' ? 1 : kinOf(weapon) === 'acorn_shield' ? 0.4 : BLADE);
/** How far below the hand in front the other one holds a sword for both hands. */
const LOWER = 0.23, WIDER = 0.4;
/** The Nightglass Halberd is held with the hands further apart, as one holds a pole. */
const lowerOn = (item: string | null) => (item === 'nightglass_halberd' ? WIDER : LOWER);
/** And on the Silver Staff. */
const APART = 0.36;
/** The Silver Spear slides through the hand in front, which holds it somewhere between these two places up the shaft from the other hand, in tiles. It stays near `front`: ahead of the belly, in the figure's own units, whichever way the body has turned, and up to `across` further over when the shaft points to the other side. */
const SLIDES = { from: 0.13, to: 0.62, front: new THREE.Vector3(-3, 14, 14), across: 9 } as const;
/** How far above the ground anything worn or held stays, in the figure's own units, and how far it may be tipped for that. Blows into the ground go where they go. */
const CLEAR = { high: 1.5, most: 2 } as const;
/** The outermost points of each shape: whichever way it is turned, the lowest one is among them. */
const outermost = new WeakMap<THREE.BufferGeometry, THREE.Vector3[]>();
function outerOf(shape: THREE.BufferGeometry): THREE.Vector3[] {
  let known = outermost.get(shape);
  if (!known) {
    const spots = shape.getAttribute('position'), found = new Set<number>(), many = 120, { count } = spots;
    // Read out once, because it asks 120 times for each point, and that was a stop of the picture as a weapon was first in hand.
    const points = new Float64Array(count * 3);
    for (let i = 0; i < count; i++) { points[i * 3] = spots.getX(i); points[i * 3 + 1] = spots.getY(i); points[i * 3 + 2] = spots.getZ(i); }
    for (let k = 0; k < many; k++) {
      const y = 1 - 2 * (k + 0.5) / many, wide = Math.sqrt(1 - y * y), around = k * 2.39996, wx = Math.cos(around) * wide, wz = Math.sin(around) * wide;
      let best = 0, far = -Infinity; for (let i = 0; i < count; i++) { const d = points[i * 3]! * wx + points[i * 3 + 1]! * y + points[i * 3 + 2]! * wz; if (d > far) { far = d; best = i; } }
      found.add(best);
    }
    outermost.set(shape, known = [...found].map(i => new THREE.Vector3().fromBufferAttribute(spots, i)));
  }
  return known;
}
const skyward = new THREE.Vector3(), axle = new THREE.Vector3(), pivot = new THREE.Vector3(), reaches = new THREE.Vector3(), across = new THREE.Vector3(), tips = new THREE.Quaternion();
/** How much something is in the hand and not on the back any more, while it is on its way between the two. */
const inHand = (drawn: number) => { const t = clamp(drawn * 1.6); return t * t * (3 - 2 * t); };
/** How far and around what each was tipped last, in radians, so that it doesn't jump: also not as something goes past upright, where the way up changes sides. */
const tipped = new WeakMap<THREE.Object3D, { by: THREE.Vector3; /** When, in the pictures' own time. */ at: number }[]>(), goal = new THREE.Vector3();
/** The arm that comes to help, of whoever has their weapon on its way. */
const helping = new WeakMap<THREE.Object3D, Steady>();
/** What lets each of them go softly from one move into the next, for what they hold. */
const settles = new WeakMap<THREE.Object3D, Settle>(), LOOSE = new THREE.Object3D();
/** Most of the way from one move into the next takes so long, in milliseconds. */
const SETTLES = 28;
/** Where each hand was seen last, from the body. A curved arm takes over from the usual one there, and its hand goes to the bow within a few pictures. sleeved: it was the curved one. */
const lands = new WeakMap<THREE.Object3D, { at: THREE.Vector3; off: THREE.Vector3; left: number; sleeved: boolean; /** Where the pose itself had it last. */ goal: THREE.Vector3 }>();
/** No draw and no release moves the hand at the string faster than this, in a 42nd of a person a millisecond, nor does a smaller step show. Whatever does is a shot, a dash or a leap that broke the last one off, and the hand goes there softly. */
const SNATCHES = { by: 1.1, least: 7 };
function comesFrom(arm: THREE.Object3D, hand: THREE.Vector3, /** Whether it is the one at the string. */ draws = false) {
  const was = passing.alone ? null : lands.get(arm); if (!was) return;
  if (!was.sleeved) { was.sleeved = true; was.off.copy(was.at).sub(hand); was.left = 1; }
  else if (draws && was.goal.distanceTo(hand) > Math.max(SNATCHES.least, SNATCHES.by * passing.took * 1000)) { was.off.copy(was.at).sub(hand); was.left = 1; }
  was.goal.copy(hand);
  was.left *= Math.exp(-passing.took * 1000 / SETTLES); if (was.left > 0.01) hand.addScaledVector(was.off, was.left);
}
/** After everyone is posed. hand: where a curved arm has it, if that is the one that shows. */
function landed(arm: THREE.Object3D, hand: THREE.Vector3 | null, side: 1 | -1) {
  let was = lands.get(arm); if (!was) lands.set(arm, was = { at: new THREE.Vector3(), off: new THREE.Vector3(), left: 0, sleeved: true, goal: new THREE.Vector3() });
  if (hand) was.at.copy(hand); else { was.at.set(FIST[0] * side, FIST[1], FIST[2]).multiply(arm.scale).applyQuaternion(arm.quaternion).add(arm.position); was.sleeved = false; }
}
/** How long the last picture took and what time it is, in seconds, for everything here that goes on from the picture before. */
const passing = { took: 0, now: 0, /** Only one moment is wanted, whatever came before, as for a ghost (`PeopleView.posed`). */ alone: false };
/** So fast something is tipped at most, in radians a second. */
const TIPS_BY = 26;
/** How far below `clear` something reaches once it is turned by an angle around `axle`. */
function deepAt(angle: number, thing: THREE.Object3D, shape: THREE.BufferGeometry, clear: number) {
  const cos = Math.cos(angle), sin = Math.sin(angle); let deep = 0;
  for (const p of outerOf(shape)) { reaches.copy(p).applyQuaternion(thing.quaternion).sub(pivot); deep = Math.max(deep, clear - reaches.dot(skyward) * cos - across.crossVectors(axle, reaches).dot(skyward) * sin); }
  return deep;
}
/** How far something has to turn if not all of it can stay clear, as with the hand close to the ground: the way that takes its deepest point in the least. */
function leastDeep(thing: THREE.Object3D, shape: THREE.BufferGeometry, from: number, to: number, clear: number) {
  let best = from, depth = Infinity;
  for (let i = 0; i <= 16; i++) {
    const angle = from + (to - from) * i / 16, deep = deepAt(angle, thing, shape, clear);
    if (deep < depth - 0.01) { depth = deep; best = angle; }
  }
  return best;
}
/** Tips something up around where it is held, just as far as it needs to stay above the ground. grip: how far below its middle the hand is. much: 0 to 1. level: how high the body is, if that isn't where it stands now. ease: how much of the way there it goes at once. */
function clears(up: THREE.Object3D, thing: THREE.Object3D, shape: THREE.BufferGeometry, grip: number, much: number, high: number = CLEAR.high, level?: number, ease = 1, /** Which of the times in one picture that the same thing is tipped. */ turn = 0) {
  if (much <= 0) return;
  up.updateMatrix();
  const e = up.matrix.elements; skyward.set(e[1]!, e[5]!, e[9]!);
  const shaft = axle.set(0, 1, 0).applyQuaternion(thing.quaternion); pivot.copy(shaft).multiplyScalar(-grip);
  const least = high - (across.copy(thing.position).add(pivot).dot(skyward) + (level ?? e[13]!));
  let before = tipped.get(thing); if (!before) tipped.set(thing, before = []);
  const known = before[turn], was = known && passing.now - known.at < 0.25 ? known : before[turn] = { by: new THREE.Vector3(NaN), at: 0 };
  // Something that stands straight up or down has no side to tip to.
  axle.cross(skyward); const flat = axle.length(), sided = flat >= 0.05; let now = 0, soon = 1; if (sided) axle.divideScalar(flat); goal.set(0, 0, 0);
  if (sided) {
  // Turning one end up takes the other one down. So one end says how far it has to turn at least, and the other how far it may.
  let needs = -Infinity, may = Infinity;
  for (const p of outerOf(shape)) {
    reaches.copy(p).applyQuaternion(thing.quaternion).sub(pivot);
    const high = reaches.dot(skyward), side = across.crossVectors(axle, reaches).dot(skyward), long = Math.hypot(high, side); if (long < 1) continue;
    const free = Math.acos(Math.max(-1, Math.min(0.6, least / long))) - Math.atan2(Math.abs(side), high);
    if (side > 0) needs = Math.max(needs, -free); else may = Math.min(may, free);
  }
  now = needs > may ? leastDeep(thing, shape, may, needs, least) : Math.max(needs, Math.min(may, 0));
  goal.copy(axle).multiplyScalar(Math.max(-CLEAR.most, Math.min(CLEAR.most, now)) * much * Math.min(1, (flat - 0.05) / 0.15));
  // The deeper it would be, the sooner it comes up.
  if (ease < 1 && !Number.isNaN(was.by.x)) soon = 1 - (1 - ease) ** (1 + deepAt(was.by.dot(axle), thing, shape, least) * much / 6);
  } else if (ease < 1) soon = ease;
  if (passing.alone || Number.isNaN(was.by.x)) was.by.copy(goal);
  else { goal.sub(was.by).multiplyScalar(soon); const far = goal.length(), most = TIPS_BY * Math.max(passing.took, 1e-4); if (far > most) goal.multiplyScalar(most / far); was.by.add(goal); }
  was.at = passing.now;
  const angle = was.by.length(); if (angle < 1e-4) return;
  tips.setFromAxisAngle(goal.copy(was.by).divideScalar(angle), angle);
  thing.position.add(pivot); thing.quaternion.premultiply(tips); thing.position.sub(pivot.applyQuaternion(tips));
}
const AHEAD = new THREE.Vector3(0, 0, 1), SIDEWAYS = new THREE.Vector3(1, 0, 0), UPRIGHT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
const angles = new THREE.Euler(), drawsBy = new THREE.Quaternion(), aim = new THREE.Quaternion(), fold = new THREE.Quaternion(), rest = new THREE.Quaternion(), away = new THREE.Vector3();
/** The arm that holds something, inside a body turned by `body`. The arm always starts at the shoulder. The held thing stands along its own y. */
function reach({ yaw, elev, wrist, roll, far, straight = 0, hands, slide = 0 }: Blade, body: THREE.Quaternion, arm: THREE.Object3D, thing: THREE.Object3D) {
  aim.setFromEuler(angles.set(-(hands?.elev ?? elev), hands?.yaw ?? yaw, 0, 'YXZ')).premultiply(fold.copy(body).invert());
  arm.scale.set(1.08, far, 1.08);
  away.set(-0.4 * 1.08, -8.4 * far, 3.4 * 1.08);
  arm.quaternion.copy(aim).multiply(rest.setFromUnitVectors(fold3.copy(away).normalize(), AHEAD));
  // A blade in line with the arm is held a little nearer the end of its grip, or its knob would be inside the sleeve.
  const turn = () => aim.setFromEuler(angles.set(-elev, yaw * (1 - straight), 0, 'YXZ')).premultiply(fold.copy(body).invert());
  if (hands) turn();
  thing.position.copy(away).applyQuaternion(arm.quaternion).addScaledVector(fold3.copy(AHEAD).applyQuaternion(aim), 1.4 * Math.max(0, Math.cos(wrist))).add(arm.position);
  if (straight) turn();
  thing.quaternion.copy(aim).multiply(fold.setFromEuler(angles.set(-wrist, 0, roll, 'XYZ'))).multiply(UPRIGHT);
  if (slide) thing.position.addScaledVector(fold3.set(0, 1, 0).applyQuaternion(thing.quaternion), slide / SIZE);
}
/** The other hand's blade is that of the first one in a mirror: everything is worked out on the sword's side and then turned over. */
const mirrorArm = new THREE.Object3D(), mirrorThing = new THREE.Object3D(), mirrorBody = new THREE.Quaternion();
const flipped = (q: THREE.Quaternion) => q.set(q.x, -q.y, -q.z, q.w);
type Other = NonNullable<Blade['other']>;
const inMirror = ({ yaw, elev, roll, far, hands }: Other): Blade => ({ yaw: -yaw, elev, wrist: 0, roll: -roll, far, hands: { yaw: -hands.yaw, elev: hands.elev } });
/** Where each weapon on its way was turned to in the picture before. */
const sides = new WeakMap<object, THREE.Quaternion>();
/** Turns `to` back toward `from` for as much as is missing of `much`. It keeps to the way around that it began with: where it should go moves meanwhile, and the shorter way would change sides in the middle, which looks like a jump. */
function turnedOn(to: THREE.Quaternion, from: THREE.Quaternion, much: number, who: object) {
  let was = sides.get(who); if (!was) sides.set(who, was = from.clone());
  const near = much < 0.05 ? from : was; if (to.dot(near) < 0) to.set(-to.x, -to.y, -to.z, -to.w);
  was.copy(to);
  const all = Math.acos(Math.max(-1, Math.min(1, to.dot(from)))), sin = Math.sin(all), a = sin < 1e-3 ? 1 - much : Math.sin((1 - much) * all) / sin, b = sin < 1e-3 ? much : Math.sin(much * all) / sin;
  to.set(from.x * a + to.x * b, from.y * a + to.y * b, from.z * a + to.z * b, from.w * a + to.w * b).normalize();
}
/** Reaches with the other arm for a point beside the body. much: how far it has got there, from 0 to 1. */
function holdOn(arm: THREE.Object3D, to: THREE.Vector3, much: number, folds: number, most = 1.75) {
  arm.position.lerp(bent(fold3.set(-SHOULDER[0], SHOULDER[1], SHOULDER[2]), folds), much); to.sub(arm.position);
  const long = Math.min(most, Math.max(0.7, to.length() / 9.1));
  arm.scale.lerp(fold3.set(1.08, long, 1.08), much);
  arm.quaternion.slerp(aim.setFromUnitVectors(fold3.set(0.43, -8.4 * long, 3.67).normalize(), to.normalize()), much);
}
/** Where an arm begins once it reaches across the body: how far from the middle, in the figure's own units. much: 1 for all of it. */
const SHOULDERS = { near: 3, much: 1 };
/** An arm begins at the edge of the robe. When it reaches over to the other side, its round end would stick out behind it, as if it had come off. So it begins further in there, on the side that it goes to. The hand stays where it is. side: 1 for the left arm, -1 for the right. */
function shouldered(arm: THREE.Object3D, side: 1 | -1, much: number, folds: number) {
  handAt.set(side * 0.43, -8.4 * arm.scale.y, 3.67).applyQuaternion(arm.quaternion).add(arm.position);
  const to = away.copy(handAt).sub(arm.position), flat = Math.hypot(to.x, to.z, 5) /* a hand close to the body has no side yet */, k = smooth((0.35 - side * to.x / flat) / 1.1) * smooth((flat / Math.hypot(to.x, to.y, to.z, 5) - 0.25) / 0.6) * much * SHOULDERS.much;
  if (k < 0.001) return;
  arm.position.lerp(bent(fold3.set(to.x / flat * SHOULDERS.near, SHOULDER[1] - 0.6, to.z / flat * SHOULDERS.near), folds), k);
  const way = to.copy(handAt).sub(arm.position), long = Math.max(0.6, way.length() / 9.17);
  arm.quaternion.setFromUnitVectors(fold3.set(side * 0.43, -8.4 * long, 3.67).normalize(), way.normalize()); arm.scale.y = long;
}
/** How the Silver Spear is held between two stabs, in the figure's own units and seen from its body, so that it turns along. The spear lies through both hands: one hangs down beside the pocket, and the other is ahead of the belly, with its elbow at the ribs and the forearm level. */
const ACROSS = tuned('edelweiss_spear', 'Between stabs', { side: 9.5, low: 11.5, ahead: 3, over: 3.5, high: 14, out: 11, elbow: 9.4, ribs: 13.2 }, {
  side: ['Right hand to the side', 5, 14], low: ['Right hand high', 7, 18], ahead: ['Right hand ahead', -4, 10], over: ['Left hand to the side', -4, 10], high: ['Left hand high', 9, 20], out: ['Left hand ahead', 7, 17], elbow: ['Left elbow to the side', 6, 13], ribs: ['Left elbow high', 9, 18],
}), pocket = new THREE.Vector3(), belly = new THREE.Vector3(), lies = new THREE.Vector3();
/** Lays it there, and the arm that carries it hangs down to its hand. */
function layAcross(thing: THREE.Object3D, arm: THREE.Object3D, much: number, folds: number) {
  bent(pocket.set(-ACROSS.side, ACROSS.low, ACROSS.ahead), folds); bent(belly.set(ACROSS.over, ACROSS.high, ACROSS.out), folds);
  lies.set(0, 1, 0).applyQuaternion(thing.quaternion);
  thing.quaternion.slerp(aim.setFromUnitVectors(lies, away.copy(belly).sub(pocket).normalize()).multiply(thing.quaternion), much);
  thing.position.lerp(pocket, much);
  const to = away.copy(thing.position).sub(arm.position), long = Math.min(1.7, Math.max(0.7, to.length() / 9.17));
  arm.scale.lerp(fold3.set(1.08, long, 1.08), much);
  arm.quaternion.slerp(aim.setFromUnitVectors(fold3.set(-0.43, -8.4 * long, 3.67).normalize(), to.normalize()), much);
}
/** The left arm goes around the chest to a hand on the other side, and not through it: the shoulder a little further in, and the elbow outside of the robe, ahead of them. The sleeve bends there. */
const AROUND = { shoulder: 4.6, out: 9, low: 2 };
function around(arm: THREE.Object3D, sleeve: Sleeve, much: number, folds: number) {
  handAt.set(0.43, -8.4 * arm.scale.y, 3.67).applyQuaternion(arm.quaternion).add(arm.position);
  // The middle between shoulder and hand, moved out of the body.
  const x = (AROUND.shoulder + handAt.x) / 2, z = Math.max((2 + handAt.z) / 2, 0) + 3, far = Math.hypot(x, z), out = Math.max(AROUND.out, far) / far;
  const from = shoulderAt.copy(arm.position).lerp(bent(fold3.set(AROUND.shoulder, SHOULDER[1] - 0.5, 2.5), folds), much);
  sleeve.curve(from, elbowAt.copy(from).lerp(handAt, 0.45).lerp(fold3.set(x * out, (from.y + handAt.y) / 2 - AROUND.low, z * out), much), handAt);
}
/** An open chest: how much wider it gets, and how far the shoulders go apart and the drawing one back. */
const OPENS = { chest: 0.16, deep: 0.05, shoulders: 0.2, back: 2.6 } as const;
/** How the arm that draws a bow bends: from the hand to the elbow, in the figure's own units, and how long the upper arm may be. */
const ELBOW = { long: 8.2, upper: [4.5, 14] } as const, pole = new THREE.Vector3(), EASY = [0, 0.55] as const, pullsBack = new THREE.Vector3(), upward = new THREE.Vector3(), elbowAt = new THREE.Vector3(), shoulderAt = new THREE.Vector3(), handAt = new THREE.Vector3();
/** Which way an elbow points, seen from the body, and when that was, in seconds. */
interface Bends { way: THREE.Vector3; at: number }
const bending = new WeakMap<THREE.Object3D, Bends>();
/** Moves an elbow to where both halves of the arm reach it: the upper arm only gets so long, and then the elbow folds instead, toward the same side. */
function meet(shoulder: THREE.Vector3, hand: THREE.Vector3, elbow: THREE.Vector3, bends: Bends, time: number) {
  const axis = away.copy(hand).sub(shoulder), d = Math.max(0.01, axis.length()), wish = pole.copy(elbow).sub(shoulder);
  let upper = Math.min(ELBOW.upper[1], Math.max(ELBOW.upper[0], wish.length())), fore = elbow.distanceTo(hand);
  const reach = d / (upper + fore); if (reach > 1) { upper *= reach; fore *= reach; }
  if (upper > d + fore) fore = upper - d; else if (fore > d + upper) fore = d + upper;
  axis.divideScalar(d);
  const along = (upper * upper - fore * fore + d * d) / (2 * d), aside = Math.sqrt(Math.max(0, upper * upper - along * along));
  wish.addScaledVector(axis, -wish.dot(axis)); if (wish.lengthSq() < 0.01) wish.set(0, -1, 0); wish.normalize();
  // When the arm is nearly straight or folded, a tiny move of the hand turns the elbow far around. It goes there softly.
  const gone = time - bends.at; bends.at = time;
  if (gone >= 0 && gone < 0.15) { wish.lerp(bends.way, Math.exp(-gone / 0.03)); wish.addScaledVector(axis, -wish.dot(axis)); if (wish.lengthSq() < 0.01) wish.set(0, -1, 0); wish.normalize(); }
  bends.way.copy(wish);
  elbow.copy(shoulder).addScaledVector(axis, along).addScaledVector(wish, aside);
}
/** Draws a bow with one whole arm: the hand is at `to`, and the elbow behind it in line with the arrow, or ahead of it on the way back. `back` points from the target to the archer. much: how much of the way it has gone there from where the arm hangs. */
function drawWith(arm: THREE.Object3D, sleeve: Sleeve, to: THREE.Vector3, back: THREE.Vector3, up: THREE.Vector3, [ahead, high, behind = 0]: readonly [ahead: number, high: number, behind?: number], much: number, folds: number, open: number, time: number) {
  let bends = bending.get(arm); if (!bends) bending.set(arm, bends = { way: new THREE.Vector3(), at: -1 });
  handAt.set(...FIST).multiply(arm.scale).applyQuaternion(arm.quaternion).add(arm.position).lerp(to, much); comesFrom(arm, handAt, true);
  const shoulder = shoulderAt.copy(arm.position).lerp(bent(fold3.set(-SHOULDER[0] * (1 + OPENS.shoulders * open), SHOULDER[1], SHOULDER[2] - OPENS.back * open), folds), much);
  // Low it hangs under the hand, and high it is a little above the arrow.
  elbowAt.copy(back).addScaledVector(up, -0.75 + 1.02 * high).normalize().multiplyScalar(ELBOW.long).addScaledVector(back, ahead / SIZE).add(handAt); elbowAt.z -= behind * ELBOW.long;
  meet(shoulder, handAt, elbowAt, bends, time);
  elbowAt.lerp(fold3.copy(shoulder).add(handAt).multiplyScalar(0.5), 1 - much);
  sleeve.curve(shoulder, elbowAt, handAt);
}
/** An outfit has its shade painted into it (outfits/shade.ts), and a sleeve is darkest where it goes into the coat. An elbow is out in the light, so there the sleeve gets the color of its brightest part. */
function inLight(whole: THREE.BufferGeometry): THREE.BufferGeometry {
  const own = whole.clone(), at = own.getAttribute('position'), c = own.getAttribute('color'), hue = new THREE.Vector3(), v = new THREE.Vector3(), best = new THREE.Vector3(), cloth: number[] = [];
  for (let i = 0; i < at.count; i++) if (at.getY(i) > 0) hue.add(v.fromBufferAttribute(c, i));
  hue.normalize();
  for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(c, i); if (at.getY(i) < -7 || v.clone().normalize().distanceTo(hue) > 0.14) continue; cloth.push(i); if (v.lengthSq() > best.lengthSq()) best.copy(v); }
  for (const i of cloth) { v.fromBufferAttribute(c, i).lerp(best, 0.85); c.setXYZ(i, v.x, v.y, v.z); }
  return own;
}
/** What is wide goes between the back and the hand in one curve, up and around the shoulder. The hand takes it by its upper end, the nearest part of it, and slides to the grip on the way. `clear` keeps it off the hood meanwhile. */
const OVER = { up: [-14, 5, -10], out: [-16, 3, 2], clear: 12, from: 13 } as const, ends = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
function overShoulder(thing: THREE.Object3D, worn: { at: THREE.Vector3; turn: THREE.Quaternion }, arm: THREE.Object3D, calm: THREE.Quaternion, drawn: number) {
  const t = drawn * drawn * (3 - 2 * drawn), u = 1 - t, [a, b, c, d] = ends;
  a.copy(worn.at); d.copy(thing.position); b.set(...OVER.up).add(a); c.set(...OVER.out).add(d);
  thing.position.copy(a).multiplyScalar(u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t);
  thing.position.z += OVER.clear * Math.sin(Math.PI * t);
  thing.quaternion.slerpQuaternions(worn.turn, fold.copy(thing.quaternion), t);
  const to = away.set(0, OVER.from * u, 0).applyQuaternion(thing.quaternion).add(thing.position).sub(arm.position), long = Math.min(1.75, Math.max(0.8, to.length() / 9.1));
  aim.setFromUnitVectors(fold3.set(-0.43, -8.4 * long, 3.67).normalize(), to.normalize());
  const much = clamp(drawn * 3.5), firm = much * much * (3 - 2 * much);
  arm.scale.lerp(fold3.set(1.08, long, 1.08), firm); arm.quaternion.copy(calm).slerp(aim, firm);
}
/** The Wooden Bow's string, in tiles from the hand: how far up and down it is tied, how far behind the hand it rests, and how far it is drawn. */
export const STRING = { up: 0.58, back: 0.17, pull: 0.32, wide: 0.011 };
/** How far from the hand each bow's string is tied, up and down. */
const TIED = (item: string): readonly [up: number, low: number] => (item === 'emberwood_greatbow' ? [GREATBOW.up, GREATBOW.low] : [STRING.up, STRING.up]);
/** The quiver hangs over the bow, with its mouth at the other shoulder, where the hand that draws takes its arrows. */
const QUIVER = { at: new THREE.Vector3(1.4, 14.6, -12.8), turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0, -0.45, 'XYZ')), size: 0.86 };
/** The slant of whatever is as long as a sword: its grip behind the shoulder of the sword arm, beside the hood and not in it. */
const SWORD = [0.877, -0.477, -0.048] as const, BIG = [1, -0.25, 0.05] as const;
/**
 * How each weapon lies on the back. It rests on the robe or the scarf with whatever part of it stands out the most, and so
 * the thicker it is, the further back its middle is. All the depths were measured on the shapes themselves, so that each one sinks
 * into the cloth by 0.3 of the figure's 42 units: less, and it seems to float behind them, more, and it shows through the robe as they walk.
 */
const LIES: Partial<Record<ItemId, Lies>> = {
  thorn_sword: slung([-14, 27, -8.3], SWORD), moonsliver: slung([-14, 27, -8.3], SWORD), harvest_sickle: slung([-14, 27, -7.9], SWORD),
  // Two short ones cross over the lower back, with both grips out to the sides. This is the first, and the other is its mirror picture.
  nightglass_daggers: slung([-10.5, 9.5, -8.6], [0.93, 0.36, 0]),
  acorn_maul: slung([-14, 27, -11.4], SWORD), bellringer: slung([-14, 27, -12.6], SWORD), bloom_staff: slung([-14, 27, -7.7], SWORD), cloud_staff: slung([-14, 27, -8.2], SWORD), moonwood_lantern: slung([-14, 27, -8.2], SWORD),
  // Longer ones lie flatter, so that their point stays off the ground.
  greatsword: slung([-20, 27, -10.7], BIG, -0.25), frostfang: slung([-20, 27, -9.3], BIG, -0.25), nightglass_halberd: slung([-20, 27, -9.3], BIG, -0.25),
  // Held at the middle. The Silver Staff and Ram's bow are longer than people are high.
  edelweiss_spear: slanted([3, 17, -9.1], 0, 0, -0.65), storm_staff: slanted([10, 24, -8.8], 0, 0, -1.1),
  // Bows are flat against the back, their upper end over the shoulder of the hand that takes them, and the string toward the neck.
  willow_bow: slanted([-1.5, 18.2, -9.2], 0.12, 0, 0.68, Math.PI), ramhorn_bow: slanted([-6.8, 22, -8], 0.12, 0, 0.95, Math.PI),
  emberwood_greatbow: slanted([-8.5, 21.5, -8.6], 0.12, 0, 0.95, Math.PI),
  // Its upper side is outward, and the limbs are below, away from the hood.
  emberwood_crossbow: slanted([-6, 21.5, -9.4], 0, Math.PI, 2.45),
  // Shields have their face outward, and lean on the back so that their upper edge stays off the hood.
  acorn_shield: slanted([0, 17.6, -6.4], -0.02, Math.PI, 0), silver_shield: slanted([0, 17.6, -9.1], -0.07, Math.PI, 0), nightglass_shield: slanted([0, 17.6, -9.1], -0.07, Math.PI, 0),
};
/** The Mushroom Sage and the Moonmoth have no scarf, so a weapon lies this much closer on them. */
const BARE = 1.2, closer = new Map<Lies, Lies>();
function wornAt(item: ItemId, wears = ''): Lies {
  const lies = LIES[item] ?? LIES[kinOf(item) as ItemId] ?? LIES.thorn_sword!;
  if (!/^(mushroom_sage|moonmoth)/.test(wears)) return lies;
  let near = closer.get(lies);
  if (!near) closer.set(lies, near = { at: lies.at.clone().setZ(lies.at.z + BARE), turn: lies.turn });
  return near;
}
/** Where someone's string is held and where an arrow on it crosses the bow, from where they stand, as they were last drawn. */
export const nocks = new Map<number, { nock: THREE.Vector3; grip: THREE.Vector3 }>();
/** Where the heart of someone's Wooden Staff is, from where they stand on the ground, as they were last drawn. Only while it is in their hand. */
export const blossoms = new Map<number, THREE.Vector3>();
/** Everyone's weapon while it is out: the very thing that is drawn in their hand. Its own y runs along the weapon from the hand, `1 / SIZE` to a tile. Whatever sticks to a weapon follows `joint`, whose place is worked out after everyone is posed. */
export const wielded = new Map<number, { item: ItemId; joint: THREE.Object3D; shape: THREE.BufferGeometry; /** From 0 on the back to 1 in the hand. */ drawn: number }>();
/** Where the hand holds what may be thrown out of it, in the world: the place of the weapon in the last picture, also while that is on its way. */
export const inHands = new Map<number, THREE.Matrix4>();
/** Where a weapon is in the world while it flies, in place of the hand. */
export const flying = new Map<number, THREE.Matrix4>();
/** The same for as long as it is to be seen, also on their back. */
export const carriedOn = new Map<number, { joint: THREE.Object3D; shape: THREE.BufferGeometry }>();
const tie = new THREE.Vector3(), mid = new THREE.Vector3(), pulls = new THREE.Vector3();
/** How far the ends of a bow come back and together when it is fully drawn, in tiles. */
const LIMBS = { back: 0.12, in: 0.055 };
/** A bow's own shape, which bends, and how it is at rest. */
interface Limbs { shape: THREE.BufferGeometry; rest: Float32Array; now: number; tied: readonly [up: number, low: number] }
function flex({ shape, rest, now, tied }: Limbs, much: number) { // much: how far it is drawn, times how far it gives
  if (Math.abs(much - now) < 1e-3) return false;
  const at = shape.getAttribute('position') as THREE.BufferAttribute, to = at.array as Float32Array;
  // The further from the grip, the more it gives.
  for (let i = 0; i < to.length; i += 3) { const y = rest[i + 1]!, k = (y * SIZE / tied[y > 0 ? 0 : 1]) ** 2 * much / SIZE; to[i] = rest[i]! - k * LIMBS.back; to[i + 1] = y - Math.sign(y) * k * LIMBS.in; }
  at.needsUpdate = true;
  return true;
}
const TIPS = new THREE.Vector3(0, 0, 1);
/** Draws the string from both ends of the bow to where it is held, and bends the bow as far.*/
function bend(string: readonly THREE.Mesh[], limbs: Limbs | null, pull: number, bends = 1, reaches = 1) {
  const far = pull * bends; if (limbs && flex(limbs, far)) limbs.now = far;
  mid.set(-(STRING.back + STRING.pull * reaches * Math.max(0, pull)) + STRING.back * 2 * Math.max(0, -pull), 0, 0).divideScalar(SIZE);
  const tied = limbs?.tied ?? [STRING.up, STRING.up];
  string.forEach((half, i) => {
    tie.set(-STRING.back - LIMBS.back * far, (i ? -1 : 1) * (tied[i ? 1 : 0]! - LIMBS.in * far), 0).divideScalar(SIZE);
    half.position.copy(tie).add(mid).multiplyScalar(0.5); pulls.copy(tie).sub(mid);
    half.scale.set(STRING.wide / SIZE, pulls.length(), STRING.wide / SIZE); half.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, pulls.normalize());
  });
  return mid;
}
/** How wide the robe is around the middle of the figure: `x` at its feet, less by `less` for each unit up, `deep` as far to the front and back as to the sides, and `behind` the middle. gap: how far a drawn bow stays off it. most: how far it goes for that. there, back: about how many seconds it takes to go there and to come back. Between two shots it hardly does, or bow, hand and elbow would shake with every draw. */
const ROBE = { x: 12.1, less: 0.275, deep: 0.88, behind: 1.2, gap: 2.8, most: 9, there: 0.02, back: 0.6 } as const;
const spot = new THREE.Vector3(), pushed = new THREE.Vector3();
/** The corners of the lower half of a bow, three numbers each. */
let lower = new Float64Array(0);
/** How far a drawn bow has to go toward its target to stay out of the robe. */
function offRobe(joint: THREE.Object3D, shape: THREE.BufferGeometry, way: THREE.Vector3): number {
  const at = shape.getAttribute('position'); let n = 0;
  // Where they are is worked out once, since each of them is asked about up to ten times.
  if (lower.length < at.count) lower = new Float64Array(at.count);
  for (let i = 0; i < at.count; i += 5) {
    if (at.getY(i) * joint.scale.y > -3) continue;
    spot.fromBufferAttribute(at, i).multiply(joint.scale).applyQuaternion(joint.quaternion).add(joint.position);
    lower[n++] = spot.x; lower[n++] = spot.y; lower[n++] = spot.z;
  }
  const free = (much: number) => {
    const wx = way.x * much, wy = way.y * much, wz = way.z * much;
    for (let i = 0; i < n; i += 3) {
      const wide = ROBE.x - ROBE.less * (lower[i + 1]! + wy) + ROBE.gap, x = lower[i]! + wx, z = (lower[i + 2]! + wz + ROBE.behind) / ROBE.deep;
      if (wide > 0 && x * x + z * z < wide * wide) return false;
    }
    return true;
  };
  if (free(0)) return 0;
  let no = 0, yes: number = ROBE.most; for (let i = 0; i < 9; i++) { const half = (no + yes) / 2; if (free(half)) yes = half; else no = half; }
  return yes;
}
/** From this angle on an arrow is on its way up into the sky, and the bow is tipped back with it, all the way after `over` more. Then it `leans` away from the face too. */
const SKY = { from: 0.35, over: 0.25, leans: 0.5 } as const;
/** From how far on the body leans in a dash, in radians, and how much further until the bow only goes along with it. */
const DIVES = { from: 0.2, over: 0.3 } as const;
/** How high the lower end of a bow stays, and how far it goes up for that, in the figure's own units. */
const LIFTS = { high: 0.2, most: 6 } as const;
const tilted = new THREE.Quaternion(), plumb = new THREE.Vector3(), flat = new THREE.Vector3(), beside = new THREE.Vector3(), stands = new THREE.Matrix4();
/** A bow in the hands stands upright in the world, however the body leans, and points where it did before. Only for a shot into the sky it tips back with the arrow. steps: what walking adds to the body afterward. kicks: how far its top is tipped forward after a shot. In a dash it goes along with the body, or its lower end would be deep in the ground. Gives back how much of a shot into the sky it is, from 0 to 1. */
function standsUp(joint: THREE.Object3D, up: THREE.Object3D, steps: Held['steps'], kicks: number): number {
  const dives = smooth(clamp((2 * Math.acos(Math.min(1, Math.abs(steps.turn.w))) - DIVES.from) / DIVES.over));
  fold.copy(up.quaternion).multiply(aim.copy(steps.turn).slerp(tilted.identity(), dives)).invert();
  plumb.set(0, 1, 0).applyQuaternion(fold).divide(up.scale).divide(steps.give).normalize();
  flat.set(1, 0, 0).applyQuaternion(joint.quaternion.multiply(aim.setFromAxisAngle(TIPS, kicks)));
  const rises = Math.asin(Math.max(-1, Math.min(1, flat.dot(plumb)))), sky = smooth(clamp((rises - SKY.from) / SKY.over)), e = rises * sky;
  flat.addScaledVector(plumb, -flat.dot(plumb)).normalize();
  // First flat on the ground, then up again as far as it goes.
  spot.copy(flat).multiplyScalar(Math.cos(e)).addScaledVector(plumb, Math.sin(e)); plumb.multiplyScalar(Math.cos(e)).addScaledVector(flat, -Math.sin(e));
  joint.quaternion.setFromRotationMatrix(stands.makeBasis(spot, plumb, beside.crossVectors(spot, plumb))).multiply(aim.setFromAxisAngle(TIPS, -kicks));
  return sky;
}
/** How far a bow in the hands has to go up to keep its lower end out of the ground. */
function liftOf(joint: THREE.Object3D, shape: THREE.BufferGeometry, up: THREE.Object3D, { turn, give, high }: Held['steps']): number {
  const at = shape.getAttribute('position'); let low = Infinity;
  fold.copy(up.quaternion).multiply(turn);
  for (let i = 0; i < at.count; i += 3) if (at.getY(i) < 0) low = Math.min(low, spot.fromBufferAttribute(at, i).multiply(joint.scale).applyQuaternion(joint.quaternion).add(joint.position).multiply(up.scale).multiply(give).applyQuaternion(fold).y);
  return Math.min(LIFTS.most, Math.max(0, LIFTS.high - low - up.position.y - high));
}
/** How big an item is in the hand, next to one that lies in the world. */
const IN_HAND = 0.78;
/** The rim of a pail that two hands hold, in the figure's own units: how far under its handle it is, and how far each hand is from the middle. */
const RIM = { under: 7.3, wide: 6.6 }, fromUp = new THREE.Matrix4();
/** An item leans forward in the hand, and the wrist takes up part of what the arm turns. */
const LEAN = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.55, 0, -0.18)), WRIST = 0.6;
const calmArm = new THREE.Quaternion(), fold3 = new THREE.Vector3(), body = new THREE.Object3D(), arm = new THREE.Object3D(), sword = new THREE.Object3D();
body.add(sword);
/** Pressed together it gets wider, and stretched it gets thinner. */
const given = (scale: THREE.Vector3, give: number) => { const wide = 1 / Math.sqrt(1 - give); return scale.set(wide, 1 - give, wide); };
/** Where a point on someone's blade is, `along` tiles from the hand and `side` tiles beside it, for a pose. For the streak behind it. */
export function onBlade(at: { x: number; z: number; facing?: number }, pose: Pose, along: number, out: THREE.Vector3, side = 0, /** On the blade of the other hand. */ second = false): THREE.Vector3 {
  // Between fights a pose has no turn of its own, and they look where they walk.
  const { turn = at.facing ?? 0, twist = 0, lean = 0, drop = 0, bend: folds = 0, hop = 0, blade = CARRY, more } = pose;
  const other = second ? blade.other : undefined, m = other ? -1 : 1;
  body.position.set((more?.x ?? 0) * m, hop - drop, more?.z ?? 0); body.rotation.set(lean, twist * m, (more?.side ?? 0) * m); given(body.scale, more?.give ?? 0); bent(arm.position.set(...SHOULDER), folds);
  reach(other ? inMirror(other) : blade, body.quaternion, arm, sword);
  body.updateMatrixWorld(true);
  out.set(side / SIZE, along / SIZE, 0).applyMatrix4(sword.matrixWorld).multiplyScalar(SIZE); out.x *= m; out.applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
  out.x += at.x; out.z += at.z;
  return out;
}

/** How both feet of someone stand who swings a tool: the one on the other side from it ahead, as far apart as this, in the figure's own units. lifts: how high each comes up as it is set down there. */
const PLANTED = { wide: 3.6, ahead: 1.8, lifts: 1.2 };
/** Leaves the feet where they are on the ground while the body turns to `turn` over them. One is set down after the other. */
function plant({ up, parts }: { up: THREE.Object3D; parts: Record<Part, THREE.Group> }, { turn: points, much, steps, x, z }: NonNullable<Pose['planted']>, turn: number, stands: number) {
  const off = Math.atan2(Math.sin(points - turn), Math.cos(points - turn)), c = Math.cos(off), s = Math.sin(off);
  [parts.left, parts.right].forEach((foot, i) => {
    const k = smooth(clamp(much * 1.6 - (i ? 0 : 0.6))) * stands, side = i ? 1 : -1, fx = side * PLANTED.wide, fz = side * PLANTED.ahead;
    foot.position.x += (fx * c + fz * s - foot.position.x) * k; foot.position.z += (fz * c - fx * s - foot.position.z) * k; foot.position.y += ((Math.sin(Math.PI * k) + Math.sin(Math.PI * clamp(steps * 2 - (i ? 0 : 1)))) * PLANTED.lifts - foot.position.y) * k;
    foot.rotation.y += (off - foot.rotation.y) * k; foot.rotation.x *= 1 - k;
  });
  const cos = Math.cos(turn), sin = Math.sin(turn);
  up.position.x += (x * cos - z * sin) / SIZE; up.position.z += (x * sin + z * cos) / SIZE;
}

const low = new THREE.Vector3();
/** A pose with its weapon held so high that neither its point nor its other end goes into the ground, however far the body leans. from, to: those two ends, in tiles from the hand. The arm lifts it, so it keeps pointing the same way, and only if that isn't enough does the weapon itself tip up. */
export function offGround(pose: Pose, from: number, to: number, high = 0.17): Pose {
  if (!pose.blade) return pose;
  let blade = pose.blade;
  const under = () => { const next = { ...pose, blade }; return high - Math.min(onBlade({ x: 0, z: 0 }, next, to, low).y, onBlade({ x: 0, z: 0 }, next, from, low).y); };
  for (let i = 0; i < 6; i++) {
    const more = under(); if (more < 0.003) return i ? { ...pose, blade } : pose;
    const { yaw, elev } = blade.hands ?? blade, arm = 8.4 * blade.far * SIZE;
    blade = { ...blade, hands: { yaw, elev: Math.asin(Math.min(0.95, Math.sin(elev) + more / arm)) } };
  }
  // The whole body comes up by what is left.
  return { ...pose, blade, hop: (pose.hop ?? 0) + Math.max(0, under()) / SIZE };
}

const fist = new THREE.Vector3(), fistTurn = new THREE.Euler();
/** Where the free hand is in a pose. */
export function freeFist(at: { x: number; z: number; facing: number }, pose: Pose | null): { x: number; y: number; z: number } {
  const { turn = at.facing, twist = 0, lean = 0, drop = 0, arms } = pose ?? {}, { up, out } = arms?.[1] ?? { up: 0, out: 0 }, far = Math.max(0, out), back = Math.max(0, -out);
  fist.set(...FIST).multiply(away.set(1 + far * 0.2, 1 + far * 0.4, 1 + far * 0.2)).applyEuler(fistTurn.set(-(1.75 - far * 0.25) * (1 - back * 1.1) * up, -0.35 * up * (1 - far) - twist * Math.min(1, far), 0, 'YXZ'));
  fist.add(away.set(7 - up * 1.4, 21, 1.5 - up * 0.7)).applyEuler(fistTurn.set(lean, twist, 0, 'XYZ')); fist.y -= drop;
  fist.multiplyScalar(SIZE).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
  return { x: fist.x + at.x, y: fist.y, z: fist.z + at.z };
}

/** The outfit that someone is drawn in. Until it is ready they are in their own clothes. */
const shownIn = ({ wears, picking }: Person) => (wears && !picking && isReady(wears) ? wears : null);
const wearsOf = (person: Person) => { const id = shownIn(person); return id ? `${id} ${person.outfit?.skin ?? ''}` : ''; };

/** Where that is on the screen, in points. */
interface Box { left: number; right: number; top: number; bottom: number }
/** Where that is on the screen, in points. */
function screenOf({ at, half, low, high }: Clear, camera: THREE.Camera, width: number, height: number): Box {
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), y = at.y + heightAt(at.x, at.z);
  const corner = (side: number, rise: number) => { const p = new THREE.Vector3(at.x, y, at.z).addScaledVector(right, side * half).addScaledVector(up, rise).project(camera); return { x: (p.x + 1) / 2 * width, y: (1 - p.y) / 2 * height }; };
  const from = corner(-1, high), to = corner(1, low);
  return { left: from.x, right: to.x, top: from.y, bottom: to.y };
}
/** Whether a name whose lower middle is there would reach into it. Its size is only guessed, because asking the page for it in every picture is slow. */
const inTheWay = ({ left, right, top, bottom }: Box, x: number, y: number, half: number) => x + half > left && x - half < right && y > top && y - 38 < bottom;

/** Sees nobody, so their clothes hang still. */
const ASIDE = new THREE.OrthographicCamera(1e3, 1002, 1, -1); ASIDE.rotation.y = Math.PI / 4; ASIDE.updateMatrixWorld();
/** Hooded explorers with a name above. */
/** For scripts/shakes.mjs: where the parts of your own figure are in each picture, in its own units and seen from the ground under it. Nothing is written down until `on`. */
export const PARTS_SEEN: { on: boolean; seen: { seconds: number; /** How far they are in a blow, in milliseconds. */ blow?: number; at: Record<string, number[]> }[] } = { on: false, seen: [] };
/** Cream with a dark edge, so that it shows on grass, honey and a red warning alike. */
function feetRing(): THREE.Group {
  const all = new THREE.Group(); all.visible = false;
  for (const [i, [from, to, color]] of ([[0.42, 0.56, INK], [0.445, 0.535, 0xfff3c0]] as const).entries()) { const m = new THREE.Mesh(new THREE.RingGeometry(from, to, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: i ? 1 : 0.8, ...ON_GROUND })); m.renderOrder = i - 1; all.add(m); }
  // Fainter over whoever stands in front of it, but not over you.
  const over = new THREE.Mesh(new THREE.RingGeometry(0.445, 0.535, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: YOU.ring, ...ON_GROUND, stencilRef: SOLID, stencilFuncMask: SOLID | SHAPE })); over.renderOrder = 4; all.add(over);
  return all;
}

/** Plain captions over everyone, you too, only on the pages that compare ways of moving. The names in the game are in name-tags.ts. */
export const captions = { on: false };
/** Little health left: a heart that is nearly empty. */
function lowHeart(): HTMLElement {
  const sign = document.createElement('i'), shape = 'M16 27C5 19 2.5 14 3 9.5 3.5 5 7 2.8 10.2 3 13 3.2 15 5 16 7.5 17 5 19 3.2 21.8 3 25 2.8 28.5 5 29 9.5 29.5 14 27 19 16 27Z';
  sign.className = 'low';
  sign.innerHTML = `<svg viewBox="0 0 32 30"><path d="${shape}" fill="#4b2140"/><path d="M6.2 18.500H25.800C23.500 21.700 20 24.500 16 27 12 24.500 8.500 21.700 6.200 18.500Z" fill="#f0634a"/><path d="${shape}" fill="none" stroke="#fff8e4" stroke-width="5" opacity=".9"/><path d="${shape}" fill="none" stroke="#1d1830" stroke-width="2.4"/></svg>`;
  return sign;
}

/** How high above somebody's feet their pale shape behind other things begins, and the line around you. */
const GHOST_FROM = 0.3, HALO_FROM = 0.6;

export class PeopleView {
  readonly group = new THREE.Group();
  private readonly figures = new Map<number, Figure>();
  private readonly fill = inkFill(marks(PERSON | SOLID));
  private readonly line = inkLine(marks(PERSON | SOLID));
  /** Drawn only where something else stands in front, so you can see people behind trees. */
  private readonly hidden = inkGhost(COLORS.golds[3], { ...marks(PERSON), stencilFuncMask: PERSON, stencilFunc: THREE.NotEqualStencilFunc }, GHOST_FROM, 0.75);
  /** Around you, only where something hides you, so that you find yourself without a name over you. */
  private readonly around = inkHalo(0xfff3da, 3, HALO_FROM);
  private readonly whole = inkShape();
  /** Your line over Brightbeard while he is in front of you. His hair of light has no depth, so the usual line didn't show through it, and it would be cream on cream. */
  private readonly over = Object.assign(inkHalo(0x4a3590, 3, HALO_FROM), OVER_HIM);
  private readonly looks = new Map<number, ReturnType<typeof explorer>>();
  private readonly items = new Map<ItemId, THREE.BufferGeometry>();
  /** The sickle with each of its better blades. */
  private readonly blades = new Map<string, THREE.BufferGeometry>();
  /** Weapons as if they were made of something else, which only happens on ?test=feel. */
  private readonly others = new Map<string, THREE.BufferGeometry>();
  private madeOf(item: ItemId, usual: THREE.BufferGeometry, to: Material | null) {
    const from = Object.hasOwn(MAKINGS, item) ? MAKINGS[item as WeaponName].material : null; if (!to || !from || to === from) return usual;
    const key = `${item} ${to} ${usual.uuid}`; let own = this.others.get(key); if (!own) this.others.set(key, own = remade(usual, from === 'silver', MATERIALS[to].colors, kinOf(item) === 'willow_bow')); return own;
  }
  private readonly glow = inkGlow(marks(PERSON | SOLID));
  /** The Moonwood Harp, which light flows through. */
  private readonly dream = inkDream(SIZE, marks(PERSON | SOLID));
  private readonly carried = new Map<string, { shape: THREE.BufferGeometry; bright: boolean }[]>();
  private cover: THREE.BufferGeometry | null = null;
  private readonly thread = new THREE.CylinderGeometry(1, 1, 1, 6);
  private readonly twine = new THREE.MeshBasicMaterial({ color: 0xfff3da, ...marks(PERSON | SOLID) });
  private shield: readonly [THREE.BufferGeometry, THREE.BufferGeometry] | null = null;
  private lids: THREE.BufferGeometry | null = null;
  private readonly at = new THREE.Vector3();
  private time = 0;

  /** The middle of the Hollow, on land with its low arch that people duck under. */
  hollowAt: { readonly x: number; readonly z: number } | undefined;
  /** How deep someone stands in water here, from 0 to 1. */
  wading: (x: number, z: number) => number = () => 0;
  /** How high the ground is that someone stands on. */
  footing: (x: number, z: number, story?: number) => number = () => 0;
  /** How high the top of the rock is that someone stands on there, or null anywhere else. */
  perch: (x: number, z: number) => number | null = () => null;

  /** Has the shape of every weapon made beside the game, so that no picture waits 10 milliseconds or more for one when a friend arrives with it or somebody changes theirs in a fight. */
  weapons() {
    for (const item of Object.keys(WEAPONS)) if (isWeapon(item) && item !== 'fists' && !this.items.has(item)) spared<THREE.BufferGeometry | null>(() => ({ weapon: item }), made => {
      const keep = (shape: THREE.BufferGeometry | null) => { if (shape && !this.items.has(item)) this.items.set(item, shape); };
      if (made !== undefined) keep(made); else gently((function* () { return heldShape(item); })(), keep, () => this.items.has(item));
    });
  }

  /** Outfits have a tone more of light than the usual clothes. */
  private readonly formed: THREE.ShaderMaterial;
  /** A ring at your own feet, over everything else on the ground (`legible`). */
  private readonly feet = feetRing();
  /** `studio`: light of its own, for drawing people on a screen instead of in the world. */
  constructor(private readonly labels: HTMLElement, private readonly studio: Record<string, THREE.IUniform> | null = null) {
    if (!studio) this.group.add(this.feet);
    this.formed = inkFill(marks(PERSON | SOLID)); this.formed.fragmentShader = paintForParts(this.formed)!.fragmentShader = formed(this.formed.fragmentShader);
    if (!studio && !TESTING_ONE) for (const hood of HOOD_IDS) ahead(() => { cutFor(hood); });
    paintForParts(this.formed)!.uniforms.uParts!.value = new Float32Array(MOST_PARTS * 16);
    if (studio) for (const paint of [this.fill, this.formed, this.line, this.glow, this.dream]) paint.uniforms = { ...paint.uniforms, ...studio };
  }

  /** What shows through other things begins above the feet, which grass and ferns always hide a little. On a hill the feet are higher up, so it has to know where each person stands. */
  private fromFeet<M extends THREE.Mesh>(mesh: M, from: number): M {
    const before = mesh.onBeforeRender;
    mesh.onBeforeRender = (...args) => {
      before.apply(mesh, args);
      let who: THREE.Object3D = mesh; while (who.parent && who.parent !== this.group) who = who.parent;
      const paint = mesh.material as unknown as THREE.ShaderMaterial; paint.uniforms.uFrom!.value = from + who.position.y; paint.uniformsNeedUpdate = true;
    };
    return mesh;
  }

  figureOf(who: number): THREE.Object3D | null { return this.figures.get(who)?.group ?? null; }

  /** People are drawn after everything that can hide them, and the see-through version last. */
  private paint(joint: THREE.Group, shape: THREE.BufferGeometry, bright = false, fill = this.fill) {
    for (const [paint, order] of [[bright ? this.glow : fill, 1], [this.line, 1], [shadow, 0], [this.hidden, 3.5]] as const) {
      if (this.studio && order !== 1) continue;
      const mesh = new THREE.Mesh(shape, paint);
      mesh.renderOrder = order; mesh.castShadow = paint === fill; if (paint === this.hidden) this.fromFeet(mesh, GHOST_FROM);
      joint.add(mesh);
    }
  }
  /** The light over a blade, which is made with the first weapon in a hand. */
  first(): THREE.Object3D[] {
    this.cover ??= fitted(sheath());
    // Nobody is in the world yet behind the loading screen. Without somebody there, the paints for a flash, the light around a body and so on were built in the first fight.
    const { group, aura, label } = this.create({ id: -1, name: '', look: 0, shown: { x: 0, z: 0 } } as Person); label?.remove();
    // Arms that bend at a bow are drawn by themselves, which takes programs of their own.
    const light = inkBody(), apart = new Aura(light, 0); apart.around(new THREE.Mesh(this.cover, apart.paint), group);
    return [group, ...(aura ? [aura.mesh] : []), apart.mesh, ...[light, apart.line, inkFlash(FLASH), this.formed, paintForParts(this.formed)!].map(paint => new THREE.Mesh(this.cover!, paint)), ...[shining(0.12, THREE.FrontSide), shining(1.5, THREE.BackSide)].map(paint => new THREE.Mesh(this.cover!, paint)), new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.glow)];
  }
  /** Puts a weapon on someone's back, or takes it away. */
  private hold(figure: Figure, item: ItemId | null, ethereal: boolean, sharp: SickleId | null, rose: boolean) {
    const of = swapped.material ?? (rose && item ? roseOf(item) : null);
    if ((figure.held?.item ?? null) === item && (!item || figure.held?.sharp === sharp) && (!item || figure.held?.ethereal === ethereal && figure.held.of === of)) return;
    if (figure.held) { figure.up.remove(figure.held.joint, figure.held.back); if (figure.held.twin) figure.up.remove(figure.held.twin); for (const paint of figure.held.paints) paint.dispose(); figure.held.limbs?.shape.dispose(); }
    figure.held = null;
    const key = `${item} ${sharp ?? ''}`, usual = item && (this.blades.get(key) ?? (sharp ? fitted(harvestSickle(sharp).solid!) : this.items.get(item) ?? heldShape(item)));
    if (!item || !usual) return;
    if (sharp) this.blades.set(key, usual); else this.items.set(item, usual);
    const made = sharp && !rose ? usual : this.madeOf(item, usual, of);
    // Each bow bends by itself.
    const bends = kinOf(item) === 'willow_bow' && item !== 'emberwood_crossbow', shape = bends ? made.clone() : made, limbs: Limbs | null = bends ? { shape, rest: (shape.getAttribute('position').array as Float32Array).slice(), now: 0, tied: TIED(item) } : null;
    const joint = new THREE.Group(), back = new THREE.Group(), shine = new THREE.Group(), paints: Held['paints'] = [shining(0.12, THREE.FrontSide), shining(1.5, THREE.BackSide)];
    this.cover ??= fitted(sheath());
    if (ethereal) { const mesh = new THREE.Mesh(shape, spirit); mesh.renderOrder = 3; joint.add(mesh); } else this.paint(joint, shape, false, item === 'moonwood_lantern' && !of ? this.dream : this.fill);
    // Only the sword has a sheath. Anything else hangs on the back as it is.
    if (kinOf(item) === 'thorn_sword') this.paint(back, this.cover);
    for (const paint of paints) { const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = 3; shine.add(mesh); }
    shine.visible = false; joint.add(shine);
    const worn = wornAt(item); back.position.copy(worn.at); back.quaternion.copy(worn.turn);
    // The string is a part of the bow, so that it stays on it wherever the bow goes.
    const string = bends ? [0, 1].map(() => new THREE.Mesh(this.thread, this.twine)) : [];
    if (string.length) { joint.add(...string); bend(string, limbs, 0); }
    const twin = item === 'nightglass_daggers' ? new THREE.Group() : null, twinShine = new THREE.Group();
    if (twin) { this.paint(twin, shape); for (const paint of paints) { const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = 3; twinShine.add(mesh); } twinShine.visible = false; twin.add(twinShine); figure.up.add(twin); }
    figure.up.add(joint, back);
    figure.held = { item, sharp, of, ethereal, shape, joint, back, twin, twinShine, shine, paints, string, limbs, pushed: { much: 0, up: 0, at: 0 }, steps: { turn: new THREE.Quaternion(), give: new THREE.Vector3(1, 1, 1), high: 0 } };
    if ((bends || item === 'edelweiss_spear' || item === 'bellringer') && !figure.sleeve) {
      const [arm, bowArm] = ([[figure.freeArm, 1], [figure.swordArms[1], -1]] as const).map(([whole, side]) => {
        const arm = new Sleeve(figure.wears ? inLight(whole) : whole, side), group = new THREE.Group(), over = new THREE.Mesh(arm.shape, figure.flash);
        this.paint(group, arm.shape, false, figure.wears ? this.formed : this.fill);
        over.renderOrder = 3; over.visible = false; group.add(over); figure.flashes.push(over); const shines = new THREE.Mesh(arm.shape, figure.light); shines.renderOrder = 2.8; shines.visible = false; group.add(shines); figure.lights.push(shines); const { aura } = figure; if (aura) { aura.around(new THREE.Mesh(arm.shape, aura.paint), group); group.add(aura.edge(new THREE.Mesh(arm.shape, aura.line))); } group.visible = false; figure.up.add(group);
        return { group, arm };
      });
      figure.sleeve = arm!; figure.bowSleeve = bowArm!;
    }
  }

  /** Puts anything else in someone's fist, or takes it away. */
  private carry(figure: Figure, item: ItemId | null, water: number) {
    if ((figure.carried?.item ?? null) === item && (figure.carried?.water ?? water) === water) return;
    if (figure.carried) figure.up.remove(figure.carried.joint);
    figure.carried = null;
    if (!item) return;
    const { at, turn = [0, 0, 0], size = 1 } = gripOf(item), scale = IN_HAND * size / SIZE, key = `${item} ${water}`;
    let shapes = this.carried.get(key);
    if (!shapes) {
      const { solid, glow } = water ? { solid: item === 'pail_lily' ? lilyPail(Math.min(1, water / PAILS.pail_lily)) : pail(Math.min(1, water / PAILS.pail)), glow: undefined } : ITEM_SHAPES[item]();
      shapes = [solid && { shape: solid, bright: false }, glow && { shape: glow, bright: true }].filter(s => !!s);
      for (const { shape } of shapes) shape.translate(-at[0], -at[1], -at[2]).scale(scale, scale, scale);
      this.carried.set(key, shapes);
    }
    const joint = new THREE.Group();
    for (const { shape, bright } of shapes) this.paint(joint, shape, bright);
    figure.up.add(joint);
    figure.carried = { item, water, joint, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)) };
  }

  /** Hangs a quiver on someone's back, or takes it off. */
  private sling(figure: Figure, item: ItemId | null) {
    if ((figure.quiver?.item ?? null) === item) return;
    if (figure.quiver) figure.up.remove(figure.quiver.joint);
    figure.quiver = null;
    const usual = item && (this.items.get(item) ?? fittedItem(item));
    if (!item || !usual) return;
    this.items.set(item, usual);
    const joint = new THREE.Group();
    this.paint(joint, usual); joint.scale.setScalar(QUIVER.size); figure.up.add(joint);
    figure.quiver = { item, joint };
  }

  /** Puts one person in their pose without drawing them, and gives each part that shows and where it is, for whoever draws them in another way (features/echoes.ts). Only for a view of its own with nobody else in it. bare: only where each part is. The corners of cloth and sleeves stay as they were. */
  /** runs: how far along its steps it is, for one that runs straight ahead. */
  posed(person: Person, bare = false, runs: number | null = null): Piece[] {
    const known = this.figures.get(person.id);
    // The steps of a picture go by time, and here none passes.
    if (known) { known.sway = runs === null ? 0 : 1; known.stride = runs ?? 0; const turn = person.pose?.turn ?? person.shown.facing; known.way.x = Math.sin(turn); known.way.z = Math.cos(turn); }
    CORNERS.follow = !bare; passing.alone = true;
    try { return this.piecesOf(person); } finally { CORNERS.follow = true; passing.alone = false; }
  }
  private piecesOf(person: Person): Piece[] {
    const { id } = person;
    this.update(new Map([[id, person]]), id, 0, ASIDE, 1, 1);
    for (const all of [nocks, blossoms, wielded, carriedOn, inHands]) all.delete(id);
    const { group, up, cloth } = this.figures.get(id)!, pieces: Piece[] = [];
    // Nobody sees this one on the screen, so its scarf isn't hung otherwise.
    cloth.move(group, up, { seconds: 0, stride: 0, sway: 0, ahead: 0, side: 0, turn: person.pose?.turn ?? person.shown.facing });
    group.updateMatrixWorld(true);
    group.traverseVisible(o => { if (o instanceof THREE.Mesh && (o.castShadow || o.geometry === this.thread)) pieces.push({ joint: o, shape: o.geometry }); });
    return pieces;
  }

  /** Straps a shield to someone's arm, or takes it off. */
  private strap(figure: Figure, has: boolean) {
    if ((figure.shield !== null) === has) return;
    if (figure.shield) figure.up.remove(figure.shield.joint, figure.shield.straps);
    figure.shield = null;
    if (!has) return;
    const [shape, bands] = this.shield ??= [shieldOnArm().scale(SHIELD.size / SIZE, SHIELD.size / SIZE, SHIELD.size / SIZE), straps()], joint = new THREE.Group(), around = new THREE.Group();
    this.paint(joint, shape); this.paint(around, bands);
    figure.up.add(joint, around);
    figure.shield = { joint, straps: around };
  }

  private create(person: Person): Figure {
    const look = person.look % COLORS.cloaks.length, wears = shownIn(person), worn = wears ? clothes(wears, person.outfit ?? outfitOf(COLORS.cloaks[look]!)) : null, dress = person.outfit && !worn ? new Dress(person.outfit) : null, shapes = worn?.shapes ?? dress?.shapes ?? this.looks.get(look) ?? new Dress(outfitOf(COLORS.cloaks[look]!)).shapes;
    if (!dress && !worn) this.looks.set(look, shapes);
    const group = new THREE.Group(), up = new THREE.Group(), parts = {} as Record<Part, THREE.Group>;
    const light = inkBody(), lights: THREE.Mesh[] = [], aura = this.studio ? null : new Aura(light, person.id), flash = inkFlash(FLASH), halo: THREE.Mesh[] = [], overs: THREE.Mesh[] = [], wholes: THREE.Mesh[] = [], flashes: THREE.Mesh[] = [], lids = new THREE.Mesh(worn?.lids ?? dress?.lids ?? (this.lids ??= closedEyes(outfitOf(COLORS.cloaks[0]))), this.fill);
    const cloth = new Cloth(shapes, worn?.hood ?? dress?.hood ?? 'pointed'), own = { ...shapes, ...cloth.shapes };
    group.scale.setScalar(SIZE); group.add(up);
    // On a screen there is only one, so that one stays in parts.
    const pieces: Piece[] | null = this.studio ? null : [], arms: THREE.Object3D[] = [];
    for (const name of PARTS) {
      const joint = parts[name] = new THREE.Group();
      joint.position.set(...JOINTS[name]);
      if (pieces) {
        if (worn && name === 'tail') joint.visible = false; // No scarf ends on these.
        else if (name === 'armL') for (const shape of [shapes.armL, shapes.armSword]) { const arm = new THREE.Group(); joint.add(arm); arms.push(arm); pieces.push({ joint: arm, shape }); } else pieces.push({ joint, shape: own[name] });
        (name === 'left' || name === 'right' ? group : up).add(joint);
        continue;
      }
      this.paint(joint, own[name], false, worn ? this.formed : this.fill);
      if (worn && name === 'tail') joint.visible = false; // No scarf ends on these.
      if (!this.studio) { const line = this.fromFeet(new THREE.Mesh(own[name], this.around), HALO_FROM); line.renderOrder = 4; line.visible = false; joint.add(line); halo.push(line); const over = this.fromFeet(new THREE.Mesh(own[name], this.over), HALO_FROM); over.renderOrder = 5.2; over.visible = false; joint.add(over); overs.push(over); const whole = new THREE.Mesh(own[name], this.whole); whole.renderOrder = 3.9; whole.visible = false; joint.add(whole); wholes.push(whole); }
      const over = new THREE.Mesh(own[name], flash);
      over.renderOrder = 3; over.visible = false; joint.add(over); flashes.push(over);
      if (!this.studio) { const shines = new THREE.Mesh(own[name], light); shines.renderOrder = 2.8; shines.visible = false; joint.add(shines); lights.push(shines); }
      if (aura) { aura.around(new THREE.Mesh(own[name], aura.paint), joint); joint.add(aura.edge(new THREE.Mesh(own[name], aura.line))); }
      (name === 'left' || name === 'right' ? group : up).add(joint);
    }
    lids.renderOrder = 1; lids.visible = false; parts.head.add(lids);
    const joined = pieces && new Joined(pieces, new THREE.Sphere(new THREE.Vector3(0, 20, 0), 62));
    if (joined) {
      const over = joined.mesh(flash, 3, true); over.visible = false; flashes.push(over);
      const line = this.fromFeet(joined.mesh(this.around, 4), HALO_FROM); line.visible = false; halo.push(line);
      const ink = this.fromFeet(joined.mesh(this.over, 5.2), HALO_FROM); /* A copy of the paint, which was made without these. */ Object.assign(ink.material, OVER_HIM); ink.visible = false; overs.push(ink);
      const whole = joined.mesh(this.whole, 3.9); whole.visible = false; wholes.push(whole);
      group.add(line, ink, whole, joined.mesh(worn ? this.formed : this.fill, 1), joined.mesh(this.line, 1), joined.mesh(shadow, 0), this.fromFeet(joined.mesh(this.hidden, 3.5), GHOST_FROM), over);
      const shines = joined.mesh(light, 2.8, true); shines.visible = false; lights.push(shines); group.add(shines);
      if (aura) { aura.around(joined.mesh(aura.paint, 0, true), null); group.add(aura.edge(joined.mesh(aura.line, 2.7, true))); }
    }
    const label = captions.on ? document.createElement('span') : null;
    if (label) { label.textContent = person.name; this.labels.append(label); }
    this.group.add(group); if (aura) this.group.add(aura.mesh);
    return { halo, overs, wholes, faint: false, joined, arms, group, up, light, lights, aura, parts, label, low: null, name: person.name, shade: shadow, stride: 0, sway: 0, was: { x: person.shown.x, z: person.shown.z }, way: { x: 0, z: 0 }, duck: 0, held: null, carried: null, quiver: null, shield: null, flash, flashes, lids, dress, wears: wearsOf(person), cloth, swordArms: [shapes.armL, shapes.armSword], freeArm: shapes.armR, sleeve: null, bowSleeve: null, bath: 0 };
  }

  update(people: Map<number, Person>, you: number, seconds: number, camera: THREE.Camera, width: number, height: number, sees: (x: number, z: number) => boolean = () => true, clear: Clear | null = null) {
    this.time += seconds; passing.took = seconds; passing.now = this.time;
    const free = clear && screenOf(clear, camera, width, height);
    let made = 0;
    // Someone who picked their look, or puts on another hood or outfit, gets a new figure.
    // So does a number that is someone else's now: they start over whenever the world does, and people come back in any order.
    for (const [id, figure] of this.figures) if (!people.has(id) || figure.name !== people.get(id)!.name || captions.on !== !!figure.label || figure.wears !== wearsOf(people.get(id)!) || (!figure.wears && figure.dress?.hood !== people.get(id)!.outfit?.hood)) {
      figure.label?.remove(); figure.low?.remove(); figure.bar?.element.remove(); figure.tag?.remove(); this.group.remove(figure.group); figure.flash.dispose(); figure.light.dispose(); if (figure.aura) { this.group.remove(figure.aura.mesh); figure.aura.dispose(); } figure.held?.limbs?.shape.dispose(); figure.cloth.dispose(); figure.joined?.dispose(); figure.dress?.dispose(); this.figures.delete(id); blossoms.delete(id); wielded.delete(id); carriedOn.delete(id);
    }
    const bars: AllyBar[] = [], tags: NameTag[] = [];
    let mine: { x: number; y: number } | null = null;
    if (!this.studio) clearBathers();
    for (const person of people.values()) {
      let figure = this.figures.get(person.id);
      if (!figure) {
        // When a whole group arrives, each picture brings one of them, so that it doesn't stop.
        if (made && !this.studio && person.id !== you) continue;
        this.figures.set(person.id, figure = this.create(person)); made++;
      }
      const { x, z, facing } = person.shown, there = person.id === you || sees(x, z);
      figure.group.visible = there;
      if (!there) { if (figure.label) figure.label.hidden = true; figure.low?.remove(); figure.low = null; figure.bar?.element.remove(); figure.bar = null; figure.tag?.remove(); figure.tag = null; figure.was.x = x; figure.was.z = z; for (const all of [wielded, carriedOn, nocks, blossoms, inHands]) all.delete(person.id); continue; }
      if (person.outfit) figure.dress?.wear(person.outfit, seconds);
      const ground = person.pose?.afloat ? 0 : this.footing(x, z, person.shown.story ?? 0);
      figure.group.position.set(x + (person.lunge?.x ?? 0), ground + (person.pose?.lift ?? 0) - (person.pose?.afloat ? 0 : DEEP * this.wading(x, z)), z + (person.lunge?.z ?? 0));
      const bath = !this.studio && !person.pose?.afloat && !person.shown.story && isClimb() && isUpThere(x, z) ? bathAt(x, z) : null;
      if (bath) { figure.group.position.y -= bath.down; addBather(x, z, bath.sunk, figure.sway); }
      // The usual shadow never falls on rocks, nor on the floor of a bridge.
      const high = this.perch(x, z), to = high !== null ? shadowOnRock : !this.studio && !person.pose?.afloat && !person.shown.story && bridgeHigh(x, z) > 0.02 ? shadowOnBridge : shadow;
      if (high !== null) shadowOnRock.uniforms.uHigh!.value = high;
      if (to !== shadow || figure.shade !== shadow) figure.group.traverse(o => { if (!(o instanceof THREE.Mesh)) return; for (const other of SHADOWS) if (other !== to) { if (o.material === other) o.material = to; else if (o.material === paintForParts(other)) o.material = paintForParts(to)!; } });
      figure.shade = to;
      const { turn = facing, lie = 0, step = 0 } = person.pose ?? {};
      if (step) { figure.group.position.x += Math.sin(turn) * step; figure.group.position.z += Math.cos(turn) * step; }
      figure.group.rotation.set(-1.4 * lie, turn, 0, 'YXZ');
      figure.sway += ((person.walking ? 1 : 0) - figure.sway) * Math.min(1, seconds * 12);
      figure.stride += seconds * 13 * figure.sway * (1 + RUNS.quick * (gaits.get(person.id)?.run ?? 0));
      const { was, way } = figure, dx = x - was.x, dz = z - was.z, gone = Math.hypot(dx, dz), soon = Math.min(1, seconds * 14);
      if (person.walking && gone > 1e-4) { way.x += (dx / gone - way.x) * soon; way.z += (dz / gone - way.z) * soon; }
      was.x = x; was.z = z;
      // How much they go the way they look, and how much to the side. Both pass through 0 as they turn back, or the whole body would flip over in one picture.
      const ahead = way.x * Math.sin(turn) + way.z * Math.cos(turn), side = way.x * Math.cos(turn) - way.z * Math.sin(turn);
      figure.duck += ((this.hollowAt ? ducking(this.hollowAt, x, z) : 0) - figure.duck) * Math.min(1, seconds * 10);
      figure.group.scale.setScalar(SIZE * (person.size ?? 1));
      const veil = person.veil ?? 0, faded = person.pose?.gone ?? 0, glow = faded > 0 ? 1 : person.pose?.glow ?? 0, bright = glow || (veil && 1) || person.flash;
      figure.flash.uniforms.uFlash!.value = bright; (figure.flash.uniforms.uColor!.value as THREE.Color).set(person.pose?.goneTo ?? (glow ? 0xbfe2ff : FLASH)).lerp(HURT, glow ? 0 : person.blush ?? 0);
      for (const over of figure.flashes) over.visible = bright > 0.01;
      figure.flash.uniforms.uGone!.value = faded; figure.flash.uniforms.uVeil!.value = veil; if (veil) (figure.flash.uniforms.uColor!.value as THREE.Color).set(0x8f84e8); (figure.flash.uniforms.uRim!.value as THREE.Color).set(person.pose?.goneTo === undefined ? 0xffffff : 0xa793f5); figure.flash.uniforms.uFoot!.value = figure.group.position.y;
      // While they dissolve, only that light shape of them shows. Layers, because what is visible changes for many other reasons.
      if (faded > 0 || veil > 0.5 || figure.faint) { const faded_ = faded > 0 || veil > 0.5; figure.faint = faded_; const { flashes } = figure; figure.group.traverse(o => { if (o instanceof THREE.Mesh && !flashes.includes(o)) o.layers.set(faded_ ? 31 : 0); }); }
      figure.lids.visible = person.pose?.asleep ?? false;
      this.hold(figure, person.holds, !!person.ethereal, person.holds === 'harvest_sickle' && person.sharp !== 'harvest_sickle' ? person.sharp ?? null : null, !!person.holds && isRose(person.id, person.holds));
      const carries = person.shows ?? (person.hand && person.hand !== person.holds ? person.hand : person.off);
      this.carry(figure, carries, carries === 'pail' || carries === 'pail_lily' ? person.water ?? 0 : 0);
      figure.carried?.joint.scale.setScalar(Math.max(0.01, person.left ?? 1));
      this.sling(figure, person.quiver);
      this.strap(figure, person.shield !== null);
      // With both hands full, a weapon waits on their back.
      const drawn = person.pose?.both ? 0 : person.drawn, fights = person.holds !== null && drawn > 0, swordArm = figure.swordArms[fights ? 1 : 0];
      if (figure.joined) figure.arms.forEach((arm, i) => { arm.visible = fights === (i === 1); });
      else for (const mesh of figure.parts.armL.children) (mesh as THREE.Mesh).geometry = swordArm;
      if (figure.held) { figure.held.joint.visible = !person.empty; if (figure.held.twin) figure.held.twin.visible = !person.empty; figure.held.joint.scale.setScalar(1 + (person.giant ?? 0) * (kinOf(figure.held.item) === 'willow_bow' ? GIANT.bow : 1)); }
      const stands = () => {
        this.pose(figure, this.time + person.id * 1.7, person.pose, drawn, ahead, side, person.shield, shareOf(person.id));
        const steps = figure.held?.string.length ? figure.held.steps : null;
        if (steps) { steps.turn.copy(figure.up.quaternion).invert(); steps.give.set(1, 1, 1).divide(figure.up.scale); steps.high = -figure.up.position.y; }
        gaits.get(person.id)?.put(figure, { seconds, walking: person.walking, stride: figure.stride, ahead, side, calm: 1 - (person.pose?.more?.free.much ?? 0), still: figure.held?.string.length ? drawn : 0, hop: person.pose?.hop ?? 0, arms: drawn <= 0 && !person.pose?.both && !person.hand && !person.off && !person.shield, raised: raisedIn(person.pose), step: drawn <= 0 ? (person.pose?.stride ?? 0) * 4.5 * (1 - figure.sway) : 0 });
        if (person.pose?.planted) plant(figure, person.pose.planted, turn, 1 - figure.sway);
        if (steps) { steps.turn.multiply(figure.up.quaternion); steps.give.multiply(figure.up.scale); steps.high += figure.up.position.y; }
        if (bath || figure.bath > 0) this.bathe(figure, bath);
        this.overGround(figure, person.pose, drawn, 1 - Math.exp(-seconds * 35));
      };
      // The bent arms at the spear and the hammer are laid to where the weapon is, and would come off it. So would a bow's string, and there only the arms go on from before, see `comesFrom`.
      const { item, joint, string, twin } = figure.held ?? { item: null, joint: LOOSE, string: [], twin: null };
      if (passing.alone || bath || figure.bath > 0 || item === 'edelweiss_spear' || item === 'bellringer') stands();
      else {
        let settle = settles.get(figure.up); if (!settle || figure.settled !== joint) { figure.settled = joint; settles.set(figure.up, settle = new Settle(figure.up, true, string.length ? [figure.parts.armL, figure.parts.armR] : [figure.up, ...Object.values(figure.parts), ...(figure.held ? [joint] : []), ...(twin ? [twin] : [])], settle)); }
        settle.pose(`${person.blow ?? 0} ${drawn > 0} ${!!person.pose?.both} ${!!person.pose?.afloat} ${item}`, 0, SETTLES, seconds, stands);
        if (string.length) for (const [arm, sleeve, side] of [[figure.parts.armL, figure.bowSleeve, -1], [figure.parts.armR, figure.sleeve, 1]] as const) landed(arm, sleeve?.group.visible ? sleeve.arm.places.hand : null, side);
      }
      const shines = !this.studio && lit(figure.light, person.id, figure.up, figure.group.position.y);
      for (const mesh of figure.lights) mesh.visible = shines;
      figure.light.uniforms.uTime!.value = this.time % 1000; figure.aura?.frame(shines ? glowOf(person.id) : null, figure.group.position, this.time);
      this.letsFly(figure, person.id);
      if (figure.held && drawn > 0 && !person.empty) { const { item, joint, shape } = figure.held; wielded.set(person.id, { item, joint, shape, drawn }); } else wielded.delete(person.id);
      if (figure.held && !person.empty) carriedOn.set(person.id, figure.held); else carriedOn.delete(person.id);
      if (figure.held?.string.length) {
        let at = nocks.get(person.id); if (!at) nocks.set(person.id, at = { nock: new THREE.Vector3(), grip: new THREE.Vector3() });
        const { joint } = figure.held, { position } = figure.group; figure.group.updateMatrixWorld(true);
        at.nock.copy(mid); at.grip.set(0, 0, 0); for (const v of [at.nock, at.grip]) v.applyMatrix4(joint.matrixWorld).sub(position);
      }
      if (figure.held?.item === 'bloom_staff' && person.drawn > 0) {
        let at = blossoms.get(person.id); if (!at) blossoms.set(person.id, at = new THREE.Vector3());
        figure.group.updateMatrixWorld(true); at.set(0, (BLOOM_BEAM.starts - GRIP) / SIZE, 0).applyMatrix4(figure.held.joint.matrixWorld); at.x -= x; at.y -= ground; at.z -= z;
      } else blossoms.delete(person.id);
      this.at.set(x, 1.5 + ground, z).project(camera);
      // Clothes move only on people in the picture, or so near its edge that their shadow could be.
      if (Math.abs(this.at.x) < 1.4 && Math.abs(this.at.y) < 1.4) figure.cloth.move(figure.group, figure.up, { seconds, stride: figure.stride, sway: figure.sway, ahead, side, turn: turn + (person.pose?.more ? person.pose.twist ?? 0 : 0), bend: person.pose?.bend });
      else figure.cloth.rest();
      if (PARTS_SEEN.on && person.id === you) PARTS_SEEN.seen.push({ seconds, at: this.limbs(figure), ...(person.blown !== undefined && { blow: person.blown }) });
      figure.joined?.follow();
      // What hides you shows a line around you.
      for (const line of figure.halo) line.visible = person.id === you;
      const big = person.id === you && legible.you ? brightbeardAt.at : null, behind = !!big && Math.hypot(big.x - x, big.z - z) < 4 && big.x + big.z > x + z - 1.5; for (const line of figure.overs) line.visible = behind;
      // A boss is solid, and hides you like a tree does. Joined figures have copies of the paint, so it is set on what each line is drawn with.
      if (person.id === you) for (const line of figure.halo) { const paint = line.material as THREE.ShaderMaterial; paint.stencilFuncMask = legible.you ? SHAPE : PERSON | HIDDEN | (legible.big ? 0 : SOLID); paint.uniforms.uNearer!.value = legible.you ? YOU.nearer : 0; }
      for (const whole of figure.wholes) whole.visible = person.id === you && legible.you;
      if (person.id === you && !this.studio) {
        this.feet.visible = legible.ring && inFight() && faded <= 0 && !(legible.you && (person.pose?.lie ?? 0) > 0.5); this.feet.children[2]!.visible = legible.you; this.feet.position.set(x, ground + 0.05, z);
        for (const i of [1, 2]) ((this.feet.children[i] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.copy(RING).lerp(HURT, person.ring ?? 0);
      }
      const low = hurtSign.on && !hurtSign.bar && person.id !== you && person.well > 0 && person.well < hurtSign.below + (figure.low ? hurtSign.gone : 0);
      if (low && !figure.low) this.labels.append(figure.low = lowHeart()); else if (!low && figure.low) { figure.low.remove(); figure.low = null; }
      const barred = hurtSign.on && hurtSign.bar && (person.id !== you || allyBars.songs !== null) && !this.studio;
      if (barred && !figure.bar) this.labels.append((figure.bar = new AllyBar()).element); else if (!barred && figure.bar) { figure.bar.element.remove(); figure.bar = null; }
      if (figure.bar) {
        const { bar } = figure; const px = (this.at.x + 1) / 2 * width, py = (1 - this.at.y) / 2 * height;
          // Not on the way home, where the stone is, and never over what you time your blows by.
          bar.element.hidden = Math.abs(this.at.x) >= 1.1 || Math.abs(this.at.y) >= 1.1 || person.shows === 'homeward_button' || (person.pose?.lift ?? 0) > 0.6 || (free !== null && inTheWay(free, px, py, 50)); bar.show(person.id, person.well);
        bar.x = px; bar.y = py; bars.push(bar);
      }
      if (figure.low) {
        figure.low.hidden = Math.abs(this.at.x) >= 1.1 || Math.abs(this.at.y) >= 1.1;
        figure.low.style.transform = `translate(-50%, -100%) translate(${((this.at.x + 1) / 2 * width).toFixed(1)}px, ${((1 - this.at.y) / 2 * height).toFixed(1)}px)`;
      }
      if (figure.label) {
        figure.label.hidden = Math.abs(this.at.x) >= 1.1 || Math.abs(this.at.y) >= 1.1;
        figure.label.style.transform = `translate(-50%, -100%) translate(${((this.at.x + 1) / 2 * width).toFixed(1)}px, ${((1 - this.at.y) / 2 * height).toFixed(1)}px)`;
      }
      if (person.id === you) mine = { x: (this.at.x + 1) / 2 * width, y: (1 - this.at.y) / 2 * height };
      const named = nameTags.on && person.id !== you && !this.studio && !captions.on;
      if (named && !figure.tag) this.labels.append((figure.tag = new NameTag(person.id, person.name, () => figure.bar ?? null)).element); else if (!named && figure.tag) { figure.tag.remove(); figure.tag = null; }
      if (figure.tag) {
        const { tag } = figure; tag.dye(person.outfit?.cloak ?? COLORS.cloaks[person.look % COLORS.cloaks.length]!);
        const { x: px, y: py } = this.at.set(x, 1.5 + ground + (person.pose?.lift ?? 0), z).project(camera); tag.x = (px + 1) / 2 * width; tag.y = (1 - py) / 2 * height;
        tag.away = Math.abs(px) >= 1.1 || Math.abs(py) >= 1.1 || faded > 0.5 || person.shows === 'homeward_button' || (free !== null && inTheWay(free, tag.x, tag.y, 50)); tags.push(tag);
      }
    }
    if (bars.length) AllyBar.place(bars, seconds);
    if (tags.length) NameTag.place(tags, mine, seconds);
  }
  /** Climbing over the rim of a pool, and what of someone in it isn't to be seen. */
  private bathe(figure: Figure, bath: Bath | null) {
    const { up, parts, held, carried, quiver, shield } = figure, sunk = bath?.sunk ?? 0;
    if (bath && bath.climbs > 0) {
      // Over the top they bend forward, with the hands out ahead, and lift one foot after the other.
      const k = bath.climbs, first = Math.sin(Math.PI * clamp(bath.along * 1.9)), second = Math.sin(Math.PI * clamp(bath.along * 1.9 - 0.65));
      up.rotation.x += 0.42 * k; up.position.y -= 2.2 * k; up.rotation.z += 0.09 * (first - second);
      parts.left.position.y += first * 7; parts.left.position.z += first * 4; parts.right.position.y += second * 7; parts.right.position.z += second * 4;
      for (const [arm, side] of [[parts.armL, -1], [parts.armR, 1]] as const) { arm.rotation.x -= 0.95 * k; arm.rotation.z += side * 0.3 * k; }
    }
    // Nothing they carry sticks out of the water: it is small by the time that it would.
    const left = 1 - part(0, 0.25, sunk);
    for (const thing of [held?.joint, held?.back, held?.twin, carried?.joint, quiver?.joint, shield?.joint, shield?.straps]) if (thing) {
      const full: THREE.Vector3 = thing.userData.full ??= thing.scale.clone(); if (thing === held?.joint) full.copy(thing.scale);
      if (left >= 1) { thing.scale.copy(full); thing.userData.full = undefined; } else thing.scale.copy(full).multiplyScalar(left < 0.35 ? 0.001 : left);
    }
    // Under water they have no outline that shows through what hides them, and no shadow.
    if ((sunk > 0) !== (figure.bath > 0)) figure.group.traverse(o => { if (o instanceof THREE.Mesh && [this.hidden, ...SHADOWS].some(paint => o.material === paint || o.material === paintForParts(paint))) o.visible = !(sunk > 0); });
    figure.bath = sunk;
  }
  /** A weapon that is thrown is the same one as in the hand, only somewhere else, so whatever is on it comes along. */
  private letsFly({ held: thing }: Figure, id: number) {
    if (!thing) { inHands.delete(id); return; }
    const { joint } = thing, to = flying.get(id) ?? slipped.get(id);
    if (thing.item !== 'harvest_sickle') {
      inHands.delete(id);
      if (!joint.matrixAutoUpdate && !to) joint.matrixAutoUpdate = true;
      if (to) { joint.parent!.updateWorldMatrix(true, false); joint.matrixAutoUpdate = false; joint.matrix.copy(joint.parent!.matrixWorld).invert().multiply(to); joint.matrixWorldNeedsUpdate = true; }
      return;
    }
    joint.matrixAutoUpdate = true; joint.updateWorldMatrix(true, false);
    const at = inHands.get(id); if (at) at.copy(joint.matrixWorld); else inHands.set(id, joint.matrixWorld.clone());
    if (!to) return;
    joint.matrixAutoUpdate = false; joint.matrix.copy(joint.parent!.matrixWorld).invert().multiply(to); joint.matrixWorldNeedsUpdate = true;
  }
  /** What hangs on the back comes up a little too where tipping isn't enough, as in a dash close to the ground. */
  private wornClear(up: THREE.Object3D, thing: THREE.Object3D, shape: THREE.BufferGeometry, ease: number, much = 1) {
    clears(up, thing, shape, 0, much, CLEAR.high, undefined, ease, 1);
    this.lifted(up, thing, shape, much);
  }
  /** Brings something straight up, as far as its lowest point is in the ground. */
  private lifted(up: THREE.Object3D, thing: THREE.Object3D, shape: THREE.BufferGeometry, much: number) {
    up.updateMatrix();
    const e = up.matrix.elements; skyward.set(e[1]!, e[5]!, e[9]!);
    let low = Infinity; for (const p of outerOf(shape)) low = Math.min(low, reaches.copy(p).applyQuaternion(thing.quaternion).add(thing.position).dot(skyward) + e[13]!);
    if (low < CLEAR.high) thing.position.addScaledVector(skyward, (CLEAR.high - low) * much / skyward.lengthSq());
  }
  /** Once the body and its steps are where they are: nothing worn or held goes into the ground, except in a blow. A bow in the hand goes where its string takes it. */
  private overGround({ up, held: thing }: Figure, pose: Pose | null, drawn: number, ease: number) {
    if (!thing || pose?.lie) return;
    const { joint, back, shape } = thing, sheathed = back.children.length > 0;
    if (sheathed) this.wornClear(up, back, this.cover!, ease);
    if (drawn <= 0) this.wornClear(up, joint, sheathed ? this.cover! : shape, ease);
    else if (!thing.string.length) {
      // On its way to the back it goes from the one to the other, or it would turn all at once as it gets there.
      const strikes = pose?.strikes ?? 0, much = 1 - (PLAYED.has(thing.item) ? strikes * 0.5 : strikes), hand = inHand(drawn);
      // A shield is as wide as it is high. Tipped, it would fall over to one side and back with every step, so it only comes up.
      if (kinOf(thing.item) === 'acorn_shield') this.lifted(up, joint, shape, much * hand);
      else clears(up, joint, shape, (pose?.blade?.slide ?? 0) / SIZE, much * hand, CLEAR.high, undefined, ease, 2);
      if (hand < 1) this.wornClear(up, joint, sheathed ? this.cover! : shape, 1, much * (1 - hand));
    }
  }
  /** The place of whatever is held or worn that is nearest to the ground, or furthest in it. */
  private lowest(joint: THREE.Object3D, group: THREE.Object3D): number[] {
    const low = new THREE.Vector3(0, Infinity, 0), p = new THREE.Vector3();
    joint.traverseVisible(o => {
      if (!(o instanceof THREE.Mesh)) return;
      const spots = (o.geometry as THREE.BufferGeometry).getAttribute('position');
      for (let i = 0; i < spots.count; i++) if (p.fromBufferAttribute(spots, i).applyMatrix4(o.matrixWorld).y < low.y) low.copy(p);
    });
    return low.sub(group.position).divideScalar(SIZE).toArray();
  }
  /** How far a bow and its string are from the face and the hood, in the figure's own units. Below 0 they go through it. */
  private besideFace({ shape, string, joint }: Held, head: THREE.Object3D): number {
    const p = new THREE.Vector3(), a = new THREE.Vector3(), to = new THREE.Matrix4().copy(head.matrixWorld).invert(), spots = shape.getAttribute('position');
    let near = Infinity;
    const look = () => { p.applyMatrix4(to); near = Math.min(near, p.length() - 7.4, (a.set(p.x / 6.4, (p.y + 1) / 6.5, (p.z - 3.4) / 5.7).length() - 1) * 6); };
    for (let i = 0; i < spots.count; i++) { p.fromBufferAttribute(spots, i).applyMatrix4(joint.matrixWorld); look(); }
    for (const half of string) for (let k = -10; k <= 10; k++) { p.set(0, k / 20, 0).applyMatrix4(half.matrixWorld); look(); }
    return near;
  }
  /** How far a drawn bow and its string are from the clothes and feet of whoever draws it, in the figure's own units. Below 0 they are in them. */
  private besideBody({ shape, string, joint }: Held, group: THREE.Group, parts: Record<Part, THREE.Group>): [wood: number, string: number] {
    const p = new THREE.Vector3(), to = new THREE.Matrix4(), near: [number, number] = [Infinity, Infinity], worn: { at: THREE.BufferAttribute; from: THREE.Matrix4 }[] = [], spots = shape.getAttribute('position');
    group.traverse(o => { if (!worn.length) partsOf.get(o as THREE.Mesh)?.((s, from) => { if (from === parts.body.matrixWorld || from === parts.left.matrixWorld || from === parts.right.matrixWorld) worn.push({ at: s.getAttribute('position') as THREE.BufferAttribute, from }); }); });
    for (const { at, from } of worn) {
      // How wide it is all around, at each height.
      const wide = new Map<number, number>(), key = (y: number, a: number) => Math.round(y) * 100 + ((Math.round(a / Math.PI * 18) + 36) % 36);
      let mx = 0, mz = 0; for (let i = 0; i < at.count; i++) { mx += at.getX(i) / at.count; mz += at.getZ(i) / at.count; }
      for (let i = 0; i < at.count; i++) {
        const x = at.getX(i) - mx, z = at.getZ(i) - mz, r = Math.hypot(x, z), a = Math.atan2(z, x);
        for (let dy = -1; dy <= 1; dy++) for (let da = -1; da <= 1; da++) { const k = key(at.getY(i) + dy, a + da * Math.PI / 18); wide.set(k, Math.max(wide.get(k) ?? 0, r)); }
      }
      to.copy(from).invert();
      const look = (which: 0 | 1) => { p.applyMatrix4(to); const r = wide.get(key(p.y, Math.atan2(p.z - mz, p.x - mx))); if (r !== undefined) near[which] = Math.min(near[which], Math.hypot(p.x - mx, p.z - mz) - r); };
      for (let i = 0; i < spots.count; i++) { p.fromBufferAttribute(spots, i).applyMatrix4(joint.matrixWorld); look(0); }
      for (const half of string) for (let k = -10; k <= 10; k++) { p.set(0, k / 20, 0).applyMatrix4(half.matrixWorld); look(1); }
    }
    return near.map(v => Math.min(v, 99)) as [number, number];
  }
  /** How far a sword for both hands is from the clothes and from the hood, and how far both arms are from the hood, in the figure's own units. Below 0 they go through. An arm counts from where it has left the shoulder. */
  private besideSword({ shape, joint }: Held, { group, parts }: Figure): [clothes: number, hood: number, arms: number] {
    const p = new THREE.Vector3(), to = new THREE.Matrix4(), near: [number, number, number] = [99, 99, 99], spots = shape.getAttribute('position'), worn: { s: THREE.BufferGeometry; from: THREE.Matrix4; hood: boolean }[] = [], seen = new Set<THREE.BufferGeometry>();
    group.traverse(o => partsOf.get(o as THREE.Mesh)?.((s, from) => { const hood = from === parts.head.matrixWorld; if ((hood || from === parts.body.matrixWorld) && !seen.has(s)) { seen.add(s); worn.push({ s, from, hood }); } }));
    const armed = [parts.armL, parts.armR].flatMap((arm, i) => [0.45, 0.6, 0.75, 0.9, 1].map(t => new THREE.Vector3(i ? FIST[0] : -FIST[0], FIST[1], FIST[2]).multiplyScalar(t).applyMatrix4(arm.matrixWorld)));
    for (const { s, from, hood } of worn) {
      // How far out it goes in each direction from its middle.
      const at = s.getAttribute('position'), mid = new THREE.Vector3(), wide = new Map<number, number>(), key = (v: THREE.Vector3) => Math.round(Math.acos(v.y / (v.length() || 1)) * 9) * 100 + (Math.round(Math.atan2(v.z, v.x) * 9) + 56) % 56;
      s.computeBoundingBox(); s.boundingBox!.getCenter(mid);
      for (let i = 0; i < at.count; i++) { const k = key(p.fromBufferAttribute(at, i).sub(mid)); wide.set(k, Math.max(wide.get(k) ?? 0, p.length())); }
      to.copy(from).invert(); const look = (which: 0 | 1 | 2) => { p.applyMatrix4(to).sub(mid); const r = wide.get(key(p)); if (r !== undefined) near[which] = Math.min(near[which], p.length() - r); };
      for (let i = 0; i < spots.count; i++) { p.fromBufferAttribute(spots, i).applyMatrix4(joint.matrixWorld); look(hood ? 1 : 0); }
      if (hood) for (const a of armed) { p.copy(a); look(2); }
    }
    return near;
  }
  private limbs(figure: Figure): Record<string, number[]> {
    const { group, up, parts, held, sleeve, bowSleeve, cloth } = figure;
    group.updateMatrixWorld(true);
    const at = (from: THREE.Object3D, x: number, y: number, z: number) => away.set(x, y, z).applyMatrix4(from.matrixWorld).sub(group.position).divideScalar(SIZE).toArray();
    const [x, y, z] = FIST, draws = sleeve?.group.visible ? sleeve.arm.places : null, hand = draws ? at(up, ...draws.hand.toArray()) : at(parts.armR, x, y, z), arm = draws && held?.string.length ? at(up, ...draws.elbow.toArray()) : at(parts.armR, 0, 0, 0);
    return {
      body: group.position.clone().divideScalar(SIZE).toArray(), chest: at(up, 0, 24, 0), head: at(parts.head, 0, 8, 6), 'left hand': bowSleeve?.group.visible ? at(up, ...bowSleeve.arm.places.hand.toArray()) : at(parts.armL, -x, y, z), 'right hand': hand, 'right arm': arm, 'left foot': at(parts.left, 0, 0, 3), 'right foot': at(parts.right, 0, 0, 3),
      reach: [parts.armL.scale.y, parts.armR.scale.y, held ? at(held.joint, 0, -LOWER / SIZE, 0).reduce((sum, v, i) => Math.hypot(sum, v - hand[i]!), 0) : 0],
      ...(held ? { grip: at(held.joint, 0, 0, 0), 'weapon tip': at(held.joint, 0, tipOf(held.item) / SIZE, 0), lowest: this.lowest(held.joint, group), ...(kinOf(held.item) === 'greatsword' ? { through: this.besideSword(held, figure) } : {}), ...(sleeve?.group.visible && held.string.length ? { face: [0, this.besideFace(held, parts.head), 0], robe: [...this.besideBody(held, group, parts), Math.max(held.pushed.much, held.pushed.up), this.offPlumb(held)] } : {}) } : {}),
      ...Object.fromEntries(cloth.ends.map((p, i) => [`scarf ${i + 1}`, at(parts.tail, p.x, p.y, p.z)])),
    };
  }
  /** How many degrees the line between both ends of a bow is off upright, in the world. */
  private offPlumb({ shape, joint }: Held): number {
    const at = shape.getAttribute('position'), top = new THREE.Vector3(0, -Infinity, 0), low = new THREE.Vector3(0, Infinity, 0), p = new THREE.Vector3();
    for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); if (p.y > top.y) top.copy(p); if (p.y < low.y) low.copy(p); }
    top.applyMatrix4(joint.matrixWorld).sub(low.applyMatrix4(joint.matrixWorld));
    return THREE.MathUtils.radToDeg(Math.acos(top.y / top.length()));
  }
  /** Both hands on what they carry, at the height of its rim, so that it tips between them like on an axle. */
  private withBoth(up: THREE.Group, parts: Record<Part, THREE.Group>, joint: THREE.Group, { ahead, high, tip, much }: NonNullable<Pose['both']>, folds: number) {
    up.updateMatrix();
    joint.quaternion.copy(up.quaternion).invert().multiply(aim.setFromAxisAngle(SIDEWAYS, tip));
    tie.set(0, high, ahead).applyMatrix4(fromUp.copy(up.matrix).invert());
    joint.position.set(0, RIM.under, 0).applyQuaternion(joint.quaternion).add(tie);
    for (const side of [-1, 1]) {
      const arm = side < 0 ? parts.armL : parts.armR, to = fold3.set(side * RIM.wide, 0, 0).applyQuaternion(joint.quaternion).add(tie), from = bent(away.set(-side * SHOULDER[0], SHOULDER[1], SHOULDER[2]), folds);
      to.sub(from);
      const long = Math.min(1.75, Math.max(0.7, to.length() / Math.hypot(...FIST)));
      arm.position.lerp(from, much);
      aim.setFromUnitVectors(from.set(side * FIST[0], FIST[1] * long, FIST[2]).normalize(), to.normalize());
      arm.scale.lerp(from.set(1, long, 1), much); arm.quaternion.slerp(aim, much);
    }
  }
  /** What only the ways of moving on trial have. */
  private more(up: THREE.Group, parts: Record<Part, THREE.Group>, { side, x, z, give, free, feet }: More, sway: number, folds: number) {
    up.position.x = x; up.position.z = z; up.rotation.z += side; given(up.scale, give);
    // Their steps go before those of a swing.
    [parts.left, parts.right].forEach((foot, i) => { const [fx, fy, fz, turn] = feet[i]!, still = 1 - sway; foot.position.x += fx * still; foot.position.y += fy * still; foot.position.z += fz * still; foot.rotation.y += turn * still; });
    if (free.much > 0.001) {
      const arm = parts.armR;
      aim.setFromEuler(angles.set(-free.elev, free.yaw, 0, 'YXZ')).premultiply(fold.copy(up.quaternion).invert());
      arm.scale.lerp(fold3.set(1.08, free.far, 1.08), free.much);
      away.set(0.4 * 1.08, -8.4 * free.far, 3.4 * 1.08);
      aim.multiply(rest.setFromUnitVectors(away.normalize(), AHEAD));
      arm.quaternion.slerp(aim, free.much);
      arm.position.lerp(bent(fold3.set(-SHOULDER[0], SHOULDER[1], SHOULDER[2]), folds), free.much);
    }
  }
  /** Steps while walking. ahead and side: which way they go, seen from the way they look: 1, 0 is straight ahead and -1, 0 backwards. Standing still, they breathe and look around. Arms are put up for a fight. */
  /** Where the other of two blades hangs: like the first, on the other side, and a little further out, so that they cross. */
  private crossed(twin: THREE.Object3D, worn: Lies, folds: number) {
    bent(mirrorThing.position.copy(worn.at), folds); mirrorThing.quaternion.copy(worn.turn).premultiply(fold.setFromAxisAngle(SIDEWAYS, folds));
    twin.position.copy(mirrorThing.position).setX(-mirrorThing.position.x); twin.position.z -= 1.5; twin.quaternion.copy(flipped(mirrorThing.quaternion));
  }
  /** Holds the other of two blades in the other hand. The arm goes with it, whatever else it was told. swings: how far it swings along with the steps, in radians. */
  private other(up: THREE.Object3D, armR: THREE.Object3D, twin: THREE.Object3D, other: Other | null, worn: Lies, drawn: number, folds: number, swings: number) {
    const usual = flipped(calmArm.copy(armR.quaternion)), arm = mirrorArm, thing = mirrorThing;
    bent(arm.position.set(...SHOULDER), folds);
    reach(other ? inMirror(other) : CARRY, flipped(mirrorBody.copy(up.quaternion)), arm, thing);
    if (swings) { fold.setFromAxisAngle(SIDEWAYS, swings); arm.quaternion.premultiply(fold); thing.position.sub(arm.position).applyQuaternion(fold).add(arm.position); thing.quaternion.premultiply(aim.identity().slerp(fold, WRIST)); }
    if (drawn < 1) {
      const over = drawn * drawn * (3 - 2 * drawn);
      thing.position.lerpVectors(worn.at, away.copy(thing.position), over); thing.position.x -= Math.sin(over * Math.PI) * 6; turnedOn(thing.quaternion, worn.turn, over, twin);
      const to = away.copy(thing.position).sub(arm.position), long = Math.min(1.7, Math.max(0.8, to.length() / 9.1));
      arm.scale.set(1.08, long, 1.08); aim.setFromUnitVectors(fold3.set(-0.43, -8.4 * long, 3.67).normalize(), to.normalize()); arm.quaternion.copy(usual).slerp(aim, Math.min(1, drawn * 2.8));
    }
    shouldered(arm, -1, drawn, folds);
    armR.position.copy(arm.position).setX(-arm.position.x); armR.scale.copy(arm.scale); armR.quaternion.copy(flipped(arm.quaternion));
    twin.position.copy(thing.position).setX(-thing.position.x); twin.quaternion.copy(flipped(thing.quaternion));
  }
  private pose({ up, parts, stride, sway, duck, held: thing, carried, quiver, shield, sleeve, bowSleeve, wears }: Figure, time: number, held: Pose | null, drawn: number, ahead: number, side: number, guard: Person['shield'], /** How strong the light on their weapon is. */ much = 1) {
    const { lean = 0, twist = 0, drop = 0, bend: folds = 0, hop = 0, stride: stance = 0, arms = [REST, REST], more, flies = 0 } = held ?? {}, set = stance * 4.5 * (1 - sway);
    const swing = Math.sin(stride) * sway, lift = Math.cos(stride) * sway, swings = GAITS.on ? -0.7 * CALM_WALK.arms : 0.4;
    // Sideways the feet close and open instead of passing each other, and they point a little that way. Going backward they point the other way, and turn there as the way changes.
    parts.left.position.set(-3.2 + swing * side * 2, Math.max(0, -lift) * 2.6 + hop, swing * ahead * 4.4 + set);
    parts.right.position.set(3.2 - swing * side * 2, Math.max(0, lift) * 2.6 + hop, -swing * ahead * 4.4 - set);
    parts.left.rotation.y = parts.right.rotation.y = side * Math.max(-1, Math.min(1, (ahead + 0.2) * 4)) * 0.6 * sway;
    // In the air the toes hang down.
    parts.left.rotation.x = parts.right.rotation.x = 0.6 * Math.min(1, hop / 5);
    up.position.y = hop - drop + Math.abs(swing) * 1.6 + (1 - sway) * Math.sin(time * 2) * 0.35;
    up.position.x = up.position.z = 0; up.scale.set(1, 1 - duck * 0.2, 1);
    up.rotation.set(0.07 * sway * ahead + lean + duck * 0.45, twist, swing * 0.05 - 0.07 * sway * side);
    arms.forEach(({ up: raised, out }, i) => {
      const side = i ? 1 : -1, arm = i ? parts.armR : parts.armL, far = Math.max(0, out), back = Math.max(0, -out);
      // The arm always starts at the shoulder. It stretches to throw a fist, which goes straight ahead however far the body has turned, and swings down and back to draw one.
      arm.rotation.set(side * swing * ahead * swings * (1 - raised) - (1.75 - far * 0.25) * (1 - back * 1.1) * raised, side * -0.35 * raised * (1 - far) - twist * Math.min(1, far), 0, 'YXZ');
      bent(arm.position.set(side * (7 - raised * 1.4), 21, 1.5 - raised * 0.7), folds);
      arm.scale.set(1 + far * 0.2, 1 + far * 0.4, 1 + far * 0.2);
    });
    if (more) this.more(up, parts, more, sway, folds);
    // Stretched out in the air, the feet are at the end of the robe, wherever the body is.
    if (flies > 0) for (const [foot, x] of [[parts.left, -2.6], [parts.right, 2.6]] as const) { foot.position.lerp(away.set(x, up.position.y - Math.cos(lean), up.position.z - 1.5 * Math.sin(lean)), flies); foot.rotation.x += (lean - foot.rotation.x) * flies; foot.rotation.y *= 1 - flies; }
    if (carried && held?.both) this.withBoth(up, parts, carried.joint, held.both, folds);
    if (shield && guard) {
      // Raised, the forearm lies across the chest, whichever way the body has turned. A blow pushes it back toward them.
      const arm = parts.armR, k = guard.up * guard.up * (3 - 2 * guard.up);
      aim.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -twist).multiply(SHIELD.raised);
      arm.quaternion.slerp(aim, k); arm.position.lerp(bent(away.copy(SHIELD.shoulder), folds), k); arm.position.z -= guard.hit * 2.2;
      arm.scale.lerp(away.set(1, 1, 1), k);
      // The shield and its straps are fixed to the arm. Only the straps' hold turns a little, so that the tip stays up.
      aim.copy(arm.quaternion).multiply(HANGS);
      for (const [part, out] of [[shield.joint, SHIELD.out], [shield.straps, 0]] as const) part.position.set(out, SHIELD.down, 0).applyQuaternion(aim).add(arm.position);
      shield.straps.quaternion.copy(aim);
      shield.joint.quaternion.copy(aim).multiply(fold.setFromAxisAngle(SIDEWAYS, SHIELD.roll[0] + (SHIELD.roll[1] - SHIELD.roll[0]) * k)).multiply(OUTWARD);
    }
    if (carried && !held?.both) {
      // Placed after the arm in the same frame, so that it never leaves the fist. It isn't a part of the arm, which would stretch it in a punch.
      const { joint, turn } = carried, { position, quaternion, scale } = parts.armR;
      joint.position.set(...FIST).multiply(scale).applyQuaternion(quaternion).add(position);
      joint.quaternion.identity().slerp(quaternion, WRIST).multiply(LEAN).multiply(turn);
    }
    const bow = !!thing?.string.length, open = bow ? (more?.open ?? 0) * drawn : 0;
    parts.body.scale.set(1 + OPENS.chest * open, 1, 1 + OPENS.deep * open);
    const worn = thing && wornAt(thing.item, wears);
    // The string can be taken a moment before the bow is all the way in front.
    const taken = clamp((drawn - 0.6) / 0.4);
    parts.armR.visible = true; if (sleeve && bowSleeve) { sleeve.group.visible = bowSleeve.group.visible = false; parts.armL.visible = true; }
    if (thing?.string.length) bend(thing.string, thing.limbs, (held?.blade?.pull ?? 0) * taken);
    if (thing?.twin && drawn <= 0) { this.crossed(thing.twin, worn!, folds); thing.twinShine.visible = false; }
    if (thing && drawn <= 0) { bent(thing.joint.position.copy(worn!.at), folds); thing.joint.quaternion.copy(worn!.turn).premultiply(fold.setFromAxisAngle(SIDEWAYS, folds)); thing.shine.visible = false; }
    if (thing && drawn > 0) {
      const usual = calmArm.copy(parts.armL.quaternion), { yaw, elev, wrist, roll, far, straight, hands, slide = 0, second, fingers = 0, hand: free, loose: calm = 0, relaxed = 0 } = held?.blade ?? CARRY;
      bent(parts.armL.position.set(SHOULDER[0] * (1 + OPENS.shoulders * open), SHOULDER[1], SHOULDER[2]), folds);
      reach({ yaw, elev: elev + Math.sin(time * 2) * 0.02 * calm, wrist: wrist + lift * 0.05 * calm, roll, far, straight, hands, slide }, up.quaternion, parts.armL, thing.joint);
      if (relaxed > 0) layAcross(thing.joint, parts.armL, relaxed, folds);
      let leans = 0;
      if (bow) {
        const sky = standsUp(thing.joint, up, thing.steps, held?.blade?.kicks ?? 0), { pushed: was } = thing, gone = Math.max(0, time - was.at), goes = (from: number, to: number) => to + (from - to) * Math.exp(-gone / (to > from ? ROBE.there : ROBE.back));
        leans = -leansOf(thing.item as WeaponName) - SKY.leans * sky; thing.joint.quaternion.multiply(fold.setFromAxisAngle(SIDEWAYS, leans));
        const lifts = liftOf(thing.joint, thing.shape, up, thing.steps); was.up = goes(was.up, lifts);
        pushed.set(0, 1, 0).applyQuaternion(fold.copy(up.quaternion).multiply(thing.steps.turn).invert()).multiplyScalar(was.up); thing.joint.position.add(pushed);
        flat.set(1, 0, 0).applyQuaternion(thing.joint.quaternion);
        const needs = offRobe(thing.joint, thing.shape, flat); was.much = goes(was.much, needs); was.at = time;
        thing.joint.position.addScaledVector(flat, was.much); pushed.addScaledVector(flat, was.much);
      }
      if (calm > 0) {
        // The arm swings as in any walk, and the wrist takes up part of it.
        fold.setFromAxisAngle(SIDEWAYS, -swing * ahead * swings * calm);
        parts.armL.quaternion.premultiply(fold);
        thing.joint.position.sub(parts.armL.position).applyQuaternion(fold).add(parts.armL.position);
        thing.joint.quaternion.premultiply(aim.identity().slerp(fold, WRIST));
      }
      // Each time it is put away it takes the short way up, whatever way it came out.
      if (drawn >= 1 && isSheathed(thing.item)) sides.delete(thing.joint);
      if (drawn < 1 && thing.string.length) overShoulder(thing.joint, worn!, parts.armL, usual, drawn);
      else if (drawn < 1) {
        // On its way between the back and the hand: over the shoulder, with the arm reaching for the grip.
        const { position: at, quaternion: way } = thing.joint;
        const over = drawn * drawn * (3 - 2 * drawn); // it sets off and arrives softly
        if (isSheathed(thing.item)) overHead(thing.joint, worn!, drawn, yaw, turnedOn);
        else {
          at.lerpVectors(worn!.at, away.copy(at), over); at.y += Math.sin(over * Math.PI) * (thing.twin ? 0 : 9); at.x -= Math.sin(over * Math.PI) * (thing.twin ? 6 : 9);
          turnedOn(way, worn!.turn, over, thing.joint);
        }
        const to = away.copy(at).sub(parts.armL.position), long = Math.min(1.7, Math.max(0.8, to.length() / 9.1));
        parts.armL.scale.set(1.08, long, 1.08);
        aim.setFromUnitVectors(fold3.set(-0.43, -8.4 * long, 3.67).normalize(), to.normalize());
        parts.armL.quaternion.copy(usual).slerp(aim, isSheathed(thing.item) ? smooth(drawn / LETS_GO) : Math.min(1, drawn * 2.8)); // any faster and it is at the grip within one picture
      }
      // Before the other hand takes hold. The steps aren't known yet, so it stays a little higher.
      if (!held?.lie && (kinOf(thing.item) === 'greatsword' || thing.item === 'edelweiss_spear')) clears(up, thing.joint, thing.shape, slide / SIZE, (1 - (held?.strikes ?? 0)) * inHand(drawn), CLEAR.high + 1, hop - drop);
      // The other hand comes to the grip while the weapon is still on its way, and doesn't hop there at the end.
      const joins = clamp((drawn - 0.3) / 0.7), holds = joins * joins * (3 - 2 * joins);
      if (kinOf(thing.item) === 'greatsword' && holds > 0) {
        // The other hand holds on to the grip too, wherever the blade goes. Over the head both hands meet at the middle of the staff, or the arms would cross while it twirls.
        const over = thing.item === 'storm_staff' ? Math.min(1, Math.max(0, ((hands?.elev ?? 0) - 0.2) / 0.7)) : 0;
        holdOn(parts.armR, away.set(0, -(thing.item === 'storm_staff' ? Math.min(0.86, slide + APART * (1 - 0.85 * over)) : lowerOn(thing.item)) / SIZE, 0).applyQuaternion(thing.joint.quaternion).add(thing.joint.position), holds, folds, 1.75 + 1.2 * over);
      }
      if (thing.item === 'edelweiss_spear' && holds > 0) {
        const shaft = away.set(0, 1, 0).applyQuaternion(thing.joint.quaternion), front = fold3.copy(SLIDES.front).setX(SLIDES.front.x + SLIDES.across * smooth(yaw / 0.8)).applyQuaternion(fold.copy(up.quaternion).invert());
        const slid = Math.min(SLIDES.to, Math.max(SLIDES.from, front.sub(thing.joint.position).dot(shaft) * SIZE)) / SIZE, far = slid + (belly.distanceTo(pocket) - slid) * relaxed;
        holdOn(parts.armR, shaft.multiplyScalar(far).add(thing.joint.position), holds, folds, 2);
        if (sleeve && relaxed * holds > 0.02) {
          // The hand stays where it is, and the elbow goes to the ribs.
          const { position, quaternion, scale } = parts.armR, hand = handAt.set(...FIST).multiply(scale).applyQuaternion(quaternion).add(position);
          sleeve.arm.curve(position, elbowAt.copy(position).lerp(hand, 0.45).lerp(bent(fold3.set(ACROSS.elbow, ACROSS.ribs, 1), folds), relaxed * holds), hand);
          sleeve.group.visible = true; parts.armR.visible = false;
        }
      }
      if (thing.item === 'bellringer' && holds > 0) holdOn(parts.armR, away.set(0, -5.5, 0).applyQuaternion(thing.joint.quaternion).add(thing.joint.position), holds, folds, 2.6);
      if (thing.item === 'bellringer' && sleeve && holds > 0.02) {
        around(parts.armR, sleeve.arm, holds, folds);
        sleeve.group.visible = true; parts.armR.visible = false;
      }
      if (second && holds > 0) holdOn(parts.armR, away.set(0, second.at / SIZE, 0).applyQuaternion(thing.joint.quaternion).add(thing.joint.position), second.firm * holds, folds);
      // The hand goes to the string itself, so that it is always drawn straight back. Once it has let go it has a way of its own.
      if (sleeve && thing.string.length && fingers * taken > 0) {
        // The bow may lean over, but the arm that draws it doesn't.
        const way = drawsBy.copy(thing.joint.quaternion).multiply(fold.setFromAxisAngle(SIDEWAYS, -leans)), much = fingers * taken;
        drawWith(parts.armR, sleeve.arm, (free ? away.set(-free[0], free[1], free[2]).divideScalar(SIZE) : away.copy(mid).multiply(thing.joint.scale)).applyQuaternion(way).add(thing.joint.position), pullsBack.set(-1, 0, 0).applyQuaternion(way), upward.set(0, 1, 0).applyQuaternion(way), held?.blade?.elbow ?? EASY, much, folds, open, time);
        sleeve.group.visible = true; parts.armR.visible = false;
      }
      if (bowSleeve && bow) {
        // Nearly straight, with the elbow a little low and outward.
        const { position, quaternion, scale } = parts.armL, hand = handAt.set(-FIST[0], FIST[1], FIST[2]).multiply(scale).applyQuaternion(quaternion).add(position); if (drawn >= 1) hand.add(pushed); comesFrom(parts.armL, hand);
        bowSleeve.arm.curve(position, elbowAt.copy(position).add(hand).multiplyScalar(0.5).add(fold3.set(-0.8, -1.1, 0)), hand);
        bowSleeve.group.visible = true; parts.armL.visible = false;
      }
      if (!bow) { shouldered(parts.armL, -1, drawn, folds); if (parts.armR.visible && !carried && !shield) shouldered(parts.armR, 1, drawn, folds); }
      // The other arm can come to the grip from almost the opposite way, and would turn over within one picture.
      if (!bow) { let arm = helping.get(parts.armR); if (!arm) helping.set(parts.armR, arm = new Steady()); if (!passing.alone && (drawn < 1 || thing.item === 'storm_staff')) arm.to(parts.armR.quaternion, passing.took); else helping.delete(parts.armR); }
      if (thing.twin) this.other(up, parts.armR, thing.twin, held?.blade?.other ?? null, worn!, drawn, folds, calm * swing * ahead * swings);
      const glow = (held?.blade?.glow ?? 0) * much;
      thing.twinShine.visible = glow > 0.01;
      thing.shine.visible = glow > 0.01;
      if (glow > 0.01) for (const paint of thing.paints) paint.color.set(held?.blade?.light ?? 0xffffff);
      thing.paints[0].opacity = glow * 0.85; thing.paints[1].opacity = glow * 0.4;
    }
    // What hangs on the back goes along with it, and the head stays up a little, to see where they strike.
    for (const [part, at] of [[parts.head, JOINTS.head], [parts.tail, JOINTS.tail]] as const) bent(part.position.set(...at), folds);
    parts.tail.rotation.x = folds;
    if (quiver) { bent(quiver.joint.position.copy(QUIVER.at), folds); quiver.joint.quaternion.copy(QUIVER.turn).premultiply(fold.setFromAxisAngle(SIDEWAYS, folds)); }
    if (thing) { bent(thing.back.position.copy(worn!.at), folds); thing.back.quaternion.copy(worn!.turn).premultiply(fold.setFromAxisAngle(SIDEWAYS, folds)); }
    parts.head.rotation.set(folds * 0.55 - 0.12 - lean * 0.5 - duck * 0.2, -twist * 0.75 + (1 - sway) * Math.sin(time * 0.8) * 0.25, 0);
    if (more && !bow) { const { head } = parts, [yaw, over, tipped] = more.head, much = more.free.much; head.rotation.set(head.rotation.x * (1 - much) + over, head.rotation.y * (1 - much) + yaw, tipped); }
    if (held && !held.lie) {
      const at = parts.head.rotation, looks = (1 - sway) * Math.sin(time * 0.8) * 0.25 * (1 - (more?.free.much ?? 0));
      at.set(at.x + steadies(up.rotation.x + folds, at.x + 0.12) * 0.8, at.y + steadies(twist, at.y - looks) + spotting(held.spin ?? 0) * (held.spots ?? 1) + (held.seeks ?? 0), at.z + steadies(up.rotation.z, at.z));
      // Whoever aims a bow looks along the arrow, over the shoulder, however far the body is turned.
      if (bow) { const [yaw, nods, tips] = more?.head ?? [0, 0, 0]; parts.head.quaternion.slerp(aim.setFromEuler(angles.set(at.x + nods, Math.max(-1.45, Math.min(1.45, yaw - twist)), tips, 'YXZ')), drawn); }
    }
  }
}

// How the Wooden Bow looks: the string and what lies on it, and arrows that fly with a thread behind them and stick in the ground. See rules/features/bow.ts.
import { kinOf, moveIn, WEAPONS } from '../../../rules/features/combat';
import * as THREE from 'three';
import { HUGE, BOW, volleyOf, type BowNews } from '../../../rules/features/bow';
import { HOP } from '../../../rules/features/crossbow';
import { css, NIGHT_HIT, NIGHTGLASS } from '../../makings/nightglass';
import { fourOf, swapped } from '../../makings/mix';
import { burningArrows, type Burning } from '../../pack/arrow-fire';
import type { Element } from '../../pack/look';
import { clamp } from '../../../rules/numbers';
import { bowOf, type SeenArrow } from '../../bow';
import { elementsOf } from '../../elements';
import { fightOf, msOf, whenOf, type Swing } from '../../fight';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { tuned } from '../../tune';
import { DEEP_LIGHT, Ether, GUST_LASTS, WAKE_LASTS } from '../ether';
import { GREAT_LONG, greatArrow, willowArrow } from '../gear/worn';
import { Batch } from '../ink';
import { yours } from '../mountain/ground';
import { carriedOn, nocks, SIZE, tipOf } from '../people';
import { looseAt, pullOf } from './bow-pose';
import { bossCore, coresOf, Stuck } from './cores';
import type { FeatureView, Scene } from './scene';
import { tintOf } from '../wind/looks';
import { airOf } from '../wind/wind';
import { actor, hush, isQuiet, share, small } from '../../others';

/** birch: the arrows of the Emberwood Greatbow, which have a shape of their own whatever is on them. */
type Look = Element | 'none' | 'honey' | 'glass' | 'birch' | 'rose';
/** Those that are mixed by rules (client/makings/). */
const LATER = ['frost', 'wind', 'shadow', 'radiance'] as const, LOOKS: readonly Look[] = ['none', 'honey', 'glass', 'birch', 'rose', 'fire', 'lightning', 'life', ...LATER];
const byRule = <T,>(make: (four: ReturnType<typeof fourOf>) => T) => Object.fromEntries(LATER.map(e => [e, make(fourOf(e))])) as Record<(typeof LATER)[number], T>;
/** What flies behind an arrow, from the edge in. */
const TRAILS: Record<Look, readonly string[]> = { none: ['#3a7f86', '#9be0d2', '#f7fff4'], honey: ['#8a5240', '#f2be55', '#fff3dc'], glass: [css(NIGHT_HIT[0]), css(NIGHT_HIT[2]), css(NIGHT_HIT[3])], birch: ['#8d7f86', '#efe6d8', '#fffdf6'], rose: ['#d9618f', '#f5a3c0', '#fff3f5'], fire: ['#8f2b1c', '#ff8a3c', '#ffe28a'], lightning: ['#27407f', '#86c4f8', '#f4fbff'], life: ['#22624c', '#83ea3e', '#f3ffc9'], ...byRule(([deep, middle, , core]) => [deep, middle, core].map(c => `#${c.toString(16).padStart(6, '0')}`)) };
export const GLOWS: Record<Look, number> = { none: 0xf7fff4, honey: 0xffe2a8, glass: NIGHTGLASS.EDGE, birch: 0xfffaee, rose: 0xffe3ea, fire: 0xff9a4a, lightning: 0xb4dcff, life: 0xb6f27a, ...byRule(([, middle]) => middle) };
/** From the camera into the world. */
export const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'))), UP = new THREE.Vector3(0, 1, 0);
/** How long an arrow is, how high it leaves, how much it rises for each tile, and how deep it goes into the ground. */
const LONG = 0.78, HIGH = 0.72, RISE = 0.13, DEEP = 0.1;
/** Its tip goes to the very middle of somebody, but in someone big at least this much of it still shows. */
const lengthOf = (great: boolean) => (great ? GREAT_LONG : LONG), SHOWS = 0.4, deepIn = (wide: number) => Math.max(0, wide - LONG + SHOWS);
/** An arrow that this browser saw hit stays there so long for the server to say the same, and one that the server never mentions is gone after so long, in milliseconds. */
const WAITS = 350, ALONE = 1500;
/** The server's word of a shot can come so much before the string goes here, in milliseconds. */
const EARLY = 80;
/** How long an arrow takes to settle in whoever it hit, in milliseconds. */
const SETTLES = 50;
const MOST_TRAILS = 24;
/** The heavy arrow goes on this much further while it fades, in tiles, and takes so long for it, in milliseconds. */
const DRIFTS = 1.6, FADES = 230;
/** How long an arrow takes to go, in milliseconds. */
const GOES = 220;
/** Of each bow. The long shots are those that go through everybody, which only the Birch Bow has. */
type Bow = 'willow_bow' | 'ramhorn_bow' | 'emberwood_crossbow' | 'emberwood_greatbow';
const arrowsOf = (bow: Bow, far: boolean, own: { size?: number; thick?: number; long?: number; wide?: number; bigSize?: number; bigLong?: number; bigWide?: number } = {}) => tuned(bow, 'Arrows', { range: WEAPONS[bow].reach, ...(far && { bigRange: moveIn(bow, 2).reach }), speed: BOW.speed, size: 1.12, thick: 1.5, long: 3.6, wide: 0.085, snap: 1, bigSize: 1.9, bigLong: 7.5, bigWide: 0.3, ...own }, {
  range: ['Range, in tiles', 3, 48], ...(far && { bigRange: ['Last shot: range, in tiles', 3, 18] }), speed: ['Speed, in tiles for each second', 10, 80],
  size: ['Size as they fly', 0.4, 4], thick: ['Thickness as they fly', 0.5, 4], long: ['Length of the trail', 0, 10], wide: ['Width of the trail', 0, 0.5], snap: ['Snap of the air on the last shot', 0, 3],
  bigSize: [`${far ? 'Last' : 'Heavy'} shot: size`, 0.4, 5], bigLong: [`${far ? 'Last' : 'Heavy'} shot: length of the trail`, 0, 16], bigWide: [`${far ? 'Last' : 'Heavy'} shot: width of the trail`, 0, 1.2],
}, () => ranged(bow));
/** The rules of the page for trying go along with the sliders. */
function ranged(bow: Bow) {
  const { range, speed, bigRange } = ARROWS[bow], own = WEAPONS[bow] as { reach: number; moves: readonly { reach?: number }[] };
  own.reach = range; (BOW as { reach: number; speed: number }).speed = speed; (BOW as { reach: number }).reach = range;
  if (bigRange) own.moves[2]!.reach = bigRange;
}
const ARROWS = { willow_bow: arrowsOf('willow_bow', false), ramhorn_bow: arrowsOf('ramhorn_bow', true, { bigSize: 1.5, bigLong: 6.5, bigWide: 0.2 }),
  // Bolts are short and thick.
  emberwood_crossbow: arrowsOf('emberwood_crossbow', false, { size: 0.82, thick: 2.2, long: 2.6, wide: 0.075, bigSize: 1.7, bigLong: 6, bigWide: 0.34 }),
  // Its arrows are as long as a spear, and turn to light as they leave.
  emberwood_greatbow: arrowsOf('emberwood_greatbow', false, { bigSize: 1.5, bigWide: 0.62 }) };
/** How fast an arrow of the greatbow spins, in radians for each tile, and how far above and beside the fist it lies, in tiles, so that it goes through neither the hand nor the bow. */
const SPIN = 1.5, SHELF = { up: 0.075, beside: 0.06 };

/** Which way an arrow of the greatbow points on the string. way: from the string to the fist. */
const onShelf = ({ nock, grip }: { nock: THREE.Vector3; grip: THREE.Vector3 }, way: THREE.Vector3) => { const aside = new THREE.Vector3(way.z, 0, -way.x).normalize(); return way.copy(grip).addScaledVector(UP, SHELF.up).addScaledVector(aside, SHELF.beside).sub(nock).normalize(); };
/** Where the tip of the arrow on someone's greatbow is, and the height at which it flies on from there. */
export const GREAT_HIGH = HIGH;
/** The move of its right click, which comes after the three of the combo. */
export const RIGHT = 3;
/** How much larger the arrow of its right click is, and how far its light winds out to each side, in tiles. */
const STRONG = { size: 1.3, wide: 0.95 };
/** The same for the third arrow of its combo, whose light is white, broad and straight. */
const FINALE = { size: 1.45, wide: 1.05 };
export function greatTip(game: Game, out: THREE.Vector3, who = game.you) {
  const held = nocks.get(who), person = game.people.get(who); if (!held || !person) return null;
  const way = onShelf(held, held.grip.clone().sub(held.nock)); return out.copy(held.nock).add({ x: person.shown.x, y: 0, z: person.shown.z }).addScaledVector(way, GREAT_LONG);
}

interface Line { ribbon: Ribbon; look: Look; busy: boolean; /** Somebody else's. */ quiet: boolean }
interface Mark { at: number; ms: number; show: (q: number, ribbon: Ribbon) => void; line: Line }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), state = bowOf(game);
  const roseBolt = willowArrow(undefined, true), solid = new Batch(willowArrow()), hot = new Map(LOOKS.map(l => [l, l === 'birch' ? new Batch(greatArrow()) : l === 'rose' ? new Batch(roseBolt) : new Batch(willowArrow(GLOWS[l]), true)]));
  const greats = new Map<Look, THREE.BufferGeometry>(), greatOf = (look: Look) => greats.get(look) ?? greats.set(look, greatArrow(look === 'birch' ? undefined : GLOWS[look], true)).get(look)!;
  group.add(solid.group, ...[...hot.values()].map(b => b.group));
  const lines: Line[] = [], marks: Mark[] = [];
  /** Lines are kept and used again, because there can be many at once. */
  const lineOf = (look: Look): Line | null => {
    let line = lines.find(l => !l.busy && l.look === look && l.quiet === isQuiet());
    if (!line) { if (lines.filter(l => l.look === look).length >= MOST_TRAILS) return null; line = { ribbon: new Ribbon(TRAILS[look]), look, busy: false, quiet: isQuiet() }; line.ribbon.mesh.visible = false; group.add(line.ribbon.mesh); lines.push(line); }
    line.busy = true; return line;
  };
  const mark = (look: Look, at: number, ms: number, show: Mark['show']) => { const line = lineOf(look); if (line) marks.push({ at, ms, show, line }); };
  const lookOf = (a: SeenArrow): Look => (a.by === game.you ? swapped.element : null) ?? a.element ?? plainOf(fight.weaponOf(a.by), a.ray);
  const plainOf = (weapon: string, ray: boolean): Look => (weapon === 'emberwood_greatbow' ? 'birch' : weapon === 'emberwood_crossbow' ? 'rose' : ray && weapon === 'ramhorn_bow' ? 'honey' : 'none');
  const paceOf = (by: number) => { const weapon = fight.weaponOf(by); return Object.hasOwn(ARROWS, weapon) ? ARROWS[weapon as Bow] : ARROWS.willow_bow; };
  const speedOf = (a: SeenArrow) => (a.heavy ? BOW.heavy.speed : BOW.speed);
  const flown = (a: SeenArrow, now: number) => Math.max(0, Math.min(a.meets?.far ?? a.far, (now - a.at) / 1000 * speedOf(a)));
  /** The tip of an arrow this far along. It flies in one curve, as thrown things do. A tree or a wall may stop it before the curve is over, and then it stays up there. */
  const course = (a: SeenArrow, far: number) => { if (a.heavy) return new THREE.Vector3(a.x + Math.sin(a.dir) * far, HIGH, a.z + Math.cos(a.dir) * far); const all = Math.max(a.far, BOW.reach), q = far / all, up = (a.ray ? RISE * 0.5 : RISE) * all; return new THREE.Vector3(a.x + Math.sin(a.dir) * far, HIGH + up * q - (HIGH + DEEP + up) * q * q, a.z + Math.cos(a.dir) * far); };
  /** How much of its start beside the course is left this far along. It goes over in a straight line all the way to its end: a quick turn onto the course looks like a wobble. */
  const joins = (a: SeenArrow, far: number) => clamp(1 - far / Math.max(1, a.far));
  const tip = (a: SeenArrow, far: number) => course(a, far).addScaledVector(a.aside, joins(a, far));
  const along = (a: SeenArrow, far: number) => tip(a, far + 0.05).sub(tip(a, Math.max(0, far - 0.05))).normalize();
  /** Moves an arrow over to begin where it was drawn. */
  const setOff = (a: SeenArrow, from: THREE.Vector3, far: number) => { a.aside.copy(from).sub(course(a, far)).divideScalar(Math.max(0.25, joins(a, far))); };
  /** Where an arrow on its way is about to stop in somebody, as this browser sees it. */
  const meeting = (a: SeenArrow, from: number, to: number) => {
    let found: { far: number; who: number; ends: number } | null = null;
    const look = (who: number, x: number, z: number, wide: number, body = 0) => {
      if (a.past.has(who)) return;
      const dx = x - a.x, dz = z - a.z, on = dx * Math.sin(a.dir) + dz * Math.cos(a.dir), off = Math.abs(dx * Math.cos(a.dir) - dz * Math.sin(a.dir));
      if (off >= wide) return;
      const far = Math.max(0, on - Math.sqrt(wide * wide - off * off));
      if (on > from && far <= to && far < (found?.far ?? 1e9)) found = { far, who, ends: Math.max(far, on - deepIn(body)) };
    };
    for (const imp of fight.imps.values()) if (fight.standing(imp)) look(imp.id, imp.x, imp.z, a.heavy ? BOW.heavy.wide : BOW.wide);
    if (fight.boss) look(-1, fight.boss.x, fight.boss.z, fight.boss.radius + (a.heavy ? BOW.heavy.wide : BOW.wide), fight.boss.radius);
    return found as { far: number; who: number; ends: number } | null;
  };
  /** An arrow that is stuck in somebody: its tip, and which way it points. It goes along with the body, however that moves. */
  const lodged = (a: SeenArrow) => {
    const s = a.stuck!, core = s.imp !== null ? coresOf(game).foe(s.imp) : s.boss ? bossCore(game) : null;
    if (core) { const { at, way, wide } = s.in.in(core, group); s.way.copy(way); s.at.copy(at).addScaledVector(way, -deepIn(wide)); }
    return { at: s.at.clone(), way: s.way.clone() };
  };
  /** It goes into somebody. turn: which way it points, measured from the way a small enemy faces. All of them meet in the middle, each from a slightly different side, so that they don't cover each other. */
  const lodge = (a: SeenArrow, who: number | null, at: { x: number; z: number }, turn: number) => {
    const imp = who !== null && who >= 0 ? fight.imps.get(who) : undefined, big = who === -1, core = imp ? coresOf(game).foe(imp.id) : big ? bossCore(game) : null, nth = Math.abs(a.id), fan = (part: number) => ((nth * part) % 1) - 0.5;
    const dir = (imp ? imp.facing : 0) + turn + fan(0.618) * 0.7, dips = -0.22 + fan(0.382) * 0.5, deep = deepIn(core?.wide ?? 0.3), way = new THREE.Vector3(Math.sin(dir), dips, Math.cos(dir)).normalize();
    a.stuck = { imp: imp ? imp.id : null, boss: big, in: new Stuck(dir, dips), at: new THREE.Vector3(at.x, 0.6, at.z).addScaledVector(way, -deep), way };
    return deep;
  };
  /** Where its tip is now. */
  const rests = (a: SeenArrow, now: number) => {
    if (a.fell) return new THREE.Vector3(a.fell.x, a.fell.y + (-DEEP - a.fell.y) * clamp((now - a.fell.at) / 200) ** 2, a.fell.z);
    if (!a.stuck || !a.down) return tip(a, flown(a, now));
    const { at } = lodged(a), k = clamp((now - a.down) / SETTLES);
    return a.came && k < 1 ? a.came.at.clone().lerp(at, k) : at;
  };
  let mine = 0, last = 0;
  const made = (a: Pick<SeenArrow, 'id' | 'by' | 'element' | 'ray' | 'heavy' | 'sure' | 'x' | 'z' | 'dir' | 'far' | 'at' | 'through' | 'lies' | 'great' | 'right' | 'last'>): SeenArrow => ({ ...a, aside: new THREE.Vector3(), past: new Set(), down: 0, until: 0, meets: null, stuck: null, came: null, fell: null });
  /** The swings whose arrows are off, and what they became, until the server names them. */
  const loosed = new WeakSet<Swing>(), waiting: { by: number; at: number; arrows: SeenArrow[] }[] = [];
  /** How much of the next arrow lies on each person's string, from 0 to 1. */
  const ready = new Map<number, number>();
  const FAN = 0.11, spread = (count: number, i: number) => (count > 1 ? (i / (count - 1) - 0.5) * Math.min(0.9, count * FAN) : 0);
  const countOf = ({ weapon, move }: Swing) => (weapon === 'emberwood_crossbow' ? move > HUGE.last ? HOP.fan.length : 1 : weapon === 'ramhorn_bow' && move === 3 ? 3 : volleyOf(weapon, move).ways.length);
  /** Where the arrows on someone's string are: their tips, and which way they point. pull: they open into a fan as the string goes back. */
  const onString = (who: number, count: number, pull: number) => {
    const held = nocks.get(who), person = game.people.get(who); if (!held || !person) return []; const great = person.holds === 'emberwood_greatbow';
    const here = new THREE.Vector3(person.shown.x, 0, person.shown.z), nock = held.nock.clone().add(here), way = held.grip.clone().sub(held.nock);
    if (way.lengthSq() < 0.001) way.set(Math.sin(person.shown.facing), 0, Math.cos(person.shown.facing));
    way.normalize();
    if (great) onShelf(held, way);
    return Array.from({ length: count }, (_, i) => { const fan = way.clone().applyAxisAngle(UP, spread(count, i) * clamp(pull)); return { nock, way: fan, tip: nock.clone().addScaledVector(fan, lengthOf(great)) }; });
  };
  /** The bent line of air in front of the bow that runs out and is gone at once. */
  const burst = (look: Look, at: number, x: number, z: number, dir: number, hard: number) => {
    const side = new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir));
    if (hard > 0) mark(look, at, 110, (q, ribbon) => ribbon.show(k => { const a = (k - 0.5) * 2, out = 0.75 + q * 0.9 * hard; return new THREE.Vector3(x + Math.sin(dir) * (out - a * a * 0.22), HIGH, z + Math.cos(dir) * (out - a * a * 0.22)).addScaledVector(side, a * (0.22 + 0.4 * q) * hard); }, 0, 1, k => 0.075 * hard * (1 - q) * Math.sin(k * Math.PI), EYE));
  };
  /** The string goes: the same arrows fly off that lay on it, in this very picture. The server says a moment later what became of them. */
  const loose = (who: number, swing: Swing) => {
    const person = game.people.get(who); if (!person) return;
    // Those that go up into the sky are in right-clicks-more.ts.
    if (swing.weapon === 'ramhorn_bow' && swing.move === 3) return;
    const { weapon, move, dir } = swing, cross = weapon === 'emberwood_crossbow', shot = volleyOf(weapon, move), { heavy } = shot, ray = shot.kind === 'ray', at = who === game.you ? game.position : person.shown, reach = (moveIn(weapon, move).reach ?? WEAPONS[weapon].reach) * fight.bigOf(who), element = elementsOf(game).edges.get(who) ?? null;
    const count = countOf(swing), ways = (cross && count > 1 ? HOP.fan : shot.ways).map(a => dir + a), from = onString(who, count, 1);
    const arrows = ways.map((way, i) => {
      const beside = (i - (count - 1) / 2) * shot.beside, x = at.x + Math.cos(way) * beside, z = at.z - Math.sin(way) * beside;
      let far = 0; while (far < reach && !game.land.stopsShot(x + Math.sin(way) * (far + 0.1), z + Math.cos(way) * (far + 0.1), 0.06, weapon === 'emberwood_greatbow')) far += 0.1;
      const a = made({ id: --mine, by: who, element, ray, heavy, sure: 0, x, z, dir: way, far, at: whenOf(swing, looseAt(weapon, move)), through: shot.through, lies: BOW.fades, great: weapon === 'emberwood_greatbow', right: move === RIGHT, last: move === RIGHT - 1 });
      // Those of a fan lie on the string the other way around than they are counted.
      const spot = from.length ? from.reduce((best, o) => (Math.abs(Math.sin(Math.atan2(o.way.x, o.way.z) - way)) < Math.abs(Math.sin(Math.atan2(best.way.x, best.way.z) - way)) ? o : best)) : null;
      if (spot) setOff(a, (shot.kind === 'twin' ? from[i]! : spot).tip, 0);
      // A bolt leaves the end of the stock. Where that is counts from the ground up, as everything here does, so not twice on the mountain.
      if (cross) { const joint = carriedOn.get(who)?.joint; if (joint) { joint.updateWorldMatrix(true, false); const end = new THREE.Vector3(0, tipOf(weapon) / SIZE, 0).applyMatrix4(joint.matrixWorld); end.y -= yours.lift; setOff(a, end, 0); } }
      return a;
    });
    state.arrows.push(...arrows); waiting.push({ by: who, at: arrows[0]!.at, arrows });
    if (weapon !== 'emberwood_greatbow' && (cross ? move >= HUGE.last : move >= 2)) burst(lookOf(arrows[0]!), arrows[0]!.at, at.x, at.z, dir, (ray ? 2 : 1.25) * paceOf(who).snap);
  };

  /** The heavy arrow. It never comes down: at the end of its way it slows down and fades, and its trail with it. */
  const wakes = new Map<SeenArrow, Ether>(), idle: Record<'wake' | 'torrent' | 'comet' | 'gust', Ether[]> = { wake: [], torrent: [], comet: [], gust: [] }, lightOf = (a: SeenArrow) => (!a.great ? 'gust' : a.right ? 'torrent' : a.last ? 'comet' : 'wake');
  const turned = new THREE.Quaternion(), ghosts: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = []; let seen = 0;
  /** The air that a long shot tears open. It lies where the arrow went, along the same curve, and comes apart after it. */
  const seeds = new WeakMap<SeenArrow, number>();
  const tears = (a: SeenArrow, look: Look, wide: number, now: number, ends = a.far) => {
    const gone = (now - a.at) / 1000 * speedOf(a), all = Math.max(a.far, BOW.reach), bend = a.heavy ? 0 : (HIGH + DEEP + RISE * 0.5 * all) * (ends / all) ** 2 / 4;
    let wake = wakes.get(a); if (!wake) { wakes.set(a, wake = idle.gust.pop() ?? new Ether('gust')); if (!wake.mesh.parent) group.add(wake.mesh); }
    wake.show(tip(a, 0), tip(a, ends), wide * 1.35, EYE, { much: gone - ends < speedOf(a) * GUST_LASTS ? 1 : 0, seed: seeds.get(a) ?? seeds.set(a, Math.random() * 900).get(a)!, now, on: gone, speed: speedOf(a), bend, glow: TRAILS[look][1]!, core: TRAILS[look][2]! });
  };
  const flies = (a: SeenArrow, look: Look, far: number, now: number, own: typeof ARROWS.willow_bow) => {
    const k = a.down ? clamp((now - a.down) / FADES) : 0, stopped = a.down > 0 && game.land.stopsShot(a.x + Math.sin(a.dir) * (a.far + 0.15), a.z + Math.cos(a.dir) * (a.far + 0.15), 0.06, a.great), on = far + (stopped ? 0 : DRIFTS * (1 - (1 - k) ** 2)), strong = a.great && a.right, more = strong ? STRONG : a.great && a.last ? FINALE : null, size = 1 + (own.bigSize * (more?.size ?? 1) - 1) * clamp(far / 1.2), at = tip(a, on), way = along(a, on), start = Math.max(0, on - own.bigLong * (1 - 0.75 * k));
    let mesh = ghosts[seen++]; if (!mesh) { mesh = new THREE.Mesh(solid.shape, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true })); mesh.renderOrder = 10; group.add(mesh); ghosts.push(mesh); }
    mesh.geometry = a.great ? greatOf(look) : look === 'rose' ? roseBolt : solid.shape;
    mesh.visible = true; mesh.position.copy(at).addScaledVector(way, -lengthOf(a.great) * size); mesh.quaternion.setFromUnitVectors(UP, way); if (a.great) mesh.quaternion.multiply(turned.setFromAxisAngle(UP, on * SPIN)); mesh.scale.setScalar(size); mesh.material.opacity = (1 - k) * share(); mesh.material.color.set(look === 'none' || look === 'rose' || a.great ? 0xffffff : GLOWS[look]);
    // A great one leaves light in the air, which drifts apart after it has gone by.
    if (a.great) {
      let wake = wakes.get(a); if (!wake) { wakes.set(a, wake = idle[lightOf(a)].pop() ?? new Ether(lightOf(a))); if (!wake.mesh.parent) group.add(wake.mesh); }
      const gone = (now - a.at) / 1000 * speedOf(a) ;
      wake.show(tip(a, 0), tip(a, a.far + (stopped ? 0 : DRIFTS)), more?.wide ?? own.bigWide, EYE, { much: 1, seed: Math.abs(a.at % 977), now, on: gone, speed: speedOf(a), ...(strong && { glow: DEEP_LIGHT }), ...(look !== 'birch' && { glow: TRAILS[look][1]!, core: TRAILS[look][2]! }) });
    }
    else if (look !== 'rose') tears(a, look, own.bigWide, now, a.far + (stopped ? 0 : DRIFTS));
    else if (on > 0.05) lineOf(look)?.ribbon.show(q => tip(a, start + (on - start) * q), 0, 1, q => own.bigWide * q * (1 - k) ** 1.3, EYE);
  };

  const forget = () => { state.arrows = []; waiting.length = 0; ready.clear(); };

  return {
    group, early: true, first: () => [new Ether('wake').mesh, new Ether('torrent').mesh, new Ether('comet').mesh],
    welcome: forget,
    news(news) {
      const m = news as BowNews, now = performance.now();
      if (m.t === 'shot') {
        const swing = fight.swings.get(m.by);
        // Where the server is a moment ahead, for example when you play alone, they leave the string right now.
        if (swing && !loosed.has(swing) && kinOf(swing.weapon) === 'willow_bow' && msOf(swing, now) > looseAt(swing.weapon, swing.move) - EARLY) { loosed.add(swing); ready.set(m.by, 0); loose(m.by, swing); }
        const mid = m.arrows[Math.floor(m.arrows.length / 2)]!, [, x, z, dir] = mid, ray = m.kind === 'ray', known = waiting.findIndex(w => w.by === m.by && now - w.at < ALONE && w.arrows.length === m.arrows.length);
        // Someone else may have gone on aiming while they drew.
        if (swing && m.by !== game.you) { swing.dir = dir; fight.looks.set(m.by, dir); }
        if (known >= 0) {
          // They are on their way already, and go over to the server's course without a jump.
          waiting.splice(known, 1)[0]!.arrows.forEach((a, i) => {
            const [id, x, z, dir, far] = m.arrows[i]!, was = flown(a, now), at = tip(a, was);
            a.id = id; a.sure = now; a.element = m.element; a.lies = m.lies;
            if (!a.meets && !a.down) { Object.assign(a, { x, z, dir, far }); setOff(a, at, was); }
          });
          return;
        }
        // This browser didn't see the string go, for example because they dashed meanwhile.
        const left = swing ? whenOf(swing, looseAt(swing.weapon, swing.move)) : now, began = now - left >= 0 && now - left < 130 ? left : now, look: Look = m.element ?? plainOf(fight.weaponOf(m.by), ray);
        if (swing) loosed.add(swing);
        for (const [id, x, z, dir, far] of m.arrows) state.arrows.push(made({ id, by: m.by, element: m.element, ray, heavy: !!m.heavy, sure: now, x, z, dir, far, at: began, through: m.through ?? 0, lies: m.lies, great: fight.weaponOf(m.by) === 'emberwood_greatbow', right: swing?.move === RIGHT, last: swing?.move === RIGHT - 1 }));
        if (fight.weaponOf(m.by) !== 'emberwood_greatbow') burst(look, now, x, z, dir, (ray ? 2 : m.kind === 'fan' ? 1.25 : 0) * paceOf(m.by).snap);
        // Usually the drawing of the swing has said so already.
        if (!swing) fight.note({ t: 'bow', does: m.kind, by: m.by, x, z, dir, n: m.arrows.length });
      } else if (m.t === 'stuck') {
        const a = state.arrows.find(o => o.id === m.id); if (!a) return;
        const imp = m.imp === null ? undefined : fight.imps.get(m.imp), { boss } = fight, big = !imp && !!boss && Math.hypot(boss.x - m.x, boss.z - m.z) < boss.radius ? boss : null, on = imp ?? big ?? m, who = imp ? imp.id : big ? -1 : null;
        // It is in there already, as this browser saw it.
        if (a.meets && who !== null && a.meets.who === who) { a.meets.sure = true; return; }
        const deep = lodge(a, who, on, m.turn);
        // If it is drawn further on already, it goes in from where it is.
        a.meets = { who, far: Math.max(0.05, flown(a, now), (on.x - a.x) * Math.sin(a.dir) + (on.z - a.z) * Math.cos(a.dir) - deep), at: now, sure: true };
      } else if (m.t === 'fell') {
        const a = state.arrows.find(o => o.id === m.id); if (!a) return;
        const at = rests(a, now);
        a.fell = { x: at.x, y: at.y, z: at.z, at: now }; a.stuck = null; a.down = now; a.until = now + m.lies;
      } else if (m.t === 'gone') { const ids = new Set(m.ids); for (const a of state.arrows) if (ids.has(a.id)) a.until = Math.min(a.until || 1e15, now + GOES); }
      else if (m.t === 'bursts') {
        // The bolt is gone, and what it was made of flies in all directions.
        const a = state.arrows.find(o => o.id === m.id), air = airOf(game), tint = tintOf('emberwood_crossbow', m.element); if (a) a.until = now + 1;
        hush(m.by !== game.you);
        air.burst({ x: m.x, z: m.z, far: m.wide, from: 0.25, at: now, ends: now + 280, ...(m.element && { element: m.element }), high: 0.8, by: { x: m.x, z: m.z }, tint });
        hush(false);
        const look: Look = m.element ?? 'glass', turn = Math.random() * 6;
        for (let i = 0; i < 9; i++) { const way = turn + i / 9 * Math.PI * 2, long = m.wide * (0.6 + 0.4 * Math.random()), up = 0.35 + 0.5 * Math.random(); mark(look, now, 260, (q, ribbon) => { const goes = 1 - (1 - q) ** 2.5; ribbon.show(k => { const f = long * goes * (0.45 + 0.55 * k); return new THREE.Vector3(m.x + Math.sin(way) * f, 0.4 + up * Math.sin(Math.PI * Math.min(1, goes * (0.6 + 0.4 * k))), m.z + Math.cos(way) * f); }, 0, 1, k => 0.13 * k * (1 - q), EYE); }); }
        fight.note({ t: 'bow', does: 'bursts', by: m.by, x: m.x, z: m.z, dir: 0, n: 1 });
      } else fight.note({ t: 'bow', does: 'pierce', by: m.by, x: m.x, z: m.z, dir: m.dir, n: m.n });
    },
    frame(now) {
      for (const l of lines) { l.busy = marks.some(o => o.line === l); if (!l.busy) l.ribbon.mesh.visible = false; }
      const still: THREE.Matrix4[] = [], burns: Burning[] = [], bright = new Map<Look, THREE.Matrix4[]>(LOOKS.map(l => [l, []])), turn = new THREE.Quaternion(), one = new THREE.Vector3(), seconds = Math.min(0.1, (now - last) / 1000); last = now;
      /** An arrow with its tip here, pointing this way. An arrow looks the same on the string, on its way and in whoever it hits, so that you can follow it. */
      const put = (look: Look, at: THREE.Vector3, way: THREE.Vector3, long = 1, thick = long, flies = 0) => { const place = new THREE.Matrix4().compose(at.clone().addScaledVector(way, -lengthOf(look === 'birch') * long), turn.setFromUnitVectors(UP, way), one.set(thick, long, thick)); (look === 'none' ? still : bright.get(look)!).push(place); if (look === 'fire') burns.push({ place, flies }); };

      for (const [who, swing] of fight.swings) if (!loosed.has(swing) && kinOf(swing.weapon) === 'willow_bow' && fight.busy(who, now) && !fight.down.has(who) && msOf(swing, now) >= looseAt(swing.weapon, swing.move)) { actor(who); loosed.add(swing); ready.set(who, 0); loose(who, swing); }
      actor(null);
      for (const w of [...waiting]) if (now - w.at > ALONE) waiting.splice(waiting.indexOf(w), 1);
      state.arrows = state.arrows.filter(a => (a.sure || now - a.at < ALONE) && !(a.until && now >= a.until));

      seen = 0;
      for (const a of state.arrows) {
        actor(a.by); const look = lookOf(a), own = paceOf(a.by), size = a.ray ? own.bigSize : own.size, thick = (a.ray ? size : size * own.thick) * small();
        // It stops in whoever it meets as you see it. If the server knows better, it flies on from there.
        if (a.meets && !a.meets.sure && a.sure && !a.fell && now - Math.max(a.meets.at, a.sure) > WAITS) {
          if (a.meets.who !== null) a.past.add(a.meets.who);
          a.at = now - a.meets.far / speedOf(a) * 1000; a.meets = a.stuck = a.came = null; a.down = a.until = 0;
        }
        if (!a.meets && !a.down) {
          const far = flown(a, now);
          for (let meets = meeting(a, Math.max(0, far - 0.9), far); meets; meets = meeting(a, Math.max(0, far - 0.9), far)) {
            a.past.add(meets.who);
            if (a.through) { a.through--; continue; }
            const { who } = meets, on = who === -1 ? fight.boss! : fight.imps.get(who)!;
            lodge(a, who, on, who === -1 ? a.dir : a.dir - fight.imps.get(who)!.facing); a.meets = { who, far: meets.ends, at: now, sure: false };
            break;
          }
        }
        const far = flown(a, now);
        if (!a.down && far >= (a.meets?.far ?? a.far)) { a.came = { at: tip(a, far), way: along(a, far) }; a.down = now; a.until = now + (a.great ? WAKE_LASTS * 1000 : a.heavy ? GUST_LASTS * 1000 : a.lies); if (!a.stuck && !a.heavy) fight.note({ t: 'bow', does: 'stick', by: a.by, x: a.came.at.x, z: a.came.at.z, dir: a.dir, n: 1 }); }
        if (a.heavy) { flies(a, look, far, now, own); continue; }
        const at = rests(a, now), gone = a.until ? clamp((a.until - now) / GOES) : 1;
        // On the string it is as thin as it is there, and grows a little as it gets going.
        if (!a.down) { const k = clamp(far / 1.2); put(look, at, along(a, far), 1 + (size - 1) * k, 1 + (thick - 1) * k, k); }
        // The trail catches up with it once it came down.
        const since = a.down ? (now - a.down) / 150 : 0, long = a.ray ? own.bigLong : own.long;
        if (a.ray && look !== 'rose') tears(a, look, own.bigWide, now, a.meets?.far ?? a.far);
        else if (since < 1 && far > 0.05) { const line = lineOf(look), start = Math.max(0, far - long * (1 - since)), wide = a.ray ? own.bigWide : own.wide; line?.ribbon.show(k => tip(a, start + (far - start) * k), 0, 1, k => wide * k * (1 - since * 0.6), EYE); }
        if (a.down) {
          // It shivers when it goes in, and stands there leaning. In somebody, or up in a tree, it keeps the way it flew.
          const age = now - a.down, k = clamp(age / SETTLES), shiver = Math.sin(age / 16) * 0.3 * Math.exp(-age / 130), tilt = (a.fell ? 0.5 : 1 - 0.22 * clamp(age / 90)) + shiver * 0.4, way = new THREE.Vector3(Math.sin(a.dir + shiver) * Math.sin(tilt), -Math.cos(tilt), Math.cos(a.dir + shiver) * Math.sin(tilt));
          const hangs = a.stuck ? lodged(a).way : !a.fell && at.y > 0.15 ? along(a, far) : null;
          if (hangs) way.copy(hangs).add(new THREE.Vector3(Math.cos(a.dir) * shiver * 0.6, shiver * 0.5, -Math.sin(a.dir) * shiver * 0.6)).normalize();
          if (a.came && !a.fell && k < 1) way.lerp(a.came.way, 1 - k).normalize();
          const slim = clamp(age / 120), left = Math.max(0.05, gone);
          put(look, at, way, left * (1 + (size - 1) * (1 - slim)), left * (1.2 + (thick - 1.2) * (1 - slim)));
        }
      }

      // What lies on the string. The string itself is drawn with the bow, see people.ts. The next arrow is there again as soon as the hand is, and stays there between two shots.
      for (const person of game.people.values()) {
        const swing = fight.swings.get(person.id), bow = !!person.holds && kinOf(person.holds) === 'willow_bow' && person.drawn >= 1, busy = !!swing && fight.busy(person.id, now), ms = swing ? msOf(swing, now) : 1e9, goes = swing ? looseAt(swing.weapon, swing.move) : 0, draws = busy && ms < goes && !loosed.has(swing), charges = !busy && fight.charging.has(person.id);
        const next = draws || charges || !!swing && ms > goes + (moveIn(swing.weapon, swing.move).time - goes) * 0.85 && (person.pose?.blade?.loose ?? 0) < 0.3, was = ready.get(person.id) ?? 0, much = clamp(was + (next ? 1 : -1) * seconds / 0.08);
        if (!bow) { ready.delete(person.id); continue; }
        ready.set(person.id, much);
        if (much < 0.05) continue;
        const pull = draws ? pullOf(swing.weapon, swing.move, ms) : 0, look: Look = person.holds === 'emberwood_greatbow' ? 'birch' : elementsOf(game).edges.get(person.id) ?? (draws && swing.weapon === 'ramhorn_bow' && swing.move === 2 ? 'honey' : 'none');
        for (const { nock, way } of onString(person.id, draws ? countOf(swing) : 1, pull)) put(look, nock.clone().addScaledVector(way, lengthOf(look === 'birch') * much), way, much);
      }
      for (const who of ready.keys()) if (!game.people.has(who)) ready.delete(who);
      for (const m of [...marks]) { const q = (now - m.at) / m.ms; if (q >= 1) { marks.splice(marks.indexOf(m), 1); m.line.ribbon.mesh.visible = false; } else if (q >= 0) m.show(q, m.line.ribbon); }
      for (const [a, wake] of wakes) if (!state.arrows.includes(a)) { wake.mesh.visible = false; idle[lightOf(a)].push(wake); wakes.delete(a); }
      for (let i = seen; i < ghosts.length; i++) ghosts[i]!.visible = false;
      burningArrows.set(game, burns); solid.place(still); for (const [look, b] of hot) b.place(bright.get(look)!);
    },
  };
}

export const bow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;

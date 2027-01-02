// Draws the fight: imps, fists, the sword, hits, and the strip of ground an imp is about to jump across.
import { litBy, OWN_HIT, ringBy } from '../../own-hit';
import { snapOf } from './snaps';
import { AT_PERSON } from '../../../rules/features/kinds/drizzlepot';
import { WHIRL_RISE } from '../../../rules/features/kinds/whirl';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { aiming, CROSSBOW_READY } from './crossbow-pose';
import { volleyOf } from '../../../rules/features/bow';
import { BOW_READY, bowReady, drawing, each, looseAt, slungOf } from './bow-pose';
import { tuned } from '../../tune';
import { isSheathed, SHEATHING } from '../moves/sheath';
import { blastOf } from './wand-waves';
import { windOf, wrap } from '../../../rules/features/imps';
import { isWinding, fullHealth, kindOf, largerOf } from '../../../rules/features/kinds';
import { HERO, kinOf, moveIn, WEAPONS, type Kin, type Weapon, type WeaponName } from '../../../rules/features/combat';
import { STAFF } from '../../../rules/features/healing';
import { heldFor, isHeld } from '../../../rules/features/right-clicks';
import { ARC, arcFar } from '../../../rules/features/right-clicks-more';
import { rushCharge } from '../../../rules/features/spear';
import { HOOK_IN, hookWay } from '../../../rules/features/halberd';
import { bladeSpeed, bladeWay, DRAWN, fullAt, RAISED, SPIN, spinning } from '../../../rules/features/twirl';
import { BOLTS } from '../../../rules/features/magic-bolt';
import { chargeOf } from '../../../rules/features/storm-staff';
import { TEST } from '../../address';
import { elementsOf } from '../../elements';
import type { Element as Stuff } from '../../pack/look';
import { WHIRL, whirled } from './finale';
import { Pivot } from '../moves/pivot';
import { dashOf } from '../../dash';
import { beganAt, fightOf, msOf, whirling, ownStops, sends, PIVOT, TURNING, type Happening, type SeenImp, type Swing } from '../../fight';
import { looksFrom } from '../../revive';
import type { Blade, Game, More, Person, Pose } from '../../game';
import { DROPS, INGREDIENTS_OF } from '../../../rules/features/drops';
import { type ItemId } from '../../../rules/items';
import { mixOf } from '../../makings/mix';
import { Sting } from '../../pack/sting';
import { onFoes, spares } from '../../on-foes';
import { Worn } from '../../pack/worn';
import { shapeOfItem, soonShown } from '../items';
import { DAWN, GLINTS, LIFE } from '../gear/dawnsilver';
import { COLORS, INK } from '../palette';
import { Batch, ON_GROUND } from '../ink';
import { layFlat } from '../decks';
import { aboveYou } from '../mountain/ground';
import type { ForestView } from '../forest/forest';
import { footingAt } from '../forest/soil';
import { CARRY, DEEP, onBlade, tipOf } from '../people';
import { HARP_READY, harpMoves } from '../moves/harp-play';
import { DAGGERS_READY, daggerMoves, DANCE } from '../moves/dagger-dance';
import { crashMoves, TURNING as WHIRLS } from '../moves/shield-crash';
import { fuseSlowly } from '../fused';
import { calmer, heldOf, PARTS, type Body, type PartOf } from '../moves/body';
import { springAt } from '../moves/springs';
import { charging, shooting } from '../moves/storm-charge';
import { stormDance, trailOf, WOUND } from '../moves/storm-dance';
import { bodyOf, movedAt, ways, type Way } from '../moves/ways';
import { awaiting, hurling } from '../moves/hurl';
import { ahead, evened, WHIP, WHIPPED, whipped, type Carry, type Tracks } from '../moves/whip';
import { tip } from '../rattle';
import { Bits, under } from './bits';
import { BlowSparks, PALE } from './blow-sparks';
import { coresOf } from './cores';
import { handsOf } from './throws';
import { LATER } from './dash';
import { gaits } from '../moves/gait';
import { LeaveSign, shakeOf } from './leaves';
import { FIGURES, type Figure } from './figures';
import { Settle } from '../settle';
import { dressFor, postureOf } from './rank-looks';
import { reactsOf } from '../../../rules/features/reacts';
import { restOf, slower, softFor, WHITE_RESTS } from './reacts';
import { frameOver, HealthBar, wideFor } from './health-bar';
import { barHeight } from './bar-height';
import { orderOf } from './bar-room';
import { badgeOf, besideBar } from './rank-badges';
import { finished } from '../ahead';
import { coatSlowly } from './coats';
import { overHorns, overStars, starsOf } from './rank-stars';
import { rankWays, waysText } from './rank-ways';
import { HIT_LOOKS, hitLook, hitsOf } from './hit-looks';
import { hex, LOOK, type Element } from '../../pack/look';
import { fourOf, looseOnly } from '../../makings/mix';
import { MAKINGS, PIECES } from '../../makings/matter';
import { coreOf } from '../../pack/stone';
import { TINTS, tintOf, wind } from '../wind/looks';
import { tinted } from '../wind/burst';
import { airOf, type Blade as WindBlade, type Wind } from '../wind/wind';
import { drivenBy, Gashes, throwOff } from './hit-marks';
import { acrossOf } from '../../makings/ways';
import { TURNED } from '../../../rules/features/turned';
import type { FeatureView, Near, Scene } from './scene';
import { Cuts } from './cuts';
import { HEAD, Stir } from './stir';
import { stretch, stripMesh, type StripMesh } from './strip';
import { tuneSpin, tuneSwings, type TrailLook } from './swing-knobs';
import { clamp, mix, out3, smooth } from '../../../rules/numbers';
import { actor, doerOf, isOther, jolts, moves, onEnemy, share, small } from '../../others';
import { ownShake } from '../../shaking';
import { legible, manyBars, wantsBar } from '../../legible';

const HEART = COLORS.corals[2], CREAM = COLORS.golds[3], GOLD = COLORS.golds[1];
/** Towards the camera, for marks that float above things. It is right from the start, and copied from the camera whenever bits fly. */
export const FACING = new THREE.Quaternion().setFromEuler(new THREE.Euler(-THREE.MathUtils.degToRad(40), THREE.MathUtils.degToRad(42), 0, 'YXZ'));
/** Marks on top of everything, such as an imp's health. */
const mark = (color: number, order: number) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, name: `mark ${order}` });

/** The strip where a pounce will land. */
export class Lane {
  readonly mesh: StripMesh;
  constructor(private readonly kind: SeenImp['kind']) { this.mesh = stripMesh(kindOf({ kind }).leap); }
  show(imp: SeenImp) {
    const jump = imp.state === 'pounce', wind = imp.state === 'wind', { lane } = FIGURES[this.kind];
    if (typeof lane === 'function') {
      const strip = lane(imp), begins = !this.mesh.visible;
      this.mesh.visible = strip !== null;
      if (!strip) return;
      // One that only shows once its attack is under way is put in its place then.
      if (strip.aims || begins) { const way = imp.facing, { ahead = 0 } = strip; layFlat(this.mesh, imp.x + Math.sin(way) * ahead, imp.z + Math.cos(way) * ahead, 0, way); }
      stretch(this.mesh, strip.long, strip.wide, strip.fill, strip.show, { look: strip.look, age: imp.t / 1000, side: strip.side, arc: strip.arc });
      return;
    }
    this.mesh.visible = lane && (wind || jump);
    if (wind) { layFlat(this.mesh, imp.x, imp.z, 0, imp.facing); }
    const { leap, power } = kindOf(imp);
    stretch(this.mesh, leap, 0.5 * (power ? power.size * power.reach : 1), jump ? 1 : imp.t / windOf(imp), jump ? 1 - clamp(imp.t / kindOf(imp).pounce) : clamp(imp.t / 110), { look: 'leap' });
  }
}

const BACK = new THREE.Matrix4(), TURN = new THREE.Matrix4();
const YELLOW = 0xffd23f;
/** The "!" in one piece, its ink first and the color on top. edge: a pale one around it all, to tell it from red bars behind it. */
function bang(color: number, edge?: number) {
  const paint = (shape: THREE.BufferGeometry, c: number) => { const { r, g, b } = new THREE.Color(c), n = shape.getAttribute('position').count; return shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [r, g, b]).flat(), 3)); };
  const stroke = () => new THREE.PlaneGeometry(0.1, 0.24).translate(0, 0.2, 0), dot = () => new THREE.PlaneGeometry(0.1, 0.1);
  return mergeGeometries([...(edge === undefined ? [] : [paint(stroke().scale(2.3, 1.34, 1), edge), paint(dot().scale(2.3, 2.3, 1), edge)]), paint(stroke().scale(1.6, 1.16, 1), INK), paint(dot().scale(1.6, 1.6, 1), INK), paint(stroke(), color), paint(dot(), color)])!;
}
/** So long an enemy shows that it was startled, in milliseconds. */
const STARTLED = 1000;
/** And so long its bar stays after a blow, also when it has more health than the bar shows, as those who only stand there in the lab do. */
const SHOWS = 3000;
/** Yellow while a cub waits for you to turn your back, red when something comes at you. An angry cub has none, because its ambush is over. */
const BANGS = { ready: bang(YELLOW), now: bang(HEART), clear: bang(HEART, CREAM) }, BANG = mark(0xffffff, 6);
BANG.vertexColors = true;
/** Attacks of the mountain's enemies that are on their way. */
const COMING: ReadonlySet<SeenImp['state']> = new Set(['snarl', 'brace', 'crouch']);
/** A Whirligill spins for about five seconds in a row, and in a pack a "!" stood over every one of them all that time, so it said nothing. Now it has one until it is at full speed, and after that only while it is close to you: closer than `comes` tiles, until it is farther than `leaves`. */
const SPINS = { comes: 3.2, leaves: 4.2 };
class Marks {
  /** You are close to it. */
  near = false;
  readonly group = new THREE.Group();
  private readonly bang = new THREE.Mesh(BANGS.now, BANG);
  private readonly health; private readonly bar;
  /** For one with a tier: the sign at the left end of its bar, or stars. */
  private readonly badge: THREE.Mesh | null; private readonly stars: THREE.Mesh | null;
  private readied = false; private came = false; private since = 0;
  private readonly leaves = new LeaveSign(this.group);
  constructor(private readonly kind: SeenImp['kind'], rank: number) {
    this.health = new HealthBar(rankWays.tier === 'body' ? rank : 0); this.bar = this.health.mesh; this.group.add(this.bar);
    const badge = rankWays.tier === 'body' ? badgeOf(rank) : null, stars = rankWays.tier === 'body' ? null : starsOf(rank);
    this.badge = badge && new THREE.Mesh(badge, BANG);
    if (this.badge) { this.badge.renderOrder = 6; this.group.add(this.badge); }
    this.stars = stars && new THREE.Mesh(stars, BANG);
    if (this.stars) { this.stars.renderOrder = 6; this.group.add(this.stars); }
    this.bang.renderOrder = 6.95;
    this.group.add(this.bang);
  }
  show(imp: SeenImp, now: number) {
    const alive = imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'sprout', plays = imp.state === 'lurk' && (imp.kind === 'fleecer' || imp.kind === 'thistlurk'), startled = now - (imp.startledAt ?? -1e9) < STARTLED, ready = startled || (imp.state === 'lurk' && !plays), angry = imp.mad && (imp.state === 'peek' || imp.state === 'rush'), spins = legible.bars && imp.kind === 'whirl' && imp.state === 'rush' && imp.t > WHIRL_RISE.over && !this.near, coming = !angry && !spins && (imp.state === 'wind' || imp.state === 'bounce' || imp.state === 'peek' || imp.state === 'rush' || (imp.state === 'swell' && (imp.kind !== 'drizzlepot' || imp.form === AT_PERSON)) || COMING.has(imp.state));
    const tall = barHeight(imp), hp = fullHealth(kindOf(imp), imp, !!imp.gear);
    this.health.show(imp.hp, hp, imp.hitAt, now);
    this.bar.visible = imp.barred = !FIGURES[imp.kind].frail?.(imp) && (imp.fought || imp.hp < hp || now - imp.hitAt < SHOWS || (imp.state !== 'idle' && !ready && !plays && !(imp.state === 'peek' && !imp.mad)));
    // In a crowd the bar of one that nobody has hurt says nothing.
    if (alive && this.bar.visible) { wantsBar(); if (manyBars() && imp.hp >= hp && now - imp.hitAt > SHOWS) this.bar.visible = imp.barred = false; }
    if (this.badge) { this.badge.visible = this.bar.visible; this.badge.position.x = besideBar(wideFor(hp, this.health.rank), imp.rank); }
    this.bar.renderOrder = imp.front === undefined ? 5 : orderOf(imp.front).bar; if (this.badge) this.badge.renderOrder = imp.front === undefined ? 6 : orderOf(imp.front).badge;
    this.group.visible = alive;
    this.group.position.set(imp.x, tall, imp.z); this.group.quaternion.copy(FACING);
    // It never jumps with a blow: it is what people read, so it only lights up a little (health-bar.ts). The bar of a Champion grows with the body, and its sign too.
    this.group.scale.setScalar(rankWays.tier === 'body' ? largerOf(imp) : 1);
    // The "!" pops up each time it changes color, and trembles when it is red.
    if (this.readied !== ready || this.came !== coming) this.since = now;
    this.readied = ready; this.came = coming;
    const age = now - this.since, pop = 1.35 * (1 + 0.7 * Math.exp(-age / 90)) * clamp(age / 50 + 0.3);
    this.bang.visible = imp.warns = ready || coming;
    this.bang.geometry = ready ? BANGS.ready : legible.bars ? BANGS.clear : BANGS.now;
    const over = this.bar.visible ? 0.22 : 0.1;
    if (this.stars) this.stars.position.y = over + 0.04 + overHorns(this.kind, imp.rank, kindOf(imp).power?.size ?? 1);
    this.bang.position.y = this.stars ? over + 0.24 + overStars(this.kind, imp.rank, kindOf(imp).power?.size ?? 1) : this.bar.visible ? 0.16 + frameOver(rankWays.tier === 'body' ? imp.rank : 0) : 0.16; this.bang.scale.setScalar(pop); this.bang.rotation.z = coming ? Math.sin(now * 0.045) * 0.12 : 0;
    this.leaves.show(imp, now, this.bang.position.y);
  }
  dispose() { this.health.dispose(); this.leaves.dispose(); }
}

/** What a hit can break off, see `calmly`. */
const ATTACKS: ReadonlySet<SeenImp['state']> = new Set(['wind', 'peek', 'crouch', 'swell', 'pounce', 'slash', 'rush']);
/** For so long after your own blow it flinches as ever, in milliseconds. */
const FELT = 500;

/** How enemies lean: pushed over by a blow at `push`, for about 0.4 radians, and swinging back like a spring. It never jumps, also when the next blow comes before it stands again. squash: how much one from above flattens it. */
const LEAN = { push: 12.5, stiff: 250, slows: 19, squash: 0.45 };
/** How hard each weapon tips them. */
const DRIVES: Record<Kin, number> = { fists: 0.7, nightglass_daggers: 0.9, thorn_sword: 1, greatsword: 1.3, harvest_sickle: 0.9, acorn_maul: 1.2, bloom_staff: 0, willow_bow: 0, edelweiss_spear: 1.1, acorn_shield: 1.15 };
const UPRIGHT = { wide: 1, tall: 1, hop: 0 };
/** How much of a blow moves this one: less the larger it is, by its kind and by its rank. */
const softOf = (imp: SeenImp) => softFor(imp.kind, (FIGURES[imp.kind].tallNow?.(imp) ?? FIGURES[imp.kind].tall) * (kindOf(imp).power?.size ?? 1));
/** When several enemies come at once, those further away than this many tiles wait for the next picture once so many milliseconds are spent. */
const CLOSE = 6, NEW_MS = 4;
/** An enemy's figure in the looks of its rank, made in small parts: all at once held the picture up for 100 ms on a slow computer when the first of its rank came. */
function* figureFor({ kind, rank }: SeenImp): Generator<void, Figure> {
  const figure = FIGURES[kind].make(); yield;
  if (rankWays.trait !== 'details') yield* coatSlowly(kind, rank, figure);
  dressFor(kind, rank, figure.spots); yield;
  yield* fuseSlowly(figure.group);
  return figure;
}
/** How soon an enemy is in its next move (view/settle.ts), in milliseconds. A blow keeps its snap: only the first picture or two lie between. */
const SETTLES = { blow: 13, fall: 22, other: 34 } as const, BLOWS: ReadonlySet<SeenImp['state']> = new Set(['slash', 'pounce', 'snap', 'slap', 'spring', 'blow', 'rush']);
/** When a large one that is beaten hits the ground, and when it comes apart, in milliseconds. */
const TOPPLES = { lands: 390, bursts: 600 };
class Foe {
  /** How far its fall has come: 1 once it is down, 2 once it has burst. */
  fell: 0 | 1 | 2 = 0;
  readonly group = new THREE.Group();
  private readonly sting: Sting | null; private readonly worn: Worn | null;
  /** Holds the figure, and leans with the blow that hit it. */
  private readonly leans = new THREE.Group();
  private readonly tilt = { x: 0, z: 0, flat: 0 }; private readonly speed = { x: 0, z: 0, flat: 0 };
  /** How a look of hits presses it together: which way, how far, and since when. */
  private readonly squeeze = { way: 0, much: 0, at: -1e9 };
  readonly shows = waysText();
  /** How far you are from it, for its "!". */
  comesNear(far: number) { this.marks.near = far < (this.marks.near ? SPINS.leaves : SPINS.comes); }
  /** The last blow that moved it. Those that come right after it only make it white. */
  private movedAt = -1e9; private litAt = -1e9; private hitAt = -1e9; private feltAt = -1e9; private litBy: number | undefined;
  /** What it did in the last picture, since when it has been hurt, and whether that broke off an attack, which everybody has to see. */
  private did: SeenImp['state'] = 'idle'; private hurtAt = -1e9; private broke = false;
  /** How far it leans forward by its extras. */
  private leant = 0;
  /** How high it flies just now. */
  private aloft = 0;
  private readonly figure: Figure; private readonly lane; private readonly marks; private readonly settle: Settle;
  constructor(imp: SeenImp, private readonly game: Game, figure = finished(figureFor(imp))) {
    const { kind, rank } = imp;
    this.figure = figure; this.settle = new Settle(figure.group); this.lane = new Lane(kind); this.marks = new Marks(kind, rank);
    this.leans.matrixAutoUpdate = false; this.leans.add(this.figure.group);
    this.group.add(this.lane.mesh, this.leans, this.marks.group);
    this.sting = game.gear ? new Sting(this.figure) : null; this.worn = game.gear ? new Worn(this.figure.group, this.figure.bare) : null;
  }
  /** A blow landed. across: as in `acrossOf`. Big ones lean less, and one that only burns or stings them goes on, so it leans half as far. */
  struck(imp: SeenImp, dir: number, across: 1 | -1 | 0 | null, weapon: WeaponName) {
    const soft = softOf(imp), hard = DRIVES[kinOf(weapon)] * soft * (imp.gentle ? 0.5 : 1);
    const way = drivenBy(dir, across), push = LEAN.push * reactsOf(imp.kind).lean * hard * (across === null ? 0.35 : 1);
    this.speed.x += Math.sin(way) * push; this.speed.z += Math.cos(way) * push;
    if (across === null) this.speed.flat += LEAN.push * LEAN.squash * reactsOf(imp.kind).squash * hard;
    const most = LEAN.push * reactsOf(imp.kind).lean * 1.1 * soft, fast = Math.hypot(this.speed.x, this.speed.z);
    if (fast > most) { this.speed.x *= most / fast; this.speed.z *= most / fast; }
  }
  /** much: how far, from 0 to about 0.6. Big ones give way less. */
  squeezed(imp: SeenImp, way: number, much: number, now: number) { Object.assign(this.squeeze, { way, much: Math.min(0.5, much * softOf(imp)), at: now }); }
  private lean(imp: SeenImp, now: number, seconds: number) {
    const { sway, hop: high0, lasts } = reactsOf(imp.kind), hop = high0 * softOf(imp), up = hop ? hop * Math.sin(Math.PI * clamp((now - this.movedAt) / 1000 / (0.3 * lasts || 1))) : 0;
    const { flung } = imp, { tilt, speed, squeeze } = this, { matrix } = this.leans, since = (now - squeeze.at) / 1000;
    for (let left = Math.min(seconds, 0.1) / Math.max(0.1, sway); left > 1e-6; left -= 0.008) for (const k of ['x', 'z', 'flat'] as const) { const step = Math.min(left, 0.008); speed[k] -= (tilt[k] * LEAN.stiff + speed[k] * LEAN.slows) * step; tilt[k] += speed[k] * step; }
    const far = Math.hypot(tilt.x, tilt.z), snap = imp.state === 'dead' ? null : snapOf(imp.id, now, imp.facing), shakes = shakeOf(imp, now);
    // How it holds itself comes on slowly, so that nothing jumps when it begins to attack.
    const holds = imp.rank ? postureOf(imp, now) : null;
    if (holds) this.leant += (holds.lean - this.leant) * Math.min(1, seconds * 14);
    const { wide: broad, tall: high, hop: bounce } = holds ?? UPRIGHT;
    matrix.identity(); this.leans.matrixWorldNeedsUpdate = true; this.aloft = 0;
    if (flung?.around) {
      // On the hook it goes up with the blade, leans away from whoever swings it, and is slammed down at the end.
      const q = clamp((now - flung.at) / flung.ms), by = this.game.people.get(flung.around.by)?.shown;
      if (q < 1) {
        this.aloft = 1.05 * smooth(clamp((q - 0.12) / 0.56)) * (1 - clamp((q - 0.76) / 0.24) ** 2); matrix.makeTranslation(imp.x, this.aloft, imp.z);
        if (by) tip(matrix, Math.atan2(imp.x - by.x, imp.z - by.z), 0.7 * Math.sin(Math.PI * q));
        matrix.multiply(BACK.makeTranslation(-imp.x, 0, -imp.z)); return;
      }
    }
    if (flung?.high) {
      // Tossed through the air: it turns over once, around its middle.
      const q = clamp((now - flung.at) / flung.ms), middle = FIGURES[imp.kind].tall * 0.45;
      if (q < 1) {
        this.aloft = flung.high * 4 * q * (1 - q);
        tip(matrix.makeTranslation(imp.x, this.aloft + middle, imp.z), Math.atan2(flung.to.x - flung.from.x, flung.to.z - flung.from.z), Math.PI * 2 * q);
        matrix.multiply(BACK.makeTranslation(-imp.x, -middle, -imp.z)); return;
      }
    }
    const pressed = squeeze.much && since < 0.5 ? squeeze.much * Math.exp(-since * 11) * Math.cos(since * 26) : 0;
    if (far + Math.abs(tilt.flat) + Math.abs(pressed) + up < 0.002 && !holds && !snap && !shakes) return;
    const flat = 1 - Math.max(-0.3, Math.min(0.3, tilt.flat)), wide = 1 / Math.sqrt(flat);
    // Around the ground under it. The figure stands in the world by itself.
    tip(matrix.makeScale(wide * broad, flat * high, wide * broad).setPosition(imp.x + (snap ? Math.sin(snap.dir) * snap.far : 0), up + bounce, imp.z + (snap ? Math.cos(snap.dir) * snap.far : 0)), Math.atan2(tilt.x, tilt.z), far);
    if (this.leant) tip(matrix, imp.facing, this.leant);
    if (snap) { tip(matrix, imp.facing, snap.lean); matrix.multiply(TURN.makeRotationY(snap.turn)); }
    if (shakes) matrix.multiply(TURN.makeRotationY(shakes));
    // Thinner along the blow, and wider and taller across it.
    if (pressed) matrix.multiply(TURN.makeRotationY(squeeze.way)).multiply(TURN.makeScale(1 + pressed * 0.45, 1 + pressed * 0.3, 1 - pressed)).multiply(TURN.makeRotationY(-squeeze.way));
    matrix.multiply(BACK.makeTranslation(-imp.x, 0, -imp.z));
  }
  /** Hurt by somebody else, it goes on standing there, unless that broke off an attack. Then it flinches once, and more blows don't begin that anew. */
  private calmly(imp: SeenImp, now: number): SeenImp {
    if (imp.state !== 'hurt' || jolts.all || now - this.feltAt < FELT) return imp;
    return this.broke ? { ...imp, t: now - this.hurtAt } : { ...imp, state: 'chase', speed: 0 };
  }
  frame(imp: SeenImp, now: number, seconds: number) {
    // Several people hit a large one many times a second. If each blow began its flinch anew, it would never stand still.
    const soft = softOf(imp);
    // While a weapon slows in it, its blow goes on being a new one (fight.ts).
    const held = imp.hitAt - this.hitAt, { feltAt = imp.hitAt } = imp, heldOn = feltAt - this.feltAt, dead = imp.state === 'dead';
    if (heldOn > 0 && heldOn < 40 && this.movedAt === this.feltAt) this.movedAt = feltAt;
    if (held > 0 && held < 40 && this.litAt === this.hitAt) this.litAt = imp.hitAt;
    // Only your own blows move it (others.ts), and those of others light it up faintly. How it dies is the same for everybody.
    const fresh = feltAt !== this.feltAt; this.feltAt = feltAt;
    if (dead) this.movedAt = imp.hitAt; else if (fresh && !imp.feltGentle && (feltAt - this.movedAt > restOf(soft) || feltAt < this.movedAt)) this.movedAt = feltAt;
    if (dead || imp.hitAt !== this.hitAt && !imp.gentle && (imp.hitAt - this.litAt > WHITE_RESTS || imp.hitAt < this.litAt || !isOther(imp.hitBy) && isOther(this.litBy))) { this.litAt = imp.hitAt; this.litBy = imp.hitBy; }
    this.hitAt = imp.hitAt;
    if (imp.state === 'hurt' && this.did !== 'hurt') { this.hurtAt = now; this.broke = ATTACKS.has(this.did); }
    this.did = imp.state;
    this.lean(imp, now, seconds);
    const seen = slower(this.calmly(imp, now), now, soft, this.movedAt, this.litAt, this.litBy), much = onEnemy(imp.yoursAt, now);
    seen.gentle = !!imp.gentle && dead;
    // Its blast is seen and heard at once, while it is drawn a little behind. It is thrown back by it in the same moment.
    const blew = now - (imp.blewAt ?? -Infinity);
    if (imp.state === 'wind' && blew < 400) { seen.state = 'blow'; seen.t = blew; } else if (imp.state === 'blow' && blew < 1000) seen.t = Math.max(seen.t, blew);
    this.settle.pose(seen.state, seen.t, dead ? SETTLES.fall : BLOWS.has(seen.state) ? SETTLES.blow : SETTLES.other, seconds, () => {
      if (this.sting) this.sting.pose(seen, now, seconds, onFoes.few ? undefined : elementsOf(this.game).ails.get(imp.id), !onFoes.few && elementsOf(this.game).shocks(imp), elementsOf(this.game).wears.has(imp.id), much); else this.figure.pose(seen, now, seconds);
    });
    this.worn?.frame(imp.state === 'dead' ? undefined : elementsOf(this.game).wears.get(imp.id), imp.facing, imp.id, now, isWinding(imp.state) ? clamp((1 - imp.held) / 0.35) : 0, isWinding(imp.state));
    // On the mountain all of it goes up or down with the ground there. In the forest only its feet do.
    if (this.game.land.beyond(imp.x, imp.z)) this.group.position.y = aboveYou(imp.x, imp.z);
    // Long legs find the ground by themselves. The others stand in shallow water as deep as people do.
    else if (!this.figure.steps) this.figure.group.position.y += footingAt(this.game.land.map, imp.x, imp.z) - DEEP * this.game.land.wading(imp.x, imp.z);
    this.lane.show(imp); this.marks.show(imp, now); this.marks.group.position.y += this.aloft;
  }
  get steps() { return this.figure.steps; }
  get body() { return this.figure.group; }
  get core() { return this.figure.core; }
  get hand() { return this.figure.hand; }
  dispose() { this.sting?.dispose(); this.worn?.dispose(); this.figure.dispose(); this.lane.mesh.material.dispose(); this.marks.dispose(); }
}

/** A body in a fight, in the terms of Pose: how it stands, each arm's up and out, and how far it bends at the waist. */
export type Stance = [twist: number, lean: number, drop: number, stride: number, upL: number, outL: number, upR: number, outR: number, bend?: number];
/** How soon someone faces the way they walk again after a fight, in 1/seconds. */
const TURNS_BACK = 20;
const RELAXED: Stance = [0, 0, 0, 0, 0, 0, 0, 0];
/** Fists up, one foot forward, ready to go. */
const GUARD: Stance = [-0.18, 0.05, 0.8, 0.35, 1, 0.12, 1, -0.05];
/** For each punch: drawn back, landing, and the end of the follow-through. The third puts the whole body into it. */
const PUNCHES: readonly (readonly [Stance, Stance, Stance])[] = [
  [[-0.5, -0.04, 1.2, 0.2, 1, -0.45, 1, 0.1], [0.62, 0.2, 1.8, 1, 1, 1.15, 1, -0.4], [0.75, 0.22, 1.8, 1, 1, 1.05, 1, -0.45]],
  [[0.8, -0.02, 1.2, 0.5, 1, 0.1, 1, -0.5], [-0.66, 0.22, 1.8, -1, 1, -0.4, 1, 1.2], [-0.8, 0.24, 1.8, -1, 1, -0.45, 1, 1.1]],
  [[-1, -0.16, 2.6, -0.3, 1, -0.75, 1, 0.3], [0.85, 0.36, 2.8, 1.3, 1, 1.5, 1, -0.5], [1.05, 0.4, 2.6, 1.3, 1, 1.35, 1, -0.55]],
];
/** Where the body is `ms` into a punch that began from the stance `from`. It flows from one punch into the next without going back to rest. */
function punching(move: number, ms: number, from: Stance): Stance {
  const { contact, time } = WEAPONS.fists.moves[move]!, [back, land, end] = PUNCHES[move]!, wind = contact * 0.54, follow = contact * 2.2;
  const [a, b, t] = ms < wind ? [from, back, out3(ms / wind)] as const
    : ms < contact ? [back, land, ((ms - wind) / (contact - wind)) ** 1.25] as const
    : ms < follow ? [land, end, out3((ms - contact) / (follow - contact))] as const
    : [end, GUARD, smooth(clamp((ms - follow) / (time - follow)))] as const;
  return each(a, b, t);
}

const otherOf = (a: NonNullable<Blade['other']>, b: NonNullable<Blade['other']>, t: number): NonNullable<Blade['other']> => ({ yaw: mix(a.yaw, b.yaw, t), elev: mix(a.elev, b.elev, t), roll: mix(a.roll, b.roll, t), far: mix(a.far, b.far, t), hands: { yaw: mix(a.hands.yaw, b.hands.yaw, t), elev: mix(a.hands.elev, b.hands.elev, t) } });
const blend = (a: Blade, b: Blade, t: number): Blade => ({ yaw: mix(a.yaw, b.yaw, t), elev: mix(a.elev, b.elev, t), wrist: mix(a.wrist, b.wrist, t), roll: mix(a.roll, b.roll, t), far: mix(a.far, b.far, t), loose: mix(a.loose ?? 0, b.loose ?? 0, t), straight: mix(a.straight ?? 0, b.straight ?? 0, t), pull: mix(a.pull ?? 0, b.pull ?? 0, t), fingers: mix(a.fingers ?? 0, b.fingers ?? 0, t), ...((a.relaxed || b.relaxed) && { relaxed: mix(a.relaxed ?? 0, b.relaxed ?? 0, t) }), ...((a.second || b.second) && { second: { at: mix((a.second ?? b.second)!.at, (b.second ?? a.second)!.at, t), firm: mix(a.second?.firm ?? 0, b.second?.firm ?? 0, t) } }), ...((a.slide || b.slide) && { slide: mix(a.slide ?? 0, b.slide ?? 0, t) }), ...((a.other ?? b.other) && { other: otherOf((a.other ?? b.other)!, (b.other ?? a.other)!, t) }), ...((a.hands ?? b.hands) && { hands: { yaw: mix((a.hands ?? a).yaw, (b.hands ?? b).yaw, t), elev: mix((a.hands ?? a).elev, (b.hands ?? b).elev, t) } }) });
/** The sword in hand between two cuts, with the free hand in front. */
const READY: Stance = [-0.4, 0.06, 1, 0.45, 0, 0, 0.7, -0.1], READY_BLADE: Blade = { ...CARRY, yaw: -0.9, roll: -0.4 };
/** How a one-handed sword is held between two cuts: the hand beside the hip and out from it, the blade pointing ahead and nearly level. */
const SWORD_HOLD = tuned('moonsliver', 'Between swings', { out: 0.95, aside: 0.35, up: 0.28, edge: 1.37 }, { edge: ['Turned around its length', -3.14, 3.14], out: ['Hand out to the side', 0, 1.6], aside: ['Points outward', -0.5, 1.5], up: ['Points up', -0.3, 1.4] });
const isSword = (weapon: WeaponName) => weapon === 'moonsliver' || kinOf(weapon) === 'thorn_sword';
const swordHeld = (): Blade => ({ yaw: -SWORD_HOLD.aside, elev: SWORD_HOLD.up, wrist: 0, roll: SWORD_HOLD.edge, far: 1, loose: 1, hands: { yaw: -SWORD_HOLD.out, elev: -0.92 } });
export interface Cut {
  /** The body drawn back, as the blade lands, and at the end. The sword arm's own numbers are 0. */
  body: readonly [Stance, Stance, Stance];
  /** The blade at the same moments. It turns much further than the body, and the body goes first, which makes it heavy. */
  blade: readonly [Blade, Blade, Blade];
  /** The blade's way from the first to the second, at 0 to 1, if it isn't straight. */
  arc?: (t: number) => Blade;
  /** The same, for one that keeps its even speed. The way it points has to go evenly from the first to the second. */
  path?: (t: number) => Blade;
  /** It is drawn back in the same turn as the cut, without a stop between the two. */
  flows?: boolean;
  /** It goes straight ahead, and not around. */
  thrust?: boolean;
  /** The weapon leaves the hand. How they move for that is in moves/hurl.ts, and what stands here is only when it leaves. */
  hurls?: true;
  /** The whole body turns around this far on the way, in radians. */
  spin?: number;
  /** When the blade starts to move, how long it is on its way, and when it comes to rest, in milliseconds. */
  from: number; for: number; rest: number;
  /** How much longer than the swing itself the end of it is held, if no other one follows, in milliseconds. The bigger the weapon, the longer. */
  holds: number;
  /** How fast it is as it begins and as it ends, where 1 is the same all the way. Usually it sets off gently, is fastest in the middle, and slows down again. */
  pace?: readonly [begins: number, ends: number];
  /** A swing that gathers speed: 1 goes evenly, and more begins slower and ends faster. */
  gathers?: number;
  /** How long it takes to heave the weapon up before it comes down, in milliseconds. Usually 260. */
  lifts?: number;
  /** How long it stays where the blow ended before it goes on to its last place, slowly, in milliseconds. That place is close to where the next swing begins. */
  stays?: number;
  /** Too heavy to be lifted on its way back: it goes around low. */
  drags?: boolean;
  /** For the heaviest: what the body does from moment to moment, in milliseconds, instead of `body`. It starts to pull before the weapon moves, and is pulled along by it afterwards. */
  acts?: readonly (readonly [ms: number, stance: Stance])[];
  /** How far the head looks down on top of that, from moment to moment, in radians. */
  nods?: readonly (readonly [ms: number, much: number])[];
  /** From when to when they strain against the weight, which makes the body tremble. */
  strains?: readonly [from: number, to: number];
  /** They jump into the blow, so high at the most, in the figure's own units. */
  leaps?: { high: number; from: number; to: number };
  /** It sinks down to where the cut begins, straight past the front, instead of going back over the head. */
  sinks?: boolean;
  /** How deep the tip goes into the ground, in tiles. Usually it stays above. Only for the Silver Greatsword. */
  bites?: number;
  /** For a blow from above: how much higher the blade goes on its way back, in radians. */
  over?: number;
  /** Its blade gets behind them in one curve from wherever the last strike left it (moves/loft.ts). */
  lofts?: true;
  /** When each part of the body goes, where the new moves are on (moves/whip.ts). */
  tracks?: Tracks;
  /** As in moves/whip.ts: drawn back until its weight hangs still. */
  hangs?: boolean;
  /** Where its blade is on the way back, if that isn't one curve. */
  via?: { at: number; points: { yaw: number; elev: number; roll: number }; goes: { yaw: number; elev: number } };
  /** Once it ended behind them, it goes on over the head to where the next round begins (`Carry`): from when, and how much higher or further parts of them go on the way. */
  carries?: { from: number; over: Carry['over'] };
  /** Light gathers while they draw back. */
  glows?: boolean;
  /** A ring of air runs out where it lands, as it does with a turn of the whole body. */
  rings?: true;
  /** How much more its trail, the shake and what it throws up are than usual. */
  oomph?: number;
  /** Goes deep into whoever it hits: a larger mark, a harder kick of the picture, and dust off their feet, away from the blade. */
  digs?: true;
}
/** The smash turns arm and blade around the shoulder in one flat circle, tipped sideways by `tip` so that it passes the head. The edge leads all the way. Angles go from ahead over the top to behind, in radians. */
const SMASH = { back: 2.7, down: -0.36, tip: 0.55, far: [1.5, 1.35] } as const;
const AHEAD = new THREE.Vector3(0, 0, 1), OVER = new THREE.Vector3();
const point = new THREE.Vector3(), going = new THREE.Vector3(), side = new THREE.Vector3(), above = new THREE.Vector3();
/** back: where it begins, if not where the sword does. tip: how far it leans over to the side of the sword arm. */
function smashing(t: number, back: number = SMASH.back, tip: number = SMASH.tip): Blade {
  OVER.set(-Math.sin(tip), Math.cos(tip), 0);
  const angle = mix(back, SMASH.down, t), c = Math.cos(angle), s = Math.sin(angle);
  point.set(0, 0, 0).addScaledVector(AHEAD, c).addScaledVector(OVER, s); going.set(0, 0, 0).addScaledVector(AHEAD, s).addScaledVector(OVER, -c);
  const yaw = Math.atan2(point.x, point.z);
  side.set(Math.cos(yaw), 0, -Math.sin(yaw)); above.crossVectors(point, side);
  return { yaw, elev: Math.asin(point.y), wrist: 0, roll: Math.atan2(going.dot(above), going.dot(side)), far: mix(...SMASH.far, t) };
}
/** How far back the Silver Greatsword hangs before its slam where the new moves are on: over the head and down behind the back, until its tip is near the ground. Angles as in SMASH. */
export const HANGS = { back: 3.9 };
/** The slam as a whip. They crouch, and the hips go ahead while everything above them still leans back. Then the chest folds, the shoulders pull the hands over the head, and the blade, which hung behind the back until then, comes last and is fastest as it hits the ground. */
const SLAMS: Tracks = {
  z: [[70, -1.5], [190, -3], [350, 3.5], [480, 6], [640, 5]], drop: [[70, 1.4], [200, 2.4], [335, -1.2], [430, 1.4], [500, 6.4], [600, 6.6], [800, 4.8]],
  lean: [[40, -0.2], [250, -0.42], [370, 0.14], [480, 0.5], [580, 0.56], [800, 0.3]], twist: [[60, -0.75], [230, -0.9], [390, 0.05], [500, 0.4], [800, 0.95]], bend: [[40, -0.35], [255, -0.7], [385, 0.12], [485, 0.8], [600, 0.85], [800, 0.5]],
  armYaw: [[40, -1.25], [230, -1.1], [350, -1.05], [485, 0.2], [700, 0.9]], armElev: [[30, 0.85], [250, 1.32], [345, 1.32], [490, -0.35], [620, -0.5], [800, -0.6]], far: [[60, 1.9], [230, 2.35], [400, 2.25], [490, 1.35], [640, 1.15]],
};
/** The same for another weapon that comes down from above. hits: when it lands. much: how far the body goes for it. */
function slams(hits: number, much: number): Tracks {
  const small = new Set<PartOf>(['z', 'drop', 'lean', 'twist', 'bend']);
  // One hand is held out beside the head, so that nothing is in front of the face.
  const beside: Tracks = { ...SLAMS, armYaw: [[120, -1.7], [330, -1.55], [480, 0.05], [700, 0.6]] };
  return Object.fromEntries((Object.entries(beside) as [PartOf, readonly (readonly [number, number])[]][]).map(([p, keys]) => [p, keys.map(([ms, v]) => [ms * hits / 480, small.has(p) ? v * much : v] as const)]));
}
/** How much of a heavy weapon's fall comes last: it sets off slowly and gets faster all the way to the ground. */
const FALLS = 2.8;
/** Without the new moves it falls in the second half of that time, as before. */
const late = (t: number) => clamp((t - 0.36) / 0.64);
/** A smash whose weapon hangs behind the back and comes last, while the hands are led by SLAMS. */
const hung = (t: number): Blade => (WHIP.on ? smashing(t ** FALLS, 3.5, 0.1) : smashing(late(t)));
/** Two wide cuts from side to side. Then the sword gathers light, drawn far back over the shoulder, and comes over beside the head and down in front. From there it comes up slowly, right into the guard. */
const CUTS: readonly Cut[] = [
  { body: [[-1.05, -0.1, 1.6, -0.5, 0, 0, 0.8, 0.1], [0.95, 0.3, 2.4, 1.1, 0, 0, 0.25, -0.9], [1.1, 0.3, 2.4, 1.1, 0, 0, 0.2, -0.9]],
    blade: [{ yaw: -2.45, elev: 0.3, wrist: 0, roll: 0, far: 1.05 }, { yaw: 2.05, elev: -0.14, wrist: 0, roll: 0, far: 1.3 }, { yaw: 2.4, elev: -0.12, wrist: 0, roll: 0, far: 1.15 }], from: 58, for: 84, rest: 230, holds: 75 },
  { body: [[1.15, 0.05, 1.9, 1.1, 0, 0, 0.3, -0.8], [-0.85, 0.28, 1.8, -1, 0, 0, 0.7, 0.2], [-1, 0.24, 1.5, -1, 0, 0, 0.7, 0.1]],
    blade: [{ yaw: 2.45, elev: -0.06, wrist: 0, roll: 0, far: 1.1 }, { yaw: -2.05, elev: 0.2, wrist: 0, roll: 0, far: 1.3 }, { yaw: -2.4, elev: 0.3, wrist: 0, roll: 0, far: 1.1 }], from: 72, for: 84, rest: 240, holds: 75 },
  { body: [[-0.6, -0.42, -1.6, -0.9, 0, 0, 1, 0.35], [0.3, 0.46, 3.6, 1, 0, 0, 0.3, -0.9], READY],
    blade: [smashing(0), smashing(1), swordHeld()], arc: t => smashing(t), from: 342, for: 58, stays: 190, rest: 790, holds: 60 },
  // The right click: they coil up behind the point, and all of them flies ahead with it.
  { thrust: true, body: [[-1.45, -0.24, 4.4, -1.4, 0, 0, 1, 0.4, -0.2], [1.1, 0.58, 4.6, 2.3, 0, 0, 0.1, -1.2, 0.15], [1.1, 0.5, 4.4, 2.1, 0, 0, 0.1, -1.1, 0.1]], blade: [{ yaw: 0, elev: 0.1, wrist: 0, roll: 0, far: 1, hands: { yaw: -2.2, elev: -0.45 } }, { yaw: 0, elev: -0.06, wrist: 0, roll: 0, far: 1.8, hands: { yaw: 0, elev: -0.08 } }, { yaw: 0, elev: -0.06, wrist: 0, roll: 0, far: 1.65, hands: { yaw: 0, elev: -0.1 } }], from: 186, for: 54, stays: 60, rest: 500, holds: 110, oomph: 1.5 },
];
/** The maul's stamp is the sword's smash without the light, and a little later. */
const STAMP: Cut = { arc: hung, lofts: true, tracks: slams(430, 0.8), via: { at: -40, points: { yaw: -2.75, elev: 1.3, roll: 0 }, goes: { yaw: -0.004, elev: -0.007 } }, leaps: { high: 3.5, from: 310, to: 424 }, body: [[-0.6, -0.22, -0.8, -0.9, 0, 0, 1, 0.35, -0.4], [0.3, 0.28, 4.2, 1, 0, 0, 0.3, -0.9, 0.6], [0.3, 0.26, 4.4, 1, 0, 0, 0.3, -0.9, 0.55]], blade: [smashing(0), smashing(1), { ...smashing(1), far: 1.3 }], stays: 0, from: 310, for: 120, rest: 750, holds: 60 };
/** A blade held out on the other side. The hand stops in front of that shoulder and only the blade goes on around, or hand and hilt would be inside the chest. */
const beside = (blade: Blade): Blade => ({ ...blade, hands: { yaw: 1.5, elev: blade.elev } });
/** The sword's two cuts from side to side, with the hand outside the chest all the way. */
const CLEAR: readonly [Cut, Cut] = [{ ...CUTS[0]!, blade: [CUTS[0]!.blade[0], beside(CUTS[0]!.blade[1]), beside(CUTS[0]!.blade[2])] }, { ...CUTS[1]!, blade: [beside(CUTS[1]!.blade[0]), CUTS[1]!.blade[1], CUTS[1]!.blade[2]] }];
/** The sickle turns the other way, because its cut before that ends on the other side. */
const REAPED: Cut = {
  body: [[0.95, 0.05, 2.2, 0.7, 0, 0, 0.3, -0.7], [-0.4, 0.2, 2.6, -0.9, 0, 0, 0.6, 0.2], [-0.6, 0.18, 2.2, -0.9, 0, 0, 0.6, 0.2]],
  blade: [beside({ yaw: 2.4, elev: 0, wrist: 0, roll: 0, far: 1.1 }), { yaw: 0.5, elev: -0.12, wrist: 0, roll: 0, far: 1.3 }, { yaw: -0.4, elev: -0.12, wrist: 0, roll: 0, far: 1.15 }],
  spin: -Math.PI * 2, from: 215, for: 150, rest: 385, holds: 40,
};
/** The sickle's cuts to the side are the sword's, drawn back for longer. */
const REAP: readonly Cut[] = [
  { ...CLEAR[0], from: 95, for: 85, rest: 250, holds: 120 }, { ...CLEAR[1], from: 48, for: 118, rest: 210, holds: 90 }, { ...CLEAR[0], from: 48, for: 122, rest: 275, holds: 110, oomph: 1.15 },
  // Two turns in one go: the second begins just where the first ends.
  { ...REAPED, from: 215, for: 150, rest: 385, holds: 40, glows: true, oomph: 1.15 },
  { ...REAPED, body: [REAPED.body[2], REAPED.body[1], READY], blade: [REAPED.blade[2], REAPED.blade[2], READY_BLADE], from: 14, for: 162, rest: 500, holds: 80, oomph: 1.4 },
  // The throw: drawn far back behind the shoulder, and let go in front.
  { hurls: true, body: [[-1.5, -0.16, 3, -1.2, 0, 0, 1, 0.4, -0.2], [0.95, 0.36, 3.4, 1.5, 0, 0, 0.2, -1, 0.25], [0.7, 0.2, 2.2, 1.2, 0, 0, 0.4, -0.6]],
    blade: [{ yaw: -2.75, elev: 0.35, wrist: 0, roll: 0, far: 1.1 }, { yaw: 0.35, elev: 0.02, wrist: 0, roll: 0, far: 1.45 }, { yaw: 0.2, elev: 0.1, wrist: 0, roll: 0, far: 1.3 }], from: 135, for: 75, rest: 430, holds: 120, oomph: 1.2 },
];
/** The Wooden Greatsword goes the same ways, later and longer. Both hands stay in front of the chest, and only the blade goes far around. The fourth is its special. */
const two = (yaw: number, elev: number, hands: readonly [number, number], far = 1, roll = 0): Blade => ({ yaw, elev, wrist: 0, roll, far, hands: { yaw: hands[0], elev: hands[1] } });
/** The Silver Greatsword is held up higher before it comes down, so that its wide blade stays out of the hood. */
/** How far the Silver Greatsword goes back before its smash: over the head and down behind the back. back: as in SMASH. */
const HEAVE = { back: 3.35, tip: -0.25, over: 0.7, far: 1.3, hands: [-1.2, 1] } as const;
const cleaving = (t: number): Blade => {
  const blade = WHIP.on ? smashing(t ** FALLS, HANGS.back, HEAVE.tip) : smashing(late(t), HEAVE.back), { hands } = HEAVE;
  // Behind them it passes the place where left turns into right, and it has to come from the left.
  return { ...blade, yaw: blade.yaw > 2 ? blade.yaw - Math.PI * 2 : blade.yaw, far: mix(HEAVE.far, 1.2, t), hands: { yaw: mix(hands[0], 0.3, t), elev: mix(hands[1], -0.45, t) } };
};
/** The Silver Greatsword's cuts from low to high. The blade stays as low as the enemies are nearly all the way across, and only curls up once it is past them. Its edge turns along with it. */
const curling = (from: Blade, to: Blade) => (t: number): Blade => {
  const curl = clamp((t - CURL.from) / (1 - CURL.from)) ** CURL.bend, a = from.hands!, b = to.hands!, level = smooth(clamp(t / 0.4)), arms = WHIP.on ? 1 - (1 - t) ** (1 + 0.9 * WHIP.lag) : t;
  return two(mix(from.yaw, to.yaw, t), mix(mix(from.elev, CURL.level, level), to.elev, curl), [mix(a.yaw, b.yaw, arms), mix(mix(a.elev, CURL.hands, level), b.elev, curl)], mix(from.far, to.far, smooth(clamp(t / 0.4))), mix(from.roll, to.roll, curl));
};
/** from: how far along they begin to curl up, and bend: how late most of that comes. level: how the blade points as it goes across, and hands: how high the hands are then. */
const CURL = { from: 0.58, bend: 1.3, level: -0.04, hands: -0.42 };
const curls = (from: Blade, to: Blade, rests: Blade): Pick<Cut, 'blade' | 'path'> => ({ blade: [from, to, rests], path: curling(from, to) });
/** The way back after the third hit, from one shoulder to the other, in one curve that takes all the time until the next slash: the sword is lifted upright, passes in front of the face and sinks onto the other shoulder. Arms that let go of the shoulders to get it over the head looked much worse, and so did a blade that dipped behind the back and came up again. */
const LIFTED: NonNullable<Cut['carries']> = { from: 695, over: { yaw: -0.7, elev: 0.8, armElev: 0.3, far: 0.4 } };
const GREAT: readonly Cut[] = [
  { body: CUTS[0]!.body, blade: [two(-2.15, 0.45, [-0.6, -0.15]), two(1.8, -0.12, [1.5, -0.3], 1.15), two(2.15, -0.08, [1.6, -0.3], 1.05)], from: 200, for: 124, rest: 450, holds: 200 },
  { body: CUTS[1]!.body, blade: [two(2, 0.1, [1.65, -0.25]), two(-1.8, 0.12, [-0.45, -0.25], 1.15), two(-2.15, 0.25, [-0.55, -0.2])], from: 171, for: 122, rest: 430, holds: 200 },
  // Wound up until the blade is almost straight behind them, and then through all of the front in one go, until it is almost straight behind them on the other side. Short of a whole turn.
  { body: [[-1.35, -0.1, 3.4, -1.3, 0, 0, 0.7, 0.2, -0.18], [1.3, 0.26, 3.6, 1.3, 0, 0, 0.3, -0.6, 0.12], [1.45, 0.2, 3, 1.2, 0, 0, 0.3, -0.6, 0.06]], blade: [two(-2.95, -0.4, [-1.25, -0.3], 1.15), two(2.4, -0.05, [1.6, -0.25], 1.2), two(2.5, -0.16, [1.65, -0.3], 1.1)], from: 535, for: 130, rest: 1090, holds: 60, carries: LIFTED, oomph: 1.5 },
  // The right click: they stab it into the ground ahead, low under everyone there, and heave it up and over their head like a shovel. Upright is a quarter turn, so what is more than that hangs down behind them.
  { body: [[-0.25, 0.4, 5.2, 1.2, 0, 0, 0, 0, 0.6], [0.1, -0.24, -0.6, -0.6, 0, 0, 0, 0, -0.4], [0.1, -0.12, 1, -0.4, 0, 0, 0, 0, -0.2]], blade: [two(0.05, -0.36, [0.15, -0.72], 1.25), two(0.05, 2.25, [0.2, 1.25], 1.2), two(0.05, 2.05, [0.2, 1.15], 1.1)], sinks: true, leaps: { high: 2.5, from: 345, to: 520 }, from: 300, for: 130, stays: 150, rest: 880, holds: 60, oomph: 1.3 },
];
const GREAT_READY: Stance = [-0.2, 0.08, 1.2, 0.6, 0, 0, 0, 0], GREAT_READY_BLADE = two(-0.35, 0.75, [0.3, -0.5]), GREAT_CARRY = two(-1.15, 1.1, [0.35, -0.75]);
/** The spear is drawn back beside the hip, and the arm and the whole body go after it. */
const pointed = (yaw: number, elev: number, hand: readonly [number, number], far: number): Blade => ({ yaw, elev, wrist: 0, roll: 0, far, hands: { yaw: hand[0], elev: hand[1] } });
const STABS: readonly Cut[] = [
  { thrust: true, body: [[-0.95, -0.05, 1.8, -0.3, 0, 0, 0.8, 0.1], [0.75, 0.26, 2.2, 1.2, 0, 0, 0.3, -0.8], [0.8, 0.26, 2.2, 1.2, 0, 0, 0.3, -0.8]], blade: [pointed(0.04, 0.02, [-1.75, -0.75], 0.85), pointed(0, -0.03, [0, -0.08], 1.5), pointed(0, -0.03, [0, -0.08], 1.42)], from: 118, for: 56, rest: 300, holds: 130 },
  { thrust: true, body: [[-0.8, 0, 2, 0.4, 0, 0, 0.6, 0], [0.85, 0.3, 2.6, 1.3, 0, 0, 0.3, -0.9], [0.9, 0.3, 2.6, 1.3, 0, 0, 0.3, -0.9]], blade: [pointed(-0.04, 0.12, [-1.55, -0.5], 0.85), pointed(0, 0.03, [0.04, 0], 1.5), pointed(0, 0.03, [0.04, 0], 1.42)], from: 118, for: 56, rest: 300, holds: 130 },
  { thrust: true, body: [[-1.3, -0.22, 3, -1.1, 0, 0, 1, 0.3], [1.05, 0.5, 4.2, 1.7, 0, 0, 0.1, -1.1], [1.1, 0.48, 4.2, 1.7, 0, 0, 0.1, -1.1]], blade: [pointed(0, 0.08, [-2.1, -0.5], 1), pointed(0, -0.08, [0, -0.1], 1.75), pointed(0, -0.08, [0, -0.1], 1.65)], from: 340, for: 66, rest: 740, holds: 60 },
];
/** The Silver Spear between two stabs, a little further turned to the side with enemies near. Where the hands and the elbow are is `ACROSS` in people.ts. */
const SPEAR_CALM: Stance = [-0.3, 0, 0, 0, 0, 0, 0, 0], SPEAR_READY: Stance = [-0.5, 0.05, 1.2, 0.7, 0, 0, 0, 0], SPEAR_HELD: Blade = { ...pointed(0.6, 0.2, [-0.8, -1.3], 1.14), relaxed: 1 };
/** The Silver Staff is longer below the hands than they are high, so they slide down to its end: across the body when somebody is near, and otherwise steeper. It lies far enough across that its lower end passes beside the robe and not through it. */
const STAFF_READY: Blade = { ...two(-1.15, 0.5, [0.3, -0.3], 1.25), slide: 0.35 }, STAFF_CARRY: Blade = { ...two(-1.25, 0.8, [0.3, -0.3], 1.25), slide: 0.55 };
/** A shield that is the weapon hangs beside them, and is held a little ahead once somebody is near. */
const SHIELD_READY: Stance = [-0.25, 0.08, 1.4, 0.5, 0, 0, 0.8, 0.05], SHIELD_READY_BLADE: Blade = { ...CARRY, yaw: -0.55, elev: -0.62, wrist: 2.1, roll: 0, far: 1.05, loose: 0.4 };
/** A shield in the hand of whoever walks. It is as high as a weapon is long, so the arm stays up enough that its edge is clear of the ground, and swings only a little. */
const SHIELD_CARRY: Blade = { ...CARRY, yaw: -0.8, elev: -0.68, wrist: 2.15, roll: 0, far: 1.05, loose: 0.3 };
/** It stands upright with its face ahead. turn: which way it looks, and hand: where the hand is. */
const facing = (turn: number, hand: readonly [number, number], far: number, back = 0): Blade => ({ yaw: turn, elev: Math.PI / 2 - back, wrist: 0, roll: 0, far, hands: { yaw: hand[0], elev: hand[1] } });
/** The arm waits for the shield to come back, and then gives way as it catches it. */
const WAITING: Stance = [0.3, 0.12, 1.4, 0.9, 0, 0, 0.6, 0.2], WAITING_BLADE = { yaw: 0.05, elev: 0.12, wrist: 0, roll: Math.PI, far: 1.3 } satisfies Blade;
/** The two slashes with its rim, flat as a plate and its face up. */
const flatter = (cut: Cut): Cut => ({ ...cut, blade: cut.blade.map(b => ({ ...b, roll: Math.PI })) as unknown as Cut['blade'] });
const RIMS: readonly [Cut, Cut] = [{ ...flatter(CLEAR[0]), from: 74, for: 88, rest: 270, holds: 90, oomph: 1.05 }, { ...flatter(CLEAR[1]), from: 76, for: 90, rest: 280, holds: 90, oomph: 1.05 }];
/** The same as a pair: the second is drawn back only as far as it takes to turn around, so that they are one quick to and fro. */
const PAIR: readonly [Cut, Cut] = [{ ...RIMS[0], from: 66, for: 84, rest: 205, holds: 40 }, { ...RIMS[1], from: 52, for: 86, rest: 380 }];
/** Three turns of the whole body with the shield held out flat, which follow each other without a stop. They go the way that the second slash of a pair leaves off. */
const TWIRL: Cut = {
  body: [[-1.1, 0.06, 3, -0.8, 0, 0, 0.8, 0.5], [0.35, 0.2, 3.2, 0.9, 0, 0, 0.9, 0.5], [0.35, 0.2, 3.2, 0.9, 0, 0, 0.9, 0.5]],
  blade: [{ yaw: -1.9, elev: -0.02, wrist: 0, roll: Math.PI, far: 1.15 }, { yaw: -0.35, elev: 0, wrist: 0, roll: Math.PI, far: 1.5 }, { yaw: -0.35, elev: 0, wrist: 0, roll: Math.PI, far: 1.5 }],
  spin: Math.PI * 2, from: 118, for: 204, rest: 330, holds: 0, oomph: 1.05,
};
/** The last one swings on, far around to the left. From here on to its end the turn never slows down, so that three spins are one long whirl. */
const WHIRLED: readonly [Cut, Cut, Cut] = [{ ...TWIRL, body: [TWIRL.body[0], TWIRL.body[1], TWIRL.body[1]], blade: [TWIRL.blade[0], TWIRL.blade[1], TWIRL.blade[1]], pace: [0.3, 1], for: 212 },
  { ...TWIRL, body: [TWIRL.body[1], TWIRL.body[1], TWIRL.body[1]], blade: [TWIRL.blade[1], TWIRL.blade[1], TWIRL.blade[1]], pace: [1, 1], from: 0, for: 210, rest: 215 },
  { ...TWIRL, body: [TWIRL.body[1], TWIRL.body[1], [1.55, 0.2, 3.8, 1.8, 0, 0, 0.4, -0.7]], blade: [TWIRL.blade[1], { ...TWIRL.blade[1], yaw: 0.75 }, { yaw: 2.15, elev: 0.08, wrist: 0, roll: Math.PI, far: 1.35 }], pace: [1, 0.7], from: 0, for: 215, rest: 560, holds: 50, oomph: 1.5 }];
/** All of the shield's face at once. */
const BASHES: Cut = { thrust: true, body: [[-1.45, -0.26, 2.4, -1.3, 0, 0, 1, 0.35], [0.95, 0.5, 4.4, 1.9, 0, 0, 0.1, -1.1], [-0.4, 0.02, 2.8, 0.3, 0, 0, 0.6, -0.1]], blade: [facing(-0.75, [-2, -0.05], 1.05, -0.1), facing(0, [0.05, -0.1], 1.62, 0.12), facing(-0.3, [-0.95, -0.4], 0.95, 0.05)], from: 222, for: 60, stays: 90, rest: 560, holds: 60, oomph: 1.7 };
/** A heavy shove from the right, and one from just as far on the left. The hips and the knees push, and the back stays quiet, so the head does too. */
const SHOVES: readonly [Cut, Cut] = [
  { ...BASHES, body: [[-1.45, -0.14, 3.6, -1.6, 0, 0, 1, 0.35], [0.95, 0.34, 4, 2.4, 0, 0, 0.1, -1.1], [-0.4, 0.06, 2.6, 0.3, 0, 0, 0.6, -0.1]], blade: [facing(-0.75, [-2, 0.05], 1.05, -0.1), facing(0, [0.05, 0.08], 1.75, 0.12), facing(-0.3, [-0.95, -0.2], 0.95, 0.05)], from: 226, for: 54, rest: 560, oomph: 1.9 },
  { ...BASHES, body: [[1.45, -0.12, 3.8, 1.6, 0, 0, 0.5, 0.2], [-0.85, 0.34, 4, -2.4, 0, 0, 0.9, 0.5], [-0.3, 0.06, 2.6, -0.2, 0, 0, 0.7, 0.1]], blade: [facing(0.95, [1.6, 0.05], 0.9, -0.1), facing(0, [-0.05, 0.08], 1.75, 0.12), facing(-0.2, [-0.6, -0.2], 0.95, 0.05)], from: 216, for: 54, rest: 580, oomph: 1.9 },
];
/** The same with a run-up: they sink behind the shield, and the whole body goes with it. */
const CHARGED: Cut = { ...BASHES, body: [[-1.6, -0.2, 5, -2.2, 0, 0, 1, 0.35, 0.15], [1, 0.52, 4.8, 3, 0, 0, 0.1, -1.1], [-0.4, 0.05, 2.8, 0.3, 0, 0, 0.6, -0.1]], blade: [facing(-0.85, [-2.15, 0], 1.1, -0.15), facing(0, [0.05, 0.02], 1.85, 0.14), facing(-0.3, [-0.95, -0.4], 0.95, 0.05)], from: 325, for: 60, stays: 130, rest: 780, holds: 80, oomph: 2.4 };
/** It lies flat as a plate and cuts with its rim. hand: where the hand is, if not on the same line. */
const plate = (yaw: number, elev: number, far: number, hand?: readonly [number, number]): Blade => ({ yaw, elev, wrist: 0, roll: Math.PI, far, ...(hand && { hands: { yaw: hand[0], elev: hand[1] } }) });
/** The bash of the Nightglass Shield, from each side. It throws its whole weight ahead, and what is left of that carries the shield on, over the other shoulder and back, where the whole turn begins without a stop. */
const RAMMING: readonly [Cut, Cut] = [
  { ...SHOVES[0], body: [SHOVES[0].body[0], [0.95, 0.52, 4.8, 3.2, 0, 0, 0.1, -1.1], [1.5, 0.1, 3.4, 1, 0, 0, 0.5, -0.6]], blade: [SHOVES[0].blade[0], facing(0, [0.05, 0.2], 1.95, 0.14), facing(1.5, [1.55, 0.2], 1.15, 0.2)], from: 164, for: 56, stays: 20, rest: 370, holds: 60, oomph: 2.1 },
  { ...SHOVES[1], body: [SHOVES[1].body[0], [-0.85, 0.52, 4.8, -3.2, 0, 0, 0.9, 0.5], [-1.5, 0.1, 3.4, -1, 0, 0, 0.9, 0.4]], blade: [SHOVES[1].blade[0], facing(0, [-0.05, 0.2], 1.95, 0.14), facing(-1.5, [-1.75, 0.2], 1.15, 0.2)], from: 164, for: 56, stays: 20, rest: 370, holds: 60, oomph: 2.1 },
];
/** The huge bash at the end of it, from each side. The turn runs out into it: they sink behind the shield with everything drawn back, and then all of it goes ahead at once and stays there for a moment. */
const CRASHING: readonly [Cut, Cut] = [
  { ...BASHES, body: [[-1.7, 0.08, 5.6, -1.3, 0, 0, 1, 0.45, 0], [1.05, 0.6, 6.2, 5, 0, 0, 0, -1.2, 0.2], [0.5, 0.3, 4.4, 2.2, 0, 0, 0.3, -0.7, 0.1]], blade: [facing(-1, [-2, 0.35], 1.3, -0.1), facing(0, [0.05, 0.3], 2.15, 0.16), facing(0.25, [0.3, -0.05], 1.5, 0.1)], from: 146, for: 54, stays: 150, rest: 790, holds: 90, oomph: 3.2 },
  { ...BASHES, body: [[1.7, 0.08, 5.6, 1.3, 0, 0, 0.5, 0.25, 0], [-0.95, 0.6, 6.2, -5, 0, 0, 1, 0.6, 0.2], [-0.5, 0.3, 4.4, -2.2, 0, 0, 0.8, 0.3, 0.1]], blade: [facing(1.15, [1.7, 0.7], 1.05, -0.1), facing(0, [-0.05, 0.3], 2.15, 0.16), facing(-0.3, [-0.5, -0.05], 1.4, 0.1)], from: 146, for: 54, stays: 150, rest: 790, holds: 90, oomph: 3.2 },
];
/** The thump of the Silver Shield, from each side: straight in with all of its face, and back out to the same side, where the first slash begins. */
const THUMPS: readonly [Cut, Cut] = [
  { ...SHOVES[0], body: [SHOVES[0].body[0], [0.95, 0.5, 4.6, 3, 0, 0, 0.1, -1.1], [-0.9, 0.08, 3, -0.8, 0, 0, 0.8, 0.1]], blade: [SHOVES[0].blade[0], facing(0, [0.05, 0.04], 1.95, 0.14), facing(-0.9, [-1.5, -0.1], 1.1, 0)], from: 164, for: 56, stays: 45, rest: 390, holds: 60, oomph: 2 },
  { ...SHOVES[1], body: [SHOVES[1].body[0], [-0.85, 0.5, 4.6, -3, 0, 0, 0.9, 0.5], [0.9, 0.08, 3, 0.8, 0, 0, 0.5, -0.3]], blade: [SHOVES[1].blade[0], facing(0, [-0.05, 0.04], 1.95, 0.14), facing(0.9, [1.45, -0.1], 1.1, 0)], from: 164, for: 56, stays: 45, rest: 390, holds: 60, oomph: 2 },
];
/** A shield is drawn as far back as it goes and let go straight ahead, as a disc is thrown. The empty arm swings on. */
const HURL: Cut = { body: [[-1.7, -0.1, 3.8, -1.4, 0, 0, 1, 0.3], [0.65, 0.34, 3.4, 1.7, 0, 0, 0.2, -1], [1.15, 0.36, 3.2, 1.7, 0, 0, 0.2, -1]], blade: [{ yaw: -2.85, elev: 0.02, wrist: 0, roll: Math.PI, far: 1.1 }, { yaw: 0.05, elev: 0.04, wrist: 0, roll: Math.PI, far: 1.5 }, { yaw: 0.95, elev: 0.2, wrist: 0, roll: Math.PI, far: 1.3 }], from: 238, for: 114, rest: 640, holds: 40, oomph: 1.35 };
/** How each weapon is held between two swings: ready for the next, and once nothing is near. */
const HELD = (weapon: WeaponName): { stance: Stance; calm?: Stance; ready: Blade; carry: Blade } => weapon === 'emberwood_crossbow' ? { stance: CROSSBOW_READY.stance, ready: CROSSBOW_READY.blade, carry: CROSSBOW_READY.blade } : kinOf(weapon) === 'willow_bow' ? { stance: BOW_READY, ready: bowReady(weapon), carry: bowReady(weapon) } : weapon === 'moonwood_lantern' ? { stance: HARP_READY.stance, ready: HARP_READY.blade, carry: HARP_READY.blade } : weapon === 'nightglass_daggers' ? { stance: DAGGERS_READY.stance, ready: DAGGERS_READY.blade, carry: DAGGERS_READY.blade } : weapon === 'storm_staff' ? { stance: GREAT_READY, ready: STAFF_READY, carry: STAFF_CARRY } : kinOf(weapon) === 'greatsword' ? { stance: GREAT_READY, ready: GREAT_READY_BLADE, carry: GREAT_CARRY } : weapon === 'edelweiss_spear' ? { stance: SPEAR_READY, calm: SPEAR_CALM, ready: SPEAR_HELD, carry: SPEAR_HELD } : kinOf(weapon) === 'acorn_shield' ? { stance: SHIELD_READY, ready: SHIELD_READY_BLADE, carry: SHIELD_CARRY } : isSword(weapon) ? { stance: READY, ready: swordHeld(), carry: swordHeld() } : { stance: READY, ready: READY_BLADE, carry: CARRY };
/** The maul's right click: it comes down further ahead, bites, and they throw their weight back to haul everything in. */
const HOOKED: Cut = { ...STAMP, tracks: slams(330, 0.8), leaps: { high: 2.5, from: 235, to: 325 }, body: [STAMP.body[0], [0.45, 0.4, 4.8, 1.8, 0, 0, 0.2, -1, 0.7], [-0.85, -0.38, 3.6, -1.3, 0, 0, 0.9, 0.3, -0.35]], blade: [smashing(0), { ...smashing(1), far: 1.55 }, { ...smashing(1), far: 0.95 }], stays: 40, from: 225, for: 105, rest: 620, holds: 160, oomph: 1.5 };
const WAYS: { readonly [W in Kin]?: readonly Cut[] } = { thorn_sword: CUTS, greatsword: GREAT, harvest_sickle: REAP, acorn_maul: [STAMP, STAMP, HOOKED] };
const flat = (yaw: number, elev: number, far: number, roll = 0): Blade => ({ yaw, elev, wrist: 0, roll, far });
/** Where the blow of the Silver Hammer from above begins, in radians as in SMASH: on the ground behind them. */
const FLIP = 3.4;
/** While the Silver Hammer waits for its jump, they stand upright with one foot a little behind, and only the back arches as the hammer hangs far behind them. `lean` tips the whole body with its legs, so it stays near 0 here. The jump begins right there (its first pose in OWN), with a short dip into the knees. */
const CROUCHED: readonly [Stance, Stance] = [[-0.6, -0.02, 0.8, -0.6, 0, 0, 1, 0.45, -0.22], [-0.8, -0.05, 1.4, -0.85, 0, 0, 1, 0.55, -0.42]];
/** While the Silver Staff is charged, its crystal is behind them and gathers lightning, and its back end points ahead. It trembles more and more. */
const CHARGE: Stance = [-0.7, 0.1, 3, 0.9, 0, 0, 0, 0], CHARGE_BLADE = two(-Math.PI, 0.16, [-1.15, -0.5], 1.05);
/** While flames pour out of its crystal. */
const POURING: Stance = [0.7, 0.3, 3.3, 1.5, 0, 0, 0, 0], POURING_BLADE: Blade = { ...two(0, 0.02, [0.08, -0.12], 1.9), slide: 0.3 };
/** While the Silver Spear is charged, they crouch behind it with the point ahead, and lean further and further back. */
const COILED: Stance = [-1.4, -0.04, 3.8, 1, 0, 0, 0, 0], COILED_BLADE = pointed(0.08, 0.04, [-2.3, -0.85], 1);
/** What the body does when the Silver Hammer is hauled from one side to the other. way: 1 from their right to their left, and -1 back. */
const hauled = (way: number): NonNullable<Cut['acts']> => ([
  [180, [-1.65, 0.2, 6.4, -1.3, 0, 0, 0.6, 0.2, 0.55]], // down over it
  [410, [-0.75, -0.16, 4.6, -1.5, 0, 0, 0.8, 0.5, -0.32]], // away from it, with the back arched
  [560, [0.85, -0.05, 2.6, 0.6, 0, 0, 0.4, -0.7, -0.1]], // around with it
  [650, [1.6, 0.16, 3.4, 1.9, 0, 0, 0.3, -1, 0.3]], [780, [1.95, 0.3, 5.4, 2.1, 0, 0, 0.3, -1, 0.65]], // pulled along
  [930, [1.55, 0.2, 4.8, 1.4, 0, 0, 0.3, -0.8, 0.45]],
] as const).map(([ms, [twist, lean, drop, stride, a, b, c, d, bend]]) => [ms, [twist * way, lean, drop, stride * way, a, b, c, d, bend]] as const);
/** The `body` of cuts that have `acts` instead. */
const ACTED: Cut['body'] = [RELAXED, RELAXED, RELAXED];
/** The Moonwood Harp stands upright as it is played. */
const STRUMMED: Cut['blade'] = [flat(0, 1.2, 1), flat(0.3, 1.2, 1.2), flat(0.3, 1.2, 1.1)];
/** Those of the Nightglass Daggers. */
const DAGGER_CUTS: readonly Cut[] = DANCE.cuts.map(([from, to], i): Cut => {
  const { rests, holds, oomph, trails } = DANCE, side = i % 2 ? 1 : -1;
  return { flows: true, body: ACTED, blade: trails[i] ? [flat(side * 2, 0, 1.1), flat(-side * 1.7, 0, 1.3), flat(-side * 1.7, 0, 1.3)] : [flat(0, 0, 1), flat(0, 0, 1.7), flat(0, 0, 1.7)], from, for: to - from, rest: rests[i]!, holds: holds[i]!, oomph: oomph[i]!, ...(trails[i] === null && { thrust: true as const }), ...(DANCE.digs.includes(i) && { digs: true as const }) };
});
const stretched = (tracks: Tracks, by: number): Tracks => Object.fromEntries((Object.entries(tracks) as [PartOf, readonly (readonly [number, number])[]][]).map(([p, keys]) => [p, keys.map(([ms, v]) => [ms * by, v] as const)]));
/** When the halberd's chop lands. */
const CHOP = WEAPONS.nightglass_halberd.moves[5].contact;
/** A blow from above that stays drawn back for longer, and then comes down in less time. It lands at the same moment. */
const snapped = (tracks: Tracks, hits: number): Tracks => Object.fromEntries((Object.entries(tracks) as [PartOf, readonly (readonly [number, number])[]][]).map(([p, keys]) => [p, keys.map(([ms, v]) => { const q = (ms - hits * 0.5) / (hits * 0.5); return [q > 0 && q < 1 ? hits * (0.5 + 0.5 * q ** 0.72) : ms, v] as const; })]));
/** The speeds with which its hook sets off and ends, so that the body turns exactly as `hookWay` says. */
const HOOKS = [HOOK_IN.heavy, 2 - HOOK_IN.heavy] as const;
/** When it goes in. */
const HOOKED_AT = WEAPONS.nightglass_halberd.special.contact;
/** They coil up low with the axe far behind them, and snap it into whoever is ahead. Then its weight pulls them around: low and leaning back at first, so that it scrapes along the grass, up over the side in a hop, and down in front with everything they have. ways: how far around the blade still has to go, beside the turn of the body. */
const HOOKING: Tracks = (() => {
  const at = (q: number) => HOOKED_AT + HOOK_IN.swings * q, ways = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map(q => [at(q), hookWay(0) * (1 - (HOOK_IN.heavy * q + (1 - HOOK_IN.heavy) * q * q))] as const);
  return {
    yaw: [[25, -1.5], [120, -2.6], ...ways, [at(1) + 90, 0.6], [at(1) + 220, 0.8]], elev: [[25, 0.25], [110, 0.3], [at(0), -0.08], [at(0.35), -0.16], [at(0.72), 0.5], [at(0.86), 0.42], [at(1), -0.3], [at(1) + 160, -0.3]],
    armYaw: [[25, -1.1], [105, -1.9], [at(0), -0.3], [at(0.5), -0.05], [at(1), 0.1], [at(1) + 90, 0.45], [at(1) + 220, 0.6]], armElev: [[25, -0.25], [110, -0.2], [at(0), -0.32], [at(0.35), -0.4], [at(0.74), 0.55], [at(1), -0.5], [at(1) + 160, -0.52]],
    far: [[25, 1.15], [115, 1], [at(0), 1.9], [at(0.4), 1.6], [at(0.75), 1.35], [at(1), 1.6], [at(1) + 160, 1.35]],
    twist: [[20, -0.9], [115, -1.75], [at(0) + 5, 0.15], [at(0.4), -0.45], [at(0.8), -0.2], [at(1), 0.75], [at(1) + 130, 1.05]], lean: [[20, 0.1], [115, 0.2], [at(0), 0.5], [at(0.3), -0.3], [at(0.65), -0.42], [at(1), 0.52], [at(1) + 120, 0.5]], bend: [[20, 0.1], [115, 0.3], [at(0), 0.2], [at(0.35), -0.3], [at(0.7), -0.55], [at(1), 0.65], [at(1) + 130, 0.6]],
    drop: [[25, 3], [120, 6.8], [at(0), 4.8], [at(0.35), 5.6], [at(0.7), 0.5], [at(0.93), 1.5], [at(1) + 45, 7], [at(1) + 200, 5]], z: [[25, -1], [115, -3.2], [at(0), 3.6], [at(0.35), -1.5], [at(0.7), -1], [at(1), 4], [at(1) + 200, 2.6]],
  };
})();
/** The second tier of weapons, each of which goes its own ways. */
const OWN: { readonly [W in WeaponName]?: readonly Cut[] } = {
  // Their moves are in moves/dagger-dance.ts. Here is only when they cut, which way for whoever is hit, and how hard.
  nightglass_daggers: DAGGER_CUTS,
  // A stab from the hip, three quick cuts from side to side, and a deep stab that lets the feathers fly. The last cut ends beside the right hip, where that stab begins.
  moonsliver: [
    { ...STABS[2]!, body: [STABS[2]!.body[0], STABS[2]!.body[1], CUTS[1]!.body[0]], blade: [STABS[2]!.blade[0], STABS[2]!.blade[1], CLEAR[1].blade[0]], from: 84, for: 46, stays: 80, rest: 370, holds: 60, oomph: 1.25 },
    { ...CLEAR[1], from: 40, for: 74, rest: 195 }, { ...CLEAR[0], from: 44, for: 74, rest: 195 }, { ...CLEAR[1], from: 40, for: 74, rest: 200 },
    { ...STABS[2]!, body: [[-1.5, -0.3, 3.4, -1.3, 0, 0, 1, 0.4], [1.15, 0.56, 4.4, 1.9, 0, 0, 0, -1.2], [1.2, 0.54, 4.4, 1.9, 0, 0, 0, -1.2]], from: 320, for: 52, rest: 640, holds: 90, oomph: 1.7, glows: true },
    // The right click: the body winds up into a crouch, with the blade low behind the right hip, and then whips up to high over the left shoulder. The slash that the blade draws leaves it and flies off (`slashOf`). The whip lifts where a cut begins, so it is drawn back lower here than it ends up.
    { ...CLEAR[0], body: [[-1.75, 0.34, 6, -1.7, 0, 0, 0.7, 0.4, 0.5], [1.05, -0.12, 0, 1.7, 0, 0, 0.5, -1, -0.3], [1.25, -0.08, 0.6, 1.6, 0, 0, 0.5, -1, -0.2]], blade: [two(-2.35, -0.95, [-1.35, -0.95], 1.1), two(1.2, 1.1, [0.85, 0.8], 1.4), two(1.55, 1, [1, 0.65], 1.2)], sinks: true, from: 250, for: 70, rest: 500, holds: 100, oomph: 1.5, glows: true },
  ],
  // Up from one side, up from the other, and then it is drawn far back and goes nearly all around, from behind one shoulder to behind the other. There it is heaved up over the head and comes down, and slowly goes over to the side where the first begins. The last is the spin, see `twirling`: just come down and dragged along, held out as they turn, and up again at the end.
  frostfang: [
    { body: [[1.45, 0.24, 5, 1.2, 0, 0, 0, 0, 0.5], [-1.05, 0.06, 1.2, -1.2, 0, 0, 0, 0, -0.12], [-1.2, 0.2, 4.2, -1.2, 0, 0, 0, 0, 0.4]], ...curls(two(2.35, -0.2, [1.6, -0.75], 1.05), two(-2.2, 0.85, [-0.55, 0.1], 1.45, -0.5), two(-1.98, -0.12, [-0.5, -0.65], 1.06)), sinks: true, from: 252, for: 150, stays: 90, rest: 640, holds: 150, oomph: 1.45 },
    { body: [[-1.45, 0.24, 5, -1.2, 0, 0, 0, 0, 0.5], [1.05, 0.06, 1.2, 1.2, 0, 0, 0, 0, -0.12], [1.45, 0.02, 3, 1, 0, 0, 0, 0, 0]], ...curls(two(-2.35, -0.2, [-0.7, -0.75], 1.05), two(2.2, 0.85, [1.6, 0.1], 1.45, 0.5), two(2.5, 0.36, [1.75, -0.05], 1.12)), from: 217, for: 150, stays: 90, rest: 620, holds: 150, oomph: 1.45 },
    { body: [[1.7, 0.02, 3.6, 0.9, 0, 0, 0, 0], [-1.15, 0.3, 3.8, -1.3, 0, 0, 0, 0], [-1.4, 0.28, 3.4, -1.3, 0, 0, 0, 0]], blade: [two(2.9, 0.3, [1.95, -0.1], 1.1), two(-2.3, -0.06, [-0.6, -0.3], 1.35), two(-2.65, 0, [-0.7, -0.3], 1.2)], pace: [0.25, 0.5], from: 325, for: 128, rest: 700, holds: 170, oomph: 1.7 },
    { tracks: SLAMS, via: { at: -110, points: { yaw: -2.85, elev: 1.05, roll: 0 }, goes: { yaw: -0.011, elev: -0.005 } }, leaps: { high: 6.5, from: 335, to: 478 }, body: [[-0.4, -0.22, -0.6, -1.1, 0, 0, 0, 0, -0.5], [0.1, 0.36, 5.2, 1.4, 0, 0, 0, 0, 0.75], [1.05, 0.24, 4.6, 1.2, 0, 0, 0, 0, 0.45]], blade: [cleaving(0), cleaving(1), two(1.75, -0.2, [1.35, -0.75], 1.05)], arc: cleaving, lofts: true, over: HEAVE.over, bites: 0.16, from: 330, for: 150, stays: 240, rest: 990, holds: 170, oomph: 2.4 },
    { body: [[-0.95, 0.2, 4.6, 0.4, 0, 0, 0, 0, 0.3], [-0.45, 0.1, 4.4, 1.1, 0, 0, 0, 0, 0.15], [0.45, -0.06, 1.4, 0.3, 0, 0, 0, 0, -0.05]], blade: [two(-1.7, -0.06, [-0.65, -0.4], 1.3), two(-0.5, -0.02, [-0.2, -0.3], 1.45), two(1.5, 1.05, [0.75, -0.25], 1.45)], sinks: true, from: spinning().from, for: spinning().for, rest: WEAPONS.frostfang.special.time, holds: 120, oomph: 1.25 },
  ],
  // A short jab from the hip. Two flat sweeps at knee height, as if everyone were raked together. A deep jab with the whole body behind it, which stays in them, is torn back out over the right shoulder with the back bent far away from them, and goes on up and down on them. The last is the hook (HOOKING): it goes in ahead, and the whole body turns around once with whoever is on it (`hookWay` in rules/features/halberd.ts has the same way).
  nightglass_halberd: [
    { thrust: true, body: [[-1.1, -0.06, 4.2, -1.9, 0, 0, 0, 0, 0.1], [0.32, 0.3, 4.2, 2.5, 0, 0, 0, 0, -0.14], [-0.4, 0.12, 3.6, 0.4, 0, 0, 0, 0, 0]], blade: [two(-0.02, 0.05, [-2.05, -0.55], 1.15), two(0, 0, [-0.03, -0.2], 1.95), two(-0.3, 0.02, [-0.7, -0.4], 1.35)], from: 128, for: 34, stays: 18, rest: 330, holds: 90, oomph: 1.25 },
    { body: [[-2.05, 0.06, 5.8, -1.9, 0, 0, 0, 0, 0.34], [1.35, 0.42, 4.6, 1.9, 0, 0, 0, 0, 0.18], [1.75, 0.28, 3.8, 1.5, 0, 0, 0, 0, 0.1]], blade: [two(-2.75, 0.06, [-1.3, -0.35], 1.05), two(2, -0.16, [1.4, -0.5], 1.5), two(2.7, -0.02, [1.85, -0.42], 1.2)], pace: [0.3, 0.55], from: 316, for: 98, rest: 700, holds: 170, oomph: 1.65 },
    { body: [[2.05, 0.06, 5.8, 1.9, 0, 0, 0, 0, 0.34], [-1.35, 0.42, 4.6, -1.9, 0, 0, 0, 0, 0.18], [-1.75, 0.32, 3.6, -1.9, 0, 0, 0, 0, 0.05]], blade: [two(2.8, 0.06, [1.95, -0.35], 1.05), two(-2.1, -0.16, [-0.65, -0.5], 1.5), two(-2.7, -0.02, [-0.95, -0.4], 1.2)], pace: [0.3, 0.55], from: 306, for: 98, rest: 670, holds: 170, oomph: 1.65 },
    { thrust: true, body: [[-2.05, -0.28, 6.6, -3.8, 0, 0, 0, 0, 0.2], [0.42, 0.56, 6.2, 5, 0, 0, 0, 0, -0.28], [0.32, 0.54, 6.4, 4.7, 0, 0, 0, 0, -0.22]], blade: [two(-0.02, 0.05, [-2.65, -0.6], 1.1), two(0, 0, [0.02, -0.2], 2.25), two(0, -0.03, [0.02, -0.22], 2.15)], from: 252, for: 38, stays: 200, rest: 520, holds: 120, oomph: 2.15 },
    { thrust: true, body: [[0.36, 0.58, 6.6, 4.7, 0, 0, 0, 0, -0.2], [-1.3, -0.44, 3, -3.4, 0, 0, 0, 0, -0.38], [-1.4, -0.48, 2.4, -3.4, 0, 0, 0, 0, -0.45]], blade: [two(0, -0.04, [0.02, -0.22], 2.15), two(-0.15, 0.55, [-1.85, -0.05], 1.1), two(-0.5, 1.15, [-1.6, 0.45], 1.15)], from: 44, for: 58, rest: 250, holds: 100, oomph: 2 },
    { tracks: snapped(stretched(SLAMS, CHOP / 480), CHOP), via: { at: -110, points: { yaw: -2.85, elev: 1.05, roll: 0 }, goes: { yaw: -0.011, elev: -0.005 } }, leaps: { high: 11, from: CHOP - 160, to: CHOP - 2 }, body: [[-0.4, -0.22, -0.6, -1.1, 0, 0, 0, 0, -0.5], [0.1, 0.36, 5.4, 1.5, 0, 0, 0, 0, 0.8], [-0.4, 0.24, 4.2, 0.6, 0, 0, 0, 0, 0.35]], blade: [cleaving(0), cleaving(1), two(-1.3, -0.2, [-0.3, -0.75], 1.05)], arc: cleaving, lofts: true, over: HEAVE.over, from: CHOP - 112, for: 112, stays: 280, rest: 1090, holds: 190, oomph: 2.9 },
    { tracks: HOOKING, leaps: { high: 8, from: HOOKED_AT + HOOK_IN.swings * 0.5, to: HOOKED_AT + HOOK_IN.swings * 0.97 }, body: [[-1.5, 0.4, 6.2, -1.5, 0, 0, 0, 0, 0.35], [0.7, 0.5, 5.5, 3.6, 0, 0, 0, 0, 0.6], [0.8, 0.26, 4, 1.4, 0, 0, 0, 0, 0.25]], blade: [two(hookWay(0), -0.05, [-0.35, -0.3], 1.7), two(0, -0.3, [0.05, -0.5], 1.6), two(0.75, -0.2, [0.55, -0.5], 1.2)], sinks: true, spin: Math.PI * 2, pace: HOOKS, from: HOOKED_AT, for: HOOK_IN.swings, rest: WEAPONS.nightglass_halberd.special.time - 40, holds: 130, oomph: 2.3 },
  ],
  // A dance that never stops turning the same way. A slice runs on into two turns of the whole body, which climb and wind up into a charge, and that lets go into one more wide turn. The fifth is the throw of the right click: moves/storm-charge.ts.
  // All of its face, from the right and from the left. For the last one they sink behind it and charge.
  acorn_shield: [
    ...SHOVES, CHARGED,
    // The right click: a short throw from the hip.
    { ...HURL, body: [[-1.35, 0, 3.2, -1.1, 0, 0, 0.9, 0.3], HURL.body[1], HURL.body[2]], from: 160, for: 92, rest: 520, holds: 40, oomph: 1.15 },
  ],
  // A thump with its face, the two slashes with its rim, and then the whole body whirls around three times with the shield held out. The right click is the throw.
  silver_shield: [
    THUMPS[0], PAIR[0], { ...PAIR[1], rest: 320 }, WHIRLED[0], WHIRLED[1], { ...WHIRLED[2], rest: 450 }, HURL,
  ],
  // A slash up from the right, a slash up from the left across it, a quick bash through the middle of that cross, then the whole body whirls around with the shield held out, and right on into one huge bash. Its ghosts stay behind on all of these ways (nightglass-shield.ts).
  nightglass_shield: [
    { body: [[-1.3, 0.12, 4.2, -1.1, 0, 0, 0.8, 0.1], [0.9, 0.02, 1.4, 1.3, 0, 0, 0.3, -0.6], [1.05, 0, 1.6, 1.2, 0, 0, 0.3, -0.6]], blade: [plate(-2.2, -0.42, 1.05), plate(1.75, 0.5, 1.45, [1.35, 0.4]), plate(2.1, 0.42, 1.25, [1.5, 0.3])], from: 130, for: 96, rest: 330, holds: 60, oomph: 1.25 },
    { body: [[1.25, 0.12, 4.2, 1.1, 0, 0, 0.4, -0.5], [-0.8, 0.02, 1.4, -1.2, 0, 0, 0.7, 0.2], [-1, 0, 1.6, -1.2, 0, 0, 0.7, 0.2]], blade: [plate(2.15, -0.4, 1.05, [1.5, -0.45]), plate(-1.85, 0.5, 1.45), plate(-2.15, 0.4, 1.2)], from: 130, for: 96, rest: 340, holds: 60, oomph: 1.25 },
    RAMMING[0],
    // It goes on from where the bash has carried them, the same way around, and a little more than once, so that it ends drawn back for the last bash. It slows down on the way there and never turns around: Tobias saw every step back between the two.
    // How they really move in this one and the next is in moves/shield-crash.ts. What stands here is for the light behind the shield and for the bash before, which leads into it.
    // `npm run arcs` says nothing about that. The angle of the shield in `comboOf` may only grow (or shrink, from the other side) until the bash lands.
    { body: [[1.75, 0.04, 5, 0.6, 0, 0, 0.6, -0.4], [-1.75, 0.02, 3.4, -1, 0, 0, 1, 0.45], [-1.75, 0.05, 4, -1.1, 0, 0, 1, 0.45]], blade: [plate(1.85, 0.12, 1.15, [1.6, 0.15]), plate(-2.95, 0.16, 1.6), plate(-2.7, 0.3, 1.45)], spin: Math.PI * 4, leaps: { high: 4.5, from: 70, to: 330 }, pace: [0.9, 0.3], from: 30, for: 345, stays: 0, rest: 620, holds: 50, oomph: 1.5 },
    CRASHING[0],
    // The right click: a throw from the hip, in which only its ghost lets go.
    { ...HURL, body: [[-1.4, 0, 3.4, -1.2, 0, 0, 0.9, 0.3], HURL.body[1], HURL.body[2]], from: 54, for: 76, rest: 340, holds: 60, oomph: 1.3 },
    // The dash to it, behind the shield all the way.
    { ...BASHES, body: [[-0.9, 0.3, 4.6, -0.8, 0, 0, 0.8, 0.1], SHOVES[0].body[1], SHOVES[0].body[2]], blade: [facing(-0.35, [-1.1, 0], 1.1, 0), SHOVES[0].blade[1], SHOVES[0].blade[2]], from: 42, for: 48, stays: 70, rest: 410, holds: 60, oomph: 1.8 },
  ],
  storm_staff: [
    { flows: true, body: [[1, -0.06, 1.6, 0.9, 0, 0, 0, 0], [-0.6, 0.26, 4.2, -1.4, 0, 0, 0, 0], [-1.05, 0.2, 3.6, -1.5, 0, 0, 0, 0]], blade: [two(1.9, 0.9, [0.95, 0.5], 1.9), two(-1.2, -0.08, [-0.6, -0.12], 1.9), two(-2.2, 0, [-0.9, 0], 1.8)], from: 135, for: 90, rest: 420, holds: 130, oomph: 1.2 },
    // All others are in moves/storm-dance.ts. Here is only when they go.
    { flows: true, body: ACTED, blade: [two(2.9, 0, [0.7, -0.1]), two(2.9 + Math.PI * 2, 0, [0.5, 0]), two(2.9 + Math.PI * 2, 0, [0.5, 0])], from: 0, for: 340, rest: 700, holds: 230, oomph: 1.9 },
    { flows: true, body: ACTED, blade: [two(2.6, 0, [0.5, 1]), two(2.6 + Math.PI * 2, 0, [0.4, 1]), two(2.6 + Math.PI * 2, 0, [0.4, 1])], from: 0, for: 300, rest: 700, holds: 230, rings: true, oomph: 2.2 },
    { flows: true, glows: true, body: ACTED, blade: [two(WOUND.yaw, 0, [0.5, 0]), two(WOUND.yaw + Math.PI * 2, 0, [0.4, 0]), two(WOUND.yaw + Math.PI * 2, 0, [0.4, 0])], from: 330, for: 190, rest: 950, holds: 110, oomph: 2.4 },
    { flows: true, glows: true, body: ACTED, blade: [two(-2.4, 0, [0.5, 0]), two(-2.4 + Math.PI * 2, 0, [0.4, 0]), two(-2.4 + Math.PI * 2, 0, [0.4, 0])], from: 0, for: 470, rest: 740, holds: 360, rings: true, oomph: 3.4 },
    { thrust: true, body: [CHARGE, [0.75, 0.34, 3.4, 1.6, 0, 0, 0, 0], [0.5, 0.2, 2.6, 1.2, 0, 0, 0, 0]], blade: [CHARGE_BLADE, two(-Math.PI, 0.04, [-0.3, -0.2], 1.6), two(-Math.PI, 0.12, [-0.45, -0.25], 1.35)], from: 50, for: 45, rest: 330, holds: 60, oomph: 1.3 },
  ],
  // The staff is swept wide to one side, and a wave of light flies off it. From there it is drawn on, far behind the shoulder, where they crouch and the light gathers, and comes all the way back with the whole body for the large one.
  cloud_staff: [
    { flows: true, body: [[-0.95, -0.04, 1.8, -0.8, 0, 0, 0.6, 0.3], [0.8, 0.2, 2.8, 1.1, 0, 0, 0.3, -0.5], [1.05, 0.12, 2.4, 1, 0, 0, 0.4, -0.2]], blade: [flat(-2.1, 0.3, 1.25), flat(1.35, 0.1, 1.5), beside(flat(1.95, 0.25, 1.4))], from: 100, for: 104, rest: 374, holds: 96, oomph: 1.2 },
    { glows: true, lofts: true, strains: [226, 417], body: [[1.6, 0.1, 5.2, 1.3, 0, 0, 0.3, -0.7, 0.35], [-1, 0.26, 3, -1.5, 0, 0, 0.8, 0.5, 0.1], READY], blade: [{ ...flat(2.5, 0.4, 1.2), hands: { yaw: 1.5, elev: -0.1 } }, flat(-1.6, 0.06, 1.65), READY_BLADE], pace: [0.25, 0.5], from: 411, for: 117, stays: 148, rest: 913, holds: 148, oomph: 2 },
    // The right click: they fold together over the light, and thrust it up over their head with the whole body.
    { thrust: true, glows: true, body: [[-0.5, 0.24, 5, 0.5, 0, 0, 0.6, 0.3, 0.35], [0.15, -0.16, -1.6, 0.9, 0, 0, 1.6, 0.9, -0.3], [0.1, -0.08, 0, 0.8, 0, 0, 1.1, 0.8, -0.15]], blade: [{ ...flat(-0.2, 0.9, 0.85), hands: { yaw: -0.2, elev: -0.5 } }, { ...flat(0, 1.45, 1.35), hands: { yaw: 0.1, elev: 0.95 } }, { ...flat(0, 1.4, 1.2), hands: { yaw: 0.1, elev: 0.7 } }], leaps: { high: 4, from: 185, to: 400 }, from: 175, for: 75, stays: 90, rest: 620, holds: 110, oomph: 1.8 },
  ],
  // How they play it is in moves/harp-play.ts. Here is only when the hand crosses the strings, and with how much weight.
  moonwood_lantern: [
    { thrust: true, body: ACTED, blade: STRUMMED, from: 168, for: 78, rest: 500, holds: 130, oomph: 1.35 },
    { thrust: true, body: ACTED, blade: STRUMMED, from: 168, for: 78, rest: 500, holds: 130, oomph: 1.35 },
    { thrust: true, glows: true, body: ACTED, blade: STRUMMED, from: 362, for: 80, stays: 170, rest: 850, holds: 160, oomph: 2.4 },
    { thrust: true, glows: true, body: ACTED, blade: STRUMMED, from: 95, for: 75, stays: 130, rest: 540, holds: 110, oomph: 1.4 },
  ],
  // The head lies on the ground far behind. They fold down over it, brace, and throw themselves the other way, but it only moves once the whole body pulls. Then it flies, and pulls them along until they catch it on the other side.
  // For the blow from above it rests behind them, upside down. They crouch, heave it up with an arched back, jump, and fold together over it as it comes down.
  bellringer: [
    { drags: true, body: ACTED, acts: hauled(1), strains: [170, 430], blade: [flat(-2.85, -0.5, 1.45), flat(1.9, -0.06, 1.6), flat(2.85, -0.5, 1.45)], gathers: 2.3, from: 400, for: 225, rest: 930, holds: 220, oomph: 2 },
    { drags: true, body: ACTED, acts: hauled(-1), strains: [175, 435], blade: [flat(2.85, -0.5, 1.45), flat(-1.9, -0.06, 1.6), flat(-2.85, -0.5, 1.45)], gathers: 2.3, from: 405, for: 225, rest: 930, holds: 220, oomph: 2 },
    { drags: true, body: ACTED, acts: [
      [230, [-0.95, 0.3, 6.4, -1.2, 0, 0, 0.9, 0.3, 0.5]], [520, [-0.7, -0.2, 2.2, -1.2, 0, 0, 1, 0.45, -0.35]], [700, [-0.6, -0.26, 4.4, -1, 0, 0, 1, 0.5, -0.55]], [790, [-0.2, -0.05, 0.6, -0.4, 0, 0, 1, 0.2, -0.5]],
      [890, [0.35, 0.42, 6, 1.6, 0, 0, 0.2, -1.1, 0.95]], [980, [0.4, 0.46, 7, 1.7, 0, 0, 0.2, -1.1, 1.05]], [1200, [0.38, 0.42, 6.4, 1.7, 0, 0, 0.2, -1, 0.95]], [1590, [-0.4, 0.3, 5, 1.2, 0, 0, 0.4, -0.6, 0.45]],
    ], strains: [420, 720], leaps: { high: 7.5, from: 700, to: 885 }, blade: [{ ...smashing(0, FLIP), far: 1.45 }, { ...smashing(1), far: 1.6 }, flat(-1.1, -0.5, 1.5)], arc: t => ({ ...smashing(t, FLIP), far: 1.45 + 0.15 * t + 0.35 * Math.sin(Math.PI * t) }), gathers: 2.1, lifts: 430, from: 730, for: 160, stays: 300, rest: 1590, holds: 200, oomph: 2.9 },
    // The right click. They dip into their knees while the hammer goes far back, spring off, hang in the air with an arched back, and as both come down only the belly crunches: the legs stay under them, the back rounds and the face looks at the ground.
    { drags: true, body: ACTED, acts: [
      [110, [-0.8, -0.08, 3.4, -0.9, 0, 0, 1, 0.5, -0.45]], [190, [-0.55, -0.1, 0.4, -0.9, 0, 0, 1, 0.5, -0.55]], [345, [-0.75, -0.2, 0.6, -1.2, 0, 0, 1, 0.55, -0.75]], [410, [-0.25, -0.05, 0.6, -0.4, 0, 0, 1, 0.2, -0.5]],
      [490, [0.28, -0.04, 5.4, 1.4, 0, 0, 0.2, -1.1, 0.9]], [575, [0.32, -0.04, 7, 1.5, 0, 0, 0.2, -1.1, 1.05]], [760, [0.3, -0.03, 6.2, 1.5, 0, 0, 0.2, -1, 0.95]], [1000, [-0.4, 0.03, 3.4, 1, 0, 0, 0.4, -0.6, 0.4]],
    ], nods: [[345, 0], [490, 0.55], [760, 0.55], [1000, 0.1]], leaps: { high: 36, from: 130, to: 478 }, blade: [{ ...smashing(0, FLIP), far: 1.45 }, { ...smashing(1), far: 1.6 }, flat(-1.1, -0.5, 1.5)], arc: t => ({ ...smashing(t, FLIP), far: 1.45 + 0.15 * t + 0.35 * Math.sin(Math.PI * t) }), gathers: 2.1, lifts: 110, from: 335, for: 145, stays: 220, rest: 1000, holds: 200, oomph: 2.9 },
  ],
  // A leap with the whole body behind the point, another stab, one that a long step carries, and a deep one with everything behind it. The last three are the dash: two that hardly draw back, and one that ends it.
  edelweiss_spear: [
    { thrust: true, body: [[-1, 0.09, 2.2, 0.9, 0, 0, 0, 0], [-0.45, 0.17, 2.5, 1.15, 0, 0, 0, 0], [-0.65, 0.14, 2.4, 1.1, 0, 0, 0, 0]], blade: [pointed(0.08, 0.08, [-2, -0.9], 1), pointed(0, 0, [0.34, -0.4], 1.45), pointed(0.04, 0.03, [-0.2, -0.8], 1.1)], from: 74, for: 58, rest: 300, holds: 110, oomph: 1.2 },
    { thrust: true, body: [[-0.95, 0.1, 2.3, 1, 0, 0, 0, 0], [-0.4, 0.18, 2.6, 1.2, 0, 0, 0, 0], [-0.65, 0.15, 2.4, 1.1, 0, 0, 0, 0]], blade: [pointed(0.06, 0.12, [-1.9, -0.95], 1), pointed(0, 0.06, [0.34, -0.3], 1.45), pointed(0.04, 0.06, [-0.3, -0.8], 1.1)], from: 74, for: 58, rest: 300, holds: 110, oomph: 1.2 },
    { thrust: true, body: [[-1.1, 0.07, 2.6, 0.7, 0, 0, 0, 0], [-0.35, 0.22, 2.9, 1.4, 0, 0, 0, 0], [-0.55, 0.18, 2.7, 1.3, 0, 0, 0, 0]], blade: [pointed(0.06, 0.06, [-2.2, -0.85], 1), pointed(0, 0, [0.34, -0.36], 1.6), pointed(0.03, 0.02, [-0.2, -0.75], 1.15)], from: 160, for: 66, stays: 40, rest: 430, holds: 110, oomph: 1.4 },
    { thrust: true, glows: true, body: [[-1.25, 0.03, 3.1, 0.4, 0, 0, 0, 0], [-0.25, 0.32, 3.8, 1.7, 0, 0, 0, 0], [-0.35, 0.28, 3.6, 1.6, 0, 0, 0, 0]], blade: [pointed(0.06, 0.08, [-2.4, -0.8], 1.05), pointed(0, -0.02, [0.34, -0.34], 1.8), pointed(0, 0, [0.28, -0.45], 1.45)], from: 274, for: 72, stays: 110, rest: 740, holds: 150, oomph: 1.9 },
    { thrust: true, body: [[-1.1, 0.26, 4, 1, 0, 0, 0, 0], [-0.3, 0.33, 3.4, 1.7, 0, 0, 0, 0], [-0.6, 0.3, 3.4, 1.4, 0, 0, 0, 0]], blade: [pointed(0.04, 0.04, [-1.8, -0.9], 1), pointed(0, 0, [0.34, -0.36], 1.4), pointed(0.03, 0.02, [-0.6, -0.8], 1.05)], from: 45, for: 46, rest: 140, holds: 20, oomph: 1.35, glows: true },
    { thrust: true, body: [[-1.5, -0.1, 4.6, -1.2, 0, 0, 0, 0], [0.1, 0.42, 4.2, 2.5, 0, 0, 0, 0], [-0.3, 0.36, 4, 1.8, 0, 0, 0, 0]], blade: [pointed(0.05, 0.1, [-2.3, -0.8], 1.05), pointed(0, 0, [0.34, -0.32], 1.85), pointed(0.03, 0.02, [-0.4, -0.7], 1.3)], from: 58, for: 42, rest: 160, holds: 20, oomph: 2.1, glows: true },
    { thrust: true, body: [[-1.75, -0.18, 5, -1.4, 0, 0, 0, 0], [0.25, 0.48, 5, 3.3, 0, 0, 0, 0], [0.1, 0.42, 4.8, 2.9, 0, 0, 0, 0]], blade: [pointed(0.05, 0.1, [-2.5, -0.75], 1.05), pointed(0, -0.02, [0.34, -0.3], 2.15), pointed(0, 0, [0.3, -0.42], 1.8)], from: 64, for: 46, stays: 130, rest: 640, holds: 170, oomph: 3, glows: true },
  ],
};
/** On test links, the combos with everything that their sliders moved. */
const MOVED = new Map<WeaponName, readonly Cut[]>();
/** How far back the blade goes and how far the arm does, and how far both lean over to the side, as in SMASH. The arm is ahead of the blade until they land. */
const FURTHER = { blade: 3.85, arm: 2.45, tip: 0.3 };
const reaching = (t: number): Blade => {
  const blade = smashing(t, FURTHER.blade, FURTHER.tip), arm = smashing(1 - (1 - t) ** 1.5, FURTHER.arm, FURTHER.tip);
  // Behind them it passes the place where left turns into right, and it has to come from the right.
  return { ...blade, yaw: blade.yaw > 2 ? blade.yaw - Math.PI * 2 : blade.yaw, hands: { yaw: arm.yaw, elev: arm.elev } };
};
/** The Wooden Sword's own: CUTS with a smash that has what the newer swings have: the second slash carries the blade on, up and over the shoulder. The legs stay under them, only the chest arches back a little, and the sword goes far behind the back. The hips and the chest go ahead of it, and it lands at the same moment. */
const BEST: readonly Cut[] = [CUTS[0]!, CUTS[1]!, { ...CUTS[2]!, hangs: true, lofts: true, body: [[-0.6, -0.06, 0.5, -0.7, 0, 0, 1, 0.35, -0.22], [0.35, 0.36, 3.8, 1.2, 0, 0, 0.3, -0.9, 0.35], CUTS[2]!.body[2]], arc: reaching, blade: [reaching(0), reaching(1), CUTS[2]!.blade[2]], leaps: { high: 1.2, from: 250, to: 398 }, oomph: 1.3 }, ...CUTS.slice(3)];
/** How much quicker each blow goes from fully drawn to where it ends, as a part of the time that its cut has above. It lands at the same moment: it is drawn back for longer instead, and has longer until the next one, so a combo takes as long as before. The further and the lighter a weapon swings, the more. Stabs, whole turns and what already falls within 60 ms stay as they are. Whoever changes these measures BLADE_WAYS again (rules/features/blade-way.ts). */
const SNAPS: { readonly [W in WeaponName]?: readonly number[] } = {
  thorn_sword: [0.2, 0.2], moonsliver: [0, 0.25, 0.25, 0.25], greatsword: [0.2, 0.2], frostfang: [0.3, 0.3, 0.27], harvest_sickle: [0.2, 0.25, 0.25], bellringer: [0.2, 0.2, 0.15],
  cloud_staff: [0.2, 0.15], silver_shield: [0, 0, 0, 0, 0, 0, 0.15],
};
/** For how much longer each blow is drawn back, and rests before the next one, in milliseconds. The cuts above are without it, and `contact` and `time` in WEAPONS with it, so change both together. */
const CALMER: { readonly [W in WeaponName]?: readonly (readonly [winds: number, waits: number])[] } = {
  thorn_sword: [[40, 40], [50, 40], [0, 60]], moonsliver: [[60, 60], [80, 45], [80, 45], [80, 60], [60, 80]], greatsword: [[40, 30], [40, 30], [30, 50]],
  frostfang: [[50, 40], [50, 40], [40, 40], [0, 60]], harvest_sickle: [[40, 30], [40, 30], [40, 30], [0, 0], [0, 60]],
};
const snappier = (weapon: WeaponName, cuts: readonly Cut[]): readonly Cut[] => cuts.map((cut, i) => {
  const less = SNAPS[weapon]?.[i] ?? 0, [winds, waits] = CALMER[weapon]?.[i] ?? [0, 0]; if (!less && !winds && !waits) return cut;
  const lands = clamp((moveIn(weapon, i).contact - winds - cut.from) / cut.for), quick = cut.for * (1 - less);
  return { ...cut, from: cut.from + winds + cut.for * less * lands, rest: cut.rest + winds + waits, for: quick, ...(cut.stays && { stays: cut.stays + cut.for * less * (1 - lands) }) };
});
const SNAPPED = new Map<WeaponName, readonly Cut[]>();
const waysOf = (weapon: WeaponName): readonly Cut[] | undefined => {
  const moved = MOVED.get(weapon) ?? SNAPPED.get(weapon); if (moved && WHIP.on) return moved;
  const cuts = MOVED.get(weapon) ?? (weapon === 'thorn_sword' && WHIP.on ? BEST : undefined) ?? OWN[weapon] ?? WAYS[kinOf(weapon)];
  if (!WHIP.on || !cuts || !SNAPS[weapon]) return cuts;
  const snapped = snappier(weapon, cuts); SNAPPED.set(weapon, snapped); return snapped;
};
/** A round can come from the other side (rules/features/turned.ts). In this file a move with this added is that same blow from the other side. */
const OTHER = 100, plain = (move: number) => move % OTHER;
export const drawnMove = ({ move, turned }: { move: number; turned?: boolean | undefined }) => move + (turned ? OTHER : 0);
const mirrorBody = ([twist, lean, drop, stride, ...rest]: Stance): Stance => [-twist, lean, drop, -stride, ...rest] as unknown as Stance;
/** Both hands hold it, and the left shoulder is where the right one would be, so the arms go to the other side of a line between the two. */
const mirrorBlade = (b: Blade): Blade => ({ ...b, yaw: -b.yaw, roll: -b.roll, ...(b.hands && { hands: { ...b.hands, yaw: Math.max(-1.1, Math.min(1.75, 1 - b.hands.yaw)) } }) });
/** Which way a blade points, from -π to π. One that ends almost straight behind them can be a little past that, so there the hands say on which side it is, or the way that it came. */
const sideOf = ({ yaw, hands }: Blade) => { const at = wrap(yaw); return Math.abs(at) <= 2.75 ? at : hands ? Math.abs(at) * Math.sign(wrap(hands.yaw) - 0.5) : Math.abs(yaw) < 4.2 ? yaw : at; };
const three = <T, U>([a, b, c]: readonly [T, T, T], f: (of: T) => U): readonly [U, U, U] => [f(a), f(b), f(c)];
const mirrorCut = (cut: Cut): Cut => { const blade = three(cut.blade, mirrorBlade); return { ...cut, body: three(cut.body, mirrorBody), blade, ...(cut.path && { path: curling(blade[0], blade[1]) }), ...(cut.spin && { spin: -cut.spin }) }; };
/** A cut that goes where another one does, but at its own time and with its own weight. The way from the left and the way from the right are both there already for a hand that holds a sword. */
const asCut = (cut: Cut, way: Cut): Cut => ({ ...cut, body: way.body, blade: way.blade, ...(way.acts && { acts: way.acts }) });
/** The same turn of the whole body the other way around. The sword arm stays the right one. */
const spinsBack = (cut: Cut, start: Blade): Cut => ({ ...cut, body: three(cut.body, body => (body === READY ? READY : mirrorBody(body))), blade: [start, { ...cut.blade[1], yaw: -cut.blade[1].yaw }, cut.blade[2] === READY_BLADE ? READY_BLADE : { ...cut.blade[2], yaw: -cut.blade[2].yaw }], spin: -(cut.spin ?? 0) });
/** One that begins in the middle of a turn. */
const spinsAgain = (cut: Cut): Cut => spinsBack(cut, { ...cut.blade[0], yaw: -cut.blade[0].yaw });
/** How each combo looks from the other side. Blows from above and stabs from far back keep their own way, because the weapon gets there from anywhere. */
const OTHERS: { readonly [W in WeaponName]?: (cuts: readonly Cut[]) => readonly Cut[] } = {
  thorn_sword: ([a, b, ...rest]) => [asCut(a!, b!), asCut(b!, a!), ...rest],
  greatsword: ([a, b, c, ...rest]) => [mirrorCut(a!), mirrorCut(b!), mirrorCut(c!), ...rest],
  // The first stab comes from the left hip, across the body, and leads into the cut from the right.
  moonsliver: ([stab, b, c, d, ...rest]) => [{ ...stab!, body: [mirrorBody(stab!.body[0]), stab!.body[1], CUTS[0]!.body[0]], blade: [{ ...stab!.blade[0], hands: { yaw: 1.35, elev: stab!.blade[0].hands?.elev ?? -0.5 } }, stab!.blade[1], CLEAR[0].blade[0]] }, asCut(b!, c!), asCut(c!, b!), asCut(d!, c!), ...rest],
  harvest_sickle: ([a, b, c, d, e, ...rest]) => [asCut(a!, b!), asCut(b!, a!), asCut(c!, b!), spinsBack(d!, { ...d!.blade[0], yaw: -d!.blade[0].yaw, hands: { yaw: -d!.blade[0].yaw, elev: d!.blade[0].elev } }), spinsBack(e!, { ...e!.blade[0], yaw: -e!.blade[0].yaw }), ...rest],
  frostfang: ([a, b, c, ...rest]) => [mirrorCut(a!), mirrorCut(b!), mirrorCut(c!), ...rest],
  bellringer: ([a, b, ...rest]) => [asCut(a!, b!), asCut(b!, a!), ...rest],
  silver_shield: ([thump, a, b, first, second, third, ...rest]) => [asCut(thump!, THUMPS[1]), asCut(a!, b!), asCut(b!, a!), spinsBack(first!, b!.blade[0]), spinsAgain(second!), spinsAgain(third!), ...rest],
  nightglass_shield: ([a, b, bash, spin, crash, ...rest]) => [asCut(a!, b!), asCut(b!, a!), asCut(bash!, RAMMING[1]), spinsBack(spin!, plate(-1.9, 0.12, 1.1)), asCut(crash!, CRASHING[1]), ...rest],
};
/** Whose round ends on the side across from where it began, so that the next one comes back from there. */
const CROSSES: ReadonlySet<WeaponName> = new Set(['greatsword', 'silver_shield', 'nightglass_shield']);
const turnedCuts = new WeakMap<readonly Cut[], { here: readonly Cut[]; there: readonly Cut[] }>();
function sidesOf(weapon: WeaponName, cuts: readonly Cut[]) {
  let both = turnedCuts.get(cuts);
  // Without the way back over the head, which is only there because the next round always began on the same side.
  if (!both) { const here = CROSSES.has(weapon) ? cuts.map(({ carries: _, ...cut }): Cut => cut) : cuts; turnedCuts.set(cuts, both = { here, there: OTHERS[weapon]!(here) }); }
  return both;
}
const cutAt = (weapon: WeaponName, move: number): Cut | undefined => {
  const cuts = waysOf(weapon); if (!cuts || !OTHERS[weapon] || !TURNED.on && move < OTHER) return cuts?.[plain(move)];
  const { here, there } = sidesOf(weapon, cuts); return (move < OTHER ? here : there)[plain(move)];
};
/** The blow after this one in the same combo. After the last of a round that ends on the other side, that is the first one from there. */
const nextOf = (weapon: WeaponName, move: number): Cut | undefined => plain(move) + 1 < WEAPONS[weapon].moves.length ? cutAt(weapon, move + 1) : TURNED.on && CROSSES.has(weapon) && plain(move) + 1 === WEAPONS[weapon].moves.length ? cutAt(weapon, move < OTHER ? OTHER : 0) : undefined;
/** The same blade, with as few whole turns as it can have on its way to another. The Silver Staff goes around and around. */
const unwound = (blade: Blade, to: Blade, onward = false): Blade => {
  const all = Math.PI * 2, whole = (of: number, near: number) => of - Math.round((of - near) / all) * all, yaw = whole(blade.yaw, to.yaw);
  // It only turns on the same way, and never back, but for a little.
  const turned = onward && yaw > to.yaw + 0.4 ? yaw - all : yaw;
  return { ...blade, yaw: turned, elev: whole(blade.elev, to.elev), ...(blade.hands && { hands: { ...blade.hands, yaw: blade.hands.yaw + turned - blade.yaw } }) };
};
/** The same blade, with it and the arms each as near as they can be to another one's, so that both go the short way there. */
const shortly = (blade: Blade, to: Blade): Blade => { const near = (of: number, other: number) => other + wrap(of - other); return { ...blade, yaw: near(blade.yaw, to.yaw), ...(blade.hands && { hands: { ...blade.hands, yaw: near(blade.hands.yaw, to.hands?.yaw ?? to.yaw) } }) }; };
/** The staff points ahead while its beam flows, and dips a little with each pulse. It stays up at the end, because the beam mostly goes on. */
const CASTING: Stance = [0.25, 0.1, 1, 0.6, 0, 0, 0.55, 0.1], CASTING_BLADE: Blade = { yaw: 0.05, elev: 0.1, wrist: 0.85, roll: 0, far: 1.1 };
/** What the body adds as it throws the beam out. */
const THROWS: Stance = [0.35, 0.2, 1.6, 0.8, 0, 0, 0, 0, 0.08];
/** The Wooden Staff's right click: its foot comes down on the ground at once, which sends out the blast, and they stay low for a moment as it goes. Each with its moment. */
const PLANTS: readonly (readonly [ms: number, stance: Stance, blade: Blade])[] = [
  [65, [0.2, 0.28, 5, 0.9, 0, 0, 0.9, 0.7, 0.4], { yaw: 0.2, elev: 1.5, wrist: 0, roll: 0, far: 1.15, hands: { yaw: 0.2, elev: -0.35 }, slide: 0.17 }],
  [120, [0.2, 0.3, 5.4, 1, 0, 0, 0.9, 0.7, 0.42], { yaw: 0.2, elev: 1.5, wrist: 0, roll: 0, far: 1.17, hands: { yaw: 0.2, elev: -0.38 }, slide: 0.17 }],
  [260, [0.2, 0.2, 3.8, 0.9, 0, 0, 0.9, 0.7, 0.3], { yaw: 0.2, elev: 1.5, wrist: 0, roll: 0, far: 1.12, hands: { yaw: 0.2, elev: -0.3 }, slide: 0.17 }],
  [460, CASTING, CASTING_BLADE],
];
function planting(ms: number, from: Stance, fromBlade: Blade): { stance: Stance; blade: Blade } {
  let before: readonly [number, Stance, Blade] = [0, from, fromBlade];
  for (const key of PLANTS) { if (ms < key[0]) { const q = clamp((ms - before[0]) / (key[0] - before[0])), t = key === PLANTS[0] ? 1 - (1 - q) ** 2 : smooth(q); return { stance: each(before[1], key[1], t), blade: { ...blend(before[2], key[2], t), glow: 0.6 * Math.exp(-(((ms - 40) / 110) ** 2)) } }; } before = key; }
  return { stance: before[1], blade: before[2] };
}
function casting(ms: number, from: Stance, fromBlade: Blade, move = 0): { stance: Stance; blade: Blade } {
  if (move) return planting(ms, from, fromBlade);
  // They swing it over and throw the beam out of it, with a push of the body. When it points ahead already, there is none.
  const throws = clamp((Math.abs(wrap(fromBlade.yaw - CASTING_BLADE.yaw)) + Math.abs(fromBlade.elev - CASTING_BLADE.elev)) / 1.2) * Math.exp(-(((ms - 185) / 75) ** 2));
  const t = smooth(clamp(ms / 210)), beat = STAFF.pulses.reduce((sum, { at }) => sum + Math.exp(-(((ms - at) / 90) ** 2)), 0);
  const blade = blend(fromBlade, CASTING_BLADE, t);
  const stance = each(from, CASTING, t).map((v, i) => (v ?? 0) + throws * (THROWS[i] ?? 0)) as unknown as Stance;
  return { stance, blade: { ...blade, elev: blade.elev - 0.14 * beat - 0.3 * throws, far: blade.far + 0.1 * beat + 0.18 * throws, glow: 0.35 * Math.min(1, beat) } };
}
/** Which way around the body goes in a blow: 1 or -1 as for `turn`, and 0 without one of its own. */
function turnsWith(weapon: WeaponName, move: number): number { const cut = cutAt(weapon, move); return cut ? Math.sign(cut.body[1][0] - cut.body[0][0] + (cut.spin ?? 0)) : 0; }
/** Which way the blade of a cut to the side points, from the way of the blow, in radians. Null for one that comes down from above, and before and after it is on its way. */
function yawOf(weapon: WeaponName, move: number): ((ms: number) => number) | null {
  const cut = cutAt(weapon, move);
  return !cut || cut.arc || cut.thrust ? null : ms => { const t = along(cut, ms); return mix(cut.blade[0].yaw, cut.blade[1].yaw, t) + (cut.spin ?? 0) * t; };
}
/** From a to b, setting off with one speed and arriving with another, for t from 0 to 1. The speeds are for the whole way. */
const glide = (a: number, b: number, sets: number, ends: number, t: number) => { const u = t * t, w = u * t; return (2 * w - 3 * u + 1) * a + (w - 2 * u + t) * sets + (3 * u - 2 * w) * b + (w - u) * ends; };
/** So far a swing may carry on past the place where it turns back, in radians: more would look like another swing. */
const SWEPT = 2.2;
/** The numbers of a blade that say where it is. */
const partsOf = ({ yaw, elev, wrist, roll, far, hands }: Blade) => [yaw, elev, wrist, roll, far, hands?.yaw ?? yaw, hands?.elev ?? elev];
/** How fast body and blade move, for each millisecond. */
export interface Going { stance: readonly number[]; blade: readonly number[] }
const STILL: Going = { stance: [], blade: [] };
const goingFrom = (was: { stance: Stance; blade: Blade }, is: { stance: Stance; blade: Blade }, ms: number): Going => {
  const a = partsOf(was.blade), many = Math.max(was.stance.length, is.stance.length);
  return { stance: Array.from({ length: many }, (_, i) => ((is.stance[i] ?? 0) - (was.stance[i] ?? 0)) / ms), blade: partsOf(is.blade).map((v, i) => (v - a[i]!) / ms) };
};
/** Body and blade on their way from one place to another in `ms`, without a stop at either end: they leave as fast as they came, and arrive as fast as they go on. So one swing flows into the next. */
function flowing(a: { stance: Stance; blade: Blade }, b: { stance: Stance; blade: Blade }, came: Going, goes: Going, ms: number, t: number): { stance: Stance; blade: Blade } {
  const slope = (v: number | undefined, way: number, most: number) => { const all = (v ?? 0) * ms, cap = Math.max(most, Math.abs(way) * 1.5); return Math.max(-cap, Math.min(cap, all)); };
  const stance = Array.from({ length: Math.max(a.stance.length, b.stance.length) }, (_, i) => { const x = a.stance[i] ?? 0, y = b.stance[i] ?? 0, most = i === 2 ? 3 : 0.8; return glide(x, y, slope(came.stance[i], y - x, most), slope(goes.stance[i], y - x, most), t); }) as Stance;
  const from = partsOf(a.blade), to = partsOf(b.blade), [yaw, elev, wrist, roll, far, handYaw, handElev] = from.map((x, i) => glide(x, to[i]!, slope(came.blade[i], to[i]! - x, i === 4 ? 0.3 : i > 4 ? 0.7 : i ? 0.9 : SWEPT), slope(goes.blade[i], to[i]! - x, i === 4 ? 0.3 : i > 4 ? 0.7 : i ? 0.9 : SWEPT), t));
  return { stance, blade: { ...blend(a.blade, b.blade, t), yaw: yaw!, elev: elev!, wrist: wrist!, roll: roll!, far: far!, ...((a.blade.hands ?? b.blade.hands) && { hands: { yaw: handYaw!, elev: handElev! } }) } };
}
/** The body of a cut that has `acts`. */
function acting({ acts, strains }: Cut, ms: number, from: Stance): Stance {
  const next = acts!.findIndex(([at]) => at > ms), [, last] = acts![acts!.length - 1]!;
  let stance = last;
  if (next >= 0) { const [begins, a] = next ? acts![next - 1]! : [0, from] as const, [ends, b] = acts![next]!; const long = ends - begins, after = acts![next + 1], before = next > 1 ? acts![next - 2]! : [0, from] as const, t = (ms - begins) / long;
    // It never stands still on the way from one place to the next.
    stance = Array.from({ length: 9 }, (_, i) => { const x = a[i] ?? 0, y = b[i] ?? 0, sets = next ? (y - (before[1][i] ?? 0)) / (ends - before[0]) * long : 0, stops = after ? ((after[1][i] ?? 0) - x) / (after[0] - begins) * long : 0; return glide(x, y, sets, stops, t); }) as Stance; }
  if (strains && ms > strains[0] && ms < strains[1]) {
    const much = Math.sin(Math.PI * (ms - strains[0]) / (strains[1] - strains[0])), shake = Math.sin(ms / 10) * 0.022 * much;
    stance = stance.map((v, i) => (i === 0 || i === 8 ? v! + shake : v)) as Stance;
  }
  return stance;
}
/** How far the head looks down at this moment. */
const nodding = (nods: NonNullable<Cut['nods']>, ms: number) => { const next = nods.findIndex(([at]) => at > ms); if (next < 0) return nods.at(-1)![1]; if (!next) return nods[0]![1]; const [a, x] = nods[next - 1]!, [b, y] = nods[next]!; return mix(x, y, smooth((ms - a) / (b - a))); };
/** How high they are in the jump of a cut. */
const hopOf = ({ leaps }: Cut, ms: number) => (leaps ? leaps.high * Math.sin(Math.PI * clamp((ms - leaps.from) / (leaps.to - leaps.from))) : 0);
/** How far a cut is along its way, from 0 to 1. */
const along = (cut: Cut, ms: number) => { const q = clamp((ms - cut.from) / cut.for); const [begins, ends] = cut.pace ?? (cut.flows ? [0.8, 0.8] : cut.thrust ? [0.6, 0.3] : [0.3, 0.45]); return cut.gathers ? q ** cut.gathers : glide(0, 1, begins, ends, q); };
/** A sword's cut, for the light that an element gives it. */
export const cutting = (weapon: WeaponName, move: number, ms: number, from: Stance, fromBlade: Blade): { stance: Stance; blade: Blade; hop: number } => swinging(weapon, move, ms, from, fromBlade);
export const cutOf = (weapon: WeaponName, move: number): Pick<Cut, 'from' | 'for'> => slashes(weapon, move);
/** When its trail shows. What comes down from above sets off so slowly that there is nothing to see at first. */
const seen = (cut: Cut) => (cut.tracks && cut.arc ? { from: cut.from + cut.for * 0.45, for: cut.for * 0.55 } : cut);
/** From when to when a move really slashes, in its own milliseconds. This is the one place that says when anything may trail behind a weapon, be it air, an element or fire: never while it is drawn back, brought home or carried over into the next slash (tests/slash-trails.test.ts). turns: how often the whole body turns in a charged spin. */
const slashes = (weapon: WeaponName, move: number, turns = 0): Pick<Cut, 'from' | 'for'> => (turns ? twirlTrail(turns) : (weapon === 'storm_staff' ? trailOf(plain(move)) : null) ?? seen(cutAt(weapon, move)!));
/** How much longer than the slash its fire may go on, until it has faded with the blade, in milliseconds. */
const BURNS_OUT = 40;
/** Whether someone's weapon really slashes right now. Weapons without cuts, such as bows, say yes for their whole swing. */
export function isSlashing(swing: Swing | undefined, ms: number): boolean {
  if (!swing) return false;
  const move = drawnMove(swing), turns = swing.turns ?? 0; if (!cutAt(swing.weapon, move)) return true;
  const { from, for: goes } = slashes(swing.weapon, move, turns); return ms >= from && ms <= from + goes + BURNS_OUT;
}
/** Where the body and the blade are `ms` into a cut that began from a stance. */
function swinging(weapon: WeaponName, move: number, ms: number, from: Stance, fromBlade: Blade, came: Going = STILL): { stance: Stance; blade: Blade; spin?: number; hop: number } {
  const cut = cutAt(weapon, move)!, held = swung(weapon, move, ms, from, fromBlade, came);
  const hop = hopOf(cut, ms);
  return { ...held, ...(cut.acts && { stance: acting(cut, ms, from) }), ...(LONG.has(weapon) && { blade: skimming(weapon, held.stance, held.blade, hop, cut, ms) }), hop };
}
const tipAt = new THREE.Vector3();
/** These are so long that a low blade would be in the ground. Their tip runs along the grass instead, except where a blow drives it in. The head of the halberd is wide, so it stays higher, and only its edge bites. */
const LONG: ReadonlySet<WeaponName> = new Set(['frostfang', 'nightglass_halberd']);
function skimming(weapon: WeaponName, stance: Stance, blade: Blade, hop: number, { bites = 0, from, for: long, stays = 0 }: Cut, ms: number): Blade {
  const end = from + long, reach = tipOf(weapon) + 0.04, above = weapon === 'nightglass_halberd' ? 0.32 : 0.07, low = above - (bites + above) * Number(bites > 0) * clamp((ms - from) / long) * (1 - smooth(clamp((ms - end - stays) / 160)));
  let lifted = blade;
  // Lifting it moves the hands a little too, so it looks twice.
  for (let i = 0; i < 2; i++) {
    const { y } = onBlade({ x: 0, z: 0 }, poseOf(stance, lifted, 0, 0, hop), reach, tipAt);
    if (y >= low - 0.002) break;
    lifted = { ...lifted, elev: Math.asin(Math.min(1, Math.sin(lifted.elev) + (low - y) / reach)) };
  }
  return lifted;
}
/** A moment of a swing in any way of moving. */
interface Moved { stance: Stance; blade: Blade; spin?: number; hop: number; more?: More | null }
/** The Silver Spear's stabs, with a weight for each part of the body (moves/springs.ts), so that nothing stops between two of them. sped: how fast each part moved as it began. */
function springing(weapon: WeaponName, move: number, from: Stance, fromBlade: Blade, more: More | null, sped: Body | null): (ms: number) => Moved {
  const began = bodyOf({ stance: from, blade: fromBlade, more }), target = (ms: number) => bodyOf({ ...swung(weapon, move, ms, from, fromBlade, STILL), more: null });
  // Between two quick stabs the body hardly moves: the arm does the stabbing. The lunges of the right click throw all of it.
  return ms => heldOf(springAt(ms, began, target, sped, move < WEAPONS[weapon].moves.length ? 'quick' : 'lunge'));
}
const hurls = (weapon: WeaponName, move: number) => !!cutAt(weapon, move)?.hurls;
const whips = (weapon: WeaponName, move: number) => WHIP.on && WHIPPED.has(weapon) && !!cutAt(weapon, move);
/** How far around a moment a swing is evened out, in milliseconds. The longest blades show the most of a corner. */
const EVEN: { readonly [W in WeaponName]?: number } = { frostfang: 28, nightglass_halberd: 26, bellringer: 18, greatsword: 16, acorn_maul: 14 };
/** A swing as its cut has it, which goes on as fast as each part went before (for each second). */
function hauledBy(weapon: WeaponName, move: number, from: Stance, fromBlade: Blade, sped: Body | null): (ms: number) => Body {
  const was = bodyOf({ stance: from, blade: fromBlade, more: null }), going = sped ? goingFrom(heldOf(was), heldOf(Object.fromEntries(PARTS.map(p => [p, was[p] + sped[p] / 1000])) as Body), 1) : STILL;
  return ms => ({ ...bodyOf({ ...swinging(weapon, move, ms, from, fromBlade, going), more: null }), hop: 0 });
}
const aimed = (yaw: number, elev: number, to = new THREE.Vector3()) => to.set(Math.cos(elev) * Math.sin(yaw), Math.sin(elev), Math.cos(elev) * Math.cos(yaw));
/** Which way around a weapon's blow goes: 1 or -1. */
const wayOf = (weapon: WeaponName, move: number) => { const cut = cutAt(weapon, move), { spin = 0, blade } = cut ?? {}, goes = blade && !cut?.arc && !cut?.thrust ? blade[1].yaw - blade[0].yaw : 0; return Math.sign(spin) || Math.sign(goes) || 1; };
/** Whether one swing already draws back for the other. */
const gathers = (last: { weapon: WeaponName; move: number }, now: { weapon: WeaponName; move: number }) => last.weapon === now.weapon && now.move === 0 && !!cutAt(last.weapon, last.move)?.carries;
/** How long that takes at its furthest, in milliseconds. */
const LEANS_ON = 70;
/** A swing that goes through the body and whips out at the end (moves/whip.ts). sped: how fast each part moved as it began, for each second. */
function whipping(weapon: WeaponName, move: number, from: Stance, fromBlade: Blade, more: More | null, sped: Body | null, carried = false): (ms: number) => Moved {
  if (hurls(weapon, move)) { const goes = hurling(bodyOf({ stance: from, blade: fromBlade, more }), sped, moveIn(weapon, plain(move)).contact); return ms => ({ ...heldOf(goes(ms)), hop: 0 }); }
  const cut = cutAt(weapon, move)!, follows = nextOf(weapon, move), then = plain(move) + 1 < WEAPONS[weapon].moves.length ? move + 1 : move < OTHER ? OTHER : 0, first = cutAt(weapon, 0)!, { time } = moveIn(weapon, plain(move));
  const at = (which: number, start: Stance, blade: Blade) => (ms: number) => bodyOf({ ...swung(weapon, which, ms, start, blade, STILL), more: null });
  const across = (c: Cut) => !c.thrust && !c.arc && !c.path && Math.abs(c.blade[1].yaw - c.blade[0].yaw) > 1.8;
  const way = (c: Cut) => (Math.abs(c.blade[1].yaw - c.blade[0].yaw) > 1.8 ? Math.sign(c.blade[1].yaw - c.blade[0].yaw) : 0);
  // The hammer is thrown by the whole body already (`acts`), so only its corners go.
  const goes = evened(cut.acts ? hauledBy(weapon, move, from, fromBlade, sped) : whipped({ cut, at: at(move, from, fromBlade), rests: bodyOf({ stance: cut.body[2], blade: cut.blade[2], more: null }), sweeps: across(cut), own: !!cut.arc, lofts: !!cut.lofts,
    carried, ...(cut.carries && { carries: { ...cut.carries, next: first, at: at(0, cut.body[2], cut.blade[2]), sweeps: across(first), begins: time } }),
    next: follows && (!follows.arc || follows.lofts) ? { lofts: !!follows.lofts, cut: follows, at: at(then, cut.body[2], cut.blade[2]), sweeps: across(follows), turns: !cut.thrust && !follows.thrust && way(cut) * way(follows) < 0, begins: time } : null },
    bodyOf({ stance: from, blade: fromBlade, more }), sped && Object.fromEntries(PARTS.map(p => [p, sped[p] / 1000])) as Body), cut, cut.hangs ? 5 : EVEN[weapon] ?? 9);
  // A turn of the whole body doesn't end dead: it leans on into it for a moment.
  const end = cut.from + cut.for, turnOf = (ms: number) => swung(weapon, move, ms, from, fromBlade, STILL).spin ?? 0, leaves = cut.spin && !follows ? (turnOf(end - 0.01) - turnOf(end - 2.01)) / 2 : 0;
  // The hammer's head hangs behind the arms, which pull it along.
  const led = (ms: number) => { const now = goes(ms); if (!cut.acts) return now; const soon = goes(ms + 30 * WHIP.lag * WHIP.much); 
    // From behind over the head the angles jump, so it goes the short way there.
    const a = aimed(now.armYaw, now.armElev), far = a.angleTo(aimed(soon.armYaw, soon.armElev, point));
    if (far > 1e-4) a.applyAxisAngle(side.crossVectors(a, point).normalize(), ahead(far));
    const yaw = Math.atan2(a.x, a.z); return { ...now, armYaw: yaw + Math.round((now.armYaw - yaw) / (Math.PI * 2)) * Math.PI * 2, armElev: Math.asin(Math.max(-1, Math.min(1, a.y))) };
  };
  return ms => {
    const held = heldOf(led(ms)), hop = hopOf(cut, ms), late = ms - end, spin = leaves && late >= 0 ? leaves * late * Math.exp(-late / LEANS_ON) : swung(weapon, move, ms, from, fromBlade, STILL).spin;
    const nod = cut.nods && held.more ? nodding(cut.nods, ms) : 0;
    return { ...held, ...(nod && { more: { ...held.more!, head: [held.more!.head[0], held.more!.head[1] + nod, held.more!.head[2]] as const } }), hop, ...(spin !== undefined && { spin }), ...(LONG.has(weapon) && { blade: skimming(weapon, held.stance, held.blade, hop, cut, ms) }) };
  };
}
/** The turn and the huge bash of the Nightglass Shield, which are one motion (moves/shield-crash.ts). */
const runsOut = (weapon: WeaponName, move: number) => weapon === 'nightglass_shield' && plain(move) >= WHIRLS && plain(move) < WEAPONS.nightglass_shield.moves.length;
/** A swing as it goes on from how somebody stood, and from the swing before it if that is still going. */
function movesAfter(weapon: WeaponName, move: number, held: Moved, before: { moves: (ms: number) => Moved; ms: number; move: number } | null, speed: Going): (ms: number) => Moved {
  const from = held.stance, blade = weapon === 'bellringer' ? unwound(held.blade, cutAt(weapon, move)!.blade[0]) : held.blade, sped = before && speedOf(before.moves, before.ms);
  if (weapon === 'nightglass_daggers') return daggerMoves(move, held, before);
  if (weapon === 'moonwood_lantern') return harpMoves(move, held, before);
  if (runsOut(weapon, move)) return crashMoves(plain(move), move >= OTHER, held, before && { ...before, move: plain(before.move) });
  return whips(weapon, move) || hurls(weapon, move) ? whipping(weapon, move, from, blade, held.more ?? null, sped, !!before && gathers({ weapon, move: before.move }, { weapon, move })) : weapon === 'storm_staff' ? stormMoves(move, held, before, speed) : weapon === 'edelweiss_spear' ? springing(weapon, move, from, blade, held.more ?? null, sped) : (ms: number): Moved => swinging(weapon, move, ms, from, blade, speed);
}
/** For scripts that draw where the tip of a weapon goes: its whole combo without a pause and the first swing of the next round, as [ms, move, body and blade]. */
export function comboOf(weapon: WeaponName, step = 2, /** Which rounds come from the other side, instead of one round. After the last the next one begins. */ rounds?: readonly boolean[]): { ms: number; move: number; pose: Pose; into: number }[] {
  const all: ReturnType<typeof comboOf> = [], own = HELD(weapon);
  let held: Moved = { stance: own.stance, blade: own.ready, hop: 0, more: null }, before: ((ms: number) => Moved) | null = null, ends = 0, came = STILL, clock = 0;
  const many = WEAPONS[weapon].moves.length, sides = rounds ?? [false, false], all_ = many * (sides.length - 1), moveOf = (n: number) => n % many + (sides[Math.floor(n / many)] ? OTHER : 0);
  for (let n = 0; n <= all_; n++) {
    const move = moveOf(n), speed = came, moves = movesAfter(weapon, move, held, before && { moves: before, ms: ends, move: moveOf(n - 1) }, speed), { time } = moveIn(weapon, plain(move)), long = n === all_ ? time + 300 : time;
    for (let ms = 0; ms < long; ms += step) { const next = moves(ms); came = goingFrom(held, next, step); held = next; all.push({ ms: clock + ms, move: n, into: ms, pose: poseOf(held.stance, held.blade, held.spin ?? 0, 0, held.hop, held.more) }); }
    before = whips(weapon, move) || weapon === 'nightglass_daggers' || weapon === 'moonwood_lantern' || weapon === 'storm_staff' || weapon === 'edelweiss_spear' ? moves : null; ends = time; clock += time;
  }
  return all;
}
/** How fast each part of the body moves at a moment, for each second. */
const speedOf = (moves: (ms: number) => Moved, ms: number): Body => {
  const at = (when: number) => { const { stance, blade, more = null } = moves(when); return bodyOf({ stance, blade, more }); }, a = at(Math.max(0, ms - 6)), b = at(Math.max(0, ms - 6) + 6);
  return Object.fromEntries(PARTS.map(p => [p, (b[p] - a[p]) / 0.006])) as Body;
};
/** The sword's swing in a way that is on trial (view/moves/ways.ts), from where someone was. */
function onTrial(way: Way, move: number, from: Stance, fromBlade: Blade, more: More | null): (ms: number) => Moved {
  const cut = CUTS[move]!, began = bodyOf({ stance: from, blade: fromBlade, more });
  const at = (ms: number) => { const { stance, blade } = swung('thorn_sword', move, ms, from, fromBlade, STILL); return bodyOf({ stance, blade, more: null }); };
  const down = (ms: number) => { const { yaw, elev, roll } = smashing(clamp((ms - cut.from) / cut.for) ** 1.5); return ms < cut.from || ms > cut.from + cut.for ? null : { yaw, elev, roll }; };
  return ms => movedAt(way, { move, cut, at, down: cut.arc ? down : null }, ms, began);
}
/** How long a blade goes on once a dash broke off its swing, in milliseconds. */
const COASTS = 70;
/** A swing of the Silver Staff. Its first slice is a cut like any other, and everything after it is one movement. */
function stormMoves(move: number, was: Moved, before: { moves: (ms: number) => Moved; ms: number; move: number } | null, came: Going): (ms: number) => Moved {
  const from = was.stance, begins = OWN.storm_staff![move]!, turned = wrap(was.spin ?? 0), fromBlade = unwound({ ...was.blade, yaw: was.blade.yaw + turned }, begins.blade[0]);
  return stormDance(move, was, before, ms => {
    const held = swinging('storm_staff', 0, ms, from, fromBlade, came), q = clamp(ms / begins.from);
    // First up and then back, so that it comes around in an arc.
    return { ...held, blade: { ...held.blade, elev: held.blade.elev + 4 * q * (1 - q) ** 2 } };
  });
}
/** Whether something pours out of the Silver Staff for a while with this element on it, in place of a bolt. */
const pours = (element: Element | undefined) => !!element && element !== 'frost' && !!BOLTS[element]?.pours;
const flings = (element: Element | undefined) => !!BOLTS[element === 'frost' || !element ? 'none' : element]?.speed;
/** How far the blade goes until the body has caught up with it, in radians. */
const CATCHES_UP = 3.2;
/** How somebody stands in the spin at full speed: they hang back against the pull of the blade, with long arms and their feet ahead. */
const PULLED: { stance: Stance; blade: Blade } = { stance: [-0.12, -0.34, 3.6, 1.1, 0, 0, 0, 0, -0.16], blade: two(-0.2, 0.04, [-0.06, -0.12], 1.6) };
/** How they stand as they begin to turn: the sword is up over the shoulder, and its weight bends them back a little. */
const HEAVED: { stance: Stance; blade: Blade } = { stance: [-0.5, -0.12, 1.8, -0.7, 0, 0, 0, 0, 0.05], blade: two(-2.9, 1.05, [-0.55, 0.1], 1.1) };
/** How long the sword takes to get up there, in milliseconds. They already turn meanwhile. */
const HEAVES = 250;
/** From how far before its last cut the blade comes up, in radians. */
const COMES_UP = 1;
/** The Silver Greatsword's spin, of so many turns. The blade goes where the rules say (bladeWay). First they turn under it, and it falls off the shoulder, out and behind them. It catches up and pulls at them more and more. Once it has cut for the last time it carries them around once more and comes up meanwhile, until it stands in front of them, where they looked at first. */
function twirling(turns: number, from: Stance, fromBlade: Blade): (ms: number) => Moved {
  const cut = OWN.frostfang![4]!, [trails, out, up] = cut.blade, [dragged, turning, still] = cut.body, starts = unwound(fromBlade, HEAVED.blade);
  return ms => {
    const way = bladeWay(ms, turns), { speed } = bladeSpeed(ms, turns), last = DRAWN + Math.PI * 2 * turns, ends = { ...up, yaw: DRAWN + SPIN.runs - Math.PI * 2 };
    const falls = smooth(clamp((way - RAISED - 1) / (DRAWN - RAISED - 1.3))), caught = smooth(clamp((way - DRAWN) / CATCHES_UP)), pull = smooth(clamp(speed * 1.15)) * caught, rises = clamp((way - last + COMES_UP) / (COMES_UP + SPIN.runs)), lifts = smooth(rises);
    const stance = each(each(each(each(HEAVED.stance, dragged, falls), turning, caught), PULLED.stance, pull), still, lifts), low = blend(blend(blend(HEAVED.blade, trails, falls), out, caught), PULLED.blade, pull), blade = { ...blend(low, ends, lifts), yaw: mix(low.yaw, ends.yaw, rises ** 1.5) };
    const heaved = smooth(clamp(ms / HEAVES)), held = blend(starts, blade, heaved), stands = each(from, stance, heaved);
    return { stance: stands, blade: skimming('frostfang', stands, held, 0, cut, 0), spin: way - blade.yaw + (HEAVED.blade.yaw - RAISED) * (1 - falls), hop: 0 };
  };
}
/** Between which moments the spin draws its trail: only while it is fast. */
const twirlTrail = (turns: number) => { const { from } = spinning(turns), ends = fullAt(turns, turns); let begins = from, last = ends; while (begins < ends && bladeSpeed(begins, turns).speed < 0.3) begins += 10; while (last > begins && bladeSpeed(last, turns).speed < 0.3) last -= 10; return { from: begins, for: last - begins }; };
function swung(weapon: WeaponName, move: number, ms: number, from: Stance, fromBlade: Blade, came: Going): { stance: Stance; blade: Blade; spin?: number } {
  const cut = cutAt(weapon, move)!, end = cut.from + cut.for, shines = kinOf(weapon) === 'thorn_sword' || kinOf(weapon) === 'greatsword' || weapon === 'bellringer' || weapon === 'edelweiss_spear' || weapon === 'cloud_staff' || weapon === 'moonwood_lantern' ? 1 : 0;
  if (cut.arc && ms < cut.from) {
    // Most of the way back in 260 ms, and then it strains a little further and trembles until it falls.
    const more = clamp((ms - 180) / (cut.from - 180)), t = (cut.lifts ? smooth(clamp(ms / cut.lifts)) : out3(clamp(ms / 260))) * 0.88 + smooth(more) * 0.12, shake = Math.sin(ms / 9) * 0.03 * Math.sin(Math.PI * more);
    const blade = blend(fromBlade, cut.blade[0], t);
    return { stance: each(from, cut.body[0], t), blade: { ...blade, yaw: blade.yaw + shake, elev: blade.elev + (cut.over ?? 0) * Math.sin(Math.PI * t), glow: shines * more ** 1.5 } };
  }
  if (ms < cut.from) {
    // It leaves the end of the last swing as fast as it still goes there, turns back in a small loop, and is already on its way as the cut begins. Only the heaviest stops, because it has to be heaved.
    const q = ms / cut.from, at = (after: number) => swung(weapon, move, cut.from + after, from, fromBlade, STILL), begins = at(0), goes = cut.drags ? STILL : goingFrom(begins, at(4), 4);
    const { stance, blade } = flowing({ stance: from, blade: fromBlade }, begins, came, goes, cut.from, cut.drags ? clamp(q / 0.85) : q);
    // From the other side it goes back over the head, because in front it would look like another cut.
    const across = cut.flows || cut.drags || cut.thrust || cut.sinks ? 0 : clamp(Math.abs(fromBlade.yaw - cut.blade[0].yaw) - 2.2), loop = cut.flows || cut.drags || cut.thrust || cut.sinks ? 0 : 0.25 * clamp((cut.from - 60) / 200), up = Math.sin(Math.PI * q) ** 2 * (1.15 * across + loop * (1 - across));
    return { stance, blade: { ...blade, elev: blade.elev + up, ...(blade.hands && { hands: { ...blade.hands, elev: blade.hands.elev + up * 0.6 } }), ...(cut.glows && { glow: q ** 2 }) } };
  }
  const glow = cut.arc || cut.glows ? shines * (1 - clamp((ms - end) / 160)) : 0;
  if (cut.arc && ms < end) {
    // It gathers speed until it hits the ground, and the body comes down with it.
    const q = clamp((ms - cut.from) / cut.for), t = cut.gathers ? q ** cut.gathers : q * (0.45 + 0.55 * q), stance = each(cut.body[0], cut.body[1], smooth(q));
    return { stance, blade: { ...cut.arc(t), glow } };
  }
  if (ms < end) return { stance: each(cut.body[0], cut.body[1], glide(0, 1, 1.5, 0.4, (ms - cut.from) / cut.for)), blade: { ...(cut.path?.(along(cut, ms)) ?? blend(cut.blade[0], cut.blade[1], along(cut, ms))), glow }, ...(cut.spin && { spin: cut.spin * along(cut, ms) }) };
  // It runs out toward where the next one begins, and slows down on the way there, so that the next swing turns around in the same place.
  const { stays } = cut, { time } = moveIn(weapon, plain(move)), last = stays ? Math.max(cut.rest, time) : cut.rest + 60;
  if (ms < last) {
    const long = last - end, q = (ms - end) / long;
    // As fast as it came, as far as there is room for that.
    const t = stays ? (q < stays / long ? 0.06 * out3(q * long / stays) : 0.06 + 0.94 * smooth((ms - end - stays) / (long - stays))) : cut.spin || cut.path ? glide(0, 1, 2.6, 0, q) : 1 - (1 - q) ** 4;
    return { stance: each(cut.body[1], cut.body[2], t), blade: { ...blend(cut.blade[1], cut.blade[2], t), glow } };
  }
  // The blade waits there, because the next swing starts from that side.
  return { stance: cut.body[2], blade: cut.blade[2] };
}

/** Whether the Silver Hammer is coming down from above, so that it goes into the ground with its mouth. */
const casts = (move: number, ms: number) => move >= 2 && ms >= OWN.bellringer![move]!.from;
const headAt = new THREE.Vector3();
/** The Silver Hammer, lifted so far that its head lies on the ground and not in it. high: how high the middle of the head is then, in tiles. */
function grounded(stance: Stance, blade: Blade, high: number, hop: number): Blade {
  let lifted = blade;
  for (let i = 0; i < 8; i++) {
    const under = high - onBlade({ x: 0, z: 0 }, poseOf(stance, lifted, 0, 0, hop), 0.8, headAt).y;
    if (under < 0.005) break;
    lifted = { ...lifted, elev: lifted.elev + under * 0.8 };
  }
  return lifted;
}

/** How much further a weapon reaches than its blade and an arm. What the Silver Wand sends out goes on by itself. Its marks grow with that, so that they show what it hits. */
/** How much larger a streak is drawn than the way of the blade, for weapons whose streak must not grow with their reach. It ends where their hits do: a hit reaches about 0.25 further than `reach`, because an enemy is wider than what it is hit at. */
const GROWN: { readonly [W in WeaponName]?: number } = { nightglass_daggers: 1.2, nightglass_shield: 1.5, nightglass_halberd: 1.23, cloud_staff: 1, moonwood_lantern: 1, thorn_sword: 1.04, harvest_sickle: 1.1, moonsliver: 1.08, bellringer: 1.75, storm_staff: 1.22 };
export const grownOf = (weapon: WeaponName) => GROWN[weapon] ?? (kinOf(weapon) === 'acorn_shield' ? 1.25 : WEAPONS[weapon].reach / (tipOf(weapon) + 0.3));
/** How long the end of a swing is held once it is over, in milliseconds. */
const lingers = (weapon: WeaponName, move: number) => { const cut = cutAt(weapon, move); return cut ? cut.holds * 1.5 + 80 : 0; };
/** How much of a turn the trail of the spin is long. */
const TWIRLS = 0.72;
/** The throw only sets the sickle off: what is seen from there on is its flight. */
const HURLED: TrailLook = { wide: 0.5, tail: 80, fade: 90, strong: 0.45 };
const STEPS = 28, TRAIL: TrailLook = { wide: 1, tail: 125, fade: 170, strong: 1 }, trails = new Map<WeaponName, TrailLook>();
if (TEST !== null) for (const weapon of Object.keys(WEAPONS) as WeaponName[]) {
  const base = waysOf(weapon);
  if (weapon === 'fists' || !base) continue;
  const trail = { ...TRAIL };
  // The spin has sliders of its own.
  const spin = weapon === 'frostfang' ? base.slice(-1) : [], combo = base.slice(0, base.length - spin.length);
  trails.set(weapon, trail); tuneSwings(weapon, combo, ownStops(weapon, base.length), trail, cuts => MOVED.set(weapon, [...cuts, ...spin]));
  if (spin.length) tuneSpin();
}
/** What was moved about the trail of a hit, each as a part of the game's own value. An element that makes a trail of its own goes by this too (pack/edge.ts). */
export function trailNow(weapon: WeaponName, move: number): TrailLook {
  const { wide, tail, fade, strong } = trails.get(weapon) ?? TRAIL, hard = (cuts?: readonly Cut[]) => cuts?.[plain(move)]?.oomph ?? 1;
  return { wide: wide / TRAIL.wide * hard(waysOf(weapon)) / hard(OWN[weapon] ?? WAYS[kinOf(weapon)]), tail: tail / TRAIL.tail, fade: fade / TRAIL.fade, strong: strong / TRAIL.strong };
}
/** The slash that flies: made of the wind of the blade, or of the element on it (pack/flying-slash.ts). It leaves as the blow lands. */
function slashOf(game: Game, swing: Swing, { x, z }: { x: number; z: number }, now: number, big: number, made: readonly Element[]): Pick<WindBlade, 'tint' | 'flies'> {
  const { contact, reach } = WEAPONS.moonsliver.special, late = msOf(swing, now) - contact, element = made.includes('fire') ? 'fire' : made[0] ?? null, colors = element && element !== 'frost' ? fourOf(element).map(c => new THREE.Color(c)) : null;
  // Its front is already as far away as the blade is long.
  return { tint: colors ? [colors[2]!, colors[1]!] : tintOf('moonsliver', element), flies: late < 0 ? null : { at: now - late, dir: swing.dir, far: Math.max(0.3, arcFar(game.land, x, z, swing.dir, reach * big) - tipOf('moonsliver') * big), speed: ARC.speed, thick: SLASH.thick, element, also: made.filter(e => e !== element) } };
}
/** How much wider it is than the trail of another swing. */
export const SLASH = { thick: 1.35 };
/** Whether an element on this weapon draws the trail, and there is no wind. One that is air itself leaves the trail to the wind. */
export const ownTrail = (weapon: WeaponName, e: Stuff | null | undefined) => e === 'fire' || (!!e && !looseOnly(e) && kinOf(weapon) === 'thorn_sword');
/** Lightning runs as bolts through the wind of everything else that cuts or strikes. Blue wind alone looked like plain silver, and bolts alone had no weight. */
const sparks = (weapon: WeaponName, e: Element) => e === 'lightning' && !coreOf(weapon) && (MAKINGS[weapon].way === 'cut' || MAKINGS[weapon].way === 'blunt');
/** The bands of a trail, from its edge inward: how far in, as part of its width, which color, and how strong. Each two make one. */
const BANDS: readonly (readonly [inside: number, color: 0 | 1 | 2, alpha: number])[] = [[0, 0, 1], [0.13, 0, 1], [0.13, 1, 0.95], [0.42, 1, 0.8], [0.42, 2, 0.62], [1, 2, 0]];
/** The crescent a sword leaves in the air, laid over the way the blade really went: a white edge, a pale band behind it, and a color that fades toward the hand. It is pointed at its tail. When the swing is over, the tail runs after the blade until nothing is left. */
class Slash {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly at = new THREE.BufferAttribute(new Float32Array((STEPS + 1) * BANDS.length * 3), 3);
  private readonly spot = new THREE.Vector3(); private readonly inner = new THREE.Vector3();
  /** Of anything else, of dawnsilver, of the Silver Staff, of life, and while a Firefly makes the combo stronger. */
  private readonly colors = [[0xffffff, 0xfdf3e4, COLORS.plums[3]], [0xffffff, DAWN.light, 0x8fb0de], [0xffffff, 0xbfe8ff, 0x5fb2f2], [0xffffff, LIFE.light, LIFE.body], [0xffffff, 0xdcff78, 0x9fd034]].map(own => {
    const paints = own.map(c => new THREE.Color(c)), all: number[] = [];
    for (let i = 0; i <= STEPS; i++) { const strong = smooth(clamp(i / STEPS * 1.5)); for (const [, color, alpha] of BANDS) { const { r, g, b } = paints[color]!; all.push(r, g, b, alpha * strong); } }
    return new THREE.Float32BufferAttribute(all, 4);
  });
  constructor() {
    const shape = new THREE.BufferGeometry(), index: number[] = [], many = BANDS.length;
    for (let i = 0; i < STEPS; i++) for (let k = 0; k < many; k += 2) { const a = i * many + k; index.push(a, a + 1, a + many + 1, a, a + many + 1, a + many); }
    shape.setAttribute('position', this.at); shape.setAttribute('color', this.colors[0]!); shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2;
  }
  /** The same swing as wind (view/wind/): where the blade is at each moment, and between which of them it cuts. */
  static wind(key: object, weapon: WeaponName, big: number, { x, z }: { x: number; z: number }, turn: number, move: number, ms: number, from: Stance, fromBlade: Blade, moves: ((ms: number) => Moved) | null, lent: 'stronger' | 'mends' | null, turns: number, element: Element | null, second = false): WindBlade | null {
    const cut = cutAt(weapon, move)!;
    if (cut.thrust) return null;
    const { from: begins, for: goes } = slashes(weapon, move, turns), grown = grownOf(weapon) * big, long = tipOf(weapon), { wide: widens, strong } = hurls(weapon, move) ? HURLED : trails.get(weapon) ?? TRAIL, hard = cut.oomph ?? 1, wide = Math.min(long * 0.92, (cut.arc ? 1 : 0.8) * Math.min(1.4, hard) * widens);
    return { key, from: begins, to: begins + goes, ms, x, z, turn, hard, strong, tint: lent ? TINTS[lent === 'stronger' ? 'firefly' : 'life'] : tintOf(weapon, element), at(when, tip, inner) {
      const held: Moved = moves ? moves(when) : swinging(weapon, move, when, from, fromBlade), pose = poseOf(held.stance, held.blade, turn + (held.spin ?? 0), 0, held.hop, held.more);
      for (const [to, far] of [[tip, long + 0.04], [inner, long + 0.04 - wide]] as const) { onBlade({ x, z }, pose, far, to, 0, second); to.set(x + (to.x - x) * grown, Math.max(0.05, to.y), z + (to.z - z) * grown); }
    } };
  }
  /** ms: how far into the cut. from: how the body and the blade began it. */
  frame(weapon: WeaponName, big: number, at: { x: number; z: number }, turn: number, move: number, ms: number, from: Stance, fromBlade: Blade, moves: ((ms: number) => Moved) | null = null, lent: 'stronger' | 'mends' | null = null, turns = 0) {
    const { from: begins, for: goes } = slashes(weapon, move, turns), grown = grownOf(weapon) * big, long = tipOf(weapon), cut = cutAt(weapon, move)!, end = begins + goes, { wide: widens, tail: TAIL, fade: FADE, strong } = trails.get(weapon) ?? TRAIL;
    this.mesh.visible = !cut.thrust && ms > begins + 8 && ms < end + FADE;
    if (!this.mesh.visible) return;
    this.mesh.geometry.setAttribute('color', this.colors[lent === 'stronger' ? 4 : lent === 'mends' ? 3 : OWN[weapon] || weapon === 'cloud_staff' || weapon === 'moonwood_lantern' ? 1 : 0]!);
    const over = clamp((ms - end) / FADE), last = Math.min(ms, end), tail = turns ? TAIL / TRAIL.tail * TWIRLS * (fullAt(turns - 1, turns) - fullAt(turns - 2, turns)) : weapon === 'storm_staff' && move || cut.spin || cut.path || Math.abs(cut.blade[1].yaw - cut.blade[0].yaw) > 4.5 ? TAIL * 1.5 : TAIL, first = mix(Math.max(begins, last - tail), end - 1, 1 - (1 - over) ** 2), wide = Math.min(long * 0.92, (cut.arc ? 1 : 0.8) * Math.min(1.4, cut.oomph ?? 1) * widens) * (1 - 0.7 * over);
    this.mesh.material.opacity = (1 - over ** 3) * strong;
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS, held: Moved = moves ? moves(mix(first, last - 0.01, t)) : swinging(weapon, move, mix(first, last - 0.01, t), from, fromBlade), w = wide * t ** 0.65 * (1 - 0.3 * t ** 6), pose = poseOf(held.stance, held.blade, turn + (held.spin ?? 0), 0, held.hop, held.more);
      onBlade(at, pose, long + 0.04, this.spot); onBlade(at, pose, long + 0.04 - w, this.inner);
      BANDS.forEach(([inside], k) => { const { spot, inner } = this; this.at.setXYZ(i * BANDS.length + k, at.x + (mix(spot.x, inner.x, inside) - at.x) * grown, Math.max(0.03, mix(spot.y, inner.y, inside)), at.z + (mix(spot.z, inner.z, inside) - at.z) * grown); });
    }
    this.at.needsUpdate = true;
  }
}
export const poseOf = ([twist, lean, drop, stride, upL, outL, upR, outR, bend = 0]: Stance, blade: Blade | null, turn: number | null, lie = 0, hop = 0, more: More | null = null): Pose =>
  ({ ...(more && { more }), ...(turn !== null && { turn }), lie, twist, lean, drop, bend, hop, stride, arms: [{ up: upL, out: outL }, { up: upR, out: outR }], ...(blade && { blade }) });

/** The trail of the other blade in a swing of both needs a key of its own. */
const twins = new WeakMap<object, object>(), twinKey = (swing: object): object => twins.get(swing) ?? twins.set(swing, {}).get(swing)!;
/** One move of a weapon by itself, as somebody does it in the middle of their combo, for a ghost of them (features/echoes.ts). It is always the swing that the game has now. */
export interface Solo { /** When it lands, in milliseconds. */ contact: number; /** It goes straight ahead and leaves no trail around them. */ straight: boolean; pose(ms: number, turn: number): Pose; /** Its trail, as in `Slash.wind`. */ wind(key: object, at: { x: number; z: number }, turn: number, ms: number, big: number, element: Element | null, /** That of the blade in the other hand, for a blow of both. */ twin?: boolean): WindBlade | null }
export function soloOf(weapon: WeaponName, which: number, turned = false): Solo {
  const own = HELD(weapon), kin = kinOf(weapon), { length } = WEAPONS[weapon].moves, spins = weapon === 'nightglass_daggers' && which > length, move = spins ? which : which % length, { contact } = moveIn(weapon, move);
  let held: Moved = { stance: own.stance, blade: own.ready, hop: 0, more: null }, before: { moves: (ms: number) => Moved; ms: number; move: number } | null = null, came = STILL, moves: (ms: number) => Moved;
  if (weapon === 'fists') { moves = ms => ({ ...held, stance: punching(move, ms, GUARD) }); return { contact, straight: true, pose: (ms, turn) => poseOf(moves(ms).stance, null, turn), wind: () => null }; }
  if (kin === 'willow_bow' || kin === 'bloom_staff') { const { stance, blade } = held; moves = ms => ({ ...(kin === 'bloom_staff' ? casting(ms, stance, blade, move) : weapon === 'emberwood_crossbow' ? aiming(move, ms, stance, blade) : drawing(weapon, move, ms, stance, blade)), hop: 0 }); return { contact, straight: true, pose: (ms, turn) => { const h = moves(ms); return poseOf(h.stance, h.blade, turn, 0, 0, h.more ?? null); }, wind: () => null }; }
  // Through the swings before it, but only where they end. The daggers' turns after a switch come after each other, and not after the combo.
  for (let n = spins ? length + 1 : 0; ; n++) {
    const drawn = drawnMove({ move: n, turned });
    moves = movesAfter(weapon, drawn, held, before, came);
    if (n === move) break;
    const { time } = moveIn(weapon, n), next = moves(time);
    came = goingFrom(moves(time - 2), next, 2); held = next; before = whips(weapon, drawn) || weapon === 'nightglass_daggers' || weapon === 'moonwood_lantern' || weapon === 'storm_staff' || weapon === 'edelweiss_spear' ? { moves, ms: time, move: drawn } : null;
  }
  const { stance, blade } = held;
  return { contact, straight: !!cutAt(weapon, drawnMove({ move, turned }))!.thrust,
    pose(ms, turn) { const h = moves(ms), b = weapon === 'bellringer' ? grounded(h.stance, h.blade, casts(move, ms) ? 0.2 : 0.33, h.hop) : h.blade; return poseOf(h.stance, b, turn + (h.spin ?? 0), 0, h.hop, h.more); },
    wind: (key, at, turn, ms, big, element, twin) => Slash.wind(key, weapon, big, at, turn, drawnMove({ move, turned }), ms, stance, blade, moves, null, 0, element, twin ?? (weapon === 'nightglass_daggers' && DANCE.trails[move] === 'other')) };
}

/** The streak a fist leaves in the air, thin at the shoulder and wide at the knuckles. */
class Streak {
  readonly mesh: THREE.Mesh;
  private at = -1e9; private far = 1;
  constructor() {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.quadraticCurveTo(-0.13, 0.55, -0.2, 0.86); s.quadraticCurveTo(0, 1.2, 0.2, 0.86); s.quadraticCurveTo(0.13, 0.55, 0, 0);
    this.mesh = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: CREAM, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false }));
    this.mesh.visible = false; this.mesh.renderOrder = 2;
  }
  show(x: number, z: number, dir: number, move: number, now: number) {
    const side = move % 2 ? 1 : -1;
    this.at = now; this.far = move === 2 ? 1.2 : 1;
    this.mesh.position.set(x + Math.cos(dir) * side * 0.13, 0.56, z - Math.sin(dir) * side * 0.13); this.mesh.rotation.y = dir;
  }
  frame(now: number) {
    const q = (now - this.at) / 150;
    this.mesh.visible = q >= 0 && q < 1;
    this.mesh.scale.set(this.far * (1 - q * q), 1, this.far);
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - q * q);
  }
}

/** The way on the ground that goes straight down the screen. */
const FACING_DOWN = 0.733;

/** The comic star where a hit lands. */
function star(): THREE.Group {
  const group = new THREE.Group();
  [[1, GOLD], [0.62, CREAM]].forEach(([size, color], i) => {
    const s = new THREE.Shape();
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, r = size! * (k % 2 ? 0.42 : 0.8 + (k * 7 % 5) * 0.08); s[k ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mark(color!, 7 + i)); m.renderOrder = 7 + i; group.add(m);
  });
  group.visible = false;
  return group;
}

/** What flies along with the light of the Silver Wand: glints of silver, or petals of its element. */
const petalsOf = (element: Element | undefined) => (element === 'life' ? [LIFE.body, LIFE.light, LIFE.light, 0xffffff] : element ? [LOOK[element].middle, LOOK[element].bright, LOOK[element].core].map(hex) : GLINTS);
const SOIL = [0x8a5f48, 0x74503f, 0xa07355];
/** Lumps of earth. */
const CLODS = { ...PIECES.chip, shape: [0.9, 0.7, 1.35], size: [0.045, 0.08], up: [1.6, 3.2] } as const;
const DUST = [0xe6d9ba], WARM = [0xf0634a, 0xff9a68, 0xfff3c0], FRESH = [0xa3c763, 0xcfe07c, 0x8fd8c4];

/** How long after the end of a fight the sword goes back into its sheath, in milliseconds. */
const AWAY = 3000;
/** How long a weapon takes from the back into the hand at most, in milliseconds. */
const TAKES_OUT = 140;
/** A blow that begins partway in, right out of a dash, takes over from its pose in this time. */
const TAKES = 90;
/** Milliseconds: how long someone hurt is white, how long they are bent, and one blink after that. */
const FLASH = 130, REEL = 420, BLINK = 170;
/** So far over anybody bends at most, in radians. */
const BENDS = 0.85;
/** What the drawing remembers of one person. from: the stance their punch began in. thrown: whether its streak or its dust has been shown. */
interface Held { /** What is left of a push that they give way to, and how much of it goes with each millisecond. */ owes?: { left: number; each: number }; /** How far the Silver Staff was charged as the button was let go, from 0 to 1. */ charged: number; /** How they turn around for a blow the other way. */ pivot: Pivot; /** The way of the last blow or turn to one that `pivot` knows about. */ sought: Swing | 'dash' | null; /** How much of a blow this is, 0 to 1: that may go into the ground. */ strikes: number; /** The swing that a dash broke off. */ broke: Swing | null; brokeAt: number; /** What `more` was when the swing began. */ fromMore: More | null; /** How far the whole body has turned around in a swing, in radians. */ spin: number; /** Whether `moves` is what they still do. */ flows: boolean; lie: number; ready: number; turn: number | null; /** How fast they turn, in radians each second. */ turns: number; stance: Stance; from: Stance; /** How body and blade moved as this swing began, how they move now, and where they were in the last picture. */ came: Going; goes: Going; /** A dash broke off their swing: the blade goes on for a moment as fast as it went. */ coasts: { goes: Going; at: number } | null; last: { stance: Stance; blade: Blade } | null; swing: Swing | null; /** How far into it the last picture was, in milliseconds. */ was: number; streak: Streak; thrown: boolean; blade: Blade; fromBlade: Blade; /** What a way on trial adds, and its swing. */ more: More | null; moves: ((ms: number) => Moved) | null; slash: Slash; /** When they last swung, or something was after them. */ fought: number }

/** How long the arm gives way to what lands in the hand, in milliseconds. */
const GIVES = 65;
/** The part of such a push that goes with this picture. */
function yields(held: Held, seconds: number) {
  const { owes } = held; if (!owes) return;
  const much = Math.min(owes.left, owes.each * seconds * 1000), [twist, lean, drop, stride, ...arms] = held.stance;
  held.stance = [twist - 0.35 * much, lean - 0.22 * much, drop + 1.6 * much, stride, ...arms]; held.blade = { ...held.blade, far: held.blade.far - 0.3 * much };
  if ((owes.left -= much) < 0.001) delete held.owes;
}

class CombatScene implements Scene {
  readonly group = new THREE.Group();
  private readonly fight;
  private readonly foes = new Map<number, Foe>();
  /** Those that aren't finished yet. */
  private readonly making = new Map<number, Generator<void, Figure>>();
  figureOf(id: number): THREE.Object3D | null { return this.foes.get(id)?.body ?? null; }
  private readonly bits = new Bits();
  private readonly sparks = new BlowSparks();
  private readonly gashes = new Gashes();
  private readonly cuts = new Cuts();
  private readonly marks;
  private readonly stir: Stir;
  private readonly wind: Wind;
  private readonly stars = [star(), star(), star()].map(mesh => ({ mesh, at: -1e9, size: 1 }));
  private nextStar = 0;
  /** The ring that runs out from where the last cut goes into the ground. */
  private readonly wave = { at: -1e9, size: 1, mesh: new THREE.Mesh(new THREE.RingGeometry(0.78, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, ...ON_GROUND })) };
  private readonly tufts: { spot: THREE.Object3D; who: number; x: number; z: number; at: number; item: ItemId }[] = [];
  private readonly won = new Map<ItemId, Batch[]>();
  private readonly held = new Map<number, Held>();
  /** Moves the picture for a moment when you hit or are hit. */
  readonly nudge = { x: 0, z: 0 };
  private kick = { x: 0, z: 0, at: -1e9, full: 0 };
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly game: Game) {
    soonShown(['thistle_tuft', ...Object.values(DROPS), ...Object.values(INGREDIENTS_OF)]);
    coresOf(game).foe = id => this.foes.get(id)?.core ?? null;
    handsOf(game).foe = id => this.foes.get(id)?.hand ?? null;
    this.fight = fightOf(game); this.marks = hitsOf(game); this.marks.bits = this.bits; this.wind = airOf(game); this.wind.bits = this.bits;
    this.stir = new Stir(game, this.fight, this.bits, this.sparks, (dir, tiles, now) => this.kicks(dir, tiles, now), this.cuts);
    this.bits.mesh.onBeforeRender = (_renderer, _scene, camera) => { FACING.copy(camera.quaternion); };
    this.wave.mesh.renderOrder = 3;
    this.group.add(this.wind.group, this.wave.mesh, this.bits.mesh, this.stir.splashes.mesh, this.sparks.mesh, this.gashes.group, this.cuts.mesh, this.marks.mesh, ...this.stars.map(s => s.mesh));
  }
  first() { const lane = new Lane('imp').mesh; lane.visible = true; return [lane, new Marks('imp', 1).group, new Streak().mesh, new Slash().mesh, new Cuts().mesh, this.stir.splashes.sample(), ...this.wind.first()]; }
  onLand(land: ForestView) { this.stir.land = land; this.group.add(land.clippings.mesh); under.at = (x, z) => land.groundAt(x, z); under.mow = (...a) => land.mow(...a); under.bursts = (...a) => land.bursts(...a, this.bits); }
  welcome() { this.fight.welcome(); this.wind.clear(); }
  get walkers() {
    return [...this.fight.imps.values()].filter(imp => imp.state !== 'dead').flatMap(imp => this.foes.get(imp.id)?.steps ?? [{ x: imp.x, z: imp.z, r: FIGURES[imp.kind].wide }]);
  }
  news(news: unknown) { this.fight.receive(news, performance.now()); }

  frame(now: number, elapsedMs: number, near: Near) {
    const { fight, game } = this, seconds = Math.min(elapsedMs, 100) / 1000;
    fight.frame(now, elapsedMs);
    for (const [id, foe] of this.foes) if (!fight.imps.has(id)) { this.group.remove(foe.group); foe.dispose(); this.foes.delete(id); }
    for (const h of fight.happened) if (h.t === 'hit' && moves(h.by)) { const imp = fight.imps.get(h.imp); if (imp) this.foes.get(h.imp)?.struck(imp, h.dir, h.far ? 0 : acrossOf(h.weapon, fight.swings.get(h.by)?.move ?? 0, fight.swings.get(h.by)?.turned), h.weapon); }
    // A slow computer has few pictures, so it does more in each.
    const until = performance.now() + (document.getElementById('loading') ? 100 : Math.max(NEW_MS, Math.min(12, elapsedMs / 5))), { you } = game, at = game.people.get(you)?.shown;
    // The nearest first, and the others in the next pictures. They come into sight a little later at most.
    const far = (imp: SeenImp) => (at ? Math.hypot(imp.x - at.x, imp.z - at.z) : 0), waits = [...fight.imps.values()].filter(imp => !this.foes.has(imp.id)).sort((a, b) => far(a) - far(b));
    if (!waits.length) this.making.clear(); else for (const id of this.making.keys()) if (!fight.imps.has(id)) this.making.delete(id);
    for (const imp of waits) {
      let work = this.making.get(imp.id);
      if (!work) this.making.set(imp.id, work = figureFor(imp));
      let part = work.next();
      while (!part.done && (far(imp) <= CLOSE || performance.now() < until)) part = work.next();
      if (!part.done) break;
      this.making.delete(imp.id);
      const foe = new Foe(imp, game, part.value); this.foes.set(imp.id, foe); this.group.add(foe.group);
      if (performance.now() > until && far(imp) > CLOSE) break;
    }
    for (const imp of fight.imps.values()) {
      let foe = this.foes.get(imp.id);
      // The combat page changes how the steps show while they stand there.
      if (foe && imp.rank && foe.shows !== waysText()) { this.group.remove(foe.group); foe.dispose(); foe = undefined; }
      if (!foe && !this.foes.has(imp.id)) continue;
      if (!foe) { this.foes.set(imp.id, foe = new Foe(imp, this.game)); this.group.add(foe.group); }
      foe.comesNear(far(imp)); foe.frame(imp, now, seconds);
      if (imp.state === 'dead' && near(imp.x, imp.z, 2)) this.falls(imp, foe, now);
    }
    this.stir.still(); this.people(now, seconds, near); actor(null);
    // Friends often fight far away, which nobody here sees.
    for (const h of fight.happened) if (!('x' in h) || near(h.x, h.z, 2) || ('by' in h && h.by === you) || ('who' in h && h.who === you)) { actor(doerOf(h)); this.happen(h, now); }
    actor(null);
    const since = now - this.kick.at, push = since < 400 ? 1.6 * smooth(clamp(since / 60)) * Math.exp(-since / 70) : 0; // it sets off softly and only comes back, or it would tremble
    this.nudge.x = this.kick.x * push; this.nudge.z = this.kick.z * push;
    this.stir.frame(now); this.cuts.frame(now); this.wind.frame(now, seconds, FACING); this.bits.frame(seconds * fight.tempo); this.stir.splashes.frame(seconds * fight.tempo); this.stir.land?.clippings.frame(seconds * fight.tempo); this.sparks.frame(seconds * fight.tempo); this.gashes.frame(now); this.marks.frame(seconds * fight.tempo, seconds, id => fight.imps.get(id));
    const wave = (now - this.wave.at) / 260;
    this.wave.mesh.visible = wave < 1;
    this.wave.mesh.scale.setScalar((0.35 + 0.85 * out3(clamp(wave))) * this.wave.size); this.wave.mesh.material.opacity = 0.85 * (1 - clamp(wave)) ** 1.5;
    for (const s of this.stars) {
      const q = (now - s.at) / HIT_LOOKS.star.last;
      s.mesh.visible = q < 1;
      s.mesh.scale.setScalar(s.size * (q < 0.35 ? 0.55 + q * 1.6 : 1.1 - (q - 0.35) * 0.55));
    }
    // What someone won hops from the imp to whoever won it.
    for (const tuft of [...this.tufts]) {
      const q = (now - tuft.at) / 900, to = game.people.get(tuft.who)?.shown;
      if (q >= 1 || !to) { this.tufts.splice(this.tufts.indexOf(tuft), 1); continue; }
      const e = clamp((q - 0.35) / 0.65) ** 2;
      tuft.spot.position.set(tuft.x + (to.x - tuft.x) * e, 0.3 + Math.sin(Math.min(1, q * 1.4) * Math.PI) * 0.9 + e * 0.4, tuft.z + (to.z - tuft.z) * e);
      tuft.spot.rotation.y = q * 9; tuft.spot.scale.setScalar(1.7 * (1 - e * 0.6)); tuft.spot.updateMatrix();
    }
    for (const { item } of this.tufts) if (!this.won.has(item)) {
      const { solid, glow } = shapeOfItem(item), made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])];
      this.won.set(item, made); this.group.add(...made.map(b => b.group));
    }
    for (const [item, made] of this.won) for (const b of made) b.place(this.tufts.filter(t => t.item === item).map(t => t.spot.matrix));
  }

  private people(now: number, seconds: number, near: Near) {
    const { fight, game } = this, elements = elementsOf(game);
    const sees = ({ id, shown }: Person) => id === game.you || near(shown.x, shown.z, 2);
    for (const [id, held] of this.held) if (!game.people.has(id) || !sees(game.people.get(id)!)) { this.group.remove(held.streak.mesh, held.slash.mesh); held.slash.mesh.geometry.dispose(); this.held.delete(id); }
    for (const person of game.people.values()) {
      actor(person.id);
      const { shown } = person, swing = fight.swings.get(person.id), down = fight.down.has(person.id), busy = !down && swing !== undefined && fight.busy(person.id, now), weapon = fight.weaponOf(person.id), sword = weapon !== 'fists', element = swing && sends(swing) ? undefined : elements.made.get(person.id)?.find(e => ownTrail(weapon, e));
      let hop = 0;
      person.holds = weapon === 'fists' ? null : weapon; person.ethereal = elements.ethereal.has(person.id); person.empty = fight.isAway(person.id); person.giant = fight.giantOf(person.id);
      // Whoever is far away only keeps what they hold. They begin again from standing before they come into sight.
      if (!sees(person)) { person.pose = null; person.flash = 0; person.drawn = 0; continue; }
      let held = this.held.get(person.id);
      if (!held) {
        this.held.set(person.id, held = { charged: 0, pivot: new Pivot(), sought: null, strikes: 0, broke: null, brokeAt: 0, fromMore: null, spin: 0, flows: false, lie: down ? 1 : 0, ready: 0, turn: null, stance: RELAXED, from: RELAXED, swing: null, was: 0, turns: 0, came: STILL, goes: STILL, coasts: null, last: null, streak: new Streak(), thrown: true, blade: CARRY, fromBlade: CARRY, more: null, moves: null, slash: new Slash(), fought: -1e9 });
        this.group.add(held.streak.mesh, held.slash.mesh);
      }
      const ease = (rate: number) => 1 - Math.exp(-seconds * rate);
      // Drawn to swing, and put away again a while after the fight. It stays out as long as anything is after them.
      // A bow is only ever ready or on the back, and goes there soon after the last shot, whoever is near.
      const slung = slungOf(weapon);
      const awaits = down ? null : fight.awaited.get(person.id) ?? null;
      if (busy || awaits || person.empty || !slung && (fight.hunted(person.id, shown.x, shown.z) || fight.nearest(shown.x, shown.z, 5, true))) held.fought = now;
      if (!sword || down) person.drawn = 0;
      // Whoever takes something from their bar in hand puts it away at once. A swing takes that out of their hand, which may reach us a moment later.
      else if (person.drawn > 0 && (now - held.fought > (slung?.stays ?? AWAY) || person.hand !== null && !busy && !person.empty && !fight.charging.has(person.id) && !(swing && now - swing.at < 900))) person.drawn = Math.max(0, person.drawn - seconds * 1000 / (slung?.away ?? (isSheathed(weapon) ? SHEATHING.takes : 420)));
      // Nothing stays halfway over the shoulder. A beam that they let go of at once, a dash, or something from the bar that they took and put back stops it there, and then it goes on into the hand.
      else if (person.drawn > 0 && person.drawn < 1 && person.hand === null && !busy && !fight.charging.has(person.id)) person.drawn = Math.min(1, person.drawn + seconds * 1000 / (slung?.out ?? TAKES_OUT));
      const fighting = busy || (slung ? !down && person.drawn === 1 : !down && ((swing && now - swing.at < 700) || fight.nearest(shown.x, shown.z, 5, true) !== null && (!sword || person.drawn === 1)));
      held.lie += ((down ? 1 : 0) - held.lie) * ease(down ? 14 : 8); held.ready += ((fighting ? 1 : 0) - held.ready) * ease(9);
      if (swing && swing !== held.swing) { person.blow = (person.blow ?? 0) + 1; gaits.get(person.id)?.strikes(); held.coasts = null; const last = held.swing, wasMoves = held.moves, wasAt = held.was, before = held.flows && held.moves && last?.weapon === 'storm_staff' && swing.weapon === 'storm_staff' ? { moves: held.moves, ms: msOf(last, swing.at), move: last.move } : null, spun = held.spin, sped = held.moves && swing.weapon === 'edelweiss_spear' ? speedOf(held.moves, held.was) : null, whippedOn = held.moves && last && (whips(swing.weapon, drawnMove(swing)) || hurls(swing.weapon, drawnMove(swing))) ? speedOf(held.moves, held.was) : null; held.swing = swing; held.was = swing.into ?? 0; held.from = held.stance; held.fromMore = held.more; held.came = held.goes; held.last = null; held.fromBlade = swing.weapon === 'storm_staff' || swing.weapon === 'bellringer' ? unwound(held.blade, cutAt(swing.weapon, drawnMove(swing))!.blade[0]) : held.blade; held.thrown = false; const way = ways.get(person.id); held.moves = swing.weapon === 'nightglass_daggers' ? daggerMoves(swing.move, { stance: held.stance, blade: held.blade, more: held.more, hop: 0, spin: spun }, wasMoves && last?.weapon === 'nightglass_daggers' ? { moves: wasMoves, ms: wasAt } : null) : swing.weapon === 'moonwood_lantern' ? harpMoves(swing.move, { stance: held.stance, blade: held.blade, more: held.more }, wasMoves && last?.weapon === 'moonwood_lantern' ? { moves: wasMoves, ms: wasAt } : null) : runsOut(swing.weapon, drawnMove(swing)) ? crashMoves(swing.move, drawnMove(swing) >= OTHER, { stance: held.stance, blade: held.blade, more: held.more, spin: spun }, wasMoves && last?.weapon === 'nightglass_shield' ? { moves: wasMoves, ms: wasAt, move: last.move } : null) : swing.turns ? twirling(swing.turns, held.from, held.fromBlade) : way && way !== 'today' && swing.weapon === 'thorn_sword' ? onTrial(way, swing.move, held.from, held.fromBlade, held.more) : whips(swing.weapon, drawnMove(swing)) || hurls(swing.weapon, drawnMove(swing)) ? whipping(swing.weapon, drawnMove(swing), held.from, held.fromBlade, held.more, whippedOn, !!whippedOn && gathers({ weapon: last!.weapon, move: drawnMove(last!) }, { weapon: swing.weapon, move: drawnMove(swing) })) : swing.weapon === 'edelweiss_spear' ? springing(swing.weapon, swing.move, held.from, held.fromBlade, held.more, sped) : swing.weapon === 'storm_staff' && swing.move <= 4 ? stormMoves(swing.move, { stance: held.stance, blade: held.blade, spin: spun, hop: 0 }, before, held.came) : swing.weapon === 'storm_staff' ? shooting({ stance: held.stance, blade: held.blade, hop: 0 }, held.charged, moveIn(swing.weapon, swing.move).contact, WEAPONS.storm_staff.special.early, flings(elements.edges.get(person.id)), pours(elements.edges.get(person.id))) : null; held.charged = 0; held.flows = false; if (sword && (element || (!sends(swing) && elements.made.get(person.id)?.some(e => sparks(weapon, e))))) elements.cuts.push({ who: person.id, weapon: swing.weapon, move: drawnMove(swing), from: held.from, fromBlade: held.fromBlade, moves: held.moves }); }
      held.slash.mesh.visible = false;
      const lingering = !busy && !down && swing !== undefined && msOf(swing, now) < moveIn(swing.weapon, swing.move).time + lingers(swing.weapon, drawnMove(swing));
      if (!busy) yields(held, seconds);
      if (busy) {
        // In a tree or along a rock the blade drags for a moment. Only its picture does: `real` is the swing itself.
        const real = msOf(swing, now), made = elementsOf(this.game).made.get(person.id), ms = this.stir.drag(person.id, shown, swing, held.was, real, now, () => (waysOf(swing.weapon) ? Slash.wind(swing, swing.weapon, fight.bigOf(person.id), shown, held.turn ?? swing.dir, drawnMove(swing), 0, held.from, held.fromBlade, held.moves, null, swing.turns ?? 0, null) : null), made), { contact } = moveIn(swing.weapon, swing.move);
        this.stir.lagged(person.id, real - ms);
        this.stir.swing(person.id, shown, swing, held.was, ms, now, held.moves && (swing.turns || swing.weapon === 'storm_staff') ? at => { const { blade, spin = 0 } = held.moves!(at); return blade.yaw + spin; } : yawOf(swing.weapon, drawnMove(swing)), made);
        const before = held.was;
        held.was = ms;
        if (swing.weapon !== 'fists') {
          // A heavy weapon takes longer to come over the shoulder, as there is more time until it hits.
          person.drawn = Math.min(1, person.drawn + seconds * 1000 / (slung?.out ?? Math.max(75, Math.min(TAKES_OUT, contact * 0.55))));
          const { stance, blade, spin: turned = 0, hop: jumped = 0, more = null }: { stance: Stance; blade: Blade; spin?: number; hop?: number; more?: More | null } = held.moves ? held.moves(ms) : swing.weapon === 'bloom_staff' ? { ...casting(ms, held.from, held.fromBlade, swing.move), spin: 0 } : swing.weapon === 'emberwood_crossbow' ? aiming(swing.move, ms, held.from, held.fromBlade) : kinOf(swing.weapon) === 'willow_bow' ? { ...drawing(swing.weapon, swing.move, ms, held.from, held.fromBlade, held.fromMore), spin: 0 } : swinging(swing.weapon, drawnMove(swing), ms, held.from, held.fromBlade, held.came);
          held.stance = stance; held.blade = swing.weapon === 'bellringer' ? grounded(stance, blade, casts(swing.move, ms) ? 0.2 : swing.move ? 0.33 : 0.2 + 0.13 * smooth(clamp(ms / 200)), jumped) : blade; held.spin = turned; held.flows = held.moves !== null; hop = jumped; held.more = more;
          // One that begins partway in takes over from the dash softly, or the picture would jump.
          const taken = swing.into ? clamp((now - beganAt(swing)) / TAKES) : 1;
          if (taken < 1) { held.stance = each(held.from, held.stance, smooth(taken)); held.blade = blend(unwound(held.fromBlade, held.blade), held.blade, smooth(taken)); held.spin *= smooth(taken); hop *= smooth(taken); }
          // The head of the hammer scrapes over the ground.
          if (swing.weapon === 'bellringer' && held.blade !== blade && Math.floor(ms / 75) !== Math.floor(before / 75)) { const way = swing.dir + blade.yaw; this.bits.throw('dust', 1, shown.x + Math.sin(way) * 1.1, shown.z + Math.cos(way) * 1.1, way, 1, 1, DUST); }
          if (!held.thrown && real >= (kinOf(swing.weapon) === 'willow_bow' ? looseAt(swing.weapon, swing.move) : contact)) {
            held.thrown = true; this.land(person.id, shown, swing, now);
            // The sound comes right with the string, and doesn't wait for the server's word of the arrows.
            if (kinOf(swing.weapon) === 'willow_bow') fight.note({ t: 'bow', does: swing.weapon === 'emberwood_crossbow' ? swing.move === 5 ? 'huge' : swing.move > 5 ? 'hops' : 'bolt' : swing.weapon === 'ramhorn_bow' ? (['quick', 'twin', 'ray', 'fan'] as const)[swing.move]! : swing.weapon === 'emberwood_greatbow' && swing.move === 2 ? 'finale' : volleyOf(swing.weapon, swing.move).kind, by: person.id, x: shown.x, z: shown.z, dir: swing.dir, n: 1 });
          }
        } else held.stance = punching(swing.move, ms, held.from);
        if (swing.weapon === 'fists' && !held.thrown && ms >= contact * 0.6) { 
          held.thrown = true; const sin = Math.sin(swing.dir), cos = Math.cos(swing.dir), aside = (swing.move % 2 ? 1 : -1) * 0.13;
          if (wind.trail === 'today') held.streak.show(shown.x + sin * 0.1, shown.z + cos * 0.1, swing.dir, swing.move, now);
          else this.wind.stab(new THREE.Vector3(shown.x + sin * 0.2 + cos * aside, 0.56, shown.z + cos * 0.2 - sin * aside), new THREE.Vector3(shown.x + sin * 1.15 + cos * aside, 0.56, shown.z + cos * 1.15 - sin * aside), 0.12, tintOf('fists', elementsOf(this.game).edges.get(person.id)), now);
        }
      } else if (awaits && !(lingering && msOf(swing!, now) < 430)) {
        // The hand stays out for the sickle, and gives way as it catches it.
        held.moves = null; person.drawn = 1;
        const { stance, blade, more } = awaiting(held, { way: wrap(awaits.way - (held.turn ?? shown.facing)), near: awaits.near, caught: awaits.caughtAt === null ? null : now - awaits.caughtAt }, seconds);
        held.stance = stance; held.blade = blade; held.more = more;
      } else if (person.empty && !lingering && !down) {
        held.moves = null;
        const t = ease(13); held.stance = each(held.stance, WAITING, t); held.blade = blend(held.blade, WAITING_BLADE, t); if (held.more) held.more = calmer(held.more, t);
      } else if (!down && weapon === 'storm_staff' && now < (fight.pouring.get(person.id) ?? 0)) {
        // They lean against what pours out of the staff's end, and it shakes in their hands.
        const t = ease(18), shake = this.calm.matches ? 0 : Math.sin(now / 13) * 0.03; held.moves = null; held.fought = now;
        held.stance = each(held.stance, POURING, t); if (held.more) held.more = calmer(held.more, t);
        const blade = blend(unwound(held.blade, POURING_BLADE), POURING_BLADE, t); held.blade = { ...blade, elev: blade.elev + shake, glow: 0.9 };
      } else if (lingering) {
        // The end of a swing stays for a moment, which gives the blow its weight. On trial it goes on living.
        const ms = this.stir.drawn(person.id, swing, msOf(swing, now)); this.stir.lagged(person.id, msOf(swing, now) - ms);
        if (held.moves) { const { stance, blade, spin = 0, hop: jumped, more = null } = held.moves(ms); held.was = ms; held.stance = stance; held.blade = swing.weapon === 'bellringer' ? grounded(stance, blade, swing.move >= 2 ? 0.2 : 0.33, jumped) : blade; held.spin = spin; hop = jumped; held.more = more; }
      } else if (!down && weapon === 'storm_staff' && fight.charging.has(person.id)) {
        // They haul it back further with every step (moves/storm-charge.ts).
        const ms = now - fight.charging.get(person.id)!, { stance, blade } = charging(ms, this.calm.matches), t = ease(mix(14, 30, clamp(ms / 300)));
        person.drawn = Math.min(1, person.drawn + seconds / 0.075); held.moves = null; held.charged = chargeOf(ms);
        held.stance = each(held.stance, stance, t); if (held.more) held.more = calmer(held.more, t);
        held.blade = { ...blend(unwound(held.blade, blade), blade, t), glow: blade.glow! };
      } else if (!down && weapon === 'edelweiss_spear' && fight.charging.has(person.id)) {
        held.moves = null;
        const much = rushCharge(now - fight.charging.get(person.id)!), shake = this.calm.matches ? 0 : Math.sin(now / 11) * 0.016 * much ** 2, t = ease(13);
        person.drawn = Math.min(1, person.drawn + seconds / 0.075);
        held.stance = each(held.stance, each(SPEAR_READY, COILED, 0.45 + 0.55 * much), t);
        const blade = blend(held.blade, blend({ ...SPEAR_HELD, relaxed: 0 }, COILED_BLADE, 0.45 + 0.55 * much), t); held.blade = { ...blade, yaw: blade.yaw + shake, glow: 0.9 * much };
        if (held.more) held.more = calmer(held.more, t);
      } else if (!down && isHeld(weapon) && fight.charging.has(person.id)) {
        held.moves = null; held.fought = now;
        const ms = now - fight.charging.get(person.id)!, much = heldFor(weapon, ms), shake = this.calm.matches ? 0 : Math.sin(now / 11) * 0.03 * much ** 2;
        person.drawn = Math.min(1, person.drawn + seconds / 0.075);
        const t = ease(12), to: Blade = { ...smashing(0, FLIP), far: 1.45 }, blade = blend(unwound(held.blade, to), to, t);
        held.stance = each(held.stance, each(CROUCHED[0], CROUCHED[1], smooth(much)), t); held.blade = { ...blade, yaw: blade.yaw + shake, glow: 0.9 * much };
        if (held.more) held.more = calmer(held.more, t);
      } else {
        if (weapon === 'edelweiss_spear') held.moves = null;
        if (weapon === 'storm_staff') held.blade = unwound(held.blade, HELD(weapon).ready);
        const bob = Math.sin(now / 170) * held.ready, own = HELD(weapon), rest = (sword ? own.stance : GUARD).map((v, i) => mix((sword && own.calm?.[i]) || 0, v ?? 0, held.ready) + (i === 2 ? bob * 0.35 : i === 5 || i === 7 ? bob * 0.04 : 0));
        // An archer stays as they are for a moment: the next shot often begins a picture or two later, and until then they would jerk toward this and back.
        // From the end of a long way around it sets off softly, also when a dash broke that off.
        const carried = swing && cutAt(swing.weapon, drawnMove(swing))?.carries ? held.broke === swing ? now - held.brokeAt : msOf(swing, now) - moveIn(swing.weapon, swing.move).time - lingers(swing.weapon, drawnMove(swing)) : null;
        // Nobody went on with the combo: it swings out from there and doesn't stop dead.
        if (carried !== null && held.flows && held.broke !== swing) held.coasts = { goes: held.goes, at: now };
        const leaves = slung ? smooth(clamp((now - held.fought - 60) / 240)) : carried !== null ? smooth(clamp(carried / 260)) : 1;
        // Once the weapon is on the back they just stand, so they are there by then. Or whoever holds one sideways, as a spear, would turn all at once.
        const puts = sword && !slung && !fighting && person.drawn < 1;
        held.stance = each(held.stance, puts ? RELAXED : rest as Stance, ease(puts ? 14 : sword ? 7 * leaves : 18));
        // What went around behind them comes back the short way.
        const waits = blend(own.carry, own.ready, held.ready);
        held.blade = blend(kinOf(weapon) === 'greatsword' ? shortly(held.blade, waits) : held.blade, waits, ease(7 * leaves));
        if (held.coasts) {
          const { goes: { blade: [yaw = 0, elev = 0], stance: [twist = 0] }, at } = held.coasts, left = Math.exp((at - now) / COASTS), most = (v: number) => Math.max(-0.012, Math.min(0.012, v)) * left * seconds * 1000;
          held.blade = { ...held.blade, yaw: held.blade.yaw + most(yaw), elev: held.blade.elev + most(elev) * 0.5, ...(held.blade.hands && { hands: { yaw: held.blade.hands.yaw + most(yaw), elev: held.blade.hands.elev + most(elev) * 0.5 } }) };
          held.stance = held.stance.map((v, i) => (i ? v : v! + most(twist))) as Stance; if (left < 0.03) held.coasts = null;
        }
        if (held.more) held.more = calmer(held.more, ease(8 * leaves));
      }
      // Whoever stops in the middle of a turn goes the short way back.
      if (!busy && !(held.flows && swing && lingering)) { held.flows = false; held.spin = Math.abs(wrap(held.spin)) < 0.02 ? 0 : wrap(held.spin) * (1 - ease(14)); }
      if (seconds > 0.001) { held.goes = held.last ? goingFrom(held.last, held, seconds * 1000) : STILL; held.last = { stance: held.stance, blade: held.blade }; }
      held.streak.frame(now);
      if (person.id === game.you) fight.bladeAt = sideOf(held.blade);
      // Turns quickly into a punch, and gently back to the way you walk.
      const look = down ? undefined : fight.looks.get(person.id), to = look ?? shown.facing;
      const from = looksFrom.get(person.id); if (from !== undefined) { held.turn = from; held.turns = 0; looksFrom.delete(person.id); }
      if (held.turn === null && look !== undefined) { held.turn = shown.facing; held.turns = 0; }
      if (held.turn !== null) {
        // It sets off gently and slows down before it is there, also on the way back, or it would look like a flip. While they draw back, there is only so much time left until the blow lands.
        const { from, to: most } = TURNING, left = busy ? (moveIn(swing.weapon, swing.move).contact - held.was) / 1000 : 0, soon = look === undefined ? TURNS_BACK : left > 0 ? Math.min(most, Math.max(from, 4 / left)) : from;
        const dash = person.id === this.game.you ? dashOf(this.game) : null, seeks = busy ? swing : look !== undefined && dash?.active ? 'dash' : null, pivots = PIVOT.on && seeks !== null && look !== undefined, fresh = seeks !== held.sought;
        held.sought = seeks;
        const quick = pivots ? held.pivot.soon(soon, busy ? left / swing!.quick : (dash!.ends - now) / 1000) : soon;
        for (let part = seconds, first = fresh; part > 0; part -= 0.008, first = false) { const dt = Math.min(part, 0.008), gap = pivots ? held.pivot.goes(to - held.turn, turnsWith(weapon, busy ? drawnMove(swing!) : 0), first) : wrap(to - held.turn); held.turns += (gap * quick - 2 * held.turns) * quick * dt; held.turn += held.turns * dt; }
        if (look === undefined && Math.abs(wrap(to - held.turn)) < 0.04 && Math.abs(held.turns) < 0.6) held.turn = null;
      }
      if (swing && waysOf(swing.weapon) && !down && !element) {
        const how = [swing.weapon, fight.bigOf(person.id), shown, held.turn ?? shown.facing, drawnMove(swing), this.stir.drawn(person.id, swing, msOf(swing, now)), held.from, held.fromBlade, held.moves, person.id === this.game.you ? fight.lent : null, swing.turns ?? 0] as const;
        if (wind.trail === 'today') held.slash.frame(...how); else { const edge = elementsOf(this.game).edges.get(person.id) ?? null, hands = swing.weapon === 'nightglass_daggers' ? DANCE.trails[swing.move] : 'first', blade = Slash.wind(swing, ...how, edge, hands === 'other'), twin = hands === 'both' ? Slash.wind(swing, ...how, edge, true) : null; if (twin) this.wind.blade(-1 - person.id, { ...twin, key: twinKey(swing) }, now); if (blade) this.wind.blade(person.id, { ...blade, ...(sends(swing) && (swing.weapon === 'cloud_staff' ? blastOf(this.game, swing, msOf(swing, now), shown, now, fight.bigOf(person.id), elementsOf(this.game).made.get(person.id) ?? []) : slashOf(this.game, swing, shown, now, fight.bigOf(person.id), elementsOf(this.game).made.get(person.id) ?? []))) }, now); }
      }
      // A finale begins with a turn of the whole body, over whatever the weapon does meanwhile.
      const q = busy ? whirling(swing, now) : null, whirl = q === null ? null : whirled(q, wayOf(swing!.weapon, drawnMove(swing!)), swing!.finale! > 1), spin = held.spin + (whirl?.spin ?? 0);
      const stance = held.stance.map((v, i) => (i || !whirl ? v : v! + whirl.twist)) as unknown as number[], blade = whirl ? { ...held.blade, yaw: held.blade.yaw + whirl.yaw, glow: Math.max(held.blade.glow ?? 0, whirl.glow) } : { ...held.blade };
      if (whirl) hop += whirl.hop;
      const pivot = PIVOT.on ? held.pivot.adds(held.turn === null ? 0 : held.turns, seconds, held.turn !== null && busy || held.sought === 'dash') : null;
      if (pivot) { stance[2] = (stance[2] ?? 0) + pivot.low; blade.yaw += pivot.trails; if (!cutAt(weapon, busy ? drawnMove(swing!) : 0)?.thrust) blade.elev += pivot.lifts; }
      const calm = kinOf(weapon) === 'willow_bow' || kinOf(weapon) === 'acorn_shield' || kinOf(weapon) === 'greatsword' || weapon === 'edelweiss_spear' || weapon === 'nightglass_daggers' || weapon === 'moonwood_lantern' || sword && isSword(weapon) ? person.drawn === 0 : (person.drawn === 0 || Math.abs(held.blade.yaw - CARRY.yaw) + Math.abs(held.blade.elev - CARRY.elev) < 0.05);
      person.pose = held.turn === null && !spin && held.lie < 0.01 && held.ready < 0.01 && (!sword || calm) && !held.more ? null : poseOf(stance as unknown as Stance, sword && person.drawn > 0 ? blade : null, spin ? (held.turn ?? shown.facing) + spin : held.turn, held.lie, hop, held.more);
      // The spear, the Wooden Staff and the Storm Staff never go into the ground, also when a dash catches the spear in a stab.
      const blow = weapon !== 'edelweiss_spear' && weapon !== 'bloom_staff' && weapon !== 'storm_staff' && (busy || lingering && held.broke !== swing); held.strikes += (Number(blow) - held.strikes) * ease(blow ? 30 : held.broke === swing ? 90 : 9);
      if (person.pose) person.pose.strikes = held.strikes * (pivot && !(swing && cutAt(swing.weapon, drawnMove(swing))?.arc) ? 1 - held.pivot.low : 1);
      if (person.pose && spin) { person.pose.spin = spin; if (busy && swing?.turns) person.pose.spots = 1 - smooth(clamp(bladeSpeed(msOf(swing, now), swing.turns).speed * 1.6)); }
      if (person.pose && pivot?.head) person.pose.seeks = pivot.head;
      if (busy) person.blown = held.was; else delete person.blown;
      this.reel(person, now);
    }
  }

  /** How far the last blow has bent each of them just now, and what was left of the one before it: lean, twist and drop. */
  private readonly bent = new Map<number, { at: number; now: [number, number, number]; left: [number, number, number] }>();
  /** Someone hurt turns white, bends the way they were pushed, and blinks for as long as nothing can hurt them again. */
  private reel(person: Person, now: number) {
    const hurt = this.fight.hurts.get(person.id), since = hurt ? now - hurt.at : 1e9, own = OWN_HIT.on && person.id === this.game.you ? this.fight.ownHurt : null;
    person.flash = 0; person.blush = 0; person.ring = own ? ringBy(own, since) : 0;
    if (own) { const { lit, red } = litBy(own, since); person.flash = lit; person.blush = red; }
    if (!hurt || since > Math.max(HERO.safe, REEL)) return;
    const down = this.fight.down.has(person.id), k = Math.sin(Math.PI * Math.min(1, since / REEL) ** 0.45) * clamp(since / 45) /* It takes three pictures to get there, or the head is somewhere else from one to the next. */;
    if (!own) person.flash = since < FLASH ? 0.9 * (1 - (since / FLASH) ** 3) : down || this.calm.matches || since > HERO.safe ? 0 : 0.42 * Number((since - FLASH) % BLINK > BLINK / 2);
    if (down || since > REEL) { this.bent.delete(person.id); return; }
    const pose = person.pose ?? {}, bends = own ? 0.6 + 0.9 * own.much : 1, way = hurt.dir - (pose.turn ?? person.shown.facing);
    // A blow right after another one goes on from how far that had bent them, or they would stand up straight for one picture in between.
    let was = this.bent.get(person.id); if (!was) this.bent.set(person.id, was = { at: hurt.at, now: [0, 0, 0], left: [0, 0, 0] });
    if (was.at !== hurt.at) { was.at = hurt.at; was.left = was.now; }
    const stays = Math.exp(-since / 55), [lean, twist, drop] = was.now = [0.6 * bends * k * Math.cos(way) + was.left[0] * stays, 0.5 * bends * k * Math.sin(way) + was.left[1] * stays, 2.5 * bends * k + was.left[2] * stays];
    const leant = pose.lean ?? 0, most = Math.max(pose.strikes ? 0.6 : BENDS, Math.abs(leant)); // A swing leans too, and both together would lay them flat on the ground.
    person.pose = { ...pose, lean: Math.max(-most, Math.min(most, leant + lean)), twist: (pose.twist ?? 0) + twist, drop: (pose.drop ?? 0) + drop * (pose.strikes ? clamp(1 - Math.abs(leant) / 0.6) : 1) /* Whoever bends down for a swing already is low enough. */ };
  }

  /** The blade gets there, whether or not it hits anything. The last cut goes into the ground. */
  private land(who: number, at: { x: number; z: number }, { weapon, dir, move, finale }: Swing, now: number) {
    const cut = cutAt(weapon, move), hard = (cut?.oomph ?? 1) * (finale ? 1.4 : 1);
    if (finale) this.crowns(who, at, weapon, dir, move, now);
    if (cut && !cut.arc && hard > 1) {
      // The air shakes a little also where it hits nobody.
      if (cut.spin || cut.rings) { this.stir.ring(at.x, at.z, moveIn(weapon, move).reach ?? WEAPONS[weapon].reach, 0.7 * hard, now); this.bits.throw('dust', Math.round(6 * hard), at.x, at.z, 0, Math.PI, 3, DUST); }
      if (who === this.game.you) this.kicks(dir, 0.05 * hard, now);
      if (moveIn(weapon, move).steps) this.bits.throw('dust', Math.round(3 * hard), at.x - Math.sin(dir) * 0.3, at.z - Math.cos(dir) * 0.3, dir + Math.PI, 0.7, 1.8, DUST);
    }
    if (!cut?.arc) return;
    // The ring runs out as far as the blow reaches: ahead of the sword, and around the maul.
    const own: Weapon = WEAPONS[weapon], step = moveIn(weapon, move), ahead = step.ahead ?? own.ahead, big = this.fight.bigOf(who), far = ahead ?? (tipOf(weapon) + 0.15) * grownOf(weapon) * big, x = at.x + Math.sin(dir) * far, z = at.z + Math.cos(dir) * far;
    // The Silver Hammer sends out a ring of its own (tiers.ts), and two would be too much.
    const rings = weapon !== 'bellringer';
    if (rings && wind.ring === 'today') this.wave.at = now; this.wave.size = Math.sqrt(hard) * (ahead ? (step.reach ?? own.reach) * 0.95 : grownOf(weapon)) * big; this.wave.mesh.position.set(x, 0.05, z);
    if (rings) this.wind.ring({ x, z, far: this.wave.size * 1.2, from: 0.3, at: now, ends: now + 200, early: 2.4, tint: tintOf(weapon, elementsOf(this.game).edges.get(who)) });
    // What flies up does so from below the weapon itself, such as the head of a hammer, also where its ring goes out from closer by.
    const head = ahead ? Math.max(far, HEAD * big) : far, px = at.x + Math.sin(dir) * head, pz = at.z + Math.cos(dir) * head;
    this.bits.throw('dust', Math.round(9 * hard), px, pz, 0, Math.PI, 2.6 * Math.sqrt(hard), DUST); under.mow?.(px, pz, 4, dir, 0.9, 3.4);
    if (hard > 1) { this.bits.throw('dust', Math.round(5 * hard), px, pz, 0, Math.PI, 4, SOIL); if (rings) this.stir.ring(x, z, 2.4 * hard, 0.8 * hard, now); }
    if (who === this.game.you) this.kicks(dir, 0.14 * hard, now);
  }

  /** A large one that is beaten comes down heavily, and bursts into what it was made of as it goes. The small ones have burst already with the last blow. */
  private falls(imp: SeenImp, foe: Foe, now: number) {
    const { tall, tallNow, fluff } = FIGURES[imp.kind], big = Math.min(2, (tallNow?.(imp) ?? tall) * (kindOf(imp).power?.size ?? 1) / 1.6);
    if (big < 1) return;
    if (foe.fell === 0 && imp.t >= TOPPLES.lands) { foe.fell = 1; this.bits.throw('dust', Math.round(9 * big), imp.x, imp.z, 0, Math.PI, 2.6 * big, DUST, 0.08, 0.3 * big); this.stir.ring(imp.x, imp.z, 1.5 * big, 0.6, now); }
    if (foe.fell === 1 && imp.t >= TOPPLES.bursts) { foe.fell = 2; this.bits.throw('petal', Math.round(12 * big), imp.x, imp.z, 0, Math.PI, 2.4, [...fluff, CREAM], 0.4, 0.45 * big); }
  }
  /** What a finale adds where it lands, with any weapon: a ring of wind, dust and petals. */
  private crowns(who: number, at: { x: number; z: number }, weapon: WeaponName, dir: number, move: number, now: number) {
    const own: Weapon = WEAPONS[weapon], { ahead = own.ahead, arc = own.arc } = moveIn(weapon, move), around = arc > 2.5 && !ahead, far = around || kinOf(weapon) === 'willow_bow' || kinOf(weapon) === 'bloom_staff' ? 0 : ahead ?? own.reach * 0.7, x = at.x + Math.sin(dir) * far, z = at.z + Math.cos(dir) * far;
    if (WHIRL.ring > 0) { this.wind.ring({ x, z, far: WHIRL.ring * (around ? own.reach * 0.8 : 1), from: 0.2, at: now, ends: now + 260, early: 2.6, tint: tintOf(weapon, elementsOf(this.game).edges.get(who)) }); this.stir.ring(x, z, 1.6 * WHIRL.ring, 0.9, now); }
    this.bits.throw('dust', 10, x, z, 0, Math.PI, 3.2, DUST); under.mow?.(x, z, 8, dir, 1.6, 3.4);
    if (who === this.game.you && WHIRL.shake > 0) this.kicks(dir, WHIRL.shake, now);
  }

  /** Your own blow moves the picture, once for each swing. Whoever shoots or casts does so all the time and from afar, where it only looks like a tremble, so then it stands still. */
  private kicks(dir: number, tiles: number, now: number) {
    const kin = kinOf(this.fight.weapon);
    // Nor in a spin, which cuts someone all the time.
    if (this.fight.swings.get(this.game.you)?.turns) return;
    if (kin === 'willow_bow' || kin === 'bloom_staff' || (now - this.kick.at < 180 && tiles <= this.kick.full * 1.5)) return;
    this.jolt(dir, ownShake(tiles, now), now, tiles);
  }
  private jolt(dir: number, much: number, now: number, /** Before `ownShake`. */ full = much) {
    const tiles = much * share();
    if (!this.calm.matches) this.kick = { x: Math.sin(dir) * tiles, z: Math.cos(dir) * tiles, at: now, full: full * share() };
  }

  /** onFoe: it stands for a hit on an enemy, so another look of hits shows that in its own way. */
  private star(x: number, y: number, z: number, size: number, now: number, onFoe = false) {
    if (onFoe && hitLook.now !== 'star') return;
    const s = this.stars[this.nextStar++ % this.stars.length]!;
    s.at = now; s.size = size * small(); s.mesh.position.set(x, y, z); s.mesh.quaternion.copy(FACING); s.mesh.rotateZ(Math.random() * 6);
  }

  /** What the item does, in one of the other looks. What comes from afar is an arrow, or the wave of a wand while it swings. Fireballs and what else is thrown have effects of their own. */
  private struck(h: Extract<Happening, { t: 'hit' | 'beaten' }>, move: number, across: ReturnType<typeof acrossOf>, hard: number, now: number) {
    const element = elementsOf(this.game).nth(h.by, move), imp = this.fight.imps.get(h.imp), l = HIT_LOOKS[hitLook.now], kin = kinOf(h.weapon);
    if (h.far && kin !== 'willow_bow' && !(kin === 'bloom_staff' && this.fight.swings.has(h.by))) return;
    const { wide, tall } = FIGURES[h.kind], { happened } = this.fight, among = happened.filter(o => o.t === 'hit' && o.by === h.by).length;
    // The tip of a spear hits harder than the rest of it.
    if (happened.some(o => o.t === 'tip' && o.by === h.by)) hard *= 1.5;
    this.marks.show({ id: h.imp, by: h.by, x: h.x, z: h.z, dir: h.dir, weapon: h.weapon, move, across, hard, element, wide, tall: (imp && FIGURES[h.kind].tallNow?.(imp)) ?? tall, among, quiet: h.by !== this.game.you, from: h.far ? undefined : this.game.people.get(h.by)?.shown }, FACING);
    if (imp && moves(h.by)) this.foes.get(h.imp)?.squeezed(imp, drivenBy(h.dir, across), l.squeeze * Math.sqrt(hard) * (across === null ? 0.5 : 1), now);
  }

  /** A push against what somebody holds, which their arm and body give way to within a few pictures (`yields`) and then take back. */
  private gives(who: number, much: number) { const held = this.held.get(who); if (held) held.owes = { left: much, each: much / GIVES }; }

  private happen(h: (typeof this.fight.happened)[number], now: number) {
    const { bits } = this;
    switch (h.t) {
      case 'shield-caught': this.gives(h.by, h.item === 'silver_shield' ? 1.5 : 1); bits.throw('dust', h.item === 'silver_shield' ? 6 : 3, h.x, h.z, h.dir, 0.8, 1.6, DUST); break;
      case 'hit': {
        const calm = elementsOf(this.game).calm(h.by), move = this.fight.swings.get(h.by)?.move ?? 0, digs = !h.far && h.by === this.game.you && cutAt(h.weapon, move)?.digs === true, across = h.far ? 0 : acrossOf(h.weapon, move, this.fight.swings.get(h.by)?.turned), heavy = across === null, strong = h.by === this.game.you && !h.far && this.fight.lent === 'stronger' ? 1.3 : 1, hard = (h.far && kinOf(h.weapon) !== 'bloom_staff' ? 1 : Math.min(digs ? 2.2 : 1.7, cutAt(h.weapon, move)?.oomph ?? 1)) * strong * (h.last ? 1.2 : 1);
        // The picture goes along with the blow, also to the side.
        if (h.by === this.game.you && !h.far) this.kicks(h.dir + (across ?? 0) * 0.6, (heavy ? 0.14 : 0.11) * hard, now);
        if (digs) { const { x, z } = this.game.position; bits.throw('dust', 5, h.x, h.z, Math.atan2(h.x - x, h.z - z), 0.55, 3.4, DUST); }
        if (spares(h.by)) break;
        throwOff(bits, { ...h, turned: this.fight.swings.get(h.by)?.turned }, move, calm && !h.far && hitLook.now === 'star', h.far && kinOf(h.weapon) !== 'willow_bow' ? null : elementsOf(this.game).nth(h.by, move + 1));
        if (hitLook.now !== 'star') { this.struck(h, move, across, hard, now); break; }
        // What the element does shows by itself, and a star over it would be too much. A fireball brings its own sparks.
        if (calm || h.far || kinOf(h.weapon) === 'willow_bow') break;
        const x = h.x - Math.sin(h.dir) * 0.4, z = h.z - Math.cos(h.dir) * 0.4, blade = kinOf(h.weapon) === 'thorn_sword' || (kinOf(h.weapon) === 'greatsword' && h.weapon !== 'storm_staff') || h.weapon === 'harvest_sickle';
        this.star(x, 0.62, z, (kinOf(h.weapon) === 'acorn_maul' ? 0.78 : blade ? 0.46 : 0.54) * (1 + (hard - 1) * HIT_LOOKS.star.heavy) * HIT_LOOKS.star.size, now);
        if (blade && across !== 0) this.gashes.show(h.x - Math.sin(h.dir) * 0.15, 0.62, h.z - Math.cos(h.dir) * 0.15, h.dir, across, (heavy ? 1.15 : 0.95) * hard, FACING, now);
        break;
      }
      // Low, where the boots are, and driven away from them. The color is the element's, the shape that of a blow.
      case 'kick': {
        if (h.first && h.by === this.game.you) this.jolt(h.dir, ownShake(0.09, now), now, 0.09);
        if (spares(h.by)) break;
        const { wide, tall } = FIGURES[h.kind], imp = this.fight.imps.get(h.imp);
        bits.throw('dust', h.among > 3 ? 2 : 4, h.x - Math.sin(h.dir) * wide * 0.5, h.z - Math.cos(h.dir) * wide * 0.5, h.dir, 0.6, 2.8, DUST);
        this.marks.show({ id: h.imp, by: h.by, x: h.x, z: h.z, dir: h.dir, weapon: 'fists', move: 0, across: 0, hard: 1.2, element: h.element, wide, tall, among: h.among, quiet: h.by !== this.game.you, from: undefined, y: 0.38 }, FACING);
        if (imp && moves(h.by)) this.foes.get(h.imp)?.squeezed(imp, h.dir, 0.3, now);
        break;
      }
      case 'beaten': if (h.by === this.game.you) this.kicks(h.dir, 0.15, now); bits.throw('petal', 26, h.x + Math.sin(h.dir) * 0.6, h.z + Math.cos(h.dir) * 0.6, 0, Math.PI, 3.6, [...mixOf(h.weapon, elementsOf(this.game).edges.get(h.by), h.kind).body.colors, CREAM]); bits.throw('dust', 8, h.x, h.z, 0, Math.PI, 2, DUST); break;
      case 'slam': {
        // The ground shakes for whoever is near.
        const { x, z } = this.game.position, far = Math.hypot(x - h.x, z - h.z);
        if (far < 8) this.jolt(Math.atan2(x - h.x, z - h.z), 0.3 * (1 - far / 8), now);
        this.stir.ring(h.x, h.z, 3, 1.2, now);
        bits.throw('dust', 16, h.x, h.z, 0, Math.PI, 3.4, DUST);
        break;
      }
      // A note of the harp bounced here: just the plants around it give way.
      case 'hop': this.stir.ring(h.x, h.z, 0.9, 0.35, now); break;
      case 'flop': bits.throw('dust', 12, h.x, h.z, 0, Math.PI, 2.3, DUST); this.stir.ring(h.x, h.z, 1.3, 0.6, now); break;
      case 'pounce': bits.throw('dust', 4, h.x, h.z, 0, Math.PI, 1.6, DUST); break;
      case 'tired': case 'sprout': bits.throw('dust', 6, h.x, h.z, 0, Math.PI, 1.9, DUST); break;
      case 'bit': case 'fell': case 'woke': {
        const at = this.game.people.get(h.who)?.shown;
        // A blow that takes a lot looks like it: from 25 on up to twice as large at 85.
        const hard = h.t === 'woke' ? 0 : clamp(((h.did ?? 0) - 25) / 60);
        const own = OWN_HIT.on && h.t !== 'woke' && h.who === this.game.you ? this.fight.ownHurt : null;
        if (h.t !== 'woke' && h.who === this.game.you) this.jolt(h.dir, own ? 0.16 + 0.44 * own.much : 0.32 * (1 + 0.8 * hard), now);
        // On you it stands where the blow came in and not over you, so that you see yourself light up.
        if (at && own) this.star(at.x - Math.sin(own.dir) * 0.5, 0.75, at.z - Math.cos(own.dir) * 0.5, 0.34 + 0.5 * own.much, now);
        else if (at && h.t !== 'woke') this.star(at.x - Math.sin(h.dir) * 0.25, 0.75, at.z - Math.cos(h.dir) * 0.25, 0.7 * (1 + hard), now);
        if (at && h.t !== 'woke' && hard > 0.2) { airOf(this.game).ring({ x: at.x, z: at.z, far: 1 + 0.9 * hard, at: now, ends: now + 200, from: 0.3, tint: tinted([0xfffaf0, 0xf0c79a]) }); bits.throw('dust', Math.round(8 * hard), at.x, at.z, h.dir, 1.2, 3.4, DUST); }
        if (at) bits.throw('petal', h.t === 'woke' ? 12 : Math.round(13 * (1 + hard)), at.x, at.z, h.t === 'woke' ? 0 : h.dir, h.t === 'woke' ? Math.PI : 0.9, h.t === 'woke' ? 2.4 : 3.6, h.t === 'woke' ? FRESH : WARM);
        break;
      }
      case 'tuft': {
        this.tufts.push({ spot: new THREE.Object3D(), who: h.who, x: h.x, z: h.z, at: now, item: h.item });
        break;
      }
      // A boss's own drawing does the rest.
      case 'thud': case 'clink': case 'block':
        if (h.t === 'clink' && h.sparks) this.sparks.throw(h.x, 0.6, h.z, h.dir + Math.PI, 4, 0.65, PALE, 2);
        if (h.by === this.game.you && !h.extra) this.kicks(h.dir, h.t === 'clink' ? 0.03 : h.t === 'block' ? 0.16 : h.heavy ? 0.24 : 0.14, now); break;
      case 'dash': {
        const at = this.game.people.get(h.who)?.shown, held = this.held.get(h.who); if (held) { held.coasts = { goes: held.goes, at: now }; held.broke = held.swing; held.brokeAt = now; }
        if (at) bits.throw('dust', 7, at.x, at.z, 0, Math.PI, 2, DUST);
        this.stir.dashed(h.who, h.who === this.game.you ? now : now + LATER);
        break;
      }
      case 'rush': case 'scoot': case 'lurk': if (h.kind !== 'fleecer') bits.throw(h.t === 'lurk' ? 'petal' : 'dust', 6, h.x, h.z, 0, Math.PI, 1.6, h.t === 'lurk' ? FIGURES[h.kind].fluff : DUST); break;
      case 'boom': this.stir.ring(h.x, h.z, 2.4, 1, now); break;
      case 'scooped': bits.throw('dust', 9, h.x, h.z, h.dir + Math.PI, 0.9, 3.2, SOIL); under.mow?.(h.x, h.z, 3, h.dir + Math.PI, 0.8, 2.6); if (h.by === this.game.you) this.kicks(h.dir + Math.PI, h.many ? 0.2 : 0.06, now); break;
      case 'crashed': {
        if (moves(h.by)) for (const imp of this.fight.imps.values()) if (Math.hypot(imp.x - h.x, imp.z - h.z) < 0.7) this.foes.get(imp.id)?.squeezed(imp, h.dir, 0.4, now);
        bits.throw('dust', 14, h.x, h.z, 0, Math.PI, 4, DUST); bits.throw('dust', 5, h.x, h.z, 0, Math.PI, 2.6, SOIL); this.stir.ring(h.x, h.z, 1.9, 1, now);
        if (h.by === this.game.you) this.kicks(h.dir, Math.min(0.26, 0.14 + 0.04 * h.many), now);
        break;
      }
      case 'feather': under.mow?.(h.x, h.z, 4, h.dir, 0.6, 3.6, 0.25); if (h.by === this.game.you) this.kicks(h.dir, 0.12, now); break;
      case 'toll': bits.throw('dust', 16, h.x, h.z, 0, Math.PI, 5, SOIL); this.stir.ring(h.x, h.z, 4.2, 1.5, now); if (h.by === this.game.you) this.kicks(h.dir, 0.2, now); break;
      case 'drum': {
        // Whoever it meets is pressed flat for a moment, and the picture stops with them.
        const mine = h.by === this.game.you, { x, z } = this.game.position, away = Math.hypot(x - h.x, z - h.z);
        for (const imp of this.fight.imps.values()) if (Math.hypot(imp.x - h.x, imp.z - h.z) < h.reach + 0.6) { if (moves(h.by)) this.foes.get(imp.id)?.squeezed(imp, Math.atan2(imp.x - h.x, imp.z - h.z), 0.45, now); this.star(imp.x, 0.62, imp.z, 0.62, now); }
        this.stir.ring(h.x, h.z, h.reach + 1.2, 1.6, now); bits.throw('dust', 14, h.x, h.z, 0, Math.PI, 5, DUST, 0.08, 0.6);
        if (mine) this.fight.halt(75);
        if (away < 6 && moves(h.by)) this.jolt(FACING_DOWN, 0.34 * (1 - away / 6), now);
        break;
      }
      // The abilities of pendants on trial. Their own shapes are in powers.ts.
      case 'power': {
        const mine = h.by === this.game.you, { x, z } = this.game.position, away = Math.hypot(x - h.x, z - h.z);
        const shakes = (much: number) => { if (away < 7 && moves(h.by)) this.jolt(FACING_DOWN, much * (1 - away / 7), now); };
        const flat = (much: number, stars = true) => { for (const imp of this.fight.imps.values()) if (Math.hypot(imp.x - h.x, imp.z - h.z) < h.reach + 0.5) { if (moves(h.by)) this.foes.get(imp.id)?.squeezed(imp, Math.atan2(imp.x - h.x, imp.z - h.z), much, now); if (stars) this.star(imp.x, 0.62, imp.z, 0.55, now); } };
        switch (h.does) {
          case 'rush': case 'giant': bits.throw('dust', 10, h.x, h.z, 0, Math.PI, 3.4, DUST, 0.08, 0.3); this.stir.ring(h.x, h.z, h.does === 'giant' ? 2.6 : 1.9, 1, now + 120); shakes(h.does === 'giant' ? 0.16 : 0.1); break;
          case 'leap': bits.throw('dust', 9, h.x, h.z, h.dir + Math.PI, 1, 3, DUST); break;
          case 'pile': flat(0.35); bits.throw('dust', 12, h.x, h.z, 0, Math.PI, 3.2, DUST, 0.08, 0.6); this.stir.ring(h.x, h.z, 2.4, 1.2, now); if (mine) this.fight.halt(60); shakes(0.24); break;
          case 'slam': flat(0.5); bits.throw('dust', 18, h.x, h.z, 0, Math.PI, 5.2, DUST, 0.08, 0.6); bits.throw('dust', 9, h.x, h.z, 0, Math.PI, 3.6, SOIL, 0.1, 0.4); this.stir.ring(h.x, h.z, h.reach + 1.4, 1.7, now); if (mine) this.fight.halt(85); shakes(0.4); break;
          case 'huge': flat(0.6, false); bits.throw('dust', 20, h.x, h.z, 0, Math.PI, 6, DUST, 0.08, 0.7); bits.throw('dust', 9, h.x, h.z, h.dir, 1, 5, SOIL, 0.1, 0.4); this.stir.ring(h.x, h.z, 4.2, 1.9, now); if (mine) this.fight.halt(130); shakes(0.5); break;
          case 'ambush': this.star(h.x, 0.7, h.z, 0.7, now, true); bits.throw('petal', 12, h.x, h.z, h.dir, 0.8, 6, [0xe9e3ff, 0x8f7ee0, 0xffffff]); if (mine) this.fight.halt(95); shakes(0.22); break;
          case 'planted': bits.throw('dust', 9, h.x, h.z, 0, Math.PI, 2.6, DUST); this.stir.ring(h.x, h.z, 2.2, 1, now); shakes(0.16); break;
          default: break;
        }
        break;
      }
      case 'tip': this.star(h.x - Math.sin(h.dir) * 0.3, 0.7, h.z - Math.cos(h.dir) * 0.3, 0.8, now, true); bits.throw('petal', 5, h.x, h.z, h.dir, 0.5, 5.5, [0xffffff, 0xf7cb52]); if (h.by === this.game.you) this.kicks(h.dir, 0.1, now); break;
      // The ground trembles once more, without another ring.
      // Dust and grass go around with it. The last turn sends the air out all around. Nothing shakes, because it goes on for so long.
      // The last turn is the fastest, so it is the one that blows outward.
      case 'turn': bits.throw('dust', 4, h.x, h.z, 0, Math.PI, 2.6, DUST); under.mow?.(h.x, h.z, 3, 0, Math.PI, 3.6); if (h.n === h.of - 1) { bits.throw('petal', 8, h.x, h.z, 0, Math.PI, 4.2, GLINTS); this.stir.ring(h.x, h.z, 3.2, 1.1, now); } break;
      case 'bolt': if (h.n) { this.star(h.x, 0.7, h.z, 0.5, now, true); if (h.by === this.game.you) this.fight.halt(35); } break;
      // n: how far it was charged, from 0 to 10.
      case 'blast': { const much = h.n / 10; bits.throw('dust', Math.round(6 + 10 * much), h.x, h.z, 0, Math.PI, 2.4 + 1.6 * much, SOIL); this.star(h.x, 0.7, h.z, 0.6 + 0.5 * much, now); this.stir.ring(h.x, h.z, 1.6 + 2.2 * much, 0.7 + 0.9 * much, now); if (h.by === this.game.you) { this.kicks(h.dir + Math.PI, 0.1 + 0.2 * much, now); this.fight.halt(35 + 60 * much); } break; }
      // n: 0 if it hit nobody, and otherwise 1 more than how far it was charged, from 0 to 10.
      case 'lands': {
        if (!h.n) break;
        const much = (h.n - 1) / 10; bits.throw('petal', Math.round(6 + 9 * much), h.x, h.z, h.dir, 1.1, 5 + 3 * much, petalsOf(elementsOf(this.game).edges.get(h.by)), 0.5); this.star(h.x, 0.7, h.z, 0.55 + 0.5 * much, now);
        if (much) { bits.throw('dust', Math.round(5 + 9 * much), h.x, h.z, h.dir, 0.9, 2.6 + 1.6 * much, SOIL); this.stir.ring(h.x, h.z, 1.2 + 1.8 * much, 0.5 + 0.8 * much, now); }
        if (h.by === this.game.you) this.fight.halt(30 + 55 * much);
        break;
      }
      // The staff kicks back.
      case 'shot': this.stir.loosed(h, h.dir, 0.6 + 0.12 * h.n); if (h.by === this.game.you) this.kicks(h.dir + Math.PI, 0.08 + 0.016 * h.n, now); break;
      case 'pours': if (h.by === this.game.you) this.kicks(h.dir + Math.PI, 0.1, now); break;
      case 'charged': case 'caught': break;
      // n: 0, or 1 for the large one.
      case 'wave': if (h.n) { this.stir.ring(h.x, h.z, 2.6, 0.9, now); bits.throw('dust', 7, h.x, h.z, h.dir + Math.PI, 0.9, 2.4, DUST); } break;
      case 'bow': {
        const back = h.dir + Math.PI;
        if (h.does === 'pierce') {
          // What the arrow does to whom it met comes with the hit itself, see `struck`.
          const last = this.fight.weaponOf(h.by) === 'emberwood_greatbow' && this.fight.swings.get(h.by)?.move === 2;
          if (h.n < 4) this.star(h.x - Math.sin(h.dir) * 0.2, 0.62, h.z - Math.cos(h.dir) * 0.2, last ? 0.95 : 0.5, now, true);
          if (last) this.stir.loosed(h, h.dir, 1.2);
          bits.throw('dust', 2, h.x, h.z, h.dir, 0.35, 5, [CREAM]);
        } else if (h.does === 'stick' && !h.n) {
          // From above, it kicks earth and torn grass up all around. On bare ground there are only crumbs, or what water, sand and snow give.
          if (!under.mow?.(h.x, h.z, 4, 0, Math.PI, 2.4, 0.22, SOIL)) {
            const ground = under.at?.(h.x, h.z), earth = ground === 'land' || ground === 'wet';
            if (earth) bits.fling(CLODS, 4, h.x, h.z, 0, Math.PI, 1.5, SOIL, 0.1, 0.1); else bits.throw('dust', 2, h.x, h.z, 0, Math.PI, 1.5, DUST);
          }
          this.stir.arrow(h.by, h, h.dir, now);
        } else if (h.does === 'stick') { bits.throw('dust', 3, h.x, h.z, back, 0.7, 1.8, DUST); under.mow?.(h.x, h.z, 1, back, 0.7, 2); this.stir.arrow(h.by, h, h.dir, now); }
        else if (h.does === 'fan' || h.does === 'ray' || h.does === 'finale') {
          bits.throw('dust', h.does === 'finale' ? 16 : 7, h.x, h.z, back, 0.8, 2.2, DUST);
          this.stir.loosed(h, h.dir, h.does === 'finale' ? 2.6 : 1.6);
        } else if (h.does === 'quick' || h.does === 'twin') this.stir.loosed(h, h.dir, 1);
        // Everyone comes onto the line of its right click.
        else if (h.does === 'slams') { if (h.by === this.game.you) { this.jolt(0.733, ownShake(0.16, now), now, 0.16); this.fight.halt(45); } }
        break;
      }
      case 'reaps': case 'cast': case 'healed': case 'swing': case 'echo': case 'struck': case 'wind': case 'peek': case 'slash': case 'swell': case 'stunned': case 'snarl': case 'brace': case 'toot': case 'plug': case 'dizzy': case 'crag': break;
      case 'snap': case 'crouch': case 'spring': bits.throw('dust', 5, h.x, h.z, 0, Math.PI, 1.8, DUST); break;
      case 'peel': bits.throw('petal', 22, h.x, h.z, 0, Math.PI, 3.2, FIGURES[h.kind].fluff); break;
      case 'blow': case 'topple': bits.throw('dust', 8, h.x, h.z, 0, Math.PI, 2, DUST); break;
      case 'emerge': case 'dive': bits.throw('petal', 18, h.x, h.z, 0, Math.PI, 3, SOIL); bits.throw('dust', 8, h.x, h.z, 0, Math.PI, 2.2, DUST); break;
      case 'slap': {
        const { x, z } = this.game.position, away = Math.hypot(x - h.x, z - h.z);
        if (away < 8) this.jolt(Math.atan2(x - h.x, z - h.z), 0.22 * (1 - away / 8), now);
        this.stir.ring(h.x, h.z, 2.6, 1, now);
        bits.throw('dust', 14, h.x, h.z, 0, Math.PI, 3.2, DUST);
        const facing = [...this.fight.imps.values()].find(i => i.kind === h.kind && Math.hypot(i.x - h.x, i.z - h.z) < 0.6)?.facing ?? 0, front = { x: h.x + Math.sin(facing) * 1.3, z: h.z + Math.cos(facing) * 1.3 };
        bits.throw('petal', 16, front.x, front.z, facing, 1.3, 4, SOIL); bits.throw('dust', 12, front.x, front.z, facing, 1.6, 3.4, DUST); break;
      }
    }
  }
}

export const combat = { live: game => new CombatScene(game) } satisfies FeatureView;

// What a swing does to the land around it: the air it moves bends grass and flowers, trees shudder and lose leaves, bushes toss, stone gives sparks.
// Every browser works it out by itself from the swings it draws anyway, so nothing of this is sent or saved, and the rules know nothing about it.
import { kinOf, moveIn, WEAPONS, type Kin, type Weapon, type WeaponName } from '../../../rules/features/combat';
import { TOLL } from '../../../rules/features/tiers';
import { wrap } from '../../../rules/features/imps';
import { GRANDS, type AreaId } from '../../../rules/areas-map';
import type { Scenery, SceneryKind } from '../../../rules/map';
import { nearestOn, solidRadius, type LandmarkLook, type Thing, type ThingKind } from '../../../rules/things';
import type { Fight, Matter, Swing } from '../../fight';
import { elementsOf } from '../../elements';
import { actor, hush, isQuiet, onEnemy, share, small } from '../../others';
import type { Game } from '../../game';
import type { Element } from '../../pack/look';
import type { ForestView } from '../forest/forest';
import { Color, LinearSRGBColorSpace as LINEAR, Vector3 } from 'three';
import { MORE, PASSES, TAKEN } from '../forest/answers';
import { KINDLE, LIGHT } from '../forest/kindle';
import { STYLE } from '../forest/style';
import { PIECES, type Piece } from '../../makings/matter';
import { COLORS } from '../palette';
import { pools } from '../puddles';
import { rattleOf } from '../rattle';
import { SKY } from '../sky';
import type { Blade as WindBlade } from '../wind/wind';
import type { Bits, Turning } from './bits';
import type { Cuts, CutLook } from './cuts';
import { type BlowSparks, HOT } from './blow-sparks';
import { LASTS } from './dash';
import { Splashes, type Splashing } from './splash';

/** What things are made of, as far as a blow can tell. */
export const MADE_OF: Record<SceneryKind, Matter | null> = { oak: 'wood', hollowtree: 'wood', pine: 'wood', vine: null, bush: 'leaves', rock: 'stone', boulder: 'stone', well: 'stone', mushroom: 'mushroom', odd: 'mushroom', grand: null };
const GRAND_OF: { readonly [A in AreaId]?: Matter } = { birches: 'wood', flowers: 'leaves', caps: 'mushroom', glow: 'mushroom', shelves: 'mushroom', puffs: 'mushroom' };
/** The same for one of them. The giant trunks and stumps, and the ruins of the large areas, let a swing pass. */
const madeOf = ({ kind, look }: Scenery): Matter | null => { if (kind !== 'grand') return MADE_OF[kind]; const { area, foot } = GRANDS[look!]!; return foot > 0 && foot < 2.1 ? GRAND_OF[area] ?? null : null; };
/** The same for what people build and plant, and what else is a thing. What isn't here lets a swing pass. */
const THINGS_OF: { readonly [K in ThingKind]?: Matter } = {
  wall: 'wood', door: 'wood', stairs: 'wood', roof: 'wood', workbench: 'wood', chest: 'wood', storage_chest: 'wood', camp_chest: 'wood', hideaway: 'leaves', planter: 'wood', rain_chain: 'wood', cooking_fire: 'stone', stone_wall: 'stone', stone_gate: 'wood', lantern: 'wood', spirit_lamp: 'stone', canoe: 'wood', cairn_slab: 'stone', ruin_stone: 'stone', shrine: 'stone',
  gem_plant: 'leaves', wild_dewberry: 'leaves', wild_bellsquash: 'leaves', wild_moonmorel: 'leaves', wild_cloudberry: 'leaves', wild_starberry: 'leaves',
  wild_elderberry: 'leaves', wild_lantern_gourd: 'leaves', wild_acorn_squash: 'leaves', wild_unicorn_carrot: 'leaves', wild_bilberry: 'leaves', wild_buckwheat: 'leaves', wild_button_squash: 'leaves', wild_heartbeet: 'leaves', wild_moon_truffle: 'leaves',
  bramble: 'leaves',
};
const MARKS_OF: { readonly [L in LandmarkLook]?: Matter } = { stakes: 'wood', banner: 'wood', pinwheel: 'wood', skep: 'wood', thistle: 'leaves', thistles: 'leaves', bellflower: 'leaves', fire: 'stone', watcher: 'stone', leaner: 'stone', stump: 'stone', honeypot: 'stone', caps: 'mushroom', smallcaps: 'mushroom' };
const matterOf = ({ kind, state }: Thing): Matter | null => (kind === 'bramble' && state.open || state.gone ? null : kind === 'landmark' ? MARKS_OF[state.look as LandmarkLook] ?? null : THINGS_OF[kind] ?? null);
const { woods, stones, plums, pinks } = COLORS, { leaves, hollow } = STYLE;
/** A petal of a flower on the ground, no larger than those that grow there. */
const DUST = [0xe6d9ba], FRESH = [0xcfe07c, ...leaves.slice(0, 2)], CHIPS = [woods[3], woods[2], 0xf0d2a0], DARK_CHIPS = [0xd9a9a0, 0xa67bb6, 0x7f5a99], GRIT = [stones[2], stones[3], stones[1]], SNOW = [0xffffff, 0xe4ecf8], SPORES = [pinks[3], plums[3], 0xfff3c0];

/** How hard each weapon strikes what stands around, how wide its wind is beyond its reach, in tiles, and how long your own swing halts in wood, in milliseconds. */
const FORCE: Record<Kin, { hard: number; wind: number; halt: number }> = {
  fists: { hard: 0.55, wind: 0.5, halt: 35 }, nightglass_daggers: { hard: 0.9, wind: 0.6, halt: 30 }, thorn_sword: { hard: 1, wind: 0.75, halt: 45 }, greatsword: { hard: 1.5, wind: 1.1, halt: 60 }, harvest_sickle: { hard: 0.8, wind: 0.75, halt: 35 }, acorn_maul: { hard: 1.9, wind: 1.3, halt: 80 }, bloom_staff: { hard: 0, wind: 0, halt: 0 }, willow_bow: { hard: 0, wind: 0, halt: 0 }, edelweiss_spear: { hard: 0.7, wind: 0.5, halt: 40 }, acorn_shield: { hard: 1, wind: 0.7, halt: 45 },
};
const SMASH = 1.6; // how much harder the sword's last cut strikes
/** How fast a full gust bends stems, in the units of `Tread`. They come to about a fourteenth of it. */
const GUST = 14;
/** The wind of a dash, milder than a blade's: how strong next to a full gust, how far to each side, and how near something has to be to sway, both in tiles. hard: next to a cut of the sword.
 * petals and blades: the share of flowers and of grass that lose one, and the most of both in one dash. */
const DASHES = { wind: 0.9, wide: 1.35, near: 0.6, hard: 0.4, petals: 0.35, blades: 0.07, most: 12 };
/** Where a blade strikes water: this share of the way from the hand to its tip, both from the middle of the body in tiles. HEAD: how far from the body the head of a hammer comes down, at least. ONE_BLOW: milliseconds in which all splashes are of the same blow. */
const HAND = 0.35, STRIKES = 2 / 3, ONE_BLOW = 140;
export const HEAD = 1.4;
/** How long a ring of wind runs, in milliseconds. */
const RING = 260;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** From this power on a ring comes from something heavy, which leaves the grass flat behind, over this share of its reach. */
const HEAVY = 1.1, FLAT = 0.5;
/** How many bits of plants a stab or a slam without an element takes along, and in how many places a cut does for each radian of its way. */
const CUT = 4, SWEPT = 2.2;
/** Steam: pale puffs that rise slowly, few of them. */
const STEAM = { ...PIECES.dust, up: [0.9, 1.5], life: [0.55, 0.95], size: [0.1, 0.19], drag: 1.6 } as const, PALE_STEAM = [0xf4f8f8, 0xdfeaec];
/** What hangs in wet leaves and on wet wood falls once, and needs this long to gather again, in milliseconds. */
const GATHERS = 2600, RAINDROPS = [0xe4f3f6, 0xb5d8e2], FALLS = { ...PIECES.drop, up: [-0.2, 0.7], life: [0.5, 0.75], size: [0.045, 0.075], shape: [0.7, 1.9, 0.7] } as const;
/** An enemy that a blow or its own leap carries along this fast, in tiles a second, parts the plants like a dash. Longer than this since the blow it doesn't count, in milliseconds. */
const FLUNG = { fast: 3.2, leaps: 6.5, ms: 420, most: 5 };
/** The most bits of plants that one blow with an element tears off. */
const TORN = 3;


/** While a blade is in wood or runs along stone, it moves this much slower, for so many of its weapon's `halt`. Then it catches up within `after` times as long, so the swing takes as long as ever.
 * near: how much of that is left with an enemy close by. One within the blade's own reach leaves none of it. */
const DRAG = { wood: { slow: 0.76, holds: 2 }, stone: { slow: 0.5, holds: 1.3 }, most: 120, after: 1.9, near: 0.35, bits: 24, stab: 0.65 } as const;
/** A blade cuts until this long after the blow lands, in milliseconds. */
const SWEEPS = 120;
/** A cut wraps this far around a trunk to each side, in radians. The blade goes into the wood, so it is longer than what faces whoever swings. */
const WRAPS = 1.05;
/** Higher than the blade by this much, in tiles, because the camera looks down on it. */
const HIGHER = 0.07;
/** The hole of a stab: how high in wood, how far up and down from there or along a rock, in tiles, how wide next to a cut, and how far beside a trunk somebody can aim, in radians. */
const HOLE = { high: 0.8, long: 0.17, wide: 1.9, beside: 0.25 };
interface Drag { /** In milliseconds of the swing. */ at: number; holds: number; slow: number }
/** How far a dragging blade is behind its swing. */
const behind = (d: Drag | null, ms: number) => {
  if (!d || ms <= d.at) return 0;
  const u = ms - d.at; if (u < d.holds) return u * d.slow;
  const q = clamp((u - d.holds) / (d.holds * DRAG.after)); return d.holds * d.slow * (1 - q * q * (3 - 2 * q));
};
/** How far behind each person's blade is, and how much that changed since the last picture, for what is drawn on the blade (features/elements.ts). */
export const dragging = new WeakMap<Game, Map<number, { lag: number; step: number }>>();

/** The light of enemies that burn, in the plants around them: how far, in tiles, how strong, how often, in milliseconds, and for how many at once. It scorches nothing, or a whole field would turn brown. */
const EMBERS = { far: 1.25, heat: 0.9, every: 50, most: 8 };
/** The wind of an enemy that is defeated. most: of so many that fall within `together` milliseconds. */
const PARTS = { far: 1.9, power: 0.8, most: 3, together: 600 };

/** What an element makes of the leaves that a blow takes off. */
const turning = (begins: readonly [number, number], lifts: number, ...colors: number[]): Turning => ({ begins, lifts, colors: colors.map(c => new Color(c)) });
const LEAVES: Record<Element, { piece?: Partial<Piece>; fast?: number; turns?: Turning }> = {
  fire: { piece: { life: [0.7, 1.25], up: [0.9, 2.4] }, turns: turning([0.08, 0.42], 1.5, 0xffd65a, 0xff8f2e, 0xd2452a, 0x3a2a33, 0x2a2029) },
  lightning: { piece: { sways: 2.4, life: [0.6, 1.1] }, turns: turning([0, 0.12], 0, 0xf2fbff, 0x86d4ff, 0xb7b06a) },
  frost: { piece: { falls: 7, sways: 0, life: [0.6, 1] }, turns: turning([0, 0.1], 0, 0xd6f4ff, 0xa9e2fb) },
  wind: { piece: { falls: 1.1, life: [1.1, 1.9], sways: 1 }, fast: 2.1 },
  shadow: { turns: turning([0.05, 0.3], 0, 0x9a62d8, 0x5a3a8c, 0x2e2450) },
  radiance: { piece: { falls: 1.4 }, turns: turning([0.05, 0.3], 0, 0xffe9a0, 0xffd45e, 0xfff3c8) },
  life: { piece: { falls: 1.3, life: [1, 1.8] }, turns: turning([0.1, 0.35], 1, 0xb6f27a, 0xf6b5cf, 0xf8d3da) },
};
/** How charred the cut of each element is. */
const CHARS: { readonly [E in Element]?: number } = { fire: 1, lightning: 0.55, shadow: 0.35 };

interface At { x: number; z: number }
/** What a blow throws up out of water, and how far its rings run, in tiles. */
type Wet = Omit<Splashing, 'x' | 'z' | 'dir'> & { rings: number };
interface Ring extends At { at: number; far: number; power: number; es: readonly Element[]; was: number; bushes: Target[]; /** Whether somebody else made it. */ quiet: boolean }
/** Something that a blow can meet: part of the land, or a thing that people built or planted. For a wall, x and z are the point of it that is nearest. */
interface Target extends At { id: string; radius: number; what: Matter; size: number; item?: Scenery; thing?: Thing }

export class Stir {
  land: ForestView | null = null;
  readonly splashes: Splashes;
  private rings: Ring[] = [];
  /** What each person's swing has struck already. */
  private readonly done = new Map<number, { swing: Swing; struck: Set<string>; hard: boolean; /** It goes straight ahead. */ stab: boolean; /** How many bits of plants it tore off. */ torn: number; /** How far a cut is on its way to the next bits of grass, from 0 to 1. */ mown: number; drag: Drag | null; /** What the blade has gone into, and where bits come off while it drags there. */ cut: Set<string>; path: { points: { at: Vector3; out: Vector3 }[]; what: Matter; from: number; to: number; bits: number } | null }>();

  /** Who is dashing: since when, where they were a picture ago, and what they brushed past already. */
  private readonly dashes = new Map<number, { at: number; was: At | null; struck: Set<string>; lost: number }>();

  /** Enemies that are flung along, where they were a picture ago, and what they brushed past already. */
  private readonly flung = new Map<number, { at: number; was: At; struck: Set<string>; lost: number }>();
  /** Enemies whose defeat the plants have felt, and when those that burn last lit them. */
  private readonly beaten = new Set<number>();
  private lit = 0;
  private fell: number[] = [];
  /** When the water in something last fell. */
  private readonly shed = new Map<string, number>();

  constructor(private readonly game: Game, private readonly fight: Fight, private readonly bits: Bits, private readonly sparks: BlowSparks, private readonly jolt: (dir: number, tiles: number, now: number) => void, private readonly cuts: Cuts) { dragging.set(game, this.lags); this.splashes = new Splashes(bits, (x, z, size) => this.land?.splash(x, z, size)); }
  private readonly lags = new Map<number, { lag: number; step: number }>();

  private doneOf(who: number, swing: Swing) {
    let done = this.done.get(who);
    if (done?.swing !== swing) this.done.set(who, done = { swing, struck: new Set(), hard: false, stab: false, torn: 0, mown: 0, drag: null, cut: new Set(), path: null });
    return done!;
  }
  /** Where somebody's blade is drawn in their swing: behind it while it drags. */
  drawn(who: number, swing: Swing, ms: number) { const done = this.done.get(who); return done?.swing === swing ? ms - behind(done.drag, ms) : ms; }
  /** The same, after a look at whether it goes into something now. was: where it was drawn a picture ago. wind: where the blade itself is, or null for one that has no way of its own, as a stab. */
  drag(who: number, at: At, swing: Swing, was: number, real: number, now: number, wind: () => WindBlade | null, es: readonly Element[] = []): number {
    const { weapon, move, dir } = swing, kin = kinOf(weapon), done = this.doneOf(who, swing), ms = real - behind(done.drag, real), { contact } = moveIn(weapon, move);
    if (!FORCE[kin].hard || kin === 'fists' || !this.land || ms < contact * 0.3 || (TAKEN.drag <= 0 && TAKEN.marks <= 0)) return ms;
    const far = WEAPONS[weapon].reach * this.fight.bigOf(who), near = this.around(at, far).filter(s => (s.what === 'wood' || s.what === 'stone') && !done.cut.has(s.id));
    if (!near.length) return ms;
    const blade = wind();
    if (!blade) {
      // A stab goes in where its point meets the wood, leaves a short notch there, and is slow to come out again.
      done.stab = kin === 'thorn_sword' || kin === 'greatsword' || kin === 'edelweiss_spear';
      if (was < contact && ms >= contact) for (const s of near) if (s.item && Math.abs(wrap(Math.atan2(s.x - at.x, s.z - at.z) - dir)) < Math.asin(Math.min(0.95, wideOf(s.item) / Math.max(0.01, Math.hypot(s.x - at.x, s.z - at.z)))) * 0.85 + HOLE.beside) {
        done.cut.add(s.id); this.notch(s, at, dir, weapon, es, now);
        const { slow } = DRAG[s.what as 'wood' | 'stone'], long = this.holds(s.what as 'wood' | 'stone', at, far, kin) * DRAG.stab * swing.quick;
        if (done.stab && !done.drag && long > 1 && !swing.turns) done.drag = { at: contact, holds: long, slow };
      }
      return ms;
    }
    // Only while its trail runs: before that they draw it back, and the tip is quick then too.
    const starts = blade.from - 12, ends = Math.min(blade.to, contact + SWEEPS);
    for (let t = Math.max(was, starts); t < Math.min(ms, ends); t += 3) {
      const met = near.find(s => !done.cut.has(s.id) && this.within(s, at, blade, t));
      if (!met) continue;
      done.cut.add(met.id);
      let to = t; const points: { at: Vector3; out: Vector3 }[] = [];
      for (; to < ends && to - t < 90 && this.within(met, at, blade, to); to += 2.5) if (met.item) this.touches(met.item, at, points);
      const { slow } = DRAG[met.what as 'wood' | 'stone'], long = this.holds(met.what as 'wood' | 'stone', at, far, kin) * swing.quick;
      if (!done.drag && (!met.item || points.length > 1) && long > 1 && !swing.turns) done.drag = { at: t, holds: long, slow };
      const { drag } = done, takes = (to - t) / (drag && drag.at === t ? 1 - slow : 1) / swing.quick;
      this.mark(thinned(points), met.what, weapon, es, now - (real - t) / swing.quick, Math.min(takes, 160));
      if (points.length > 1) done.path = { points, what: met.what, from: t, to, bits: 0 };
    }
    return real - behind(done.drag, real);
  }
  /** For how many milliseconds a blade drags in this: not at all with an enemy within its reach, and only shortly while one is near. */
  private holds(what: 'wood' | 'stone', at: At, far: number, kin: Kin) {
    const much = this.fight.nearest(at.x, at.z, far + 0.35) ? 0 : (this.fighting(at) ? DRAG.near : 1) * TAKEN.drag;
    return Math.min(DRAG.most * Math.max(1, TAKEN.drag), FORCE[kin].halt * DRAG[what].holds * much);
  }
  /** Whether the blade is in this at a moment of its swing, seen from above. Leaves where its tip is in TIP. */
  private within(s: Target, at: At, blade: WindBlade, t: number) {
    blade.at(t, TIP, INNER);
    const dx = TIP.x - at.x, dz = TIP.z - at.z, long = Math.hypot(dx, dz), sx = s.x - at.x, sz = s.z - at.z, away = Math.hypot(sx, sz), r = s.item ? wideOf(s.item) : Math.max(0.2, s.radius);
    return long > 0.3 && TIP.y < 1.7 && long > away - r - 0.3 && Math.abs(wrap(Math.atan2(sx, sz) - Math.atan2(dx, dz))) < Math.asin(Math.min(0.95, r / Math.max(away, 0.01)));
  }
  /** Adds the point where the blade, as TIP and INNER have it, meets the bark. */
  private touches(item: Scenery, at: At, points: { at: Vector3; out: Vector3 }[]) {
    const long = Math.hypot(TIP.x - at.x, TIP.z - at.z), sx = item.x - at.x, sz = item.z - at.z, away = Math.max(0.01, Math.hypot(sx, sz)), inner = Math.hypot(INNER.x - at.x, INNER.z - at.z);
    // As high as the blade is that far out.
    const y = INNER.y + (TIP.y - INNER.y) * (long - inner > 0.05 ? Math.max(0, Math.min(1.1, (away - item.radius - inner) / (long - inner))) : 1), hit = { at: new Vector3(), out: new Vector3() };
    const to = Math.atan2(sx, sz), u = wrap(Math.atan2(TIP.x - at.x, TIP.z - at.z) - to) / Math.asin(Math.min(0.95, wideOf(item) / away)), a = to + Math.PI - u * WRAPS, x = Math.sin(a), z = Math.cos(a);
    const stone = item.kind === 'rock' || item.kind === 'boulder', way = Math.atan2(TIP.x - at.x, TIP.z - at.z), over = Math.min(long, away - wideOf(item) * 0.5);
    if (stone && this.top(item, at.x + Math.sin(way) * over, at.z + Math.cos(way) * over, y, hit)) { points.push(hit); return; }
    if (this.land!.surface(item, FROM.set(item.x + x * 2, stone ? Math.max(0.3, Math.min(0.9, y)) : Math.max(0.42, Math.min(1.5, y + HIGHER)), item.z + z * 2), WAY.set(-x, 0, -z), hit.at, hit.out)) points.push(hit);
  }
  /** Where a blade at this height scrapes over a rock that is lower than it. False beside the rock, and on one that is higher, which it meets from the side. */
  private top(item: Scenery, x: number, z: number, y: number, hit: { at: Vector3; out: Vector3 }) {
    const ground = this.land!.highAt(item);
    return this.land!.surface(item, FROM.set(x, Math.max(0.75, y + 0.1), z), WAY.set(0, -1, 0), hit.at, hit.out) && hit.at.y - ground > 0.2 && hit.out.y > 0.3;
  }
  /** The hole that a stab leaves: upright in wood, and along the way of the blade on a rock. Chips come out of wood, and a few sparks if it burns. A rock gives its sparks in `strike`. */
  private notch(s: Target, at: At, dir: number, weapon: WeaponName, es: readonly Element[], now: number) {
    const item = s.item!, points: { at: Vector3; out: Vector3 }[] = [], away = Math.hypot(s.x - at.x, s.z - at.z), to = Math.atan2(s.x - at.x, s.z - at.z), most = Math.asin(Math.min(0.95, wideOf(item) / Math.max(0.01, away))) * 0.6;
    // Whoever aims a little beside it still meets it.
    const way = to + Math.max(-most, Math.min(most, wrap(dir - to))), x = Math.sin(way), z = Math.cos(way), far = away - wideOf(item) * 0.45;
    for (const k of [1, 0.5, 0, -0.5, -1]) {
      const hit = { at: new Vector3(), out: new Vector3() }, along = far + k * HOLE.long;
      if (s.what === 'stone' && this.top(item, at.x + x * along, at.z + z * along, 0.65, hit)) points.push(hit);
      else if (s.what !== 'stone' && this.land!.surface(item, FROM.set(at.x, HOLE.high + k * HOLE.long, at.z), WAY.set(x, 0, z), hit.at, hit.out)) points.push(hit);
    }
    if (points.length < 2) return;
    this.mark(points, s.what, weapon, es, now, 30, HOLE.wide);
    const { x: px, y, z: pz } = points[points.length >> 1]!.at;
    if (s.what === 'wood') this.bits.throw('chip', 5, px, pz, way + Math.PI, 1.5, 2.6, CHIPS, y);
    if (s.what === 'wood' && es.includes('fire')) this.sparks.throw(px, y, pz, way + Math.PI, 3, 0.5, HOT, 0);
  }
  private mark(points: { at: Vector3; out: Vector3 }[], what: Matter, weapon: WeaponName, es: readonly Element[], now: number, takes: number, wider = 1) {
    const kin = kinOf(weapon), sharp = kin === 'thorn_sword' || kin === 'greatsword' || kin === 'edelweiss_spear' || weapon === 'harvest_sickle', char = Math.max(0, ...es.map(e => CHARS[e] ?? 0)), lights = es.find(e => CHARS[e] === 1) ?? es[0];
    const look: CutLook = { what: what === 'stone' ? 'stone' : 'wood', char, glow: lights ? GLOWS[lights] : null, wide: (kin === 'greatsword' ? 1.35 : 1) * (sharp ? 1 : 1.5) * wider, clear: sharp ? 0.95 : 0.5, much: share() };
    this.cuts.add(points, look, now, takes, TAKEN.marks * 1000);
  }

  /** One picture of someone's swing, from `was` to `ms` milliseconds into it. yaw: which way the blade points, seen from the way of the blow, for a cut from side to side. es: what the weapon is made of, which the plants show too. */
  swing(who: number, at: At, swing: Swing, was: number, ms: number, now: number, yaw: ((ms: number) => number) | null, es: readonly Element[] = []) {
    const { weapon, move, dir } = swing, own: Weapon = WEAPONS[weapon], { reach = own.reach, contact, ahead: before = own.ahead } = moveIn(weapon, move), far = reach * this.fight.bigOf(who), force = FORCE[kinOf(weapon)], /** The blade itself: what flies on from it lights its own way (pack/flying-slash.ts). */ blade = Math.min(far, own.reach * this.fight.bigOf(who));
    if (!force.hard) return;
    const done = this.doneOf(who, swing), { path } = done;
    // Bits come off all along while it drags.
    if (path && done.drag && ms < path.to) { const n = Math.floor((ms - path.from) / (DRAG.bits * (1 - done.drag.slow))); if (n > path.bits) { path.bits = n; const { at: { x, y, z } } = path.points[Math.min(path.points.length - 1, Math.floor((ms - path.from) / (path.to - path.from) * path.points.length))]!, back = Math.atan2(at.x - x, at.z - z); if (path.what === 'stone') this.sparks.throw(x, y, z, back + (Math.random() - 0.5) * 2, 2, 0.6, HOT, 0); else this.bits.throw('chip', 2, x, z, back, 1.1, 2, CHIPS, y); } }
    const lands = was < contact && ms >= contact;
    // Its fire shows from the start of the blow, also ahead of a stab and at both ends of a cut.
    if (es.length && ms > contact * 0.35 && ms < contact * 2.2) {
      const way = dir + (yaw?.(ms) ?? 0), tip = { x: at.x + Math.sin(way) * blade, z: at.z + Math.cos(way) * blade };
      this.near(es, at, way, blade);
      // A few bits of what it goes through fly off, glowing.
      if (ms > contact * 0.7) for (const { x, z } of this.land?.passed({ x: (at.x + tip.x) / 2, z: (at.z + tip.z) / 2 }, tip, 0.4) ?? []) if (done.torn < TORN && Math.random() < 0.05) { done.torn++; this.bits.throw('leaf', 1, x, z, way, 1.2, 2, [LIGHT[es[done.torn % es.length]!].color.getHex(LINEAR)], 0.8); }
    }
    if (lands) this.meets(at, dir, blade, before ? Math.max(before, HEAD * this.fight.bigOf(who)) : HAND + (blade - HAND) * STRIKES, es, yaw !== null, this.splashOf(weapon, move, far, before, yaw !== null, this.fight.bigOf(who)));
    if (yaw) {
      const from = dir + yaw(was), to = dir + yaw(ms), turn = Math.sign(to - from);
      if (turn) { this.sweep(at, from, to, far, force.wind); this.kindle(es, at, from, to, blade); if (!es.length && ms > contact * 0.6) this.mows(done, at, from, to, turn, blade); }
      if (turn) for (const s of this.around(at, far)) {
        const way = Math.atan2(s.x - at.x, s.z - at.z);
        if (done.struck.has(s.id) || !(done.cut.has(s.id) || passed(way, from, to))) continue;
        done.struck.add(s.id);
        this.strike(who, s, at, way + turn * 0.9, weapon, force.hard, now, es);
        if (s.what === 'wood') done.hard = true;
      }
    } else if (lands) {
      const ahead = weapon === 'fists' ? 0 : before ?? far * 0.6, x = at.x + Math.sin(dir) * ahead, z = at.z + Math.cos(dir) * ahead;
      if (weapon === 'fists') this.jab(at, dir, far + force.wind);
      else this.ring(x, z, (before ? far : far * 0.75) + force.wind, before ? 1.25 : 1, now, es);
      // A fist strikes only what is right ahead, and only one thing. The heavy ones strike all that their ring starts on.
      const near = weapon === 'fists' ? this.around(at, far).filter(s => Math.abs(wrap(Math.atan2(s.x - at.x, s.z - at.z) - dir)) < 0.75).sort((a, b) => gapTo(a, at) - gapTo(b, at)).slice(0, 1) : this.around({ x, z }, before ? far : 0.8);
      const from = weapon === 'fists' ? at : { x: at.x + Math.sin(dir) * ahead * 0.5, z: at.z + Math.cos(dir) * ahead * 0.5 };
      for (const s of near) { this.strike(who, s, from, Math.atan2(s.x - from.x, s.z - from.z), weapon, force.hard * (before || weapon === 'fists' ? 1 : SMASH), now, es); if (s.what === 'wood') done.hard = true; }
    }
    // What comes straight down stops in wood for a moment, but not with an enemy near, or every fight beside a tree would stutter. A cut or a stab drags in it instead, see `drag`.
    if (lands && done.hard && !yaw && !done.stab && !done.drag && !this.fighting(at) && who === this.game.you) this.fight.halt(force.halt);
  }

  /** A cut from side to side takes a few blades and leaves along where its tip goes over them, all along its way. */
  private mows(done: { mown: number }, at: At, from: number, to: number, turn: number, blade: number) {
    done.mown += Math.abs(to - from) * SWEPT;
    for (; done.mown >= 1; done.mown--) { const way = from + (to - from) * Math.random(), far = HAND + (blade - HAND) * (0.6 + 0.4 * Math.random()); this.land?.mow(at.x + Math.sin(way) * far, at.z + Math.cos(way) * far, 1 + Number(Math.random() < 0.5), way + turn * 1.1, 0.5, 2.8, 0.3); }
  }

  /** The moment a blow lands: it strikes the water, or takes a few bits of the plants along, and flapkins fly off. mid: how far ahead the weight of the weapon comes down, such as the head of a hammer. */
  private meets(at: At, dir: number, far: number, mid: number, es: readonly Element[], sweeps: boolean, wet: Wet) {
    const { land } = this, x = at.x + Math.sin(dir) * mid, z = at.z + Math.cos(dir) * mid;
    if (!land) return;
    const burns = es.includes('fire');
    land.startle(x, z, far + 1); land.waft(x, z, far + 1.5, burns);
    if (burns) this.steams(x, z, land.groundAt(x, z) === 'water');
    if (this.water(x, z, 0.55, dir, wet)) return;
    // An element tears off its own, which glow.
    if (es.length) return;
    if (!sweeps) land.mow(x, z, CUT, dir, 1.1, 2.6, 0.5);
  }

  /** Water here, a pond or a puddle, answers with one splash at this place (features/splash.ts), and with rings that run out as far as the blow reaches. A blow that comes down in several ways at once makes them only once. */
  private water(x: number, z: number, big: number, dir: number, s: Wet) {
    const { wet } = this, now = performance.now(), same = now - wet.at < ONE_BLOW && wet.quiet === isQuiet() && Math.hypot(x - wet.x, z - wet.z) < 3;
    if (same) return true;
    if (!(MORE.pools > 0 && (pools.strike?.(x, z, big) ?? false))) { if (!this.land?.splash(x, z, s.rings)) return false; this.splashes.throw({ x, z, dir, ...s }); }
    this.wet = { x, z, at: now, quiet: isQuiet() };
    return true;
  }
  /** The splash of each weapon: what comes down heavily throws up a crown as wide as it hits, a stab or a long blade one that is narrow and long, and a cut a low sheet of water ahead of it. */
  private splashOf(weapon: WeaponName, move: number, far: number, before: number | undefined, sweeps: boolean, big: number): Wet {
    const { line } = moveIn(weapon, move), { hard } = FORCE[kinOf(weapon)], tall = 0.5 * Math.sqrt(hard) * big;
    if (sweeps) return { long: far * 0.3, wide: far * 0.5, tall: tall * 0.75, ahead: 1, jet: 0, rings: far * 0.7 };
    if (weapon === 'fists') return { long: 0.28, wide: 0.28, tall: 0.22, ahead: 0, jet: 0, rings: 0.6 };
    if (line) return { long: far * 0.42, wide: Math.max(0.3, line * big), tall: tall * 1.1, ahead: 0, jet: 0, rings: far * 0.6 };
    // The head comes down a little further ahead than the middle of what it hits.
    const wide = far - Math.max(0, HEAD - (before ?? HEAD)) * big * 0.5;
    return { long: wide, wide, tall: tall * 1.35, ahead: 0, jet: before !== undefined ? tall * 2 : 0, rings: weapon === 'bellringer' && move === WEAPONS.bellringer.moves.length - 1 ? TOLL.far * big : far * 1.15 };
  }
  private wet = { x: 0, z: 0, at: -1e9, quiet: false };
  /** Fire meets water: on a pond or the sea, or in the rain. */
  private steams(x: number, z: number, onWater: boolean) {
    const much = MORE.steam * (onWater ? 5 : SKY.uRain.value > 0.3 ? 3 : 0);
    if (much) this.bits.fling(STEAM, Math.round(much), x, z, 0, Math.PI, 0.5, PALE_STEAM, 0.35, 0.35);
  }

  /** An arrow leaves the bow, and takes the air along. hard: 1 for a quick shot. */
  loosed(at: At, dir: number, hard: number) { this.jab(at, dir, 1.6 + hard); }
  /** An arrow came down here. Whatever it stuck in answers as to a light blow. */
  arrow(who: number, at: At, dir: number, now: number) {
    const met = this.around(at, 0.3).sort((a, b) => gapTo(a, at) - gapTo(b, at))[0];
    if (met) this.strike(who, met, { x: at.x - Math.sin(dir), z: at.z - Math.cos(dir) }, dir, 'willow_bow', 0.6, now);
  }
  private fighting({ x, z }: At) { return this.fight.nearest(x, z, 3.5) !== null; }

  /** A ring of wind that runs out over the plants, from something heavy that came down. */
  ring(x: number, z: number, far: number, power: number, now: number, es: readonly Element[] = []) {
    const { land } = this;
    land?.startle(x, z, far + 1.5); land?.waft(x, z, far + 2, es.includes('fire'));
    const wide = far * 0.55, wet = this.water(x, z, 0.9, 0, { long: wide, wide, tall: 0.42 * Math.sqrt(far) * Math.min(1.4, power), ahead: 0, jet: power >= HEAVY ? 0.8 : 0, rings: far * 0.8 });
    if (power >= HEAVY && !wet) land?.flatten(x, z, far * FLAT * small());
    this.rings.push({ x, z, at: now, far, power, es, was: 0, bushes: this.around({ x, z }, far).filter(s => s.what !== 'stone'), quiet: isQuiet() });
  }

  /** Someone dashes, from this moment on. */
  dashed(who: number, at: number) { this.dashes.set(who, { at, was: null, struck: new Set(), lost: 0 }); }

  /** The wind of a dash between two pictures: along with the body, and aside. What it passes sways, and only that. */
  private wake(was: At, to: At, run: { struck: Set<string>; lost: number }) {
    const dx = to.x - was.x, dz = to.z - was.z, long = Math.hypot(dx, dz);
    // Further than any dash goes in one picture: they were put somewhere else.
    if (long < 1e-3 || long > 2) return;
    const { struck } = run, x = dx / long, z = dz / long, { wind, wide, near, hard, petals, blades, most } = DASHES, middle = { x: (was.x + to.x) / 2, z: (was.z + to.z) / 2 }, way = Math.atan2(x, z);
    this.gust(middle.x, middle.z, long / 2 + wide, (gx, gz) => {
      const ahead = gx * x + gz * z, aside = gx * z - gz * x, k = GUST * wind * clamp((1 - Math.abs(aside) / wide) * 1.8);
      // Each spot feels it once, as they come past.
      return k > 0 && ahead > -long / 2 && ahead <= long / 2 ? [(x * 0.8 + z * Math.sign(aside) * 0.5) * k, (z * 0.8 - x * Math.sign(aside) * 0.5) * k] : null;
    });
    for (const { x: px, z: pz, petal, leaf } of this.land?.passed(was, to, 0.6) ?? []) if (run.lost < most && Math.random() < (petal === null ? blades : petals)) {
      run.lost++;
      this.land!.clippings.cut({ x: px, z: pz, leaf: petal ?? leaf }, way, 0.7, 2.4, 0.3, petal !== null ? 'petal' : run.lost % 2 ? 'blade' : 'leaf');
    }
    for (const s of this.around(middle, long / 2 + near)) {
      const t = clamp(((s.x - was.x) * dx + (s.z - was.z) * dz) / long ** 2), by = { x: was.x + dx * t, z: was.z + dz * t };
      if (struck.has(s.id) || s.what === 'stone' || gapTo(s, by) > near) continue;
      struck.add(s.id);
      this.shake(s, way, hard);
      const kind = s.item?.kind, green = greenOf(s);
      if (s.what === 'leaves') this.bits.throw('leaf', 5, s.x, s.z, way, 1, 2.2, green, 0.6 * s.size, 0.35);
      else if (s.what === 'mushroom') this.bits.throw('spore', 5, s.x + 0.5 * s.size, s.z + 0.55 * s.size, way, 1.4, 1.2, SPORES, 0.95 * s.size, 0.5 * s.size);
      else if (kind === 'pine') this.bits.throw('wool', 4, s.x + 0.45, s.z + 0.5, 0, Math.PI, 0.9, SNOW, 1.5, 0.7);
      else if (s.item) this.bits.throw('leaf', 3, s.x + 1.2 * s.size, s.z + 1.35 * s.size, 0, Math.PI, 0.8, green, 2.2 * s.size, 1.3 * s.size);
      else if (s.thing?.state.crop) this.bits.throw('leaf', 3, s.x, s.z, way, 1.2, 1.8, FRESH, 0.8, 0.3);
    }
  }

  /** Enemies that fly back from a blow, or leap by themselves, take the plants along on their way. */
  private flings(now: number) {
    if (!MORE.plows) { this.flung.clear(); return; }
    let some = 0;
    for (const { id, x, z, hitAt, hitBy, state } of this.fight.imps.values()) {
      const run = this.flung.get(id), hit = now - hitAt < FLUNG.ms;
      if (!run) { if (state !== 'dead' || hit) this.flung.set(id, { at: now, was: { x, z }, struck: new Set(), lost: DASHES.most - 3 }); continue; }
      const seconds = (now - run.at) / 1000, fast = Math.hypot(x - run.was.x, z - run.was.z) / Math.max(seconds, 0.004);
      if (fast > (hit ? FLUNG.fast : FLUNG.leaps)) { if (some++ < FLUNG.most) { actor(hit ? hitBy : null); this.wake(run.was, { x, z }, run); actor(null); } }
      else if (run.struck.size || run.lost > DASHES.most - 3) { run.struck.clear(); run.lost = DASHES.most - 3; }
      run.at = now; run.was.x = x; run.was.z = z;
    }
    if (this.flung.size > this.fight.imps.size) for (const id of this.flung.keys()) if (!this.fight.imps.has(id)) this.flung.delete(id);
  }

  /** Enemies that burn light up the plants they run through, and one that is defeated parts them once. */
  private foes(now: number) {
    const { ails, made } = elementsOf(this.game), { imps } = this.fight, glows = PASSES.foes > 0 && ails.size > 0 && Math.abs(now - this.lit) >= EMBERS.every;
    let burning = 0;
    if (glows) this.lit = now;
    for (const { id, x, z, state, hitBy, yoursAt } of imps.values()) {
      if (state !== 'dead') {
        if (glows && burning < EMBERS.most && (ails.get(id)?.burnt ?? 0) > now) { burning++; hush(onEnemy(yoursAt, now) < 1); this.lights(['fire'], x, z, EMBERS.far, (_dx, _dz, away) => PASSES.foes * EMBERS.heat * (1 - away / EMBERS.far) ** 0.6, false); actor(null); }
      } else if (!this.beaten.has(id)) {
        this.beaten.add(id);
        // The more fall at about the same time, the less each of them does.
        this.fell = this.fell.filter(at => now - at < PARTS.together);
        const others = this.fell.push(now) - 1;
        if (PASSES.falls > 0 && others < PARTS.most) { actor(hitBy); this.ring(x, z, PARTS.far, PARTS.power * PASSES.falls / (1 + others), now, made.get(hitBy ?? -1) ?? []); actor(null); }
      }
    }
    for (const id of this.beaten) if (!imps.has(id)) this.beaten.delete(id);
  }

  /** Nobody's blade has moved yet in this picture. */
  still() { for (const own of this.lags.values()) own.step = 0; }
  /** Keeps how far a blade is behind for whatever is drawn on it. */
  lagged(who: number, lag: number) { const own = this.lags.get(who); if (own) { own.step = lag - own.lag; own.lag = lag; } else if (lag) this.lags.set(who, { lag, step: lag }); }

  frame(now: number) {
    this.foes(now);
    for (const [who, run] of this.dashes) {
      const at = this.game.people.get(who)?.shown;
      if (!at || now > run.at + LASTS + 50) { this.dashes.delete(who); continue; }
      if (now < run.at) continue;
      if (run.was) { actor(who); this.wake(run.was, at, run); actor(null); }
      run.was = { x: at.x, z: at.z };
    }
    this.flings(now); this.foes(now);
    for (const who of this.done.keys()) if (!this.fight.swings.has(who)) this.done.delete(who);
    this.rings = this.rings.filter(r => r.was < r.far);
    for (const r of this.rings) {
      const q = clamp((now - r.at) / RING), to = r.far * (1 - (1 - q) ** 2), { was } = r, power = r.power * GUST;
      if (to <= was) continue;
      r.was = q >= 1 ? r.far : to; hush(r.quiet);
      this.gust(r.x, r.z, to, (dx, dz, away) => { if (away < was) return null; const k = power * (1 - away / r.far) ** 0.7 / Math.max(away, 0.15); return [dx * k, dz * k]; });
      if (r.es.length) this.lights(r.es, r.x, r.z, to, (_dx, _dz, away) => (away < was ? 0 : clamp(1.1 - away / (r.far * 0.8))));
      for (const s of r.bushes) { const away = Math.hypot(s.x - r.x, s.z - r.z); if (away >= was && away < to) this.shake(s, Math.atan2(s.x - r.x, s.z - r.z), 0.35 * r.power); }
    }
    actor(null);
  }

  /** Wind in the plants, and the light of elements in them: less of both from what others do (client/others.ts). */
  private gust(x: number, z: number, far: number, push: (dx: number, dz: number, away: number) => [number, number] | null) {
    const k = share();
    this.land?.gust(x, z, far, k === 1 ? push : (dx, dz, away) => { const by = push(dx, dz, away); return by && [by[0] * k, by[1] * k]; });
  }
  private lights(es: readonly Element[], x: number, z: number, far: number, much: (dx: number, dz: number, away: number) => number, scorches = true) {
    const k = share();
    this.land?.kindle(es, x, z, far, k === 1 ? much : (dx, dz, away) => much(dx, dz, away) * k, scorches);
  }

  /** The wind behind a blade: along with it, and a little outward. */
  private sweep(at: At, from: number, to: number, far: number, wind: number) {
    const turn = Math.sign(to - from), edge = far + wind;
    this.gust(at.x, at.z, edge, (dx, dz, away) => {
      if (!passed(Math.atan2(dx, dz), from, to)) return null;
      const k = GUST * clamp(away / 0.5) * clamp((edge - away) / wind) / Math.max(away, 0.1);
      return [(dz * turn * 0.75 + dx * 0.55) * k, (-dx * turn * 0.75 + dz * 0.55) * k];
    });
  }
  /** The plants right beside a blade that is made of an element: only enough light to let it be seen. */
  private near(es: readonly Element[], at: At, way: number, far: number) {
    const x = Math.sin(way), z = Math.cos(way), long = far + 0.5;
    this.lights(es, at.x, at.z, long + 0.6, (dx, dz) => { const ahead = dx * x + dz * z, gap = Math.hypot(dx - x * Math.max(0, Math.min(long, ahead)), dz - z * Math.max(0, Math.min(long, ahead))); return 0.24 * clamp((1.1 - gap) / 0.6); });
  }
  /** The same way of a blade that is made of an element: the plants that it goes through light up, most where its edge passes. */
  private kindle(es: readonly Element[], at: At, from: number, to: number, far: number) {
    const edge = far + KINDLE.around;
    if (es.length) this.lights(es, at.x, at.z, edge, (dx, dz, away) => (passed(Math.atan2(dx, dz), from, to) ? clamp((away - 0.25) / 0.5) * clamp((edge - away) / Math.max(0.1, KINDLE.around)) : 0));
  }
  /** The puff of air ahead of a fist. */
  private jab(at: At, dir: number, far: number) {
    const x = Math.sin(dir), z = Math.cos(dir);
    this.gust(at.x, at.z, far, (dx, dz) => {
      const ahead = dx * x + dz * z, aside = dx * z - dz * x, k = GUST * 0.75 * clamp(1 - Math.abs(aside) / 0.5) * clamp(ahead / 0.3) * clamp((far - ahead) / 0.6);
      return k > 0 ? [(x + z * aside * 0.8) * k, (z - x * aside * 0.8) * k] : null;
    });
  }

  /** What stands within this far of a place, counted from its edge. */
  private around(at: At, far: number): Target[] {
    const found: Target[] = [], add = (item: Scenery) => found.push({ id: `land ${item.id}`, x: item.x, z: item.z, radius: item.radius, what: madeOf(item)!, size: item.size, item }), most = Math.ceil(far + 1), tx = Math.floor(at.x), tz = Math.floor(at.z);
    for (let z = tz - most; z <= tz + most; z++) for (let x = tx - most; x <= tx + most; x++) for (const s of this.game.land.standing(x, z)) if (madeOf(s) && gapTo(s, at) < far) add(s);
    for (const thing of this.game.land.things.values()) {
      if (Math.abs(thing.x - at.x) > most || Math.abs(thing.z - at.z) > most) continue;
      const what = matterOf(thing), spot = { ...nearestOn(thing, at), radius: solidRadius(thing) };
      if (what && gapTo(spot, at) < far) found.push({ ...spot, id: `thing ${thing.id}`, what, size: 1, thing });
    }
    // The firs of the mountain are only in its drawing.
    for (const fir of this.land?.firsNear(at.x, at.z, far) ?? []) add(fir);
    return found;
  }

  /** A blow lands on something that stands here. way: where it is pushed. */
  private strike(who: number, s: Target, from: At, way: number, weapon: WeaponName, hard: number, now: number, es: readonly Element[] = []) {
    const { what, item, thing } = s, kind = item?.kind, { bits } = this, blade = kinOf(weapon) === 'thorn_sword' || kinOf(weapon) === 'greatsword' || weapon === 'harvest_sickle', to = Math.atan2(s.x - from.x, s.z - from.z), back = to + Math.PI;
    // Where the blow meets it: at its edge, on your side.
    const x = s.x - Math.sin(to) * s.radius, z = s.z - Math.cos(to) * s.radius, more = (n: number) => Math.max(1, Math.round(n * hard));
    this.shake(s, way, hard);
    this.fight.note({ t: 'struck', by: who, what, x: s.x, z: s.z, weapon });
    if (who === this.game.you && what === 'wood' && kinOf(weapon) !== 'willow_bow' && !this.fighting(from)) this.jolt(back, 0.05 + 0.04 * hard, now);
    const green = greenOf(s);
    switch (what) {
      case 'wood': {
        const chips = kind === 'hollowtree' ? DARK_CHIPS : CHIPS;
        if (blade) bits.throw('chip', more(6), x, z, back + wrap(way - to) * 0.8, 0.7, 3.2, chips); else bits.throw('chip', more(4), x, z, back, 1.1, 2.4, chips);
        bits.throw('dust', more(2), x, z, back, 1, 1.4, DUST, 0.5);
        // Something built has no crown, but what grows in a planter does.
        if (thing) { if (thing.state.crop) bits.throw('leaf', more(5), s.x, s.z, way, 1.2, 2, FRESH, 0.8, 0.3); break; }
        // A fir shakes off its snow.
        if (kind === 'pine') { bits.throw('wool', more(10), s.x + 0.45, s.z + 0.5, 0, Math.PI, 0.9, SNOW, 1.5, 0.7); break; }
        // From the edge of its crown on the viewer's side, because the rest of it hides those further in.
        this.leaves(es, more(9), s.x + 1.2 * s.size, s.z + 1.35 * s.size, 0, Math.PI, 0.8, green, 2.2 * s.size, 1.3 * s.size, way);
        break;
      }
      case 'leaves': this.leaves(es, more(blade ? 13 : 8), x, z, way, blade ? 0.8 : 1.4, blade ? 3.8 : 2.2, green, 0.75 * s.size, 0.35); break;
      case 'stone':
        // Hot sparks fly on along the way of the blade, or back at you from a blow straight down.
        if (weapon !== 'fists') this.sparks.throw(x, 0.5, z, back - wrap(way - to) * 1.3, Math.min(7, more(5)), 0.7, HOT, 2);
        bits.throw('chip', more(2), x, z, back, 1, 2.2, GRIT, 0.4); bits.throw('dust', more(2), x, z, back, 1.2, 1.5, DUST, 0.3);
        break;
      case 'mushroom': bits.throw('spore', more(14), s.x + 0.5 * s.size, s.z + 0.55 * s.size, way, 1.6, 1.4, SPORES, 0.95 * s.size, 0.55 * s.size); break;
    }
  }
  /** Leaves fly off, and take on what the weapon is made of. blown: the way of the blow, which Wind takes them along. */
  private leaves(es: readonly Element[], many: number, x: number, z: number, dir: number, spread: number, speed: number, green: readonly number[], y: number, wide: number, blown = dir) {
    if (!es.length || TAKEN.leaves < 0.5) { this.bits.throw('leaf', many, x, z, dir, spread, speed, green, y, wide); return; }
    es.forEach((e, i) => {
      const { piece, fast = 1, turns } = LEAVES[e], n = Math.floor((many + i) / es.length);
      this.bits.fling({ ...PIECES.leaf, ...piece }, n, x, z, fast > 1 ? blown : dir, fast > 1 ? 0.8 : spread, speed * fast, green, y, wide, turns);
    });
  }
  private shake(target: Target, way: number, hard: number) {
    const { item, thing } = target;
    this.drips(target, hard);
    hard *= small();
    if (item) this.land?.strike(item, way, hard);
    if (thing) rattleOf(this.game).strike(thing.id, way, hard);
  }
  /** On a wet day the water in a crown, or on what people built, comes down. */
  private drips({ id, x, z, size, what, item, thing }: Target, hard: number) {
    if (SKY.uWet.value < 0.35 || !MORE.drips || hard < 0.2 || what === 'stone' || item?.kind === 'pine') return;
    const now = performance.now();
    if (now - (this.shed.get(id) ?? -GATHERS) < GATHERS) return;
    if (this.shed.size > 60) this.shed.clear();
    this.shed.set(id, now);
    const tree = what === 'wood' && !thing, n = Math.round((tree ? 26 : 9) * MORE.drips * Math.min(1.3, 0.5 + hard * 0.6));
    if (tree) this.bits.fling(FALLS, n, x + 0.9 * size, z + 0.9 * size, 0, Math.PI, 0.35, RAINDROPS, 2 * size, 1.35 * size);
    else this.bits.throw('drop', n, x, z, 0, Math.PI, 1.3, RAINDROPS, (thing ? 0.9 : 0.75) * size, 0.45 * size);
  }
}

const wideOf = (s: Scenery) => (s.kind === 'oak' ? 0.42 * s.size : s.radius);
const TIP = new Vector3(), INNER = new Vector3(), FROM = new Vector3(), WAY = new Vector3();
const GLOWS = Object.fromEntries(Object.entries({ fire: 0xff8a2e, lightning: 0x9fdcff, frost: 0xb9ecff, wind: 0xbfe8d6, shadow: 0x9a5fe0, radiance: 0xffdf80, life: 0x9cf06a }).map(([e, c]) => [e, new Color(c)])) as Record<Element, Color>;
/** Without the points that lie on top of each other, and pulled even, so that the folds of the bark don't make it jagged. */
function thinned(points: { at: Vector3; out: Vector3 }[]) {
  const far: typeof points = []; for (const p of points) if (!far.length || far[far.length - 1]!.at.distanceTo(p.at) > 0.04) far.push(p);
  return far.map((p, i) => { const a = far[i - 1], b = far[i + 1]; return a && b ? { at: p.at, out: p.out.clone().multiplyScalar(2).add(a.out).add(b.out).normalize() } : p; });
}
/** The colors of the leaves that come off it. */
const greenOf = ({ item }: Target) => (item?.kind === 'hollowtree' ? [...hollow.pink.slice(0, 3), ...hollow.violet.slice(0, 2)] : item?.kind === 'bush' && item.look !== undefined ? hollow.bushes[item.look % hollow.bushes.length]!.slice(0, 3) : FRESH);
const gapTo = (s: At & { radius: number }, at: At) => Math.hypot(s.x - at.x, s.z - at.z) - s.radius;
/** Whether something that turned from one angle to another went past this one. */
function passed(way: number, from: number, to: number) {
  const turn = Math.sign(to - from), full = Math.PI * 2, gone = (((way - from) * turn) % full + full) % full;
  return gone < Math.abs(to - from);
}

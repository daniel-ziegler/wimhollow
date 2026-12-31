// What a swing does to the land around it: the air it moves bends grass and flowers, trees shudder and lose leaves, bushes toss, stone gives sparks.
// Every browser works it out by itself from the swings it draws anyway, so nothing of this is sent or saved, and the rules know nothing about it.
import { kinOf, moveIn, WEAPONS, type Kin, type Weapon, type WeaponName } from '../../../rules/features/combat';
import { wrap } from '../../../rules/features/imps';
import { GRANDS, type AreaId } from '../../../rules/areas-map';
import type { Scenery, SceneryKind } from '../../../rules/map';
import { nearestOn, solidRadius, type LandmarkLook, type Thing, type ThingKind } from '../../../rules/things';
import type { Fight, Matter, Swing } from '../../fight';
import type { Game } from '../../game';
import { elementsOf } from '../../elements';
import type { Element } from '../../pack/look';
import type { ForestView } from '../forest/forest';
import { LinearSRGBColorSpace as LINEAR } from 'three';
import { PASSES } from '../forest/answers';
import { KINDLE, LIGHT } from '../forest/kindle';
import { STYLE } from '../forest/style';
import { PIECES } from '../../makings/matter';
import { COLORS } from '../palette';
import { pools } from '../puddles';
import { rattleOf } from '../rattle';
import { SKY } from '../sky';
import type { Bits } from './bits';
import { type BlowSparks, HOT } from './blow-sparks';
import { LASTS } from './dash';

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
const DUST = [0xe6d9ba], FRESH = [0xcfe07c, ...leaves.slice(0, 2)], CHIPS = [woods[3], woods[2], 0xf0d2a0], DARK_CHIPS = [0xd9a9a0, 0xa67bb6, 0x7f5a99], GRIT = [stones[2], stones[3], stones[1]], SNOW = [0xffffff, 0xe4ecf8], SPORES = [pinks[3], plums[3], 0xfff3c0];

/** How hard each weapon strikes what stands around, how wide its wind is beyond its reach, in tiles, and how long your own swing halts in wood, in milliseconds. */
const FORCE: Record<Kin, { hard: number; wind: number; halt: number }> = {
  fists: { hard: 0.55, wind: 0.5, halt: 35 }, thorn_sword: { hard: 1, wind: 0.75, halt: 45 }, greatsword: { hard: 1.5, wind: 1.1, halt: 60 }, harvest_sickle: { hard: 0.8, wind: 0.75, halt: 35 }, acorn_maul: { hard: 1.9, wind: 1.3, halt: 80 }, bloom_staff: { hard: 0, wind: 0, halt: 0 }, willow_bow: { hard: 0, wind: 0, halt: 0 }, edelweiss_spear: { hard: 0.7, wind: 0.5, halt: 40 }, acorn_shield: { hard: 1, wind: 0.7, halt: 45 },
};
const SMASH = 1.6; // how much harder the sword's last cut strikes
/** How fast a full gust bends stems, in the units of `Tread`. They come to about a fourteenth of it. */
const GUST = 14;
/** The wind of a dash, milder than a blade's: how strong next to a full gust, how far to each side, and how near something has to be to sway, both in tiles. hard: next to a cut of the sword.
 * petals and blades: the share of flowers and of grass that lose one, and the most of both in one dash. */
const DASHES = { wind: 0.9, wide: 1.35, near: 0.6, hard: 0.4, petals: 0.35, blades: 0.05, most: 12 };
/** How long a ring of wind runs, in milliseconds. */
const RING = 260;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** From this power on a ring comes from something heavy, which leaves the grass flat behind, over this share of its reach. */
const HEAVY = 1.1, FLAT = 0.5;
/** The most bits of plants that a blow without an element takes along. */
const CUT = 3;
/** What flies up where a blade goes through water. */
const WATER = [0xe2f6e8, 0xb9e4dc, 0x70c0ac];
/** Steam: pale puffs that rise slowly, few of them: this many on water, and in the rain. */
const STEAM = { ...PIECES.dust, up: [0.9, 1.5], life: [0.55, 0.95], size: [0.1, 0.19], drag: 1.6 } as const, PALE_STEAM = [0xf4f8f8, 0xdfeaec], STEAMS = { water: 5, rain: 3 };
/** What hangs in wet leaves and on wet wood falls once, and needs this long to gather again, in milliseconds. many: drops from a tree, and from anything smaller. */
const GATHERS = 2600, RAINDROPS = [0xe4f3f6, 0xb5d8e2], FALLS = { ...PIECES.drop, up: [-0.2, 0.7], life: [0.5, 0.75], size: [0.045, 0.075], shape: [0.7, 1.9, 0.7] } as const, DRIPS = { tree: 26, small: 9 };
/** The most bits of plants that one blow with an element tears off. */
const TORN = 3;

/** The light of enemies that burn, in the plants around them: how far, in tiles, how strong, how often, in milliseconds, and for how many at once. It scorches nothing, or a whole field would turn brown. */
const EMBERS = { far: 1.25, heat: 0.9, every: 50, most: 8 };
/** The wind of an enemy that is defeated. */
const PARTS = { far: 1.9, power: 0.8, most: 3 };

interface At { x: number; z: number }
interface Ring extends At { at: number; far: number; power: number; es: readonly Element[]; was: number; bushes: Target[] }
/** Something that a blow can meet: part of the land, or a thing that people built or planted. For a wall, x and z are the point of it that is nearest. */
interface Target extends At { id: string; radius: number; what: Matter; size: number; item?: Scenery; thing?: Thing }

export class Stir {
  land: ForestView | null = null;
  private rings: Ring[] = [];
  /** What each person's swing has struck already. */
  private readonly done = new Map<number, { swing: Swing; struck: Set<string>; hard: boolean; /** How many bits of plants it tore off. */ torn: number }>();

  /** Who is dashing: since when, where they were a picture ago, and what they brushed past already. */
  private readonly dashes = new Map<number, { at: number; was: At | null; struck: Set<string>; lost: number }>();

  /** Enemies whose defeat the plants have felt, and when those that burn last lit them. */
  private readonly beaten = new Set<number>();
  private lit = 0;

  /** When the water in something last fell. */
  private readonly shed = new Map<string, number>();

  constructor(private readonly game: Game, private readonly fight: Fight, private readonly bits: Bits, private readonly sparks: BlowSparks, private readonly jolt: (dir: number, tiles: number, now: number) => void) {}

  /** One picture of someone's swing, from `was` to `ms` milliseconds into it. yaw: which way the blade points, seen from the way of the blow, for a cut from side to side. es: what the weapon is made of, which the plants show too. */
  swing(who: number, at: At, swing: Swing, was: number, ms: number, now: number, yaw: ((ms: number) => number) | null, es: readonly Element[] = []) {
    const { weapon, move, dir } = swing, own: Weapon = WEAPONS[weapon], { reach = own.reach, contact, ahead: before = own.ahead } = moveIn(weapon, move), far = reach * this.fight.bigOf(who), force = FORCE[kinOf(weapon)], /** The blade itself: what flies on from it lights its own way (pack/flying-slash.ts). */ blade = Math.min(far, own.reach * this.fight.bigOf(who));
    if (!force.hard) return;
    let done = this.done.get(who);
    if (done?.swing !== swing) this.done.set(who, done = { swing, struck: new Set(), hard: false, torn: 0 });
    const lands = was < contact && ms >= contact;
    // Its fire shows from the start of the blow, also ahead of a stab and at both ends of a cut.
    if (es.length && ms > contact * 0.35 && ms < contact * 2.2) {
      const way = dir + (yaw?.(ms) ?? 0), tip = { x: at.x + Math.sin(way) * blade, z: at.z + Math.cos(way) * blade };
      this.near(es, at, way, blade);
      // A few bits of what it goes through fly off, glowing.
      if (ms > contact * 0.7) for (const { x, z } of this.land?.passed({ x: (at.x + tip.x) / 2, z: (at.z + tip.z) / 2 }, tip, 0.4) ?? []) if (done.torn < TORN && Math.random() < 0.05) { done.torn++; this.bits.throw('leaf', 1, x, z, way, 1.2, 2, [LIGHT[es[done.torn % es.length]!].color.getHex(LINEAR)], 0.8); }
    }
    if (lands) this.meets(at, dir, blade, es);
    if (yaw) {
      const from = dir + yaw(was), to = dir + yaw(ms), turn = Math.sign(to - from);
      if (turn) { this.sweep(at, from, to, far, force.wind); this.kindle(es, at, from, to, blade); }
      if (turn) for (const s of this.around(at, far)) {
        const way = Math.atan2(s.x - at.x, s.z - at.z);
        if (done.struck.has(s.id) || !passed(way, from, to)) continue;
        done.struck.add(s.id);
        this.strike(who, s, at, way + turn * 0.9, weapon, force.hard, now);
        if (s.what === 'wood') done.hard = true;
      }
    } else if (lands) {
      const ahead = weapon === 'fists' ? 0 : before ?? far * 0.6, x = at.x + Math.sin(dir) * ahead, z = at.z + Math.cos(dir) * ahead;
      if (weapon === 'fists') this.jab(at, dir, far + force.wind);
      else this.ring(x, z, (before ? far : far * 0.75) + force.wind, before ? 1.25 : 1, now, es);
      // A fist strikes only what is right ahead, and only one thing. The heavy ones strike all that their ring starts on.
      const near = weapon === 'fists' ? this.around(at, far).filter(s => Math.abs(wrap(Math.atan2(s.x - at.x, s.z - at.z) - dir)) < 0.75).sort((a, b) => gapTo(a, at) - gapTo(b, at)).slice(0, 1) : this.around({ x, z }, before ? far : 0.8);
      const from = weapon === 'fists' ? at : { x: at.x + Math.sin(dir) * ahead * 0.5, z: at.z + Math.cos(dir) * ahead * 0.5 };
      for (const s of near) { this.strike(who, s, from, Math.atan2(s.x - from.x, s.z - from.z), weapon, force.hard * (before || weapon === 'fists' ? 1 : SMASH), now); if (s.what === 'wood') done.hard = true; }
    }
    // Wood holds the blade for a moment, but not with an enemy near, or every fight beside a tree would stutter. Stone never does: the blade glances off it and swings on.
    if (lands && done.hard && !this.fighting(at) && who === this.game.you) this.fight.halt(force.halt);
  }

  /** The moment a blow lands: it strikes the water, or takes a few bits of the plants along, and flapkins fly off. */
  private meets(at: At, dir: number, far: number, es: readonly Element[]) {
    const { land } = this, x = at.x + Math.sin(dir) * far * 0.8, z = at.z + Math.cos(dir) * far * 0.8;
    if (!land) return;
    land.startle(x, z, far + 1);
    if (es.includes('fire')) this.steams(x, z, land.groundAt(x, z) === 'water');
    if (this.pool(x, z, 0.55)) return;
    if (land.splash(x, z)) { this.bits.throw('drop', 5, x, z, dir, 0.9, 2.6, WATER, 0.05, 0.3); return; }
    // An element tears off its own, which glow.
    if (es.length) return;
    const met = [...land.passed(at, { x: at.x + Math.sin(dir) * far, z: at.z + Math.cos(dir) * far }, 0.6)];
    for (let n = Math.min(met.length, CUT); n > 0; n--) { const { x: px, z: pz, petal } = met[Math.floor(Math.random() * met.length)]!; this.bits.throw('leaf', 1, px, pz, dir, 1.1, 2.6, petal === null ? FRESH : [petal], 0.5); }
  }

  /** A puddle here splashes. */
  private pool(x: number, z: number, big: number) { return pools.strike?.(x, z, big) ?? false; }
  /** Fire meets water: on a pond or the sea, or in the rain. */
  private steams(x: number, z: number, onWater: boolean) {
    const much = onWater ? STEAMS.water : SKY.uRain.value > 0.3 ? STEAMS.rain : 0;
    if (much) this.bits.fling(STEAM, much, x, z, 0, Math.PI, 0.5, PALE_STEAM, 0.35, 0.35);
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
    land?.startle(x, z, far + 1.5);
    const wet = this.pool(x, z, 0.9);
    // On water it splashes in the middle and makes rings around it.
    if (land?.splash(x, z)) { for (let i = 0; i < 3; i++) land.splash(x + Math.sin(i * 2.1) * far * 0.45, z + Math.cos(i * 2.1) * far * 0.45); this.bits.throw('drop', Math.round(7 * power), x, z, 0, Math.PI, 2.4, WATER, 0.05, 0.4); }
    else if (power >= HEAVY && !wet) land?.flatten(x, z, far * FLAT);
    this.rings.push({ x, z, at: now, far, power, es, was: 0, bushes: this.around({ x, z }, far).filter(s => s.what !== 'stone') });
  }

  /** Someone dashes, from this moment on. */
  dashed(who: number, at: number) { this.dashes.set(who, { at, was: null, struck: new Set(), lost: 0 }); }

  /** The wind of a dash between two pictures: along with the body, and aside. What it passes sways, and only that. */
  private wake(was: At, to: At, run: { struck: Set<string>; lost: number }) {
    const dx = to.x - was.x, dz = to.z - was.z, long = Math.hypot(dx, dz);
    // Further than any dash goes in one picture: they were put somewhere else.
    if (long < 1e-3 || long > 2) return;
    const { struck } = run, x = dx / long, z = dz / long, { wind, wide, near, hard, petals, blades, most } = DASHES, middle = { x: (was.x + to.x) / 2, z: (was.z + to.z) / 2 }, way = Math.atan2(x, z);
    this.land?.gust(middle.x, middle.z, long / 2 + wide, (gx, gz) => {
      const ahead = gx * x + gz * z, aside = gx * z - gz * x, k = GUST * wind * clamp((1 - Math.abs(aside) / wide) * 1.8);
      // Each spot feels it once, as they come past.
      return k > 0 && ahead > -long / 2 && ahead <= long / 2 ? [(x * 0.8 + z * Math.sign(aside) * 0.5) * k, (z * 0.8 - x * Math.sign(aside) * 0.5) * k] : null;
    });
    for (const { x: px, z: pz, petal } of this.land?.passed(was, to, 0.6) ?? []) if (run.lost < most && Math.random() < (petal === null ? blades : petals)) {
      run.lost++;
      this.bits.throw('leaf', 1, px, pz, way, 0.7, 2.4, petal === null ? FRESH : [petal], 0.75);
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

  /** Enemies that burn light up the plants they run through, and one that is defeated parts them once. */
  private foes(now: number) {
    const { ails, made } = elementsOf(this.game), { imps } = this.fight, glows = PASSES.foes > 0 && ails.size > 0 && Math.abs(now - this.lit) >= EMBERS.every;
    let burning = 0, falls = 0;
    if (glows) this.lit = now;
    for (const { id, x, z, state, hitBy } of imps.values()) {
      if (state !== 'dead') {
        if (glows && burning < EMBERS.most && (ails.get(id)?.burnt ?? 0) > now) { burning++; this.land?.kindle(['fire'], x, z, EMBERS.far, (_dx, _dz, away) => PASSES.foes * EMBERS.heat * (1 - away / EMBERS.far) ** 0.6, false); }
      } else if (!this.beaten.has(id)) {
        this.beaten.add(id);
        if (PASSES.falls > 0 && falls++ < PARTS.most) this.ring(x, z, PARTS.far, PARTS.power * PASSES.falls, now, made.get(hitBy ?? -1) ?? []);
      }
    }
    for (const id of this.beaten) if (!imps.has(id)) this.beaten.delete(id);
  }

  frame(now: number) {
    this.foes(now);
    for (const [who, run] of this.dashes) {
      const at = this.game.people.get(who)?.shown;
      if (!at || now > run.at + LASTS + 50) { this.dashes.delete(who); continue; }
      if (now < run.at) continue;
      if (run.was) this.wake(run.was, at, run);
      run.was = { x: at.x, z: at.z };
    }
    for (const who of this.done.keys()) if (!this.fight.swings.has(who)) this.done.delete(who);
    this.rings = this.rings.filter(r => r.was < r.far);
    for (const r of this.rings) {
      const q = clamp((now - r.at) / RING), to = r.far * (1 - (1 - q) ** 2), { was } = r, power = r.power * GUST;
      if (to <= was) continue;
      r.was = q >= 1 ? r.far : to;
      this.land?.gust(r.x, r.z, to, (dx, dz, away) => { if (away < was) return null; const k = power * (1 - away / r.far) ** 0.7 / Math.max(away, 0.15); return [dx * k, dz * k]; });
      if (r.es.length) this.land?.kindle(r.es, r.x, r.z, to, (_dx, _dz, away) => (away < was ? 0 : clamp(1.1 - away / (r.far * 0.8))));
      for (const s of r.bushes) { const away = Math.hypot(s.x - r.x, s.z - r.z); if (away >= was && away < to) this.shake(s, Math.atan2(s.x - r.x, s.z - r.z), 0.35 * r.power); }
    }
  }

  /** The wind behind a blade: along with it, and a little outward. */
  private sweep(at: At, from: number, to: number, far: number, wind: number) {
    const turn = Math.sign(to - from), edge = far + wind;
    this.land?.gust(at.x, at.z, edge, (dx, dz, away) => {
      if (!passed(Math.atan2(dx, dz), from, to)) return null;
      const k = GUST * clamp(away / 0.5) * clamp((edge - away) / wind) / Math.max(away, 0.1);
      return [(dz * turn * 0.75 + dx * 0.55) * k, (-dx * turn * 0.75 + dz * 0.55) * k];
    });
  }
  /** The plants right beside a blade that is made of an element: only enough light to let it be seen. */
  private near(es: readonly Element[], at: At, way: number, far: number) {
    const x = Math.sin(way), z = Math.cos(way), long = far + 0.5;
    this.land?.kindle(es, at.x, at.z, long + 0.6, (dx, dz) => { const ahead = dx * x + dz * z, gap = Math.hypot(dx - x * Math.max(0, Math.min(long, ahead)), dz - z * Math.max(0, Math.min(long, ahead))); return 0.24 * clamp((1.1 - gap) / 0.6); });
  }
  /** The same way of a blade that is made of an element: the plants that it goes through light up, most where its edge passes. */
  private kindle(es: readonly Element[], at: At, from: number, to: number, far: number) {
    const edge = far + KINDLE.around;
    if (es.length) this.land?.kindle(es, at.x, at.z, edge, (dx, dz, away) => (passed(Math.atan2(dx, dz), from, to) ? clamp((away - 0.25) / 0.5) * clamp((edge - away) / Math.max(0.1, KINDLE.around)) : 0));
  }
  /** The puff of air ahead of a fist. */
  private jab(at: At, dir: number, far: number) {
    const x = Math.sin(dir), z = Math.cos(dir);
    this.land?.gust(at.x, at.z, far, (dx, dz) => {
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
  private strike(who: number, s: Target, from: At, way: number, weapon: WeaponName, hard: number, now: number) {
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
        bits.throw('leaf', more(9), s.x + 1.2 * s.size, s.z + 1.35 * s.size, 0, Math.PI, 0.8, green, 2.2 * s.size, 1.3 * s.size);
        break;
      }
      case 'leaves': bits.throw('leaf', more(blade ? 13 : 8), x, z, way, blade ? 0.8 : 1.4, blade ? 3.8 : 2.2, green, 0.75 * s.size, 0.35); break;
      case 'stone':
        // Hot sparks fly on along the way of the blade, or back at you from a blow straight down.
        if (weapon !== 'fists') this.sparks.throw(x, 0.5, z, back - wrap(way - to) * 1.3, Math.min(7, more(5)), 0.7, HOT, 2);
        bits.throw('chip', more(2), x, z, back, 1, 2.2, GRIT, 0.4); bits.throw('dust', more(2), x, z, back, 1.2, 1.5, DUST, 0.3);
        break;
      case 'mushroom': bits.throw('spore', more(14), s.x + 0.5 * s.size, s.z + 0.55 * s.size, way, 1.6, 1.4, SPORES, 0.95 * s.size, 0.55 * s.size); break;
    }
  }
  private shake(target: Target, way: number, hard: number) {
    const { item, thing } = target;
    this.drips(target, hard);
    if (item) this.land?.strike(item, way, hard);
    if (thing) rattleOf(this.game).strike(thing.id, way, hard);
  }
  /** On a wet day the water in a crown, or on what people built, comes down. */
  private drips({ id, x, z, size, what, item, thing }: Target, hard: number) {
    if (SKY.uWet.value < 0.35 || hard < 0.2 || what === 'stone' || item?.kind === 'pine') return;
    const now = performance.now();
    if (now - (this.shed.get(id) ?? -GATHERS) < GATHERS) return;
    if (this.shed.size > 60) this.shed.clear();
    this.shed.set(id, now);
    const tree = what === 'wood' && !thing, n = Math.round((tree ? DRIPS.tree : DRIPS.small) * Math.min(1.3, 0.5 + hard * 0.6));
    if (tree) this.bits.fling(FALLS, n, x + 0.9 * size, z + 0.9 * size, 0, Math.PI, 0.35, RAINDROPS, 2 * size, 1.35 * size);
    else this.bits.throw('drop', n, x, z, 0, Math.PI, 1.3, RAINDROPS, (thing ? 0.9 : 0.75) * size, 0.45 * size);
  }
}

/** The colors of the leaves that come off it. */
const greenOf = ({ item }: Target) => (item?.kind === 'hollowtree' ? [...hollow.pink.slice(0, 3), ...hollow.violet.slice(0, 2)] : item?.kind === 'bush' && item.look !== undefined ? hollow.bushes[item.look % hollow.bushes.length]!.slice(0, 3) : FRESH);
const gapTo = (s: At & { radius: number }, at: At) => Math.hypot(s.x - at.x, s.z - at.z) - s.radius;
/** Whether something that turned from one angle to another went past this one. */
function passed(way: number, from: number, to: number) {
  const turn = Math.sign(to - from), full = Math.PI * 2, gone = (((way - from) * turn) % full + full) % full;
  return gone < Math.abs(to - from);
}

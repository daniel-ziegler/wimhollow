// What a swing does to the land around it: the air it moves bends grass and flowers, trees shudder and lose leaves, bushes toss, stone gives sparks.
// Every browser works it out by itself from the swings it draws anyway, so nothing of this is sent or saved, and the rules know nothing about it.
import { moveIn, WEAPONS, type Weapon, type WeaponName } from '../../../rules/features/combat';
import { wrap } from '../../../rules/features/imps';
import type { Scenery, SceneryKind } from '../../../rules/map';
import { nearestOn, solidRadius, type LandmarkLook, type Thing, type ThingKind } from '../../../rules/things';
import type { Fight, Matter, Swing } from '../../fight';
import type { Game } from '../../game';
import type { ForestView } from '../forest/forest';
import { STYLE } from '../forest/style';
import { COLORS } from '../palette';
import { rattleOf } from '../rattle';
import type { Bits } from './bits';
import { type BlowSparks, PALE } from './blow-sparks';

/** What things are made of, as far as a blow can tell. */
export const MADE_OF: Record<SceneryKind, Matter | null> = { oak: 'wood', hollowtree: 'wood', pine: 'wood', vine: null, bush: 'leaves', rock: 'stone', boulder: 'stone', well: 'stone', mushroom: 'mushroom', odd: 'mushroom' };
/** The same for what people build and plant, and what else is a thing. What isn't here lets a swing pass. */
const THINGS_OF: { readonly [K in ThingKind]?: Matter } = {
  wall: 'wood', door: 'wood', workbench: 'wood', chest: 'wood', storage_chest: 'wood', camp_chest: 'wood', planter: 'wood', cairn_slab: 'stone', ruin_stone: 'stone', shrine: 'stone',
  gem_plant: 'leaves', wild_dewberry: 'leaves', wild_bellsquash: 'leaves', wild_moonmorel: 'mushroom', wild_cloudberry: 'leaves', bramble: 'leaves',
};
const MARKS_OF: { readonly [L in LandmarkLook]?: Matter } = { stakes: 'wood', banner: 'wood', pinwheel: 'wood', skep: 'wood', thistle: 'leaves', thistles: 'leaves', bellflower: 'leaves', fire: 'stone', honeypot: 'stone', caps: 'mushroom', smallcaps: 'mushroom' };
const matterOf = ({ kind, state }: Thing): Matter | null => (kind === 'bramble' && state.open || state.gone ? null : kind === 'landmark' ? MARKS_OF[state.look as LandmarkLook] ?? null : THINGS_OF[kind] ?? null);
const { woods, stones, plums, pinks } = COLORS, { leaves, hollow } = STYLE;
const DUST = [0xe6d9ba], FRESH = [0xcfe07c, ...leaves.slice(0, 2)], CHIPS = [woods[3], woods[2], 0xf0d2a0], DARK_CHIPS = [0xd9a9a0, 0xa67bb6, 0x7f5a99], GRIT = [stones[2], stones[3], stones[1]], SNOW = [0xffffff, 0xe4ecf8], SPORES = [pinks[3], plums[3], 0xfff3c0];

/** How hard each weapon strikes what stands around, how wide its wind is beyond its reach, in tiles, and how long your own swing halts in wood or stone, in milliseconds. */
const FORCE: Record<WeaponName, { hard: number; wind: number; halt: number }> = {
  fists: { hard: 0.55, wind: 0.5, halt: 35 }, thorn_sword: { hard: 1, wind: 0.75, halt: 45 }, greatsword: { hard: 1.5, wind: 1.1, halt: 60 }, harvest_sickle: { hard: 0.8, wind: 0.75, halt: 35 }, acorn_maul: { hard: 1.9, wind: 1.3, halt: 80 }, bloom_staff: { hard: 0, wind: 0, halt: 0 }, willow_bow: { hard: 0, wind: 0, halt: 0 },
};
const SMASH = 1.6; // how much harder the sword's last cut strikes
/** How fast a full gust bends stems, in the units of `Tread`. They come to about a fourteenth of it. */
const GUST = 14;
/** How long a ring of wind runs, in milliseconds. */
const RING = 260;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

interface At { x: number; z: number }
interface Ring extends At { at: number; far: number; power: number; was: number; bushes: Target[] }
/** Something that a blow can meet: part of the land, or a thing that people built or planted. For a wall, x and z are the point of it that is nearest. */
interface Target extends At { id: string; radius: number; what: Matter; size: number; item?: Scenery; thing?: Thing }

export class Stir {
  land: ForestView | null = null;
  private rings: Ring[] = [];
  /** What each person's swing has struck already. */
  private readonly done = new Map<number, { swing: Swing; struck: Set<string>; hard: boolean; stone: boolean }>();

  constructor(private readonly game: Game, private readonly fight: Fight, private readonly bits: Bits, private readonly sparks: BlowSparks, private readonly jolt: (dir: number, tiles: number, now: number) => void) {}

  /** One picture of someone's swing, from `was` to `ms` milliseconds into it. yaw: which way the blade points, seen from the way of the blow, for a cut from side to side. */
  swing(who: number, at: At, swing: Swing, was: number, ms: number, now: number, yaw: ((ms: number) => number) | null) {
    const { weapon, move, dir } = swing, own: Weapon = WEAPONS[weapon], { reach = own.reach, contact } = moveIn(weapon, move), far = reach * this.fight.bigOf(who), force = FORCE[weapon];
    if (!force.hard) return;
    let done = this.done.get(who);
    if (done?.swing !== swing) this.done.set(who, done = { swing, struck: new Set(), hard: false, stone: false });
    const lands = was < contact && ms >= contact;
    if (yaw) {
      const from = dir + yaw(was), to = dir + yaw(ms), turn = Math.sign(to - from);
      if (turn) this.sweep(at, from, to, far, force.wind);
      if (turn) for (const s of this.around(at, far)) {
        const way = Math.atan2(s.x - at.x, s.z - at.z);
        if (done.struck.has(s.id) || !passed(way, from, to)) continue;
        done.struck.add(s.id);
        this.strike(who, s, at, way + turn * 0.9, weapon, force.hard, now);
        this.met(done, s, way - dir);
      }
    } else if (lands) {
      const ahead = weapon === 'fists' ? 0 : own.ahead ?? far * 0.6, x = at.x + Math.sin(dir) * ahead, z = at.z + Math.cos(dir) * ahead;
      if (weapon === 'fists') this.jab(at, dir, far + force.wind);
      else this.ring(x, z, (own.ahead ? far : far * 0.75) + force.wind, own.ahead ? 1.25 : 1, now);
      // A fist strikes only what is right ahead, and only one thing. The heavy ones strike all that their ring starts on.
      const near = weapon === 'fists' ? this.around(at, far).filter(s => Math.abs(wrap(Math.atan2(s.x - at.x, s.z - at.z) - dir)) < 0.75).sort((a, b) => gapTo(a, at) - gapTo(b, at)).slice(0, 1) : this.around({ x, z }, own.ahead ? far : 0.8);
      const from = weapon === 'fists' ? at : { x: at.x + Math.sin(dir) * ahead * 0.5, z: at.z + Math.cos(dir) * ahead * 0.5 };
      for (const s of near) { this.strike(who, s, from, Math.atan2(s.x - from.x, s.z - from.z), weapon, force.hard * (own.ahead || weapon === 'fists' ? 1 : SMASH), now); this.met(done, s, 0); }
    }
    // Wood and stone hold the blade for a moment, unless an enemy did already.
    // Stone that you aim at throws the blade back. With an enemy near, what stands around neither holds the blade nor throws it back, or every fight beside a rock would stutter.
    if (lands && done.stone && !this.fighting(at)) this.fight.bounce(who);
    if (lands && done.hard && !this.fighting(at) && who === this.game.you) this.fight.halt(force.halt);
  }

  /** An arrow leaves the bow, and takes the air along. hard: 1 for a quick shot. */
  loosed(at: At, dir: number, hard: number) { this.jab(at, dir, 1.6 + hard); }
  /** An arrow came down here. Whatever it stuck in answers as to a light blow. */
  arrow(who: number, at: At, dir: number, now: number) {
    const met = this.around(at, 0.3).sort((a, b) => gapTo(a, at) - gapTo(b, at))[0];
    if (met) this.strike(who, met, { x: at.x - Math.sin(dir), z: at.z - Math.cos(dir) }, dir, 'willow_bow', 0.6, now);
  }
  private fighting({ x, z }: At) { return this.fight.nearest(x, z, 3.5) !== null; }

  /** Remembers what a swing met that holds it. off: how far to the side of the blow it stood, in radians. */
  private met(done: { hard: boolean; stone: boolean }, { what }: Target, off: number) {
    if (what === 'wood' || what === 'stone') done.hard = true;
    if (what === 'stone' && Math.abs(wrap(off)) < 0.45) done.stone = true;
  }

  /** A ring of wind that runs out over the plants, from something heavy that came down. */
  ring(x: number, z: number, far: number, power: number, now: number) {
    this.rings.push({ x, z, at: now, far, power, was: 0, bushes: this.around({ x, z }, far).filter(s => s.what !== 'stone') });
  }

  frame(now: number) {
    for (const who of this.done.keys()) if (!this.fight.swings.has(who)) this.done.delete(who);
    this.rings = this.rings.filter(r => r.was < r.far);
    for (const r of this.rings) {
      const q = clamp((now - r.at) / RING), to = r.far * (1 - (1 - q) ** 2), { was } = r, power = r.power * GUST;
      if (to <= was) continue;
      r.was = q >= 1 ? r.far : to;
      this.land?.gust(r.x, r.z, to, (dx, dz, away) => { if (away < was) return null; const k = power * (1 - away / r.far) ** 0.7 / Math.max(away, 0.15); return [dx * k, dz * k]; });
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
    const found: Target[] = [], add = (item: Scenery) => found.push({ id: `land ${item.id}`, x: item.x, z: item.z, radius: item.radius, what: MADE_OF[item.kind]!, size: item.size, item }), most = Math.ceil(far + 1), tx = Math.floor(at.x), tz = Math.floor(at.z);
    for (let z = tz - most; z <= tz + most; z++) for (let x = tx - most; x <= tx + most; x++) for (const s of this.game.land.standing(x, z)) if (MADE_OF[s.kind] && gapTo(s, at) < far) add(s);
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
    const { what, item, thing } = s, kind = item?.kind, { bits } = this, blade = weapon === 'thorn_sword' || weapon === 'greatsword' || weapon === 'harvest_sickle', to = Math.atan2(s.x - from.x, s.z - from.z), back = to + Math.PI;
    // Where the blow meets it: at its edge, on your side.
    const x = s.x - Math.sin(to) * s.radius, z = s.z - Math.cos(to) * s.radius, more = (n: number) => Math.max(1, Math.round(n * hard)), solid = what === 'wood' || what === 'stone';
    this.shake(s, way, hard);
    this.fight.note({ t: 'struck', by: who, what, x: s.x, z: s.z, weapon });
    if (who === this.game.you && solid && weapon !== 'willow_bow' && !this.fighting(from)) this.jolt(back, 0.05 + 0.04 * hard, now);
    const green = kind === 'hollowtree' ? [...hollow.pink.slice(0, 3), ...hollow.violet.slice(0, 2)] : kind === 'bush' && item?.look !== undefined ? hollow.bushes[item.look % hollow.bushes.length]!.slice(0, 3) : FRESH;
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
        if (weapon !== 'fists') this.sparks.throw(x, 0.45, z, back, more(6), 0.5, PALE);
        bits.throw('chip', more(3), x, z, back, 1, 2.2, GRIT, 0.4); bits.throw('dust', more(3), x, z, back, 1.2, 1.5, DUST, 0.3);
        break;
      case 'mushroom': bits.throw('spore', more(14), s.x + 0.5 * s.size, s.z + 0.55 * s.size, way, 1.6, 1.4, SPORES, 0.95 * s.size, 0.55 * s.size); break;
    }
  }
  private shake({ item, thing }: Target, way: number, hard: number) {
    if (item) this.land?.strike(item, way, hard);
    if (thing) rattleOf(this.game).strike(thing.id, way, hard);
  }
}

const gapTo = (s: At & { radius: number }, at: At) => Math.hypot(s.x - at.x, s.z - at.z) - s.radius;
/** Whether something that turned from one angle to another went past this one. */
function passed(way: number, from: number, to: number) {
  const turn = Math.sign(to - from), full = Math.PI * 2, gone = (((way - from) * turn) % full + full) % full;
  return gone < Math.abs(to - from);
}

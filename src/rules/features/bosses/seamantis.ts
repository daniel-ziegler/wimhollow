// The Seamantis, the first boss in worlds with gear: an orchid mantis who sews, with one pair of scissors for two arms.
// She ties people together with red thread. If she cuts that thread herself, her scissors jam.
import type { Player } from '../../world';
import { WALK_SPEED } from '../../config';
import { addFoe, freeAt, hurtPlayer, isDown, removeFoe, type Foe, type WeaponName } from '../combat';
import { itemInfo, type ItemId, type Items } from '../../items';
import { ROLES } from '../../first-role';
import { FROM_MANTIS } from '../../teaches';
import { firstPatchFor } from '../first-role';
import { hasOwnReached, isIntro, isOnOwn, waitsFor } from '../guide-steps';
import { WAYS } from '../../patch-ways';
import { canSew } from '../patchwork';
import { hasBeatenMantis, isPastMantis } from '../did';
import { Boss, BOSS, HEAVY, LIGHT, steps } from './boss';
import { GUARD } from './alike';
import { MANTIS_SILK } from '../silk';
import { ahead, cross, EDGE, inLane, isIn, turnTo, wayTo, type Spot } from './marks';
import { far, round } from '../../numbers';

/** Three sweeps, one after the other, each with a step toward you before it. The last one reaches further and knocks you away. ?test=feel has sliders for these.
 * first, second, third: how long each one is announced, in seconds. still: for how long before each one she no longer turns after you. step: how far she comes closer before each one. ahead: how far in front of her middle the danger area begins. */
export const SLASH = {
  first: 0.85, second: 0.4, third: 0.55, still: 0.2, step: 1, ahead: 0.9, radius: [3.3, 3.3, 3.9], arc: [1.1, 1.1, 1.35], again: 3,
  /** With her large attacks each one is drawn back this much longer, and she steps this much further in. */
  winds: [0.05, 0.15, 0.25], lunges: 1.4,
  get lands(): readonly [number, number, number] { const [a, b, c] = LARGE.on ? this.winds : [0, 0, 0], one = this.first + a!, two = one + this.second + b!; return [one, two, two + this.third + c!]; }, get lasts() { return this.lands[2] + 0.45; },
};
/** Everything to tune about her fight, in seconds and tiles. */
export const MANTIS = {
  health: 450, radius: 2, body: 1.15, pace: 0.65, stagger: 110,
  /** One quick sweep with the closed scissors, for whoever is close. */
  swat: { lands: 0.75, lasts: 1.3, radius: 3.4, arc: 1.15 },
  slash: SLASH,
  /** She jumps up out of reach and comes down on you, and bounces off to come down again `next` later on a slightly larger circle (`wider`), once more below half her health. */
  pounce: { up: 0.45, lands: 1.25, next: 0.85, ends: 0.6, radius: 2.3, wider: 2.6, most: 8, again: 6 },
  /** A quick hop to another side of someone, in place of the pause after about every `often`th attack. It hurts nobody. */
  hop: { up: 0.14, lands: 0.62, lasts: 0.76, often: 0.5, away: 3.1, most: 6 },
  /** Two lines of stitches where the blades come down, `apart` from each other. One is always meant for you, and between them it is safe. She stops turning at `aims`. Below half her health she cuts again right away, `second` later, to the other side. */
  snip: { aims: 0.45, lands: 1, second: 1.05, lasts: 1.7, from: 0.9, long: 7.5, wide: 0.6, apart: 0.95 },
  /** Needles come up out of the ground in three straight seams, one after another. Then she turns to you once more, and sews between them `second` later.
   * Below half her health she sews five, and then four. */
  sew: { aims: 0.45, lands: 0.85, second: 0.7, lasts: 2.15, from: 1.4, long: 11, wide: 0.7, every: 0.8, speed: 19, spread: 0.42 },
  /** She ties two people together, or one to a button. Whoever is hurt shares `shares` of it with the other. It lets nobody go further than `long`
   * from the other end, and pulls in whoever is, at `reels` tiles a second. */
  tie: { shares: 0.5, long: 4.5, reels: 3, button: 3.6, again: 8 },
  /** Below half her health: she cuts someone's shadow loose. It strikes when they do, wherever it stands. */
  shade: { cuts: 0.9, lasts: 1.4, radius: 0.45, health: 15, speed: 2.4, near: 1.5, waits: 1.5, lands: 0.65, reach: 2, arc: 1, fades: 14, again: 13 },
  /** Beaten, she isn't dead. She drops to her knees, says her line, throws everyone their part, and flies away. */
  farewell: { kneels: 0.4, says: 0.85, quiet: 3.05, gives: 3.6, stands: 3.9, flies: 3.9, lasts: 6.7 },
} as const;
/** Her thread can be hit until it breaks, by whoever is tied and by everyone else: on the knot in its middle, and on the button. ?test=feel has sliders for these.
 * strands: how many hits it takes, however hard they are. holds: when it lets go by itself, in seconds. every: hits of one person count this far apart, so that quick weapons and beams don't go through it at once. */
export const THREAD = { strands: 5, holds: 11, every: 0.25, /** A swing has to go this way, give or take, in radians. */ meant: 0.8, /** How wide around it counts, in tiles. */ knot: 0.5, button: 0.66 };
/** How she throws it: a needle with the thread in it flies along a lane that shows before, and ties whoever it meets first. Whoever steps or dashes aside isn't caught.
 * throws: when, in seconds. still: she stops turning this long before. speed: in tiles a second. wide: to each side, in tiles. */
export const THROW = { throws: 0.76, still: 0.2, speed: 40, wide: 0.45, long: 10, /** From when it has landed to the next thing she does, in seconds. */ ends: 0.25 };
/** Her large attacks, which Tobias asked for because she was too easy: needles in all directions, a big circle around her, and bands woven over the whole clearing. ?test=feel has sliders for these.
 * on: in every world for several people, see worlds.ts. In a world of one's own she fights as she did before. first: only for the lab, where her blows are as weak as at a first meeting, whoever fights her. every: after so many of her other attacks comes one of these. pause: how long she rests after one, in seconds. rests: how long she rests after her other attacks, as a part of what it was. */
export const LARGE = { on: false, first: false, /** Whether she also runs after people between her attacks, see CHASE. Tobias likes the fight without it, so it is a second version to try. */ chases: false, /** Whether she also dashes at people with a snip each time, see DART. On trial, like the chase. */ darts: false, /** What she does next, for the buttons in the lab. */ next: null as null | 'pounce' | 'slash' | 'chase' | 'dart' | 'shade' | 'feast' | Big, every: 1, pause: 0.5, rests: 0.7 };
/** Needles fly out from her in all directions, one of them at you, and then again through the gaps. With `more` once more below half her health.
 * rays: how many at once. lands, next: how long the first and each further one is announced, in seconds. speed: in tiles a second. wide: to each side. */
export const BURST = { rays: 8, lands: 1, next: 0.85, times: 3, more: 1, speed: 14, wide: 0.28, from: 0.9, long: 10, ends: 0.6, hurts: HEAVY };
/** Silk pulls tight all around her, and whoever is still in the circle is hit. Everybody has to get out. */
export const HEM = { lands: 1.6, radius: 5.5, ends: 0.8, hurts: 33 };
/** She weaves over the clearing: long bands of thread side by side, then across those, and so on. `apart`: from the middle of one to the next. wide: half of a band, in tiles. One always goes over whoever she is after, and it is safe between two. */
export const WEAVE = { apart: 3.4, wide: 0.75, radius: 8.5, lands: 1.25, next: 1.15, times: 3, more: 1, ends: 0.6, hurts: HEAVY };
/** She dashes at you with her scissors wide open and snips them shut at the end, a few times in a row, each time aimed anew. The strip that she runs along shows before, and the snip hits whoever is still in it: one step aside each time.
 * first: from the beginning to the first snip, and every: from one to the next, in seconds. warns: how long before the snip the strip shows, from when on she no longer turns. runs: how long before it she dashes. least, most: how far she dashes, in tiles, and past: how much further the blades reach. wide: to each side. times: how many, and `more` below half her health. */
export const DART = { first: 1.05, every: 0.85, warns: 0.6, runs: 0.2, least: 2.2, most: 5, past: 2.3, wide: 0.85, times: 3, more: 1, ends: 0.7, again: 7, hurts: LIGHT };
/** How long she is stunned. */
export const mantisLies = () => (LARGE.on ? GUARD.stunned : BOSS.stunned);
const BIG = ['burst', 'weave', 'hem'] as const;
/** The last two only in the final fight, see last.ts. */
export type Big = (typeof BIG)[number] | 'great' | 'dolls' | 'tides' | 'clock';
/** What the final fight changes about her attacks. */
export interface Nums { burst: typeof BURST; hem: typeof HEM; weave: typeof WEAVE; dart: typeof DART; /** bounces: how many jumps follow the first one, and one more below half her health. */ pounce: { readonly [key in 'up' | 'lands' | 'next' | 'ends' | 'radius' | 'wider' | 'most' | 'again' | 'bounces']: number } }
export const USUAL: Nums = { burst: BURST, hem: HEM, weave: WEAVE, dart: DART, pounce: { ...MANTIS.pounce, bounces: 1 } };
/** The first time, on the longer first trail, her blows are weaker, because people have only their first sword and boots. Her health is the same for everyone, as with every boss: Tobias wants them to be hard for somebody alone. */
const GENTLE = { hits: 0.55 } as const;
/** What someone hears who gets to her before their friends, this close to her, in tiles. */
const WAITS = { behind: 'Your friends need to get this far too before you can fight her.', apart: 'She only wakes once you are all here together.' } as const, TELLS = 9;
/** This close to the middle of a path, in tiles. */
const ON_PATH = 1.8;
interface Thread { a: Player; b: Player | null; button: Spot | null; until: number; /** What is left of it, and of how many. */ strands: number; of: number; foes: Foe[]; /** When each person's last hit on it counted. */ hits: Map<number, number> }
export interface Shade extends Spot { id: number; of: Player; facing: number; health: number; age: number; swing: number; free: number; foe: Foe; /** For the clones of the last fight, see clones.ts: how much health it began with, the weapon and which blow of its combo, for how many steps it still rests, dashes and can't dash again. */ full: number; weapon?: WeaponName; move?: number; rests?: number; dash?: number; dashed?: number }

/** Worlds where somebody brought her back to try her again, so that she is there for everyone. */
export const calledBack = new WeakSet<object>();

export class Seamantis extends Boss {
  readonly kind = 'seamantis'; readonly name: string = 'The Seamantis'; /** Whether this is somebody's first boss. */
  protected gentle = isIntro(this.adventure);
  readonly alone: number = MANTIS.health;
  readonly radius: number = MANTIS.radius; readonly body: number = MANTIS.body;
  /** The numbers of her attacks. The final fight has its own (last.ts). */
  protected get nums(): Nums { return USUAL; }
  protected override readonly pace = MANTIS.pace; protected override readonly bar: number = MANTIS.stagger;
  /** `jammed`: with thread in her scissors. */
  protected override readonly stuns = new Set(['stunned', 'jammed']);
  protected thread: Thread | null = null;
  protected shades: Shade[] = []; private shadeId = 0;
  /** Her needle while it flies, and how far it is. */
  private flies: { from: Spot; way: number; at: number } | null = null;
  private side = 1;
  /** When the cut that is coming began, in seconds since the attack did. */
  private cutFrom = 0; private twice = false;
  /** How many times she still bounces. */
  private bounces = 0; private jumped = false; private hops = false;
  /** Large attacks: how many others came since the last one, which ones are still to come before they begin anew, and how often this one has landed. */
  protected others = 0; private bigs: Big[] = []; protected landed = 0;
  /** Which large attacks she has. */
  protected readonly large: readonly Big[] = BIG;
  /** Needles that fly out from her. */
  private shots: { from: Spot; way: number; at: number; met: Set<number> }[] = [];
  private seams: { way: number; from: Spot; at: number; met: Set<number> }[] = [];

  protected readonly key: ItemId | null = 'golden_thimble';
  protected lockedFor(p: Player) {
    const waits = waitsFor(this.adventure, p);
    return waits ? WAITS[waits.why] : this.counts(p) ? 'Nothing gets through this silk. A Golden Thimble would wake what’s inside.' : 'She sleeps on. There is more to learn before you can fight her.';
  }
  /** Her glade lies beside the stone path. Whoever is on it and hasn't hit her isn't part of the fight. */
  protected override passes(p: Player) { return !this.counts(p) || (!this.hitBy.has(p.id) && (this.adventure.land.map.wild?.path(p.x, p.z) ?? 99) < ON_PATH); }
  /** On the longer first trail she is the end of it: whoever isn't that far can't fight her. */
  protected override counts(p: Player) { return !isOnOwn(this.adventure, p) || hasOwnReached(this.adventure, p, 'mantis'); }
  /** Closer than for others, so that nobody wakes her from the path. */
  protected override readonly wakesWithin = 4.5;
  /** And she sleeps until everyone who still goes along it has come that far, and is with her.*/
  /** She is only there for whoever hasn't beaten her yet, as Tobias wants it. They see her again when a friend who still has to beat her wakes her. */
  protected override thereFor(p: Player) { return !hasBeatenMantis(this.adventure, p) || calledBack.has(this.adventure); }
  protected override canWake(p: Player) { return this.counts(p) && waitsFor(this.adventure, p) === null; }
  /** She is gentle to whoever meets her for the first time, also when the others have beaten her long ago. */
  protected override wakes() { this.others = 0; this.bigs = []; this.gentle = LARGE.first || isIntro(this.adventure) || [...this.adventure.players.values()].some(p => isOnOwn(this.adventure, p) && this.counts(p) && far(p, this) < BOSS.sees); }
  /** Who has heard that they have to wait for their friends, and why. */
  private readonly told = new Map<number, string>();
  override tick() {
    super.tick();
    if (this.act !== 'home' || this.step % steps(0.5)) return;
    for (const p of this.adventure.players.values()) {
      const waits = far(p, this) < TELLS && waitsFor(this.adventure, p);
      if (waits && this.told.get(p.id) !== waits.why) { this.told.set(p.id, waits.why); this.adventure.say(p, WAITS[waits.why]); }
      else if (far(p, this) > TELLS * 2) this.told.delete(p.id);
    }
  }
  protected readonly gift = { item: 'living_thread', makes: 'healing_patch', whose: 'Her' } as const;
  protected override readonly farewell = MANTIS.farewell;
  /** Each person's first time lets them pick their next patch themselves (patch-picks.ts), and that is told as her gift. The Needle and the first patch come with the first weapon (first-role.ts), and from her only to whoever has none, as on older land. */
  protected override readonly silk: Items = MANTIS_SILK;
  protected override gifts(p: Player) { const all = super.gifts(p), { adventure } = this;
    if (hasBeatenMantis(adventure, p)) return all;
    if (canSew(adventure, p)) return { items: { ...all.items, ...(isOnOwn(adventure, p) && FROM_MANTIS.gives) }, says: WAYS.has(adventure) ? 'She lets you pick your next patch. Open your Patchwork.' : all.says };
    const items = { ...all.items, needle: 1 };
    if (!isOnOwn(adventure, p)) return { ...all, items };
    const role = firstPatchFor(this.adventure, p);
    return { items: { ...items, ...FROM_MANTIS.gives, [ROLES[role].first]: 1 }, says: `She left you a ${itemInfo('needle').name} and a patch for your ${itemInfo(ROLES[role].item).name}: ${itemInfo(ROLES[role].first).name}.` };
  }
  protected override rewarded(p: Player) { isPastMantis(this.adventure, p); }
  protected override more() {
    const { thread } = this;
    return { low: this.bounces, landed: this.landed, side: this.side, cut: this.cutFrom, thread: thread && { a: thread.a.id, b: thread.b?.id ?? 0, button: thread.button && [round(thread.button.x), round(thread.button.z)], left: round((thread.until - this.step) / steps(1)), strands: thread.strands, of: thread.of },
      shades: this.shades.map(s => ({ id: s.id, x: round(s.x), z: round(s.z), facing: round(s.facing), of: s.of.id, age: round(s.age / steps(1)), swing: round(s.swing / steps(1)), health: round(s.health), full: s.full, ...(s.weapon && { weapon: s.weapon, move: s.move ?? 0, dash: !!s.dash }) })) };
  }
  /** Where the thread runs. */
  private get line(): [Spot, Spot] | null { const { thread: t } = this; return t && [t.a, t.b ?? t.button!]; }

  protected override choices(away: number): Record<string, number> {
    const asked = LARGE.on && LARGE.next;
    if (asked) { LARGE.next = null; this.hops = false; return { [asked]: 1 }; }
    if (this.hops) { this.hops = false; return { hop: 1 }; }
    const { swat, snip, sew } = MANTIS, tied = this.thread !== null;
    if (LARGE.on && this.others >= LARGE.every) {
      if (!this.bigs.length) this.bigs = [...this.large];
      const big = this.bigs.find(b => (b !== 'hem' && b !== 'tides' && b !== 'dolls') || (!tied && (b === 'dolls' || this.canLeave())));
      if (big) return { [big]: 1 };
      this.bigs = [];
    }
    return {
      swat: !this.chases && away < swat.radius - 0.3 ? 2 : 0, slash: away < 5 && this.isReady('slash') ? 5 : 0, pounce: this.isReady('pounce') ? 4 : 0, snip: away < snip.long - 1 ? (tied ? 9 : 4) : 0, sew: away > 2.6 && away < sew.long - 1 ? 4 : 0,
      tie: !tied && away < 9 && this.isReady('tie') ? 6 : 0, shade: this.weak && !this.gentle && !this.shades.length && away < 9 && this.isReady('shade') ? 5 : 0,
      dart: LARGE.on && LARGE.darts && away < 9 && this.isReady('dart') ? 6 : 0,
    };
  }
  /** Whether everyone in the big circle has a way out of it, straight and without a tree in it. */
  private canLeave() {
    const { land } = this.adventure, { radius } = this.nums.hem;
    return this.people.filter(p => far(p, this) < radius + 0.5).every(p => [0, 0.5, -0.5, 1, -1].some(turn => {
      for (let at = { x: p.x, z: p.z }, way = wayTo(this, p) + turn, gone = 0; gone < radius * 1.5; gone += 0.5) { at = ahead(at, way, 0.5); if (!land.isFree(at.x, at.z)) return false; if (far(at, this) > radius + 0.5) return true; }
      return false;
    }));
  }
  /** One round of needles. With `odd` they go through the gaps of the one before. */
  private volley(lands: number, odd: boolean) {
    const { rays, long, wide, from } = this.nums.burst;
    if (!odd) this.aimed = this.facing;
    for (let i = 0; i < rays; i++) {
      const way = this.aimed + (i + (odd ? 0.5 : 0)) / rays * Math.PI * 2, { x, z } = this;
      this.warn({ shape: 'lane', x: round(x), z: round(z), way: round(way), long, wide }, lands, () => { this.shots.push({ from: { x, z }, way, at: from, met: new Set() }); this.did('shot', { x, z }, way); if (!i) this.did('volley'); }, { look: 'thread' });
    }
  }
  private aimed = 0;
  /** How far the dash goes that shows now, in tiles. */
  private dash = 0;
  /** One of her dashes: the strip shows, and she no longer turns. */
  private dart() {
    const { least, most, past, wide, warns, hurts } = this.nums.dart, to = this.target && this.people.includes(this.target) ? this.target : null;
    if (to) this.facing = wayTo(this, to);
    this.dash = to ? Math.min(most, Math.max(least, far(this, to) - 1)) : least;
    this.warn({ shape: 'lane', x: round(this.x), z: round(this.z), way: round(this.facing), long: round(this.dash + past), wide }, warns, m => { this.hurtIn(m, hurts, 0.8); this.did('clip', this, this.facing); }, { look: 'stitch' });
  }
  /** They come on top of what she does otherwise, so she doesn't rest long after one. */
  protected override done(spent?: number) { super.done(spent); if (LARGE.on) this.rest *= LARGE.rests; }
  protected rested() { this.done(this.chases ? undefined : 0); if (!this.chases) this.rest = steps(LARGE.pause); }
  /** One layer of what she weaves, as bands beside each other within a circle. */
  private layer(lands: number, across: boolean) {
    const { apart, wide, radius, hurts } = this.nums.weave, way = this.woven + (across ? Math.PI / 2 : 0), mid = this.target && this.people.includes(this.target) ? this.target : this, n = Math.floor(radius * 0.9 / apart);
    for (let i = -n; i <= n; i++) {
      const long = 2 * Math.sqrt(radius ** 2 - (i * apart) ** 2), from = ahead(ahead(mid, way + Math.PI / 2, i * apart), way, (i % 2 ? 1 : -1) * long / 2), runs = i % 2 ? way + Math.PI : way;
      this.warn({ shape: 'lane', x: round(from.x), z: round(from.z), way: round(runs), long: round(long), wide }, lands, m => { this.hurtIn(m, hurts, 0.3); this.tell({ t: 'did', what: 'woven', x: round(from.x), z: round(from.z), way: round(runs), long: round(long) }); }, { look: 'seam' });
    }
  }
  /** Which way the first layer goes. */
  private woven = 0;
  protected override begins(act: string) {
    if (act === 'dart') this.landed = 0;
    const { nums } = this;
    if ((this.large as readonly string[]).includes(act)) { this.others = 0; this.landed = 0; this.bigs = this.bigs.filter(b => b !== act); }
    else if (act !== 'hop' && act !== 'chase' && act !== 'swing' && act !== 'wait' && act !== 'walk' && act !== 'rise' && act !== 'home' && !this.stuns.has(act)) this.others++;
    if (act === 'burst') { if (this.target) this.facing = wayTo(this, this.target); this.volley(nums.burst.lands, false); }
    if (act === 'hem') this.warn({ shape: 'spot', x: round(this.x), z: round(this.z), radius: nums.hem.radius }, nums.hem.lands, m => { this.hurtIn(m, nums.hem.hurts, 1.2); this.did('hem'); });
    if (act === 'weave') { this.woven = this.target ? wayTo(this, this.target) + Math.PI / 4 : 0; this.layer(nums.weave.lands, false); }
    if (this.stuns.has(act)) this.hops = false;
    const { swat, slash, snip, sew, tie, shade } = MANTIS, { pounce } = nums;
    if (act === 'slash') { this.wait(act, slash.again); this.sweep(0); }
    if (act === 'dart') this.wait(act, nums.dart.again);
    if (act === 'pounce') { this.wait(act, pounce.again); this.bounces = nums.pounce.bounces + (this.weak ? 1 : 0); this.jumped = false; }
    if (act !== 'hop' && act !== 'chase' && act !== 'swing' && act !== 'wait' && act !== 'walk' && !this.stuns.has(act)) this.hops = !this.chases && this.adventure.random() < MANTIS.hop.often;
    if (act === 'swat') this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: swat.radius, arc: swat.arc }, swat.lands, m => { this.hurtIn(m, LIGHT, 1.4); this.did('swat'); }, { turns: true });
    if (act === 'snip') { this.cutFrom = 0; this.twice = this.weak; this.side = this.adventure.random() < 0.5 ? -1 : 1; this.stitches(snip.lands); }
    if (act === 'sew') this.seam(this.weak ? [-2, -1, 0, 1, 2] : [-1, 0, 1], sew.lands);
    if (act === 'tie') { this.wait(act, tie.again); this.flies = null; this.warn({ shape: 'lane', x: 0, z: 0, way: 0, long: THROW.long, wide: THROW.wide }, THROW.throws, () => { this.flies = { from: { x: this.x, z: this.z }, way: this.facing, at: 0.8 }; this.did('throw', this, this.facing); }, { turns: true, look: 'thread' }); }
    if (act === 'shade') this.wait(act, shade.again);
  }
  private seam(sides: readonly number[], lands: number) {
    const { sew } = MANTIS;
    for (const side of sides) this.warn({ shape: 'lane', x: 0, z: 0, way: side * sew.spread, long: sew.long, wide: sew.wide }, lands, () => {
      const way = this.facing + side * sew.spread; this.seams.push({ way, from: { x: this.x, z: this.z }, at: sew.from, met: new Set() }); this.did('seam', this, way);
    }, { turns: true, look: 'seam' });
  }
  /** The next sweep of three. */
  private sweep(n: number) {
    const { slash } = MANTIS, last = n === slash.lands.length - 1;
    this.warn({ shape: 'wedge', x: 0, z: slash.ahead, way: 0, radius: slash.radius[n]!, arc: slash.arc[n]! }, slash.lands[n]! - (slash.lands[n - 1] ?? 0), m => {
      this.hurtIn(m, last ? HEAVY : LIGHT, last ? 2 : 0.3); this.did(last ? 'sweep' : 'slice');
      if (!last) this.sweep(n + 1);
    }, { turns: true });
  }
  private bounce(long: number) {
    const { pounce } = this.nums, radius = this.jumped ? pounce.wider : pounce.radius; this.jumped = true;
    const to = this.fly(this.target && this.people.includes(this.target) ? this.target : this, long, pounce.most);
    this.warn({ shape: 'spot', x: round(to.x), z: round(to.z), radius }, long, m => { this.hurtIn(m, HEAVY, 1.8, m); this.did('pounce', m); }, { look: 'rip' });
    this.did('jump');
  }
  protected override get light() { return this.away; }
  protected override get harder() { return LARGE.on; }
  protected override get chases() { return super.chases && LARGE.chases; }
  protected override get hurried() { return LARGE.next !== null; }
  /** She is over you before she drops, and then comes straight down. */
  protected override glide(t: number) { if (!LARGE.on || this.act !== 'pounce') return t; const q = Math.min(1, t / 0.7); return q * q * (3 - 2 * q); }
  private stitches(lands: number) {
    const { snip } = MANTIS;
    this.warn({ shape: 'lane', x: 0, z: 0, way: 0, long: snip.long, wide: snip.wide }, lands, () => this.snip(), { turns: true, look: 'stitch' });
    this.warn({ shape: 'lane', x: 0, z: 0, way: this.side * snip.apart, long: snip.long, wide: snip.wide }, lands, () => {}, { turns: true, look: 'stitch' });
  }
  private snip() {
    const { snip } = MANTIS, ways = [this.facing, this.facing + this.side * snip.apart], { line } = this, cuts = line && ways.some(way => cross(...line, this, ahead(this, way, snip.long)));
    this.did('snip');
    for (const p of this.people) if (ways.some(way => isIn({ shape: 'lane', x: this.x, z: this.z, way, long: snip.long, wide: snip.wide }, p))) this.hurt(p, HEAVY, this, 1.4);
    if (!cuts) return;
    this.untie('jam');
    this.stun('jammed');
  }

  protected run(now: number) {
    const { swat, slash, snip, sew, shade, hop } = MANTIS, { nums } = this, { pounce } = nums;
    const { act } = this;
    switch (act) {
      case 'slash': {
        const next = slash.lands.findIndex(t => now < t), left = next < 0 ? 0 : slash.lands[next]! - now;
        // She turns and steps in between the sweeps, and holds still just before each.
        if (next >= 0 && left > slash.still) this.look(0.16);
        if (next >= 0 && left > 0.1 && left < 0.32 && this.target && far(this, this.target) > 1.9) this.go(this.facing, slash.step * (LARGE.on ? slash.lunges : 1) / 0.22);
        if (now >= slash.lasts) this.done();
        break;
      }
      case 'pounce':
        if (now <= pounce.up) this.look();
        // Its time goes back for each further jump, to before this moment. Without the check she jumped twice then, with two circles.
        if (this.at(pounce.up) && !this.jumped) this.bounce(pounce.lands - pounce.up);
        // Straight up again from where she came down.
        if (this.bounces > 0 && this.at(pounce.lands + (LARGE.on ? 0.3 : 0.1))) { this.bounces--; this.pick(); this.age = steps(pounce.lands - pounce.next); this.bounce(pounce.next); }
        if (now >= pounce.lands + pounce.ends) this.done();
        break;
      case 'hop':
        if (this.at(hop.up)) {
          const at = this.target ?? this, turn = wayTo(at, this) + (this.adventure.random() < 0.5 ? 1 : -1) * (0.9 + this.adventure.random() * 0.8);
          this.fly(ahead(at, turn, hop.away), hop.lands - hop.up, hop.most); this.did('hop');
        }
        if (now > hop.up) this.look(0.3);
        if (now >= hop.lasts) { this.done(0); this.rest = steps(0.2); }
        break;
      case 'swat': if (now < swat.lands - 0.35) this.look(0.12); if (now >= swat.lasts) this.done(); break;
      case 'snip': {
        const again = snip.lands + 0.1;
        if (this.twice && !this.cutFrom && this.at(again)) { this.cutFrom = again; this.side = -this.side; this.stitches(snip.second - 0.1); }
        if (now - this.cutFrom <= snip.aims && (now < snip.lands || this.cutFrom)) this.look();
        if (now >= (this.twice ? snip.second : 0) + snip.lasts) this.done();
        break;
      }
      case 'sew':
        if (now <= sew.aims || (now > sew.lands + 0.02 && now <= sew.lands + sew.second - 0.4)) this.look();
        if (this.at(sew.lands + 0.05)) this.seam(this.weak ? [-1.5, -0.5, 0.5, 1.5] : [-1, 0, 1], sew.second - 0.05);
        if (now >= sew.lasts) this.done(); break;
      case 'tie': if (now < THROW.throws - THROW.still) this.look(); if (now >= THROW.throws + THROW.long / THROW.speed + THROW.ends || (now > THROW.throws + THROW.ends && this.thread)) this.done(); break;
      case 'burst': case 'weave': {
        // Each round is announced once the one before has landed.
        const { lands, next, times, more, ends } = act === 'burst' ? nums.burst : nums.weave, all = times + (this.weak ? more : 0), last = lands + this.landed * next;
        if (this.landed < all - 1 && now >= last + 0.05) { this.landed++; const odd = this.landed % 2 === 1; if (act === 'burst') this.volley(next - 0.05, odd); else this.layer(next - 0.05, odd); }
        else if (now >= last + ends) this.rested();
        break;
      }
      case 'dart': {
        const { first, every, warns, runs, times, more, ends } = nums.dart, all = times + (this.weak ? more : 0), snips = first + this.landed * every;
        if (now < snips - warns) this.look(0.3);
        if (this.at(snips - warns)) this.dart();
        if (this.at(snips - runs)) this.did('dash', this, this.facing);
        if (now >= snips - runs && now < snips) this.go(this.facing, this.dash / runs);
        if (now >= snips + (this.landed < all - 1 ? 0.12 : ends)) { if (this.landed < all - 1) this.landed++; else this.done(); }
        break;
      }
      case 'hem': if (now >= nums.hem.lands + nums.hem.ends) this.rested(); break;
      case 'shade': this.look(); if (this.at(shade.cuts)) this.cuts(); if (now >= shade.lasts) this.done(); break;
    }
  }

  /** The needle goes on, and ties the first one it meets. */
  private thrown() {
    const { flies } = this;
    if (!flies) return;
    const was = flies.at;
    flies.at += THROW.speed / steps(1);
    const caught = this.people.map(p => ({ p, ...inLane(flies.from, flies.way, p) })).filter(({ p, along, aside }) => !p.dodge && along > was - 0.4 && along < flies.at + 0.2 && Math.abs(aside) < THROW.wide + 0.2).sort((a, b) => a.along - b.along)[0];
    if (caught) this.tie(caught.p);
    if (caught || flies.at >= THROW.long) { this.flies = null; if (!caught) this.did('missed', ahead(flies.from, flies.way, THROW.long)); }
  }
  private tie(a: Player) {
    const { tie } = MANTIS, { land } = this.adventure;
    const b = this.people.filter(p => p !== a && far(p, a) < 8).sort((p, q) => far(p, a) - far(q, a))[0] ?? null;
    let button: Spot | null = null;
    if (!b) {
      // To one side of them, so that the thread is easy to lay across her cut.
      const across = wayTo(this, a), first = this.adventure.random() < 0.5 ? 1 : -1;
      for (const turn of [1.57, 1.1, 2, 0.7]) for (const side of [first, -first]) { const at = ahead(a, across + side * turn, tie.button); if (!button && land.isFree(at.x, at.z, 0.7) && far(at, this) > 2.4) button = at; }
      button ??= ahead(a, across, 3);
    }
    const other = b ?? button!, { strands, holds } = THREAD, foes = [this.holding({ get x() { return (a.x + other.x) / 2; }, get z() { return (a.z + other.z) / 2; } }, THREAD.knot), ...(button ? [this.holding(button, THREAD.button)] : [])];
    this.thread = { a, b, button, until: this.step + steps(holds), strands, of: strands, foes, hits: new Map() };
    for (const foe of foes) addFoe(this.adventure, foe);
    // The other end moves when it is a person, so it is looked at again at every step.
    const hold = (p: Player, to: Spot) => land.tethers.set(p, { get x() { return to.x; }, get z() { return to.z; }, long: tie.long });
    hold(a, other); if (b) hold(b, a);
    this.did('tie', a);
  }
  /** A part of the thread that can be hit. Only blows and shots count: what burns on along with them does nothing to it. */
  private holding(at: Spot, radius: number): Foe {
    return { aside: true, get x() { return at.x; }, get z() { return at.z; }, radius, harm: () => {}, hit: (player, _damage, dir, _stagger, thrown) => {
      const { thread } = this;
      if (!thread || this.step - (thread.hits.get(player.id) ?? -Infinity) < steps(THREAD.every)) return;
      // A wide swing at her that only brushes it leaves it whole, or nobody would ever get her to cut it herself.
      if (!thrown && Math.abs(turnTo(dir, wayTo(player, at))) > THREAD.meant) return;
      thread.hits.set(player.id, this.step); thread.strands--;
      const spot = { x: at.x, z: at.z };
      if (thread.strands > 0) { this.did('fray', spot); this.share(); return; }
      this.untie('snap', spot);
      // She has to thread her needle again first.
      this.wait('tie', MANTIS.tie.again); this.share();
    } };
  }
  protected untie(why: string, where?: Spot) { if (!this.thread) return; const { a, b, foes } = this.thread, at = where ?? { x: a.x, z: a.z }; for (const foe of foes) removeFoe(this.adventure, foe); this.adventure.land.tethers.delete(a); if (b) this.adventure.land.tethers.delete(b); this.thread = null; this.did(why, at); this.share(); }
  /** Tied people feel each other's hits. */
  protected override hurt(p: Player, damage: number, from: Spot, push: number) {
    const hit = super.hurt(p, this.gentle ? Math.round(damage * GENTLE.hits) : damage, from, push), { thread } = this;
    if (hit && thread?.b && (p === thread.a || p === thread.b)) { const other = p === thread.a ? thread.b : thread.a; if (!isDown(this.adventure, other)) hurtPlayer(this.adventure, other, Math.round(damage * MANTIS.tie.shares), wayTo(p, other), 0); }
    return hit;
  }

  /** How much health a shadow has, and how long one stays, in seconds. */
  protected get shadeOf(): { readonly health: number; readonly fades: number } { return MANTIS.shade; }
  /** The moment when her scissors cut a shadow loose. */
  protected cuts() { this.cut(this.target); }
  protected cut(target: Player | null, { at: where, health = this.shadeOf.health }: { at?: Spot; health?: number } = {}) {
    const { adventure } = this;
    if (!target || !this.people.includes(target)) return;
    const at = ahead(target, wayTo(this, target) + 0.9, 1.1), spot = where ?? (adventure.land.isFree(at.x, at.z) ? at : { x: target.x, z: target.z }), { radius } = MANTIS.shade;
    const shade: Shade = { id: ++this.shadeId, ...spot, of: target, facing: wayTo(spot, target), health, full: health, age: 0, swing: -1, free: freeAt(adventure, target), foe: { get x() { return shade.x; }, get z() { return shade.z; }, get facing() { return shade.facing; }, radius, hit: (player, damage) => {
      shade.health = Math.max(0, shade.health - damage);
      const back = { ...ahead(shade, wayTo(player, shade), 0.35) };
      if (adventure.land.isFree(back.x, back.z)) { shade.x = back.x; shade.z = back.z; }
      this.flinches(shade, damage);
      this.did('shadehit', shade, undefined, player);
      if (!shade.health) this.fade(shade);
    } } };
    this.shades.push(shade);
    addFoe(adventure, shade.foe);
    this.did('shade', spot);
  }
  /** Somebody hit it. */
  protected flinches(_shade: Shade, _damage: number) {}
  protected fade(shade: Shade) { if (!this.shades.includes(shade)) return; removeFoe(this.adventure, shade.foe); this.shades = this.shades.filter(s => s !== shade); this.did('faded', shade); }

  protected override always() {
    if (LARGE.on && LARGE.next && (this.act === 'wait' || this.act === 'walk')) this.rest = 0;
    this.thrown();
    const { sew, tie } = MANTIS, { adventure, thread } = this;
    if (thread) {
      const [a, b] = this.line!, gone = (p: Player) => !adventure.players.has(p.id) || isDown(adventure, p);
      if (this.step >= thread.until || gone(thread.a) || (thread.b && gone(thread.b))) this.untie('untied');
      // Tied from further away, or knocked away since: the thread pulls them together.
      else if (far(a, b) > tie.long + 0.05) for (const [p, to] of [[thread.a, b], ...(thread.b ? [[thread.b, a]] as const : [])] as [Player, Spot][]) {
        const body = { x: p.x, z: p.z, facing: 0 }, way = wayTo(p, to), much = Math.min(tie.reels / steps(1), far(a, b) - tie.long) * steps(1) / WALK_SPEED;
        adventure.land.walk(body, { dx: Math.sin(way) * much, dz: Math.cos(way) * much }); adventure.moveTo(p, body.x, body.z);
      }
    }
    this.shots = this.shots.filter(s => {
      const was = s.at;
      s.at += this.nums.burst.speed / steps(1);
      for (const p of this.people) { const { along, aside } = inLane(s.from, s.way, p); if (!s.met.has(p.id) && along > was - 0.2 && along < s.at + 0.2 && Math.abs(aside) < this.nums.burst.wide + EDGE) { s.met.add(p.id); this.hurt(p, this.nums.burst.hurts, s.from, 0.8); } }
      return s.at < this.nums.burst.long;
    });
    this.seams = this.seams.filter(s => {
      const was = s.at;
      s.at += sew.speed / steps(1);
      for (const p of this.people) { const { along, aside } = inLane(s.from, s.way, p); if (!s.met.has(p.id) && along > was - 0.3 && along < s.at + 0.3 && Math.abs(aside) < sew.wide + 0.25) { s.met.add(p.id); this.hurt(p, HEAVY, ahead(p, s.way + (aside < 0 ? 1 : -1) * 1.57, 1), 0.8); } }
      return s.at < sew.long;
    });
    for (const shade of [...this.shades]) this.shadows(shade);
  }
  /** One step of a shadow. */
  protected shadows(shade: Shade) {
    const { shade: own } = MANTIS, { adventure } = this;
    shade.age++;
    if (shade.age > steps(this.shadeOf.fades) || !adventure.players.has(shade.of.id) || isDown(adventure, shade.of)) { this.fade(shade); return; }
    if (shade.age < steps(0.7)) return;
    const free = freeAt(adventure, shade.of), swung = free > shade.free, way = wayTo(shade, shade.of);
    shade.free = free;
    if (shade.swing >= 0) { if (++shade.swing > steps(own.waits)) shade.swing = -1; return; }
    shade.facing += Math.min(0.25, Math.max(-0.25, turnTo(shade.facing, way)));
    if (swung && far(shade, shade.of) < own.reach + 1.2) {
      shade.swing = 0;
      this.warn({ shape: 'wedge', x: round(shade.x), z: round(shade.z), way: round(shade.facing), radius: own.reach, arc: own.arc }, own.lands, m => { if (this.shades.includes(shade)) { this.hurtIn(m, LIGHT, 0.8, m); this.did('slash', m, shade.facing); } }, { loose: true, others: true, look: 'shade' });
    } else if (far(shade, shade.of) > own.near) adventure.land.walk(shade, { dx: Math.sin(way) * own.speed / 4.4, dz: Math.cos(way) * own.speed / 4.4 });
  }
  protected override ends() { this.seams = []; this.shots = []; this.flies = null; this.untie('untied'); for (const shade of [...this.shades]) this.fade(shade); }
}

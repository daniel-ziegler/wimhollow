// Imps and other small enemies: how they wander, chase, pounce and get hurt. combat.ts runs them, and other features
// can call spawnFoe(). Each kind has its numbers, and behavior of its own, in kinds/. Imps were first, so "imp" here means any kind.
// They live only in memory, because they move all the time. After a restart there are new ones.
import { heavyOf, type Sung } from './sung';
import type { Pull } from './gather';
import { isMildAt, mildOf } from './kinds/dread';
import { atOnce, type Fit } from './kinds/for-few';
import { STUNNED } from './stopped';
import type { Adventure } from '../adventure';
import { PLAYER_RADIUS, STEP_MS, WALK_SPEED } from '../config';
import type { Thing } from '../things';
import type { Player } from '../world';
import { CAIRNS_REACH } from './cairns';
import { overBridge } from '../brook';
import { isByCook } from '../cook';
import { isAtWaystone } from '../waystones';
import { fedOf } from './fed';
import { lureOf } from './lure';
import { grudgesOf } from './grudges';
import { QUICK, type Hit } from './kinds/kind';
import { pushLeft, shorter, pushedBy, type Push } from './kinds/shared-push';
import { alongThrow, endOf, type Thrown } from './kinds/thrown';
import { blowOf, fullHealth, isLarge, isWinding, kindOf, LARGE, paceOf, type ImpKind } from './kinds';
import { HARDER, leadsBy } from './kinds/harder';
import { tempoOf, weightOf } from './kinds/tells';
import { REMADE } from './kinds/remade';
import { easeOut, roam, roomAt, wayRound } from './kinds/roomy';
import { reachOf } from './puzzle-board';
import { reactsOf } from './reacts';
import { isFrom } from './kinds/ranks';
import { ALL_GARDENS } from './puzzle-places';
import { REACH, SHOOTS, wayTo, type Way } from './out-of-reach';
import { straight, wayAround } from './way';
import { clearance, drift, goesAt, roomFor, STEPS_CLEAR } from './elbow-room';
import { holdTurn, looksAway, turnsSlowly } from './kinds/turning';
import { far, round } from '../numbers';
import { isHome } from '../homes';
import { inLamplight } from '../spirit-lamp';
import { isKept, NIGHT, nightNow, safeGround } from './night';

export { IMP } from './kinds/imp';

/** The browser gets the place in this list, so add new ones at the end. */
export const IMP_STATES = ['sprout', 'idle', 'chase', 'wind', 'pounce', 'tired', 'hurt', 'dead', 'lurk', 'peek', 'rush', 'slash', 'gather', 'bounce', 'tumble', 'swell', 'scoot', 'stunned', 'crouch', 'spring', 'snarl', 'snap', 'peel', 'brace', 'toot', 'blow', 'plug', 'topple', 'emerge', 'slap', 'dive', 'dizzy'] as const;
export type ImpState = (typeof IMP_STATES)[number];

/** Whom Tiptoe Fritters hide people from, and how near they notice them anyway, in tiles. */
export const SMALL: ReadonlySet<ImpKind> = new Set<ImpKind>(['imp', 'cub', 'totter', 'whirl', 'bellstilt', 'netter', 'mender']), BUMPS = 0.9;

/** What a feature can tell an imp to do. */
export interface ImpOrders {
  /** One of the group's things. It goes for this, and for whoever hits it until they get away. Read again on every step, so it may change. */
  goal: { x: number; z: number };
  /** How far from the goal it stops to attack it. Usually 1.6. With 0 it only walks there. */
  reach?: number;
  /**
   * How to get to someone it can't walk straight to. With a `reach` over 0, something has to be broken there first: it
   * pounces at that, and `bite` is called. null: straight at them.
   */
  around?(imp: Imp, who: { x: number; z: number }): { x: number; z: number; reach: number } | null;
  /** A pounce landed on the goal, or on what `around` said to break. */
  bite?(imp: Imp): void;
  /** People beat it. Not called for removeImp(). */
  died?(imp: Imp): void;
}

export interface Imp {
  readonly id: number;
  readonly kind: ImpKind;
  /** Its step on the ladder, see kinds/ranks.ts. 0: a plain one. */
  readonly rank: number;
  x: number; z: number; facing: number;
  vx: number; vz: number;
  hp: number;
  state: ImpState;
  /** When this state began. */
  since: number;
  /** Which way it pounces. */
  dir: number;
  /** Who it goes for, by player id: whoever hit it last, or someone it saw. null: nobody, so it goes for its goal or wanders. */
  target: number | null;
  /** Hits taken since it last got its breath back. */
  row: number;
  /** Nothing stops it until it has attacked. See `temper` in kinds/kind.ts. */
  mad: boolean;
  bitten: boolean;
  /** What stands in its way to someone, while it pounces at that. */
  barrier: { x: number; z: number } | null;
  /** Which way round a garden it is going: 1, -1, or 0 when nothing is in the way. */
  side: number;
  /** Where it lives, which never moves. It goes after people only around here, see LEASH. */
  home: { x: number; z: number };
  /** One of the extra ones that come for the night, see dens.ts. */
  night?: true;
  /** When it wanders off for good, once the night ends, and where to right now. */
  leaves?: number;
  going?: { x: number; z: number; until: number; since: number } | undefined;
  /** It waits around this person, who is on safe ground: where it strolls, until when, and when it notices that they came out. */
  prowl?: { id: number; x: number; z: number; until: number; notices: number | null } | undefined;
  /** It gave up on someone and walks home. Only a hit stops it. */
  returning: boolean;
  /** Nobody it is after can be reached since then, and where it was, see out-of-reach.ts. */
  stuck?: { since: number; x: number; z: number; /** So long of that it was stunned, thrown about or busy with an attack, in milliseconds. */ held: number } | undefined;
  /** So it goes home and gets well, and only somebody it can get to brings it back. until: how long it still looks at whoever shoots it, and where they are. */
  shuns?: { until: number; x: number; z: number; /** What it got back since the browsers last heard. */ got: number } | undefined;
  /** When it last did that. */
  gaveUp?: number;
  /** When someone last hit it. */
  provoked: number;
  /** Wind on it slows it down to this part of its speed, see stacks.ts. */
  slowed?: number;
  /** The same for how fast it winds up and gets over an attack. */
  heavy?: number;
  /** What the songs of a harp do to it, see harp.ts. */
  sung?: Sung | undefined;
  /** What `heavy` was as it began what it does now. It stays so until that is over, so that nothing jumps and the ground shows the right moment. */
  held?: number | undefined;
  /** Between these two moments roots hold it where it is. It can still turn, attack and shoot. */
  rooted?: { from: number; until: number };
  /** The last throw by a hit, see kinds/thrown.ts. It goes that way until `isThrown` says no. */
  thrown?: Thrown;
  /** Who pushed it lately, and how far, see kinds/shared-push.ts. */
  pushes?: Push[];
  /** It does nothing of its own, for looking at blows (situation.ts). */
  rests?: boolean;
  /** Goes around whatever is between it and whom it chases, such as up the stairs of a camp on a hill. Others run straight at them. */
  climbs?: boolean;
  /** It fell before and got up again, so it gives nothing any more. Otherwise a bed that grows back would be the best place to gather. */
  regrown?: boolean;
  /** It drops what one of this rank does, where a camp's chest is the reward for how strong it is. */
  dropsAs?: number;
  /** How long it is stunned, and when it can be stunned again. */
  stun: { ms: number; again: number; /** When the last one ended, or will. */ over: number };
  /** Where it walks to get around something on the way home, and until when. */
  via: { x: number; z: number; until: number } | null;
  stroll: { x: number; z: number; until: number };
  readonly orders: ImpOrders | null;
  /** Which parts it is made of, for a kind that has some. */
  form: number;
  /** A supporter made it stronger for a while: so many times the harm, so many times as fast on its feet (pace) and with its attacks (haste), and only this part of every blow hurts it (tough). See tending.ts. */
  vigor?: { power: number; pace: number; haste: number; tough: number; until: number };
  /** So many times the usual health of its kind and step, see kinds/lasting.ts. */
  lasts?: number;
  /** It isn't a scary one, though others of its kind and step are, and its blows take only this part. See kinds/dread.ts. */
  /** What it is made easier by, for one or two people, see kinds/for-few.ts. */
  fit?: Fit;
  mild?: number;
  /** In a camp: for how many people it was made easier, see `ease` there. */
  eased?: number;
  /** The same object for all parts of one enemy. `band`: which of the wild ones it is. */
  readonly troupe: { band: unknown };
  /** How much of its whole health healers gave it back in this fight, see kinds/mender.ts. */
  mended?: number;
  /** For its kind's own think() to keep numbers in. */
  readonly memory: Record<string, number>;
  /** Everyone who hit it, by adventure.key(). Each of them can get a tuft. */
  readonly hitBy: Set<string>;
  /** Whose first hit it felt without seeing where it came from, and when, see `hides` in food.ts. */
  grazed?: Map<string, number>;
  /** Where it was lately, to judge a punch by what that player saw. */
  readonly trail: { at: number; x: number; z: number }[];
}

/**
 * When an enemy gives up. Each kind's `roam` says how far from its home people can be. Someone who stays within `close` of
 * it is followed `more` tiles further, and there it ends for good: it never sets a foot beyond that. Then it walks home and
 * gets `part` of its health back every `heals`. Whoever hits it can be hit back for `minds`, wherever they stand.
 * What still burns someone's enemy once they are further away than `lingers`, which no weapon reaches, isn't held against them,
 * so that nobody who ran away is followed for as long as it burns.
 * One that was sent somewhere, as in a raid, has no leash.
 */
export const LEASH = { more: 6, close: 3, minds: 3200, lingers: 16, heals: 200, part: 0.05, there: 2.5 } as const;
/** Thistle imps this near one that somebody harms, in tiles, go for that person at once. */
export const HELPS = 10;
/** So long after a hit that an enemy felt without seeing whose it was, what that hit set off, such as a burn, doesn't give anybody away. */
export const GRAZED = 1200;
/** How much of the Hollow is around a spot, from 0 in the forest to 1: people have left it below `people`, and a kind that `staysInHollow` keeps to where there is more than `enemy`. */
const HOLLOW_EDGE = { people: 0.5, enemy: 0.8 } as const;
/** It can give up in these. It ends an attack first. */
const FREE: ReadonlySet<ImpState> = new Set(['idle', 'chase', 'lurk', 'peek', 'rush', 'gather']);
/** lately: whoever tried to attack this recently still wants to. keeps: a blow or a few steps in between, up to this long, don't cost anybody their place. */
const ASKS = { lately: 100, keeps: 4000 };
/** What an attack begins with, and all that belongs to one. */
const BEGINS: ReadonlySet<ImpState> = new Set(['wind', 'peek', 'snarl', 'bounce', 'emerge', 'crouch']);
const ATTACKS: ReadonlySet<ImpState> = new Set([...BEGINS, 'pounce', 'slash', 'spring', 'snap', 'blow', 'slap']);

/** How long it winds up, in milliseconds. */
export const windOf = (imp: { readonly kind: ImpKind; readonly mad: boolean }) => kindOf(imp).wind * (imp.mad ? QUICK : 1);
/** After a stun, nothing stuns the same enemy again for this long, in milliseconds. So nobody can keep one from ever doing anything. */
export const STUN_AGAIN = 4000;
/** How long a mad one shakes off the hit that made it mad, in milliseconds. See `temper` in kinds/kind.ts. */
export const SHAKES = 400;
/** Imps stay this far from the edge of a fence puzzle, and leave anyone there alone, so that nobody is bitten while they think. */
const GARDEN_PEACE = 2.5;
/** One sent to something that stands closer than that may go there, but still not into the garden. */
const GARDEN_EDGE = 0.4;
export interface GardenSpot { x: number; z: number; reach: number }
/** How near a place is to a fence puzzle: 'in' where no imp ever goes, 'by' where it only goes for something that stands there. */
export function gardenAt(gardens: readonly GardenSpot[], at: { x: number; z: number }): 'in' | 'by' | null {
  const gap = Math.min(...gardens.map(g => far(g, at) - g.reach));
  return gap < GARDEN_EDGE ? 'in' : gap < GARDEN_PEACE ? 'by' : null;
}
/** The cairn puzzle counts as a garden too. */
export const gardensIn = (things: Iterable<Thing>): GardenSpot[] =>
  [...things].flatMap(t => { const garden = t.kind === 'garden' && ALL_GARDENS.find(g => g.id === t.state.board); return garden ? [{ x: t.x, z: t.z, reach: reachOf(garden) }] : t.kind === 'cairns' ? [{ x: t.x, z: t.z, reach: CAIRNS_REACH }] : []; });

/** The same for whoever asks at every step, without going through the thousands of other things of a world. */
export const gardensOf = (adventure: Adventure): GardenSpot[] => gardensIn([...adventure.land.ofKind('garden'), ...adventure.land.ofKind('cairns')]);

/** So many times as much harm as usual, while a supporter makes it stronger. */
export const vigorOf = (imp: Pick<Imp, 'vigor' | 'mild' | 'fit'>, now: number): number => (imp.vigor && now < imp.vigor.until ? imp.vigor.power : 1) * (imp.mild ?? 1) * (imp.fit?.harm ?? 1);
/** Which part of a blow hurts it, while a supporter makes it stronger. */
const toughOf = (imp: Pick<Imp, 'vigor'>, now: number): number => (imp.vigor && now < imp.vigor.until ? imp.vigor.tough : 1);
const KEEP_TRAIL = 700;
/** About how long ago people see enemies, for a hit that doesn't say it. */
export const SEEN_LATE = 130;
/** Whether a hit still carries it along. */
export const isThrown = (imp: Imp, now: number) => !!imp.thrown && now < imp.thrown.at + imp.thrown.ms;
/** How far to each side of straight ahead someone sees, in radians. */
const LOOKS = 1.25;
const TAU = Math.PI * 2, STEP = STEP_MS / 1000, STRIDE = WALK_SPEED * STEP;
/** For a blow that drags an enemy somewhere (`drag`): what it is pushed to go one tile, before its slide is over, and how long one that is thrown instead is on its way, in milliseconds. */
export const DRAG = { tile: 8, ms: 380 };
/** What an enemy is pushed to go one tile until its slide is over. */
const TILE_PUSH = 6.5;
/** How much of its speed an enemy that was hit keeps after a step. long: how long it slides, 1 as in the game. */
const slides = (long: number) => Math.exp(-TILE_PUSH * STEP / Math.max(0.05, long));
export const wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

/** The imps of one running world. */
export class Imps {
  readonly all = new Map<number, Imp>();
  private next = 1;
  private gardens: GardenSpot[] = [];
  /** Whether this is a dangerous night, and the ground where nobody goes, both from the last look(). */
  private isNight = false;
  private homes: ReadonlySet<string> = new Set();

  /** mayFight: whether an imp may go after someone. bite: a pounce reached someone. hurt: an attack of a kind's own did. facing: which way someone looks. */
  constructor(
    private readonly adventure: Adventure, private readonly mayFight: (p: Player, imp: Imp) => boolean, private readonly bite: (p: Player, imp: Imp) => void,
    private readonly hurt: (p: Player, imp: Imp, damage: number, dir: number, push?: number) => boolean,
    private readonly facing: (p: Player) => number,
    /** One enemy was thrown into another by this player. */
    private readonly bowl: (by: Player, imp: Imp, angle: number, hit: { damage: number; push: number }) => void,
    /** See `strikes` in kinds/kind.ts. seen: the moment that people see now. */
    private readonly strikes: (p: Player, seen: number) => boolean,
  ) {}

  /** Nobody goes after people in a safe home or beside the mushroom cook, except for those who were sent there, as in a raid. */
  private canFight(imp: Imp, p: Player) { return this.mayGoFor(imp, p) && !this.unseen(imp, p); }
  private mayGoFor(imp: Imp, p: Player) { return this.mayFight(p, imp) && !this.atGarden(p) && (imp.orders !== null || (!isHome(this.homes, p) && !isByCook(this.adventure.land, p))); }
  /** Whether what they ate hides them from it: until they attack it, bump into it, or a friend of its own calls it. */
  unseen(imp: Imp, p: Player): boolean {
    // Whoever wakes up at a waystone, or rests there, is left alone until they hit something, also by whoever they fought before.
    if (!imp.orders && imp.target !== p.id && far(imp, p) < 20 && isAtWaystone(this.adventure.land, p)) return true;
    return !!fedOf(p).hides && SMALL.has(imp.kind) && !isFrom('elite', imp.rank) && imp.target !== p.id && !imp.hitBy.has(this.adventure.key(p)) && far(imp, p) > BUMPS;
  }
  /** How far from its home it follows people, how soon it notices them, and how far away it loses them. All of it is more at night. */
  private ranges(imp: Imp): { roam: number; sight: number; lose: number } {
    const { roam, sight, lose } = kindOf(imp);
    return this.isNight && !imp.orders ? { roam: Math.max(roam, Math.min(NIGHT.most, roam * NIGHT.roam)), sight: sight ? sight * NIGHT.sight : NIGHT.wary, lose: lose * NIGHT.lose } : { roam, sight, lose };
  }
  /** Whether a place is so close to a fence puzzle that imps stay away from it. */
  atGarden(at: { x: number; z: number }) { return gardenAt(this.gardens, at) !== null; }

  /** Every enemy comes into the world here, except for the giants (bosses/, toad.ts), which a lamp can't shine on. breaks: it is a part of one that is there already, which may break apart in the light too. */
  spawn(x: number, z: number, orders: ImpOrders | null, kind: ImpKind = 'imp', rank = 0, lasts = 1, breaks = false, /** It is a part of a scary one, which it stays also outside the camps, see kinds/dread.ts. */ scary = false): Imp | null {
    const { land, now } = this.adventure;
    const own = kindOf({ kind, rank }), { room, form = 0 } = own;
    // Becca wants no enemies in the ruined market, so nothing appears in there, comes in or goes after anyone inside.
    if (!land.isFree(x, z) || land.inMarket(x, z) || (!breaks && inLamplight(land, { x, z })) || (!orders && isByCook(land, { x, z })) || (!orders && isHome(this.homes, { x, z })) || (room && roomAt(land, x, z) < room)) return null;
    const mild = !scary && isMildAt(land.map, kind, rank, { x, z }) ? mildOf(kind, rank) : null;
    if (mild && !breaks) lasts *= mild.health;
    const imp: Imp = {
      id: this.next++, kind, rank, x, z, facing: this.adventure.random() * TAU, vx: 0, vz: 0, hp: fullHealth(own, { form, lasts }, this.adventure.gear), state: 'sprout', since: now, dir: 0, target: null, row: 0, mad: false, bitten: false, barrier: null, side: 0,
      home: { x, z }, returning: false, provoked: -Infinity, stun: { ms: 0, again: 0, over: 0 }, via: null, stroll: { x, z, until: 0 }, orders, form, ...(lasts !== 1 && { lasts }), ...(mild && { mild: mild.harm }), troupe: { band: null }, memory: {}, hitBy: new Set(), trail: [],
    };
    this.all.set(imp.id, imp);
    return imp;
  }

  /** The other living parts of the same enemy. */
  private parts(imp: Imp): Imp[] { return [...this.all.values()].filter(o => o !== imp && o.troupe === imp.troupe && o.state !== 'dead'); }
  /** Those of them that have to be beaten too. */
  kin(imp: Imp): Imp[] { return this.parts(imp).filter(o => !kindOf(o).extra?.(o)); }
  private split(imp: Imp, form: number): Imp | null {
    const { x, z, orders, kind, rank, home } = imp, made = this.spawn(x, z, orders, kind, rank, imp.lasts, true, !imp.mild);
    if (!made) return null;
    const part: Imp = { ...made, form, home, ...(imp.mild && { mild: imp.mild }), ...(imp.fit && { fit: imp.fit }), stun: { ...imp.stun }, troupe: imp.troupe, ...(imp.night && { night: true as const }), target: imp.target, hitBy: new Set(imp.hitBy) };
    this.all.set(part.id, part);
    this.set(part, 'tumble');
    return part;
  }

  set(imp: Imp, state: ImpState) {
    imp.state = state; imp.since = this.adventure.now; imp.held = imp.vigor && this.adventure.now < imp.vigor.until ? heavyOf(imp) * imp.vigor.haste : heavyOf(imp);
    // It has attacked, so hits can stop it again.
    if (state === 'tired') { imp.row = 0; imp.mad = false; }
  }

  /** Those that would attack, if they looked at whom they are after. So they turn to them, whatever else they were doing. */
  private readonly comesRound = new Set<Imp>();
  /** Since when each has waited for its turn to attack, and when it last tried to. */
  private readonly asks = new WeakMap<Imp, { since: number; last: number }>();
  /** Whether it has to wait before it begins to attack, because enough others attack the same person, or have waited longer. Only while new versions are tried, see remade.ts. */
  private waits(imp: Imp, state: ImpState): boolean {
    if (!REMADE.on || imp.target === null || !BEGINS.has(state) || !(FREE.has(imp.state) || imp.state === 'toot' || imp.state === 'hurt')) return false;
    const at = this.target(imp);
    if (imp.state === 'chase' && at && looksAway(imp, at)) { this.comesRound.add(imp); return true; }
    if (this.attacks(imp)) return this.isTheirTurn(imp);
    const { now } = this.adventure, asked = this.asks.get(imp), ask = { since: asked && now - asked.last < ASKS.keeps ? asked.since : now, last: now };
    const others = [...this.all.values()].filter(o => o !== imp && o.target === imp.target && o.state !== 'dead');
    const first = others.filter(o => { const other = this.asks.get(o); return !this.attacks(o) && other && now - other.last <= ASKS.lately && (other.since < ask.since || (other.since === ask.since && o.id < imp.id)); });
    const waits = others.filter(o => this.attacks(o)).length + first.length >= atOnce(imp);
    if (waits) this.asks.set(imp, ask); else this.asks.delete(imp);
    return waits;
  }
  /** Whether as many others as may already attack the person it is after. */
  private isTheirTurn(imp: Imp, who = imp.target): boolean {
    if (!REMADE.on || who === null) return false;
    return [...this.all.values()].filter(o => o !== imp && o.target === who && this.attacks(o)).length >= atOnce(imp);
  }
  private attacks(imp: Imp): boolean { return ATTACKS.has(imp.state) || (imp.kind === 'whirl' && imp.state === 'rush'); }
  /** It goes for this person from now on. In the middle of an attack it finishes that first if as many as may already attack them, except after a taunt. */
  turnTo(imp: Imp, who: number) {
    if (imp.shuns) return;
    const was = this.target(imp);
    if (this.adventure.gear && was && was.id !== who && this.attacks(imp) && this.canFight(imp, was) && this.isTheirTurn(imp, who) && !grudgesOf(this.adventure).tauntOn(imp.id)) return;
    imp.target = who;
  }

  /** Where it was at a moment, for someone who saw it late. */
  static at(imp: Imp, when: number): { x: number; z: number } {
    const { trail } = imp, next = trail.findIndex(spot => spot.at >= when);
    if (next <= 0) return trail.at(next) ?? imp;
    // Between two steps too: a fast one goes a third of a tile in each.
    const a = trail[next - 1]!, b = trail[next]!, share = (when - a.at) / (b.at - a.at);
    return { x: a.x + (b.x - a.x) * share, z: a.z + (b.z - a.z) * share };
  }

  /** The same for whoever threw it with a blow: they saw that the moment it landed, and so before the server knew. */
  static seenBy(imp: Imp, who: number, when: number): { x: number; z: number } {
    const { thrown } = imp;
    return thrown?.by === who && when >= thrown.saw && when < thrown.at + thrown.ms ? alongThrow(thrown.from, thrown.to, (when - thrown.saw) / thrown.ms) : Imps.at(imp, when);
  }

  /** It goes for someone who didn't hit it. Returns whether that is news to it. */
  rouse(imp: Imp, player: Player): boolean {
    if (imp.target !== null || !this.mayGoFor(imp, player) || !FREE.has(imp.state) || (imp.gaveUp !== undefined && (imp.shuns || this.adventure.now - imp.gaveUp < REACH.soon) && this.way(imp, player) === 'none')) return false;
    imp.shuns = undefined;
    imp.target = player.id; imp.returning = false; imp.provoked = this.adventure.now;
    if (imp.state === 'idle') this.set(imp, 'chase');
    return true;
  }

  /** Thistle imps stand by each other: the others near one that this person just harmed. Those who are after them already stay on them, like the one that was hit. Returns those who still have to be roused. */
  friendsOf(imp: Imp, player: Player): Imp[] {
    if (imp.kind !== 'imp') return [];
    const near = [...this.all.values()].filter(o => o !== imp && o.kind === 'imp' && !o.orders && o.state !== 'dead' && far(o, imp) <= HELPS);
    for (const o of near) if (o.target === player.id) o.provoked = this.adventure.now;
    return near.filter(o => o.target === null);
  }

  /** Someone hit it. `angle` is the way it is pushed. */
  strike(imp: Imp, angle: number, hit: { damage: number; push: number; still?: boolean; drag?: boolean; pulls?: Pull; soft?: boolean; light?: 'light' | 'last'; fromBack?: boolean }, far = false, /** Who, where they saw it, and at which moment. */ saw: { by: number; x?: number; z?: number; when?: number } = { by: 0 }): number {
    const own = kindOf(imp), blow = { ...hit, far }, comes = own.takes?.(imp, angle, blow) ?? hit.damage, toughness = toughOf(imp, this.adventure.now), took = comes > 0 && toughness < 1 ? Math.max(1, Math.round(comes * toughness)) : comes;
    imp.hp = Math.max(0, imp.hp - took);
    // It goes on home, and nothing from over there stops it.
    if (this.shrugs(imp, saw.by) && imp.hp > 0) return took;
    imp.row++;
    imp.returning = false; imp.provoked = this.adventure.now;
    const dead = imp.hp === 0, maddened = imp.row >= own.temper;
    // A blow that beats it throws it away like any other.
    if (hit.pulls && !dead) hit = { ...hit, push: hit.pulls.tiles * DRAG.tile, drag: true };
    // Whoever is stunned stays stunned, where it is.
    const drag = !dead && hit.drag, way = drag ? hit.pulls?.way ?? angle : angle;
    if (drag && imp.state === 'stunned') { imp.vx = Math.sin(way) * hit.push * 1.5; imp.vz = Math.cos(way) * hit.push * 1.5; }
    if (!dead && imp.state === 'stunned') return took;
    if (own.thrown) {
      // What is left of a heavy blow by then may only be a light one.
      const { now, land } = this.adventure, left = drag ? 1 : pushLeft(imp.pushes, saw.by, now, true), goes = !dead && !hit.pulls && this.held(imp) ? null : drag ? (hit.push > 0 ? { tiles: hit.push / DRAG.tile, ms: DRAG.ms, flies: false } : null) : own.thrown({ ...hit, push: hit.push * left }), when = saw.when ?? now - SEEN_LATE, from = saw.x === undefined || saw.z === undefined ? Imps.at(imp, when) : { x: saw.x, z: saw.z };
      if (goes) {
        const { tiles, ms } = shorter(goes, left), { x, z, short } = endOf(land, from, way, tiles);
        if (!drag) imp.pushes = pushedBy(imp.pushes, saw.by, tiles, now);
        imp.thrown = { ...goes, tiles, ms, from, to: { x, z }, at: now, by: saw.by, saw: when, short, met: new Set() };
      }
      const next = dead ? 'dead' : goes ? own.struck?.(imp, angle, imp.state, { ...blow, push: drag ? 0 : blow.push * left }, this.adventure.gear, fullHealth(own, imp, this.adventure.gear)) ?? 'hurt' : imp.state === 'idle' ? 'chase' : true;
      if (next !== true) { imp.barrier = null; this.set(imp, next); }
      return took;
    }
    if (hit.light && !dead) { this.brush(imp, angle, { ...blow, far: false }, hit.light, maddened); return took; }
    const tough = !dead && (own.steady?.(imp) || !drag && imp.mad && imp.state !== 'tired');
    const push = hit.still ? 0 : dead ? own.killPush : drag ? hit.push : tough ? 1 : maddened ? Math.max(hit.push, own.madPush) : hit.push;
    const reacts = reactsOf(imp.kind), { pushed = 1, slips = 0 } = own.power ?? {}, shared = dead || drag ? 1 : pushLeft(imp.pushes, saw.by, this.adventure.now), goes = push * (dead ? reacts.flies : drag ? 1 : reacts.push * pushed * shared);
    if (goes > 0 && !dead && !drag) imp.pushes = pushedBy(imp.pushes, saw.by, goes / TILE_PUSH, this.adventure.now);
    // A nimble one goes off to one side.
    const off = dead || drag ? way : angle + (slips && imp.row % 2 ? slips : -slips);
    imp.vx = Math.sin(off) * goes; imp.vz = Math.cos(off) * goes;
    if (tough) return took;
    const special = dead ? null : own.struck?.(imp, angle, imp.state, blow, this.adventure.gear, fullHealth(own, imp, this.adventure.gear)) ?? null;
    if (special) { if (special !== true) this.set(imp, special); return took; }
    // Whoever hits it from behind stays behind it.
    if (!turnsSlowly(imp) && !own.keepsLooking && !hit.fromBack) imp.facing = angle + Math.PI;
    imp.mad = maddened;
    imp.barrier = null;
    this.set(imp, dead ? 'dead' : 'hurt');
    // As far as ever, in less or more time. At 0 it is there in one step.
    if (!dead) { const k = slides(reacts.slide), much = slides(1) / (1 - slides(1)) * (1 - k) / k; imp.vx *= much; imp.vz *= much; }
    return took;
  }

  /** The beam of a staff hurts it, and hardly more: it is never pushed, and goes on with any attack. While it only walks, the last pulse of a cast makes it flinch, and so does the one that is too much for it (`temper`), after which it strikes back. */
  private brush(imp: Imp, angle: number, blow: Hit, light: 'light' | 'last', maddened: boolean) {
    const own = kindOf(imp), { vx, vz } = imp, special = own.struck?.(imp, angle, imp.state, blow, this.adventure.gear, fullHealth(own, imp, this.adventure.gear)) ?? null;
    imp.vx = vx; imp.vz = vz;
    if (special) { if (special !== true) this.set(imp, special); return; }
    if ((imp.state !== 'chase' && imp.state !== 'idle') || imp.mad || own.steady?.(imp) || !(light === 'last' || maddened)) return;
    imp.mad = maddened; imp.barrier = null; imp.vx = imp.vz = 0;
    this.set(imp, 'hurt');
  }

  /** Harm that comes on top of a blow, such as a burn. It pushes nobody and stops nothing. minds: whether it is held against someone. by: who did it. Returns whether that was the end of it. */
  sting(imp: Imp, damage: number, minds = true, by = 0): boolean {
    if (minds && !this.shrugs(imp, by)) { imp.returning = false; imp.provoked = this.adventure.now; }
    if (kindOf(imp).covered?.(imp)) return false;
    imp.hp = Math.max(0, Math.round((imp.hp - damage) * 10) / 10);
    if (imp.hp > 0) return false;
    imp.barrier = null;
    this.set(imp, 'dead');
    return true;
  }
  /** Holds it on the spot. Returns false for one that was stunned a moment ago. rests: how long after the last one it can be stunned by this, if it isn't as usual. */
  stun(imp: Imp, ms: number, rests?: number): boolean {
    const { now } = this.adventure;
    // `rests` comes only with lightning, which stuns by itself every few hits.
    if (rests !== undefined && kindOf(imp).finishes?.has(imp.state)) return false;
    if (imp.state === 'dead' || imp.state === 'sprout' || now < (rests === undefined ? imp.stun.again : imp.stun.over + rests)) return false;
    imp.stun = { ms, again: now + ms + STUN_AGAIN, over: now + ms };
    imp.vx = imp.vz = 0; imp.barrier = null; imp.thrown = undefined;
    this.set(imp, 'stunned');
    for (const stops of STUNNED) stops(this.adventure, imp);
    return true;
  }

  /** Holds its feet for so long, once whatever drags it there is over, while it can still do everything else. */
  root(imp: Imp, after: number, ms: number) { const from = this.adventure.now + after; imp.rooted = { from, until: Math.max(from + ms, imp.rooted?.until ?? 0) }; }
  private held({ rooted }: Imp) { const { now } = this.adventure; return !!rooted && now >= rooted.from && now < rooted.until; }

  /** Throws it through the air to a place, where it lies dizzy for a while. Unlike a stun this always works, and only what is dug in or behind a shell stays where it is. Large ones stay on the ground too, and stagger for a moment. */
  toss(imp: Imp, to: { x: number; z: number; short: boolean }, ms: number, dizzy: number): boolean {
    const { now } = this.adventure;
    if (imp.state === 'dead' || imp.state === 'sprout' || kindOf(imp).covered?.(imp)) return false;
    if (isLarge(imp)) { this.stun(imp, LARGE.staggers); return false; }
    imp.stun = { ms: ms + dizzy, again: now + ms + dizzy + STUN_AGAIN, over: now + ms + dizzy };
    imp.vx = imp.vz = 0; imp.barrier = null;
    this.set(imp, 'stunned');
    imp.thrown = { tiles: far(imp, to), ms, flies: false, from: { x: imp.x, z: imp.z }, to: { x: to.x, z: to.z }, at: now, by: 0, saw: now, short: to.short, met: new Set(), aloft: true };
    return true;
  }

  /** Finds the gardens and homes again, and whether it is night. Call it before step(). */
  look() {
    this.gardens = gardensOf(this.adventure);
    this.homes = safeGround(this.adventure); this.isNight = nightNow(this.adventure) !== null;
  }

  /** How many may still look for a new way in this step. */
  private looks = 0;
  /** The radius of the largest one there is. */
  private widest = 0;
  step() {
    this.looks = 2;
    this.widest = 0; for (const imp of this.all.values()) this.widest = Math.max(this.widest, kindOf(imp).radius);
    for (const imp of this.all.values()) {
      if (this.adventure.gear) this.resent(imp);
      const was = { facing: imp.facing, dir: imp.dir };
      if (!this.leash(imp)) this.think(imp);
      holdTurn(imp, was, STEP, this.target(imp), this.comesRound.delete(imp));
      // What throws it back does so as far as ever.
      const pace = this.held(imp) ? 0 : imp.state === 'hurt' || imp.state === 'dead' || imp.state === 'stunned' ? 1 : (imp.slowed ?? 1) * (imp.sung?.walks ?? 1) * (imp.state === 'chase' && this.adventure.now < (imp.vigor?.until ?? 0) ? imp.vigor!.pace : 1);
      if (imp.thrown && isThrown(imp, this.adventure.now)) {
        // Straight to where it ends, also from a little further on, where it was by the time the server heard of the blow.
        const { at, ms, to, aloft } = imp.thrown, left = 1 - (this.adventure.now - at) / ms, share = 1 - (Math.max(0, left - STEP_MS / ms) / left) ** (aloft ? 1 : 2);
        imp.vx = (to.x - imp.x) * share / STEP; imp.vz = (to.z - imp.z) * share / STEP;
        this.move(imp, imp.vx * STEP, imp.vz * STEP);
        if (left <= STEP_MS / ms) imp.vx = imp.vz = 0;
      } else this.move(imp, imp.vx * STEP * pace, imp.vz * STEP * pace);
      goesAt(imp);
      if (imp.state !== 'dead' && imp.state !== 'pounce' && imp.state !== 'scoot' && imp.state !== 'sprout' && imp.state !== 'slash' && !(imp.thrown?.aloft && isThrown(imp, this.adventure.now))) this.giveWay(imp);
      const { now } = this.adventure;
      imp.trail.push({ at: now, x: imp.x, z: imp.z });
      while (imp.trail[0]!.at < now - KEEP_TRAIL) imp.trail.shift();
      if (imp.state === 'dead' && now - imp.since > kindOf(imp).dead * Math.max(1, reactsOf(imp.kind).fall)) this.all.delete(imp.id);
    }
  }

  /** It goes for whoever it has the biggest grudge against. That ends where its leash does, but a taunt pulls it along, also from its way home. */
  private resent(imp: Imp) {
    const grudges = grudgesOf(this.adventure), taunted = grudges.tauntOn(imp.id) !== undefined;
    // The smell of a sausage counts for more than a grudge, but not for more than a taunt.
    const smells = !taunted && imp.target !== null && SMALL.has(imp.kind) && !isFrom('elite', imp.rank) ? lureOf(imp, this.adventure.players.values(), p => this.mayGoFor(imp, p) && this.keeps(imp, p)) : undefined;
    const who = smells ?? grudges.against(imp.id);
    if (!who || imp.going || !this.mayGoFor(imp, who) || imp.state === 'dead' || !(taunted || (!imp.returning && this.keeps(imp, who)))) return;
    if (taunted) imp.shuns = undefined;
    this.turnTo(imp, who.id);
    if (!taunted) return;
    imp.provoked = this.adventure.now; imp.returning = false;
    if (imp.state === 'idle') this.set(imp, 'chase');
  }

  /** Whether a spot is out of the Hollow for one that never leaves it. */
  private leavesHollow(imp: Imp, at: { x: number; z: number }, edge: number): boolean {
    const hollow = this.adventure.land.map.wild?.hollow;
    return !!kindOf(imp).staysInHollow && !imp.orders && !!hollow && hollow(imp.home.x, imp.home.z) > HOLLOW_EDGE.enemy && hollow(at.x, at.z) < edge;
  }
  /** Whoever just hit it, also from further away than it follows anybody, or a bow could shoot it from there for nothing. */
  private minds(imp: Imp, p: Player) { return p.id === imp.target && this.adventure.now - imp.provoked < LEASH.minds; }
  /** Whether it still goes after someone where they are now. */
  private keeps(imp: Imp, p: Player): boolean {
    if (this.adventure.land.inMarket(p.x, p.z)) return false;
    if (imp.orders) return true;
    const { roam, lose } = this.ranges(imp), out = far(p, imp.home), gap = far(p, imp);
    if (this.minds(imp, p)) return true;
    if (gap > lose || (this.isNight && isKept(this.adventure.land, p))) return false;
    return !this.leavesHollow(imp, p, HOLLOW_EDGE.people) && (out <= roam || (out <= roam + LEASH.more && gap <= LEASH.close));
  }
  /** Lets it give up on someone, and brings it home. Returns true when that was its step. */
  private leash(imp: Imp): boolean {
    if (imp.orders || imp.state === 'dead' || imp.state === 'sprout') return false;
    const { now } = this.adventure, isHit = now - imp.provoked < LEASH.minds;
    if (imp.leaves !== undefined && now >= imp.leaves && !isHit && FREE.has(imp.state)) { this.goAway(imp); return true; }
    if (imp.going) { imp.going = undefined; imp.returning = false; }
    if (imp.returning && imp.shuns) {
      imp.target = null;
      if (imp.state === 'stunned' || imp.state === 'hurt') return false;
      if (imp.state !== 'idle') this.set(imp, 'idle');
      if (now < imp.shuns.until) {
        this.heal(imp); imp.vx *= 0.6; imp.vz *= 0.6;
        imp.facing += wrap(Math.atan2(imp.shuns.x - imp.x, imp.shuns.z - imp.z) - imp.facing) * 0.4;
        return true;
      }
    }
    if (imp.returning) { this.goHome(imp); return true; }
    if (this.isNight && FREE.has(imp.state) && imp.state !== 'rush' && this.prowls(imp, isHit)) return true;
    if (!this.isNight) imp.prowl = undefined;
    if (imp.target === null) {
      if (imp.state !== 'idle') return false;
      this.heal(imp);
      if (far(imp, imp.home) > LEASH.there + (this.isNight ? NIGHT.strolls : 2)) imp.returning = true;
      return false;
    }
    if (!FREE.has(imp.state)) { if (SHOOTS.has(imp.kind) && this.attacks(imp)) imp.stuck = undefined; else if (imp.stuck) imp.stuck.held += STEP_MS; return false; }
    const who = this.target(imp);
    if (who && this.keeps(imp, who)) return this.shunned(imp, who, isHit);
    // A friend who fought it too, or whom it sees, is next.
    const { sight } = this.ranges(imp), next = [...this.adventure.players.values()].filter(p => p.id !== imp.target && this.canFight(imp, p) && this.keeps(imp, p) && (imp.hitBy.has(this.adventure.key(p)) || (far(p, imp) < sight && this.sees(imp, p))));
    if (next.length) {
      imp.target = next.sort((a, b) => far(a, imp) - far(b, imp))[0]!.id;
      if (this.attacks(imp) && this.isTheirTurn(imp)) this.set(imp, imp.state === 'rush' ? 'tired' : 'chase');
      return false;
    }
    // Out of breath first.
    if (imp.state === 'rush') { this.set(imp, 'tired'); return false; }
    this.calm(imp); imp.returning = true;
    return true;
  }
  private readonly ways = new WeakMap<Imp, Map<number, { until: number; way: Way }>>();
  /** Whether it can walk to them. What it found out holds for a moment, because looking for a way takes long. */
  private way(imp: Imp, p: Player): Way {
    const { now, land } = this.adventure, known = this.ways.get(imp) ?? new Map<number, { until: number; way: Way }>(), last = known.get(p.id);
    if (last && now < last.until) return last.way;
    const way = wayTo(land, imp, p);
    this.ways.set(imp, known.set(p.id, { until: now + REACH.looks + imp.id % 5 * 50, way }));
    return way;
  }
  /** Whether a hit doesn't bring it back, because it gave up on people over there and can't get to this one either. Otherwise it is after people again. */
  private shrugs(imp: Imp, by: number): boolean {
    if (!imp.shuns) return false;
    const who = this.adventure.players.get(by);
    if (who && this.way(imp, who) === 'none') return true;
    imp.shuns = undefined;
    return false;
  }
  /** Gives up on somebody it can't get to, see out-of-reach.ts. Returns true when that was its step. */
  private shunned(imp: Imp, who: Player, isHit: boolean): boolean {
    const { now, players } = this.adventure;
    if (!REACH.on || imp.rests || imp.state === 'rush') { imp.stuck = undefined; return false; }
    const way = far(imp, who) < REACH.close ? 'straight' : this.way(imp, who), at = imp.stuck;
    if (way === 'straight' || !at || (way === 'around' && (!isHit || far(imp, at) > REACH.stays))) { imp.stuck = way === 'straight' ? undefined : { since: now, x: imp.x, z: imp.z, held: 0 }; return false; }
    if (way === 'around' ? now - at.since - at.held < REACH.stands : now - at.since < (now - (imp.gaveUp ?? -Infinity) < REACH.soon ? REACH.again : REACH.waits)) return false;
    // Not while somebody fights it, or could, right there.
    for (const p of players.values()) if (p !== who && (far(p, imp) < REACH.friends || (imp.hitBy.has(this.adventure.key(p)) && this.keeps(imp, p))) && this.mayGoFor(imp, p) && this.way(imp, p) !== 'none') { imp.stuck = undefined; return false; }
    this.calm(imp); imp.returning = true; imp.gaveUp = now; imp.shuns = { until: now + REACH.shakes, x: who.x, z: who.z, got: 0 };
    this.adventure.news('combat', { leaves: imp.id });
    return true;
  }
  /** It forgets whoever it was after. */
  private calm(imp: Imp) {
    imp.target = null; imp.stuck = undefined; imp.row = 0; imp.mad = false; imp.barrier = null; imp.side = 0; imp.via = null;
    for (const key of Object.keys(imp.memory)) delete imp.memory[key];
    this.set(imp, 'idle');
  }
  /** At night it stays around whoever it sees on safe ground, here and there and not in a ring. Returns true when that was its step. Whoever is hit from in there goes home, or people could shoot them all from safety. */
  private prowls(imp: Imp, isHit: boolean): boolean {
    const { adventure } = this, { now, land, players } = adventure, own = kindOf(imp), { sees, most, near, far: wide, slow } = NIGHT.prowl;
    if (isHit) { if (imp.prowl && !this.target(imp)) imp.returning = true; imp.prowl = undefined; return false; }
    if (!own.speed) return false;
    if (!imp.prowl) {
      if (this.target(imp) || !this.homes.size) return false;
      for (const p of players.values()) {
        if (!isHome(this.homes, p) || !this.mayFight(p, imp) || !this.keeps(imp, p) || !(imp.target === p.id || far(imp, p) < sees)) continue;
        if ([...this.all.values()].filter(o => o.prowl?.id === p.id && o.state !== 'dead').length >= most) continue;
        this.calm(imp); imp.prowl = { id: p.id, x: imp.x, z: imp.z, until: now + adventure.random() * 1500, notices: null };
        break;
      }
      if (!imp.prowl) return false;
    }
    const { prowl } = imp, who = players.get(prowl.id);
    if (!who || !this.mayFight(who, imp) || !this.keeps(imp, who)) { imp.prowl = undefined; return false; }
    // Not all at once, or whoever steps out is bitten from all sides.
    if (isHome(this.homes, who)) prowl.notices = null; else prowl.notices ??= now + adventure.random() * slow;
    const next = this.prey(imp, this.ranges(imp).sight);
    if ((next && next !== who) || (prowl.notices !== null && now >= prowl.notices)) { imp.prowl = undefined; return false; }
    this.heal(imp);
    if (now >= prowl.until) {
      const { roam } = this.ranges(imp), from = Math.atan2(imp.x - who.x, imp.z - who.z), gap = far(imp, who);
      const isSafe = (at: { x: number; z: number }) => [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].some(([x, z]) => isHome(this.homes, { x: at.x + x!, z: at.z + z! }));
      Object.assign(prowl, { x: imp.x, z: imp.z, until: now + 700 });
      for (let i = 0; i < 10; i++) {
        const a = from + (adventure.random() - 0.5) * 2.4, r = i < 6 ? near + adventure.random() * (wide - near) : gap + adventure.random() * 3 - 1, at = { x: who.x + Math.sin(a) * r, z: who.z + Math.cos(a) * r }, way = far(imp, at);
        if (!land.isFree(at.x, at.z, 0.3) || far(at, imp.home) > roam || this.atGarden(at) || isKept(land, at) || isSafe(at)) continue;
        let clear = true;
        for (let d = 1.2; clear && d < way; d += 0.8) clear = !isSafe({ x: imp.x + (at.x - imp.x) * d / way, z: imp.z + (at.z - imp.z) * d / way });
        if (clear) { Object.assign(prowl, { ...at, until: now + way / (own.stroll * 1.2) * 1000 + 800 + adventure.random() * 3500 }); break; }
      }
    }
    const goes = far(imp, prowl) > 0.4, angle = goes ? this.around(imp, Math.atan2(prowl.x - imp.x, prowl.z - imp.z), far(imp, prowl)) : Math.atan2(who.x - imp.x, who.z - imp.z), k = Math.min(1, STEP * (goes ? 6 : 3));
    imp.facing += wrap(angle - imp.facing) * k;
    const speed = goes ? own.stroll * 1.2 : 0;
    imp.vx += (Math.sin(imp.facing) * speed - imp.vx) * k; imp.vz += (Math.cos(imp.facing) * speed - imp.vz) * k;
    return true;
  }
  /** One of the night's extra ones wanders off, away from people, and is gone once nobody can see it. */
  private goAway(imp: Imp) {
    const { adventure } = this, { now, land, players } = adventure;
    if (!imp.going) { this.calm(imp); imp.returning = true; imp.prowl = undefined; imp.going = { x: imp.x, z: imp.z, until: 0, since: now }; }
    const { going } = imp, nearest = [...players.values()].sort((a, b) => far(a, imp) - far(b, imp))[0], gap = nearest ? far(nearest, imp) : Infinity;
    // One that can't get out goes from a little closer.
    if (gap > NIGHT.leave * (now - going.since > 60_000 ? 0.7 : 1)) { this.all.delete(imp.id); return; }
    if (now >= going.until || far(imp, going) < 1) {
      const away = Math.atan2(imp.x - nearest!.x, imp.z - nearest!.z);
      going.until = now + 5000;
      for (let i = 0; i < 12; i++) {
        const a = away + (adventure.random() - 0.5) * (0.8 + i * 0.3), r = 6 + adventure.random() * 5, at = { x: imp.x + Math.sin(a) * r, z: imp.z + Math.cos(a) * r };
        if (land.isFree(at.x, at.z, 0.3) && !this.atGarden(at) && !isHome(this.homes, at)) { going.x = at.x; going.z = at.z; break; }
      }
      imp.via = null;
    }
    const own = kindOf(imp);
    this.walkTo(imp, going, 16, Math.max(own.stroll * 1.5, own.speed * 0.5));
  }
  private goHome(imp: Imp) {
    const { now } = this.adventure, own = kindOf(imp), gap = far(imp, imp.home);
    this.heal(imp);
    if (gap < LEASH.there && imp.shuns && imp.hp < fullHealth(own, imp, this.adventure.gear)) { imp.vx *= 0.6; imp.vz *= 0.6; return; }
    if (gap < LEASH.there) { imp.shuns = undefined; imp.returning = false; imp.via = null; imp.stroll = { x: imp.x, z: imp.z, until: now + 1500 }; return; }
    this.walkTo(imp, imp.home, Math.ceil(Math.max(own.roam + LEASH.more, gap)) + 3, own.speed);
  }
  /** Goes around whatever is in the way. most: how far to look for one. */
  private walkTo(imp: Imp, goal: { x: number; z: number }, most: number, speed: number) {
    const { now, land } = this.adventure, own = kindOf(imp);
    // Looking all around for a place that can't be reached takes long, so it does that half as often, and only two look anew in one step while they still have a way.
    if (!imp.via || far(imp, imp.via) < 0.2 || (now >= imp.via.until && this.looks > 0)) {
      this.looks--;
      const next = wayAround(land, imp, goal, most); imp.via = { x: next.x, z: next.z, until: now + (next.short ? 1000 : 500) };
    }
    const straight = Math.atan2(imp.via.x - imp.x, imp.via.z - imp.z), way = own.room ? wayRound(land, imp, straight, far(imp, imp.via), own.room, imp.side) : null;
    if (way) imp.side = way.side;
    const angle = way?.angle ?? this.around(imp, straight, far(imp, imp.via)), k = Math.min(1, STEP * 9);
    imp.facing += wrap(angle - imp.facing) * k;
    imp.vx += (Math.sin(angle) * speed - imp.vx) * k; imp.vz += (Math.cos(angle) * speed - imp.vz) * k;
  }
  private heal(imp: Imp) {
    const own = kindOf(imp), full = fullHealth(own, imp, this.adventure.gear);
    if (imp.hp < full && this.adventure.now % LEASH.heals < STEP_MS) {
      const had = imp.hp, { shuns } = imp; imp.hp = Math.min(full, imp.hp + Math.ceil(full * LEASH.part));
      // Whoever goes on shooting it sees what that is good for.
      if (shuns) {
        shuns.got += imp.hp - had;
        if (shuns.got >= full * 0.03 && (imp.hp >= full || this.adventure.now % (LEASH.heals * 3) < STEP_MS)) { this.adventure.news('healer', { t: 'pulse', by: imp.id, wide: 0, to: [[imp.id, round(shuns.got)]], quiet: true }); shuns.got = 0; }
      }
    }
    // Nobody has a share in it any more.
    if (imp.hp >= full) { imp.hitBy.clear(); imp.mended = 0; for (const [key, at] of imp.grazed ?? []) if (this.adventure.now - at >= GRAZED) imp.grazed!.delete(key); }
  }

  private think(imp: Imp) {
    const { now } = this.adventure, own = kindOf(imp), { power } = own, t = (now - imp.since) * paceOf(imp);
    const slow = (rate: number) => { const k = Math.exp(-rate * STEP); imp.vx *= k; imp.vz *= k; };
    const chases = imp.state === 'chase' || isWinding(imp.state) ? tempoOf(imp.kind).chases : 1, go = (tiles: number, straight: number) => { const k = Math.min(1, STEP * 9), speed = tiles * chases, angle = this.overBridge(imp, straight); imp.vx += (Math.sin(angle) * speed - imp.vx) * k; imp.vz += (Math.cos(angle) * speed - imp.vz) * k; };
    const turn = (angle: number, rate: number) => { imp.facing += wrap(angle - imp.facing) * Math.min(1, STEP * rate); };
    const to = (at: { x: number; z: number }) => Math.atan2(at.x - imp.x, at.z - imp.z);
    const goal = imp.orders?.goal ?? null;
    // Where the world is wide, an imp also goes for whoever walks right into it.
    const { sight: sees, lose } = this.ranges(imp), sight = sees || ((imp.kind === 'imp' || imp.kind === 'netter') && this.adventure.land.map.places ? BUMPS : 0);
    if (sight && !imp.rests && imp.target === null && (imp.state === 'idle' || imp.state === 'chase')) {
      imp.target = this.prey(imp, sight)?.id ?? null;
      if (imp.target !== null && imp.state === 'idle') this.set(imp, 'chase');
    }
    if (own.think && !imp.rests && imp.state !== 'sprout' && (imp.state !== 'hurt' || own.thinksHurt) && imp.state !== 'dead' && imp.state !== 'stunned') {
      const { adventure } = this, quick = power?.speed ?? 1, seen = this.target(imp), who = seen && (far(imp, seen) <= lose || this.minds(imp, seen)) ? seen : null;
      // On trial, see kinds/harder.ts: while it winds up, it aims at where people are running to.
      const leads = who && HARDER.much && isWinding(imp.state) ? this.ahead(imp, who, leadsBy(Math.min(5, imp.rank))) : null;
      if (own.think(imp, {
        adventure, t, who, goal, quick, size: power?.size ?? 1, reach: power?.reach ?? 1, haste: (power?.haste ?? 1) * ((isWinding(imp.state) ? imp.held : heavyOf(imp)) ?? 1), full: fullHealth(own, imp, adventure.gear), go: (speed, angle) => go(speed * quick, angle), slow, turn, to: at => to(leads && at === who ? leads : at), // Its own blow can stun it, when it lands on a shield. Then it stays so.
        set: state => { if (imp.state !== 'stunned' && !this.waits(imp, state)) this.set(imp, state); }, far: at => far(imp, at),
        may: p => this.canFight(imp, p), strikes: p => this.strikes(p, now - SEEN_LATE), keeps: p => this.keeps(imp, p), sees: at => this.sees(imp, at), faces: p => Math.abs(wrap(Math.atan2(imp.x - p.x, imp.z - p.z) - this.facing(p))) < LOOKS, blow: damage => vigorOf(imp, now) * blowOf(own, damage, adventure.gear),
        hurt: (p, damage, push) => this.hurt(p, imp, vigorOf(imp, now) * blowOf(own, damage * weightOf(imp), adventure.gear), to(p), push),
        kin: this.parts(imp), split: form => this.split(imp, form), leave: () => { this.all.delete(imp.id); },
        others: [...this.all.values()].filter(o => o !== imp), wide: other => kindOf(other).target,
        bowl: (other, damage, push, angle) => { const by = imp.target === null ? undefined : adventure.players.get(imp.target); if (by) this.bowl(by, other, angle, { damage, push }); },
        daze: (other, ms) => { const by = imp.target === null ? undefined : adventure.players.get(imp.target), { again } = other.stun; if (other !== imp && by) this.rouse(other, by); if (this.stun(other, ms, 0)) other.stun.again = again; },
      })) return;
    }

    switch (imp.state) {
      case 'sprout': slow(9); if (t >= own.sprout) this.set(imp, goal ? 'chase' : 'idle'); break;
      case 'idle': {
        // Whoever harmed it, with whatever and from wherever, or whom it still has a grudge against. Only a blow that pushes wakes it by itself.
        if (!imp.rests && this.target(imp)) { this.set(imp, 'chase'); break; }
        // It strolls a little, stops, and strolls on, never far from where it grew.
        if (now >= imp.stroll.until) {
          const a = this.adventure.random() * TAU, r = this.adventure.random() * (this.isNight ? NIGHT.strolls : 3);
          const to = { x: imp.home.x + Math.sin(a) * r, z: imp.home.z + Math.cos(a) * r };
          imp.stroll = { ...(this.atGarden(to) ? { x: imp.x, z: imp.z } : to), until: now + 3000 + this.adventure.random() * 4000 + (this.isNight ? far(imp, to) / own.stroll * 1000 : 0) };
        }
        if (far(imp, imp.stroll) > 0.3 && imp.stroll.until - now > 1500) { turn(to(imp.stroll), 6); go(own.stroll, imp.facing); } else slow(8);
        break;
      }
      case 'chase': {
        let who = this.target(imp);
        if (who && far(imp, who) > lose && !this.minds(imp, who)) who = null;
        imp.target = who?.id ?? null;
        if (!who && !goal) { this.set(imp, 'idle'); break; }
        const via = who && (imp.orders?.around?.(imp, who) ?? null);
        const at = via ?? who ?? goal!, gap = far(imp, at), reach = via ? via.reach : who ? own.range : imp.orders!.reach ?? 1.6;
        if (gap < 0.15) { slow(12); break; }
        if (imp.climbs && !straight(this.adventure.land, imp, at)) { this.walkTo(imp, at, 18, own.speed); break; }
        turn(this.around(imp, to(at), gap), 9);
        const crowd = who && !via ? [...this.all.values()].filter(o => o !== imp && o.kind === imp.kind && o.target === who.id && (o.state === 'wind' || o.state === 'pounce')).length : 0;
        if (gap < reach && t > 300) {
          if (crowd < own.together && !this.waits(imp, 'wind')) { imp.dir = to(at); imp.barrier = via; this.set(imp, 'wind'); break; }
          // Waits for its turn, and the clever ones go around you meanwhile.
          if (power?.flanks) go(own.speed * power.flanks, to(at) + (imp.id % 2 ? 1.4 : -1.4) * (gap < reach * 0.8 ? 1.3 : 1)); else go(gap < reach * 0.8 ? -1 : 0, imp.facing);
        } else go(own.speed, imp.facing);
        break;
      }
      case 'wind': {
        slow(12);
        const at = imp.barrier ?? this.target(imp) ?? goal;
        if (at && t < windOf(imp) - own.lock) imp.dir += wrap(to(power?.leads ? this.ahead(imp, at, power.leads) : at) - imp.dir) * Math.min(1, STEP * 10);
        imp.facing = imp.dir;
        if (t >= windOf(imp)) { imp.bitten = false; this.set(imp, 'pounce'); }
        break;
      }
      case 'pounce': {
        if (t >= own.pounce) { imp.vx *= 0.3; imp.vz *= 0.3; this.set(imp, 'tired'); break; }
        const speed = own.leap / (own.pounce / 1000);
        imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
        if (imp.bitten) break;
        if (imp.barrier && this.passes(imp, imp.barrier, 1)) { imp.bitten = true; imp.orders?.bite?.(imp); break; }
        for (const p of this.adventure.players.values()) if (this.canFight(imp, p) && this.passes(imp, p, own.bite) && this.sees(imp, p)) { imp.bitten = true; this.bite(p, imp); }
        if (!imp.bitten && !imp.barrier && imp.target === null && goal && this.passes(imp, goal, 1)) { imp.bitten = true; imp.orders!.bite?.(imp); }
        break;
      }
      case 'tired': slow(9); if (t >= own.tired) this.set(imp, 'chase'); break;
      case 'hurt': {
        const reacts = reactsOf(imp.kind);
        const k = slides(reacts.slide); imp.vx *= k; imp.vz *= k;
        if (t < (imp.mad ? SHAKES : own.hurt) * reacts.dazed) break;
        const at = this.target(imp);
        // One that had enough strikes back, but not while two others are at it already.
        if (imp.mad && at && !this.isTheirTurn(imp)) { imp.dir = to(at); this.set(imp, own.strikesBack ?? 'wind'); } else { imp.mad = false; this.set(imp, 'chase'); }
        break;
      }
      // It starts afresh: whatever it was up to is forgotten.
      case 'stunned': slow(12); if (t >= imp.stun.ms) { imp.row = 0; imp.mad = false; this.set(imp, 'chase'); } break;
      case 'dead': slow(5.5); break;
    }
  }

  /** Where someone will be so many seconds from now, if they run on like this. Called on every step while it aims. */
  private ahead({ memory, since }: Imp, at: { x: number; z: number }, seconds: number) {
    if (memory.aimed !== since) { memory.aimed = since; memory.goesX = memory.goesZ = 0; }
    // More than a dash can do is somebody who was moved.
    else { const dx = (at.x - memory.wasX!) / STEP, dz = (at.z - memory.wasZ!) / STEP, k = Math.hypot(dx, dz) > 14 ? 0 : 0.3; memory.goesX! += (dx - memory.goesX!) * k; memory.goesZ! += (dz - memory.goesZ!) * k; }
    memory.wasX = at.x; memory.wasZ = at.z;
    return { x: at.x + memory.goesX! * seconds, z: at.z + memory.goesZ! * seconds };
  }
  /** Whether this step of a pounce comes within `reach` of a point. A pounce covers half a tile a step. */
  private passes(imp: Imp, at: { x: number; z: number }, reach: number) {
    const dx = imp.vx * STEP, dz = imp.vz * STEP, along = Math.max(0, Math.min(1, ((at.x - imp.x) * dx + (at.z - imp.z) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(imp.x + dx * along - at.x, imp.z + dz * along - at.z) < reach;
  }

  /** Whether no wall stands between them. Walls are thin, so a bite could reach through. */
  private sees(from: { x: number; z: number }, to: { x: number; z: number }) {
    // On the mountain anything narrower than 0.05 passes through cliffs, see hasRoom.
    const parts = Math.ceil(far(from, to) / 0.1), { land } = this.adventure, wide = land.beyond(from.x, from.z) ? 0.05 : 0.01;
    for (let i = 1; i < parts; i++) if (!land.isFree(from.x + ((to.x - from.x) * i) / parts, from.z + ((to.z - from.z) * i) / parts, wide)) return false;
    return true;
  }

  /** The nearest person it can see and may go for. */
  private prey(imp: Imp, sight: number): Player | null {
    let best: Player | null = null;
    for (const p of this.adventure.players.values()) { const gap = far(imp, p); if (gap < sight && this.canFight(imp, p) && this.keeps(imp, p) && this.sees(imp, p)) { best = p; sight = gap; } }
    return best;
  }

  private target(imp: Imp): Player | null {
    const who = imp.target === null ? undefined : this.adventure.players.get(imp.target);
    return who && this.canFight(imp, who) ? who : null;
  }

  /** Moves by the same rules as people, so trees, water and walls stop it. */
  private move(imp: Imp, dx: number, dz: number) {
    // Without an end it would take forever, and the whole world with it.
    if (!Number.isFinite(dx + dz)) { imp.vx = imp.vz = 0; return; }
    const parts = Math.ceil(Math.hypot(dx, dz) / STRIDE - 1e-9), body = { x: imp.x, z: imp.z, facing: 0 };
    const { land } = this.adventure, { overWalls: over, room } = kindOf(imp);
    const step = (sx: number, sz: number) => {
      if (room) { roam(land, body, sx, sz, room); return; }
      if (!over) { land.walk(body, { dx: sx / STRIDE, dz: sz / STRIDE }); return; }
      const free = (x: number, z: number) => land.isFree(x, z, PLAYER_RADIUS, false), { x, z } = body;
      if (free(x + sx, z + sz)) { body.x += sx; body.z += sz; } else if (free(x + sx, z)) body.x += sx; else if (free(x, z + sz)) body.z += sz;
    };
    for (let i = 0; i < parts; i++) {
      step(dx / parts, dz / parts);
      if (!room) easeOut(land, body, kindOf(imp).radius, Math.hypot(dx, dz) / parts);
      for (const g of this.gardens) {
        const gap = far(body, g), out = Math.min(STRIDE, g.reach + this.room(imp) - gap);
        if (out > 0 && gap > 1e-6) step((body.x - g.x) / gap * out, (body.z - g.z) / gap * out);
      }
    }
    // The end of its leash, also when it is pushed or jumps.
    const out = far(body, imp.home);
    if (!imp.orders && !imp.going && out > this.ranges(imp).roam + LEASH.more && out > far(imp, imp.home)) return;
    if (!imp.going && this.leavesHollow(imp, body, HOLLOW_EDGE.enemy)) return;
    if (land.inMarket(body.x, body.z)) return;
    // Whoever is in there already may leave.
    if (!imp.orders && ((isHome(this.homes, body) && !isHome(this.homes, imp)) || (this.isNight && isKept(land, body) && !isKept(land, imp)))) return;
    imp.x = body.x; imp.z = body.z;
  }
  /** The way to walk for one that is after somebody on a bridge, or on one itself: by its end and not into its side. Any other way stays as it is. */
  private overBridge(imp: Imp, angle: number): number {
    const at = this.target(imp) ?? imp.orders?.goal, { decks } = this.adventure.land.map.wild ?? {};
    if (!at || !decks || Math.cos(angle - Math.atan2(at.x - imp.x, at.z - imp.z)) < 0.5) return angle;
    const via = overBridge(decks, imp, at);
    return via ? Math.atan2(via.x - imp.x, via.z - imp.z) : angle;
  }
  /** How far it stays from the edge of a garden. */
  private room(imp: Imp) { return imp.orders && this.atGarden(imp.orders.goal) ? GARDEN_EDGE : GARDEN_PEACE; }
  /** The way to go when a garden may lie between: straight on, or else along its edge, always round the same side until the way is clear. */
  private around(imp: Imp, angle: number, gap: number): number {
    const room = this.room(imp), ahead = Math.min(gap, 1.2);
    const clear = (a: number) => this.gardens.every(g => far({ x: imp.x + Math.sin(a) * ahead, z: imp.z + Math.cos(a) * ahead }, g) >= Math.min(g.reach + room, far(imp, g)));
    if (clear(angle)) { imp.side = 0; return angle; }
    for (let bend = 0.25; bend < Math.PI; bend += 0.25) for (const side of imp.side ? [imp.side] : [1, -1]) if (clear(angle + bend * side)) { imp.side = side; return angle + bend * side; }
    return angle;
  }
  /** Steps out of people and other imps. Only imps are moved, because a browser moves its own player. */
  private giveWay(imp: Imp) {
    const { radius } = kindOf(imp), more = clearance(imp, radius, this.adventure.now);
    const clear = (at: { x: number; z: number }, need: number, share: number) => {
      const dx = imp.x - at.x, dz = imp.z - at.z, gap = Math.hypot(dx, dz);
      if (gap < need && gap > 1e-6) this.move(imp, dx / gap * (need - gap) * share, dz / gap * (need - gap) * share);
    };
    let inside = false;
    // Large ones were pushed along in front of whoever dashed at them, so nobody got behind them.
    for (const p of this.adventure.players.values()) if (!p.dash || !turnsSlowly(imp)) {
      if (!more) { clear(p, PLAYER_RADIUS + radius, 1); continue; }
      const need = PLAYER_RADIUS + radius + more, short = need - far(imp, p);
      if (short > 0.02) inside = true;
      if (short > 0) clear(p, need, Math.min(1, STEPS_CLEAR.speed * STEP / short));
    }
    // Whoever was hit is still being thrown for a moment, and that may bring them closer.
    if (more && !inside && this.adventure.now - imp.since > STEPS_CLEAR.waits) imp.memory.clears = 0;
    // Most are far away, and asking each of them for its size took a large part of every step.
    const reach = roomFor(radius + this.widest) + 1, near: Imp[] = [];
    for (const other of this.all.values()) if (other !== imp && other.state !== 'dead' && Math.abs(other.x - imp.x) < reach && Math.abs(other.z - imp.z) < reach) near.push(other);
    for (const other of near) clear(other, radius + kindOf(other).radius, 0.5);
    const goes = drift(imp, radius, near, other => kindOf(other as Imp).radius, this.target(imp), STEP);
    if (goes) this.move(imp, goes.x, goes.z);
  }
}

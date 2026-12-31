// Grudges: whom each enemy is angriest at, and taunts, which come before that. They fade within ten seconds. Only in worlds with gear, and kept only while a world runs.
// Damage and healing add to them in combat.ts and healing.ts, shields in shield-throw.ts. imps.ts and toad.ts ask against() whom to go for.
import type { Sung } from './sung';
import type { Adventure } from '../adventure';
import type { Player } from '../world';

export const GRUDGE = {
  /** For each damage, and for each health that someone really got back. */
  damage: 1, heal: 1,
  /** An enemy turns to someone else once its grudge against them is this much bigger, so that it doesn't turn with every blow. The same for everyone: Tobias decided against a rule of its own for tanks. */
  margin: 0.1,
  /** It takes this long to turn, in milliseconds, so that both people see it coming. It stays if whoever it goes for gets ahead again by then. With 500 a thrown shield has 83% of those it hits after half a second instead of 27%, but everyone gets half the warning, and enemies change their mind a third to a half more often. */
  turns: 1000,
  /** Only to somebody who did something to it in the last so many milliseconds. Otherwise it would turn while everybody rests, only because one grudge fades before another. */
  acts: 2000,
} as const;
/** How much of what somebody did still counts, by how many seconds ago it was: Tobias's steps (80% from 2 to 4 seconds, then 60, 40 and 20), each in the middle of its two seconds, and even in between. In steps an enemy would turn only because a blow got a moment older. */
const FADES: readonly (readonly [seconds: number, part: number])[] = [[2, 1], [3, 0.8], [5, 0.6], [7, 0.4], [9, 0.2], [10, 0]];
/** After so many milliseconds nothing is left of it. */
export const FADED = FADES.at(-1)![0] * 1000;
export function countsStill(ms: number): number {
  const s = ms / 1000; let next = 0;
  while (next < FADES.length && FADES[next]![0] <= s) next++;
  if (next === FADES.length) return 0;
  if (!next) return 1;
  const [from, a] = FADES[next - 1]!, [to, b] = FADES[next]!;
  return a + (b - a) * (s - from) / (to - from);
}
/** What somebody does within so many milliseconds is kept as one. */
const TOGETHER = 200;

/** The number of each boss here. Other enemies have their own, which start at 1. */
export const BOSS_IDS = { wartlock: 0, seamantis: -1, bellwether: -2, knightshift: -3, snufferer: -4 } as const;
export const TOAD_ID = BOSS_IDS.wartlock;
/** What a boss tells about itself, so that it can be taunted and angry at a healer. It is part of its `Foe`. */
export interface Mind {
  readonly id: number;
  /** Not at home, and not beaten. */
  readonly fights: boolean;
  /** Whom it goes for now. */
  readonly target: number | null;
  /** Everyone who gets a share when it is beaten. */
  readonly hitBy: Set<number>;
  /** Wind on it: its pauses between attacks go by at this part of their speed, see stacks.ts. */
  slowed?: number;
  /** What the songs of a harp do to it, see harp.ts. */
  sung?: Sung | undefined;
  /** Fills this part of its stun bar, whatever its size. */
  shake(part: number): void;
}

/** For what each browser says about its own person (client/aggro.ts): whom this enemy goes for, whom it is turning to right now, or 0, and how near others are to being next, from 1 to `steps`. 0 is for somebody who isn't near, but was a moment ago or could soon be. */
export type Aggro = readonly [foe: number, on: number, next: number, near: readonly (readonly [who: number, step: number])[]];
/** from: somebody is near to being next from this part of the grudge against whoever the enemy goes for, up to where it turns (`GRUDGE.margin`). In steps, so that it isn't sent with every blow. keeps: whoever was near counts as near down to here, so that it doesn't come and go with every blow. lately: whoever did nothing for so many milliseconds isn't about to take over. ends: so long before a taunt is over, the one it goes back to counts as near.
 * Most enemies turn because of one big blow, so an earlier start hardly warns earlier and only blinks more. Groups of four that the computer played: from 0.77 it blinked 45% of the time and warned 1.6 to 2 seconds before, from 0.9 it blinked 25% of the time and warned 1.2 seconds before. */
export const AGGRO = { from: 0.9, keeps: 0.8, steps: 6, lately: 2500, ends: 2000 } as const;
/** Only in the lab: what an enemy is made to do, whatever it holds against anyone (aggro-try.ts). */
export interface Staged { on: number; next: number; /** Who is near to being next, and how near, from 0 to 1. */ near: number | null; close: number }
const stepOf = (close: number) => Math.max(1, Math.min(AGGRO.steps, Math.ceil(close * AGGRO.steps)));
interface Taunt { who: number; until: number }
/** What an enemy holds against one person. did: the latest comes last. at: when it last grew. */
interface Held { did: { much: number; at: number }[]; at: number }
interface Grudge {
  held: Map<number, Held>;
  /** Whom it goes for by those numbers. It stays with them when everything has faded, until somebody does something. */
  top: number | null;
  /** Whom it turns to unless `top` gets ahead again, and when. */
  next: { who: number; at: number } | null;
  /** The latest comes last. */
  taunts: Taunt[];
}
export class Grudges {
  private readonly held = new Map<number, Grudge>();
  /** Only in the lab. Asked once a step for all enemies that are staged. */
  stage: (() => ReadonlyMap<number, Staged>) | null = null;
  private staged: ReadonlyMap<number, Staged> = new Map();
  constructor(private readonly adventure: Adventure) {}

  private of(foe: number): Grudge {
    let grudge = this.held.get(foe);
    if (!grudge) this.held.set(foe, grudge = { held: new Map(), top: null, next: null, taunts: [] });
    return grudge;
  }
  /** The taunt an enemy obeys: the latest one that isn't over. When that ends, an earlier one that still lasts counts again. */
  tauntOn(foe: number): Taunt | undefined { return this.held.get(foe)?.taunts.findLast(t => t.until > this.adventure.now); }
  /** Whom an enemy goes for. */
  against(foe: number): Player | undefined {
    const who = this.staged.get(foe)?.on ?? this.tauntOn(foe)?.who ?? this.held.get(foe)?.top;
    return who == null ? undefined : this.adventure.players.get(who);
  }
  has(foe: number, who: number): boolean { return this.held.get(foe)?.held.has(who) ?? false; }
  get foes(): Iterable<number> { return this.held.keys(); }

  add(player: Player, foe: number, much: number) {
    if (much <= 0) return;
    const { held } = this.of(foe), { now } = this.adventure, own = held.get(player.id) ?? { did: [], at: now }, last = own.did.at(-1);
    if (last && now - last.at < TOGETHER) last.much += much; else own.did.push({ much, at: now });
    own.at = now; held.set(player.id, own);
    this.rank(foe);
  }
  /** How big a grudge is right now. */
  private size(held: Held | undefined): number {
    if (!held) return 0;
    // Asked for everybody that every enemy has a grudge against, in each step, so it makes nothing new.
    const { did } = held, { now } = this.adventure; let sum = 0;
    for (let i = 0; i < did.length; i++) sum += did[i]!.much * countsStill(now - did[i]!.at);
    return sum;
  }
  /** Asked with everything new, and once a step, because grudges fade. */
  private rank(foe: number) {
    const grudge = this.held.get(foe), { now } = this.adventure;
    if (!grudge) return;
    const all = [...grudge.held].map(([who, held]) => ({ who, much: this.size(held), at: held.at })).sort((a, b) => b.much - a.much), { top, next } = grudge, mine = all.find(one => one.who === top)?.much;
    if (top === null || mine === undefined) { grudge.top = all[0]?.who ?? null; grudge.next = null; return; }
    if (next && (all.find(one => one.who === next.who)?.much ?? 0) > mine) { if (next.at <= now) { grudge.top = next.who; grudge.next = null; } return; }
    // Nobody is ahead any more, or somebody else is, to whom it takes just as long.
    const rival = all.find(one => one.who !== top && now - one.at < GRUDGE.acts && one.much > mine * (1 + GRUDGE.margin));
    grudge.next = rival ? { who: rival.who, at: now + GRUDGE.turns } : null;
  }

  /** Makes these enemies go for someone at once. much: the grudge that is left of it afterwards. */
  taunt(player: Player, foes: Iterable<number>, ms: number, much: number) {
    const { now } = this.adventure;
    for (const foe of foes) {
      this.add(player, foe, much);
      const grudge = this.of(foe);
      grudge.taunts = [...grudge.taunts.filter(t => t.until > now && t.who !== player.id), { who: player.id, until: now + ms }];
    }
  }

  /** Nothing holds a grudge against someone who left or was knocked out. */
  forgive(who: number) {
    for (const [foe, grudge] of this.held) {
      grudge.taunts = grudge.taunts.filter(t => t.who !== who);
      if (!grudge.held.delete(who)) continue;
      // With nobody left to go for, it turns at once.
      if (grudge.next?.who === who) grudge.next = null;
      if (grudge.top === who) { grudge.top = grudge.next?.who ?? null; grudge.next = null; }
      this.rank(foe);
    }
  }
  forget(foe: number) { this.held.delete(foe); }

  /** Call once a step: grudges fade, and enemies turn. */
  step() {
    const { now } = this.adventure;
    this.staged = this.stage?.() ?? new Map();
    for (const [foe, g] of this.held) {
      for (const { did } of g.held.values()) while (did.length && now - did[0]!.at > FADED) did.shift();
      g.taunts = g.taunts.filter(t => t.until > now);
      this.rank(foe);
    }
  }

  /** Call it after `step`. Every enemy that somebody made angry, for what each person sees of it. */
  aggro(): Aggro[] {
    const { now, players } = this.adventure, all: Aggro[] = [];
    if (players.size < 2) return all;
    for (const [foe, { on, next, near, close }] of this.staged) all.push([foe, on, next, near === null ? [] : [[near, stepOf(close)]]]);
    for (const [foe, g] of this.held) {
      if (this.staged.has(foe)) continue;
      const taunt = this.tauntOn(foe), on = taunt?.who ?? g.top;
      if (on === null) continue;
      if (taunt) {
        // Until it is over nobody else can have it. Then it goes back to its biggest grudge.
        const left = taunt.until - now, back = g.top !== null && g.top !== on && left < AGGRO.ends ? g.top : null;
        all.push([foe, on, back !== null && left < GRUDGE.turns ? back : 0, back === null ? [] : [[back, stepOf(1 - left / AGGRO.ends)]]]);
        continue;
      }
      const mine = this.size(g.held.get(on)), near: [number, number][] = [];
      for (const [who, held] of g.held) {
        if (who === on || now - held.at >= AGGRO.lately) continue;
        const much = this.size(held), part = mine ? much / mine : Number(much > 0);
        if (part > AGGRO.keeps) near.push([who, part > AGGRO.from ? stepOf((part - AGGRO.from) / (1 + GRUDGE.margin - AGGRO.from)) : 0]);
      }
      all.push([foe, on, g.next && g.next.who !== on ? g.next.who : 0, near]);
    }
    return all;
  }
}

const all = new WeakMap<Adventure, Grudges>();
export const grudgesOf = (adventure: Adventure): Grudges => all.get(adventure) ?? all.set(adventure, new Grudges(adventure)).get(adventure)!;

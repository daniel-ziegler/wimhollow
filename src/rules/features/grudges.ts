// Grudges: whom each enemy is angriest at, and taunts, which come before that. Only in worlds with gear, and kept only while a world runs.
// Damage and healing add to them in combat.ts and healing.ts, shields in guard.ts. imps.ts and toad.ts ask against() whom to go for.
import type { Adventure } from '../adventure';
import type { Player } from '../world';

export const GRUDGE = {
  /** For each damage, and for each health that someone really got back. */
  damage: 1, heal: 1,
  /** Instead of `damage`, for a swing by someone who wears a shield. */
  shielded: 1.5,
  /** On top of the damage, for a clean block and for a taunt. */
  block: 30, taunt: 20,
  /** An enemy turns to someone else once its grudge against them is this much bigger, so that it doesn't turn with every blow. */
  margin: 0.1,
  /** It takes this long to turn, in milliseconds, so that both people see it coming. */
  turns: 1000,
} as const;
/** For `lasts` milliseconds, enemies within `reach` tiles go for whoever taunted, whatever their grudges say. */
export const TAUNT = { lasts: 4000, wait: 10_000, reach: 7 } as const;
/** The red line flashes once someone is this close to taking over, unless they did nothing for so many milliseconds. Once it flashes at someone, it stays with them until they fall further back, so that it doesn't jump between two people. */
const NEAR = 0.9, LATELY = 2500, STILL = 0.8;

/** The number of each boss here. Other enemies have their own, which start at 1. */
export const BOSS_IDS = { wartlock: 0, seamantis: -1, bellwether: -2 } as const;
export const TOAD_ID = BOSS_IDS.wartlock;
/** What a boss tells about itself, so that it can be taunted, blocked and angry at a healer. It is part of its `Foe`. */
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
  /** Fills this part of its stun bar, whatever its size. */
  shake(part: number): void;
}

/** What a browser draws as a red line: from this enemy to whoever it turns to, or, when it isn't sure, may turn next. */
export type Line = readonly [foe: number, to: number, sure: 0 | 1];
interface Taunt { who: number; until: number }
interface Grudge {
  /** How big it is against each person, and when it last grew. */
  scores: Map<number, { much: number; at: number }>;
  /** Whom it goes for by those numbers. */
  top: number | null;
  /** Whom it is turning to, and when it gets there. */
  next: { who: number; at: number } | null;
  /** The latest comes last. */
  taunts: Taunt[];
  /** Whom it went for when it was last looked at, and the line that shows since it turned. */
  was: number | null; line: Taunt | null;
  /** Whom the line flashes at. */
  near: number | null;
}

export class Grudges {
  private readonly held = new Map<number, Grudge>();
  constructor(private readonly adventure: Adventure) {}

  private of(foe: number): Grudge {
    let grudge = this.held.get(foe);
    if (!grudge) this.held.set(foe, grudge = { scores: new Map(), top: null, next: null, taunts: [], was: null, line: null, near: null });
    return grudge;
  }
  /** The taunt an enemy obeys: the latest one that isn't over. When that ends, an earlier one that still lasts counts again. */
  tauntOn(foe: number): Taunt | undefined { return this.held.get(foe)?.taunts.findLast(t => t.until > this.adventure.now); }
  /** Whom an enemy goes for. */
  against(foe: number): Player | undefined {
    const who = this.tauntOn(foe)?.who ?? this.held.get(foe)?.top;
    return who == null ? undefined : this.adventure.players.get(who);
  }
  has(foe: number, who: number): boolean { return this.held.get(foe)?.scores.has(who) ?? false; }
  get foes(): Iterable<number> { return this.held.keys(); }

  add(player: Player, foe: number, much: number) {
    if (much <= 0) return;
    const { scores } = this.of(foe);
    scores.set(player.id, { much: (scores.get(player.id)?.much ?? 0) + much, at: this.adventure.now });
    this.rank(foe);
  }
  private rank(foe: number) {
    const grudge = this.held.get(foe);
    if (!grudge || grudge.next) return;
    const best = [...grudge.scores].sort((a, b) => b[1].much - a[1].much)[0], now = grudge.top === null ? undefined : grudge.scores.get(grudge.top);
    if (!best) grudge.top = null;
    else if (!now) grudge.top = best[0];
    else if (best[0] !== grudge.top && best[1].much > now.much * (1 + GRUDGE.margin)) grudge.next = { who: best[0], at: this.adventure.now + GRUDGE.turns };
  }

  /** Makes these enemies go for someone at once. */
  taunt(player: Player, foes: Iterable<number>, ms: number = TAUNT.lasts) {
    const { now } = this.adventure;
    for (const foe of foes) {
      this.add(player, foe, GRUDGE.taunt);
      const grudge = this.of(foe);
      grudge.taunts = [...grudge.taunts.filter(t => t.until > now && t.who !== player.id), { who: player.id, until: now + ms }];
    }
  }

  /** Nothing holds a grudge against someone who left or was knocked out. */
  forgive(who: number) {
    for (const [foe, grudge] of this.held) {
      grudge.taunts = grudge.taunts.filter(t => t.who !== who);
      if (!grudge.scores.delete(who)) continue;
      // With nobody left to go for, it turns at once.
      if (grudge.next?.who === who) grudge.next = null;
      if (grudge.top === who) { grudge.top = grudge.next?.who ?? null; grudge.next = null; }
      this.rank(foe);
    }
  }
  forget(foe: number) { this.held.delete(foe); }

  /** Call once a step. Enemies finish turning, and each red line that shows now is returned. */
  step(): Line[] {
    const { now, players } = this.adventure, lines: Line[] = [];
    for (const [foe, g] of this.held) {
      if (g.next && g.next.at <= now) { g.top = g.next.who; g.next = null; this.rank(foe); }
      g.taunts = g.taunts.filter(t => t.until > now);
      const taunt = this.tauntOn(foe), who = taunt?.who ?? g.top;
      // It turns with a second's notice, or at once after a taunt. Then the line shows for that second all the same.
      if (g.next && !taunt) { if (g.line?.who !== g.next.who) g.line = { who: g.next.who, until: g.next.at }; }
      else if (who !== g.was && who !== null && g.was !== null && g.line?.who !== who) g.line = { who, until: now + GRUDGE.turns };
      g.was = who;
      if (g.line && g.line.until <= now) g.line = null;
      if (players.size < 2) continue;
      const flashed = g.near; g.near = null;
      if (g.line) { lines.push([foe, g.line.who, 1]); continue; }
      if (taunt) { if (g.top !== null && g.top !== taunt.who && taunt.until - now < GRUDGE.turns) lines.push([foe, g.top, 0]); continue; }
      const mine = who === null ? undefined : g.scores.get(who);
      if (!mine) continue;
      const share = (s: { much: number }) => s.much / (mine.much * (1 + GRUDGE.margin)), rivals = [...g.scores].filter(([id, s]) => id !== who && now - s.at < LATELY && share(s) > (id === flashed ? STILL : NEAR));
      const rival = rivals.find(([id]) => id === flashed) ?? rivals.sort((a, b) => b[1].much - a[1].much)[0];
      if (rival) { g.near = rival[0]; lines.push([foe, rival[0], 0]); }
    }
    return lines;
  }
}

const all = new WeakMap<Adventure, Grudges>();
export const grudgesOf = (adventure: Adventure): Grudges => all.get(adventure) ?? all.set(adventure, new Grudges(adventure)).get(adventure)!;

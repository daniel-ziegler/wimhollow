// What the enemies around you have to do with you, and only with you: who is after you, who is about to leave you, and who is about to turn to you. Everyone sees their own.
// view/features/aggro-marks.ts draws it. The numbers behind it are in rules/features/grudges.ts.
import { AGGRO, type Aggro } from '../rules/features/grudges';
import { fightOf } from './fight';
import type { Game } from './game';

/** How it shows. `eye` is the one from the playtest of 30 December 2026, only to compare, and `before` the red line. */
export const AGGRO_WAYS = { bars: 'Health bars: the others get small', pale: 'Bodies: the others fade', both: 'Both', eye: 'The eye, as you played it', before: 'The red line from before' } as const;
export type AggroWay = keyof typeof AGGRO_WAYS;
export const aggroLook: { way: AggroWay } = { way: 'both' };

/** mine: it is after you. losing: it still is, and somebody else is about to have it. gaining: you are about to have it. */
export type AggroState = 'mine' | 'losing' | 'gaining';
export interface Seen {
  state: AggroState;
  /** How near it is to turning, from 0 to 1. */
  close: number;
  /** It is turning right now. */
  turns: boolean;
  /** Whether you should do something about it: a tank holds on to enemies, and everybody else holds back. */
  acts: boolean;
  /** Since when it is so. */
  since: number;
}
/** Alone you know that everything is after you. Somebody else has to be this near, in tiles. */
const NEAR = 18;
/** What is only about to happen has to be so for this long before it shows, and stays for this long, in milliseconds. Otherwise it would flicker as people take turns with their blows. */
const WAITS = 200, LASTS = 500;

/** An enemy that you have to deal with right now. to: whom it is after or on its way to. since: since when. */
export interface Yours { to: number; since: number }
/** An enemy that got away from a tank stays theirs to deal with for this long, in milliseconds. */
const GONE = 4000;

type Now = Pick<Seen, 'state' | 'close' | 'turns'>;
/** What it is right now for this person. was: what showed until now. after: whom the enemy is really on its way to, as far as that is known. */
export function aggroFor(you: number, after: number, told: Aggro | undefined, was?: AggroState): Now | null {
  if (!told) return after === you ? { state: 'mine', close: 0, turns: false } : null;
  const [, on, next, near] = told, has = after || on, mine = has === you, others = near.filter(([who]) => (who === you) !== mine), close = Math.max(0, ...others.map(([, step]) => step)) / AGGRO.steps;
  // It has made up its mind, and only finishes an attack first.
  if (on !== has && (on === you) !== mine) return { state: mine ? 'losing' : 'gaining', close: 1, turns: true };
  if (next && (next === you) !== mine) return { state: mine ? 'losing' : 'gaining', close: 1, turns: true };
  if (close || (others.length && was === (mine ? 'losing' : 'gaining'))) return { state: mine ? 'losing' : 'gaining', close, turns: false };
  return mine ? { state: 'mine', close: 0, turns: false } : null;
}

class AggroWatch {
  /** By enemy. Bosses have the numbers of BOSS_IDS. */
  readonly seen = new Map<number, Seen>();
  /** The only ones that the newer looks show: for a tank those that are getting away, and for everybody else those that are after them. */
  readonly yours = new Map<number, Yours>();
  /** By enemy: when this tank last had it. */
  private readonly had = new Map<number, number>();
  /** Whether somebody else is near, so that it matters at all. */
  together = false;
  private told = new Map<number, Aggro>(); private readonly wants = new Map<number, { state: AggroState | null; since: number }>();
  private readonly fight;
  constructor(private readonly game: Game) { this.fight = fightOf(game); }

  /** Whether this enemy is angry at anybody near you. */
  knows(foe: number) { return this.told.has(foe); }
  hear(all: readonly Aggro[]) { this.told = new Map(all.map(a => [a[0], a])); }
  clear() { this.told.clear(); this.seen.clear(); this.wants.clear(); this.yours.clear(); this.had.clear(); }

  frame(now: number, boss: number | null) {
    const { game, fight, seen, wants } = this, { you, people, position: me } = game;
    const together = !fight.down.has(you) && [...people.values()].some(p => p.id !== you && Math.hypot(p.shown.x - me.x, p.shown.z - me.z) < NEAR), foes = new Map<number, number>();
    this.together = together;
    if (together) {
      for (const imp of fight.imps.values()) if (imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'sprout') foes.set(imp.id, imp.after);
      if (boss !== null && this.told.has(boss)) foes.set(boss, 0);
    }
    for (const id of [...seen.keys(), ...wants.keys()]) if (!foes.has(id)) { seen.delete(id); wants.delete(id); }
    const tank = fight.shieldOf(you) !== null;
    for (const [id, after] of foes) {
      const was = seen.get(id), next = aggroFor(you, after, this.told.get(id), was?.state), state = next?.state ?? null;
      let want = wants.get(id);
      if (want?.state !== state) wants.set(id, want = { state, since: now });
      // Whether it is after you shows at once, also as it turns.
      const has = (s: AggroState | null | undefined) => s === 'mine' || s === 'losing', atOnce = has(state) !== has(was?.state) || next?.turns;
      if (state !== (was?.state ?? null)) {
        if (!atOnce && now - want.since < (state === 'losing' || state === 'gaining' ? WAITS : LASTS)) continue;
        if (!next) { seen.delete(id); continue; }
      }
      if (next) seen.set(id, { ...next, acts: tank ? next.state === 'losing' : next.state !== 'losing', since: was?.state === next.state ? was.since : now });
    }
    for (const id of [...this.yours.keys(), ...this.had.keys()]) if (!foes.has(id)) { this.yours.delete(id); this.had.delete(id); }
    for (const [id, after] of foes) {
      const s = seen.get(id), has = s?.state === 'mine' || s?.state === 'losing', told = this.told.get(id);
      if (has) this.had.set(id, now);
      const other = told ? [told[2], told[1], ...told[3].map(([who]) => who), after].find(who => who && who !== you) : after;
      const to = !tank ? (has ? you : 0) : (s?.state === 'losing' && s.close > 0.5) || (!has && now - (this.had.get(id) ?? -1e9) < GONE) ? other ?? 0 : 0, old = this.yours.get(id);
      if (!to) this.yours.delete(id); else if (old) old.to = to; else this.yours.set(id, { to, since: now });
    }
  }
}

const all = new WeakMap<Game, AggroWatch>();
/** view/features/aggro-marks.ts keeps it up to date, and whoever shows something of it asks here. */
export const aggroOf = (game: Game): AggroWatch => all.get(game) ?? all.set(game, new AggroWatch(game)).get(game)!;

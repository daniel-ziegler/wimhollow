// "npm run balance:builds -- 4 crowd": looks for the strongest whole builds that somebody can have at a step of the patch order (rules/patch-order.ts), in fights by the real rules (arena.ts),
// and then how good the best build is that has to have a certain patch, or a certain weapon. So it says which patches and weapons are never worth it, and which are in every good build.
// The numbers: step 1 to 6, the kind of fight, a seed, and how long to look. It prints one JSON line for each weapon, then one for each patch.
import { arena, type Fight, type Habit, type Outcome } from './arena';
import { boardWith, buildFrom, type Row } from '../../src/rules/features/build';
import type { ItemId } from '../../src/rules/items';
import { cellsOf, FIELD, keyOf, PIECES, wornOn, type Placed } from '../../src/rules/patchwork';
import { patchesOf, PATCH_STEPS } from '../../src/rules/patch-order';
import { LATE } from '../../src/rules/teaches';

const random = (seed: number) => { let n = (seed * 48271 + 11) % 2147483647; return () => (n = (n * 48271) % 2147483647) / 2147483647; };
const WOOD: ItemId[] = ['thorn_sword', 'greatsword', 'acorn_maul', 'willow_bow', 'harvest_sickle', 'bloom_staff', 'acorn_shield'], SILVER: ItemId[] = ['moonsliver', 'frostfang', 'bellringer', 'ramhorn_bow', 'cloud_staff', 'edelweiss_spear', 'storm_staff', 'silver_shield'];
/** pockets: as patch-plan.ts has them. */
const POCKETS = [2, 2, 3, 5, 6, 6, 8, 9, 11];
export const stageOf = (step: number) => {
  const late = new Set<string>(LATE), patches = PATCH_STEPS.slice(0, step).flatMap(s => [...patchesOf(s.id)]).filter(p => step >= 6 || !late.has(p));
  return { step, pockets: POCKETS[step - 1]!, patches, weapons: step >= 6 ? [...SILVER, ...WOOD] : WOOD, pendant: (process.env.PENDANT ?? (step >= 5 ? 'blue_pendant' : '')) as ItemId | '', boots: 'leather_boots' as ItemId };
};
const many = (n: number, foe: Fight['foes'][number]): Fight['foes'][number][] => Array.from({ length: n }, () => foe);
const EARLY: Record<string, Fight[]> = {
  duel: [{ foes: [['cub', 'elite']] }, { foes: [['imp', 'elite']] }], crowd: [{ foes: [...many(6, ['imp', 'grunt']), ...many(3, ['cub', 'grunt'])] }],
  ranged: [{ foes: [...many(3, ['netter', 'grunt']), ...many(2, ['hive', 'grunt'])] }], friend: [{ foes: [['cub', 'elite'], ...many(4, ['imp', 'grunt'])], friend: true }],
}, MIDDLE: Record<string, Fight[]> = {
  duel: [{ foes: [['totter', 'elite']] }, { foes: [['cub', 'champion']] }], crowd: [{ foes: [...many(6, ['imp', 'veteran']), ...many(2, ['imp', 'elite']), ...many(4, ['cub', 'veteran'])] }],
  long: [{ foes: [['totter', 'champion'], ...many(3, ['cub', 'champion']), ['imp', 'champion']] }],
  ranged: [{ foes: [...many(4, ['netter', 'veteran']), ...many(3, ['hive', 'veteran'])] }], friend: [{ foes: [['cub', 'elite'], ['imp', 'elite'], ...many(4, ['imp', 'veteran'])], friend: true }],
}, LATER: Record<string, Fight[]> = {
  duel: [{ foes: [['totter', 'champion']] }, { foes: [['cub', 'champion'], ['imp', 'champion']] }], crowd: [{ foes: [...many(8, ['imp', 'veteran']), ...many(4, ['imp', 'elite']), ...many(4, ['cub', 'elite'])] }], long: MIDDLE.long!,
  ranged: [{ foes: [...many(3, ['netter', 'elite']), ...many(3, ['hive', 'elite'])] }], friend: [{ foes: [['cub', 'champion'], ...many(2, ['cub', 'elite']), ...many(4, ['imp', 'elite'])], friend: true }],
};
/** With the pockets of levels 7 to 10. */
const LAST: Record<string, Fight[]> = {
  duel: [{ foes: [['cub', 'champion']], tough: 5 }, { foes: [['totter', 'champion']], tough: 2 }], crowd: [{ foes: [...many(8, ['imp', 'elite']), ...many(4, ['cub', 'elite']), ['cub', 'champion']] }],
  long: [{ foes: [['totter', 'champion'], ...many(3, ['cub', 'champion']), ['imp', 'champion']], tough: 2 }],
  ranged: [{ foes: [...many(4, ['netter', 'elite']), ...many(4, ['hive', 'elite'])] }], friend: [{ foes: [...many(3, ['cub', 'champion']), ...many(4, ['imp', 'elite'])], friend: true }],
};
/** They get harder with what people have, so that no fight is over before anything but the first hit counts. */
export const FIGHTS = (step: number) => (step < 4 ? EARLY : step < 5 ? MIDDLE : step < 7 ? LATER : LAST);

type Rows = Row[];
export interface Made { rows: Rows; habit: Habit }
const placed = (rows: Rows) => rows.map(([item, x, y, turn]): Placed => ({ item, x, y, turn }));
export const fitsIn = (rows: Rows, pockets: number) => {
  const taken = new Set<number>(), count: Record<string, number> = {}; let room = 0;
  for (const p of placed(rows)) {
    const info = PIECES[p.item]!; if (!info.free) room += info.cells.length;
    if ((count[p.item] = (count[p.item] ?? 0) + 1) > (info.most ?? 9)) return false;
    for (const c of cellsOf(p)) { const k = keyOf(...c); if (c[0] < 0 || c[1] < 0 || c[0] >= FIELD || c[1] >= FIELD || taken.has(k)) return false; taken.add(k); }
  }
  return room <= pockets;
};
/** What a board does, without where things lie. */
export const does = (rows: Rows): string => {
  const board = boardWith(rows), { slots, health, guards, clings, pricks, moments, chains, tags, bends } = buildFrom(board, wornOn(board)), name = (i: number) => rows[i]?.[0];
  return JSON.stringify([slots, health, guards, clings, pricks, moments.map(m => ({ ...m, from: name(m.from) })), chains.map(l => ({ ...l, from: name(l.from), next: l.next.map(name) })), Object.values(tags).map(t => [t.count, t.much]), bends]);
};
/** Everything on it does something. */
const idle = (rows: Rows): ItemId[] => { const all = does(rows); return rows.slice(gearIn(rows)).filter((_, i) => does(rows.filter((_, j) => j !== i + gearIn(rows))) === all).map(r => r[0]); };
export const gearIn = (rows: Rows) => rows.filter(([item]) => PIECES[item]!.links !== undefined).length;

const net = (o: Outcome) => Math.max(0, o.lost - o.healed);
/** Higher is better: half for how fast it is over, half for how much of a life is left. */
export const powerOf = (all: readonly Outcome[]) => { const mean = (get: (o: Outcome) => number) => all.reduce((a, o) => a + get(o), 0) / all.length; return 10 / Math.sqrt(mean(o => o.seconds) * (0.25 + mean(o => (o.friend ? (net(o) + Math.max(0, o.friend)) / 2 : net(o))))); };
export const tryOut = (made: Made, fights: readonly Fight[], seeds: number, from = 0): Outcome[] => Array.from({ length: seeds }, (_, i) => arena(made.rows, fights[i % fights.length]!, made.habit, from + i + 1));

/** What somebody can have: the league (roster.ts) has stages of its own. */
export interface Has { pockets: number; patches: readonly ItemId[]; weapons: readonly ItemId[]; pendant: ItemId | ''; boots: ItemId }
export function searcher(step: number, kind: string, seed: number, ban: ReadonlySet<string> = new Set(), has: Has = stageOf(step), against: readonly Fight[] = FIGHTS(step)[kind]!) {
  const stage = has, fights = against, rnd = random(seed * 7717 + step * 31 + kind.length), int = (n: number) => Math.floor(rnd() * n), pick = <T>(list: readonly T[]): T => list[int(list.length)]!;
  const pool = stage.patches.filter(p => !ban.has(p)), known = new Map<string, number>();
  const start = (weapon: ItemId): Made => {
    for (;;) {
      const rows: Rows = [weapon, stage.boots, ...(stage.pendant ? [stage.pendant] : [])].map((item, i): Row => [item, i ? int(7) : 1 + int(4), i ? int(7) : 1 + int(4), int(4)]);
      if (fitsIn(rows, 0)) return { rows, habit: { right: 'often', dash: 'away', charge: true } };
    }
  };
  /** Lays a patch where it does something, or gives up. */
  const put = (rows: Rows, item: ItemId, lax = false): Rows | null => {
    const was = does(rows), cells = placed(rows).flatMap(cellsOf);
    for (let i = 0; i < 40; i++) {
      const [x, y] = pick(cells), next: Rows = [...rows, [item, x + int(5) - 2, y + int(5) - 2, int(4)]];
      if (fitsIn(next, stage.pockets) && (lax || does(next) !== was)) return next;
    }
    return null;
  };
  const change = ({ rows, habit }: Made, must: readonly string[]): Made | null => {
    const gear = gearIn(rows), r = rnd(), n = rows.length - gear;
    if (r < 0.12) return { rows, habit: pick([{ ...habit, right: pick(['often', 'surge', 'never'] as const) }, { ...habit, dash: habit.dash === 'away' ? 'into' : 'away' }, { ...habit, charge: !habit.charge }] as Habit[]) };
    let next: Rows | null = rows;
    // Room for what comes, now and then for two that need each other.
    const drops = r < 0.3 ? 0 : r < 0.8 ? 1 : 2;
    for (let i = 0; i < drops && next.length > gear; i++) { const k: number = gear + int(next.length - gear), it: ItemId = next[k]![0]; if (!must.includes(it) || next.filter(q => q[0] === it).length > must.filter(m => m === it).length) next = next.filter((_, j) => j !== k); else if (n <= must.length) break; }
    if (r > 0.97) { const k = int(gear), moved: Rows = next.map((q, j): Row => (j === k ? [q[0], int(7), int(7), int(4)] : q)); if (fitsIn(moved, stage.pockets)) next = moved; }
    const adds = r < 0.45 ? 1 : 1 + int(3), pairs = step >= 6 && rnd() < 0.4;
    for (let i = 0; i < adds; i++) next = put(next, pick(pool), pairs) ?? next;
    return next === rows || idle(next).length ? null : { rows: next, habit };
  };
  const seedsNow = fights.length * 2;
  const score = (made: Made) => { const key = does(made.rows) + JSON.stringify(made.habit); let n = known.get(key); if (n === undefined) known.set(key, n = powerOf(tryOut(made, fights, Math.max(3, seedsNow), 100))); return n; };
  /** Many small changes, taking a worse one less and less often. */
  const climb = (from: Made, tries: number, must: readonly string[] = []): { made: Made; power: number } => {
    let now = from, had = score(now), best = now, top = had;
    for (let i = 0; i < tries; i++) {
      const next = change(now, must); if (!next || !must.every(m => next.rows.some(r => r[0] === m))) continue;
      const n = score(next);
      if (n >= had || rnd() < Math.exp((n / had - 1) / (0.06 * (1 - i / tries) + 0.002))) { now = next; had = n; if (n > top) { top = n; best = now; } }
    }
    return { made: best, power: top };
  };
  /** The real worth, in fights that it wasn't picked for. */
  const truly = (made: Made, seeds = 24) => { const all = tryOut(made, fights, seeds, 5000), mean = (get: (o: Outcome) => number) => all.reduce((a, o) => a + get(o), 0) / all.length; return { power: powerOf(all), seconds: mean(o => o.seconds), lost: mean(o => o.lost), healed: mean(o => o.healed), won: all.filter(o => o.won).length / all.length, falls: all.filter(o => o.lowest <= 0).length / all.length }; };
  return { stage, start, put, climb, score, truly, idle, pick, pool, chance: rnd };
}

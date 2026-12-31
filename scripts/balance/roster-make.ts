// "npm run balance:roster": boards for each idea in roster.ts. WHAT=try looks for a few good ones of each and WHAT=vary makes variations of those that were picked. PART=0/4 does every fourth, so that four can run at once. It prints one JSON line for each.
import { readFileSync } from 'node:fs';
import type { Row } from '../../src/rules/features/build';
import type { ItemId } from '../../src/rules/items';
import type { Fight } from './arena';
import { gearIn, searcher, type Made } from './builds';
import { hasAt, IDEAS, STAGE_IDS, STAGES, SWAPS, type Build, type StageId } from './roster';

const { WHAT = 'try', PART = '0/1', TRIES = '110', STAGE, EACH = '8', SEEDS = '1,2,3', MORE, FROM = 'scripts/balance/roster-boards.json' } = process.env, [part, parts] = PART.split('/').map(Number) as [number, number];
const many = (n: number, foe: Fight['foes'][number]) => Array.from({ length: n }, () => foe), pack: Fight['foes'] = [...many(4, ['imp', 'veteran']), ...many(2, ['cub', 'veteran'])], big: Fight['foes'] = [['totter', 'elite'], ['imp', 'veteran']], late: Fight['foes'] = [['cub', 'champion'], ...many(4, ['imp', 'elite'])];
/** Somebody who deals damage is tried alone, and the others beside a friend whom they have to keep on their feet. */
const against = (stage: StageId, role: string): Fight[] => { const tough = { first: 0.6, energy: 1, silver: 1.6, late: 3 }[stage]; return role === 'damage' ? [{ foes: pack, tough }, { foes: stage === 'late' ? late : big, tough }] : [{ foes: pack, tough, friend: true }, { foes: big, tough, friend: true }]; };
const say = (b: Build) => console.log(JSON.stringify(b)), ideas = STAGE_IDS.filter(s => !STAGE || STAGE.split(',').includes(s)).flatMap(stage => IDEAS[stage].map(one => ({ stage, ...one })));
const finds = (stage: StageId, role: string, weapon: ItemId, pendant: ItemId | '', seed: number) => searcher(STAGES[stage].level, role, seed, new Set(), hasAt(stage, weapon, pendant), against(stage, role));

const before = MORE ? JSON.parse(readFileSync(MORE, 'utf8')) as Build[] : [];
if (WHAT === 'try') ideas.forEach(({ stage, id, role, name, weapon, pendant, must }, n) => {
  if (n % parts !== part) return;
  for (const seed of SEEDS.split(',').map(Number)) {
    const find = finds(stage, role, weapon, pendant, seed);
    // With MORE it goes on from the best ones that were found before.
    const had = before.filter(b => b.stage === stage && b.role === role && b.of === id && !find.idle(b.rows).length).sort((a, b) => b.alone - a.alone)[seed - 1];
    let from: Made | null = had ? { rows: had.rows, habit: { right: 'often', dash: 'away', charge: true } } : null;
    // Everything that makes it what it is goes on first, then whatever does best beside that.
    for (let i = 0; i < 20_000 && !from; i++) { const bare = find.start(weapon); let rows: Row[] | null = bare.rows; for (const patch of must) rows = rows && (find.put(rows, patch) ?? find.put(rows, patch, true)); if (rows && !find.idle(rows).length) from = { rows, habit: bare.habit }; }
    if (!from) { console.error(`no way to lay ${stage} ${role} ${id}`); break; }
    const { made } = find.climb(from, Number(TRIES), must);
    say({ key: `${stage}.${role}.${id}.${seed}`, stage, role, of: id, kind: 'try', name, rows: made.rows, alone: find.truly(made, 12).power });
  }
});
else {
  // One or two patches are others, or now and then the weapon is, and it still does something with all of them and isn't clearly worse for somebody alone.
  const all = (JSON.parse(readFileSync(FROM, 'utf8')) as Build[]).filter(b => b.kind === 'proto' && (!STAGE || STAGE.split(',').includes(b.stage)));
  all.forEach((proto, n) => {
    if (n % parts !== part) return;
    const gear = gearIn(proto.rows), weapon = proto.rows[0]![0], pendant = proto.rows.slice(0, gear).find(([item]) => /pendant/.test(item))?.[0] ?? '', find = finds(proto.stage, proto.role, weapon, pendant, 77), had = find.truly({ rows: proto.rows, habit: { right: 'often', dash: 'away', charge: true } }, 8).power, known = new Set([find.score.length ? JSON.stringify(proto.rows.map(r => r[0]).sort()) : '']);
    let made = 0;
    for (let i = 0; i < 400 && made < Number(EACH); i++) {
      const swaps = SWAPS[proto.role][STAGES[proto.stage].silver ? 'silver' : 'wood'].filter(w => w !== weapon), next = swaps.length && find.chance() < 0.25 ? find.pick(swaps) : weapon;
      let rows: Row[] | null = proto.rows.map((r, j): Row => (j === 0 ? [next, r[1], r[2], r[3]] : r));
      const drops = find.chance() < 0.5 ? 1 : 2;
      for (let d = 0; d < drops && rows.length > gear + 1; d++) { const k: number = gear + Math.floor(find.chance() * (rows.length - gear)); rows = rows.filter((_, j) => j !== k); }
      for (let a = 0; a < drops + 1 && rows; a++) rows = find.put(rows, find.pick(find.pool)) ?? rows;
      const key = JSON.stringify(rows.map(r => r[0]).sort());
      if (known.has(key) || find.idle(rows).length) continue;
      known.add(key);
      const { power } = find.truly({ rows, habit: { right: 'often', dash: 'away', charge: true } }, 8);
      if (power < had * 0.85) continue;
      made++;
      say({ key: `${proto.stage}.${proto.role}.${proto.of}~${made}`, stage: proto.stage, role: proto.role, of: proto.of, kind: 'vary', name: `${proto.name}, varied`, rows, alone: power });
    }
  });
}

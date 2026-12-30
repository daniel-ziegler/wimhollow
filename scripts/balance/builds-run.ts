import './tries';
import { searcher, gearIn, type Made } from './builds';
import type { ItemId } from '../../src/rules/items';

const [, , step = '4', kind = 'crowd', seed = '1', much = '300', ban = ''] = process.argv, find = searcher(+step, kind, +seed, new Set(ban.split(',').filter(Boolean))), { stage } = find, tries = +much;
const r1 = (n: number) => Math.round(n * 100) / 100, say = (what: object) => console.log(JSON.stringify({ step: +step, kind, seed: +seed, ...what }));
const told = (made: Made) => { const t = find.truly(made); return { power: r1(t.power), seconds: r1(t.seconds), lost: r1(t.lost), healed: r1(t.healed), falls: r1(t.falls), habit: made.habit, patches: made.rows.slice(gearIn(made.rows)).map(r => r[0]).sort().join(' '), rows: made.rows }; };
const tops: { weapon: ItemId; made: Made; power: number }[] = [];
for (const weapon of stage.weapons) {
  if (process.env.WEAPONS && !process.env.WEAPONS.split(',').includes(weapon)) continue;
  const bare = find.climb(find.start(weapon), 0).made, none = Math.max(...(['away', 'into'] as const).map(dash => find.truly({ ...bare, habit: { ...bare.habit, dash } }).power));
  // Twice from the beginning, because one way up can end on a small hill.
  const [best] = [0, 1].map(() => find.climb(find.start(weapon), tries)).map(({ made }) => ({ weapon, made, power: find.truly(made).power })).sort((a, b) => b.power - a.power);
  tops.push(best!);
  say({ t: 'weapon', weapon, bare: r1(none), ...told(best!.made) });
}
tops.sort((a, b) => b.power - a.power);
// For each patch, the best builds that already have it, or that get it put on, and then some climbing with it kept.
if (process.env.ONLY !== 'weapons') for (const patch of stage.patches) {
  const all: { weapon: ItemId; made: Made; power: number }[] = [];
  for (const { weapon, made } of tops.slice(0, 3)) {
    let from: Made | null = made.rows.some(r => r[0] === patch) ? made : null;
    for (let i = 0; !from && i < 60; i++) {
      const gear = gearIn(made.rows), keep = made.rows.filter((_, j) => j < gear || find.chance() < (i < 30 ? 0.6 : 0.2)), rows = find.put(keep, patch, i > 40);
      if (rows && (i > 40 || !find.idle(rows).length)) from = { rows, habit: made.habit };
    }
    if (!from) continue;
    const up = find.climb(from, Math.round(tries / 4), [patch]);
    if (!find.idle(up.made.rows).includes(patch)) all.push({ weapon, made: up.made, power: find.truly(up.made).power });
  }
  all.sort((a, b) => b.power - a.power);
  if (all[0]) say({ t: 'patch', patch, weapon: all[0].weapon, ...told(all[0].made) }); else say({ t: 'patch', patch, none: true });
}

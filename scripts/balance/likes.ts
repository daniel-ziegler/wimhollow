// "npm run balance:likes early damage" (or late; tank, healer; WITHOUT=quick_feather takes a like away): what the rules for places (rules/patch-places.ts) make of whole boards. It looks for good boards of each role by an estimate (client/ui/strength.ts, chains by their energy),
// and says for each rule how strong the best is, how many clearly different ones come near it, and how much a good layout gives over a careless one of the same patches.
import { SPIRIT, COSTS, ENERGIES } from '../../src/rules/spirit';
SPIRIT.on = true;
import { boardWith, buildFrom, type Row } from '../../src/rules/features/build';
import type { ItemId } from '../../src/rules/items';
import { wornOn, work } from '../../src/rules/patchwork';
import { LIKED, LIKES, PLACES } from '../../src/rules/patch-places';
import { PICKED, TAUGHT } from '../../src/rules/patch-ways';
import { strengthFrom } from '../../src/client/ui/strength';
import { fitsIn, gearIn } from './builds';
import { measure, random } from './patchwork';
type Role = 'damage' | 'tank' | 'healer';
const ROLES: Role[] = ['damage', 'tank', 'healer'];
const EARLY = ['ladybird', 'cloth_heart', ...PICKED.filter(p => p.from <= 3).map(p => p.patch)] as ItemId[];
const ALL = [...new Set<ItemId>(['ladybird', 'cloth_heart', ...PICKED.map(p => p.patch), ...TAUGHT.chain, ...TAUGHT.strong, ...TAUGHT.big, 'fireball_patch', 'healing_patch'])];
const STAGES = {
  early: { pockets: 4, pool: EARLY, gear: { damage: ['thorn_sword', 'leather_boots'], tank: ['acorn_shield', 'leather_boots'], healer: ['bloom_staff', 'leather_boots'] } },
  late: { pockets: 11, pool: ALL, gear: { damage: ['moonsliver', 'leather_boots', 'blue_pendant'], tank: ['silver_shield', 'leather_boots', 'blue_pendant'], healer: ['cloud_staff', 'leather_boots', 'blue_pendant'] } },
} as const;
const score = (rows: readonly Row[], role: Role): number => {
  const board = boardWith(rows), { damage, takes, heals } = strengthFrom(board), { chains, slots } = buildFrom(board, wornOn(board));
  let harm = 0, mends = 0, cost = 0;
  const fed = new Set<number>(), walk = (i: number) => { if (fed.has(i)) return; fed.add(i); const l = chains.find(c => c.from === i); l?.next.forEach(walk); };
  chains.filter(c => c.starts === 'hits').forEach(c => walk(c.from));
  const boost = chains.filter(c => c.starts && fed.has(c.from)).reduce((n, c) => n + c.much - 1, 0);
  for (const c of chains) if (fed.has(c.from) && c.does) { const m = c.much + boost; if (c.does === 'bursts') harm += 16 * m; else if (c.does === 'echoes') harm += 9 * m; else if (c.does === 'casts') { if (c.spell === 'heals') mends += 12 * m; else harm += 14 * m; } cost += c.does in COSTS ? COSTS[c.does as keyof typeof COSTS] : 0; }
  const rate = cost ? Math.min(0.5, ENERGIES.blue.fights / cost) : 0, w = slots.weapon!, d = damage * (1 + (w.mirrors ?? 0)) * (1 + 0.25 * (w.finales ?? 0) * (w.grander || 1)) + harm * rate, h = heals + mends * rate, t = takes * (1 + 0.4 * (w.plates ?? 0));
  return role === 'damage' ? d * (t / 100) ** 0.35 : role === 'tank' ? (t / 100) * d ** 0.3 * (w.grudge || 1) ** 0.3 * (1 + h / 10) ** 0.3 : (h + 1) * (t / 100) ** 0.35 * d ** 0.15;
};
const key = (rows: readonly Row[], gear: number) => rows.slice(gear).map(r => r[0]).sort();
const RULES: Record<string, () => void> = { today: () => { PLACES.on = 'off'; }, likes: () => { PLACES.on = 'likes'; } };
function search(stage: keyof typeof STAGES, role: Role, seed: number, tries: number): { rows: Row[]; n: number } {
  const { pockets, pool, gear } = STAGES[stage], rnd = random(seed * 977 + 3), int = (n: number) => Math.floor(rnd() * n), G = gear[role].length;
  let now: Row[] = [];
  do now = gear[role].map((item): Row => [item, 1 + int(4), 1 + int(4), int(4)]); while (!fitsIn(now, 0));
  // Each climb leaves out some patches, so that it can't always end on the same board.
  const mine = pool.filter(() => rnd() < 0.7);
  let had = score(now, role), best = now, top = had;
  for (let i = 0; i < tries; i++) {
    let next = [...now]; const r = rnd();
    if (r < 0.35 && next.length > G) { const k = G + int(next.length - G); next[k] = [next[k]![0], int(7), int(7), int(4)]; }
    else if (r < 0.45) { const k = int(G); next[k] = [next[k]![0], int(7), int(7), int(4)]; }
    else if (r < 0.55 && next.length > G + 1) { const a = G + int(next.length - G), b = G + int(next.length - G), [p, q] = [next[a]!, next[b]!]; next[a] = [q[0], p[1], p[2], p[3]]; next[b] = [p[0], q[1], q[2], q[3]]; }
    else { if (rnd() < 0.5 && next.length > G) next.splice(G + int(next.length - G), 1); const o = next[int(next.length)]!; next.push([mine[int(mine.length)]!, o[1] + int(5) - 2, o[2] + int(5) - 2, int(4)]); }
    // One of each, as people have them, but any number of Cloth Hearts.
    if (new Set(next.filter(r => r[0] !== 'cloth_heart').map(r => r[0])).size + next.filter(r => r[0] === 'cloth_heart').length < next.length || !fitsIn(next, pockets)) continue;
    const n = score(next, role), heat = 0.05 * (1 - i / tries) + 0.001;
    if (n >= had || rnd() < Math.exp((n / had - 1) / heat)) { now = next; had = n; if (n > top) { top = n; best = now; } }
  }
  return { rows: best, n: top };
}
/** The same patches, laid so that each works, without looking any further. */
function careless(rows: readonly Row[], pockets: number, role: Role, rnd: () => number): number {
  const G = gearIn([...rows]), int = (n: number) => Math.floor(rnd() * n), all: number[] = [];
  for (let t = 0; t < 12; t++) {
    let now: Row[] = [];
    do now = rows.slice(0, G).map(([i]): Row => [i, 1 + int(4), 1 + int(4), int(4)]); while (!fitsIn(now, 0));
    for (const [item] of rows.slice(G)) { const was = score(now, role); let put: Row[] | null = null, any: Row[] | null = null;
      for (let k = 0; k < 60 && !put; k++) { const o = now[int(now.length)]!, next: Row[] = [...now, [item, o[1] + int(5) - 2, o[2] + int(5) - 2, int(4)]]; if (!fitsIn(next, pockets)) continue; any = next; if (score(next, role) > was * 1.0001) put = next; }
      now = put ?? any ?? now; }
    all.push(score(now, role));
  }
  return all.sort((a, b) => a - b)[6]!;
}
const overlap = (a: readonly string[], b: readonly string[]) => a.filter(x => b.includes(x)).length / new Set([...a, ...b]).size;
const [, , stage = 'early', only = 'damage', only_ = ''] = process.argv as string[] as [string, string, keyof typeof STAGES, Role, string]; if (process.env.ADDS) LIKED.adds = +process.env.ADDS; for (const item of (process.env.WITHOUT ?? '').split(',')) delete (LIKES as Record<string, unknown>)[item]; const CLIMBS = +(process.env.CLIMBS ?? 16), TRIES = +(process.env.TRIES ?? 2500);
for (const role of ROLES.filter(r => r === only)) for (const rule of Object.keys(RULES)) {
  RULES[rule]!();
  if (only_ && rule !== only_) continue;
  const { pockets } = STAGES[stage], G = STAGES[stage].gear[role].length, found = Array.from({ length: CLIMBS }, (_, i) => search(stage, role, i + 1, TRIES)).sort((a, b) => b.n - a.n), top = found[0]!, bare = score(top.rows.slice(0, G), role);
  // The best boards that share at most half of their patches with each better one.
  const kept: { rows: Row[]; n: number }[] = []; for (const f of found) if (kept.every(k => overlap(key(k.rows, G), key(f.rows, G)) <= 0.5)) kept.push(f);
  const loose = found.slice(0, 5).map((f, i) => f.n / careless(f.rows, pockets, role, random(i + 5))), does = work(boardWith(top.rows)), foes = role === 'damage' ? [1, 5] : [1], real = foes.map(f => measure(top.rows, { seed: 1, foes: f }));
  console.log([stage, role, rule, process.env.ADDS ?? '', process.env.WITHOUT ? `without ${process.env.WITHOUT}` : ''].join(' ').padEnd(28), `x${(top.n / bare).toFixed(2)}`, `others ${kept.slice(1, 5).map(k => Math.round(k.n / top.n * 100)).join(' ')}`.padEnd(22), `layout x${(loose.reduce((a, b) => a + b, 0) / loose.length).toFixed(2)}`, `met ${[...does.likes.values()].filter(l => l.adds).length}/${does.likes.size}`, `fight ${real.map(r => r.damage.toFixed(0)).join('/')}`, process.env.SAY ? kept.slice(0, 3).map(k => `\n    ${Math.round(k.n / top.n * 100)} ${key(k.rows, G).join(' ')}\n ${process.env.SAY === '2' ? JSON.stringify(k.rows) : ''}`).join('') : '');
}

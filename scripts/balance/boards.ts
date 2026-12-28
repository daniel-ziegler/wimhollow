// "npm run balance:patchwork -- moonsliver 11 9 1 40000 1": looks for the strongest Patchwork of a weapon by trying thousands of small changes in real fights.
// The numbers: pockets, how many of one patch at most, enemies, milliseconds to look for, and a seed. Another seed finds another board, so run a few before you believe one.
// It leaves out patches that are only for staying alive, and enemies stand still and close together, so what lasts or spreads counts for more than in the game.
import { measure, toughness, PATCH_IDS, random } from './patchwork';
import { cellsOf, FIELD, keyOf, PIECES, wornIn, type Placed } from '../../src/rules/patchwork';

const [weapon = 'moonsliver', P = 11, M = 9, F = 1, B = 40000, S = 1, ban = ''] = process.argv.slice(2), room = +P, most = +M, foes = +F, rnd = random(+S * 77 + 5), int = (n: number) => Math.floor(rnd() * n);
const bans = new Set(['buckle', 'rainbow_ribbon', 'quilted_heart', 'gem_heart', 'cloth_heart', 'bluebell', 'garden_gnome', 'seedling', 'acorn_rattle', ...ban.split(',')]);
const pool = PATCH_IDS.filter(i => !bans.has(i));
type Pl = Placed; const size = (ps: Pl[]) => ps.reduce((n, p) => n + (PIECES[p.item]!.free ? 0 : PIECES[p.item]!.cells.length), 0);
const ok = (ps: Pl[]) => { const t = new Set<number>(); for (const p of ps) for (const c of cellsOf(p)) { const k = keyOf(...c); if (c[0] < 0 || c[1] < 0 || c[0] >= FIELD || c[1] >= FIELD || t.has(k)) return false; t.add(k); } const n: Record<string, number> = {}; return size(ps) <= room && ps.every(p => (n[p.item] = (n[p.item] ?? 0) + 1) <= Math.min(most, PIECES[p.item]!.most ?? 99)); };
const rows = (ps: Pl[]) => ps.map(p => [p.item, p.x, p.y, p.turn]) as never;
const score = (ps: Pl[], s: number) => measure(rows(ps), { foes, seconds: s }).damage;
let evals = 0, top: Pl[] = [], topS = -1; const ends = Date.now() + +B, per = +B / 2;
for (let go = 0; go < 2; go++) {
  let ps: Pl[] = []; do ps = [weapon, 'yellow_pendant', 'leather_boots'].map(item => ({ item, x: 1 + int(5), y: 1 + int(5), turn: int(4) }) as Pl); while (!ok(ps));
  let s = score(ps, 8); const from = Date.now(), end = from + per;
  while (Date.now() < end) {
    const t = (Date.now() - from) / per, r = rnd(), i = int(ps.length), patches = ps.length - 3; let next: Pl[];
    const put = (item: string): Pl => { // Next to something that is there, more often than not.
      const by = ps[int(rnd() < 0.7 ? 3 : ps.length)]!, c = cellsOf(by)[int(cellsOf(by).length)]!; return { item, x: c[0] + int(5) - 2, y: c[1] + int(5) - 2, turn: int(4) } as Pl; };
    if (r < 0.4 || !patches) next = [...ps, put(pool[int(pool.length)]!)];
    else if (r < 0.65) next = ps.map((p, j) => (j === i ? put(p.item) : p));
    else { const k = 3 + int(patches); next = r < 0.92 ? ps.map((p, j) => (j === k ? (rnd() < 0.5 ? { ...p, item: pool[int(pool.length)]! } : put(pool[int(pool.length)]!)) : p)) : ps.filter((_, j) => j !== k); }
    if (size(next) > room) { const k = 3 + int(patches); next = next.filter((_, j) => j !== k); }
    if (!ok(next)) continue;
    const n = score(next, 8); evals++;
    if (n >= s || rnd() < Math.exp((n - s) / s / (0.05 * (1 - t) + 0.001))) { ps = next; s = n; }
  }
  // Leave out what does nothing.
  s = score(ps, 30);
  for (let k = ps.length - 1; k > 2; k--) { const less = ps.filter((_, j) => j !== k), n = score(less, 30); if (n >= s * 0.995) { ps = less; s = n; } }
  if (s > topS) { topS = s; top = ps; }
}
const one = measure(rows(top), { foes: 1, seconds: 40 }), five = measure(rows(top), { foes: 5, seconds: 40 });
console.log(JSON.stringify({ weapon, room, most, foes, one: +one.damage.toFixed(1), five: +five.damage.toFixed(1), heals: +one.heals.toFixed(1), evals, patches: top.slice(3).map(p => p.item).sort().join(' '), rows: rows(top) }));

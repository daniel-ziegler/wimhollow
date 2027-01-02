// For the rule "a patch helps everything it touches" (rules/patch-touch.ts): lays the same patches in many ways, fights with each by the real rules, and says how much the places matter, how many different ways are about as good, and which patches get the places between two pieces.
// npm run balance:touch [tries] [seconds] [weapon]
import { TOUCH, useTouch } from '../../src/rules/patch-touch';
useTouch();
import { boardWith, type Row } from '../../src/rules/features/build';
import type { ItemId } from '../../src/rules/items';
import { cellsOf, FIELD, isPatch, keyOf, work } from '../../src/rules/patchwork';
import { measure, random } from './patchwork';
import { finisherNote } from './finishers';
import { strengthFrom } from '../../src/client/ui/strength';

const [tries = 150, seconds = 30] = process.argv.slice(2).map(Number).filter(n => n > 0), only = process.argv.slice(2).find(a => /[a-z]/.test(a) && !a.startsWith('-') && !a.includes('/'));
/** As many pockets as at level 7. */
const SETS: Record<string, { patches: ItemId[]; /** What a point of healing a second is worth in damage. */ heals: number }> = {
  damage: { patches: ['ladybird', 'ladybird', 'quick_feather', 'quick_feather', 'grumpy_stone', 'lucky_penny', 'firecracker'], heals: 0 },
  solo: { patches: ['ladybird', 'quick_feather', 'quick_feather', 'mosquito', 'mosquito', 'firecracker', 'life_patch', 'lucky_penny'], heals: 4 },
  coal: { patches: ['hot_coal', 'ladybird', 'mosquito', 'lucky_penny', 'firecracker'], heals: 1 },
  chain: { patches: ['woodpecker', 'firecracker', 'spirit_bolt', 'ladybird', 'quick_feather', 'quick_feather', 'fire_patch', 'mosquito'], heals: 1 },
};
const WEAPONS = (only ? [only] : ['moonsliver', 'bellringer', 'greatsword', 'nightglass_daggers']) as ItemId[], WEAR: ItemId[] = ['leather_boots', 'blue_pendant'];
const sign = (rows: readonly Row[]) => {
  const board = boardWith(rows), { arrows, chains, currents } = work(board), at = (id: number) => board.pieces[id]!.item, to = new Map<number, Set<string>>();
  for (const a of arrows) if (a.state === 'on' && a.to !== null) { const s = to.get(a.from) ?? to.set(a.from, new Set()).get(a.from)!; s.add(isPatch(at(a.to)) ? at(a.to) : at(a.to) === 'leather_boots' ? 'B' : at(a.to) === 'blue_pendant' ? 'P' : 'W'); }
  for (const c of currents) for (const by of c.by) (to.get(by) ?? to.set(by, new Set()).get(by)!).add(isPatch(at(c.to)) ? at(c.to) : at(c.to) === 'leather_boots' ? 'B' : at(c.to) === 'blue_pendant' ? 'P' : 'W');
  void chains;
  return board.pieces.flatMap((p, id) => (isPatch(p.item) ? [`${p.item}:${[...to.get(id) ?? []].sort().join('+') || '-'}`] : [])).sort();
};
/** Packs everything around what lies there, so that most patches touch something. */
function place(items: readonly ItemId[], luck: () => number): Row[] | null {
  const taken = new Set<number>(), rows: Row[] = [];
  for (const item of items) {
    const fits: { row: Row; touch: number }[] = [];
    for (let turn = 0; turn < 4; turn++) for (let x = 0; x < FIELD; x++) for (let y = 0; y < FIELD; y++) {
      const cells = cellsOf({ item, x, y, turn } as never);
      if (!cells.every(([a, b]) => a >= 0 && b >= 0 && a < FIELD && b < FIELD && !taken.has(keyOf(a, b)))) continue;
      const touch = cells.flatMap(([a, b]) => [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]).filter(([a, b]) => taken.has(keyOf(a!, b!))).length;
      if (!rows.length ? cells.some(([a, b]) => a === 3 && b === 3) : touch) fits.push({ row: [item, x, y, turn] as Row, touch });
    }
    if (!fits.length) return null;
    // Two in a row, the better of them, so that there are good boards among them.
    const picks = Array.from({ length: 2 }, () => fits[Math.floor(luck() * fits.length)]!), best = picks.sort((a, b) => b.touch - a.touch)[0]!;
    rows.push(best.row); for (const c of cellsOf({ item, x: best.row[1], y: best.row[2], turn: best.row[3] } as never)) taken.add(keyOf(...c));
  }
  return rows;
}
/** As good as they play it: some dash whenever they can, and some only now and then. */
const scored = (rows: readonly Row[], heals: number) => Math.max(...[1, 4000].map(dashes => { const m = measure(rows, { seconds, foes: 2, dashes, shifts: true }); return m.damage + m.heals * heals; }));
const shuffled = <T>(all: readonly T[], luck: () => number) => { const a = [...all]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(luck() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };
if (!TOUCH.on) throw new Error('The rule is off');
// "AUDIT=1": what each patch is worth with one, two and three pieces of gear around it, for a Seed Pod build that has something from dashes and energy.
if (process.env.AUDIT) {
  for (const weapon of WEAPONS) for (const rest of [[], ['firecracker']] as ItemId[][]) {
    const base = new Map<string, number[]>(), luck = random(3), audited = (process.env.AUDIT === '1' ? ['hot_coal', 'grumpy_stone', 'firecracker', 'healing_patch', 'ladybird', 'quick_feather', 'lucky_penny', 'stag_beetle', 'mosquito'] : process.env.AUDIT.split(',')) as ItemId[];
    console.log(`\n${weapon}, ${finisherNote(weapon)}${rest.length ? ' with a Seed Pod between sword and boots' : ''}`);
    for (const patch of audited) {
      const by = new Map<string, number>();
      for (let i = 0; i < 4000 && by.size < 14; i++) {
        const rows = place([patch, ...shuffled([weapon, ...WEAR], luck), ...rest], luck); if (!rows) continue;
        const says = sign(rows), mine = says.find(s => s.startsWith(patch))!.split(':')[1]!, pod = says.find(s => s.startsWith('firecracker'))?.split(':')[1] ?? '';
        if (!mine.includes('W') || rest.length && pod !== 'B+W' || by.has(mine)) continue;
        const without = rows.filter(([item]) => item !== patch), was = (base.get(weapon) ?? base.set(weapon, [scored(without, 4)]).get(weapon)!)[0]!;
        by.set(mine, scored(rows, 4) / was - 1);
        if (process.env.CHECK) { const num = (r: readonly Row[]) => { const t = strengthFrom(boardWith(r)); return t.damage + t.heals * 4; }; by.set(`${mine} (number)`, num(rows) / num(without) - 1); }
      }
      console.log(`  ${patch.padEnd(14)} ${[...by].sort((a, b) => a[0].length - b[0].length).map(([to, n]) => `${to} ${n >= 0 ? '+' : ''}${Math.round(n * 100)}%`).join('   ')}`);
    }
  }
  process.exit(0);
}
// "CLIMB=1": the best boards for three ways to play, with any patches for as many pockets as at level 7, found by the number beside the patchwork. Says how many really different ones are about as good, and what lies between gear in them.
if (process.env.CLIMB) {
  const POOL: readonly ItemId[] = ['ladybird', 'quick_feather', 'mosquito', 'lucky_penny', 'grumpy_stone', 'hot_coal', 'firecracker', 'spirit_bolt', 'woodpecker', 'healing_patch', 'bluebell', 'cloth_heart'], POCKETS = 9, MOST = 2;
  const WAYS: Record<string, (s: ReturnType<typeof strengthFrom>) => number> = { damage: s => s.damage, solo: s => s.damage * s.takes / 100 * (1 + s.heals / 12), tank: s => Math.sqrt(s.damage) * (s.takes / 100) ** 2 * (1 + s.heals / 12) };
  const sizeOf = (item: ItemId) => cellsOf({ item, x: 0, y: 0, turn: 0 } as never).length;
  for (const weapon of WEAPONS) for (const [way, worth] of Object.entries(WAYS)) {
    if (process.env.SET && process.env.SET !== way) continue;
    const luck = random(11), found: { score: number; says: string[]; rows: Row[] }[] = [], climbs = tries, any = <T>(a: readonly T[]) => a[Math.floor(luck() * a.length)]!;
    const valued = (rows: readonly Row[]) => { try { return worth(strengthFrom(boardWith(rows))); } catch { return -1; } };
    for (let c = 0; c < climbs; c++) {
      let rows: Row[] | null = null;
      while (!rows) rows = place(shuffled([weapon, ...WEAR], luck), luck);
      let score = valued(rows);
      for (let heat = 1; heat > 0; heat -= 1 / (seconds * 60)) {
        const next = [...rows], kind = luck(), at = Math.floor(luck() * next.length), anywhere = (item: ItemId): Row => [item, Math.floor(luck() * 7), Math.floor(luck() * 7), Math.floor(luck() * 4)] as Row;
        if (kind < 0.35) next.push(anywhere(any(POOL))); else if (kind < 0.45) { if (isPatch(next[at]![0])) next.splice(at, 1); } else if (kind < 0.6) { if (isPatch(next[at]![0])) next[at] = [any(POOL), ...next[at]!.slice(1)] as unknown as Row; } else if (kind < 0.8) next[at] = anywhere(next[at]![0]); else { const o = Math.floor(luck() * next.length), a = next[at]!, b = next[o]!; next[at] = [a[0], b[1], b[2], a[3]] as Row; next[o] = [b[0], a[1], a[2], b[3]] as Row; }
        const patches = next.filter(([item]) => isPatch(item)), cells = next.flatMap(([item, x, y, turn]) => cellsOf({ item, x, y, turn } as never)), keys = new Set(cells.map(([x, y]) => keyOf(x, y)));
        if (patches.reduce((n, [item]) => n + sizeOf(item), 0) > POCKETS || patches.some(([item]) => patches.filter(p => p[0] === item).length > MOST) || keys.size < cells.length || cells.some(([x, y]) => x < 0 || y < 0 || x >= FIELD || y >= FIELD)) continue;
        const then = valued(next);
        if (then > score * (1 - 0.06 * heat * luck())) { rows = next; score = then; }
      }
      found.push({ score, says: sign(rows), rows });
    }
    found.sort((a, b) => b.score - a.score);
    const best = found[0]!.score, patchesIn = (f: (typeof found)[number]) => f.says.map(s => s.split(':')[0]!), shares = (f: (typeof found)[number]) => f.says.filter(s => s.split(':')[1]!.split('+').filter(t => t.length === 1).length > 1);
    // Another build: at least three of its patches are others, or lie between other gear.
    const builds: (typeof found)[number][] = [];
    for (const f of found.filter(f => f.score >= best * 0.93)) if (builds.every(b => { const left = [...b.says]; return f.says.filter(s => { const i = left.indexOf(s); if (i >= 0) left.splice(i, 1); return i < 0; }).length >= 3; })) builds.push(f);
    console.log(`\n${way} ${weapon}, ${finisherNote(weapon)}: best ${best.toFixed(1)}; ${found.filter(f => f.score >= best * 0.93).length} of ${climbs} searches came within 7%, with ${builds.length} different builds`);
    for (const b of builds.slice(0, 3)) console.log(`  ${b.score.toFixed(1)} between gear: ${shares(b).join(' ') || 'nothing'} | others: ${patchesIn(b).filter(p => !shares(b).some(s => s.startsWith(p + ':'))).join(' ')}`, process.env.ROWS ? JSON.stringify(b.rows) : '');
  }
  process.exit(0);
}
for (const [name, { patches, heals }] of Object.entries(SETS).filter(([id]) => !process.env.SET || id === process.env.SET)) for (const weapon of WEAPONS) {
  const luck = random(7), met = new Map<string, { rows: Row[]; says: string[]; score: number }>();
  for (let i = 0; i < tries * 20 && met.size < tries; i++) {
    const rows = place([...shuffled([weapon, ...WEAR], luck), ...shuffled(patches, luck)], luck); if (!rows) continue;
    const says = sign(rows), key = says.join(' ');
    if (!met.has(key)) { met.set(key, { rows, says, score: scored(rows, heals) }); }
  }
  const all = [...met.values()].sort((a, b) => b.score - a.score), best = all[0]!.score, middle = all[Math.floor(all.length / 2)]!.score, good = all.filter(a => a.score >= best * 0.93);
  const shared = new Map<string, number>();
  for (const { says } of good) for (const s of new Set(says)) { const [patch, to = ''] = s.split(':'); if (to.split('+').filter(t => t.length === 1).length > 1) shared.set(patch!, (shared.get(patch!) ?? 0) + 1); }
  console.log(`\n${name} ${weapon}, ${finisherNote(weapon)}: best ${best.toFixed(1)}, middle ${middle.toFixed(1)} (best +${Math.round((best / middle - 1) * 100)}%), worst ${all.at(-1)!.score.toFixed(1)}; ${good.length} of ${all.length} within 7%`);
  console.log(`  between gear in those: ${[...shared].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${Math.round(n / good.length * 100)}%`).join(', ')}`);
  // "CHECK=1": whether the numbers beside the patchwork agree with the fights.
  if (process.env.CHECK) { const told = all.map(a => { const s = strengthFrom(boardWith(a.rows)); return s.damage + s.heals * heals; }), rank = (v: readonly number[]) => { const o = v.map((n, i) => [n, i] as const).sort((a, b) => a[0] - b[0]), out: number[] = []; o.forEach(([, i], nth) => { out[i] = nth; }); return out; }, a = rank(told), b = rank(all.map(x => x.score)), n = a.length, mean = (n - 1) / 2; console.log(`  the number beside it: agrees ${(a.reduce((t, v, i) => t + (v - mean) * (b[i]! - mean), 0) / a.reduce((t, v) => t + (v - mean) ** 2, 0)).toFixed(2)} (1: same order), says ${(told.reduce((t, v) => t + v, 0) / all.reduce((t, x) => t + x.score, 0)).toFixed(2)} of the fights`); }
  for (const g of good.slice(0, 2)) console.log(`  ${g.score.toFixed(1)} ${g.says.join(' ')}`, JSON.stringify(g.rows));
}

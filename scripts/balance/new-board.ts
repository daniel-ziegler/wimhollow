// The board on trial (src/rules/new-board.ts) in simulated fights. Small runs, to see that things work and not to settle numbers.
// "npm run balance -- --new-board" measures how often each action comes, what each patch changes alone beside the weapon, and compares random layouts. `often`, `each`, `boards`, `laid`, `hearts`, `prices` or `row` after it does only that.
import { arena, type Fight, type Outcome } from './arena';
import { USED, type Row } from '../../src/rules/features/build';
import { partOf, secondsOf, startNewBoard, type Act } from '../../src/rules/features/new-board';
import { ALL_HEARTS, layoutFor, lyingOf, patchOf, HITS, PRICE, pushOf, readBoard, STEP, WORTH, type Arm, type Read, type Role, worksAt } from '../../src/rules/new-board';
import { squaresOf } from '../../src/rules/open-sides';
import { FIELD, type Placed } from '../../src/rules/patchwork';
import type { ItemId } from '../../src/rules/items';

startNewBoard('prices');
/** Which squares a piece takes there. Some are longer on this board than in the game. */
const cellsOf = (p: Placed) => squaresOf(lyingOf(p)!);
const only = process.argv.slice(2).filter(a => !a.startsWith('--')), does = (what: string) => !only.length || only.includes(what);
const ONE: Fight = { foes: [['cub', 'elite']], tough: 4 }, GROUP: Fight = { foes: Array.from({ length: 7 }, () => ['imp', 'veteran'] as const), tough: 2 };
const HABIT = { right: 'often', dash: 'into', charge: false } as const, n = (x: number, d = 1) => x.toFixed(d);
const mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / all.length;
const fight = (rows: readonly Row[], how: Fight, seeds: number): Outcome => { const all = Array.from({ length: seeds }, (_, s) => arena(rows, how, HABIT, s + 1)); return { ...all[0]!, seconds: mean(all.map(a => a.seconds)), lost: mean(all.map(a => a.lost)), healed: mean(all.map(a => a.healed)) }; };
const bare = (arm: Arm): Row[] => [[arm, 2, 2, 0], ['leather_boots', 5, 6, 0], ['blue_pendant', 6, 0, 0]];

if (does('often')) for (const arm of ['moonsliver', 'cloud_staff', 'silver_shield'] as const) {
  const many: Record<string, number> = {}, count: (typeof USED)[number] = (_, __, slot) => { many[slot] = (many[slot] ?? 0) + 1; };
  USED.push(count); const { seconds } = fight(bare(arm), { ...ONE, tough: 12 }, 1); USED.splice(USED.indexOf(count), 1);
  const line = (act: Act, slot: string) => `${act} every ${n(seconds / (many[slot] ?? 0))} s (${n(secondsOf(act, arm, 'leather_boots'))} worked out, part ${partOf(act, arm, 'leather_boots')})`;
  console.log(`${arm}: ${n(seconds)} s. ${line('finisher', 'weapon')}, ${line('right', 'offhand')}, ${line('dash', 'boots')}, ${line('shift', 'pendant')}`);
}
if (does('each')) {
  const at = (item: ItemId, x = 3, y = 3, turn = 0): Row => [item, x, y, turn], tries: [string, Row[], Row[]][] = [
    ...(['ladybird', 'healing_patch', 'turtle', 'firecracker', 'mosquito', 'queen_bee', 'crow_feather', 'fire_patch', 'shadow_patch', 'radiance_patch'] as const).map((i): [string, Row[], Row[]] => [i, [], [at(i)]]),
    ['echo_shell at the weapon', [], [at('echo_shell', 3, 3, 2)]], ['echo_shell at a pod', [at('firecracker')], [at('firecracker'), at('echo_shell', 4, 3, 2)]],
    ['black_cat with 2 Shadow', [at('shadow_patch', 3, 2), at('shadow_patch', 3, 4)], [at('shadow_patch', 3, 2), at('shadow_patch', 3, 4), at('black_cat')]],
    ['bird_bath with 2 crows', [at('crow_feather', 3, 2), at('crow_feather', 4, 3)], [at('crow_feather', 3, 2), at('crow_feather', 4, 3), at('bird_bath')]],
    ['star_lantern with Radiance', [at('radiance_patch', 3, 2), at('firecracker', 3, 4, 1)], [at('radiance_patch', 3, 2), at('firecracker', 3, 4, 1), at('star_lantern')]],
    ['candle with Fire', [at('fire_patch')], [at('fire_patch'), at('candle', 4, 3)]],
  ];
  for (const [name, before, after] of tries) for (const [what, how] of [['one', ONE], ['group', GROUP]] as const) { const a = fight([...bare('moonsliver'), ...before], how, 8), b = fight([...bare('moonsliver'), ...after], how, 8); console.log(`${name}, ${what}: ${n(a.seconds)} → ${n(b.seconds)} s, lost ${n(a.lost, 2)} → ${n(b.lost, 2)}, healed ${n(a.healed, 2)} → ${n(b.healed, 2)}`); }
}

// ---- random layouts of the same patches ----
let seed = 7; const luck = () => (seed = (seed * 48271) % 2147483647) / 2147483647, pick = (most: number) => Math.floor(luck() * most);
const SETS: Record<Role, { arm: Arm; patches: ItemId[] }> = {
  damage: { arm: 'moonsliver', patches: ['fire_patch', 'shadow_patch', 'shadow_patch', 'firecracker', 'firecracker', 'crow_feather', 'echo_shell', 'black_cat', 'ladybird', 'queen_bee', 'mosquito'] },
  tank: { arm: 'silver_shield', patches: ['turtle', 'radiance_patch', 'firecracker', 'firecracker', 'healing_patch', 'echo_shell', 'ladybird', 'queen_bee', 'mosquito', 'fire_patch', 'candle'] },
  support: { arm: 'cloud_staff', patches: ['healing_patch', 'radiance_patch', 'echo_shell', 'ladybird', 'queen_bee', 'firecracker', 'firecracker', 'turtle', 'fire_patch', 'fire_patch', 'candle'] },
};
function random(role: Role): Placed[] {
  const { arm, patches } = SETS[role], placed: Placed[] = [];
  for (const item of [arm, 'leather_boots', 'blue_pendant', ...patches] as ItemId[]) for (;;) { const p = { item, x: pick(FIELD), y: pick(FIELD), turn: pick(4) }; if (lay(p, placed)) { placed.push(p); break; } }
  return placed;
}
const lay = (p: Placed, others: readonly Placed[]) => { const mine = cellsOf(p), taken = new Set(others.flatMap(cellsOf).map(String)); return mine.every(([x, y]) => x >= 0 && y >= 0 && x < FIELD && y < FIELD) && !mine.some(c => taken.has(String(c))); };
const rowsOf = (placed: readonly Placed[]): Row[] => placed.map(p => [p.item, p.x, p.y, p.turn]);
/** How well a fight went for a role: how fast it was, and what health was lost and not healed. */
const worth = (role: Role, placed: readonly Placed[], seeds: number) => { const all = [ONE, GROUP].map(how => fight(rowsOf(placed), role === 'support' ? { ...how, team: 2 } : how, seeds)), speed = mean(all.map(a => 100 / a.seconds)), hurt = mean(all.map(a => Math.max(0, a.lost - a.healed))); return { score: role === 'damage' ? speed : speed / (0.35 + hurt), seconds: mean(all.map(a => a.seconds)), hurt }; };
/** One step from there: a patch or a piece of gear somewhere else, turned, or swapped with another. */
function next(placed: readonly Placed[]): Placed[] { for (;;) { const i = pick(placed.length), j = pick(placed.length), all = [...placed]; if (luck() < 0.35 && i !== j) { all[i] = { ...placed[i]!, x: placed[j]!.x, y: placed[j]!.y }; all[j] = { ...placed[j]!, x: placed[i]!.x, y: placed[i]!.y }; } else all[i] = { ...placed[i]!, x: pick(FIELD), y: pick(FIELD), turn: pick(4) }; if (all.every((p, k) => lay(p, all.slice(0, k)))) return all; } }
/** How closely all lies together: the part of all pairs of squares side by side that there could be, and how many patches hang together in the largest clump. */
function shape(placed: readonly Placed[]) { const read = readBoard(placed.flatMap(p => lyingOf(p) ?? [])), seen = new Set<number>(); let most = 0; read.pieces.forEach((_, i) => { if (seen.has(i)) return; const edge = [i]; seen.add(i); let many = 0; while (edge.length) { many++; for (const j of read.sewn[edge.pop()!]!) if (!seen.has(j)) { seen.add(j); edge.push(j); } } most = Math.max(most, many); }); return `largest clump ${most} of ${read.pieces.length}, ${read.sewn.reduce((s, l) => s + l.length, 0) / 2} seams, ${read.pieces.filter((p, i) => patchOf(p.id) && !read.sewn[i]!.length).length} loose`; }
const draw = (placed: readonly Placed[]) => JSON.stringify(rowsOf(placed));
/** The closest heap that there is: everything around the weapon, in a random order. */
function heap(role: Role): Placed[] { const all = random(role), out: Placed[] = []; for (const p of all) { let best: Placed | null = null, near = Infinity; for (let y = 0; y < FIELD; y++) for (let x = 0; x < FIELD; x++) { const t = { ...p, x, y }; if (!lay(t, out)) continue; const d = mean(cellsOf(t).map(([u, v]) => Math.hypot(u - 3, v - 3))) + luck() * 0.4; if (d < near) { near = d; best = t; } } out.push(best!); } return out; }
if (does('boards')) for (const role of (only.map(o => o as Role).filter(o => o in SETS).length ? only.filter(o => o in SETS) : Object.keys(SETS)) as Role[]) {
  const all = Array.from({ length: 40 }, () => random(role)).map(placed => ({ placed, ...worth(role, placed, 2) })).sort((a, b) => b.score - a.score), heaps = Array.from({ length: 12 }, () => heap(role)).map(placed => ({ placed, ...worth(role, placed, 2) })).sort((a, b) => b.score - a.score);
  let best = [all[0]!, heaps[0]!].sort((a, b) => b.score - a.score)[0]!; for (let i = 0; i < 90; i++) { const placed = next(best.placed), now = worth(role, placed, 2); if (now.score > best.score) best = { placed, ...now }; }
  const again = (x: { placed: Placed[] }) => ({ placed: x.placed, ...worth(role, x.placed, 8) }), say = (name: string, x: { placed: Placed[] }) => { const a = again(x); console.log(`  ${name}: ${n(a.score, 2)}, ${n(a.seconds)} s, lost for good ${n(a.hurt, 2)}. ${shape(x.placed)}`); };
  console.log(role); say('best found', best); say('best of 40 random', all[0]!); say('median', all[20]!); say('worst', all[39]!); say('best heap', heaps[0]!); say('median heap', heaps[6]!); console.log(`  ${draw(best.placed)}`);
}
if (does('laid')) for (const role of Object.keys(SETS) as Role[]) for (const arm of ['moonsliver', 'cloud_staff', 'silver_shield'] as const) for (const [what, how] of [['one', ONE], ['group', GROUP]] as const) { const a = fight(layoutFor(role, arm), how, 8), b = fight(bare(arm), how, 8); console.log(`${role}, ${arm}, ${what}: ${n(b.seconds)} → ${n(a.seconds)} s, lost for good ${n(Math.max(0, b.lost - b.healed), 2)} → ${n(Math.max(0, a.lost - a.healed), 2)}. ${Object.entries(a.acts).filter(([k]) => k.startsWith('went')).map(([k, v]) => `${layoutFor(role, arm)[Number(k.slice(5))]?.[0]} ${v}`).join(', ')}`); }
/** Each heart on each of those layouts, in the best of some free places for it: how much damage somebody does until they fall, which counts both how hard they hit and how long they last. 100 is the layout without a heart. */
const LONG = { tough: 1000, falls: true, hearts: 5 } as const, hordes = (one: number, six: number): Fight[] => [{ foes: [['cub', one]], ...LONG }, { foes: Array.from({ length: 6 }, () => ['imp', six] as const), ...LONG }];
/** Enemies that bring each role down after about half a minute. */
const HORDES: Record<Role, Fight[]> = { damage: hordes(2, 3), tank: hordes(5, 4), support: hordes(5, 4) };
const lasts = (rows: readonly Row[], role: Role, seeds: number, first = 0) => HORDES[role].map(how => { const all = Array.from({ length: seeds }, (_, s) => arena(rows, role === 'support' ? { ...how, team: 2 } : how, HABIT, first + s + 1)); return { dealt: mean(all.map(a => a.dealt)), seconds: mean(all.map(a => a.seconds)) }; });
if (only.includes('hearts')) for (const role of (Object.keys(SETS) as Role[]).filter(r => only.length < 2 || only.includes(r))) for (const arm of ['moonsliver', 'cloud_staff', 'silver_shield'] as const) {
  const rows = layoutFor(role, arm), placed = rows.map(([item, x, y, turn]) => ({ item, x, y, turn })), none = lasts(rows, role, 16, 100), part = (all: typeof none) => mean(all.map((a, i) => a.dealt / none[i]!.dealt)) * 100;
  console.log(`${role}, ${arm}: falls after ${none.map(a => n(a.seconds)).join(' and ')} s`);
  for (const heart of ALL_HEARTS) {
    const free = Array.from({ length: FIELD * FIELD }, (_, i): Placed => ({ item: heart, x: i % FIELD, y: Math.floor(i / FIELD), turn: 0 })).filter(p => lay(p, placed)), rowsWith = (p: Placed): Row[] => [...rows, [p.item, p.x, p.y, p.turn]];
    // Places where the board comes to the same are one place.
    const kinds = new Map(free.map(p => { const read = readBoard([...placed, p].flatMap(q => lyingOf(q) ?? [])); return [JSON.stringify([read.strength, read.much, read.elements, read.holds, read.helped]), p]; }));
    const all = [...kinds.values()].sort(() => luck() - 0.5).slice(0, 9).map(p => ({ p, is: part(lasts(rowsWith(p), role, 3)) })).sort((a, b) => b.is - a.is), best = all.slice(0, 2).map(({ p }) => { const now = lasts(rowsWith(p), role, 16, 100); return { p, is: part(now), now }; }).sort((a, b) => b.is - a.is)[0]!, worst = part(lasts(rowsWith(all.at(-1)!.p), role, 16, 100));
    console.log(`  ${heart}: ${n(best.is, 0)} at ${best.p.x},${best.p.y} (${best.now.map(a => n(a.seconds)).join(' and ')} s), worst place ${n(worst, 0)}, ${kinds.size} different places`);
  }
}
/** The layouts that the page begins with: for each weapon a good one, not the best there is. */
if (only.includes('make')) for (const role of Object.keys(SETS) as Role[]) for (const arm of ['moonsliver', 'cloud_staff', 'silver_shield'] as const) {
  SETS[role].arm = arm;
  const readOf = (placed: readonly Placed[]) => readBoard(placed.flatMap(p => lyingOf(p) ?? [])), idle = (placed: readonly Placed[]) => { const read = readOf(placed); return read.pieces.filter((_, i) => !worksAt(read, i)).length; }, score = (placed: readonly Placed[]) => worth(role, placed, 1).score * 0.85 ** idle(placed) * 0.75 ** short(placed), /** Every piece of gear sets something off, and the weapon more than one. */ short = (placed: readonly Placed[]) => { const { sets } = readOf(placed); return Math.max(0, 2 - (sets.weapon?.length ?? 0)) + Number(!sets.pendant?.length) + Number(!sets.boots?.length); };
  let best = Array.from({ length: 300 }, () => heap(role)).sort((a, b) => idle(a) - idle(b))[0]!, had = score(best);
  for (let i = 0; i < 60; i++) { let to = next(best); for (let t = 0; t < 400 && idle(to) > idle(best); t++) to = next(best); if (idle(to) > idle(best)) continue; const now = score(to); if (now > had) { best = to; had = now; } }
  console.log(`  ${role}_${arm} idle ${idle(best)}: ${draw(best)}`);
}
/** The patches with a price: what each does between two things, and whether many of them run away. */
if (only.includes('prices')) {
  const at = (item: ItemId, x: number, y: number, turn = 0): Row => [item, x, y, turn];
  // Its taking side is left, so what lies at x 2 gives to what lies behind it.
  const between = (from: Row[], patch: 'siphon' | 'quick_feather' | 'twin_cherry', to: (x: number) => Row[], rest: Row[]) => { const x = patch === 'siphon' ? 4 : 5, sorted = (all: Row[]) => [...all, ['blue_pendant', 0, 0, 0] as Row].sort((a, b) => Number(b[0] === 'moonsliver') - Number(a[0] === 'moonsliver')); return { without: sorted([...from, ...to(x), ...rest]), with: sorted([...from, at(patch, 3, 3), ...to(x), ...rest]) }; };
  const cases: [string, Row[], (x: number) => Row[], Row[]][] = [
    ['weapon to a crow at the boots', [['moonsliver', 2, 2, 0]], x => [at('crow_feather', x, 3), at('leather_boots', x, 4)], []],
    ['weapon to a pod at the boots', [['moonsliver', 2, 2, 0]], x => [at('firecracker', x, 3), at('leather_boots', x + 1 > 5 ? 5 : x + 1, x + 1 > 5 ? 4 : 3, x + 1 > 5 ? 3 : 0)], []],
    ['boots with a crow to the weapon', [['leather_boots', 2, 3, 1], at('crow_feather', 2, 2)], x => [['moonsliver', x, 2, 0]], []],
    ['empty boots to the weapon', [['leather_boots', 2, 3, 1]], x => [['moonsliver', x, 2, 0]], []],
    ['weapon to boots with a crow', [['moonsliver', 2, 2, 0]], x => [['leather_boots', x, 3, 0], at('crow_feather', x, 2)], []],
  ];
  for (const [name, from, to, rest] of cases) for (const patch of ['siphon', 'quick_feather', 'twin_cherry'] as const) {
    const { without, with: has } = between(from, patch, to, rest), read = readBoard(has.flatMap(([item, x, y, turn]) => lyingOf({ item, x, y, turn }) ?? []));
    console.log(`${patch}, ${name}: ${read.prices.map(p => `takes ${n(p.part * 100, 0)}%, moves ${n(p.moved, 2)}, gives ${n(p.gain * 100, 0)}%`).join('; ') || 'nothing'}. ${[ONE, GROUP].map(how => `${n(fight(without, how, 8).seconds)} → ${n(fight(has, how, 8).seconds)} s`).join(', ')}`);
  }
}
/** What a board is worth on paper, in whole actions for every four seconds: fast enough to look through many thousands of layouts. An element counts as a third more. */
function paper(read: Read): number {
  const slots = Object.keys(read.gear) as ('weapon' | 'pendant' | 'boots')[], luckier = (i: number) => (1 + read.helped[i]!.crits) * (read.elements[i]!.length ? 1.33 : 1), shell = (i: number) => read.shells.reduce((n, s) => (s.of === i ? n + 0.5 : n), 0);
  return slots.reduce((sum, slot) => {
    const at = read.gear[slot]!, quick = 1 + read.helped[at]!.quicker + read.faster[at]!, all = (again: boolean) => (read.sets[slot] ?? []).reduce((n, g) => n + STEP ** g.step * luckier(g.at) * read.strength[g.at]! * (pushOf(read, slot, g.at, again) * (again ? 1 : 1 + shell(g.at)) + (again ? 0 : pushOf(read, slot, g.at, true) * read.twice[g.at]!)), 0);
    const own = slot === 'weapon' ? (HITS.of(read.pieces[at]!.id) / WORTH.second) * luckier(at) * read.strength[at]! * (1 + (read.twice[at]! + shell(at)) * WORTH.finish) : read.elements[at]!.length ? WORTH.ring * read.strength[at]! : 0;
    return sum + quick * (own + (slot === 'weapon' ? 2 * all(false) : all(false) * (1 + (slot === 'pendant' ? shell(at) : shell(at) / 2)) + all(true) * read.twice[at]!));
  }, 0);
}
/** The best boards on paper with so many patches with a price, and then in fights: a few of them should be worth their place, and more of them mustn't get better and better. RATES=1.5,0.3 tries other numbers for what they give and take. */
if (only.includes('row')) for (const role of (Object.keys(SETS) as Role[]).filter(r => only.length < 2 || only.includes(r))) {
  const [gives, takes] = (process.env.RATES ?? '').split(',').map(Number); if (gives) Object.assign(PRICE, { gives, takes: takes || PRICE.takes });
  const first = SETS[role].patches, readOf = (placed: readonly Placed[]) => readBoard(placed.flatMap(p => lyingOf(p) ?? [])), on = (placed: readonly Placed[]) => paper(readOf(placed));
  const more: [string, ItemId[]][] = [['nothing', []], ['a Ladybird', ['ladybird']], ['a Crow', ['crow_feather']], ['siphon', ['siphon']], ['quick_feather', ['quick_feather']], ['twin_cherry', ['twin_cherry']], ...(['beehive', 'frog', 'magpie_nest', 'hot_coal', 'night_owl', 'sunflower'] as const).map((i): [string, ItemId[]] => [i, [i]]), ['all six seekers', ['beehive', 'frog', 'magpie_nest', 'hot_coal', 'night_owl', 'sunflower']], ['2 siphons', ['siphon', 'siphon']], ['one each', ['siphon', 'quick_feather', 'twin_cherry']], ['two each', ['siphon', 'quick_feather', 'twin_cherry', 'siphon', 'quick_feather', 'twin_cherry']], ['two Ladybirds, two Crows, a Queen Bee and a Mosquito', ['ladybird', 'ladybird', 'crow_feather', 'crow_feather', 'queen_bee', 'mosquito']]];
  for (const [name, plus] of more.filter(([name]) => !process.env.ONLY || process.env.ONLY.split(',').some(o => name.includes(o)))) {
    SETS[role].patches = [...first, ...plus];
    const ends = [0, 1, 2, 3, 4, 5].map(() => { let best = heap(role), had = on(best), now = best, is = had; for (let i = 0; i < 9000; i++) { const to = next(now), then = on(to); if (then >= is || luck() < Math.exp((then - is) / (1.2 * (1 - i / 9000) + 0.01))) { now = to; is = then; } if (is > had) { best = now; had = is; } } return { best, had }; }).sort((a, b) => b.had - a.had), fought = ends.slice(0, 3).map(e => worth(role, e.best, 8)), read = readOf(ends[0]!.best);
    console.log(`${role} and ${name}: on paper ${n(ends[0]!.had, 1)}, median ${n(ends[3]!.had, 1)}. Fights ${fought.map(f => n(f.score, 2)).join(', ')}, ${n(mean(fought.map(f => f.seconds)))} s. ${read.prices.map(p => `${read.pieces[p.at]!.id} ${read.pieces[p.from]!.id}→${read.pieces[p.to]!.id} ${n(p.gain * 100, 0)}%`).join(', ')}. Strongest ${n(Math.max(...read.strength), 2)}, twice ${n(Math.max(...read.twice), 2)}`);
  }
}
/** The layouts that the page for these patches, or for those that look for a type, begins with: the best on paper where one of them is at work. */
if (only.includes('trades') || only.includes('seekers')) for (const [role, patch] of only.includes('trades') ? [['damage', 'siphon'], ['tank', 'twin_cherry'], ['support', 'quick_feather']] as const : [['damage', 'hot_coal'], ['tank', 'magpie_nest'], ['support', 'beehive']] as const) {
  const first = SETS[role].patches;
  for (const arm of ['moonsliver', 'cloud_staff', 'silver_shield'] as const) {
    SETS[role].arm = arm; SETS[role].patches = [...first, patch, ...(patch === 'magpie_nest' ? ['crow_feather', 'night_owl'] as const : [])];
    const value = (placed: readonly Placed[]) => { const read = readBoard(placed.flatMap(p => lyingOf(p) ?? [])); return paper(read) * 0.8 ** read.pieces.filter((_, i) => !worksAt(read, i)).length * (read.prices.length || only.includes('seekers') ? 1 : 0.3); };
    const ends = [0, 1, 2, 3].map(() => { let best = heap(role), had = value(best), now = best, is = had; for (let i = 0; i < 9000; i++) { const to = next(now), then = value(to); if (then >= is || luck() < Math.exp((then - is) / (1.2 * (1 - i / 9000) + 0.01))) { now = to; is = then; } if (is > had) { best = now; had = is; } } return { best, had }; }).sort((a, b) => b.had - a.had)[0]!, read = readBoard(ends.best.flatMap(p => lyingOf(p) ?? []));
    console.log(`${role} ${arm} ${n(ends.had, 1)}, idle ${read.pieces.filter((_, i) => !worksAt(read, i)).length}, ${read.prices.map(p => `${read.pieces[p.from]!.id}→${read.pieces[p.to]!.id} ${n(p.gain * 100, 0)}%`).join()}\n      ${arm}: ${draw(ends.best).replaceAll('"', "'").replaceAll(',', ', ')},`);
  }
}

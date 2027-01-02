// "npm run balance:finisher-patches": what patches that wait for a Finisher bring to weapons that reach it often and seldom.
// By the rule on trial, where a patch helps what it touches and costs no energy. The Grasshopper works by its arrow there too.
import { useTouch } from '../../src/rules/patch-touch';
useTouch();
import { boardWith, buildFrom, type Row } from '../../src/rules/features/build';
import type { WeaponName } from '../../src/rules/features/combat';
import type { ItemId } from '../../src/rules/items';
import { cellsOf, FIELD, keyOf, wornOn } from '../../src/rules/patchwork';
import { finisherAt, finishersOf, hold, nameOf } from './finishers';

const [only = 'cloud_staff,edelweiss_spear,moonsliver,frostfang,bellringer', time = '40'] = process.argv.slice(2), seconds = Number(time);
const PATCHES: readonly ItemId[] = ['firecracker', 'echo_shell', 'fire_patch', 'lightning_patch', 'shadow_patch', 'radiance_patch', 'wind_patch'];
const sign = (rows: Row[]) => { const board = boardWith(rows), { slots: { weapon }, chains } = buildFrom(board, wornOn(board)); return JSON.stringify([weapon, chains.filter(l => l.back === 'weapon').length]); };
/** Beside the weapon and nothing else, where it does something for it. */
function beside(bare: Row[], patch: ItemId): Row[] {
  const taken = new Set(bare.flatMap(([item, x, y, turn]) => cellsOf({ item, x, y, turn } as never).map(c => keyOf(...c)))), was = sign(bare);
  for (let turn = 0; turn < 4; turn++) for (let x = 0; x < FIELD; x++) for (let y = 0; y < FIELD; y++) {
    const cells = cellsOf({ item: patch, x, y, turn } as never), rows: Row[] = [...bare, [patch, x, y, turn] as Row];
    if (cells.every(([a, b]) => a >= 0 && b >= 0 && a < FIELD && b < FIELD && !taken.has(keyOf(a, b))) && sign(rows) !== was) return rows;
  }
  throw new Error(`No place for ${patch}`);
}
const more = (now: number, was: number) => `${`${now < was ? '' : '+'}${Math.round((now / was - 1) * 100)}%`.padStart(6)} (${(now - was).toFixed(1).padStart(4)})`;
for (const weapon of only.split(',') as WeaponName[]) {
  const bare = [[weapon, 2, 2, 0], ['leather_boots', 6, 6, 0]] as Row[], { perMinute } = finishersOf(weapon, 20);
  console.log(`\n${nameOf(weapon)}, ${perMinute.toFixed(0)} Finishers a minute. More damage a second against one enemy, and against three:`);
  const base = [1, 3].map(foes => hold(bare, { seconds, foes }).dealt / seconds);
  for (const patch of PATCHES) { const rows = beside(bare, patch), got = [1, 3].map(foes => hold(rows, { seconds, foes })); console.log(`  ${nameOf(patch).padEnd(24)} ${got.map((g, i) => more(g.dealt / seconds, base[i]!)).join('   ')}`); }
  // Several rhythms, because one alone can fall on the same blow each time.
  const dashes = [bare, beside(bare, 'grasshopper')].map(rows => { const all = [3000, 3700, 4400, 5100].map(every => hold(rows, { seconds, dashes: every })), last = finisherAt(weapon); return { dealt: all.reduce((n, g) => n + g.dealt, 0) / seconds / all.length, many: all.reduce((n, g) => n + g.swings.filter(s => s.move === last).length, 0) * 60 / seconds / all.length }; });
  console.log(`  ${'Grasshopper'.padEnd(24)} ${more(dashes[1]!.dealt, dashes[0]!.dealt)}   with a dash about every 4 seconds: ${dashes[0]!.many.toFixed(0)} Finishers a minute without it, ${dashes[1]!.many.toFixed(0)} with it`);
  const turtle = beside(bare, 'turtle');
  console.log(`  ${'Turtle'.padEnd(24)} ${[1000, 2000, 4000].map(hurts => `a hit every ${hurts / 1000} s: ${Math.round((1 - hold(turtle, { seconds, hurts }).lost / hold(bare, { seconds, hurts }).lost) * 100)}% less lost`).join(', ')}`);
}
process.exit(0);

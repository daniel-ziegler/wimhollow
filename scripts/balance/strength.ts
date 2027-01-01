// "npm run balance:strength": how near the numbers beside the patchwork (client/ui/strength.ts) come to real fights, for boards as people have them at levels 2 to 5. What counts is that a better board shows as better.
import { measure } from './patchwork';
import { boardWith, type Row } from '../../src/rules/features/build';
import type { ItemId } from '../../src/rules/items';
import { strengthFrom } from '../../src/client/ui/strength';

const SWORD: Row = ['thorn_sword', 2, 1, 0], sets: readonly (readonly ItemId[])[] = [[], ['ladybird'], ['lucky_penny'], ['quick_feather'], ['stag_beetle'], ['mosquito'], ['fire_patch'], ['lightning_patch'], ['life_patch'], ['shadow_patch'], ['radiance_patch'], ['ladybird', 'lucky_penny'], ['fire_patch', 'quick_feather']];
/** Every place for each of them in turn, and the best one stays. */
function best(patches: readonly ItemId[]): Row[] {
  let rows: Row[] = [SWORD];
  for (const item of patches) {
    let top = -1, next = rows;
    for (let at = 0; at < 64 * 4; at++) {
      const row: Row = [item, at % 8, Math.floor(at / 8) % 8, Math.floor(at / 64)], all = [...rows, row];
      if (rows.some(r => r[1] === row[1] && r[2] === row[2])) continue;
      try { const { damage, heals } = strengthFrom(boardWith(all)); if (damage + heals > top + 1e-9) { top = damage + heals; next = all; } } catch { /* It doesn't fit there. */ }
    }
    rows = next;
  }
  return rows;
}
const plain = measure([SWORD], { dashes: 0, seconds: 60 }).damage, says = strengthFrom(boardWith([SWORD])).damage;
for (const patches of sets) {
  const rows = best(patches), real = [1, 2, 3].map(seed => measure(rows, { seed, dashes: 0, seconds: 60 })), mean = real.reduce((n, r) => n + r.damage, 0) / 3, heals = real.reduce((n, r) => n + r.heals, 0) / 3, told = strengthFrom(boardWith(rows));
  console.log((patches.join(' + ') || 'nothing').padEnd(32), `says ${told.damage.toFixed(1).padStart(5)} (×${(told.damage / says).toFixed(2)})`, `fight ${mean.toFixed(1).padStart(5)} (×${(mean / plain).toFixed(2)})`, `heals ${told.heals.toFixed(1)} / ${heals.toFixed(1)}`);
}

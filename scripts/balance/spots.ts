// "npm run balance:spots": whole boards once gear has fixed spots for patches (patch-spots.ts): what still works once they are sewn again, after each change of weapon, and how long that takes.
import { readFileSync } from 'node:fs';
import { measure } from './patchwork';
import { boardWith, type Row } from '../../src/rules/features/build';
import { sewnRows } from '../../src/rules/features/feel-try';
import { SPOTS, type SpotsOn } from '../../src/rules/patch-spots';
import { sameBoard, work, wornIn, type Board } from '../../src/rules/patchwork';
import { refit, regeared, resewn } from '../../src/rules/refit';
import type { ItemId, Worn } from '../../src/rules/items';

const league = JSON.parse(readFileSync('scripts/balance/roster-boards.json', 'utf8')) as { key: string; stage: string; kind: string; rows: readonly Row[] }[];
const boards: (readonly [string, readonly Row[]])[] = [...(['best_sword', 'best_tank', 'best_healer', 'best_archer', 'best_hammer'] as const).map(id => [id, sewnRows(id)] as const), ...league.filter(b => b.stage === 'late' && b.kind === 'proto').map(b => [b.key, b.rows] as const)];
const SWAPS: readonly ItemId[] = ['moonsliver', 'bellringer', 'nightglass_daggers', 'ramhorn_bow', 'cloud_staff', 'nightglass_halberd', 'harvest_sickle'];
/** Patches that reach gear, by what they are, and all that isn't gear. */
const count = (b: Board) => { const w = work(b), on = new Set(w.arrows.filter(a => a.state === 'on' && a.to !== null && wornIn(b.pieces[a.to]!.item)).map(a => `${a.from}`)), patches = b.pieces.filter(p => !wornIn(p.item)).length; return { on: on.size, patches, loose: w.arrows.filter(a => a.state !== 'on' && a.way >= 0).length }; };
const wornOf = (b: Board, weapon: ItemId) => Object.fromEntries(b.pieces.flatMap(p => { const s = wornIn(p.item); return s ? [[s, s === 'weapon' ? weapon : p.item]] : []; })) as unknown as Worn;
const text = (b: Board) => { const c = count(b); return `${c.on}/${c.patches}`; };
const SEEDS = [1, 2], hurt = (b: Board) => (SEEDS.reduce((n, seed) => n + measure(b.pieces.map((p): Row => [p.item, p.x, p.y, p.turn]), { seed }).damage, 0) / SEEDS.length).toFixed(1);
for (const on of ['off', 'weapon', 'all'] as const satisfies readonly SpotsOn[]) {
  console.log(`\n${on}: connected/patches, damage, then the same after each change of weapon`);
  let slow = 0, n = 0, all = 0, kept = 0, had = 0, lost = 0;
  for (const [name, rows] of boards) {
    SPOTS.on = 'off'; const before = boardWith(rows), was = count(before);
    SPOTS.on = on; const t = performance.now(), now = on === 'off' ? before : resewn(before, 'off'), took = performance.now() - t, out: string[] = [];
    for (const weapon of SWAPS) {
      if (now.pieces.some(p => p.item === weapon)) continue;
      const t2 = performance.now(), next = regeared(now, [], wornOf(now, weapon)), ms = performance.now() - t2, c = count(next.board);
      const back = regeared(next.board, next.layouts, wornOf(now, now.pieces.find(p => wornIn(p.item) === 'weapon')!.item)).board;
      if (!sameBoard(back, now)) out.push('NOT THE SAME BACK');
      slow = Math.max(slow, ms); all += ms; n++; kept += Math.min(c.on, count(now).on); had += count(now).on; lost += count(now).patches - c.patches; out.push(text(next.board));
    }
    console.log(name.padEnd(18), `${was.on}/${was.patches}`, text(now), `${Math.round(took)}ms`.padStart(6), hurt(now).padStart(7), out.join('  '));
  }
  console.log(`kept ${kept} of ${had} connections, ${lost} patches without a place, ${Math.round(all / n)} ms on average, ${Math.round(slow)} at most`);
}

// A chain is told on what starts it (client/ui/chain-text.ts). This runs while the patchwork is drawn, so an error in it would take the whole page away.
import { expect, it } from 'vitest';
import { chainsOn } from '../src/client/ui/chain-text';
import { SEWN_IDS, sewnBoard } from '../src/rules/features/feel-try';
import { work } from '../src/rules/patchwork';

it('tells the chains of every board to try, also without some gear', () => {
  for (const id of SEWN_IDS) {
    const board = sewnBoard(id);
    for (let without = -1; without < board.pieces.length; without++) {
      const less = { ...board, pieces: board.pieces.filter((_, i) => i !== without) }, told = chainsOn(less), said = told.flatMap(c => c.steps.map(s => s.text)).join();
      expect(said, `${id} without ${without}`).not.toMatch(/undefined|NaN|null/);
      // Whatever a fight or gear starts and that does something is told somewhere.
      const does = work(less), acts = does.chains.filter(l => (l.starts || l.back) && (l.does === 'uses' || l.does === 'bursts' || l.does === 'echoes'));
      for (const l of acts) expect(told.some(c => c.from.includes(l.from)), `${id} without ${without}: ${l.item}`).toBe(true);
    }
  }
});

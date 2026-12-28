// Only for trying: how the Patchwork stands when each step of rules/patch-order.ts opens (/?test=patches, and &step=4 behind it). The gear, the pockets and every patch that people can know by then.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { cellsOf, FIELD, isPatch, pocketsIn, wornIn, type Board, type Cell } from '../patchwork';
import { PATCH_STEPS, patchesOf, type StepId } from '../patch-order';
import type { Player } from '../world';
import { wearAll } from './gear';
import { boardOf, lay, liftPockets } from './patchwork';

interface Stop { wear: readonly ItemId[]; level: number; /** When it opens in the game, and what to try. */ when: string; line: string }
const EARLY = ['thorn_sword', 'leather_boots'] as const, LATER = ['moonsliver', 'leather_boots', 'blue_pendant'] as const;
export const TOUR: Record<StepId, Stop> = {
  first: { wear: EARLY, level: 1, when: 'Right after the Seamantis', line: 'Only the Ladybird and the Cloth Heart. Put one on: does it need any explaining?' },
  tricks: { wear: EARLY, level: 1, when: 'The next puzzle, once you have beaten 5 enemies with a patch on', line: 'The Mosquito and the Puffcap come together, so that there is something to choose. Each of the others comes with a puzzle of its own.' },
  friends: { wear: ['bloom_staff', 'leather_boots'], level: 2, when: 'The next puzzle once a second person plays with you and you can make a weapon that helps friends, such as the Wooden Staff', line: 'The Helping Hand: your staff heals friends by itself, and now half as much again. Put it on and heal the friend beside you.' },
  elements: { wear: EARLY, level: 2, when: 'Your first shrine, which gives you a 3rd pocket', line: 'The Fire Patch first, and then Lightning and Life.' },
  price: { wear: EARLY, level: 4, when: 'Level 4, with 5 pockets', line: 'The Grumpy Stone: more of one thing for less of another. The others with a price follow.' },
  energy: { wear: ['thorn_sword', 'leather_boots', 'blue_pendant'], level: 5, when: 'The Wartlock brings the blue pendant, and the next puzzle the first patch about energy', line: 'The Full Moon first. Before this, no patch says anything about energy.' },
  chains: { wear: LATER, level: 5, when: 'Once you have used Shift 5 times', line: 'The Woodpecker and the Firecracker come together, because a chain takes two. Then a Glass Bead, then the rest, one at a time.' },
  neighbours: { wear: LATER, level: 6, when: 'Level 6, with 7 pockets', line: 'The Sunflower first: now it matters what lies beside what.' },
  collections: { wear: ['moonsliver', 'leather_boots', 'yellow_pendant'], level: 8, when: 'The Bellwether brings the yellow pendant', line: 'The Candle first. Tags and their bonuses show from here on, and not before.' },
  benders: { wear: ['moonsliver', 'leather_boots', 'yellow_pendant'], level: 10, when: 'Once you have used a patch of the step before', line: 'The Wind Patch first. These change how others work, so they come last.' },
};
/** The step that an address asks for, by its number or its name. */
export const stopOf = (text: string | null): StepId | null => (text === null ? null : PATCH_STEPS[Number(text) - 1]?.id ?? PATCH_STEPS.find(s => s.id === text)?.id ?? null);
/** Every patch up to this step, the newest first, as the tray shows them. */
export function patchesBy(id: StepId): ItemId[] {
  return PATCH_STEPS.slice(0, PATCH_STEPS.findIndex(s => s.id === id) + 1).reverse().flatMap(s => patchesOf(s.id)).filter(isPatch);
}

/** All pockets on the cloth, close together and beside the gear, and nothing on them yet. */
function withPockets(board: Board, pockets: number): Board {
  const spaces: Cell[] = [], taken = new Set(board.pieces.filter(p => wornIn(p.item)).flatMap(p => cellsOf(p).map(String)));
  const isFree = ([x, y]: Cell) => x >= 0 && y >= 0 && x < FIELD && y < FIELD && !taken.has(String([x, y]));
  while (spaces.length < pockets - 2) {
    const now = [...pocketsIn({ ...board, spaces })], next = now.map(key => [key % FIELD, Math.floor(key / FIELD)] as const).flatMap(([x, y]): Cell[] => [[x, y + 1], [x + 1, y], [x - 1, y], [x, y - 1]]).find(c => isFree(c) && !now.includes(c[1] * FIELD + c[0]));
    if (!next) break;
    spaces.push(next);
  }
  return { ...board, spaces };
}
/** Before anybody looks. The recipes are known in a world for trying. */
export function prepareTour(adventure: Adventure, player: Player, id: StepId) {
  const { wear, level } = TOUR[id];
  adventure.give(player, { needle: 1, ...Object.fromEntries([...wear, ...patchesBy(id)].map(item => [item, id !== 'first' && patchesOf('first').includes(item) ? 2 : 1])) });
  liftPockets(adventure, player, 1 + level);
  wearAll(adventure, player, Object.fromEntries(wear.map(item => [wornIn(item), item])));
  if (id === 'first') return;
  // By now they have a Ladybird on.
  const board = withPockets(boardOf(adventure, player), 1 + level);
  lay(adventure, player, { ...board, pieces: [...board.pieces, { item: 'ladybird', x: board.patch.x, y: board.patch.y, turn: 0 }] });
}

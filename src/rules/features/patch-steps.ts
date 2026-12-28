// When each step of rules/patch-order.ts opens. The group goes through them together: a step opens once its moment in the game has come and somebody has fought with a patch of the step before it.
// Nobody ever has to do this to get on. Whoever leaves the Patchwork alone simply hears of nothing more.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { isPatch } from '../patchwork';
import { PATCH_STEPS, patchesOf, stepOfPatch, type StepId } from '../patch-order';
import type { Player } from '../world';
import { isOnOwn } from './guide-steps';
import { levelOf } from './levels';
import { boardOf } from './patchwork';

/** fights: so many enemies beaten with a patch of the step before. orAny: or so many with any patch at all, so that nobody is stuck behind a step they don't like. shifts: how often somebody used Shift before chains come. */
export const STEPPING = { fights: 5, orAny: 40, shifts: 5 };
/** The levels that give a board enough pockets: 3 for elements, 5 for a price, 7 for neighbours. */
const LEVEL = { elements: 2, price: 4, neighbours: 6 } as const;

/** What the client hears: whether Tags are shown yet. */
export interface StepsNews { tags: boolean }
interface Mine { open: StepId[]; /** How many enemies were beaten with a patch of each open step, and with any patch since it opened. */ own: Partial<Record<StepId, number>>; any: Partial<Record<StepId, number>>; shifts: number; /** They knew patches in any order before there were steps, so they have seen Tags. */ older: boolean }
/** Never rename it. */
const NOTE = 'patchSteps:done';
const mines = new WeakMap<Adventure, Mine>(), looked = new WeakMap<Adventure, number>();
const counts = (value: unknown) => Object.fromEntries(Object.entries(value && typeof value === 'object' && !Array.isArray(value) ? value : {}).filter(([, n]) => typeof n === 'number')) as Mine['own'];
function mineOf(adventure: Adventure): Mine {
  let mine = mines.get(adventure);
  if (!mine) {
    const saved = adventure.recall(NOTE), was = (saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}) as Record<string, unknown>, open: unknown[] = Array.isArray(was.open) ? was.open : [];
    mines.set(adventure, mine = { open: PATCH_STEPS.map(s => s.id).filter(id => open.includes(id)), own: counts(was.own), any: counts(was.any), shifts: Number(was.shifts) || 0, older: was.older === true });
  }
  return mine;
}
const save = (adventure: Adventure) => adventure.remember(NOTE, { ...mineOf(adventure) } as unknown as Note);

export const isStepOpen = (adventure: Adventure, id: StepId): boolean => mineOf(adventure).open.includes(id);
/** Whether a patch may come yet, from a puzzle or as a lucky find. */
export const isPatchTime = (adventure: Adventure, item: ItemId): boolean => { const step = stepOfPatch(item); return step !== undefined && isStepOpen(adventure, step); };
const isUsed = ({ own, any }: Mine, id: StepId) => (own[id] ?? 0) >= STEPPING.fights || (any[id] ?? 0) >= STEPPING.orAny;

const has = (adventure: Adventure, level: number) => [...adventure.players.values()].some(p => levelOf(adventure, p) >= level);
/** Which step comes before each, and what else has to have happened. The first one is opened by the first Needle (teaching.ts). */
const OPENS: Record<Exclude<StepId, 'first'>, { after: StepId; when?(adventure: Adventure, mine: Mine): boolean }> = {
  tricks: { after: 'first' },
  // Beside the others: whoever plays alone misses nothing, and it comes once somebody joins.
  friends: { after: 'tricks', when: a => [...a.players.values()].filter(p => !isOnOwn(a, p)).length > 1 },
  elements: { after: 'tricks', when: a => has(a, LEVEL.elements) },
  price: { after: 'elements', when: a => has(a, LEVEL.price) },
  energy: { after: 'price', when: a => a.knows('blue_pendant') },
  chains: { after: 'energy', when: (_, mine) => mine.shifts >= STEPPING.shifts },
  neighbours: { after: 'chains', when: a => has(a, LEVEL.neighbours) },
  collections: { after: 'neighbours', when: a => a.knows('yellow_pendant') },
  benders: { after: 'collections' },
};

export const showsTags = (adventure: Adventure): boolean => mineOf(adventure).older || isStepOpen(adventure, 'collections');
export const tellSteps = (adventure: Adventure, player?: Player) => { if (!adventure.land.map.empty) adventure.news('patchLessons', { tags: showsTags(adventure) } satisfies StepsNews, player); };
export function openStep(adventure: Adventure, id: StepId) {
  const mine = mineOf(adventure);
  if (mine.open.includes(id)) return;
  mine.open.push(id); save(adventure); tellSteps(adventure);
}
/** For worlds where people sewed before there were steps. */
export function beganEarlier(adventure: Adventure) {
  if (adventure.recall(NOTE) !== undefined && adventure.recall(NOTE) !== null) return;
  mineOf(adventure).older = true; openStep(adventure, 'first');
}

/** Call this once for each enemy that somebody helped to beat, from patch-lessons.ts. */
export function foughtWith(adventure: Adventure, players: readonly Player[]) {
  const mine = mineOf(adventure), open = mine.open.filter(id => !isUsed(mine, id));
  if (!open.length) return;
  const patches = players.flatMap(player => boardOf(adventure, player).pieces.map(p => p.item).filter(isPatch));
  if (!patches.length) return;
  for (const id of open) { mine.any[id] = (mine.any[id] ?? 0) + 1; if (patches.some(p => patchesOf(id).includes(p))) mine.own[id] = (mine.own[id] ?? 0) + 1; }
  if (open.some(id => isUsed(mine, id) || mine.any[id]! % 5 === 0)) save(adventure);
}
/** Somebody used Shift. */
export function shifted(adventure: Adventure) { const mine = mineOf(adventure); if (isStepOpen(adventure, 'energy') && mine.shifts < STEPPING.shifts) { mine.shifts++; save(adventure); } }

/** Opens whatever has come by now. */
export function lookAhead(adventure: Adventure) {
  if (adventure.now - (looked.get(adventure) ?? 0) < 1000 || adventure.land.map.empty) return;
  looked.set(adventure, adventure.now);
  const mine = mineOf(adventure);
  for (const [id, { after, when }] of Object.entries(OPENS) as [Exclude<StepId, 'first'>, (typeof OPENS)['tricks']][])
    if (!mine.open.includes(id) && mine.open.includes(after) && isUsed(mine, after) && (!when || when(adventure, mine))) openStep(adventure, id);
}

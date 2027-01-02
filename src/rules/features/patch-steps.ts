// When each step of rules/patch-order.ts opens. Everyone goes through them at their own pace: a step opens once its moment in the game has come and this person has fought with a patch of the step before it.
// Nobody ever has to do this to get on. Whoever leaves the Patchwork alone simply hears of nothing more.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { isPatch } from '../patchwork';
import { FROM_LEVEL, PATCH_STEPS, patchesOf, stepOfPatch, type StepId } from '../patch-order';
import type { Swapped } from '../powers';
import { PENDANTS } from '../teaches';
import type { Player } from '../world';
import type { ImpKind } from './kinds';
import { levelOf } from './levels';
import { boardOf } from './patchwork';
import type { NextPatch } from './teaching';

/** fights: so many enemies beaten with a patch of the step before. orAny: or so many with any patch at all, so that nobody is stuck behind a step they don't like. shifts: how often they used Shift before chains come. */
export const STEPPING = { fights: 5, orAny: 40, shifts: 5 };
/** The levels that give a board enough pockets: 3 for elements, 4 for a price, 7 for neighbours, 9 for collections, 10 for the rule benders. Single patches can wait for a later one (FROM_LEVEL in patch-order.ts). */
const LEVEL = { elements: 2, price: 3, neighbours: 6, collections: 8, benders: 9 } as const;

/** On trial (`LEADS` in patch-leads.ts): someone's next patch, and the kinds of enemies that would teach them their trick now. */
export interface LeadsNews { next: NextPatch | null; tricks: ImpKind[] }
/** What the client hears: whether Tags are shown yet, or the leads. */
export type StepsNews = { tags: boolean } | LeadsNews;
interface Mine { open: StepId[]; /** How many enemies were beaten with a patch of each open step, and with any patch since it opened. */ own: Partial<Record<StepId, number>>; any: Partial<Record<StepId, number>>; shifts: number; /** The pendants with energy that they have ever had. */ pendants: string[]; /** They knew patches in any order before there were steps, so they have seen Tags. */ older: boolean }
/** Saved by each person's key. Never rename it. */
const note = (key: string) => `patchSteps:${key}`;
const mines = new WeakMap<Adventure, Map<string, Mine>>(), looked = new WeakMap<Adventure, number>();
const counts = (value: unknown) => Object.fromEntries(Object.entries(value && typeof value === 'object' && !Array.isArray(value) ? value : {}).filter(([, n]) => typeof n === 'number')) as Mine['own'];
function mineOf(adventure: Adventure, key: string): Mine {
  let all = mines.get(adventure);
  if (!all) mines.set(adventure, all = new Map());
  let mine = all.get(key);
  if (!mine) {
    const saved = adventure.recall(note(key)), was = (saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}) as Record<string, unknown>, open: unknown[] = Array.isArray(was.open) ? was.open : [];
    all.set(key, mine = { open: PATCH_STEPS.map(s => s.id).filter(id => open.includes(id)), own: counts(was.own), any: counts(was.any), shifts: Number(was.shifts) || 0, pendants: PENDANTS.filter(id => Array.isArray(was.pendants) && was.pendants.includes(id)), older: was.older === true });
  }
  return mine;
}
const save = (adventure: Adventure, key: string) => adventure.remember(note(key), { ...mineOf(adventure, key) } as unknown as Note);

export const isStepOpen = (adventure: Adventure, player: Player, id: StepId): boolean => mineOf(adventure, adventure.key(player)).open.includes(id);
/** Whether this person has ever had this one. */
export const everHad = (adventure: Adventure, player: Player, pendant: Swapped): boolean => mineOf(adventure, adventure.key(player)).pendants.includes(pendant) || !!adventure.bag(player)[pendant];
/** Whether this person has ever had a pendant, so that energy means something to them. */
export const hadPendant = (adventure: Adventure, player: Player): boolean => mineOf(adventure, adventure.key(player)).pendants.length > 0 || PENDANTS.some(id => adventure.bag(player)[id]);
/** Whether a patch may come yet for this person, from a puzzle, a beaten enemy or as a lucky find. Friends can still give them any. */
export const isPatchTime = (adventure: Adventure, player: Player, item: ItemId): boolean => { const step = stepOfPatch(item); return step !== undefined && isStepOpen(adventure, player, step) && levelOf(adventure, player) >= (FROM_LEVEL[item] ?? 1); };
const isUsed = ({ own, any }: Mine, id: StepId) => (own[id] ?? 0) >= STEPPING.fights || (any[id] ?? 0) >= STEPPING.orAny;

/** Which step comes before each, and what else has to have happened. The first one is opened by someone's Needle (teaching.ts). */
const OPENS: Record<Exclude<StepId, 'first'>, { after: StepId; when?(adventure: Adventure, player: Player, mine: Mine): boolean }> = {
  tricks: { after: 'first' },
  elements: { after: 'tricks', when: (a, p) => levelOf(a, p) >= LEVEL.elements },
  price: { after: 'elements', when: (a, p) => levelOf(a, p) >= LEVEL.price },
  energy: { after: 'price', when: (_a, _p, mine) => mine.pendants.length > 0 },
  chains: { after: 'energy', when: (_a, _p, mine) => mine.shifts >= STEPPING.shifts },
  neighbours: { after: 'chains', when: (a, p) => levelOf(a, p) >= LEVEL.neighbours },
  // The yellow pendant alone would be too late: it comes from the last boss, and then the story is over.
  collections: { after: 'neighbours', when: (a, p, mine) => levelOf(a, p) >= LEVEL.collections || mine.pendants.includes('yellow_pendant') },
  benders: { after: 'collections', when: (a, p) => levelOf(a, p) >= LEVEL.benders },
};

export const showsTags = (adventure: Adventure, player: Player): boolean => mineOf(adventure, adventure.key(player)).older || isStepOpen(adventure, player, 'collections');
export const tellSteps = (adventure: Adventure, player: Player) => { if (!adventure.land.map.empty) adventure.news('patchLessons', { tags: showsTags(adventure, player) } satisfies StepsNews, player); };
export function openStep(adventure: Adventure, player: Player, id: StepId) {
  const key = adventure.key(player), mine = mineOf(adventure, key);
  if (mine.open.includes(id)) return;
  mine.open.push(id); save(adventure, key); tellSteps(adventure, player);
}
/** For whoever sewed before there were steps. Call it before anyone joins. */
export function beganEarlier(adventure: Adventure, key: string) {
  const mine = mineOf(adventure, key);
  if (mine.open.length) return;
  mine.older = true; mine.open.push('first'); save(adventure, key);
}

/** Call this once for each enemy that somebody helped to beat, from patch-lessons.ts. */
export function foughtWith(adventure: Adventure, player: Player) {
  const key = adventure.key(player), mine = mineOf(adventure, key), open = mine.open.filter(id => !isUsed(mine, id));
  if (!open.length) return;
  const patches = boardOf(adventure, player).pieces.map(p => p.item).filter(isPatch);
  if (!patches.length) return;
  for (const id of open) { mine.any[id] = (mine.any[id] ?? 0) + 1; if (patches.some(p => patchesOf(id).includes(p))) mine.own[id] = (mine.own[id] ?? 0) + 1; }
  if (open.some(id => isUsed(mine, id) || mine.any[id]! % 5 === 0)) save(adventure, key);
}
/** They used Shift. */
export function shifted(adventure: Adventure, player: Player) {
  const key = adventure.key(player), mine = mineOf(adventure, key);
  if (mine.open.includes('energy') && mine.shifts < STEPPING.shifts) { mine.shifts++; save(adventure, key); }
}

/** Opens whatever has come by now. */
export function lookAhead(adventure: Adventure) {
  if (adventure.now - (looked.get(adventure) ?? 0) < 1000 || adventure.land.map.empty) return;
  looked.set(adventure, adventure.now);
  for (const player of adventure.players.values()) {
    const key = adventure.key(player), mine = mineOf(adventure, key), bag = adventure.bag(player), found = PENDANTS.filter(id => bag[id] && !mine.pendants.includes(id));
    if (found.length) { mine.pendants.push(...found); save(adventure, key); }
    for (const [id, { after, when }] of Object.entries(OPENS) as [Exclude<StepId, 'first'>, (typeof OPENS)['tricks']][])
      if (!mine.open.includes(id) && mine.open.includes(after) && isUsed(mine, after) && (!when || when(adventure, player, mine))) openStep(adventure, player, id);
  }
}
/** For stages to begin at: everything opens that somebody with this level and these pendants would have come to by fighting on the way. */
export function hasFought(adventure: Adventure, player: Player) {
  const key = adventure.key(player), mine = mineOf(adventure, key), bag = adventure.bag(player);
  if (!mine.open.length) return;
  mine.pendants = PENDANTS.filter(id => bag[id] || mine.pendants.includes(id));
  if (mine.pendants.length) mine.shifts = STEPPING.shifts;
  for (const { id } of PATCH_STEPS) {
    if (id === 'first') continue;
    const { after, when } = OPENS[id];
    if (!mine.open.includes(after) || (when && !when(adventure, player, mine))) break;
    openStep(adventure, player, id);
  }
  save(adventure, key);
}

// The order of the patches as somebody may want it, for the page where people try and change it (/?test=patches). Nothing here reaches the real game: that goes by patch-order.ts and features/patch-steps.ts.
// Whoever approves an order there sends it, and then those two are changed by hand.
import type { ItemId } from './items';
import { needsPendant, isPatch, KINDS, PIECES, roomOf, TAGS, type Tag } from './patchwork';
import { PATCH_PARTS, PATCH_STEPS, type PatchStep, type StepId } from './patch-order';

/** What opens a step. Each but the Needle also waits until people have beaten 5 enemies with a patch of the step before.
 * level: they are at least at that one. has: what they own by then. */
interface Opening { says: string; short: string; level?: number; has?: ItemId; needs?: ItemId }
export const TRIGGERS = {
  needle: { says: 'You get the Needle, right after the Seamantis', short: 'the Needle', level: 1 },
  used: { says: 'You have used the step before', short: 'using the step before' },
  shrine: { says: 'Your first shrine, with a 3rd pocket', short: 'your first shrine', level: 2 },
  level3: { says: 'Level 3, with 4 pockets', short: 'level 3', level: 3 },
  level4: { says: 'Level 4, with 5 pockets', short: 'level 4', level: 4 },
  level5: { says: 'Level 5, with 6 pockets', short: 'level 5', level: 5 },
  blue: { says: 'Your first pendant, from the Wartlock', short: 'your first pendant', level: 5, has: 'blue_pendant' },
  shift: { says: 'You have used Shift 5 times', short: 'using Shift', level: 5, needs: 'blue_pendant' },
  level6: { says: 'Level 6, with 7 pockets', short: 'level 6', level: 6 },
  level7: { says: 'Level 7, with 8 pockets', short: 'level 7', level: 7 },
  yellow: { says: 'The yellow pendant, from the Bellwether', short: 'the yellow pendant', level: 8, has: 'yellow_pendant' },
  level9: { says: 'Level 9, with 10 pockets', short: 'level 9', level: 9 },
} as const satisfies Record<string, Opening>;
export type Trigger = keyof typeof TRIGGERS;
const openingOf = (trigger: Trigger): Opening => TRIGGERS[trigger];
export const TRIGGER_IDS = Object.keys(TRIGGERS) as Trigger[];

/** How the patches of a step come after those that explain it. */
export const COMES = { choose: 'You choose 1 of 2', random: 'One at random', order: 'One by one, in this order' } as const;
export type Comes = keyof typeof COMES;
export const COMES_IDS = Object.keys(COMES) as Comes[];

export interface PlanStep { id: StepId; trigger: Trigger; comes: Comes; /** So many of its patches come at once when it opens. */ first: number; patches: ItemId[] }
export interface Plan { steps: PlanStep[]; /** Patches that nobody gets. */ aside: ItemId[] }

const OPENS: Record<StepId, Trigger> = { first: 'needle', tricks: 'used', elements: 'shrine', price: 'level4', energy: 'blue', chains: 'shift', neighbours: 'level6', collections: 'yellow', benders: 'used' };
export const suggestion = (): Plan => ({ steps: (PATCH_STEPS as readonly (PatchStep & { id: StepId })[]).map(({ id, first, next = [], others }) => ({ id, trigger: OPENS[id], comes: 'choose', first: first.length, patches: [...first, ...next, ...others] })), aside: [] });
/** The one new idea of each step. */
export const IDEAS: Record<StepId, string> = {
  first: 'A patch beside your gear makes it better.',
  tricks: 'Every patch does something of its own, and you choose.',
  elements: 'Your weapon can burn, shock or heal.',
  price: 'More of one thing for less of another.',
  energy: 'Patches can change what you do with energy.',
  chains: 'One patch sets off the next one.',
  neighbours: 'It matters what lies beside what.',
  collections: 'Patches of one kind belong together. Tags show from here on.',
  benders: 'These change how others work.',
};
export const nameOfStep = (id: StepId) => PATCH_STEPS.find(s => s.id === id)!.name;

/** As text for an address, without anything that would have to be escaped. */
export const planText = ({ steps, aside }: Plan) => [...steps.map(s => [s.id, s.trigger, s.comes, s.first, s.patches.join('.')].join('-')), aside.join('.')].join('*');
/** Reads it back. null if it isn't one, or a patch is missing or in it twice. */
export function readPlan(text: unknown): Plan | null {
  if (typeof text !== 'string' || text.length > 4000) return null;
  const parts = text.split('*'), all = suggestion(), known = new Set<string>(all.steps.flatMap(s => s.patches)), itemsOf = (list: string) => list.split('.').filter(Boolean) as ItemId[];
  const aside = itemsOf(parts.pop()!), steps: PlanStep[] = [];
  for (const part of parts) {
    const [id = '', trigger = '', comes = '', first = '', list = ''] = part.split('-');
    if (!all.steps.some(s => s.id === id) || !Object.hasOwn(TRIGGERS, trigger) || !Object.hasOwn(COMES, comes) || !/^\d$/.test(first)) return null;
    steps.push({ id: id as StepId, trigger: trigger as Trigger, comes: comes as Comes, first: Number(first), patches: itemsOf(list) });
  }
  const has = [...steps.flatMap(s => s.patches), ...aside];
  return new Set(steps.map(s => s.id)).size === all.steps.length && steps.length === all.steps.length && has.length === known.size && new Set(has).size === has.length && has.every(p => known.has(p)) ? { steps, aside } : null;
}

/** What somebody has when a step opens. */
export interface Stand { wear: ItemId[]; level: number; /** Every patch of the steps before, the newest first. */ before: ItemId[]; /** Those that they are likely to have: all that explain a step, and LIKELY more of each. */ likely: ItemId[]; /** The ones that this step opens with. */ first: ItemId[]; foes: string }
/** A guess: nobody has every patch of a step before the next one opens. */
const LIKELY = 2;
export const pocketsAt = (level: number) => 1 + level;
export function standAt({ steps }: Plan, at: number): Stand {
  let level = 1, pendant: ItemId | null = null;
  for (const { trigger } of steps.slice(0, at + 1)) {
    const t = openingOf(trigger);
    // It can't happen yet, so it brings nothing.
    if (t.needs && !pendant) continue;
    level = Math.max(level, t.level ?? 1); pendant = t.has === 'blue_pendant' && pendant ? pendant : t.has ?? pendant;
  }
  // The first pendant comes before any silver, and both before a second pendant.
  const silver = pendant === 'yellow_pendant' || pendant !== null && steps[at]!.trigger !== 'blue', step = steps[at]!;
  return {
    wear: [silver ? 'moonsliver' : 'thorn_sword', 'leather_boots', ...(pendant ? [pendant] : [])], level,
    before: steps.slice(0, at).reverse().flatMap(s => s.patches), likely: steps.slice(0, at).reverse().flatMap(s => s.patches.slice(0, s.first + LIKELY)), first: step.patches.slice(0, step.first),
    foes: level < 2 ? 'imp*3' : level < 5 ? 'imp*3,cub' : level < 8 ? 'totter,imp*2,cub' : 'totter.elite,cub,imp*2',
  };
}

const STARTS = (Object.keys(PIECES) as ItemId[]).filter(item => PIECES[item]!.chain?.starts), DOES = (Object.keys(PIECES) as ItemId[]).filter(item => PIECES[item]!.chain?.does);
const ELEMENT_PATCHES = (Object.keys(PIECES) as ItemId[]).filter(item => item.endsWith('_patch') && isPatch(item) && !PIECES[item]!.chain);
/** What a boss or a rock brings comes with these. */
const PARTS_AT: { readonly [P in ItemId]?: { level: number; from: string } } = { ember: { level: 5, from: 'the Wartlock' }, storm_pearl: { level: 8, from: 'the Bellwether' }, dawnsilver: { level: 5, from: 'the silver rocks' } };

/** A thing that can't work in an order: at which step, about which patch, and what is wrong. `needs` are other patches, one of which has to come sooner. */
export interface Problem { step: number; patch?: ItemId; kind: 'needs' | 'pendant' | 'pockets' | 'part' | 'trigger' | 'empty' | 'many' | 'start'; needs?: ItemId[]; much?: number; from?: string }
export function problemsOf(plan: Plan): Problem[] {
  const all: Problem[] = [], has = new Set<ItemId>();
  plan.steps.forEach((step, at) => {
    const { level, wear } = standAt(plan, at), pendant = wear.length > 2, t = openingOf(step.trigger), add = (p: Omit<Problem, 'step'>) => { all.push({ step: at, ...p }); };
    if ((at === 0) !== (step.trigger === 'needle')) add({ kind: 'start' });
    else if (t.needs && !pendant) add({ kind: 'trigger', from: 'the first pendant' });
    // What came already doesn't open anything: the step would open together with the one before.
    else if (at && t.level && t.level <= standAt(plan, at - 1).level && step.trigger !== 'shift') add({ kind: 'trigger' });
    if (!step.patches.length) add({ kind: 'empty' });
    if (step.first > 2) add({ kind: 'many', much: step.first });
    for (const patch of step.patches) has.add(patch);
    // Within a step, whatever comes first explains it, so the rest of the step can be meant too.
    for (const patch of step.patches) {
      const { chain, counts, bends } = PIECES[patch]!, some = (needs: ItemId[]) => { const others = needs.filter(n => n !== patch); if (!others.some(n => has.has(n))) add({ kind: 'needs', patch, needs: others }); };
      const tagged = (tag: Tag) => ELEMENT_PATCHES.filter(p => TAGS[p]?.includes(tag));
      if (needsPendant(patch) && !pendant) add({ kind: 'pendant', patch });
      if (chain) some(chain.starts ? DOES : STARTS); else if (PIECES[patch]!.conducts) some(STARTS);
      if (counts) { const { of } = counts; some((Object.keys(KINDS) as ItemId[]).filter(p => KINDS[p] === of)); }
      if (patch === 'candle') some(tagged('fire')); if (patch === 'storm_kite') some(tagged('lightning'));
      if (patch === 'acorn_cup') some(ELEMENT_PATCHES); else if (bends?.on) some(tagged(bends.on as Tag));
      if (roomOf(patch) > pocketsAt(level)) add({ kind: 'pockets', patch, much: roomOf(patch) });
      const part = PATCH_PARTS[patch], from = part && PARTS_AT[part];
      if (from && level < from.level) add({ kind: 'part', patch, from: from.from });
    }
  });
  return all;
}

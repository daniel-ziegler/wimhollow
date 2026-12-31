// What you have learned about each profession and which knacks you picked, as the server last said. The lists are in rules/professions.ts.
import type { Mark } from '../rules/features/hunt';
import { beatOf, bigsOf, chainAfter, CRAFT_IDS, flies, KNACK, KNACKS, knacksAt, levelAt, NO_FLOW, stacksFrom, wideFrom, type Big, type Craft, type Flow, type KnackId } from '../rules/professions';
import { eaterOf, type Eater } from '../rules/food';

export const learned: Record<Craft, number> = { gathering: 0, farming: 0, cooking: 0 };
/** Whether gathering is on trial in this world (rules/gathers.ts), as the server said. Elsewhere it is no profession, and nothing here shows it. */
export const trial = { on: false };
/** The professions that this world has. */
export const craftsHere = () => CRAFT_IDS.filter(craft => craft !== 'gathering' || trial.on);
export const picked = new Set<KnackId>();
/** Whether you picked it and are far enough for it. */
export const hasKnack = (id: KnackId) => picked.has(id) && levelAt(KNACKS[id].craft, learned[KNACKS[id].craft]) >= KNACKS[id].at;
/** The big levels of a profession where you can pick and haven't. */
export const waiting = (craft: Craft): Big[] => bigsOf(craft).filter(at => levelAt(craft, learned[craft]) >= at && !knacksAt(craft, at).some(id => picked.has(id)));
export const anyWaiting = () => craftsHere().some(craft => waiting(craft).length > 0);
/** What you are in the middle of. The browser counts your blows ahead, and the server has the last word. */
export const flow: { -readonly [K in keyof Flow]: Flow[K] } = { ...NO_FLOW };
export const setFlow = (now: Flow) => { Object.assign(flow, now); };
/** The tree, rock or plant that is marked for you. */
export const hunt: { mark: Mark | null } = { mark: null };
/** How many times as wide the gold part of your next blow is. */
export const wider = () => wideFrom(learned.gathering, hasKnack, flow);
export const fliesNow = () => flies(hasKnack, flow);
/** Counts a blow, and says how many times as hard it hits. */
export function countBlow(blow: Parameters<typeof chainAfter>[1]): number { flow.chain = chainAfter(flow.chain, blow, hasKnack); return beatOf(flow.chain, blow, hasKnack); }
/** How many times as many gathered things fit in one of your stacks, as growsFor says on the server. */
export const stacksGrow = () => (trial.on ? stacksFrom(learned.gathering, hasKnack) : 1);
/** What stands under a blow for whoever has a knack that needs a chain. */
export function chainText(): string {
  const { chain } = flow;
  if (chain < 2 || !(['hot_streak', 'in_flow', 'unbroken', 'fifth_beat', 'full_chain'] as const).some(hasKnack)) return '';
  return `${chain} in a row${hasKnack('hot_streak') ? `: finds +${Math.round(Math.min(KNACK.chain.most, chain) * KNACK.chain.luck * 100)}%` : ''}`;
}
/** What your cooking knacks do for whatever you eat. */
export const eater = (): Eater => eaterOf(hasKnack('long_glow'), hasKnack('big_appetite'));

// The sliders for what each tier and trait of enemies does, in the section "Enemies" of ?test=feel. The numbers are in rules/features/kinds/ranks.ts.
import { powerIn, setPower, TIER_IDS, TIERS, TRAIT_IDS, TRAITS, type Power, type TierId, type TraitId } from '../../../rules/features/kinds/ranks';
import { keptHere } from '../pane';
import { inWords, isMoved, sliderGroups, type Slider } from './feel-knobs';

/** Health and speed have to stay above 0, because things are divided by them. */
const WORDS: Partial<Record<keyof Power, readonly [name: string, min: number, max: number]>> = {
  health: ['Health', 0.2, 8], damage: ['Damage', 0, 4], speed: ['Speed', 0.3, 2], rest: ['Rest after an attack', 0.1, 2], chase: ['How far it chases', 0.3, 4], size: ['Size', 0.6, 2], reach: ['How far attacks reach', 0.8, 1.5], haste: ['How fast it winds up', 0.7, 1.6],
  pushed: ['How far hits push it', 0, 3], dazed: ['How long hits stop it', 0.1, 2], spots: ['Attacks by itself from, in tiles', 0, 10], slips: ['Hits send it aside', 0, 1.5], leads: ['Aims ahead of you, in seconds', 0, 0.6], flanks: ['Circles while it waits', 0, 1.5],
};
type Id = TierId | TraitId;
const IDS: readonly Id[] = [...TIER_IDS, ...TRAIT_IDS], KEYS = Object.keys(WORDS) as (keyof Power)[];
const nameOf = (id: Id) => (Object.hasOwn(TIERS, id) ? TIERS[id as TierId] : TRAITS[id as TraitId]).name;
const START = new Map(IDS.flatMap(id => KEYS.map(key => [`${id}.${key}`, powerIn(id, key)] as const)));
const slidersOf = (id: Id): Slider[] => KEYS.map(key => { const [name, min, max] = WORDS[key]!; return { part: nameOf(id), key, name, min, max, step: key === 'reach' || key === 'haste' ? 0.01 : 0.05, was: START.get(`${id}.${key}`)!, get: () => powerIn(id, key), set: value => setPower(id, key, value) }; });

/** What was moved, for the address: "champion.health.4,beefy.size.1.2". */
export const rankMoves = () => IDS.flatMap(id => slidersOf(id).filter(k => Math.abs(k.get() - k.was) > 1e-6).map(k => `${id}.${k.key}.${Number(k.get().toFixed(3))}`)).join(',');
export const rankMoved = (): string[] => IDS.flatMap(id => inWords('', slidersOf(id)));
export const rankKnobsMoved = (): Slider[] => IDS.flatMap(slidersOf).filter(isMoved);
export function readRankMoves(text: string | null) {
  for (const one of (text ?? '').split(',')) {
    const [id, key, ...rest] = one.split('.'), value = Number(rest.join('.')), k = IDS.includes(id as Id) ? slidersOf(id as Id).find(s => s.key === key) : undefined;
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}

/** changed: after each move. */
export function rankKnobs(changed: () => void) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div'), opened = new Map<string, boolean>(keptHere.read<[string, boolean][]>('rank-knobs'));
  let here: readonly Id[] = [];
  title.textContent = 'What this tier and these traits do'; inside.className = 'feel-knobs'; element.append(title, inside);
  const note = document.createElement('p'); note.textContent = '1 is the same as a Grunt. New enemies have it, and those that are there change too.';
  const draw = () => { inside.replaceChildren(note, ...sliderGroups(here.flatMap(slidersOf), 'rank', opened, () => keptHere.write('rank-knobs', [...opened]), changed, draw)); };
  return {
    element,
    /** Which are chosen now. */
    shows(ids: readonly Id[]) { if (inside.childElementCount && ids.join() === here.join()) return; here = ids; draw(); },
  };
}

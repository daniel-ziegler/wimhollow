// How scary Elites are, in the section "Enemies" of ?test=feel: with it or as before, and its sliders. The rules are in rules/features/kinds/dread.ts.
import { BLOOM, DREAD, dreadAnew, SIGNS, FIERCE, HEAVY, NICKS, STURDY, STURDY_SMALL, useDread } from '../../../rules/features/kinds/dread';
import { CHARM, CHARMS } from '../../view/features/charm';
import type { Fresh } from '../../fresh';
import { inWords, isMoved, sliderLine, type Slider } from './feel-knobs';

const PART = 'Scarier Elites';
/** Chosen with buttons, and kept in the link like a slider. */
const LOOK: Slider = { part: PART, key: 'petal.look', name: `Bellstilt: the light around her petals (${CHARMS.map((c, i) => `${i}: ${c}`).join(', ')})`, min: 0, max: CHARMS.length - 1, step: 1, was: CHARM.look, get: () => CHARM.look, set: value => { CHARM.look = value; } };
/** In the order of the buttons. */
export const ELITES = ['imp', 'cub', 'thistlurk', 'netter', 'hive', 'totter', 'whirl', 'bellstilt', 'fleecer', 'oompaw', 'moletain'] as const;
const one = <T extends object>(of: T, id: string, key: keyof T & string, name: string, min: number, max: number, step: number): Slider => ({ part: PART, key: `${id}.${key}`, name, min, max, step, was: Number(of[key]), get: () => Number(of[key]), set: value => { (of as Record<string, unknown>)[key] = value; dreadAnew(); } });
const KNOBS: readonly Slider[] = [LOOK,
  one(STURDY, 'sturdy', 'elite', 'Health of a large Elite (1: as before), for the next ones', 1, 6, 0.1), one(STURDY_SMALL, 'small', 'elite', 'Health of a small Elite, such as an imp or a cub', 1, 10, 0.1),
  one(FIERCE, 'fierce', 'elite', 'How hard every Elite hits (1: as before), for the next ones', 1, 3, 0.05), one(HEAVY, 'heavy', 'most', 'The most that one of their big blows takes', 34, 150, 1),
  one(NICKS, 'nicks', 'much', 'Small fast hits: how much they take (0: none)', 0, 3, 0.1), one(NICKS.by.elite!, 'nicks', 'every', 'Small fast hits of an Elite: from one to the next, in milliseconds', 400, 3000, 20),
  one(BLOOM.elite, 'cloud', 'sturdy', 'Bellstilt Elite: her health (1: as before), for the next ones', 1, 3, 0.1), one(BLOOM.elite, 'cloud', 'wide', 'Bellstilt Elite: how far the cloud spreads (1: as before)', 0.6, 2, 0.05), one(BLOOM.elite, 'cloud', 'mends', 'Bellstilt Elite: health the others get back each second in it', 0, 0.3, 0.01), one(BLOOM.elite, 'cloud', 'again', 'Bellstilt Elite: from one cloud to the next, in milliseconds', 3000, 12000, 100),
  one(BLOOM.petal, 'petal', 'speed', 'Bellstilt Elite: how fast petals fly (4.1: as before)', 4, 16, 0.5), one(BLOOM.petal, 'petal', 'big', 'Bellstilt Elite: how big petals are (1: as before)', 1, 3, 0.1), one(BLOOM.petal, 'petal', 'harm', 'Bellstilt Elite: how much their poison hurts (1: as before)', 0.5, 3, 0.1), one(BLOOM.petal, 'petal', 'blow', 'Bellstilt Elite: damage where one hits', 0, 40, 1),
  one(BLOOM.plain, 'plain', 'wide', 'Plain Bellstilt: how far the cloud spreads (1: as before)', 0.6, 2, 0.05), one(BLOOM.plain, 'plain', 'mends', 'Plain Bellstilt: health the others get back each second in it', 0, 0.3, 0.01),
  one(SIGNS.imp, 'imp', 'again', 'Thistle imp: from one leap after its slashes to the next, in milliseconds', 1000, 10000, 250),
  one(SIGNS.cub, 'cub', 'far', 'Thistle cub: how far its last slash tears (1: as another)', 1, 3, 0.1), one(SIGNS.cub, 'cub', 'shows', 'Thistle cub: how much longer that one shows, in milliseconds', 0, 600, 25),
  one(SIGNS.thistlurk, 'lurk', 'longer', 'Thistlurk: how far it whirls and back (1: as another)', 0.8, 2, 0.05), one(SIGNS.hive, 'hive', 'at', 'Grumblehive: at how many people it throws at once', 1, 4, 1),
  one(SIGNS.totter, 'totter', 'far', 'Totterstack: how far its sweep reaches (1: as its slam)', 0.6, 1.6, 0.05), one(SIGNS.totter, 'totter', 'wind', 'Totterstack: how long the sweep shows, in milliseconds', 300, 1600, 50),
  one(SIGNS.whirl, 'whirl', 'faster', 'Whirligill: how much faster with each hit', 0, 0.4, 0.02), one(SIGNS.whirl, 'whirl', 'wider', 'Whirligill: how much wider with each hit', 0, 0.4, 0.02),
  one(SIGNS.oompaw, 'horn', 'pull', 'Blarebell: how fast it pulls people closer (they walk 4.4)', 0, 5, 0.2), one(SIGNS.oompaw, 'horn', 'far', 'Blarebell: from how far it pulls', 3, 10, 0.5),
  one(SIGNS.moletain, 'peak', 'at', 'Grumpeak: how many rows of stones at once', 1, 4, 1), one(SIGNS.netter, 'net', 'at', 'Snare imp: how many nets, or rocks, at once', 1, 3, 1), one(SIGNS.netter, 'net', 'again', 'Snare imp: how soon its next nets come (1: as another)', 0.3, 1, 0.05), one(SIGNS.netter, 'net', 'wide', 'Snare imp: how wide its nets are (1: as another)', 0.6, 2, 0.05), one(SIGNS.netter, 'net', 'hits', 'Snare imp: how hard its nets and rocks hit (1: as another)', 1, 4, 0.1),
];
export const dreadMoved = () => KNOBS.filter(isMoved);
/** What the entry began with, which counts as unchanged. */
let begun = false;
export const dreadWords = () => [...(DREAD.on === begun ? [] : [DREAD.on ? 'Elites: scarier' : 'Elites: as in the game now']), ...inWords('', KNOBS)];
/** What an entry of fresh.ts begins with. */
export function dreadFor(f: Fresh | null) { begun = f?.dread === true; useDread(begun); }
/** "new,petal.speed.8" for the address. */
export const dreadText = () => [DREAD.on ? 'new' : 'before', ...dreadMoved().map(k => `${k.key}.${Number(k.get().toFixed(2))}`)].join(',');
export function readDread(text: string | null) {
  if (text === null) return;
  const parts = text.split(',');
  useDread(parts[0] === 'new');
  for (const part of parts) {
    const [id, key, ...rest] = part.split('.'), value = Number(rest.join('.')), k = KNOBS.find(s => s.key === `${id}.${key}`);
    if (k && rest.length && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value)));
  }
}
/** changed: after each move. choices: what stands above the sliders. */
export function dreadKnobs(changed: () => void, ...choices: HTMLElement[]) {
  const element = document.createElement('details'), title = document.createElement('summary'), inside = document.createElement('div');
  title.textContent = PART; inside.className = 'feel-knobs'; inside.append(...choices, ...KNOBS.filter(k => k !== LOOK).map(k => sliderLine(k, changed)));
  element.append(title, inside);
  return element;
}

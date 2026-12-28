// The section "Mix anything" of ?test=feel: any weapon as if it were made of another material, with any element, also those that no pendant gives yet.
// All of it comes from client/makings/, so a new material or element stands here by itself. Only what is drawn changes, and not what a blow does.
import type { ImpKind } from '../../../rules/features/kinds';
import type { WeaponName } from '../../../rules/features/combat';
import { ITEMS } from '../../../rules/items';
import { BODIES, MATERIAL_IDS, MATERIALS, POWERS, type Change, type Material, type Trait, type Traits } from '../../makings/matter';
import { makingOf, mixAgain, mixOf, PARTS, swapped } from '../../makings/mix';
import { ALL, type Element } from '../../pack/look';
import type { Elements } from '../../elements';
import { keptHere } from '../pane';
import { inWords, isMoved, sliderGroups, type Slider } from './feel-knobs';

const TRAITS: Record<Trait, string> = { hard: 'Hard', shines: 'Shiny', glows: 'Glows when hot', burns: 'Burns', leads: 'Leads lightning', lives: 'Alive', wet: 'Wet' };
const CHANGES: Record<keyof Change, readonly [name: string, min: number, max: number]> = {
  tint: ['Colors it', -1, 1.5], bright: ['Shines', -1, 1], xMany: ['How many pieces', 0.2, 3], xSize: ['Size', 0.3, 3], xLong: ['Length', 0.4, 3], xFast: ['Speed', 0.3, 3], xLife: ['How long they fly', 0.3, 3], xFalls: ['Weight', 0, 2], falls: ['Pulled down', -12, 12], drag: ['Slowed by the air', -2, 6], sways: ['Sways', -0.5, 1.5], up: ['Flies up', -1, 4], embers: ['Embers', 0, 2], jumps: ['Sparks jump across', 0, 1.5], floats: ['Floats', 0, 1], blooms: ['Leaves grow', 0, 1],
};
/** Which of these numbers show in an enemy's pieces, in the weapon's, or in both. Those that would do nothing get no slider. */
const parts: Record<keyof typeof PARTS, string> = { element: 'How much the element changes', material: 'Pieces of the weapon', enemy: 'Pieces of the enemy' };
type Numbers = Record<string, number>;
const START = new Map<string, number>();
function slider(part: string, id: string, key: string, own: Numbers, name: string, min: number, max: number): Slider {
  const at = `${id}.${key}`; if (!START.has(at)) START.set(at, own[key]!);
  return { part, key: at, name, min, max, step: (max - min) / 200 > 0.02 ? 0.05 : 0.01, was: START.get(at)!, get: () => own[key]!, set: value => { own[key] = value; mixAgain(); } };
}
const strengths = () => (Object.keys(PARTS) as (keyof typeof PARTS)[]).map(key => slider('How much each part does', 'part', key, PARTS, parts[key], 0, 3));
/** Only what the element of now asks about: how shiny something is does nothing to fire. */
const traits = (title: string, id: string, like: Traits, e: Element | null) => (e ? (Object.keys(TRAITS) as Trait[]).filter(t => POWERS[e].on[t]) : []).map(t => slider(title, id, t, like as unknown as Numbers, TRAITS[t], 0, 1));
const power = (e: Element) => { const { name, always, on } = POWERS[e], of = (title: string, id: string, c: Change) => (Object.keys(c) as (keyof Change)[]).map(key => slider(`${name}${title}`, id, key, c as Numbers, ...CHANGES[key]));
  const after = POWERS[e].after as unknown as Numbers | undefined, goes = after ? [...(POWERS[e].after?.how === 'zap' ? [] : [slider(`${name}, afterwards`, `${e}.after`, 'ms', after, 'How long it goes on', 100, 3000)]), slider(`${name}, afterwards`, `${e}.after`, 'size', after, 'Size', 0.1, 2)] : [];
  return [...goes, ...of(', on everything', `${e}.always`, always), ...(Object.keys(on) as Trait[]).flatMap(t => of(`, on what is: ${TRAITS[t].toLowerCase()}`, `${e}.${t}`, on[t]!))]; };
/** All there are, for the address. */
const every = (): Slider[] => [...strengths(), ...ALL.flatMap(e => [...power(e), ...MATERIAL_IDS.flatMap(m => traits('', m, MATERIALS[m], e)), ...(Object.keys(BODIES) as ImpKind[]).flatMap(k => traits('', k, BODIES[k], e))])];

/** Every slider here that was moved. One that stands under several names counts once. */
export const mixMoved = (): Slider[] => [...new Map(every().filter(isMoved).map(k => [k.key, k])).values()];
export const mixWords = (): string[] => [...(swapped.material ? [`Made of: ${MATERIALS[swapped.material].name}`] : []), ...(swapped.element ? [`Element: ${POWERS[swapped.element].name}`] : []), ...inWords('Mix', mixMoved())];
/** "amber,frost,part.enemy~2": the material, the element that no pendant gives, and what was moved. Empty if all is as in the game. */
export function mixText() {
  const moved = [...new Set(every().filter(isMoved).map(k => `${k.key}~${Number(k.get().toFixed(3))}`))];
  return swapped.material || swapped.element || moved.length ? [swapped.material ?? '-', swapped.element ?? '-', ...moved].join(',') : '';
}
export function readMix(text: string | null) {
  const [material, element, ...moved] = (text ?? '').split(',');
  swapped.material = MATERIAL_IDS.includes(material as Material) ? material as Material : null; swapped.element = ALL.includes(element as Element) ? element as Element : null;
  if (moved.length) { const all = every(); for (const one of moved) { const [key, much] = one.split('~'), k = all.find(s => s.key === key), value = Number(much); if (k && much && Number.isFinite(value)) k.set(Math.min(k.max, Math.max(k.min, value))); } }
}

/** What the page tells this section, and what it can ask of the page. */
export interface Asks { elements: Elements; you: () => number; /** Puts on the pendant that really gives this, or takes it off. */ wear(e: Element | null): void; /** Something at random: a weapon and an enemy. */ surprise(): void; changed(): void }
/** Those that a pendant gives, with all that they do. */
const REAL: readonly Element[] = ['fire', 'lightning', 'life'];
export function mixer({ elements, you, wear, surprise, changed }: Asks) {
  const element = document.createElement('div'), says = document.createElement('p'), before = keptHere.read<[string, boolean][]>('mixer'), opened = new Map<string, boolean>(before);
  let weapon: WeaponName = 'thorn_sword', worn: Element | null = null, foe: ImpKind | null = null, real: Element | undefined, put: Element | null = null;
  element.className = 'feel-knobs'; says.className = 'does';
  const pick = (name: string, on: boolean, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', String(on)); b.addEventListener('click', () => { act(); mixAgain(); draw(); changed(); b.blur(); }); return b; };
  const titled = (title: string, ...all: HTMLElement[]) => { const head = document.createElement('strong'), picks = document.createElement('div'); head.textContent = title; picks.className = 'picks'; picks.append(...all); return [head, picks]; };
  const now = () => swapped.element ?? worn;
  const choose = (e: Element | null) => { swapped.element = e && !REAL.includes(e) ? e : null; worn = e && REAL.includes(e) ? e : null; wear(worn); };
  /** Whether moving this changes anything that is drawn with what is worn and met right now. What was moved stays, so that it can be put back. */
  const shows = (k: Slider) => {
    if (isMoved(k) || k.key.includes('.after.')) return true;
    const was = k.get(), seen = () => JSON.stringify(mixOf(weapon, now(), foe), (key, value: unknown) => (key === 'making' ? undefined : value)), before = seen(), far = [k.min, k.max].some(value => { k.set(value); return seen() !== before; });
    k.set(was); return far;
  };
  function draw() {
    const e = now(), { material } = makingOf(weapon), mix = mixOf(weapon, e, foe), name = weapon === 'fists' ? 'Bare hands' : ITEMS[weapon].name;
    says.textContent = `${name}${swapped.material ? `, made of ${MATERIALS[material].name.toLowerCase()}` : ''}${mix.element ? `, with ${POWERS[mix.element].name.toLowerCase()}` : ''}${foe ? `, on ${BODIES[foe].name.toLowerCase()}` : ''}`;
    element.replaceChildren(says,
      ...titled('Material', pick('As made', !swapped.material, () => { swapped.material = null; }), ...MATERIAL_IDS.filter(m => m !== 'skin').map(m => pick(MATERIALS[m].name, swapped.material === m, () => { swapped.material = m; }))),
      ...titled('Element', pick('None', !e, () => choose(null)), ...ALL.map(one => pick(POWERS[one].name, e === one, () => choose(one)))),
      pick('Surprise me', false, () => { const any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!; swapped.material = any(MATERIAL_IDS.filter(m => m !== 'skin')); surprise(); choose(any(ALL)); }),
      ...sliderGroups([...strengths(), ...traits(`The material: ${MATERIALS[material].name}`, material, MATERIALS[material], mix.element), ...(foe ? traits(`The enemy: ${BODIES[foe].name}`, foe, BODIES[foe], mix.element) : []), ...(mix.element ? power(mix.element) : [])].filter(shows), 'mix', opened, () => keptHere.write('mixer', [...opened]), changed, draw));
  }
  return {
    element,
    /** After it was read from somewhere else. */
    again() { mixAgain(); draw(); },
    /** What is worn and whom it meets now. */
    wears(w: WeaponName, e: Element | null, kind: ImpKind | null) { if (w === weapon && e === worn && kind === foe && element.childElementCount) return; if (e && e !== worn) swapped.element = null; weapon = w; worn = e; foe = kind; draw(); },
    /** The game goes on hearing from the rules which element there really is, so what was put in its place goes in again. */
    frame() {
      const { edges } = elements, id = you(), is = edges.get(id);
      if (is !== put) real = is;
      if (swapped.element) { put = swapped.element; if (is !== put) edges.set(id, put); }
      else if (put) { if (is === put) { if (real) edges.set(id, real); else edges.delete(id); } put = null; }
    },
  };
}

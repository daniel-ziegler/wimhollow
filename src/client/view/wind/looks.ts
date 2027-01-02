// The air that a blade and a heavy blow move, in several looks. The game has Torn gust, `brush`, and ?test=feel lets you switch between all of them. `today` is the painted look from before, which combat.ts and tiers.ts draw.
// Every number of the looks is in WIND_LOOKS, and each of them is a slider there. How they are drawn is in wind.ts and paint.ts beside this.
import * as THREE from 'three';
import type { WeaponName } from '../../../rules/features/combat';
import { airOfBody, mixOf, type Mix } from '../../makings/mix';
import type { Foe } from '../../makings/matter';
import type { Element } from '../../pack/look';
import type { Knob } from '../../tune';

export type WindLook = 'today' | 'strands' | 'gust' | 'brush' | 'shimmer' | 'puffs';
export const WIND_NAMES: Record<WindLook, string> = { strands: 'Curling strands', brush: 'Torn gust', gust: 'Leaves and grass', shimmer: 'Bent air', puffs: 'Mist puffs', today: 'Before' };
/** wide: how wide a trail is. stays: how long one stays behind the blade, in milliseconds. amount: how many strands, leaves or puffs. strong: how clearly all of it shows. drift: how far it goes on by itself.
 * tall: how high or wide a ring is. fades: how long a ring stays once it is out, in milliseconds. */
export interface WindNumbers { wide: number; stays: number; amount: number; strong: number; drift: number; tall: number; fades: number; /** How thick a trail is, in tiles, so that it looks like a body of air from every side. */ thick: number }
export const WIND_LOOKS: Record<Exclude<WindLook, 'today'>, WindNumbers> = {
  strands: { wide: 1, stays: 230, amount: 1, strong: 0.95, drift: 1, tall: 1, fades: 260, thick: 0 },
  gust: { wide: 1, stays: 300, amount: 1, strong: 1, drift: 1, tall: 1, fades: 240, thick: 0 },
  brush: { wide: 1, stays: 230, amount: 1, strong: 0.92, drift: 1, tall: 1, fades: 240, thick: 0.1 },
  shimmer: { wide: 1, stays: 220, amount: 1, strong: 1, drift: 1, tall: 1, fades: 200, thick: 0 },
  puffs: { wide: 1, stays: 380, amount: 1, strong: 1, drift: 1, tall: 1, fades: 260, thick: 0 },
};
/** What is drawn, for trails and for rings. This is the game's own look, and only ?test=feel changes it. */
export const wind: { trail: WindLook; ring: WindLook } = { trail: 'brush', ring: 'brush' };

const WORDS: Record<keyof WindNumbers, readonly [name: string, min: number, max: number, step: number]> = {
  wide: ['Width of the trail', 0.2, 3, 0.05], stays: ['How long the trail stays', 60, 1000, 10], amount: ['How much of it', 0, 3, 0.05], strong: ['Strength', 0, 1.5, 0.05], drift: ['Drifts on', 0, 3, 0.05], tall: ['Size of the ring', 0.2, 3, 0.05], fades: ['How long the ring stays', 40, 1000, 10], thick: ['Thickness of the trail', 0, 0.4, 0.01],
};
const OWN = structuredClone(WIND_LOOKS);
const RING_ONLY: readonly (keyof WindNumbers)[] = ['tall', 'fades'], TRAIL_ONLY: readonly (keyof WindNumbers)[] = ['wide', 'stays', 'thick'];
/** The sliders of the looks that are chosen. blade: whether the blade moves any wind, which one with a trail of flames doesn't. */
export const windKnobs = (blade = true): readonly Omit<Knob, 'item'>[] => [...new Set(blade ? [wind.trail, wind.ring] : [wind.ring])].flatMap(look => look === 'today' ? [] : (Object.keys(WORDS) as (keyof WindNumbers)[]).filter(key => (key !== 'thick' || look === 'brush') && !((!blade || wind.trail !== look) && TRAIL_ONLY.includes(key)) && !(wind.ring !== look && RING_ONLY.includes(key))).map(key => {
  const [name, min, max, step] = WORDS[key];
  return { part: `Wind: ${WIND_NAMES[look]}`, key: `${look}.${key}`, name, min, max, step, was: OWN[look][key], get: () => WIND_LOOKS[look][key], set: (value: number) => { WIND_LOOKS[look][key] = value; } };
}));
/** "brush,strands,brush.wide.1.5": the look of trails, that of rings, and what was moved. */
export const windText = () => [wind.trail, wind.ring, ...windKnobs().filter(k => Math.abs(k.get() - k.was) > 1e-6).map(k => `${k.key}.${Number(k.get().toFixed(3))}`)].join(',');
const lookOf = (text: string | undefined): WindLook | null => (text && Object.hasOwn(WIND_NAMES, text) ? text as WindLook : null);
export function readWind(text: string | null, first: WindLook) {
  const [trail, ring, ...moved] = (text ?? '').split(',');
  wind.trail = lookOf(trail) ?? first; wind.ring = lookOf(ring) ?? wind.trail;
  for (const one of moved) { const [look, key, ...rest] = one.split('.'), value = Number(rest.join('.')), knob = windKnobs().find(k => k.key === `${look}.${key}`); if (knob && rest.length && Number.isFinite(value)) knob.set(Math.min(knob.max, Math.max(knob.min, value))); }
}

/** The lit side of the air and its shaded side. */
export type Tint = readonly [light: THREE.Color, shade: THREE.Color];
const tint = (light: THREE.ColorRepresentation, shade: THREE.ColorRepresentation): Tint => [new THREE.Color(light), new THREE.Color(shade)];
/** Of a combo that a Firefly makes stronger, and of one that mends. Every other tint comes from what the weapon is made of and the element in it. */
export const TINTS = { life: tint(0xf3ffd2, 0x8fd672), firefly: tint(0xf8ffc4, 0xa9d63c) } as const;
/** The air of a weapon with Shadow in it. It is drawn as shadow that burns: dark inside, lit along its front, and torn behind. */
export const DARK = new WeakSet<Tint>();
const tints = new WeakMap<Mix, Tint>();
/** The air that this weapon moves with this element in it (client/makings/). A burning blade has a trail of its own flames instead (view/features/elements.ts), and only its rings are wind. */
export function tintOf(weapon: WeaponName, element: Element | null | undefined): Tint { const m = mixOf(weapon, element, null); let own = tints.get(m); if (!own) { tints.set(m, own = tint(...m.air)); if (element === 'shadow') DARK.add(own); } return own; }
const bodies = new Map<string, Tint>();
/** The air that an enemy or a boss moves, in the color of what it is made of. */
export function tintOfBody(enemy: Foe, element: Element | null = null): Tint { const key = `${enemy} ${element}`; let own = bodies.get(key); if (!own) bodies.set(key, own = tint(...airOfBody(enemy, element))); return own; }

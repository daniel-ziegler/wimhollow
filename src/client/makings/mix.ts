// The rules that put the descriptions in matter.ts together. Whoever draws an effect asks `mixOf` and draws what it says, without knowing which weapon, material, element or enemy it was.
import { clamp } from '../../rules/numbers';
import type { WeaponName } from '../../rules/features/combat';
import { hex, LOOK, type Element } from '../pack/look';
import { BODIES, MAKINGS, MATERIALS, PIECES, POWERS, PLAIN, type Air, type Change, type Foe, type Four, type Making, type Material, type Matter, type Piece, type Sort, type Stuff, type Trait, type Traits } from './matter';

/** Pieces as they fly, with the colors that each of them picks from. */
export interface Flying extends Piece { colors: readonly number[] }
/** What a weapon breaks into, with what the element makes of it, see Change. */
export interface Broken extends Sort { embers: number; jumps: number; floats: number; blooms: boolean }
/** The same, and what it is a piece of. */
export interface Breaking extends Broken { of: Material }
/** Some matter with an element in it: its colors, and what comes off an enemy (`pieces`) or a weapon (`sorts`). */
export interface Changed { colors: Four; pieces: Flying[]; sorts: Broken[]; /** How far it has become the element, from 0 to 1. */ tint: number; /** How much it shines by itself: above 0 is brighter than daylight, below is dark. */ bright: number }
export interface Mix { making: Making; element: Element | null; /** The weapon's half and the enemy's. */ item: Changed & { sorts: Breaking[] }; body: Changed; /** How long the element goes on in this enemy. 1 is as long as in an imp. */ stays: number; /** The air that a blow with it moves: its trail and the ring of a slam. */ air: Air }

/** How much each part does, where 1 is all that matter.ts says. Tobias wanted only a few pieces, on 28 December 2026. The section "Mix anything" of ?test=feel has a slider for each. */
export const PARTS = { element: 1, material: 0.1, enemy: 0.1 };
/** Only for trying, in the same section: what somebody put in place of the real material and element. */
export const swapped: { material: Material | null; element: Element | null } = { material: null, element: null };

const TRAITS = ['hard', 'shines', 'glows', 'burns', 'leads', 'lives', 'wet'] as const satisfies readonly Trait[];
export const lerpColor = (a: number, b: number, t: number): number => {
  let out = 0; for (const s of [16, 8, 0]) { const x = (a >> s) & 255, y = (b >> s) & 255; out |= Math.round(x + (y - x) * clamp(t)) << s; } return out;
};
/** The three tones of an element's light, from the edge in. */
export const tonesOf = (e: Element): readonly [string, string, string] => { const { deep, middle, core } = LOOK[e]; return [deep, middle, core]; };
export const fourOf = (e: Element): Four => { const l = LOOK[e]; return [hex(l.deep), hex(l.middle), hex(l.bright), hex(l.core)]; };

/** Everything that an element does to matter like this, as one change. What multiplies is raised to how much of the trait there is, so that half as much of it does half as much. */
function changeOf(like: Traits, e: Element | null): Required<Change> {
  const all: Required<Change> = { tint: 0, bright: 0, xMany: 1, xSize: 1, xLong: 1, xFast: 1, xLife: 1, xFalls: 1, falls: 0, drag: 0, sways: 0, up: 0, embers: 0, jumps: 0, floats: 0, blooms: 0 };
  if (!e) return all;
  const add = (c: Change, much: number) => { for (const key of Object.keys(c) as (keyof Change)[]) if (key[0] === 'x') all[key] *= c[key]! ** much; else all[key] += c[key]! * much; };
  const { always, on } = POWERS[e]; add(always, PARTS.element); for (const t of TRAITS) if (on[t]) add(on[t], like[t] * PARTS.element);
  all.tint = clamp(all.tint); all.bright = Math.max(-1, Math.min(1, all.bright));
  return all;
}
const times = ([a, b]: readonly [number, number], n: number, more = 0) => [a * n + more, b * n + more] as const;

/** What becomes of matter once an element is in it. */
export function changed(m: Matter | Stuff, e: Element | null): Changed {
  const c = changeOf(m, e), own = e ? fourOf(e) : m.colors, tinted = (color: number, i: number) => lerpColor(color, own[Math.min(3, i)]!, c.tint);
  // The hottest part goes first, and the shade keeps more of what it was made of.
  const colors = m.colors.map((color, i) => tinted(color, i)) as unknown as Four;
  const sorts = 'sorts' in m ? m.sorts.map(s => ({ ...s, part: s.part * c.xMany, long: s.long * c.xSize * c.xLong, wide: s.wide * c.xSize, fast: s.fast * c.xFast, falls: s.falls * c.xFalls + c.falls, drag: Math.max(0.2, s.drag + c.drag), life: s.life * c.xLife, embers: clamp(c.embers), jumps: clamp(c.jumps), floats: clamp(c.floats), blooms: c.blooms > 0.5 })) : [];
  return { colors, sorts, tint: c.tint, bright: c.bright, pieces: m.gives.map(([sort, many, kept = m.colors]) => {
    const p: Piece = PIECES[sort];
    return { ...p, many: many * c.xMany, fast: p.fast * c.xFast, up: times(p.up, 1, c.up), falls: p.falls * c.xFalls + c.falls, drag: Math.max(0.2, p.drag + c.drag), sways: Math.max(0, p.sways + c.sways), life: times(p.life, c.xLife), size: times(p.size, c.xSize), shape: [p.shape[0], p.shape[1], p.shape[2] * c.xLong] as const, colors: e ? [...kept.map((color, i) => tinted(color, Math.min(3, i))), ...(c.bright > 0.3 ? [own[3]] : [])] : kept };
  }) };
}

/** Whether everything of this element around a weapon is loose, so that nothing is drawn on the blade or along its way. */
export const looseOnly = (e: Element) => { const { wears } = POWERS[e]; return !!wears && !wears.coat; };

/** Moved air is nearly white on its lit side and takes the color of the material, or of the element, in its shade. */
function airOf(m: Pick<Stuff, 'air' | 'colors'>, e: Element | null): Air {
  const [light, shade] = m.air ?? [lerpColor(PLAIN[0], m.colors[3], 0.6), lerpColor(PLAIN[1], m.colors[1], 0.6)]; if (!e) return [light, shade];
  const [, middle, , core] = fourOf(e), [l, s] = POWERS[e].air ?? [lerpColor(PLAIN[0], core, 0.6), middle]; return [lerpColor(light, l, PARTS.element), lerpColor(shade, s, PARTS.element)];
}

const lightOf = (c: number) => 0.3 * (c >> 16) + 0.59 * (c >> 8 & 255) + 0.11 * (c & 255);
/** The air that an enemy or a boss moves by itself: with a claw, a leap or its whole body. The lightest of its colors is on the lit side, so that dark ones don't stir up mud. */
export const airOfBody = (enemy: Foe, element: Element | null = null): Air => { const [a, b, c, d] = [...BODIES[enemy].colors].sort((p, q) => lightOf(p) - lightOf(q)) as [number, number, number, number]; return airOf({ colors: [a, b, c, d] }, element); };

/** How much of a weapon's `hint` flies along, next to what it is made of. */
const HINT = 0.25;
const known = new Map<string, Mix>();
/** Forget what was worked out, after a number has changed. */
export const mixAgain = () => known.clear();
export const makingOf = (weapon: WeaponName): Making => (swapped.material ? { way: MAKINGS[weapon].way, material: swapped.material } : MAKINGS[weapon]);
/** What happens when this strikes that. element: what a pendant or a patch puts in. A weapon by itself has none. body: null for something that isn't an enemy, such as the air or the ground. */
export function mixOf(weapon: WeaponName, element: Element | null | undefined, enemy: Foe | null): Mix {
  const making = makingOf(weapon), e = element ?? null, key = `${making.material} ${e} ${enemy} ${weapon}`, had = known.get(key);
  if (had) return had;
  const body: Matter = enemy ? BODIES[enemy] : { ...MATERIALS.stone, gives: [] }, power = e ? POWERS[e] : null;
  const more = (all: Changed, much: number): Changed => ({ ...all, pieces: all.pieces.map(p => ({ ...p, many: p.many * much })), sorts: all.sorts.map(s => ({ ...s, part: s.part * much })) });
  const stays = power ? Math.max(0.25, 1 + TRAITS.reduce((sum, t) => sum + (power.stays[t] ?? 0) * (body[t] - BODIES.imp[t]), 0)) : 0;
  const item = more(changed(MATERIALS[making.material], e), PARTS.material), from = (of: Material, much: number): Breaking[] => more(changed(MATERIALS[of], e), PARTS.material * much).sorts.map(s => ({ ...s, of }));
  const mix: Mix = { making, element: e, item: { ...item, sorts: [...from(making.material, 1), ...(making.hint ? from(making.hint, HINT) : [])] }, body: more(changed(body, e), PARTS.enemy), stays, air: airOf(MATERIALS[making.material], e) };
  known.set(key, mix); return mix;
}

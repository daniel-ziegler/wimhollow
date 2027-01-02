// On trial, only in the lab (`&tank=areas`, client/alone.ts): one patch for each of the three base elements that counts the patches of its element in the area around it, as the Black Cat does for Shadow. It points at the weapon, and its Finisher shows the count.
// What they do in a fight is in features/area-patches.ts, and the patches themselves are made in `useAreas` (tank-trial.ts).
import type { ItemId } from './items';
import { STOKES, TORCH } from './base-elements';
import { TANK } from './tank-trial';

/** wait, apart: until the first flame lands, and between two, in milliseconds. near: how far from the enemy that the Finisher hit they still find others, in tiles. */
export const FLAMES = { damage: 8, wait: 420, apart: 110, near: 5 };
/** The ring of a Star Lantern: reach and damage with one patch, and for each further one. */
export const HALO = { reach: 2, wider: 0.45, damage: 10, more: 10 };
/** Each in the words of its tooltip, and what one patch in the area is. */
export const AREA_SAYS: { readonly [I in ItemId]?: { readonly says: string; readonly of: string; readonly gives: (many: number) => string } } = {
  candle: { says: 'Your Finisher throws one flame for each Fire patch in its area', of: 'Fire', gives: many => `${many} ${many === 1 ? 'flame' : 'flames'} with every Finisher${TANK.builds ? `, and fire up to ${Math.round(TORCH.hottest * (STOKES.from + STOKES.each * many) * 10) / 10} times as strong` : ''}` },
  star_lantern: { says: 'Your Finisher sets off a ring of light, larger and stronger for each Radiance patch in its area', of: 'Radiance', gives: many => `a ring with ${HALO.damage + HALO.more * (many - 1)} damage` },
  black_cat: { says: 'Your weapon gets 10% more critical hits for each Shadow patch in its area', of: 'Shadow', gives: many => `+${many * 10}% critical hits` },
};
/** About how much each thing does for one Finisher, to compare layouts. */
const WORTH: { readonly [I in ItemId]?: number } = { firecracker: 20, spirit_bolt: 14, echo_shell: 12, claw_patch: 18 };
const OFTEN = { weapon: 1, boots: 0.5, pendant: 0.15 } as const;
/** counted: a patch in the area. turned: an element on a patch that goes off, or on the weapon. */
const PART = { counted: 10, turned: 5 };
/** On the page with whole boards: how often what starts a chain does for each Finisher, where a Lucky Penny goes by the critical hits of three blows, and what the weapon's element, a Grasshopper and a plate are worth. */
const STARTS = { breaks: 0.6, kills: 0.2, crits: 3 }, WHOLE = { element: 50, opens: 20, plate: 15 };
interface Worked {
  readonly chains: readonly { readonly starts?: string; readonly from: number; readonly item: ItemId; readonly next: readonly number[]; readonly back: string | null; readonly much: number; readonly elements?: readonly unknown[] }[];
  readonly cores: { readonly weapon?: { readonly stronger: number; readonly flames: number; readonly halos: number; readonly crits: number; readonly opens: boolean; readonly plates: number; readonly added: readonly { readonly from: number }[]; readonly elements: readonly unknown[]; readonly embers?: readonly unknown[] } | undefined };
}
/** One number for a whole layout, so that people see at once whether a move helped. */
export function areaWorth({ chains, cores: { weapon } }: Worked): number {
  const by = new Map(chains.map(l => [l.from, l])); let all = 0;
  if (weapon) all += 60 * (weapon.stronger - 1) + PART.counted * (weapon.flames + weapon.halos + weapon.crits * 10) + (weapon.elements.length || weapon.embers?.length ? PART.turned * 2 : 0);
  for (const [slot, often] of Object.entries(OFTEN)) {
    const seen = new Set(chains.filter(l => l.back === slot).map(l => l.from));
    for (const id of seen) { const l = by.get(id); if (!l) continue; all += often * (WORTH[l.item] ?? 0) * l.much + (l.elements?.length ? often * PART.turned : 0); for (const to of l.next) seen.add(to); }
  }
  if (TANK.builds && weapon) {
    if (weapon.elements.length || weapon.embers?.length) all += WHOLE.element;
    if (weapon.opens) all += WHOLE.opens;
    if (weapon.plates) all += WHOLE.plate;
    // A starter counts only what the weapon that it touches does.
    for (const start of chains) {
      const { starts } = start; if ((starts !== 'breaks' && starts !== 'kills' && starts !== 'crits') || !weapon.added.some(a => a.from === start.from)) continue;
      const often = STARTS[starts] * (starts === 'crits' ? weapon.crits : 1), seen = new Set(start.next);
      for (const id of seen) { const l = by.get(id); if (!l) continue; all += often * ((WORTH[l.item] ?? 0) * l.much + (l.elements?.length ? PART.turned : 0)); for (const to of l.next) seen.add(to); }
    }
  }
  return Math.round(all);
}

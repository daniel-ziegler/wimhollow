// On trial, only in the lab (`&tank=ideas`, client/alone.ts): three patches whose rule is one sentence, and whose best place has to be found. They lie on the rule of patch-touch.ts, and take the place of patches that did little.
// What they do to a patchwork is in `work` (patchwork.ts), and what goes off twice is in features/chains.ts.
import type { ItemId } from './items';

/** ends: how many times what lies at the ends of the Twin Cherry goes off. apart: how long after the first time, in milliseconds. alike: how much stronger two of the same are that mirror each other. fades: what a chain loses with each step away from the gear. Without it every layout where all touch is as good as the best. far: how much stronger the Pinwheel makes what it sets off. Less than what the step back to it loses, so that nothing grows in a circle. */
export const IDEAS = { on: false, apart: 220, alike: 0.5, fades: 0.3, far: 0.3 };
export const pinwheelOn = (item: ItemId): boolean => IDEAS.on && item === 'pinwheel';
export const cherryOn = (item: ItemId): boolean => IDEAS.on && item === 'twin_cherry';
export const mirrorOn = (item: ItemId): boolean => IDEAS.on && item === 'hand_mirror';
/** Each in the words of its tooltip. */
export const SAYS: { readonly [I in ItemId]?: string } = {
  pinwheel: 'Sets off the first patch in each of the four directions, however far away, and makes it 30% stronger',
  twin_cherry: 'What lies at its two ends goes off twice. Patches along its sides don’t work',
  hand_mirror: `Two of the same patch that mirror each other across its line are both ${IDEAS.alike * 100}% stronger`,
};
/** Where something lies in the mirror, for a glass on these squares. The line goes along it, through the middle of its squares. */
export function mirrored([x, y]: readonly [number, number], glass: readonly (readonly [number, number])[]): [number, number] {
  const [[ax, ay], [bx]] = glass as [readonly [number, number], readonly [number, number]];
  return ax === bx ? [2 * ax - x, y] : [x, 2 * ay - y];
}
/** How strong each patch of a chain still is that begins at these: whole beside what begins it, and each step further on it loses `fades`. A Pinwheel takes no step, and adds `far`. By the shortest way, whichever spark gets there first. */
export function strengthsFrom(links: readonly { readonly from: number; readonly item: ItemId; readonly next: readonly number[] }[], starts: readonly number[]): Map<number, number> {
  const all = new Map(links.map(l => [l.from, l])), much = new Map(starts.map(id => [id, 1])), queue = [...starts];
  for (const id of queue) {
    const link = all.get(id), on = much.get(id)! * (link && pinwheelOn(link.item) ? 1 + IDEAS.far : 1 - IDEAS.fades);
    for (const next of link?.next ?? []) if ((much.get(next) ?? 0) < on - 1e-9) { much.set(next, on); queue.push(next); }
  }
  return much;
}
/** About how much each patch of a chain does when it goes off, to compare layouts. */
const WORTH: { readonly [I in ItemId]?: number } = { firecracker: 20, spirit_bolt: 14, echo_shell: 12, claw_patch: 18, fireball_patch: 18, sunbeam_patch: 18 };
/** How often a dash and Shift begin one, beside a Finisher. */
const OFTEN = { weapon: 1, boots: 0.5, pendant: 0.15 } as const;
interface Worked { readonly chains: readonly { readonly from: number; readonly item: ItemId; readonly next: readonly number[]; readonly back: string | null; readonly much: number; readonly twice?: true }[]; readonly cores: { readonly weapon?: { readonly stronger?: number } | undefined } }
/** Each patch of a chain and how strong it goes off at best, where 1 is whole. */
export function strengthsOn({ chains }: Worked): Map<number, number> {
  const all = new Map<number, number>(), much = new Map(chains.map(l => [l.from, l.much]));
  for (const slot of Object.keys(OFTEN)) for (const [id, part] of strengthsFrom(chains, chains.filter(l => l.back === slot).map(l => l.from))) all.set(id, Math.max(all.get(id) ?? 0, part * (much.get(id) ?? 1)));
  return all;
}
/** One number for a whole layout, so that people see at once whether a move helped. */
export function layoutWorth({ chains, cores }: Worked): number {
  const by = new Map(chains.map(l => [l.from, l])); let all = 60 * ((cores.weapon?.stronger ?? 1) - 1);
  for (const [slot, often] of Object.entries(OFTEN)) for (const [id, part] of strengthsFrom(chains, chains.filter(l => l.back === slot).map(l => l.from))) { const l = by.get(id); if (l) all += often * part * (WORTH[l.item] ?? 0) * l.much * (l.twice ? 2 : 1); }
  return Math.round(all);
}

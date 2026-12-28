// The rain chain, the first thing that waters by itself: it stands over a garden plot, fills up while it rains, and waters the plot on each of the next mornings.
// It runs as a part of farming.ts. Which days are rainy is in rules/rain.ts, and its numbers are RAIN_CHAIN in rules/crops.ts.
import type { Adventure } from '../adventure';
import { bedOf, cropOf, isRipe, RAIN_CHAIN } from '../crops';
import { dayOf, ROUND_MS } from '../daytime';
import type { Land } from '../land';
import { isRainyDay, raining } from '../rain';
import { touches, type Spot } from '../spots';
import { solidRadius, type Thing } from '../things';
import { growTo, soak } from './farming';

/** The rain chain over the plot of this planter. */
export function chainOver(things: Iterable<Thing>, { state: { bed } }: Thing): Thing | null {
  if (bed) for (const t of things) if (t.kind === 'rain_chain' && t.state.bed === bed) return t;
  return null;
}
/** The middle of the nearest garden plot without a rain chain, and the number of the plot, or null. The browser asks too, to show where it would go. */
export function chainSpot(land: Land, people: Iterable<Spot>, x: number, z: number): (Spot & { bed: number }) | null {
  const things = [...land.things.values()], taken = new Set(things.filter(t => t.kind === 'rain_chain').map(t => t.state.bed));
  let best: (Spot & { bed: number }) | null = null, reach: number = RAIN_CHAIN.near;
  // A plot has the number of its first planter, so each one comes up once. Rows are too long for it.
  for (const t of things) if (t.kind === 'planter' && t.state.bed === t.id && !t.state.long && !taken.has(t.id)) {
    const bed = bedOf(things, t), at = { x: bed.reduce((sum, p) => sum + p.x, 0) / bed.length, z: bed.reduce((sum, p) => sum + p.z, 0) / bed.length }, far = Math.hypot(at.x - x, at.z - z);
    if (far < reach) { best = { ...at, bed: t.id }; reach = far; }
  }
  if (!best) return null;
  const chain: Thing = { id: 0, kind: 'rain_chain', x: best.x, z: best.z, state: {} };
  return touches(people, chain, solidRadius(chain)) ? null : best;
}

/** The number of the last morning on which the chains have watered. */
export const morningOf = (moment: number) => dayOf(moment - RAIN_CHAIN.at);

export function stepChains(adventure: Adventure) {
  const { now, moment } = adventure, today = morningOf(moment), rains = raining(adventure);
  for (const chain of adventure.thingsOf('rain_chain')) {
    let water = Number(chain.state.water);
    const day = Number(chain.state.day);
    if (day < today) {
      const planter = adventure.things.get(Number(chain.state.bed)), bed = planter ? bedOf(adventure.things.values(), planter) : [];
      // Mornings that passed while nobody played count too, each at its own time.
      for (let d = day + 1; d <= today; d++) {
        if (isRainyDay(d)) { if (d < today) water = RAIN_CHAIN.mornings; continue; }
        if (!water) continue;
        const at = now - (moment - (d * ROUND_MS + RAIN_CHAIN.at));
        for (const one of bed) growTo(adventure, one, at);
        // Where nothing grows, it keeps its water for later.
        if (!bed.some(p => cropOf(p) && !isRipe(p))) continue;
        for (const one of bed) soak(adventure, one, at);
        water--;
      }
      adventure.change(chain, { water, day: today });
    }
    if (rains && water < RAIN_CHAIN.mornings) adventure.change(chain, { water: RAIN_CHAIN.mornings });
  }
}

// What the browser hears of the Healer imp (kinds/new-mender.ts, and kinds/mender.ts for the one before), to show whom it mends, how much, and what is coming. Nothing of it is saved.
import type { Adventure, Note } from '../adventure';
import { far, round } from '../numbers';
import { impsIn } from './combat';
import type { Feature } from './feature';
import type { Imp } from './imps';
import { kindOf } from './kinds';

/** by and on are enemies. `lights` begins it and takes `ms`. `healed` ends it, and without `on` nobody was mended.
 * The new one: `beat` comes again and again while its beam is on somebody, and says how much they got, until `ends`. `warns` begins the twirl of its staff.
 * `slam` lets the green blast go from there, as far as `wide`: it waits for `waits` milliseconds and then runs `runs` tiles a second. `pulse` mends all these at once, with every step of the blast for whoever it just reached. */
export type HealerNews = { t: 'lights'; by: number; on: number; ms: number } | { t: 'healed'; by: number; on?: number }
  | { t: 'beat'; by: number; on: number; much: number } | { t: 'ends'; by: number } | { t: 'warns'; by: number; ms: number } | { t: 'slam'; by: number; x: number; z: number; wide: number; waits: number; runs: number } | { t: 'pulse'; by: number; wide: number; to: [id: number, much: number][]; /** Small numbers: water that mends all the time, or one that gets well by itself on its way home (out-of-reach.ts). */ quiet?: boolean };
const tell = (adventure: Adventure, news: HealerNews) => adventure.news('healer', news as unknown as Note);
export const lights = (adventure: Adventure, by: Imp, on: Imp, ms: number) => tell(adventure, { t: 'lights', by: by.id, on: on.id, ms: Math.round(ms) });
export const healed = (adventure: Adventure, by: Imp, on: Imp | null) => tell(adventure, { t: 'healed', by: by.id, ...(on && { on: on.id }) });
export const beats = (adventure: Adventure, by: Imp, on: Imp, much: number) => tell(adventure, { t: 'beat', by: by.id, on: on.id, much: round(much) });
export const ends = (adventure: Adventure, by: Imp) => tell(adventure, { t: 'ends', by: by.id });
export const warns = (adventure: Adventure, by: Imp, ms: number) => tell(adventure, { t: 'warns', by: by.id, ms: Math.round(ms) });
export const pulses = (adventure: Adventure, by: Imp, wide: number, to: readonly [number, number][]) => tell(adventure, { t: 'pulse', by: by.id, wide, to: to.map(([id, much]) => [id, round(much)]) });

/** The green blast of a staff that hit the ground. It goes on by itself, whatever happens to the imp. `gives` mends whoever it reaches, once, and returns how much that was. */
interface Blast { by: Imp; x: number; z: number; wide: number; from: number; runs: number; done: Set<Imp>; gives(on: Imp): number }
const BLASTS = new WeakMap<Adventure, Blast[]>();
export function slams(adventure: Adventure, by: Imp, wide: number, waits: number, runs: number, gives: Blast['gives']) {
  const at = { x: round(by.x), z: round(by.z) }, all = BLASTS.get(adventure) ?? [];
  BLASTS.set(adventure, all); all.push({ by, ...at, wide, from: adventure.now + waits, runs, done: new Set([by]), gives });
  tell(adventure, { t: 'slam', by: by.id, ...at, wide, waits, runs });
}

export const healer: Feature = {
  step(adventure) {
    const all = BLASTS.get(adventure);
    if (!all?.length) return;
    for (const b of [...all]) {
      const out = (adventure.now - b.from) / 1000 * b.runs, to: [number, number][] = [];
      if (out < 0) continue;
      // A large one is reached with its edge, so the blast reaches further for it.
      for (const o of impsIn(adventure).values()) if (!b.done.has(o) && far(o, b) - kindOf(o).radius <= Math.min(out, b.wide)) { b.done.add(o); const much = b.gives(o); if (much > 0) to.push([o.id, much]); }
      if (to.length) pulses(adventure, b.by, b.wide, to);
      if (out >= b.wide) all.splice(all.indexOf(b), 1);
    }
  },
};

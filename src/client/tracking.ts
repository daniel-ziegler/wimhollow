// Which goals people follow at once. Tobias asked for several, and picks one of these ways (?goals=ticks, pins or near, only on the team's pages). Until then it is one, as before.

/** one: a click follows that goal alone. ticks: every goal has a box to tick. pins: only what is pinned stands in the list, and the rest behind a button. near: you choose one, and the closest weapon map comes along by itself. */
export type Way = 'one' | 'ticks' | 'pins' | 'near';
export let WAY: Way = 'one';
/** Whether people choose several by themselves. */
export let SEVERAL = false;
/** Said once by the list, before anything is drawn. This file can't read the address itself, because the tests have none. */
export function setWay(asked: string | null): void {
  WAY = asked === 'ticks' || asked === 'pins' || asked === 'near' ? asked : 'one';
  SEVERAL = WAY === 'ticks' || WAY === 'pins';
}
/** So many at once, each in a color of its own, in the list and on both maps. More would only be a ring of signs around the small map. */
export const COLORS = ['#7fd4ff', '#ffc93d', '#ff9ec4'] as const;
/** The place in this list is the color, so that a goal keeps its color when another one goes. */
let chosen: (string | null)[] = [];
export const chosenGoals = (): string[] => chosen.filter(name => name !== null);
export const setChosen = (names: readonly (string | null)[]): void => { chosen = names.slice(0, SEVERAL ? COLORS.length : 1); };
export const savedChoice = (): readonly (string | null)[] => chosen;
export const colorOf = (name: string): string => COLORS[Math.max(0, chosen.indexOf(name))]!;
/** Whether there was room for it. */
export function choose(name: string): boolean {
  if (chosen.includes(name)) return true;
  if (!SEVERAL) { chosen = [name]; return true; }
  const free = COLORS.findIndex((_, i) => (chosen[i] ?? null) === null);
  if (free < 0) return false;
  chosen = COLORS.map((_, i) => (i === free ? name : chosen[i] ?? null));
  return true;
}
export const unchoose = (name: string): void => { chosen = chosen.map(one => (one === name ? null : one)); };

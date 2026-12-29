// The ways to the ruined market from everywhere on the land that everyone plays on, found ahead by "npm run ways", because searching across the whole land takes a phone minutes.
// Whoever looks for a way there only has to find the nearest of them (route.ts). Without them, as on another land, or where one can't be walked any more, it searches everything.
import type { LandName } from '../rules/lands';
import { between, type Way } from './route';
import { WAYS } from './ways-data';

/** Each way as text: which earlier one it comes out on and at which of that one's corners, and then its corners, in hundredths of a tile. */
export type WaysText = Partial<Record<LandName, readonly string[]>>;

const made = new Map<LandName, readonly Way[]>();
export function waysAhead(name: LandName): readonly Way[] {
  let ways = made.get(name);
  if (!ways) made.set(name, ways = readWays(WAYS[name] ?? []));
  return ways;
}
export function readWays(texts: readonly string[]): readonly Way[] {
  const ways: Way[] = [], corners: number[][] = [];
  for (const text of texts) {
    const [from, spots] = text.split(':') as [string, string], numbers = spots.split(' ').map(n => Number(n) / 100), steps = [{ x: numbers[0]!, z: numbers[1]! }], at = [0];
    for (let i = 2; i < numbers.length; i += 2) { steps.push(...between(steps.at(-1)!, { x: numbers[i]!, z: numbers[i + 1]! })); at.push(steps.length - 1); }
    const [way, corner] = from.split(' ').map(Number);
    ways.push(from ? { steps, on: { way: ways[way!]!, at: corners[way!]![corner!]! } } : { steps }); corners.push(at);
  }
  return ways;
}

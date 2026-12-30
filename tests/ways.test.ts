// Whether Wim finds the way to wherever it leads people, however far that is, and never to a cliff beside it.
import { expect, it } from 'vitest';
import { Route, type Way } from '../src/client/route';
import { waysAhead } from '../src/client/ways-ahead';
import { LANDS, WORLDS } from '../src/rules/lands';
import type { Thing } from '../src/rules/things';
import { goalPlaces, landWithDoorsOpen, marketStops, type Spot } from './goal-places';

const land = landWithDoorsOpen(LANDS[WORLDS.divided]()), places = goalPlaces(land), stops = marketStops(land.map), ahead = waysAhead(WORLDS.divided);
const find = (from: Spot, to: Spot, known: readonly Way[] = []) => { const route = new Route(land, from, to, known); while (!route.found) route.search(50); return route; };
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
/** Whether someone can stand there, or right beside it, because people slide past what they graze. */
const stands = (x: number, z: number) => [[0, 0], [0.08, 0], [-0.08, 0], [0, 0.08], [0, -0.08]].some(([dx, dz]) => land.canWalk(x + dx!, z + dz!));
/** Whether someone can walk all of it, step by step. */
const walked = ({ steps }: Route) => steps.every((s, i) => { const a = steps[i - 1] ?? s; return far(a, s) < 4 && [0.2, 0.4, 0.6, 0.8, 1].every(t => stands(a.x + (s.x - a.x) * t, a.z + (s.z - a.z) * t)); });
/** What it has looked at stands for how long people wait: about 20,000 tiles are a second on a slow phone's processor. */
const looked = (route: Route) => (route as unknown as { looked: number }).looked;

it('finds the way to the ruined market from every place that people are sent to, and quickly', () => {
  expect(Object.keys(places).length).toBeGreaterThan(35);
  const wrong: string[] = [];
  for (const [name, spot] of Object.entries(places)) for (const [stop, to] of Object.entries(stops)) for (const from of [spot, { x: spot.x + 11, z: spot.z - 9 }]) {
    const route = find(from, { x: to.x + 1.6, z: to.z - 1.2 }, ahead);
    if (!route.arrives || !walked(route) || looked(route) > 20_000) wrong.push(`${name} to ${stop}: ${route.arrives} ${walked(route)} ${looked(route)}`);
  }
  expect(wrong).toEqual([]);
}, 120_000);

it('finds the way between the places of the first trail, from the waterfall to the river', () => {
  const trail = ['puzzle dawn', 'puzzle pen', 'puzzle glen', 'Seamantis', 'puzzle cairns1', 'Wartlock', 'river'], wrong: string[] = [];
  for (const name of trail) for (const from of ['waterfall', 'Seamantis']) for (const [a, b] of [[from, name], [name, from]] as const) if (a !== b) { const route = find(places[a]!, places[b]!); if (!route.arrives || !walked(route)) wrong.push(`${a} to ${b}`); }
  expect(wrong).toEqual([]);
}, 120_000);

it('goes around what people have built on a way, and says so where nobody gets through', () => {
  const clear = find(places.waterfall!, stops.door, ahead), at = clear.steps[Math.floor(clear.steps.length / 2)]!, x = Math.floor(at.x), z = Math.floor(at.z), walls: Thing[] = [];
  let id = 5_000_000;
  const wall = (x: number, z: number, turn: 0 | 1) => { const thing = { id: id++, kind: 'wall', x, z, state: { turn } } as Thing; walls.push(thing); land.putThing(thing); };
  for (const side of [x - 2, x + 3]) for (let i = -2; i < 3; i++) wall(side, z + i + 0.5, 1);
  for (const side of [z - 2, z + 3]) for (let i = -2; i < 3; i++) wall(x + i + 0.5, side, 0);
  const around = find(places.waterfall!, stops.door, ahead);
  expect([around.arrives, walked(around), looked(around) < 20_000]).toEqual([true, true, true]);
  expect(find({ x: x + 0.5, z: z + 0.5 }, stops.door, ahead).arrives).toBe(false);
  for (const { id } of walls) land.deleteThing(id);
}, 120_000);

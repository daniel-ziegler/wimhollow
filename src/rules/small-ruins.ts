// One small ruin in every area of the divided land, and a second one in the Mushroom Hollow that hints at the Mender (mender.ts), with a stone that somebody wrote on after the city sent its Spirit Tech away. Nothing they say is something to do: that is Wim's part.
// What stops people there (small-ruins-solid.json) and how they look (client/view/small-ruins/) is painted and measured ahead by scripts/small-ruins/. They are part of the walking and not of the map, so the land keeps its name, and nothing of them is saved.
import { PLAYER_RADIUS } from './config';
import type { Rail } from './brook';
import type { Solid, WorldMap } from './map';
import { nowAt } from './moved';
import solid from './small-ruins-solid.json';

export interface SmallRuin { readonly id: string; readonly name: string; readonly x: number; readonly z: number; /** How far it reaches from its middle, across the screen and up it, along the ground. */ readonly wide: number; readonly deep: number; readonly text: string }
const at = (id: string, name: string, x: number, z: number, text: string, wide = 3, deep = 2.2): SmallRuin => ({ id, name, x, z, wide, deep, text });
/** The stone at the bridge breaks off, because its last words were hacked out. */
export const SMALL_RUINS: readonly SmallRuin[] = [
  at('woods', 'The Shared Well', 137, 194.5, 'This well is for everyone. It used to fill itself. Now we fill it together, one bucket each. Please bring back the bucket.'),
  at('hollow', 'The Empty Stand', 329, 245, 'Spirit Tech lit the big houses first. So we took this lamp down. Now every street is equally dark. By order of all of us.'),
  at('spool', 'The Empty Spool', 302, 263, 'Torn sleeve? We do not go to the Mender any more. Everyone sews for themselves now. Badly. If you hear humming, far in the south, you did not hear it from us.', 2.2, 2),
  at('shore', 'The Old Quay', 16, 183.5, 'Forty fish today. The Spirit Tech net used to bring four hundred. But we pulled these in by hand, and everyone got the same. Half a fish.'),
  at('birches', 'The Little School', 647, 198, 'Write it ten times: Spirit Tech divides us. Spirit Tech divides us. Spirit Tech div... My hands are cold. Can we go home?', 2.8, 2.8),
  at('giants', "The Keeper's Tower", 118.6, 483, 'They let me keep the stairs, but not the light. Frost on the third step this morning. It is midsummer.', 2.8, 2.8),
  at('brook', 'The Hand Mill', 293, 565.5, 'The Spirit Tech wheel turned by itself. This one needs six people. Everybody who pushes eats. Everybody who eats pushes.'),
  at('flowers', 'The Night Shrine', 577, 247, 'We were told to stop coming here. So we come at night. The ground is still warm under the flowers.', 2.4),
  at('caps', 'The Bread Oven', 431, 562, 'One loaf for each table. Break it in two and give away the bigger half. Alodine did. The loaves are smaller this winter. Break them anyway.'),
  at('shelves', 'The Last Chimney', 530.1, 559.4, 'One tree for last winter. Nine trees for this one. The Spirit Tech stoves never needed any. Nobody says that loudly.', 3.2),
  at('puffs', 'The Low Stage', 522.5, 431, 'Alodine stood here, on the lowest step, and said: Spirit Tech divides us. One house glows and the next sits in the dark. Send it away, and no one stands above anyone.', 3.2, 2.6),
  at('glow', 'The Covered Pit', 602, 659, 'Here we buried the last of the Spirit Tech. Do not dig. Do not listen when it hums. We are equal now, and equal is enough.', 2.8, 2.6),
  at('foot', 'The Counting Gate', -95.4, -8.5, 'Up the mountain: twelve. Back down: twelve. Weather: fine. Weather: fine. Weather: fine, but the cloud in the north has not moved for a month.'),
  at('larch', "The Shepherd's Hut", -135.2, 26.8, 'Dear sister, the storm is bigger than the mountain now. The council says it is only weather. Is it snowing where you are too?'),
  at('bridges', "The Builders' Stone", 21.4, -77.2, 'This bridge was built in one morning by three masons and'),
  at('springs', 'The Open Bath', 137.6, -201.6, 'This is the last warm place. There is room for sixty. Four hundred came last night. We let everyone in.'),
  at('firs', 'The Long Table', -172.7, -96.6, 'One long table, so that no one sits at the head. We set forty places today. Eleven came.'),
  at('lake', 'The Ice Stones', -91.6, -156.2, 'Ice on the lake. First year: a thumb. Second year: a hand. Third year: an arm. Fourth year: we stopped measuring.'),
  at('crystal', "The Maker's Workshop", 7.8, -243.5, 'We took apart the one thing the storm was afraid of. I still remember how to build it. Nobody asks me.'),
  at('peaks', 'The Row of Hands', -184.6, -204.3, 'We stood here in one line, hand in hand, all of us equal. The storm did not slow down. If you can read this: is it warm again?'),
];

const NONE: readonly SmallRuin[] = [];
/** How far four of them went since they were picked, in tiles: they stood on a path or right at its edge. */
const ASIDE: { readonly [id: string]: readonly [x: number, z: number] } = { shelves: [1.5, -11], giants: [8.5, 1], hollow: [5, 3.5], firs: [-3.7, 3.3] };
/** Where they were picked, for `divided-7`. Only for making land: what grows there left room around these places, so it must not change. Everybody else asks `smallRuinsOn`. */
export const ruinsAsPicked = (map: WorldMap): readonly SmallRuin[] => (map.divided && map.beachGate && map.mountain === 'climb' ? map.moved ? SMALL_RUINS.map(r => nowAt(map, r)) : SMALL_RUINS : NONE);
/** The small ruins of a land, where they stand. */
export const smallRuinsOn = (map: WorldMap): readonly SmallRuin[] => ruinsAsPicked(map).map(r => { const by = ASIDE[r.id]; return by ? { ...r, x: r.x + by[0], z: r.z + by[1] } : r; });
/** From this wide on, a stone also stops what is thrown. */
const TALL = 0.4;
/** Stones so close together that nobody fits between them stop people as one, in a straight line from stone to stone. In the dents between them people caught on a ruin that looks round, such as the well. */
const APART = PLAYER_RADIUS * 2, EACH = 0.5;
function joined(stones: readonly Solid[]): RuinSolid[] {
  const all: RuinSolid[] = [...stones];
  stones.forEach((a, i) => { for (const b of stones.slice(i + 1)) {
    const dx = b.x - a.x, dz = b.z - a.z, far = Math.sqrt(dx * dx + dz * dz), grows = (b.radius - a.radius) / far;
    if (far - a.radius - b.radius >= APART || Math.abs(grows) >= 0.95) continue;
    // Only where it sticks out between them.
    const parts = Array.from({ length: 7 }, (_, n) => { const t = (n + 1) / 8; return { x: a.x + dx * t, z: a.z + dz * t, radius: a.radius + (b.radius - a.radius) * t }; });
    if (parts.every(p => stones.some(s => Math.sqrt((s.x - p.x) * (s.x - p.x) + (s.z - p.z) * (s.z - p.z)) + p.radius <= s.radius + 0.01))) continue;
    const rail: Rail = { x: a.x, z: a.z, cos: dx / far, sin: -dz / far, from: 0, to: far, radius: a.radius, grows }, many = Math.ceil(far / EACH), tall = a.tall && b.tall;
    // `Land` looks for it on every tile that it lies on.
    for (let n = 0; n <= many; n++) { const t = far * n / many; all.push({ x: a.x + rail.cos * t, z: a.z - rail.sin * t, radius: a.radius + grows * t, rail, ...(tall && { tall }) }); }
  } });
  return all;
}
type RuinSolid = Solid & { rail?: Rail };
/** What stops people at them. */
export const ruinSolidsOf = (map: WorldMap): RuinSolid[] => smallRuinsOn(map).flatMap(({ id, x, z }) => joined(((solid as unknown as Record<string, readonly (readonly [number, number, number])[]>)[id] ?? []).map(([dx, dz, radius]) => ({ x: x + dx, z: z + dz, radius, ...(radius >= TALL && { tall: true as const }) }))));

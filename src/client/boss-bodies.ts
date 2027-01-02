import { bodiesOf, type BossNews } from '../rules/features/bosses';
import { RAM } from '../rules/features/bosses/bellwether';
import { WATCH } from '../rules/features/bosses/knightshift';
import { LAST } from '../rules/features/bosses/last';
import { PANDA } from '../rules/features/bosses/pandragon';
import type { RoamNews } from '../rules/features/bosses/roams';
import { MANTIS } from '../rules/features/bosses/seamantis';
import type { Land } from '../rules/land';

const BODIES = { bellwether: RAM, seamantis: MANTIS, knightshift: WATCH, snufferer: PANDA } as const;
/** The browser walks you by the same rules as the server, so it has to know where a boss and its rocks are in the way. */
export function bossStands(land: Land, m: Extract<BossNews, { t: 'boss' }>) {
  const rocks = ((m.more.boulders ?? []) as [number, number, number][]).map(([, x, z]) => ({ x, z, radius: RAM.boulders.radius }));
  const gone = (m.act === 'beaten' && !(m.kind === 'seamantis' && m.age < MANTIS.farewell.stands)) || m.more.runs === true || m.more.thin === true || (m.act === 'home' && (m.more.roams as RoamNews | undefined)?.out) || m.more.air;
  land.setBodies(bodiesOf(m.kind), [...rocks, ...(gone ? [] : [{ x: m.x, z: m.z, radius: BODIES[m.kind].body * (m.more.last ? LAST.size : 1) }])]);
}

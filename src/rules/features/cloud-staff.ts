// The Cloud Staff puts a small rain cloud over a spot. Three times it heals everyone below it, and hurts the enemies there a little. It stays where it is, so people have to stand together.
// A draft of the second tier to try out, see tiers.ts. Its numbers are CLOUD in healing.ts.
import type { Adventure } from '../adventure';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { CASTS, enemiesNear, healthOf, isDown, STRUCK, WEAPONS, zap } from './combat';
import { glowOf } from './glow';
import { balmOnHit, CAST, CLOUD, glow, heal, HEALED, neediest } from './healing';
import { tellTier } from './tier-news';

interface Cloud { by: Player; x: number; z: number; wide: number; pulses: { at: number; heals: number; nth: number }[] }
const clouds = new WeakMap<Adventure, Cloud[]>();
const cloudsIn = (adventure: Adventure) => clouds.get(adventure) ?? clouds.set(adventure, []).get(adventure)!;

CASTS.cloud_staff = (adventure, player, at, quick) => {
  const { bigger = 1, element = null } = buildOf(adventure, player).slots.weapon ?? {}, reach = CLOUD.reach * bigger, wide = CLOUD.wide * bigger, { health, most } = healthOf(adventure, player);
  // Without a mouse it goes to the friend who needs it most, or to an enemy if nobody does.
  const friend = at ? null : neediest(adventure, player, reach, [player]), spot = at ?? friend ?? (health < most ? player : enemiesNear(adventure, player, reach)[0] ?? player);
  const away = gap(player, spot), part = away > reach ? reach / away : 1, x = player.x + (spot.x - player.x) * part, z = player.z + (spot.z - player.z) * part;
  cloudsIn(adventure).push({ by: player, x, z, wide, pulses: CLOUD.pulses.map((p, nth) => ({ at: adventure.now + p.at / quick, heals: p.heals, nth })) });
  tellTier(adventure, { t: 'cloud', by: player.id, x: round(x), z: round(z), wide: round(wide), element, pulses: CLOUD.pulses.map(p => Math.round(p.at / quick)), ms: Math.round(WEAPONS.cloud_staff.moves[0].time / quick) });
};
function rain(adventure: Adventure, { by, x, z, wide }: Cloud, heals: number, nth: number) {
  const piece = buildOf(adventure, by).slots.weapon, power = (piece?.stronger ?? 1) * (piece?.twice ? 1.5 : 1), last = nth === CLOUD.pulses.length - 1;
  const below = [...adventure.players.values()].filter(p => !isDown(adventure, p) && gap(p, { x, z }) <= wide + 0.2);
  below.forEach((friend, i) => {
    const much = heal(adventure, by, friend, heals * power * (friend === by ? CLOUD.self : 1), 'staff', piece);
    // What fire and lightning do around a friend happens once, however many stand there.
    if (!i || piece?.element === 'life') for (const heard of HEALED) heard(adventure, { player: by, friend, much, pulse: nth });
    if (last) glow(adventure, by, friend);
  });
  if (piece?.mends && below.length) balmOnHit(adventure, by, { x, z });
  const damage = Math.round(CLOUD.damage * power * glowOf(adventure, by) * 10) / 10;
  for (const who of enemiesNear(adventure, { x, z }, wide)) {
    const dir = Math.atan2(who.x - x, who.z - z);
    zap(adventure, by, who, dir, { damage, stagger: 1, push: 0, still: true });
    for (const heard of STRUCK) heard(adventure, { player: by, who, damage, dir, move: nth });
  }
  if (last) for (const heard of CAST) heard(adventure, by, Math.atan2(x - by.x, z - by.z));
}
/** Someone left. */
export function clearClouds(adventure: Adventure, player: Player) { clouds.set(adventure, cloudsIn(adventure).filter(c => c.by !== player)); }
export function stepClouds(adventure: Adventure) {
  const all = cloudsIn(adventure);
  for (const cloud of [...all]) {
    while (cloud.pulses[0] && cloud.pulses[0].at <= adventure.now + 1) { const { heals, nth } = cloud.pulses.shift()!; rain(adventure, cloud, heals, nth); }
    if (!cloud.pulses.length) all.splice(all.indexOf(cloud), 1);
  }
}

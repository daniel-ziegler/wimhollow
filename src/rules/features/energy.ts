// Patches that ask for a choice about spirit energy, only with the newer kind of gear. Their numbers are in PIECES (rules/patchwork.ts) and ENERGY_PATCHES (rules/spirit.ts).
// The Rain Barrel, which changes how much a pendant holds, and the Blood Thistle, which pays with health, are in spirit.ts. Here are the Swallow, the Full Moon and the Kettle Drum.
// None of them may make energy endless: a Swallow drinks once in a dash, however many it meets, and nothing here gives energy for using energy.
import { ENERGY_PATCHES, RELEASES, SPIRIT } from '../spirit';
import type { Player } from '../world';
import { showSweeps } from './buckle';
import { buildOf, FOR_NOW, type Build, type SlotBuild } from './build';
import { enemiesNear, isDown, KILLED, zap } from './combat';
import type { Feature } from './feature';
import { LET_GO, prolong, rushes } from './release';
import { hasPlenty, refill } from './spirit';

/** Boards with a Full Moon or a Rush at work, so that each is made only once. */
const lits = new WeakMap<Build, Map<string, Build>>();
FOR_NOW.push((adventure, player, build) => {
  const { weapon } = build.slots;
  if (!SPIRIT.on || !weapon) return build;
  const fuller = weapon.brims && hasPlenty(player) ? 1 + weapon.brims : 1, faster = rushes(adventure, player) ? 1 + RELEASES.yellow.quicker : 1;
  if (fuller === 1 && faster === 1) return build;
  const key = `${fuller} ${faster}`, made = lits.get(build) ?? lits.set(build, new Map()).get(build)!, old = made.get(key);
  if (old) return old;
  const lit: SlotBuild = { ...weapon, stronger: weapon.stronger * fuller, quicker: weapon.quicker * faster }, next: Build = { ...build, slots: { ...build.slots, weapon: lit } };
  made.set(key, next);
  return next;
});
LET_GO.push((adventure, player, kind) => {
  const drums = buildOf(adventure, player).slots.pendant?.drums;
  if (kind !== 'blue' || !drums) return;
  const { damage, reach, stagger, push } = ENERGY_PATCHES.ring;
  showSweeps(adventure, { by: player.id, x: player.x, z: player.z, dir: player.facing, reach, arc: Math.PI, heals: false }, []);
  for (const who of enemiesNear(adventure, player, reach)) zap(adventure, player, who, Math.atan2(who.x - player.x, who.z - player.z), { damage: Math.round(damage * drums), stagger, push });
});
// With yellow, the Kettle Drum keeps a Rush going.
KILLED.push((adventure, player) => {
  const drums = SPIRIT.on && rushes(adventure, player) && buildOf(adventure, player).slots.pendant?.drums;
  if (drums) prolong(adventure, player, ENERGY_PATCHES.longer * drums, ENERGY_PATCHES.longest);
});

/** The dash in which each Swallow last drank, and when. */
const drank = new WeakMap<Player, { dash: number; at: number }>();
export const energy: Feature = {
  gear: true,
  left(_, player) { drank.delete(player); },
  step(adventure) {
    if (!SPIRIT.on) return;
    for (const player of adventure.players.values()) {
      const last = drank.get(player);
      if (!player.dash || last?.dash === player.dashes || (last && adventure.now < last.at + ENERGY_PATCHES.rests) || isDown(adventure, player)) continue;
      const drinks = buildOf(adventure, player).slots.boots?.drinks;
      if (!drinks || !enemiesNear(adventure, player, 1.5).some(who => Math.hypot(who.x - player.x, who.z - player.z) < 0.6 + ('radius' in who ? who.radius : 0.3))) continue;
      drank.set(player, { dash: player.dashes, at: adventure.now }); refill(adventure, player, drinks);
    }
  },
};

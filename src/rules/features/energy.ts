// Patches that ask for a choice about spirit energy, only with the newer kind of gear. Their numbers are in PIECES (rules/patchwork.ts) and ENERGY_PATCHES (rules/spirit.ts).
// The Rain Barrel, which changes how much a pendant holds, and the Blood Thistle, which pays with health, are in spirit.ts. Here are the Swallow, the Full Moon and the Kettle Drum.
// None of them may make energy endless: a Swallow drinks once in a dash, however many it meets, and nothing here gives energy for using energy.
import { ENERGY_PATCHES, rushWith, SPIRIT } from '../spirit';
import type { Adventure, Note } from '../adventure';
import { STEP_MS } from '../config';
import type { Player } from '../world';
import { acted, buildOf, FOR_NOW, type Build, type SlotBuild } from './build';
import { enemiesNear, freeAt, isDown, KILLED, zap } from './combat';
import type { Feature } from './feature';
import { glowOf } from './glow';
import { LET_GO, prolong, rushes } from './release';
import { hasPlenty, refill } from './spirit';

/** Until when a Full Moon goes on for someone whose right click took the energy that it needs. Some right clicks ask for the board only as their blows land, and those would lose it by their own price. */
const brimming = new WeakMap<Player, number>();
/** Before a right click is paid: whether the Full Moon works for it. */
export const brims = (adventure: Adventure, player: Player): boolean => !!buildOf(adventure, player).slots.weapon?.brims && hasPlenty(player);
/** A right click that is still on its way out of the hand, such as a thrown shield, takes the Full Moon along until it is back. Called in every step of it. */
export const brimsAlong = (adventure: Adventure, player: Player) => { if (adventure.now < (brimming.get(player) ?? 0)) brimming.set(player, adventure.now + 2 * STEP_MS); };
export const keepsBrimming = (adventure: Adventure, player: Player) => { brimming.set(player, freeAt(adventure, player)); };
/** Boards with a Full Moon or a Rush at work, so that each is made only once. */
const lits = new WeakMap<Build, Map<string, Build>>();
FOR_NOW.push((adventure, player, build) => {
  const { weapon } = build.slots;
  if (!SPIRIT.on || !weapon) return build;
  const fuller = weapon.brims && (hasPlenty(player) || adventure.now < (brimming.get(player) ?? 0)) ? 1 + weapon.brims : 1, faster = rushes(adventure, player) ? 1 + rushWith(build.slots.pendant?.efficacy).quicker : 1;
  if (fuller === 1 && faster === 1) return build;
  const key = `${fuller} ${faster}`, made = lits.get(build) ?? lits.set(build, new Map()).get(build)!, old = made.get(key);
  if (old) return old;
  const lit: SlotBuild = { ...weapon, stronger: weapon.stronger * fuller, quicker: weapon.quicker * faster }, next: Build = { ...build, slots: { ...build.slots, weapon: lit } };
  made.set(key, next);
  return next;
});
/** What everyone hears of a Kettle Drum: someone jumps, comes down after so many milliseconds (falls), and hits everyone this near. */
export interface DrumNews { by: number; falls: number; reach: number }
/** Who is in the air with a Kettle Drum: when they come down, and how strong it is. */
const falling = new WeakMap<Player, { at: number; drums: number }>();
LET_GO.push((adventure, player, kind) => {
  const drums = buildOf(adventure, player).slots.pendant?.drums;
  if (kind !== 'blue' || !drums) return;
  falling.set(player, { at: adventure.now + ENERGY_PATCHES.falls, drums }); adventure.news('energy', { by: player.id, falls: ENERGY_PATCHES.falls, reach: ENERGY_PATCHES.ring.reach } satisfies DrumNews as unknown as Note);
});
/** They come down wherever they have walked to meanwhile, and hit everyone around them there. */
function comesDown(adventure: Adventure, player: Player, drums: number) {
  acted(adventure, player, 'kettle_drum');
  const { damage, reach, stagger, push } = ENERGY_PATCHES.ring;
  for (const who of enemiesNear(adventure, player, reach)) zap(adventure, player, who, Math.atan2(who.x - player.x, who.z - player.z), { damage: Math.round(damage * drums * glowOf(adventure, player)), stagger, push });
}
// With yellow, the Kettle Drum keeps a Rush going.
KILLED.push((adventure, player) => {
  const drums = SPIRIT.on && rushes(adventure, player) && buildOf(adventure, player).slots.pendant?.drums;
  if (drums) { prolong(adventure, player, ENERGY_PATCHES.longer * drums, ENERGY_PATCHES.longest); acted(adventure, player, 'kettle_drum'); }
});

/** The dash in which each Swallow last drank, and when. */
const drank = new WeakMap<Player, { dash: number; at: number }>();
export const energy: Feature = {
  gear: true,
  left(_, player) { drank.delete(player); falling.delete(player); brimming.delete(player); },
  step(adventure) {
    if (!SPIRIT.on) return;
    for (const player of adventure.players.values()) {
      const falls = falling.get(player);
      if (falls && adventure.now >= falls.at) { falling.delete(player); if (!isDown(adventure, player)) comesDown(adventure, player, falls.drums); }
      const last = drank.get(player);
      if (!player.dash || last?.dash === player.dashes || (last && adventure.now < last.at + ENERGY_PATCHES.rests) || isDown(adventure, player)) continue;
      const drinks = buildOf(adventure, player).slots.boots?.drinks;
      if (!drinks || !enemiesNear(adventure, player, 1.5).some(who => Math.hypot(who.x - player.x, who.z - player.z) < 0.6 + ('radius' in who ? who.radius : 0.3))) continue;
      drank.set(player, { dash: player.dashes, at: adventure.now }); refill(adventure, player, drinks); acted(adventure, player, 'swallow');
    }
  },
};

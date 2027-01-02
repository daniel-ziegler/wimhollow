// Three patches with which a tank earns their armor by what they do, in worlds with gear. Their strength is in PIECES (rules/patchwork.ts), and everything else about them is here.
// The Turtle: each Finisher that hits brings a plate, and each plate takes part of one hit and breaks. The Burdock: armor for each enemy close by. The Red Kerchief: a dash through enemies makes them go for you, and gives armor for a moment.
import { STRONG } from '../strong-edge';
import type { Adventure, Note } from '../adventure';
import { far } from '../numbers';
import type { Player } from '../world';
import { TOUCH } from '../patch-touch';
import type { WearSlot } from '../items';
import { acted, buildOf, USED } from './build';
import { ARMORS, enemiesNear, HURTS, isDown, STRUCK } from './combat';
import type { Feature } from './feature';
import { grudgesOf } from './grudges';
import { isLast } from './healing';

/** plates: how many there can be, how long after one comes the next, just enough that a Finisher through several enemies brings one, and after how long without a new one they fall off. least: no hit loses more than this part to one plate. burrs: how close an enemy has to be, in tiles from the edge of its body, and how many count. dares: how long the armor lasts, how long enemies are taunted, and the grudge they get, which nothing multiplies: Tobias's numbers. In milliseconds. */
export const TOUGH = { plates: { most: 3, rests: 300, lasts: 12_000, least: 0.6 }, burrs: { reach: 2.5, most: 5 }, dares: { lasts: 3000, taunts: 1000, grudge: 50 } };
/** What everyone sees of someone: how many plates, how many enemies the Burdock counts, and for how many milliseconds the Kerchief still flies. broke: a plate took part of a hit right now. */
export interface ToughNews { by: number; plates: number; burrs: number; dares: number; broke?: true }

interface Has { plates: number; /** What those from a friend take off. */ given: number; /** When the last one came. */ came: number; burrs: number; /** Until when the Kerchief gives armor. */ dares: number; /** Where patches help all they touch: until when for each piece of gear that it touches. */ after: Map<WearSlot, number>; /** The dash that `met` is about, and whom it went through. */ dash: number; met: Set<object>; told: string }
/** Called when a hit breaks a plate of theirs. */
export const BROKE: ((adventure: Adventure, player: Player) => void)[] = [];
const all = new WeakMap<Player, Has>();
const of = (player: Player): Has => all.get(player) ?? all.set(player, { plates: 0, given: 0, came: -Infinity, burrs: 0, dares: 0, after: new Map(), dash: -1, met: new Set(), told: '0 0 0' }).get(player)!;
/** Tells everyone, but only when something changed. */
function tell(adventure: Adventure, player: Player, broke = false) {
  const has = of(player), text = `${has.plates} ${has.burrs} ${has.dares}`;
  if (text === has.told && !broke) return;
  has.told = text;
  adventure.news('tough', { by: player.id, plates: has.plates, burrs: has.burrs, dares: Math.max(0, has.dares - adventure.now), ...(broke && { broke }) } satisfies ToughNews as unknown as Note);
}

STRUCK.push((adventure, { player, move, who }) => {
  if ('aside' in who && who.aside || !buildOf(adventure, player).slots.weapon?.plates || !isLast(adventure, player, move)) return;
  const has = of(player);
  if (adventure.now < has.came + TOUGH.plates.rests) return;
  has.came = adventure.now; has.plates = Math.min(TOUGH.plates.most, has.plates + 1); tell(adventure, player); acted(adventure, player, 'turtle');
});
/** A friend's patch puts one on somebody (healed-more.ts). */
export function givePlate(adventure: Adventure, player: Player, part: number) {
  const has = of(player);
  has.came = adventure.now; has.given = Math.max(has.given, part); has.plates = Math.min(TOUGH.plates.most, has.plates + 1); tell(adventure, player);
}
/** How many they have. */
export const platesOf = (player: Player): number => all.get(player)?.plates ?? 0;
/** One breaks without a hit (tank-pendants.ts). False if there is none. */
export function breakPlate(adventure: Adventure, player: Player): boolean {
  const has = of(player);
  if (!has.plates) return false;
  if (!--has.plates) has.given = 0;
  tell(adventure, player, true);
  for (const heard of BROKE) heard(adventure, player);
  return true;
}
HURTS.push((adventure, player, damage) => {
  const has = of(player), part = has.plates ? Math.max(has.given, buildOf(adventure, player).slots.weapon?.plates ?? 0) : 0;
  if (!part || damage <= 0) return damage;
  if (!--has.plates) has.given = 0;
  tell(adventure, player, true);
  for (const heard of BROKE) heard(adventure, player);
  return damage * (1 - Math.min(STRONG.on ? 0.7 : TOUGH.plates.least, part));
});
ARMORS.push((adventure, player) => {
  const has = all.get(player);
  if (!has) return 0;
  const build = buildOf(adventure, player);
  if (TOUCH.on) return has.burrs * build.clings + [...has.after].reduce((sum, [slot, until]) => sum + (adventure.now < until ? build.slots[slot]?.dares ?? 0 : 0), 0);
  return has.burrs * build.clings + (adventure.now < has.dares ? build.slots.boots?.dares ?? 0 : 0);
});

/** The Red Kerchief where patches help all they touch: a dash, a Finisher or Shift, and nobody has to be hit. */
USED.push((adventure, player, slot) => {
  if (!TOUCH.on || !buildOf(adventure, player).slots[slot]?.dares || isDown(adventure, player)) return;
  const has = of(player);
  has.dares = adventure.now + TOUGH.dares.lasts; has.after.set(slot, has.dares); tell(adventure, player); acted(adventure, player, 'red_kerchief');
});

export const tough: Feature = {
  gear: true,
  joined(adventure, player) { for (const other of adventure.players.values()) { const has = all.get(other); if (has && (has.plates || has.burrs || has.dares > adventure.now)) adventure.news('tough', { by: other.id, plates: has.plates, burrs: has.burrs, dares: Math.max(0, has.dares - adventure.now) } satisfies ToughNews as unknown as Note, player); } },
  left(_, player) { all.delete(player); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const build = buildOf(adventure, player), { weapon, boots } = build.slots, down = isDown(adventure, player);
      if (!all.has(player) && !weapon?.plates && !build.clings && !boots?.dares) continue;
      const has = of(player);
      if (has.plates && (down || !(weapon?.plates || has.given) || adventure.now > has.came + TOUGH.plates.lasts)) has.plates = has.given = 0;
      has.burrs = build.clings && !down ? Math.min(TOUGH.burrs.most, enemiesNear(adventure, player, TOUGH.burrs.reach + 2).filter(who => !('aside' in who && who.aside) && far(who, player) - ('radius' in who ? who.radius : 0.3) <= TOUGH.burrs.reach).length) : 0;
      if (TOUCH.on) { if (down) { has.dares = 0; has.after.clear(); } }
      else if (down || !boots?.dares) has.dares = 0;
      else if (player.dash) {
        if (has.dash !== player.dashes) { has.dash = player.dashes; has.met.clear(); }
        for (const who of enemiesNear(adventure, player, 1.5)) {
          if (has.met.has(who) || 'aside' in who && who.aside || far(who, player) >= 0.6 + ('radius' in who ? who.radius : 0.3)) continue;
          has.met.add(who); has.dares = adventure.now + TOUGH.dares.lasts; acted(adventure, player, 'red_kerchief');
          const id = 'kind' in who ? who.id : who.mind?.id;
          if (id !== undefined) grudgesOf(adventure).taunt(player, [id], TOUGH.dares.taunts, TOUGH.dares.grudge);
        }
      }
      tell(adventure, player);
    }
  },
};

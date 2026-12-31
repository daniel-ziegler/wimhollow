// The Nightglass Shield, the endgame weapon of tanks. Every hit that its owner takes cracks it, and light shines out of each crack. The last blow of its combo lets all of that light out at once, over everyone around.
// Its right click jumps into the middle of the enemies. The Silver Shield brings them to its owner, and this one brings its owner to them. Its landing makes as much more Grudge as a thrown shield, and taunts nobody.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type Element, type SlotBuild } from './build';
import { enemiesNear, hurled, HURTS, isDown, special, stun, SWUNG, weaponOf, WEAPONS, wield } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { ownGrudge } from './shield';
import { dealsAs } from './sources';

/** most: how many cracks there can be. lasts: after so many milliseconds without a new one they close. part: how much of the last blow's damage each of them does to everyone around. wide: how far that goes, in tiles. stuns: how long it stuns with all of them, in milliseconds. */
export const CRACKS = { most: 5, lasts: 12_000, part: 0.3, wide: 3, stuns: 700 };
/** The jump. near, far: how far at least and at most, in tiles. short: it lands so far in front of the spot people point at. grudge: how many times the Grudge its landing makes, with what the shield has by itself. */
export const PLUNGE = { near: 0.6, far: 5.5, short: 0.5, grudge: 4 };
/** How far they jump to a spot so far away. The browser and the allies ask this. */
export const plungeTo = (away: number) => Math.round(Math.min(PLUNGE.far, Math.max(PLUNGE.near, away - PLUNGE.short)) * 100) / 100;

export type NightglassNews =
  /** So many cracks are in it now. fresh: one of them is new. */
  | { t: 'cracks'; by: number; many: number; fresh?: true }
  | { t: 'bursts'; by: number; x: number; z: number; far: number; many: number; element: Element | null }
  | { t: 'plunge'; by: number; x: number; z: number; far: number; element: Element | null };
const tell = (adventure: Adventure, news: NightglassNews, to?: Player) => adventure.news('nightglassShield', news as unknown as Note, to);

interface Has { many: number; /** When the last one came. */ came: number }
interface State { cracks: Map<Player, Has>; /** How far someone's browser says that they jump. */ jumps: Map<Player, number> }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { cracks: new Map(), jumps: new Map() }).get(adventure)!;
const holds = (adventure: Adventure, player: Player) => !isDown(adventure, player) && weaponOf(wornBy(adventure, player)) === 'nightglass_shield';
export const cracksOf = (adventure: Adventure, player: Player) => stateOf(adventure).cracks.get(player)?.many ?? 0;
const LAST = WEAPONS.nightglass_shield.moves.length - 1;
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player);
function closes(adventure: Adventure, player: Player) { if (stateOf(adventure).cracks.delete(player)) tell(adventure, { t: 'cracks', by: player.id, many: 0 }); }

// A hit cracks it however little of it is left after armor.
HURTS.push((adventure, player, damage) => {
  if (damage <= 0 || !holds(adventure, player)) return damage;
  const { cracks } = stateOf(adventure), many = Math.min(CRACKS.most, (cracks.get(player)?.many ?? 0) + 1);
  cracks.set(player, { many, came: adventure.now });
  tell(adventure, { t: 'cracks', by: player.id, many, fresh: true });
  return damage;
});
/** The last blow of the combo lets the light out. rang: that was the right click, which keeps it. */
SWUNG.push((adventure, { player, damage, move, rang }) => {
  if (rang || move !== LAST || !holds(adventure, player)) return;
  const many = cracksOf(adventure, player), piece = buildOf(adventure, player).slots.weapon;
  if (!many || !piece) return;
  const far = CRACKS.wide * piece.bigger, { x, z } = player;
  stateOf(adventure).cracks.delete(player);
  tell(adventure, { t: 'bursts', by: player.id, x: round(x), z: round(z), far: round(far), many, element: piece.element });
  for (const who of enemiesNear(adventure, player, far + 2)) {
    if (gap(who, player) - ('radius' in who ? who.radius : 0.3) > far) continue;
    if (many === CRACKS.most) stun(adventure, who, CRACKS.stuns * piece.efficacy);
    dealsAs('swing', () => { wield(adventure, player, who, Math.atan2(who.x - x, who.z - z), { damage: round(damage * CRACKS.part * many), stagger: 6, push: 0, still: true }); });
  }
});

/** The steps come from the browser, and the server lends that many tiles for them. */
const plunge: Ability = {
  wait: 6000,
  use(adventure, player, { dir, power }, piece) {
    const { jumps } = stateOf(adventure), far = Math.min(PLUNGE.far, jumps.get(player) ?? PLUNGE.far);
    jumps.delete(player);
    if (!special(adventure, player, dir, () => {
      const { damage: own, stagger, push, reach } = WEAPONS.nightglass_shield.special, { x, z } = player, wide = reach * piece.bigger;
      tell(adventure, { t: 'plunge', by: player.id, x: round(x), z: round(z), far: round(wide), element: piece.element });
      let first = true;
      for (const who of enemiesNear(adventure, player, wide + 2)) {
        if (gap(who, player) - ('radius' in who ? who.radius : 0.3) > wide) continue;
        hurled(adventure, player, who, Math.atan2(who.x - x, who.z - z), { damage: own * power, stagger, push, still: true }, first ? LAST : 0, PLUNGE.grudge + piece.grudge - ownGrudge('nightglass_shield'));
        first = false;
      }
      for (const heard of SWUNG) heard(adventure, { player, damage: round(own * might(adventure, player, piece)), dir, move: LAST, rang: true });
    })) return false;
    adventure.lunge(player, far + 0.1, 20);
    return true;
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { nightglass_shield: plunge });

export const nightglassShield: Feature = {
  gear: true,
  joined(adventure, player) { for (const [who, { many }] of stateOf(adventure).cracks) tell(adventure, { t: 'cracks', by: who.id, many }, player); },
  left(adventure, player) { const { cracks, jumps } = stateOf(adventure); cracks.delete(player); jumps.delete(player); },
  ask(adventure, player, { far }) { if (typeof far === 'number' && far >= 0 && holds(adventure, player)) stateOf(adventure).jumps.set(player, far); },
  step(adventure) { for (const [player, { came }] of stateOf(adventure).cracks) if (adventure.now > came + CRACKS.lasts || !holds(adventure, player)) closes(adventure, player); },
};

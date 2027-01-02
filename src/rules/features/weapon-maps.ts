// The maps that lead to weapons (rules/weapon-maps.ts), each person's own: which areas they have been to, which maps they have bought, and which of those weapons they have made since.
// The old spirit on its stump sells them (stump-spirit.ts), once someone has brought it its soup. On the test page (weapon-maps-try.ts) a board does, the thing `mapmaker`.
import type { Adventure } from '../adventure';
import { itemInfo, RECIPES } from '../items';
import { far } from '../numbers';
import { lateHome } from './late';
import { alongWith, foundAt, hasWeaponMaps, isBiomeId, isMapId, MAP_IDS, priceOf, showsMap, WEAPON_MAPS, type BiomeId, type MapId } from '../weapon-maps';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { levelOf } from './levels';
import { wasTaught } from './teaching';
import { middleOfSquare, seenBy } from './map';
import { SPIRIT_NAME } from '../stump-spirit';
import { besideSpirit, spiritStage } from './stump-spirit-stage';

/** To one person: all of theirs. */
export interface WeaponMapNews { been: BiomeId[]; own: MapId[]; made: MapId[] }

/** From how far away people can buy one, in tiles, with some room for a message that comes late. */
const NEAR = 6;
/** People are looked at this often, in milliseconds. */
const LOOKS = 1000;
/** Whoever saw this many squares of an area (features/map.ts) before the maps were there has been to it. Standing at its edge shows fewer. */
const ENOUGH = 6;

interface Mine { been: Set<BiomeId>; own: Set<MapId>; made: Set<MapId>; /** Their level when the maps last looked, which opens those of pendants. */ level: number }
const all = new WeakMap<Adventure, { people: Map<string, Mine>; next: number }>();
const worldOf = (adventure: Adventure) => { let of = all.get(adventure); if (!of) all.set(adventure, of = { people: new Map(), next: 0 }); return of; };
const noteOf = (key: string) => `weapon-maps:${key}`;
const list = <T>(value: unknown, is: (one: unknown) => one is T) => new Set(Array.isArray(value) ? value.filter(is) : []);

function mineOf(adventure: Adventure, player: Player): Mine {
  const { people } = worldOf(adventure), key = adventure.key(player);
  let mine = people.get(key);
  if (!mine) {
    const saved = adventure.recall(noteOf(key)) as { been?: unknown; own?: unknown; made?: unknown } | null | undefined;
    people.set(key, mine = { // Also for whoever was in an area before it had a map.
      been: new Set([...list(saved?.been, isBiomeId), ...seenBefore(adventure, player)]), own: list(saved?.own, isMapId), made: list(saved?.made, isMapId), level: levelOf(adventure, player) });
  }
  return mine;
}
function seenBefore(adventure: Adventure, player: Player): Set<BiomeId> {
  const many = new Map<BiomeId, number>();
  for (const square of seenBy(player)) { const { x, z } = middleOfSquare(square), ids = foundAt(adventure.land, x, z); for (const id of ids) many.set(id, (many.get(id) ?? 0) + 1); }
  return new Set([...many].filter(([, n]) => n >= ENOUGH).map(([id]) => id));
}
const tell = (adventure: Adventure, player: Player) => { const { been, own, made } = mineOf(adventure, player); adventure.news('weaponMaps', { been: [...been], own: [...own], made: [...made] } satisfies WeaponMapNews, player); };
function save(adventure: Adventure, player: Player) {
  const { been, own, made } = mineOf(adventure, player);
  adventure.remember(noteOf(adventure.key(player)), { been: [...been], own: [...own], made: [...made] });
  tell(adventure, player);
}
/** Whether this person is close enough to whoever draws the maps. */
const besideMapmaker = (adventure: Adventure, player: Player) => besideSpirit(adventure, player) || adventure.thingsOf('mapmaker').some(at => far(at, player) <= NEAR);
function buy(adventure: Adventure, player: Player, id: MapId) {
  const { been, own } = mineOf(adventure, player), { boss } = WEAPON_MAPS[id], price = priceOf(id, one => own.has(one) || adventure.hasLearned(player, one));
  // Whoever knows the recipe has no use for the way to it.
  if (own.has(id) || !showsMap(id, been, levelOf(adventure, player)) || (boss && !lateHome(adventure.land.map, boss)) || adventure.hasLearned(player, id) || !besideMapmaker(adventure, player) || !adventure.take(player, price)) return;
  for (const one of alongWith(id)) own.add(one);
  save(adventure, player);
  learnPendants(adventure, player, true);
}
/** Whoever has the map of a pendant learns it from its puzzle, also if they solved that before. */
function learnPendants(adventure: Adventure, player: Player, bought = false) {
  for (const id of mineOf(adventure, player).own) {
    const { opens, puzzle } = WEAPON_MAPS[id];
    if (opens === undefined || !puzzle || !wasTaught(adventure, player, puzzle) || !adventure.learnFor(player, id)) continue;
    if (bought) adventure.say(player, `You have solved its puzzle already, so now you can make the ${itemInfo(id).name}.`);
  }
}
/** The areas this person has been to, as the maps count them. */
export const beenTo = (adventure: Adventure, player: Player): ReadonlySet<BiomeId> => mineOf(adventure, player).been;
/** Puts these areas on someone's list, for trying things. */
export function hasBeen(adventure: Adventure, player: Player, biomes: readonly BiomeId[]) { const { been } = mineOf(adventure, player); for (const id of biomes) been.add(id); save(adventure, player); }

/** So long after someone first came to an area they hear of its maps, in milliseconds. At once it covered the moment of arriving, such as the mist opening before the mountain. */
const ARRIVES = 7000;
const hears = new WeakMap<Player, { at: number; text: string }>();

export const weaponMaps: Feature = {
  gear: true,
  joined(adventure, player) { if (hasWeaponMaps(adventure.land.map)) tell(adventure, player); },
  left(adventure, player) { worldOf(adventure).people.delete(adventure.key(player)); },
  step(adventure) {
    const world = worldOf(adventure);
    if (adventure.now < world.next) return;
    world.next = adventure.now + LOOKS;
    // Nothing is written down for a world where nobody sells any.
    if (!hasWeaponMaps(adventure.land.map) || !(adventure.thingsOf('mapmaker').length || adventure.thingsOf('stump_spirit').length)) return;
    for (const player of adventure.players.values()) {
      const told = hears.get(player);
      if (told && adventure.now >= told.at) { hears.delete(player); adventure.say(player, told.text); }
      learnPendants(adventure, player);
      const mine = mineOf(adventure, player), { been, own, made, level: was } = mine, level = mine.level = levelOf(adventure, player), here = foundAt(adventure.land, player.x, player.z).filter(id => !been.has(id)), bag = adventure.bag(player);
      const fresh = MAP_IDS.filter(id => own.has(id) && !made.has(id) && bag[RECIPES[id].makes]);
      if (!fresh.length && !here.length && level === was) continue;
      const had = MAP_IDS.filter(id => showsMap(id, been, was));
      for (const id of here) been.add(id);
      for (const id of fresh) made.add(id);
      if (fresh.length || here.length) save(adventure, player);
      // Whoever has woken him hears that it's worth a visit.
      const news = MAP_IDS.filter(id => showsMap(id, been, level) && !had.includes(id) && !own.has(id) && !adventure.hasLearned(player, id));
      if (news.length && spiritStage(adventure, player) === 'done') hears.set(player, { at: adventure.now + ARRIVES, text: `${SPIRIT_NAME} has ${news.length > 1 ? 'new maps' : 'a new map'} for you: ${news.map(id => itemInfo(RECIPES[id].makes).name).join(', ')}.` });
    }
  },
  /** { buy }: the name of a map. */
  ask(adventure, player, { buy: wants }) { if (isMapId(wants) && hasWeaponMaps(adventure.land.map) && !isDown(adventure, player)) buy(adventure, player, wants); },
};

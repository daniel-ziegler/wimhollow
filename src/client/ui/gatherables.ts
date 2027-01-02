// Everything that a profession brings home, as a collection on the Professions page (professions-page.ts): a card for each tree, rock, wild plant and rare thing, or for each crop. What you never had is only a shape.
// Nobody writes these cards: what there is, what it gives, which tool it takes and where it is come from the rules and from the land that you play in.
import { AREAS } from '../../rules/areas-map';
import { climbAt, climbSpots } from '../../rules/climb';
import { axeFor, bestAxe, cuts, findOf, isRare, RARITIES, treesOf, WOOD_IDS, WOODS, type RareWood } from '../../rules/chopping';
import { CROP_IDS, CROPS, OLD_CROPS, WILD_CROPS, WILD_KINDS, type CropId } from '../../rules/crops';
import { AMOUNTS, placeOf, type Place } from '../../rules/features/area-mix';
import { RARE_LYING } from '../../rules/features/gathering';
import { isItemId, ITEMS, listItems, type ItemId, type Items } from '../../rules/items';
import type { Land } from '../../rules/land';
import { bestPick, breaks, FINDS, isOre, ORES, pickFor } from '../../rules/mining';
import { FARM_ONLY } from '../../rules/plenty';
import type { Learning } from '../../rules/features/skills';
import { BIOMES, biomeAt } from '../../rules/weapon-maps';
import { met } from '../skills';
import { picture } from './pictures';
import { rareMark } from './rare-look';
import './gatherables.css';

/** kind: its name in what the server remembers that you had (`found` in rules/features/found.ts). item: what you mostly get from it. falls: what comes out of it now and then. */
interface Gatherable { kind: string; name: string; item: ItemId; tool?: ItemId; /** Whether yours is good enough. */ manages?: boolean; falls: readonly ItemId[] }
interface Group { name: string; all: Gatherable[] }
const big = (text: string) => { const plain = text.replace(/^the /i, ''); return plain[0]!.toUpperCase() + plain.slice(1); };
const only = (all: readonly ItemId[], not: readonly ItemId[] = []) => [...new Set(all)].filter(item => !not.includes(item));
const plant = (id: CropId): Gatherable => ({ kind: id, name: ITEMS[CROPS[id].fruit].name, item: CROPS[id].fruit, falls: [] });

export function groupsOf(craft: Learning, bag: Readonly<Items>): Group[] {
  if (craft === 'farming') return [{ name: 'Crops', all: CROP_IDS.filter(id => !OLD_CROPS.includes(id)).map(plant) }];
  const axe = bestAxe(bag), pick = bestPick(bag);
  return [
    { name: 'Wild plants', all: [...new Set(Object.values(WILD_CROPS))].filter(id => !FARM_ONLY.includes(id)).map(plant) },
    { name: 'Trees', all: WOOD_IDS.map(wood => {
      const { many, wood: item, gives } = WOODS[wood], always = listItems(gives).map(([one]) => one);
      // A rare tree always gives its finds, and the others hide theirs.
      return { kind: wood, name: big(isRare(wood) ? WOODS[wood].name : many), item, tool: axeFor(wood), manages: cuts(axe, wood), falls: isRare(wood) ? only(always, [item]) : only(RARITIES.flatMap(rarity => [findOf(wood, rarity, 1), findOf(wood, rarity, 0)]), always) };
    }) },
    { name: 'Rocks', all: Object.keys(ORES).filter(isOre).map(ore => ({ kind: ore, name: ore === 'stone' ? 'Plain rocks' : ORES[ore].name.replace(/rock$/, 'rocks'), item: ore, tool: pickFor(ore), manages: breaks(pick, ore), falls: only(Object.values(FINDS[ore])) })) },
    { name: 'Rare things on the ground', all: [...RARE_LYING].map(item => ({ kind: item, name: ITEMS[item].name, item, falls: [] })) },
  ];
}
const has = (craft: Learning, { kind, item }: Gatherable, had: ReadonlySet<ItemId>) => met[craft].has(kind) || had.has(item);
/** How many of them you had, and how many there are. */
export function countOf(craft: Learning, bag: Readonly<Items>, had: ReadonlySet<ItemId>): { found: number; of: number } {
  const all = groupsOf(craft, bag).flatMap(group => group.all);
  return { found: all.filter(one => has(craft, one, had)).length, of: all.length };
}

// ---- where ----
/** The rare trees move, so these only say in which part of the world each grows. */
const RARE_HOMES: Readonly<Record<RareWood, string>> = { golden: 'The Meadow', moon: 'The Mushroom Hollow', ember: 'The Mountain' };
/** A place counts as home of something from this share of all of it on, and two are enough to say. */
const SHARE = 0.12, MOST = 2;
const nameOf = (land: Land, place: Place): string => land.map.places?.regions.find(({ id }) => place === `region-${id}`)?.name ?? AREAS.find(({ id }) => id === place)?.name ?? (place === 'hollow' ? 'The Mushroom Hollow' : 'The Meadow');
const nameAt = (land: Land, x: number, z: number): string => { const biome = biomeAt(land, x, z); return biome ? BIOMES[biome] : climbAt(land.map, x, z) ? RARE_HOMES.ember : nameOf(land, placeOf(land, { x, z })); };
let of: Land | null = null, homes: ReadonlyMap<string, string> = new Map();
/** Where most of each kind is, by its name. It looks at all that is in the world, so it does that once for each land. Wild plants come and go, and some only come with the cook, so theirs is how many the rules want in each place. */
function homesIn(land: Land): typeof homes {
  if (of === land) return homes;
  const counts = new Map<string, Map<string, number>>();
  const add = (kind: string, name: string, many: number) => { const places = counts.get(kind) ?? new Map<string, number>(); places.set(name, (places.get(name) ?? 0) + many); counts.set(kind, places); };
  const count = (kind: string, x: number, z: number) => add(kind, nameAt(land, x, z), 1);
  if (land.map.places) for (const kind of WILD_KINDS) {
    const amounts: Readonly<Partial<Record<Place, number>>> = kind in AMOUNTS ? AMOUNTS[kind as keyof typeof AMOUNTS] : {};
    for (const [place, many] of Object.entries(amounts)) add(WILD_CROPS[kind], nameOf(land, place as Place), many ?? 0);
    if (land.map.mountain === 'climb') for (const { x, z } of climbSpots(kind)) count(WILD_CROPS[kind], x, z);
  }
  for (const thing of land.things.values()) {
    const { kind, state, x, z } = thing;
    if (kind === 'ore_rock' && isOre(state.ore)) count(state.ore, x, z); else if (kind === 'pickup' && isItemId(state.item) && RARE_LYING.has(state.item)) count(state.item, x, z);
  }
  for (const { wood, x, z } of treesOf(land).values()) count(wood, x, z);
  of = land;
  return homes = new Map([...[...counts].map(([kind, places]) => { const all = [...places].sort((a, b) => b[1] - a[1]), sum = all.reduce((n, [, many]) => n + many, 0); return [kind, all.filter(([, many], i) => !i || many / sum >= SHARE).slice(0, MOST).map(([name]) => name).join(', ')] as const; }), ...Object.entries(RARE_HOMES)]);
}

// ---- the cards ----
const PIN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 15Q2.5 9 2.5 6a5.5 5.5 0 0 1 11 0Q13.5 9 8 15Z" fill="currentColor"/><circle cx="8" cy="6" r="2.1" fill="var(--l-card, #fff8e6)"/></svg>';
const fall = (item: ItemId, of: string, had: ReadonlySet<ItemId>) => (had.has(item) ? `<button type="button" data-at="falls-${of}-${item}" data-tip="${item}" aria-label="${ITEMS[item].name}"${rareMark(item)}>${picture(item, false, true)}</button>` : `<i class="shape" role="img" aria-label="Something you haven’t found yet">${picture(item, false, true)}</i>`);
function card(craft: Learning, one: Gatherable, had: ReadonlySet<ItemId>, where: string | undefined): string {
  const { kind, name, item, tool, manages, falls } = one, known = has(craft, one, had), art = picture(item, false, true);
  return `<li class="${known ? '' : 'unknown'}">${known ? `<button type="button" class="art" data-at="gathers-${kind}" data-tip="${item}" aria-label="${ITEMS[item].name}">${art}</button>` : `<i class="art shape">${art}</i>`}
    <div><b>${known ? name : 'Not found yet'}</b>${known && where ? `<small>${PIN}${where}</small>` : ''}${tool ? `<small class="${manages ? '' : 'lacks'}">${picture(tool, false, true)}${manages ? '' : 'Needs: '}${ITEMS[tool].name}</small>` : ''}</div>
    ${known && falls.length ? `<span class="falls">${falls.map(other => fall(other, kind, had)).join('')}</span>` : ''}</li>`;
}
export function gatherables(craft: Learning, bag: Readonly<Items>, had: ReadonlySet<ItemId>, land: Land): string {
  const places = craft === 'gathering' ? homesIn(land) : null;
  return groupsOf(craft, bag).map(({ name, all }) => `<h3 class="part-of">${name} <b>${all.filter(one => has(craft, one, had)).length}/${all.length}</b></h3><ul class="gathers">${all.map(one => card(craft, one, had, places?.get(one.kind))).join('')}</ul>`).join('');
}

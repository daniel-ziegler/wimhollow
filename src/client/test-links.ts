// Links that open the game right in the thing to test: ?test=knives. Each is a name for what could also stand in the address.
// docs/guide/test-links.md says what can be asked for. Add a line here when a link is used more than once.
import { FRESH } from './fresh';
import { FIRST_BAG, FRESH_CRAFT } from './fresh-craft';

const COMBAT = 'show=feel&foes=cub,imp*3,hive', CRAFT = 'world=yard&show=craft';
export const TEST_LINKS: Readonly<Record<string, string>> = {
  // Everything about combat is on this one page. Its lines, such as ?test=spear, are in fresh.ts.
  ...Object.fromEntries(FRESH.map(({ id }) => [id, `${COMBAT}&about=${id}`])),
  // The new versions of enemies one after the other, and links from when they came in batches.
  ...Object.fromEntries([['new-enemies', 'cub'], ['remade', 'cub'], ['remade-2', 'moletain'], ['remade-3', 'imp'], ['remade-4', 'bellwether']].map(([id, kind]) => [id, `${COMBAT}&about=new-${kind}`])),
  feel: COMBAT,
  // Everything about gathering and crafting is on this one. Its lines, such as ?test=chest, are in fresh-craft.ts.
  ...Object.fromEntries(FRESH_CRAFT.map(({ id, bag, foes }) => [id, `${CRAFT}&about=${id}&bag=${bag}${foes ? `&foes=${foes}` : ''}`])),
  craft: `${CRAFT}&bag=${FIRST_BAG}`,
  farm: 'world=gear&show=farm',
  cooking: 'world=gear&show=station&at=53.2,67.6&quiet',
  station: 'world=gear&show=station&at=53.2,67.6&quiet',
  crops: 'world=gear&show=crops',
  rain: 'world=gear&show=rain&at=88.5,133&quiet',
  // Three thistlehogs around you, and carrots to give them.
  'hog-treats': 'world=gear&show=hogs&at=57.6,62.6&quiet&say=Take the carrot in hand and give it to a thistlehog.',
  mountain: 'world=gear&show=mountain',
  seamantis: 'world=gear&show=seamantis',
  bellwether: 'world=gear&show=bellwether',
  'one-hand': 'bag=branch*10,gem_seed*3&wear=ramhorn_bow,,leather_boots&foes=imp&still&say=Take something from the hotbar in hand, then shoot. Walk away from the imp, and a few seconds later it is back in your hand.',
  // The very first patch, as people have it after the Seamantis.
  'first-patch': 'first&wear=thorn_sword,leather_boots&bag=ladybird&say=Open the Patchwork (P) and put your first patch on.',
  // Rounds through places full of one kind of enemy, with a count of how many fall in a minute.
  hunting: 'world=divided&show=hunt&quiet',
  canoe: 'world=wide&show=canoe&quiet',
  trader: 'world=wide&show=trader&quiet',
  // The board that stands in for whoever will sell weapon maps, beside the puzzle that the first one leads to, with enough for all maps and a workbench.
  maps: 'world=divided&show=maps&quiet&time=day',
  // Two Spirit Lamps in the bag, at night, on open ground in the woods.
  'spirit-lamp': 'world=divided&at=226,184&time=night&quiet&bag=spirit_lamp*2,stone*12,amber*4,glow_gem*6&learn=spirit_lamp&put=workbench&say=Take the Spirit Lamp in hand and place it.',
  market: 'world=wide&show=market&quiet',
  // A full chest that fills again by itself beside an empty one, with buttons for what is in it, day and night.
  'chest-open': 'show=chests&quiet',
  // An old fence puzzle that comes out of the ground, with buttons for all that it does.
  rising: 'world=rising&show=rising&quiet',
  // The fence puzzle where the two little portals come first, with the sign that wakes it beside you.
  portals: 'world=divided&at=205.9,78.1&quiet&time=day',
  house: 'show=house&quiet',
  // A small wooden house to furnish, with all five packs and plenty to make them of.
  furnish: 'show=furnish&quiet&time=day',
  // The new building screen: the same house, with every wall, floor and piece of furniture in one tray.
  tray: 'show=tray&quiet&time=day',
  // Floors, walls and a door turned by 45 degrees, and plenty to build more.
  turned: 'show=turned&quiet&time=day',
  walls: 'world=wide&show=walls&quiet&time=day&at=232,258',
  // Both 70 seconds before dusk, so that Wim's warning comes first: the first dangerous night, and a later one in a yard.
  night: 'world=wide&show=night&quiet&at=291,168&from=530',
  yard: 'world=wide&show=night-yard&quiet&at=291,168&from=530',
  // These were pages of their own. There is only one place for combat, so they open it too. What they had besides is still there as show=numbers, show=between and show=moves.
  'number-looks': `${COMBAT}&about=numbers`, boards: `${COMBAT}&about=patchwork`, moves: `${COMBAT}&about=whip`,
  // For links to what was about off-hands, which are gone.
  ...Object.fromEntries(['quiver', 'buckle', 'offhands', 'knives'].map(id => [id, COMBAT])),
};

// The places that the map marks once you have seen them, each with an icon and a short name: bosses, puzzles and big landmarks. map.ts leaves out the others.
// To put your own there, add a function to PLACES. The map draws the icon, and shows the name when someone points at it or taps it.
import { planOf } from '../../../rules/countries';
import { menderOf } from '../../mender';
import { MENDER_NAME } from '../../../rules/mender';
import { lateHome } from '../../../rules/features/late';
import { placeOf } from '../../../rules/features/cairns';
import { isMiddle } from '../../../rules/features/beach-gate';
import { besideRiver } from '../../../rules/features/canoe';
import { FOLK, folkPlaces } from '../../../rules/features/folk';
import { puzzlesAt } from '../../../rules/features/puzzle-places';
import type { ImpKind } from '../../../rules/features/kinds';
import { ruinOf } from '../../../rules/features/ruin';
import type { WorldMap } from '../../../rules/map';
import type { ThingState } from '../../../rules/things';
import { fromMarket } from '../../market-place';
import { fromMountain } from '../../../rules/mountain';
import { fallsAt } from '../../../rules/waterfall';
import { CAVE, caveIn, isGiven, risesOn } from '../../../rules/cave';
import { FENCINGS } from '../../fencing';
import { cookIn, cookStageOf } from '../../cook';
import { findsNear } from '../../finds-near';
import { spiritIn, spiritStageOf } from '../../stump-spirit';
import { hasSpirit, SPIRIT_NAME } from '../../../rules/stump-spirit';
import { farmMarks, mantisWaits, trackedGoals } from '../../goals';
import { isAway, nameOf, rareTreesOf, type RareWood } from '../../../rules/chopping';
import type { Game } from '../../game';
import { HOME } from '../../home';
import { hasUsed, shrineFor, standingOf } from '../../levels';
import { isWaystoneId, waystoneOf, type WaystoneId } from '../../../rules/waystones';
import { waystonesOf } from '../../waystones';
import { CAMPS } from '../../../rules/features/camp-grounds';
import type { GameIsle } from '../../../rules/isles-land';
import { RALLIES } from '../../rallies';
import { WEAPON_MAPS } from '../../../rules/weapon-maps';
import { BOSS_MAPS, mapGoal, markedOn } from '../../weapon-maps';
import { itemInfo, type ItemId } from '../../../rules/items';
import type { IconName } from './map-icons';
import { WHOLE } from '../../played';

export interface MapPlace {
  x: number; z: number;
  /** One from map-icons.ts. */
  icon: IconName;
  name: string;
  /** One short sentence under the name, for flavor. Leave it out when the name says enough, and never give away a puzzle or what wakes a boss. */
  line?: string;
  /** An enemy camp, whose marks for how hard it is stand under its name. */
  camp?: GameIsle;
  /** A bigger icon. */
  boss?: true;
  /** A smaller icon, for what there is a lot of. It never shows at the edge. */
  small?: true;
  /** You are told to go there now. So it shows at the edge of the small map while it is further away. */
  wanted?: boolean;
  /** Also where nobody has been yet. */
  unseen?: true;
  /** It always shows: it moves aside for another icon in its place, and the light of a goal there shines around it. */
  over?: true;
  /** Paler, for what is finished or used up. */
  faded?: boolean;
  /** This item in a round sign, in place of the icon: its puzzle still waits, its recipe is learned, or it is made and the sign is small. */
  shows?: { readonly item: ItemId; readonly how: 'waits' | 'known' | 'made' };
  /** A click on it on the big map takes you to this waystone. */
  go?: WaystoneId;
  /** The goal that a click on it on the big map follows. */
  track?: string;
}

/** What the cave of a solved puzzle changes about its mark: bright until somebody has opened what it keeps. */
const ofCave = (state: ThingState | undefined): Partial<MapPlace> => (state && caveIn(state) !== CAVE.none && !isGiven(state) ? { name: 'Old cave', faded: false, line: 'Something waits inside.' } : {});
const TREE_ICONS: Readonly<Record<RareWood, IconName>> = { golden: 'golden', moon: 'moon_tree', ember: 'ember_pine' };
const REGION_ICONS: { readonly [K in ImpKind]?: IconName } = { imp: 'camp', cub: 'thistle', thistlurk: 'thistle', hive: 'honey', totter: 'caps', whirl: 'spin', bellstilt: 'bell' };
const CAMP_ICONS: { readonly [I in GameIsle]?: IconName } = { terraces: 'honey', court: 'caps' };
const rides = new WeakMap<WorldMap, { x: number; z: number } | null>();
/** Where the stage of the canoe begins, looked for once because that takes a moment. */
function rideOf(map: WorldMap) {
  let at = rides.get(map);
  if (at === undefined) rides.set(map, at = map.wild?.river?.ride ? besideRiver(map) : null);
  return at;
}
const MARKED = ['trader', 'stump_spirit', 'mender', 'moon_door', 'beach_gate'] as const;
/** Marked only where the whole land shows (map-whole.ts): places that people should come upon by themselves. */
const reviewed = (game: Game): MapPlace[] => {
  const { gear, land } = game, { map } = land;
  const ride = gear ? rideOf(map) : null;
  return [
    { ...map.spawn, icon: 'start', name: 'Start', line: 'Everyone begins here.' },
    ...MARKED.flatMap(kind => [...land.ofKind(kind)]).flatMap((t): MapPlace[] => (t.kind === 'trader' ? [{ x: t.x, z: t.z, icon: 'trader', name: 'Ondalo', line: hasSpirit(land.map) ? 'The trader at the end of the river. Sells the Spirit Mount.' : 'The trader at the end of the river.' }]
      : t.kind === 'stump_spirit' && spiritStageOf(game) === 'done' ? [{ x: t.x, z: t.z, icon: 'stump', name: SPIRIT_NAME, line: 'It sells the Homeward Button and weapon maps.' }]
      : t.kind === 'mender' && menderOf(game).met ? [{ x: t.x, z: t.z, icon: 'yarn', name: MENDER_NAME, line: 'She mends, and she teaches patches.' }]
      : t.kind === 'moon_door' ? [{ x: t.x, z: t.z, icon: 'moon', name: 'Moon door', line: t.state.open ? 'It is open.' : 'It opens with a moon piece.' }]
      : t.kind === 'beach_gate' && isMiddle(t, map) ? [{ x: t.x, z: t.z, icon: 'gate', name: 'Driftwood gate', line: t.state.open ? 'It is open.' : 'It is barred on the side of the beach.' }] : [])),
    ...(map.market ? [{ ...fromMarket(0, 0), icon: 'market' as const, name: 'Ruined market' }] : []),
    ...(ride ? [{ ...ride, icon: 'canoe' as const, name: 'Canoe ride', line: 'From here down the river to the beach.' }] : []),
  ];
};
/** The waystones, those that you have bought or those that you haven't. */
const stones = (game: Game, yours: boolean): MapPlace[] => {
  const { bought, lit, passed } = waystonesOf(game);
  return [...game.land.ofKind('waystone')].flatMap(({ x, z, state: { stone } }): MapPlace[] => {
    if (!isWaystoneId(stone) || bought.has(stone) !== yours) return [];
    const name = `Waystone: ${waystoneOf(stone).name}`;
    return [yours ? { x, z, icon: 'waystone', name, line: 'Click to go there.', go: stone, unseen: true } : { x, z, icon: 'waystone_off', name, line: `${passed.has(stone) ? 'You' : 'Run past it once, and you'} wake up here if you fall nearby. ${waystoneOf(stone).free ? 'Once you have been here, you can come back from anywhere.' : `${lit.has(stone) ? '' : 'Walk up to it once, then '}Ondalo sells the way here.`}` }];
  });
};
/** Each gives the places of one kind, as they are now. It is asked 10 times a second, so keep it quick. Where two icons would lie on top of each other, only the one that comes first here shows. */
export const PLACES: readonly ((game: Game) => readonly MapPlace[])[] = [
  () => (HOME.at ? [{ ...HOME.at, icon: 'home', name: 'Your home', line: 'Your Homeward Button takes you here.', unseen: true }] : []),
  // First, so that nothing lies over one that you want to click.
  game => stones(game, true),
  // Where your weapon maps lead, before the puzzles themselves, so that each shows its weapon and not a fence.
  // At the edge of the small map only those that people follow, because Tobias found the others in the way there.
  game => { const all = markedOn(game), follows = new Set(all.length ? trackedGoals(game).map(goal => goal.name) : []); return all.map(({ id, all, step, x, z }) => ({
    x, z, icon: 'garden' as const, name: all.map(one => itemInfo(one).name).join(' and '), unseen: true as const, wanted: step === 'own' && follows.has(mapGoal(id)), ...(step === 'own' && { track: mapGoal(id) }), shows: { item: id, how: step === 'made' ? 'made' as const : step === 'known' ? 'known' as const : 'waits' as const },
    line: step === 'made' ? 'You have made it.' : step === 'known' ? 'You know the recipe. Craft it at a workbench.' : WEAPON_MAPS[id].boss ? BOSS_MAPS[WEAPON_MAPS[id].boss].task : 'Solve this puzzle to learn the recipe.',
  })); },
  // Gone once you have beaten her, because she doesn't wake for you again until she is the Midnight Seamantis.
  game => { const { gear, land: { map: { mantis } } } = game; return gear && mantis && mantisWaits(game) ? [{ x: mantis.x, z: mantis.z, icon: 'seamantis', name: 'The Seamantis', line: 'Someone sleeps in all that silk.', boss: true }] : []; },
  ({ gear, land: { map } }) => (gear ? ([['knightshift', 'Brightbeard', 'He is old, and he would love a fight.'], ['snufferer', 'The Pandragon', 'It was asleep. Now it isn’t.']] as const).flatMap(([kind, name, line]) => { const at = lateHome(map, kind); return at ? [{ ...at, icon: kind, name, line, boss: true as const }] : []; }) : []),
  ({ gear, land: { map: { ram } } }) => (gear && ram ? [{ x: ram.x, z: ram.z, icon: 'bellwether', name: 'The Tollstorm', line: 'It sleeps very deeply.', boss: true }] : []),
  ({ land: { map: { boss } } }) => (boss ? [{ x: boss.x, z: boss.z, icon: 'wartlock', name: 'The Wartlock', line: 'Something snores in that shell.', boss: true }] : []),
  // For whoever has met it, on every map and for good, so that they find it again if they left before they had its soup.
  game => { const at = cookIn(game), stage = cookStageOf(game); return at && stage ? [{ x: at.x, z: at.z, icon: 'cook', name: 'Mushroom cook', line: stage === 'met' ? 'Its riddle still waits for you.' : spiritIn(game) && spiritStageOf(game) === null ? 'It still has some soup for you.' : 'It taught you how to cook.', unseen: true, over: true }] : []; },
  // For the farming goal: where to fill the pail.
  game => { const { pond } = farmMarks(game); return pond ? [{ ...pond, icon: 'waterfall', name: 'Water', line: 'Fill your pail here.', wanted: true, unseen: true }] : []; },
  game => (WHOLE ? reviewed(game) : []),
  // The gardens in the forest stay a surprise until the way there opens.
  ({ land }) => {
    const boards = new Map<unknown, ThingState>();
    for (const { state } of land.ofKind('garden')) if (!state.waits) boards.set(state.board, state);
    return FENCINGS.filter(f => (f.open || f.garden.cave || WHOLE) && boards.has(f.garden.id)).map(({ garden: { x, z, id }, solved }) => ({ x, z, icon: 'garden' as const, name: 'Fence puzzle', faded: solved, ...(solved && { line: 'Solved.' }), ...ofCave(boards.get(id)) }));
  },
  // Worlds with gear have several.
  ({ land }) => [...land.ofKind('cairns')].map(thing => {
    const { x, z, state: { solved, step } } = thing, place = placeOf(thing), all = risesOn(land.map) ? [] : puzzlesAt(place), done = all.filter(puzzle => Number(puzzle.split(':')[1] ?? Infinity) < Number(step)).length;
    return { x, z, icon: 'cairns' as const, name: 'Stone puzzle', faded: solved === true, ...(solved === true ? { line: 'Solved.' } : all.length > 1 && { line: `${done} of ${all.length} solved.` }), ...ofCave(thing.state) };
  }),
  // Shining while you can use them, and gray with a tick until you have used all the others.
  game => { const next = shrineFor(game), { top } = standingOf(game); return [...game.land.ofKind('shrine')].map(shrine => { const used = hasUsed(game, shrine); return { x: shrine.x, z: shrine.z, icon: used ? 'spent' as const : 'shrine' as const, name: used ? 'Used shrine' : top ? 'Shrine' : 'New shrine', faded: top && !used, line: used ? 'You have leveled up here. It works again once you have used all the others.' : top ? 'You have the highest level already.' : 'Level up here.', wanted: shrine === next, ...(shrine === next && { unseen: true as const }) }; }); },
  // Enemy camps with land of their own, and whoever calls people to one.
  ({ gear, land: { map: { camps } } }) => (gear && camps ? camps.map((site): MapPlace => {
    const { name, people } = CAMPS[site.id], by = RALLIES.of(site.id);
    return { x: site.x, z: site.z, icon: CAMP_ICONS[site.id] ?? 'camp', name, camp: site.id, line: by ? `${by} calls everyone here.` : `For ${people.toLowerCase()}. With each friend, everyone gets more silk.`, ...(by && { wanted: true, unseen: true as const }) };
  }) : []),
  // The areas of the wide land.
  game => {
    const { gear, land: { map: { places } } } = game;
    if (!gear || !places) return [];
    const { homes } = farmMarks(game);
    return places.regions.map(region => { const { kind, x, z, name, line } = region; return { x, z, icon: REGION_ICONS[kind] ?? 'camp', name, line, ...(homes.includes(region) && { wanted: true, unseen: true as const }) }; });
  },
  // The homelands, each at one of its homes, because its camps have signs of their own.
  ({ gear, land: { map: { countries } } }) => (gear && countries ? countries.flatMap((country): MapPlace[] => { const home = planOf(country).homes[0]; return home ? [{ x: home[0], z: home[1], icon: REGION_ICONS[country.kind] ?? 'camp', name: country.name, line: country.line }] : []; }) : []),
  ({ land: { map: { wild } } }) => (wild?.hollowAt ? [{ x: wild.hollowAt.x, z: wild.hollowAt.z, icon: 'mushroom', name: 'Mushroom Hollow' }] : []),
  ({ gear, land: { map } }) => (FOLK.on && gear && map.wild?.falls ? [{ ...folkPlaces(map).homes.moth, icon: 'moth', name: 'Moth', line: 'You can talk to her.' }, { ...folkPlaces(map).homes.heron, icon: 'heron', name: 'Heron', line: 'You can talk to him.' }] : []),
  ({ land }) => { const ruin = ruinOf(land.ofKind('ruin')); return ruin ? [{ x: ruin.x, z: ruin.z, icon: 'ruin', name: 'Old ruin' }] : []; },
  ({ land: { map } }) => { const { wild } = map; if (!wild?.falls) return []; const { x, z } = fallsAt(0, -3); return [{ x: x + wild.falls.x, z: z + wild.falls.z, icon: 'waterfall', name: 'Waterfall', ...(!map.places && { line: 'You wake up here after a defeat.' }) }]; },
  ({ land: { map: { mountain } } }) => (mountain ? [{ ...(mountain === 'climb' ? fromMountain(-50, -240) : fromMountain(-2, -14)), icon: 'mountain', name: 'Snowy mountain' }] : []),
  // Last, so that they hide nothing.
  game => stones(game, false),
  // What a good gatherer knows is there.
  game => findsNear(game).map(({ x, z, name, icon, prized }): MapPlace => ({ x, z, name, icon, unseen: true, ...(!prized && { small: true }) })),
  // Rare trees, once you have been near one. Never one that got away: nothing shows where it went.
  ({ land }) => rareTreesOf(land).flatMap(t => (isAway(land, t.id) ? [] : [{ x: t.x, z: t.z, icon: TREE_ICONS[t.wood as RareWood], name: nameOf(t), line: 'Everyone who stands by gets its wood.' }])),
];
export const placesOn = (game: Game): MapPlace[] => PLACES.flatMap(of => of(game));

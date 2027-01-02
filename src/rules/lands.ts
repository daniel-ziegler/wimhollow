// Which worlds exist, and the land each one is made of.
import { withRiverToSea } from './river-to-sea';
import { withBlooms } from './blooms';
import { ALPHA } from './alpha';
import { withAreas } from './areas';
import { WESTWARD } from './brook';
import { RAGGED, RIVER_WEST, withCoast } from './coast';
import { LARGE } from './areas-map';
import { LOOSE, withClusters } from './hollow-clusters';
import { forest } from './forest';
import { craftYard } from './craft-yard';
import { islesLand } from './isles-land';
import { risingGround } from './rising-ground';
import { dividedOutline, withBridgesDry, withDivides, withMoreRoom } from './divided-land';
import { withClearing } from './grove-land';
import { FAR, NEAR, withHollow } from './hollow';
import { withArena } from './hollow-arena';
import { withHollowBeyond } from './hollow-beyond';
import { FURTHER, withHollowFurther } from './hollow-further';
import { withWiderHollow } from './hollow-wide';
import { withGlade } from './mantis-glade';
import { COUNTRIES_FIRST, withCountries } from './countries';
import { isLone } from './lone-worlds';
import { meadow } from './meadow';
import { valley, type WorldMap } from './map';
import { withApron, withClimb, withClimbPuzzles, withMountain } from './mountain';
import { withLayout, type Layout } from './redrawn-land';
import { FURTHER_OUT, REDRAWN } from './redrawn-map';
import { withShoreRocks } from './shore-rocks';
import { BY_THE_WATER } from './shore-rocks-map';
import { GAPS_FURTHER, withSolidRocks } from './solid-rocks';
import { TO_FURTHER_HOLLOW, trailTo, withTrail } from './trail';
import { CAMP_SITES, CAMPS_EVENLY, CAMPS_BEFORE, CAMPS_WITHOUT_FROZEN, CAMPS_WITHOUT_LATE, CAMPS_WITHOUT_PUZZLES, CAMPS_ON_PIT, CAMPS_BY_BRIDGE, CAMPS_BY_BURLWICK, CAMPS_HORN_ON_STAIRS, CAMPS_STRAIGHT, CAMPS_WITHOUT_STONES, FIRST_CAMPS, withCamps } from './camps-land';
import { withSolidAreas } from './solid-areas';
import { withTraderBeach } from './trader-beach';
import { withWholeBrook } from './whole-brook';
import { withRounderPonds } from './rounder-ponds';
import { withWholeHollow } from './whole-hollow';
import { withWholePonds } from './whole-ponds';
import { withWiderField } from './wider-field';
import { FURTHER_LEFT, withPondsMoved, withWaterfall } from './waterfall';
import { withIntroTrail } from './intro-land';
import { withMarket } from './market';
import { inTheWay, WIDE, WIDE_GAPS, withOpenings, withPlaces } from './wide-land';
import { CALM_DIRT, FURTHER_IN, HOLLOW_BY, NEAR_GLADE, TO_WIDE_HOLLOW, WIDE_DIRT, WIDE_GLADE, WIDE_PONDS } from './wide-map';
import { wider, withoutLake } from './wider-land';

const farHollow = () => withHollow(wider(withoutLake(withClearing(forest(20261225)), NEAR), 184), FAR);
const pathToHollow = () => withTrail(farHollow());
const biggerHollow = () => withHollowBeyond(wider(pathToHollow(), 224, 60_000, 16));
const biggerArena = () => withArena(biggerHollow());
const redrawn = () => withLayout(biggerArena(), REDRAWN);
/** The two ponds beside the start, the big one first. */
const BY_THE_START = [[53, 65.38], [49.1, 79.13]], WITHOUT_THEM = { ...REDRAWN, ponds: REDRAWN.ponds.filter(([first]) => !BY_THE_START.some(([x, z]) => first![0] === x && first![1] === z)) };
const withRocks = () => withShoreRocks(redrawn(), BY_THE_WATER);
const pondsMoved = (land = biggerArena()) => withWaterfall(withPondsMoved(withShoreRocks(withLayout(land, WITHOUT_THEM), BY_THE_WATER), withShoreRocks(withLayout(land, REDRAWN), BY_THE_WATER)), FURTHER_LEFT, 150_000);

/** The Hollow with three times the ground, where it was before. Nobody has been there. */
const widestHollow = (first: WorldMap) => withWiderHollow(wider(pondsMoved(first), 256, 170_000, 16));
/** The same forest without a Hollow, and wider again. Its ponds that lay in the Hollow are gone, and there are new ones further out. `wide` is for the wide land, where the Hollow lies elsewhere. */
const allGreen = (first: WorldMap, widest: WorldMap, wide = false, dry: (points: Layout['ponds'][number]) => boolean = () => false, dirt = WIDE_DIRT) => {
  const by = wide ? HOLLOW_BY : FURTHER, stones = wide ? TO_WIDE_HOLLOW : TO_FURTHER_HOLLOW;
  const covered = (x: number, z: number) => (!wide && first.wild!.hollow!(x, z) > 0.9) || widest.wild!.hollow!(x - by.x, z - by.z) > 0.3;
  const stays = (points: Layout['ponds'][number]) => points.filter(([x, z]) => covered(x, z)).length < points.length / 2;
  const ponds = [...WITHOUT_THEM.ponds.filter(stays), ...(wide ? [...FURTHER_OUT, ...WIDE_PONDS].filter(stays).filter(points => !inTheWay(points)) : FURTHER_OUT)].filter(points => !dry(points));
  const layout = { ...REDRAWN, ...(wide && { dirt }), ponds: [...ponds, ...REDRAWN.ponds.filter(p => !WITHOUT_THEM.ponds.includes(p))] };
  const upTo304 = wider(wider(withTrail(wider(withoutLake(withClearing(forest(20261225)), NEAR), 184), stones), 224, 60_000, 16), 304, 160_000, 16);
  const land = wide ? wider(upTo304, WIDE, 300_000, 16) : upTo304;
  const rocks = (kept: Layout) => withShoreRocks(withLayout(land, kept, stones), BY_THE_WATER);
  return withWaterfall(withPondsMoved(rocks({ ...layout, ponds }), rocks(layout)), FURTHER_LEFT, 150_000);
};

const furtherHollow = () => { const first = biggerHollow(), widest = widestHollow(first); return withHollowFurther(allGreen(first, widest), widest, trailTo(TO_FURTHER_HOLLOW)); };

/** About twice the ground, with everything further apart, and a trail to begin with. See wide-land.ts. */
const wide = (more = (land: WorldMap) => land, dry?: (points: Layout['ponds'][number]) => boolean, dirt = WIDE_DIRT, up = withMountain) => {
  const first = biggerHollow(), widest = widestHollow(first), land = withHollowFurther(allGreen(first, widest, true, dry, dirt), widest, trailTo(TO_WIDE_HOLLOW), HOLLOW_BY);
  return withPlaces(up(withSolidRocks(more(withGlade(withOpenings(land), WIDE_GLADE)), WIDE_GAPS)));
};

/** Whether a pond would run into the river that flows west, or nearly. */
const byTheRiver = (points: Layout['ponds'][number]) => points.some(([x, z]) => WESTWARD.course.some(p => Math.abs(p[0] - x) < 11 && Math.abs(p[1] - z) < 11));

const beforeCoast = (dirt = WIDE_DIRT, up = withMountain) => wide(land => withAreas(wider(land, LARGE, 600_000, 16), true, true, true, true, true), byTheRiver, dirt, up);
const riverWest = (dirt = WIDE_DIRT) => withCoast(beforeCoast(dirt), RIVER_WEST);
/** The same land with the Seamantis at another spot of her glade. The land under a save stays as it was, so saved worlds have her there too. */
const mantisAt = (spot: { x: number; z: number }, land: WorldMap): WorldMap => ({ ...land, mantis: { ...land.mantis!, ...spot } });
/** The same land with the start on a plateau of its own, more room behind it, and rivers, rocks and steps between the areas. */
const divided = (deeper = false, drawn = false, up = withMountain) => mantisAt(FURTHER_IN, withBridgesDry(withCoast(withDivides(withMoreRoom(withGlade(withIntroTrail(beforeCoast(CALM_DIRT, up)), NEAR_GLADE)), deeper, drawn), dividedOutline(RIVER_WEST, drawn, up === withClimb))));

/** The Whirls' area, south of where it was, because the mushroom cook moved in there and Becca wants no enemies near it. Only where they live changes, no ground, tree or rock. */
const whirlsFurther = (land: WorldMap): WorldMap => (land.places ? { ...land, places: { ...land.places, regions: land.places.regions.map(r => (r.id === 'spin' ? { ...r, x: 272, z: 334 } : r)) } } : land);
const dividedWhole = () => whirlsFurther(withWholePonds(withTraderBeach(withApron(withClimbPuzzles(withMarket(divided(true, true, withClimb), 'large'))))));
/** The land that homelands are laid on, for scripts/countries.ts too. */
export const beforeCountries = (): WorldMap => withRiverToSea(withCamps(withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))))), CAMP_SITES, true));

/** A saved world remembers its land by name, so never change what a name makes once people have been there. Add a new name. */
export const LANDS = {
  'valley-1': valley,
  'forest-1': () => forest(20261225),
  /** The same forest with the Mushroom Hollow south-east of the start. */
  'forest-2': () => withHollow(forest(20261225), NEAR),
  /** That forest with a clearing among dense trees, where the last fence garden lies. */
  'forest-3': () => withClearing(withHollow(forest(20261225), NEAR)),
  /** More forest to the south and east, with the Mushroom Hollow out there, a walk from the start and well inside the edges. People had built where it was before, so the lake that it hid there is gone. */
  'forest-4': farHollow,
  /** The same with a path from the start to the Hollow. */
  'forest-5': pathToHollow,
  /** A wider map, and a Hollow that reaches about twice as far, away from the start. Everything that was in it stays where it is. */
  'forest-6': biggerHollow,
  /** The same with more open ground for the Wartlock's fight, down the screen from its home. */
  'forest-7': biggerArena,
  /** The same places with water, dirt paths and openings as somebody drew them on a map. */
  'forest-8': redrawn,
  /** The same with rocks and boulders here and there along the water. */
  'forest-9': withRocks,
  /** The same with a waterfall at the pond by the start, and the stream and spring that feed it. */
  'forest-10': () => withWaterfall(withRocks()),
  /** The same with that pond, the little one beside it and the waterfall further left on the screen, so that the ruin has its old place back. */
  'forest-11': pondsMoved,
  /** The same, where rocks stop people as wide as they are drawn. */
  'forest-12': () => withSolidRocks(pondsMoved()),
  /** A wider map again, with more forest on every side of a Hollow that has three times the ground. It lies further from the start, with everything that was in it, and the Wartlock's home is deeper in it. */
  'forest-13': () => withSolidRocks(furtherHollow(), GAPS_FURTHER),
  /** The same with the mountain past its first corner, up the screen from the start, and a glade where the bridge to it begins. */
  'forest-14': () => withMountain(withSolidRocks(furtherHollow(), GAPS_FURTHER)),
  /** The same, where the Hollow's strange plants stand in little clusters. */
  'forest-15': () => withClusters(withMountain(withSolidRocks(furtherHollow(), GAPS_FURTHER))),
  /** The clusters are further apart, and nearly all have two or three plants. */
  'forest-16': () => withClusters(withMountain(withSolidRocks(furtherHollow(), GAPS_FURTHER)), LOOSE),
  /** Only for the world with gear: the same with the glade where the Seamantis hangs. */
  'gear-1': () => withGlade(withSolidRocks(furtherHollow(), GAPS_FURTHER)),
  /** The same with the mountain. */
  'gear-2': () => withMountain(withGlade(withSolidRocks(furtherHollow(), GAPS_FURTHER))),
  /** Only for the world `wide`: a guided start, twice the ground, and areas with a character of their own. */
  'wide-1': () => wide(),
  /** Nearly three times that ground again, with eight areas of the Meadow and the Hollow that look like nothing else. See areas-map.ts. */
  'wide-2': () => wide(land => withAreas(wider(land, LARGE, 600_000, 16))),
  /** The same, with roots, mushrooms and ruins that stop people everywhere. */
  'wide-3': () => wide(land => withAreas(wider(land, LARGE, 600_000, 16), true)),
  /** The same, where the Boulder Brook winds more, has great boulders, and is crossed on bridges and stepping stones. See brook.ts. */
  'wide-4': () => wide(land => withAreas(wider(land, LARGE, 600_000, 16), true, true)),
  /** The same as an island: it ends in the sea, with cliffs and three beaches, and the Hollow reaches its south-east shore. See coast.ts. */
  'wide-5': () => withCoast(wide(land => withAreas(wider(land, LARGE, 600_000, 16), true, true, true))),
  /** The same with an outline like that of a real island, with bays and headlands (`RAGGED` in coast.ts) instead of four straight sides. */
  'wide-6': () => withCoast(wide(land => withAreas(wider(land, LARGE, 600_000, 16), true, true, true)), RAGGED),
  /** The same, where the boulders of the brook have twelve shapes and many sizes. */
  'wide-7': () => withCoast(wide(land => withAreas(wider(land, LARGE, 600_000, 16), true, true, true, true)), RAGGED),
  /** The same, where the river of the Boulder Brook runs west into the sea, with high bridges over it, and no pond lies close to it. See `WESTWARD` in brook.ts. */
  'wide-8': riverWest,
  /** For worlds with the longer first trail: the same with a dirt path along the whole longer first trail. See intro-land.ts. */
  'intro-1': () => withIntroTrail(riverWest()),
  /** The same as `wide-8`, where the Seamantis hangs closer to the stone path, with the trees in between gone. */
  'wide-9': () => withGlade(riverWest(), NEAR_GLADE),
  /** And the same as `intro-1`. */
  'intro-2': () => withGlade(withIntroTrail(riverWest()), NEAR_GLADE),
  /** The same as `wide-9` without the two dirt paths that led away from the first trail. The forest grows where they were. */
  'wide-10': () => withGlade(riverWest(CALM_DIRT), NEAR_GLADE),
  /** And the same as `intro-2`. */
  'intro-3': () => withGlade(withIntroTrail(riverWest(CALM_DIRT)), NEAR_GLADE),
  /** The same with the ruined market in the sea beside the Giant Trees, shut in by cliffs with one door. See market.ts. */
  'intro-4': () => withMarket(withGlade(withIntroTrail(riverWest(CALM_DIRT)), NEAR_GLADE)),
  /** For the world `divided`: as Becca drew it up, with the start on a plateau behind a deep river. See divided-map.ts. */
  'divided-1': () => withMarket(divided()),
  /** The same with the Mushroom Hollow lower than the woods around it. */
  'divided-2': () => withMarket(divided(true)),
  /** The same with the ruined market on a larger, uneven plateau. */
  'divided-3': () => withMarket(divided(true), 'large'),
  /** The same with its coast and the deep river right where Becca drew them. */
  'divided-5': () => withMarket(divided(true, true), 'large'),
  /** The same with a much larger mountain, which people climb on foot, and an uneven coast where the start ends below it. */
  'divided-6': () => withApron(withClimbPuzzles(withMarket(divided(true, true, withClimb), 'large'))),
  /** The same with the trader's beach shut off by a cliff, with a gate that opens from the beach. See trader-beach.ts. */
  'divided-7': () => withTraderBeach(withApron(withClimbPuzzles(withMarket(divided(true, true, withClimb), 'large')))),
  /** The same with two ponds whole that ended in a straight line. See whole-ponds.ts. */
  'divided-8': () => dividedWhole(),
  /** The same with a field nearly twice as large on the start plateau, everything west of it further off, and a third bridge out of the start. See wider-field.ts. */
  'divided-9': () => withWiderField(dividedWhole()),
  /** The Giant Flowers are wide ones that lie low, with small groups between them. See blooms.ts. */
  'divided-10': () => withBlooms(withWiderField(dividedWhole())),
  /** The Mushroom Hollow without the spots of Meadow in the middle of it, and without a stub of an older path. See whole-hollow.ts. */
  'divided-11': () => withWholeHollow(withBlooms(withWiderField(dividedWhole()))),
  /** The same with three ponds round that ran out into points or had a straight side. See rounder-ponds.ts. */
  'divided-12': () => withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))),
  /** The same without the spot of Mushroom Hollow in the middle of the Boulder Brook. See whole-brook.ts. */
  'divided-13': () => withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole()))))),
  /** The same, where areas reach the shore and each other without narrow strips or pockets of another. See solid-areas.ts. */
  'divided-14': () => withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))))),
  /** The same with the Boulder Brook coming in from the sea, and three more bridges over it. See river-to-sea.ts. The number between is for another change. */
  'divided-16': () => withRiverToSea(withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole()))))))),
  /** `divided-9` with eleven enemy camps on land of their own, see camps-land.ts. Another name, because worlds from before never get it: the camps lie where people may have built (`goesOn` in server/move-land.ts). */
  'camped-2': () => withCamps(withWiderField(dividedWhole()), FIRST_CAMPS),
  /** The same with the wide Giant Flowers. */
  'camped-3': () => withCamps(withBlooms(withWiderField(dividedWhole())), FIRST_CAMPS),
  /** The same with fifteen camps. */
  'camped-4': () => withCamps(withBlooms(withWiderField(dividedWhole())), CAMPS_BEFORE),
  /** `divided-12` with fifteen camps, and the Watered Garden among the Giant Flowers, for people of its level. */
  'camped-5': () => withCamps(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))), CAMPS_WITHOUT_LATE),
  /** The same with the two camps that end at the hard bosses, Brightbeard and the Pandragon. */
  'camped-6': () => withCamps(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))), CAMPS_WITHOUT_FROZEN),
  /** The same with a camp on the mountain, the Frozen Five. */
  'camped-7': () => withCamps(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))), CAMPS_WITHOUT_PUZZLES),
  /** `divided-13` with the same camps: no spot of Mushroom Hollow in the Boulder Brook. */
  'camped-8': () => withCamps(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole()))))), CAMPS_WITHOUT_PUZZLES),
  /** The same with seven more, in front of the puzzles that teach weapons. */
  'camped-9': () => withCamps(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole()))))), CAMPS_WITHOUT_STONES),
  /** The same with Three Glowing Stones in the Glowing Deeps. */
  'camped-10': () => withCamps(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole()))))), CAMPS_ON_PIT),
  /** The same with that camp further east, away from the Covered Pit. */
  'camped-11': () => withCamps(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole()))))), CAMPS_BY_BRIDGE),
  /** The same with the Brass Band up the stairs, away from the bridge, and with rounder lakes around two camps. */
  'camped-12': () => withCamps(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole()))))), CAMPS_STRAIGHT),
  /** `divided-14` with the same camps in the same places, so that worlds on `camped-10` can move to it (`SAME_CAMPS` in server/move-land.ts). Its number leaves room for those of the branch `dev`. */
  'camped-20': () => withCamps(withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))))), CAMPS_ON_PIT),
  /** `divided-14` with the camps of `camped-12`, where they stand now. */
  'camped-21': () => withCamps(withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))))), CAMPS_STRAIGHT),
  /** The same with softer ways into the camps, and two great horns a little further from what stands beside them. */
  'camped-22': () => withCamps(withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))))), CAMPS_HORN_ON_STAIRS),
  /** The same with the great horn of the Frozen Five beside the stairs. */
  'camped-23': () => withCamps(withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))))), CAMPS_BY_BURLWICK),
  /** `camped-20` with the Boulder Brook coming in from the sea, see `divided-16`. */
  'camped-32': () => withRiverToSea(withCamps(withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))))), CAMPS_ON_PIT)),
  /** `camped-23` with the same river. */
  'camped-34': () => withRiverToSea(withCamps(withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))))), CAMPS_BY_BURLWICK)),
  /** The same with the Too-Quiet Camp further from Burlwick, and no boulder of any camp on a path. Worlds from `camped-10` on move to it (`SAME_CAMPS` in server/move-land.ts). */
  'camped-35': () => withRiverToSea(withCamps(withSolidAreas(withWholeBrook(withRounderPonds(withWholeHollow(withBlooms(withWiderField(dividedWhole())))))), CAMPS_EVENLY, true)),
  /** A small meadow for testing one thing at a time, see docs/guide/test-links.md. */
  'meadow-1': () => meadow(true),
  /** The same with two trees and two bushes, for /?test=wet-grove. */
  'grove-1': () => meadow(true, true),
  /** The same with a few trees and a pond, for ?test=craft. */
  'yard-1': craftYard,
  'rising-1': risingGround,
  /** The same with the camps in homelands, one for each people, see countries.ts. The numbers between are for other changes. */
  'camped-40': () => withCountries(beforeCountries(), COUNTRIES_FIRST),
  /** The same, and nobody's home is inside a ruin or behind something large. */
  'camped-41': () => withCountries(beforeCountries()),
  /** Islands with one enemy camp each, for ?test=camps. */
  'isles-1': islesLand,
} as const satisfies Record<string, () => WorldMap>;
export type LandName = keyof typeof LANDS;
export const isLandName = (value: unknown): value is LandName => typeof value === 'string' && Object.hasOwn(LANDS, value);

/** The land a new world starts with. Each world has a save of its own, kept under this name, so never rename one. */
export const WORLDS = { main: 'valley-1', forest: 'forest-1', prototype: 'forest-16', hollow: 'forest-13', gear: 'gear-2', wide: 'intro-4', intro: 'intro-4', divided: 'camped-41', meadow: 'meadow-1', grove: 'grove-1', yard: 'yard-1', rising: 'rising-1', isles: 'isles-1', camped: 'camped-41' } as const satisfies Record<string, LandName>;
/** The lands before those that saves may still stand on. The build makes them ahead too, because a move needs the old land and the new one, and making one of them during the move once took longer than the hosting allows. */
export const MOVING_FROM: readonly LandName[] = ['wide-7', 'wide-10', 'intro-3', 'divided-1', 'divided-2', 'divided-3', 'divided-5', 'divided-6', 'divided-7', 'divided-8', 'divided-9', 'divided-10', 'divided-11', 'divided-12', 'divided-13', 'divided-14', 'camped-2', 'camped-3', 'camped-4', 'camped-5', 'camped-6', 'camped-7', 'camped-8', 'camped-9', 'camped-10', 'camped-11', 'camped-12', 'camped-20', 'camped-21', 'camped-22', 'camped-23', 'camped-32', 'camped-34', 'camped-35', 'camped-40'];
/** Where worlds stay that began before the newest land, which only new worlds get (`goesOn` in server/move-land.ts). */
export const STAYED: LandName = 'divided-16';
export type WorldName = keyof typeof WORLDS;
/** The world everyone plays in, at the plain address: the new map, with the start on a plateau. The one before it, `wide`, keeps its save at ?world=wide. The smaller one that was here before keeps its save at ?world=prototype. The live game on `main` opens the bigger one too since 27 December 2026, see docs/guide/live-game.md. `main` is the first valley: its save is kept, but nobody lands there. `forest` is for tuning the look. `intro` is the same with a save of its own: the first 15 minutes were tried there before they came to `wide`. `meadow` is only for test links (?test) and never on a server. */
export const HOME = 'divided' satisfies WorldName;
/** Worlds with the game's features: bags, Use, crafting and so on. `testing` adds the tools that hand out any item. `gear` is the switch for Alpha 1.0: roles through gear, the patchwork board, levels. Everything new asks for it, as `adventure.gear` or `game.gear`, so the other worlds stay as they are. `intro` is the longer first trail, see INTRO_STEPS in features/guide-steps.ts. */
/** Never in the alpha, whatever its page asks for. */
const testing = !ALPHA;
export const ADVENTURES: { readonly [W in WorldName]?: { testing: boolean; gear?: true; intro?: true } } = { prototype: { testing }, hollow: { testing }, gear: { testing, gear: true }, wide: { testing, gear: true, intro: true }, intro: { testing, gear: true, intro: true }, divided: { testing, gear: true, intro: true }, meadow: { testing, gear: true }, grove: { testing, gear: true }, yard: { testing, gear: true }, rising: { testing, gear: true }, isles: { testing, gear: true }, camped: { testing, gear: true, intro: true } };
export const isWorldName = (value: unknown): value is WorldName => typeof value === 'string' && Object.hasOwn(WORLDS, value);
/** The same for a world that people can join. The meadow and the yard run in one page only. */
export const isSharedWorld = (value: unknown): value is WorldName => isWorldName(value) && !isLone(value);

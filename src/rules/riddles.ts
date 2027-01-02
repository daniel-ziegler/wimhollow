// What the old spirit on its stump knows about where things are found: for each thing, a mild riddle about every area that has it. features/riddles.ts trades them.
// Only the divided land has it. Each line has to fit what really lies there: ROCKS, DEEP and EARLY_SILVER in features/mining-spots.ts, AMOUNTS in features/area-mix.ts, GLOWCAPS in plenty.ts and CLIMB_AREAS in climb.ts. tests/weapon-maps.test.ts compares them with the land.
import { climbAt, type ClimbId } from './climb';
import type { AreaId } from './areas-map';
import { hardGround } from './hard-places';
import type { ItemId, Items } from './items';
import type { Land } from './land';

/** Every area that a riddle can be about. start: the plateau where people begin. */
export type RiddlePlace = 'start' | 'woods' | 'hollow' | AreaId | ClimbId;
export function riddlePlaceAt(land: Pick<Land, 'map'>, x: number, z: number): RiddlePlace { return climbAt(land.map, x, z) ?? (hardGround(land, x, z) as RiddlePlace | null) ?? 'start'; }

/** For all the riddles about one thing, also those about areas that people only visit later. */
export const RIDDLE_PRICE = { glow_gem: 2 } as const satisfies Items;

export interface Knowledge { /** How people get it. */ readonly how: 'mine' | 'pick'; readonly riddles: { readonly [P in RiddlePlace]?: string }; /** He adds this to all of them. */ readonly also?: string }
const ONLY_SEED = 'The wild ones only give you a seed, mind. The rest you grow yourself.';
/** In the order of the list. Nothing here names an area, and nobody reads a riddle about one they haven't been to. */
export const RIDDLES = {
  amber: { how: 'mine', riddles: {
    giants: 'Find the trees so big that nobody has seen their tops. Look on the ground, not up, silly.',
    woods: 'Cross a bridge away from where you first woke up. It hides among plain green trees, and some of it near the bees.',
    hollow: 'Where the trees turn purple, something golden sits between them. Even you can’t miss it.',
    start: 'You ran right past it, on the same high ground where you woke up. Look far away from your waterfall.',
  } },
  dawnsilver: { how: 'mine', riddles: {
    birches: 'White trunks, purple flowers. Yes, right here, under my nose. There isn’t much, so don’t get greedy.',
    hollow: 'Where the trees turn purple, don’t stop at the first ones. Keep going until it gets narrow, then look around.',
    caps: 'Walk where the mushrooms are your roof. A few shine right where you come in.',
    puffs: 'Big, soft, round things, everywhere. What you want is hard and shiny, and sits at their edge.',
    foot: 'Most of it begins where the mountain begins. One bridge up, and use your eyes.',
    larch: 'On the mountain, the trees in one place turned gold and stayed that way. Silver under gold. Ha.',
    bridges: 'Old stone bridges, and a long way down. Look at the rocks, not at the drop.',
    springs: 'The water up there is hot enough for tea. Something shiny sits beside the steam.',
    firs: 'Follow the snow to the dark, pointy trees. The shiny rocks wear white hats there.',
    lake: 'There’s a water so cold that it forgot how to move. Search around it.',
    crystal: 'Where the mountain cracked open and sparkles inside. No place up there has more of it.',
    peaks: 'Climb until there is nothing left to climb. Then stop puffing and start digging.',
  } },
  rose_quartz: { how: 'mine', riddles: {
    shelves: 'Someone cut down giants long ago and left the stumps. Something pink sits between them.',
    puffs: 'Big, soft, round things, everywhere. The hard pink ones are what you want.',
    caps: 'Walk where the mushrooms are your roof, and then walk further. The pink rocks like the shade.',
    flowers: 'Flowers as tall as trees, and the pink thing you want isn’t one of them. Look where it gets rocky.',
  } },
  nightglass: { how: 'mine', riddles: {
    glow: 'Black as night, so where would it be? Where night never leaves and the pools shine by themselves.',
  } },
  starberry: { how: 'pick', riddles: {
    start: 'On the same high ground where you woke up, but not right beside you. Look along the paths, sleepyhead.',
    woods: 'Over any bridge from where you began, then stay near the path. They like plain green woods.',
  } },
  dewberry: { how: 'pick', riddles: {
    start: 'Start where you started. They grow beside the paths there.',
    woods: 'Plain woods, plain paths, plain berries. Just past the bridges from where you woke up.',
    brook: 'They like wet feet. Look where you can hop across the water from stone to stone.',
  } },
  cloudberry: { how: 'pick', riddles: {
    foot: 'They only like mountain air. The first meadows up there will do.',
    larch: 'Gold leaves above, gold berries below. You’ll need to go up the mountain for that.',
    bridges: 'A few cling on where the old bridges cross the deep. I wouldn’t pick them for you.',
    springs: 'Warm water, warm roots. Most of them grow where the mountain steams.',
    firs: 'A few even grow in the snow, under the pointy trees. Tough little things.',
  } },
  bilberry: { how: 'pick', also: ONLY_SEED, riddles: {
    puffs: 'Small and round, among things that are huge and round. Try not to mix them up.',
    hollow: 'A few grow where the green woods turn purple. Stay close to the path.',
  } },
  heartbeet: { how: 'pick', also: ONLY_SEED, riddles: {
    shelves: 'A heart in the ground, where the hearts of great trees were cut out. Only the stumps are left.',
  } },
  unicorn_carrot: { how: 'pick', riddles: {
    birches: 'Look around you. White above, purple below, and a horn stuck in the ground.',
    woods: 'A few poke out past the bridges, in the plain green woods. Watch the edge of the path.',
    start: 'Some never left home. Neither did you, for a while.',
  } },
  acorn_squash: { how: 'pick', riddles: {
    giants: 'Big trees drop big acorns. These ones just never climbed up. Go where the trunks are as wide as a house.',
  } },
  bellsquash: { how: 'pick', riddles: {
    flowers: 'Go where the flowers look down on you. Not all the bells there are flowers.',
  } },
  golden_acorn: { how: 'pick', riddles: {
    giants: 'Which tree drops a golden acorn? The kind that three of you couldn’t hug.',
    hollow: 'The purple trees drop one now and then. Look around the first ones you meet.',
    caps: 'Some rolled in under the great big mushrooms. Don’t ask me how.',
    woods: 'A single one lies in the plain woods past the bridges. You’ll need luck, or a clever crow.',
  } },
  glowcap: { how: 'pick', riddles: {
    hollow: 'One here, one there, and they light the way as soon as the trees turn purple.',
    glow: 'Where it is darkest, look for the little lamps. No place has more of them.',
  } },
  moon_moss: { how: 'pick', riddles: {
    shelves: 'Moss loves old dead wood. So find the oldest, deadest, widest wood there is.',
    hollow: 'A bit of moonlight sticks to the ground where the woods first turn purple.',
    caps: 'There’s a patch or two where mushrooms grow taller than trees. Hardly worth the walk.',
  } },
  edelweiss: { how: 'pick', riddles: {
    foot: 'A little white star. The first mountain meadows have plenty, so start there.',
    larch: 'A few white stars under the golden trees. Not many.',
    bridges: 'Look beside the old bridges. It likes a view.',
    springs: 'White stars in the steam. They like it warmer than they admit.',
    lake: 'All around the water that doesn’t move. Mind your toes.',
    crystal: 'A few grow where the rocks sparkle. Don’t pick the wrong shiny thing.',
    peaks: 'The proudest ones grow at the very top, where the air is thin and so am I.',
  } },
} as const satisfies { readonly [I in ItemId]?: Knowledge };
export type RiddleId = keyof typeof RIDDLES;
export const RIDDLE_IDS = Object.keys(RIDDLES) as RiddleId[];
export const isRiddleId = (value: unknown): value is RiddleId => typeof value === 'string' && Object.hasOwn(RIDDLES, value);
export const knowledgeOf = (id: RiddleId): Knowledge => RIDDLES[id];
export const placesOf = (id: RiddleId): RiddlePlace[] => Object.keys(RIDDLES[id].riddles) as RiddlePlace[];

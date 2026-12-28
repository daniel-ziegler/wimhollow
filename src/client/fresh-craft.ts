// What the line at the top offers on the page for gathering and crafting (/?test=craft), like fresh.ts for combat: what changed, and what to have in the bag to try it.
// Each line is a link too: /?test=chest opens the page with it chosen. Add a line here instead of making a page of your own (docs/guide/test-links.md).

/** Which recipes people know: those of the start, with the first tools, with the first bosses beaten, or all of them. */
export type Stage = 0 | 1 | 2 | 3;
export interface FreshCraft {
  /** Also the id for answers and comments about it (docs/notes.md). */
  id: string; name: string;
  /** What to do and to look at, in a sentence or two. */
  line: string;
  /** For the button beside the title: what this is, what is different from before, and what feedback would help. A few sentences, for someone who hasn't followed the work. */
  about?: string;
  /** What is in the bag, as `bag=` writes it in the address. */
  bag: string;
  /** These enemies come with its link, as `foes=` writes it in the address. */
  foes?: string;
  /** All recipes without this. */
  stage?: Stage;
  /** This recipe is chosen. */
  recipe?: string;
  /** Raise it by one when the feel really changed, and it is asked about again. A small improvement needs nothing: it is found by itself (scripts/merged.ts). */
  round?: number;
  /** How far its own tests are. Without it nothing is said. */
  tests?: 'running' | 'done';
  /** Who made it, if that isn't whoever merged this line. */
  by?: string;
  /** What was said about it, if it was answered somewhere else than in the game. */
  said?: string;
  /** Not offered any more, because it was answered or was never new. Its link goes on working. */
  old?: true;
}
const TOOLS = 'axe_silver,pick_silver,pail,deeper_backpack';
/** What people begin with, if no line says otherwise. */
export const FIRST_BAG = `${TOOLS},dewberry_seed*3,bellsquash_seed*3,moonmorel_seed*3,cloudberry_seed*3,gem_seed*3,branch*10,stone*10`;
/** The newest first. */
export const FRESH_CRAFT: readonly FreshCraft[] = [
  { id: 'honey', name: 'Cooking: honey from the Grumblehive, and a bee', line: 'Beat the Grumblehive first, which drops honey. Then take the Honey-Glazed Carrots in hand and click to eat them, plant a few seeds in the empty plot by the pond, and stay close: your bee flies over and helps them grow. Cook more in the pan from honey and two unicorn carrots.', about: 'The first ingredient that an enemy drops, and a dish that helps whoever farms. The first Grumblehive always drops honey, later ones about one time in four. The bee helps each planter once a day in the game. Useful to hear: is it worth a fight, do you notice the bee, and would you like more dishes like this one?', foes: 'hive', bag: `${TOOLS},thorn_sword,leather_boots,shining_honey_carrots*2,grumble_honey*2,unicorn_carrot*6,dewberry_seed*4,bellsquash_seed*4`, tests: 'done' },
  { id: 'dishes', name: 'Cooking: 20 new dishes, and every plant can be cooked', line: 'Take three plants to the cooking station. Three of the same always make a dish, and so do many mixes. Recipe book at the station shows the ones to begin with, also for the pan and the oven. Choose how far the station has grown under Cooking.', about: 'Until now the pot took only six plants, and hardly anything was made in the pan. Now each of the 16 plants has at least one dish. Useful to hear: do you find something to cook with what you have, and is it clear where it is made?', bag: `${TOOLS},starberry*12,dewberry*12,cloudberry*12,bellsquash*12,moonmorel*12,glowcap*12,unicorn_carrot*12,acorn_squash*12,elderberry*12,lantern_gourd*12,bilberry*12,button_squash*12,moon_truffle*12,heartbeet*12,buckwheat*12,edelweiss*12`, by: 'Esiou1' },
  { id: 'star-pie', name: 'Cooking: the Shooting Star Pie', line: 'Bake it in the oven of the station: dewberry, cloudberry and a Starlit Fruit. One is in your bag already, so take it in hand and press E. Three little stars circle you, and each shoots at an enemy that fights nearby. Its own link brings a few imps along.', foes: 'imp*3', bag: `${TOOLS},shining_shooting_star_pie,starlit_fruit*2,dewberry*4,cloudberry*4`, tests: 'done', by: 'Esiou1' },
  { id: 'spices', name: 'Cooking: 16 spices, each with a small trick', line: 'Choose three plants at the cooking station, and then a fourth as the spice. Point at one to see what it does. Eat the dish, and the trick works until its ring runs out. For the ones that help in a fight, press Call an enemy under Cooking.', bag: `${TOOLS},thorn_sword,leather_boots,starberry*12,dewberry*12,cloudberry*6,bellsquash*6,moonmorel*6,glowcap*12,unicorn_carrot*6,acorn_squash*6,elderberry*6,lantern_gourd*6,bilberry*6,button_squash*6,moon_truffle*6,heartbeet*6,buckwheat*6,edelweiss*6`, by: 'Esiou1' },
  { id: 'trinkets', name: 'Farming: better planters and trinkets', line: 'Four finished planters stand ripe by the pond, one with a starlit fruit and one with a golden plant. Pick them, and press “Everything grows back now” for more. Then put a frame on a planter of your own, two on the plot, add an arch, and hang trinkets from the corners. An Heirloom Seed goes beside a plant that is growing.', about: 'Planters can be made better step by step and decorated, so that a garden becomes your own. Useful to hear: is it clear what each piece does, and which ones do you want to have?', bag: `${TOOLS},forest_frame*2,forest_arch*2,hollow_frame*2,hollow_arch*2,mountain_frame*2,mountain_arch*2,sun_catcher,moonlight,butterfly,falling_star,tortoise,scarecrow,giant_melon,heirloom_seed*2,edelweiss_seed*3,starberry_seed*3,dewberry_seed*3,planter*2`, recipe: 'sun_catcher', tests: 'done', by: 'Esiou1' },
  { id: 'shade', round: 1, name: 'Growing mushrooms: the shade cover', line: 'Take the Shade Cover in hand and put it over a square of the empty plot by the pond, then plant a spore there with E. Under it only mushrooms and truffles grow, day and night. Without it they grow only at night. It is a flat cloth now, with shade on what grows below. Hold Q beside it to take it off again.', bag: `${TOOLS},shade_cover*2,moonmorel_seed*3,glowcap_seed*3,rose_truffle_seed*3,moon_truffle_seed*3,dewberry_seed*3`, recipe: 'shade_cover', tests: 'done', by: 'Esiou1' },
  { id: 'cook-level', name: 'Cooking: your own cooking level', line: 'Open your bag: both of your levels are at the top, and pointing at Cooking tells more. Cook something at the station, which shows your level too. A dish that you make for the first time teaches you the most, and with a higher level more dishes come out boosted. Choose any level under Cooking.', about: 'Each person has a cooking level of their own. It goes up as you cook, most of all with dishes you haven’t made before, and a higher level makes a boosted dish more likely. Useful to hear: do you notice the level going up, and does a boosted dish feel like a reward?', bag: `${TOOLS},starberry*12,dewberry*9,cloudberry*9,bellsquash*9,moonmorel*9,glowcap*9`, by: 'Esiou1' },
  { id: 'recipe-book', name: 'Cooking: a recipe book, and a Cooking page in your bag', line: 'Cook once at the station, then open your bag and choose Cooking. In a mix, the plant you use twice now gives a stronger buff, and eating the same food again fills its time up.', about: 'The book and the page in the bag are where you look up which dish does what. Useful to hear: do you find the dish you want, and is it clear what it will do for you?', bag: `${TOOLS},dewberry*9,glowcap*9,bellsquash*6,starberry*6,moonmorel*6`, by: 'Esiou1' },
  { id: 'sickle', name: 'Harvesting: the sickle helps in the garden', line: 'Pick the ripe plants by the pond with E. With a sickle in your bag you cut them: there is more to harvest, an extra seed now and then, and some plants stay and grow on. Press “Everything grows back now” to cut again.', about: 'A sickle makes the garden give more, so it is worth carrying even if you fight with something else. Useful to hear: do you notice the difference to picking by hand?', bag: `${TOOLS},harvest_sickle,whet_silver,bellsquash_seed*3,moonmorel_seed*3,dewberry_seed*3`, tests: 'done', by: 'Esiou1' },
  { id: 'seed-wheel', name: 'Planting: choose the seed from a wheel', line: 'Go to the empty plot by the pond and press E, or tap it. Point at a plant and click. The next time your last choice is chosen already, so E and E again plants more of it.', about: 'With many seeds in the bag, planting needs a choice. The wheel asks once and remembers it. Useful to hear: is planting a whole plot quick enough?', bag: `${TOOLS},dewberry_seed*4,bellsquash_seed*4,moonmorel_seed*4,starberry_seed*4,elderberry_seed*2,unicorn_carrot_seed*4,heartbeet_seed*4`, tests: 'done', by: 'Esiou1' },
  { id: 'buffs', name: 'Food: every plant has a buff of its own', line: 'Take a plant in hand and press E, or click, to eat it. Its sign by your health runs out with the ring around it. Three foods work at once, however many buffs each has, and a fourth takes the place of the one that ends first.', about: 'Every plant does something for you when you eat it, and cooking makes it stronger. This is the base for all dishes. Useful to hear: is it clear what each food does and how long it lasts, and are three at once the right number?', bag: 'bellsquash*3,unicorn_carrot*3,acorn_squash*3,elderberry*3,button_squash*3,moon_truffle*3,lantern_gourd*3,glowcap*3,dewberry*3,moonmorel*3,bilberry*3,heartbeet*3,buckwheat*3,cloudberry*3,edelweiss*3,starberry*3,roasted_squash,lantern_soup*2,stuffed_squash*2,meadow_tart*2,three_berry_pie*2,deeper_backpack', by: 'Esiou1' },
  { id: 'stumps', name: 'Clearing tree stumps', line: 'Cut down a tree, wait a moment, then hit its stump three times. It is gone for good, and the tree never grows back.', bag: 'axe_silver,deeper_backpack', tests: 'done' },
  { id: 'craft-quiver', name: 'Wooden Quiver', line: 'Craft it at the workbench from birch wood and reeds. Every bow needs one now, and the recipe comes with the Wooden Bow’s.', bag: 'willow_bow,birch_wood*2,reed*3', recipe: 'wooden_quiver', tests: 'done' },
  { id: 'craft-birch-bow', name: 'Birch Bow: new recipe without silver', line: 'Craft it at the workbench: birch wood, Oompaw horn, birch sap and owl feathers, and no silver.', bag: 'willow_bow,redwood*6,horn_chip*2,red_resin*2,owl_feather*2', recipe: 'ramhorn_bow', tests: 'done' },
  { id: 'dishes', round: 2, name: 'Cooking: one station with a pot, pan, board and oven', line: 'Pick three things at the cooking station, and add a spice if you like. What goes into each dish is under Cooking.', about: 'One station for all cooking: three things and maybe a spice make a dish. Useful to hear: is it clear what you can make from what you have, and is it fun to try mixes?', bag: `${TOOLS},starberry*12,dewberry*9,cloudberry*9,bellsquash*9,moonmorel*9,glowcap*9`, by: 'Esiou1' },
  { id: 'new-crops', name: 'Farming: new crops, ripe by the pond', line: 'They stand ripe beside the pond. Harvest them, plant them, and press “Everything grows back now” to see them again.', bag: `${TOOLS},dewberry_seed*3,bellsquash_seed*3,moonmorel_seed*3,cloudberry_seed*3`, by: 'Esiou1' },
  { id: 'chopping', name: 'Cutting wood: click when the light is on gold', line: 'Walk to a tree and click when the light is on the gold. Green, purple and white trees feel different.', bag: 'axe_silver,deeper_backpack' },
  { id: 'recipes', name: 'Workbench: recipes under headings', line: 'Open the workbench. The recipes stand under headings, and “New!” is on top.', bag: `${TOOLS},branch*20,stone*20,thistle_tuft*8,reed*10,glow_gem*8,glowcap*5,amber*4,birch_wood*8,bark_curl*2,soft_fur*2,beeswax*3,thorn_sword,dawnsilver*6,moonstone` },
  { id: 'recipes-few', name: 'Workbench: how it looks early in the game', line: 'The same workbench with only a few recipes, as at the start of the game.', bag: 'branch*9,stone*4,thistle_tuft*3,reed*2,glow_gem*3', stage: 0 },
  { id: 'chest', name: 'Storage chest: open one, or place your own', line: 'Open the chest beside the workbench, or craft one and place it.', bag: 'branch*28,stone*9,glowcap*6,thistle_tuft*3,reed*4,glow_gem*2,gem_seed*2', recipe: 'storage_chest' },
  { id: 'slot', name: 'Where new things go', line: 'Craft something, or pick something up, and look at the slots at the bottom.', bag: 'branch*60,stone*20,glowcap*3,thistle_tuft*4,glow_gem*2,builders_wand', old: true },
  { id: 'mining', name: 'Mining', line: 'Hold left click at a rock, and let go at the right moment.', bag: 'pick_silver,deeper_backpack', old: true },
];

let puts: ((entry: FreshCraft) => void) | null = null;
/** For the page itself: how it fills the bag for an entry. */
export const onTryCraft = (put: (entry: FreshCraft) => void) => { puts = put; };
/** Fills the bag for an entry and says what to do. */
export function tryCraft(id: string) { const entry = FRESH_CRAFT.find(f => f.id === id); if (entry) puts?.(entry); }

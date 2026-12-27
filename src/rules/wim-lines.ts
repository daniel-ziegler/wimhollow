// Everything Wim says, in the order that players meet it. The page at /wim shows this list, and whoever has the family code can write other words there (docs/guide/puzzles.md).
// Those are kept apart from every world (server/wim-save.ts), and each browser puts them in place of the words here (client/wim-lines.ts). The rules only know the words here.

/** Where the page keeps what people wrote. */
export const WIM_PATH = '/api/wim';
export type WimWorld = 'intro' | 'wide' | 'small';
interface Line {
  /** The heading it is under on the page. */
  part: string;
  /** When Wim says it, for people who don't read code. */
  when: string;
  in: readonly WimWorld[];
  text: string;
  /** What the game fills in where the text has the name in braces, with an example. */
  fills?: { readonly [name: string]: string };
  /** Each row of the text is said by itself, one after the other. */
  rows?: true;
}

const INTRO = ['intro'] as const, WIDE = ['wide'] as const, GEAR = ['intro', 'wide'] as const, SMALL = ['small'] as const, ALL = ['intro', 'wide', 'small'] as const;
const OPENS = 'The opening', TRAIL = 'The first trail, when you talk to him', ALONG = 'If you do things in another order', ANY = 'At any time', AFTER = 'After the first trail', MAIN = 'Only in the main world', OLD = 'Only in the old, small world', HOW = 'How to find things';
const GOAL = { goal: 'solve the fence puzzle' }, THING = { thing: 'Thistle Sword' };
const step = (when: string, text: string) => ({ part: TRAIL, when, in: INTRO, text }) as const;
const how = (thing: string, text: string, where: readonly WimWorld[] = GEAR) => ({ part: HOW, when: `Under the list of what you still need: ${thing}`, in: where, text }) as const;

/** The ids are saved, so never rename one. One whose words are gone from the game can go. */
export const WIM_LINES = {
  'open.intro': { part: OPENS, when: 'In the dark, before you pick your look', in: INTRO, rows: true, text: '…is someone there?\nOh! It’s been so long since there was another sentient spirit in this Hollow.\nFour old lights kept it awake. They went out, one after the other, and it fell asleep.\nI can’t wake them alone. Come closer. Let me see you.' },
  'wake.intro': { part: OPENS, when: 'After you pick your look, as you wake up', in: INTRO, rows: true, text: 'There you are.' },

  'step.gather': step('First of all: pick up branches and stones', 'I’m stuck in a lantern. Only this spark got out. Pick up some branches and stones. I would, but I have no hands.'),
  'step.puzzle': step('You have branches and stones, and the first puzzle is next', 'Fine, I’ll show you around. There’s a puzzle down this path.'),
  'step.lantern': step('You solved the first puzzle, and Wim’s lantern is next', 'Huh, you solved it! My lantern is getting warm. This way, to the old ruins!'),
  woke: { part: TRAIL, when: 'You lit the lantern. Said right before the next line, and only once', in: INTRO, text: 'You woke me!' },
  'step.bench': step('Wim is out of the lantern: put down the workbench', 'Not that I was waiting. Put this old workbench down, right here.'),
  'step.axe': step('The workbench stands: make an axe', 'A camp! Not bad, I guess. Now make that axe.'),
  'step.wood': step('You have an axe: cut a tree', 'Try it on a tree! Strike when the light is on the gold part.'),
  'step.tablet': step('You cut a tree: read the tablet in the ruins', 'Nice swing, I suppose. Now go and read the old tablet.'),
  'step.pick': step('You read the tablet: make a pickaxe', 'A feast? Huh. I don’t remember that. Nice stonework, though. Let’s make a pickaxe like theirs.'),
  'step.rock': step('You have a pickaxe: break the big rock', 'I know a big grey rock. Old rocks hide good things!'),
  'step.garden2': step('You broke the rock: the second puzzle', 'Up this path! The next puzzle is harder. Don’t say I didn’t warn you.'),
  'step.planter': step('You solved the second puzzle: make a planter', 'So that’s how they grew things! Make us a planter.'),
  'step.seed': step('The planter stands: plant the gem seed', 'I kept this gem seed for ages. Put it in your planter.'),
  'step.wand': step('The seed is planted: make the builder’s wand', 'It’s growing already! Now make a wand that builds. Take these thistles, I don’t need them.'),
  'step.build': step('You have the wand: build two walls', 'Now try it! Two pieces of wall beside your planter. Imps love a snack.'),
  'step.chest': step('The walls stand: make a storage chest', 'That will hold. Probably. Now make a storage chest at the workbench.'),
  'step.garden3': step('The chest stands: the third puzzle', 'I love our camp! I mean, it’s fine. One more puzzle, just along the path.'),
  'step.sword': step('You solved the third puzzle: make a sword', 'A Golden Thimble! It wakes the Seamantis. Make a sword first. She won’t be nice.'),
  'step.imps': step('You have a sword: fight the first imps', 'Look at you! Now the imps, down the stone path. Hit them right after they jump.'),
  'step.boots': step('You beat the imps: make boots', 'Well fought! I wasn’t worried. Now make those boots.'),
  'step.mantis': step('You have boots: fight the Seamantis', 'The next light hangs in her silk. When the ground turns red, dash!'),
  'step.sew': step('You beat the Seamantis: sew the first patch', 'Her light is awake! Now open Patchwork in your bag.'),
  'step.done': step('The patch is sewn, and the first trail is over', 'Two lights shine, and two still sleep. The Crusty One has the next, in the Mushroom Hollow. I’ll come along. Somebody has to.'),

  early: { part: ALONG, when: 'You lit the lantern before the first puzzle. Said right after “You woke me!”', in: INTRO, text: 'So soon! Now try the puzzle with the red flag.' },
  ahead: { part: ALONG, when: 'You solved a later puzzle first. The next line comes right after it', in: INTRO, text: 'You solved that one already!' },
  next: { part: ALONG, when: 'Right after that: what comes next', in: INTRO, text: 'Now {goal}.', fills: GOAL },
  'mantis.near': { part: ALONG, when: 'You come near the Seamantis too early', in: INTRO, text: 'Shh! The Seamantis sleeps there, and we’re not ready.' },
  'mantis.close': { part: ALONG, when: 'You go right up to her too early', in: INTRO, text: 'She won’t wake for us yet.' },
  first: { part: ALONG, when: 'Right after either of those two', in: INTRO, text: 'First: {goal}.', fills: GOAL },

  revive: { part: ANY, when: 'You lost your last heart, and Wim brings you back', in: ALL, text: 'There you are… Be more careful next time. I can’t lose you too.' },
  chest: { part: ANY, when: 'You put your first things into a storage chest', in: ALL, text: 'Oh, careful! A full chest doesn’t stay a secret for long.' },
  'make.gather': { part: ANY, when: 'You ask Wim, and still need things to make something. Pictures of them show below', in: ALL, text: 'Gather this for the {thing}:', fills: THING },
  'make.bench': { part: ANY, when: 'You ask Wim, and have everything to make it at a workbench', in: ALL, text: 'You have all you need! Go to a workbench and craft the {thing}.', fills: THING },
  'make.hand': { part: ANY, when: 'You ask Wim, and have everything to make it without a workbench', in: GEAR, text: 'You have all you need! Open your bag and click the {thing} under Recipes to craft it.', fills: THING },
  putBench: { part: ANY, when: 'You ask Wim with a workbench in your bag', in: ALL, text: 'Put your workbench down somewhere nice.' },

  roles: { part: AFTER, when: 'You beat the Seamantis. What you need for the shield comes right after it', in: INTRO, text: 'Two lights still sleep! An Acorn Shield protects the others, and a Bloom Staff heals them.' },
  puzzle1: { part: AFTER, when: 'The first puzzle isn’t solved yet', in: GEAR, text: 'There’s an old puzzle at the end of the dirt path. Solve it.' },
  puzzles: { part: AFTER, when: 'Some fence puzzles aren’t solved yet', in: GEAR, text: 'There’s another puzzle, further into the forest. Solve that one, too.' },
  thimble: { part: AFTER, when: 'You have the Golden Thimble', in: GEAR, text: 'Your Golden Thimble wakes the Seamantis. She hangs beside the stone path, on the way to the Mushroom Hollow.' },
  needle: { part: AFTER, when: 'You have the Needle and a patch', in: GEAR, text: 'You have a Needle! Open Patchwork in your bag, and put a patch in a pocket.' },
  stones: { part: AFTER, when: 'The puzzle of stacked stones comes next', in: GEAR, text: 'The Crusty One sleeps in the Mushroom Hollow, down the stone path. We have to beat it. First, solve the stacked stones there.' },
  coal: { part: AFTER, when: 'You can wake the Crusty One', in: GEAR, text: 'Your Waking Coal wakes the Crusty One, in the Mushroom Hollow. Get better gear first. I’m not carrying you home!' },
  mountain: { part: AFTER, when: 'You beat the Crusty One', in: GEAR, text: 'You beat the Wartlock! Follow the new dirt path to the mountain, and solve the puzzle there.' },
  bell: { part: AFTER, when: 'You have the Sky Bell', in: GEAR, text: 'Your Sky Bell wakes the Bellwether. It sleeps up on the mountain.' },
  beatAll: { part: AFTER, when: 'You beat every boss, and puzzles are left', in: GEAR, text: 'You beat them all! But there are still puzzles that nobody has solved.' },
  allDone: { part: AFTER, when: 'Every boss is beaten and every puzzle solved', in: GEAR, text: 'You beat them all and solved every puzzle! Stay and play as long as you like.' },
  shrine: { part: AFTER, when: 'You can level up. One of the next two lines comes after it, and then what to do next', in: GEAR, text: 'You can level up at a shrine!' },
  'shrine.map': { part: AFTER, when: 'After that, if you found a shrine before', in: GEAR, text: 'Your map shows the closest one you have found.' },
  'shrine.look': { part: AFTER, when: 'After that, if you haven’t found one', in: GEAR, text: 'Look for a ring of old stones.' },

  'open.wide': { part: MAIN, when: 'The opening, in the dark', in: ['wide', 'small'], rows: true, text: '…is someone there?\nOh! It’s been so long since there was another sentient spirit in this Hollow.\nThere were so many, once. They built with stone, all through these woods. Now there are only ruins.\nI can’t remember what happened to them. It grew quiet… and then the Hollow began to fall asleep.\nIt sleeps a little deeper every day. I can’t wake it alone.\nCome closer. Let me see you.' },
  'wake.wide': { part: MAIN, when: 'As you wake up', in: ['wide', 'small'], rows: true, text: 'There you are.\nMy light is caught in a lantern, by the ruins.\nFind me, and we’ll find out what happened here.' },
  'wake.lit': { part: MAIN, when: 'As you wake up, when a friend has lit the lantern already', in: ALL, rows: true, text: 'There you are.\nFind me by the ruins, and we’ll find out what happened here.' },
  'wide.puzzle': { part: MAIN, when: 'Wim is out of the lantern: the first puzzle', in: WIDE, text: 'You woke me! Look, a red flag. Solve the old puzzle there, beside the dirt path.' },
  'wide.bench': { part: MAIN, when: 'You have a workbench in your bag', in: WIDE, text: 'A workbench! Put it down somewhere you like.' },
  'wide.sword': { part: MAIN, when: 'You know how to make a sword, but there is no workbench. Pictures of what you need show below', in: WIDE, text: 'A sword… it’s been so long since I saw one. You’ll need a workbench first:' },
  'wide.sweet': { part: MAIN, when: 'You have no gem seed yet', in: WIDE, text: 'Something sweet lies at the end of the old dirt path. Its seeds grow in a planter.' },
  'wide.plant': { part: MAIN, when: 'You have a gem seed and a planter', in: WIDE, text: 'That seed wants to grow. Put it in a planter.' },
  'wide.planter': { part: MAIN, when: 'You have a gem seed but no planter', in: WIDE, text: 'That seed wants to grow. Craft a planter for it at your workbench.' },
  'wide.tuft': { part: MAIN, when: 'The first imp comes next', in: WIDE, text: 'Something prickly lives in a clearing beside the stone path. Watch out when it jumps!' },

  'small.start': { part: OLD, when: 'No fence puzzle is solved', in: SMALL, text: 'Solve the fence puzzles. The dirt path leads to the first one.' },
  'small.some': { part: OLD, when: 'Some fence puzzles are solved', in: SMALL, text: 'Solve the fence puzzles. You have {solved} of {all}! The next one is further into the forest.', fills: { solved: '2', all: '3' } },
  'small.chest': { part: OLD, when: 'All fence puzzles are solved', in: SMALL, text: 'The fence puzzles are solved! Open the chest behind the last one.' },
  'small.key': { part: OLD, when: 'You have the chest’s key', in: SMALL, text: 'Your key opens the chest in the Mushroom Hollow. Follow the stone path there.' },
  'small.stones': { part: OLD, when: 'The puzzle of stacked stones comes next', in: SMALL, text: 'Follow the stone path to the Mushroom Hollow. Solve the puzzle of stacked stones there.' },
  'small.armed': { part: OLD, when: 'You have a weapon', in: SMALL, text: 'You have a weapon! Follow the stone path to the Mushroom Hollow and defeat the crusty one.' },
  'small.done': { part: OLD, when: 'Everything is done', in: SMALL, text: 'You did it all! The forest is safe. Stay and play as long as you like.' },

  'how.trail.branch': how('branches', 'Pick them up under trees'), 'how.trail.stone': how('stones', 'Pick them up beside water'),
  'how.trail.thistle_tuft': how('thistle tufts', 'Beat an imp. Each one drops it'), 'how.trail.glow_gem': how('gem fruit', 'Some lies at the end of the old dirt path. More grows from gem seeds in a planter'),
  'how.reed': how('reeds', 'Pick it along the water in the forest', ALL), 'how.amber': how('amber', 'Break amber rocks with a pickaxe, a bit further out in the forest', ALL),
  'how.glowcap': how('glowcaps', 'Pick one in the Mushroom Hollow', ALL), 'how.moon_moss': how('moon moss', 'Pick it in the Mushroom Hollow', ALL),
  'how.gear.birch_wood': how('birch wood', 'Cut green trees with an axe'), 'how.gear.oak_wood': how('oak wood', 'Cut the purple trees of the Mushroom Hollow with an Amber Axe'), 'how.gear.redwood': how('redwood', 'Cut the white birches of the Birch Grove with a Silver Axe'),
  'how.gear.dawnsilver': how('dawnsilver', 'Break silver rocks on the mountain with a pickaxe'),
  'how.gear.bark_curl': how('bark curls', 'Sometimes falls out of green trees while you cut them'), 'how.gear.owl_feather': how('owl feathers', 'Rarely falls out of green trees while you cut them'),
  'how.gear.big_acorn': how('big acorns', 'Sometimes falls out of the purple trees of the Mushroom Hollow while you cut them'), 'how.gear.curly_wood': how('curly wood', 'Rarely falls out of the purple trees of the Mushroom Hollow while you cut them'), 'how.gear.clover': how('clover', 'Rarely falls out of the purple trees of the Mushroom Hollow while you cut them'),
  'how.gear.red_cone': how('red cones', 'Sometimes falls out of the white birches of the Birch Grove while you cut them'), 'how.gear.red_resin': how('red resin', 'Rarely falls out of the white birches of the Birch Grove while you cut them'),
  'how.gear.star_iron': how('star iron', 'Rarely lies in plain rocks that you break'), 'how.gear.blue_amber': how('blue amber', 'Rarely lies in amber rocks that you break'), 'how.gear.moonstone': how('moonstone', 'Rarely lies in silver rocks that you break, on the mountain'),
  // On land without a first trail, `how.trail` doesn't count.
  'how.gear.glow_gem': how('gem fruit, on land without a first trail', 'Plant gem seeds in a planter and pick what grows', []), 'how.gear.thistle_tuft': how('thistle tufts, on land without a first trail', 'Fight imps and thistle cubs until one drops it', []),
  'how.branch': how('branches', 'Pick them up in the forest', SMALL), 'how.stone': how('stones', 'Pick them up in the forest', SMALL), 'how.glow_gem': how('gem fruit', 'Plant gem seeds and pick what grows', SMALL), 'how.thistle_tuft': how('thistle tufts', 'Fight enemies until one drops it', SMALL),
} as const satisfies { readonly [id: string]: Line };

export type WimLineId = keyof typeof WIM_LINES;
export const isWimLine = (id: string): id is WimLineId => Object.hasOwn(WIM_LINES, id);
export const wimLine = (id: WimLineId): Line => WIM_LINES[id];
export type Fills = Readonly<Record<string, string | number>>;
/** Puts what the game knows in place of the names in braces. */
export const filled = (text: string, fills: Fills = {}) => text.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(fills, name) ? String(fills[name]) : whole));

/** What somebody wrote for a line: the words, the ones of the game that they were written over, and when. */
export interface Rewrite { text: string; over: string; at: number }
export type Rewrites = { readonly [id: string]: Rewrite };
export const MOST_LETTERS = 600, MOST_ROWS = 10;

/** What people write, as it is kept: no empty rows, and plain rows only where they count. */
export const tidied = (id: WimLineId, text: string) => {
  const rows = text.split(/\r?\n/).map(row => row.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return rows.join(wimLine(id).rows ? '\n' : ' ');
};
/** Why the game can't use this text for the line, or null if it can. */
export function whyNotLine(id: WimLineId, text: string): string | null {
  const { fills = {}, rows } = wimLine(id);
  if (text.length > MOST_LETTERS) return `That’s too long by ${text.length - MOST_LETTERS} letters.`;
  if (rows && text.split('\n').length > MOST_ROWS) return `At most ${MOST_ROWS} rows, please.`;
  const other = [...text.matchAll(/\{([^}]*)\}?/g)].find(([whole, name]) => !whole.endsWith('}') || !Object.hasOwn(fills, name!));
  if (other) return `The game can’t fill in “${other[0]}” here.`;
  return null;
}
/** The names in braces that the text leaves out. That works, but players miss what they stand for. */
export const leftOut = (id: WimLineId, text: string) => Object.keys(wimLine(id).fills ?? {}).filter(name => !text.includes(`{${name}}`));

/** What the page sends: new words for some lines, and empty ones to go back to the game's own. null if a browser made it up. */
export function readRewrites(body: string): { id: WimLineId; text: string }[] | null {
  let sent: unknown;
  try { sent = JSON.parse(body); } catch { return null; }
  if (typeof sent !== 'object' || sent === null || Array.isArray(sent)) return null;
  const all: { id: WimLineId; text: string }[] = [];
  for (const [id, words] of Object.entries(sent)) {
    if (!isWimLine(id) || typeof words !== 'string') return null;
    const text = tidied(id, words);
    if (whyNotLine(id, text)) return null;
    all.push({ id, text });
  }
  return all;
}

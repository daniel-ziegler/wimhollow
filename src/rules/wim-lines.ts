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
  /** Each row of the text is said by itself: one after the other in the opening, and elsewhere a different one each time that people talk to it. */
  rows?: true;
}

const INTRO = ['intro'] as const, WIDE = ['wide'] as const, GEAR = ['intro', 'wide'] as const, SMALL = ['small'] as const, ALL = ['intro', 'wide', 'small'] as const;
const OPENS = 'The opening', TRAIL = 'The first trail, when you talk to him', NEAR = 'When you talk to him near something', ALONG = 'If you do things in another order', ANY = 'At any time', AFTER = 'After the first trail', MAIN = 'Only in the main world', OLD = 'Only in the old, small world', HOW = 'How to find things';
const THING = { thing: 'Thistle Sword' };
const TURNS = ' (each row is another thing he says there, in turn)';
const hint = (when: string, ...rows: string[]) => ({ part: TRAIL, when: when + TURNS, in: INTRO, rows: true, text: rows.join('\n') }) as const;
const near = (when: string, ...rows: string[]) => ({ part: NEAR, when: when + TURNS, in: ALL, rows: true, text: rows.join('\n') }) as const;
const how = (thing: string, text: string, where: readonly WimWorld[] = GEAR) => ({ part: HOW, when: `Under the list of what you still need: ${thing}`, in: where, text }) as const;

/** The ids are saved, so never rename one. One whose words are gone from the game can go. */
export const WIM_LINES = {
  'open.intro': { part: OPENS, when: 'In the dark, before you pick your look', in: INTRO, rows: true, text: 'Oh? Another sentient being? How curious.\nIt’s been quiet here for so long.\nAt least, I think it’s been a while.\nMy memories seem to slip like a dream just after waking.\nBut that’s no matter for you…\nCould you be a friend?\nLet’s get a closer look at you.' },
  'wake.intro': { part: OPENS, when: 'After you pick your look, as you wake up', in: ALL, rows: true, text: 'Huh. I like it. This way.' },

  'hint.puzzle': hint('Right at the start: the first puzzle', 'There’s something odd down the path. I keep looking at it.', 'I wonder where that path goes. Don’t you wonder?', 'No hurry. The red flag has been waving at nobody for ages.'),
  'hint.bench': hint('You solved the first puzzle, and have a workbench to put down', 'Oh, you’re clever! Is that a whole workbench? It looks heavy.', 'The old ruins are nice. Lots of room. Just saying.'),
  'hint.axe': hint('The workbench stands: an axe is next', 'Now it looks like somebody lives here. I like that. I wonder what you could make.', 'Those trees look very sure of themselves. What if you had an axe?'),
  'hint.wood': hint('You have an axe: a tree is next', 'Ooh, an axe. The trees haven’t noticed yet.', 'You could swing that at something. Not me.'),
  'hint.tablet': hint('You cut a tree: the tablet in the ruins is next', 'That tree looked surprised. There are old words in the ruins, did you see?', 'I can’t read the old words anymore. Maybe you can.'),
  'hint.pick': hint('You read the tablet: a pickaxe is next', 'A moon fest? I must have been invited. Surely. And Alodine… I nearly know that name.', 'Look how neatly they cut this stone. What did they use, do you think?'),
  'hint.rock': hint('You have a pickaxe: the big rock is next', 'There’s a big gray rock I’ve always wondered about.', 'That pickaxe looks bored.'),
  'hint.garden2': hint('You broke the rock: the second puzzle is next', 'Something shiny! I knew it. Well, I hoped. The path goes on uphill, you know.', 'I think there’s another odd garden up the path. A grumpy one.'),
  'hint.planter': hint('You solved the second puzzle: a planter is next', 'So that’s how they grew things. In little boxes!', 'A little box of our own would be nice. For growing.'),
  'hint.seed': hint('The planter stands: the gem seed is next', 'I’ve been keeping this seed. I forget what for.', 'It wiggles sometimes. I think it wants a bed.'),
  'hint.wand': hint('The seed is planted: the builder’s wand is next', 'It’s growing! Did you see? Take these thistles, they tickle. Maybe they’re good for something.', 'They used to build with a sort of stick. A wand! That’s the word.'),
  'hint.build': hint('You have the wand: two walls are next', 'A wand that builds! Go on, do a wall. Do two.', 'Things nibble around here. A wall might be nice.'),
  'hint.chest': hint('The walls stand: a storage chest is next', 'Very sturdy. I flew into it twice. Your pockets look full.', 'If I had things, I’d keep them in a chest.'),
  'hint.garden3': hint('The chest stands: the third puzzle is next', 'We have a home now. When did that happen? The path goes on a little, if you like.', 'There’s one more puzzle along the path. I’ll watch. I’m good at watching.'),
  'hint.sword': hint('You solved the third puzzle: a sword is next', 'That thimble belongs to somebody. She’s large, and not a morning person.', 'I’d feel braver if you had something sharp. I’d hide behind it.'),
  'hint.imps': hint('You have a sword: the first imps are next', 'Ooh, pointy. Something jumpy lives by the stone path. We could say hello.', 'They jump first and think later. I’d wait until they land.'),
  'hint.boots': hint('You beat the imps: boots are next', 'You were wonderful! I hid.', 'They were quick, weren’t they? Imagine having boots like that.'),
  'hint.mantis': hint('You have boots: the Seamantis is next', 'See that glow, up in the silk? I think it’s one of ours.', 'If the ground turns red, I’d be somewhere else.'),
  'hint.sew': hint('You beat the Seamantis: the first patch is next', 'Her light is awake! I’d forgotten the color. And is that a patch? I love a pocket.', 'There’s a whole patchwork in your bag. Something might fit there.'),
  'hint.done': hint('The patch is sewn, and the first trail is over', 'One light awake. There were three, I think. The next is in the Mushroom Hollow, with someone crusty. I’d bring something sharp.'),
  'hint.carry': hint('You carry a planter or a chest that you could put down', 'Is that for me? No? Then put it down somewhere nice.'),

  'near.puzzle': near('A puzzle that isn’t solved', 'A game, how fun.', 'Hmm, how is this solved?', 'Oh, this looks weird. Maybe worth trying.', 'Someone left this unfinished. Rude.'),
  'near.solved': near('A puzzle that is solved', 'That was fun. Do another!', 'It looks pleased with itself now.'),
  'near.tree.axe': near('A tree, and you have an axe', 'Swingy swing swing.', 'Do trees mind, do you think?', 'Timber! Is that the word? Timber.'),
  'near.tree': near('A tree, and you have no axe', 'Good tree, this. I’ve napped in worse.', 'It’s been growing all this time. Very patient.'),
  'near.rock.pick': near('A big rock, and you have a pickaxe', 'Knock, knock.', 'What do you suppose is inside?'),
  'near.rock': near('A big rock, and you have no pickaxe', 'I bumped into this one once. It won.', 'That looks hard. Harder than hands.'),
  'near.ready': near('A workbench, and you have all you need for what comes next', 'Ooh, I think you have all the pieces.', 'Make it, make it. Can I watch?'),
  'near.bench': near('A workbench', 'So many little tools. What does this one do?', 'Oh, maybe make something? I’ll clap. Somehow.'),
  'near.planter': near('An empty planter', 'An empty little bed. It looks lonely.', 'Something should live in here.'),
  'near.grows': near('A planter where something grows', 'Is it done yet? …How about now?', 'Grow, grow, grow. I’m helping.'),
  'near.ripe': near('A planter where something is ripe', 'That looks delicious. I assume. I’ve no mouth.'),
  'near.chest': near('A storage chest', 'I could live in there. Just for a bit.'),
  'near.ruin': near('The ruins', 'I think there was music here once.', 'Somebody swept these stones every day. I’m almost sure.'),
  'near.hog': near('A thistlehog', 'Prickly outside, soft inside. I approve.'),
  'near.stick': near('A branch on the ground', 'Ooh, a stick. A good one.'),
  'near.stone': near('A stone on the ground', 'That’s a nice stone. Very round.'),

  ahead: { part: ALONG, when: 'You skipped some of the first trail. What comes next is said right after it', in: INTRO, text: 'You did that already? I looked away for a moment!' },
  'mantis.near': { part: ALONG, when: 'You come near the Seamantis too early', in: INTRO, text: 'Shh. Someone’s asleep up there. Let’s not be here when she wakes.' },
  'mantis.close': { part: ALONG, when: 'You go right up to her too early', in: INTRO, text: 'You’re very brave. Or very lost. She won’t wake for us yet.' },

  revive: { part: ANY, when: 'You lost your last heart, and Wim brings you back', in: ALL, text: 'There you are. You went out like a candle. Please don’t do that again. I only just found you.' },
  hurt: { part: ANY, when: 'You talk to Wim on the first trail with little health left. The line of the step comes right after it', in: INTRO, text: 'You’re leaking. Is that normal?' },
  chest: { part: ANY, when: 'You put your first things into a storage chest', in: ALL, text: 'Ooh, treasure! Word gets around in this forest, you know.' },
  'make.gather': { part: ANY, when: 'You ask Wim, and still need things to make something. Pictures of them show below', in: ALL, text: 'For the {thing}, I think we need these:', fills: THING },
  'make.bench': { part: ANY, when: 'You ask Wim, and have everything to make it at a workbench', in: ALL, text: 'You have it all! Go on, make the {thing} at a workbench. Can I watch?', fills: THING },
  'make.hand': { part: ANY, when: 'You ask Wim, and have everything to make it without a workbench', in: GEAR, text: 'You have it all! Look for the {thing} under Recipes in your bag.', fills: THING },
  putBench: { part: ANY, when: 'You ask Wim with a workbench in your bag', in: ALL, text: 'Are you carrying a whole workbench? Put it down somewhere nice.' },

  roles: { part: AFTER, when: 'You beat the Seamantis. What you need for the shield comes right after it', in: INTRO, text: 'Two lights still asleep. We might need more than a sword. An Acorn Shield keeps friends safe. A Bloom Staff mends them.' },
  puzzle1: { part: AFTER, when: 'The first puzzle isn’t solved yet', in: GEAR, text: 'There’s something odd at the end of the dirt path. Someone left it unfinished. Rude.' },
  puzzles: { part: AFTER, when: 'Some fence puzzles aren’t solved yet', in: GEAR, text: 'There’s another puzzle, deeper in the forest. It’s been waiting so long.' },
  thimble: { part: AFTER, when: 'You have the Golden Thimble', in: GEAR, text: 'That Golden Thimble belongs to someone. She hangs beside the stone path, on the way to the Mushroom Hollow. She’ll wake for it.' },
  needle: { part: AFTER, when: 'You have the Needle and a patch', in: GEAR, text: 'A Needle! And a patch to go with it. Look under Patchwork in your bag. I love a pocket.' },
  stones: { part: AFTER, when: 'The puzzle of stacked stones comes next', in: GEAR, text: 'Someone crusty sleeps in the Mushroom Hollow, down the stone path. First, somebody stacked stones there and never finished.' },
  coal: { part: AFTER, when: 'You can wake the Crusty One', in: GEAR, text: 'That coal is still warm. The Crusty One will wake for it, in the Mushroom Hollow. I’d bring something sharp.' },
  mountain: { part: AFTER, when: 'You beat the Crusty One', in: GEAR, text: 'You beat the Crusty One! It looked so surprised. There’s a new path, up to the mountain. Do you think there’s a puzzle? I think there’s a puzzle.' },
  bell: { part: AFTER, when: 'You have the Sky Bell', in: GEAR, text: 'I know that bell. I think. Somebody up on the mountain has been listening for it.' },
  beatAll: { part: AFTER, when: 'You beat every boss, and puzzles are left', in: GEAR, text: 'All of them! You’re a little frightening, you know. But a few puzzles are still unfinished. Doesn’t that itch?' },
  allDone: { part: AFTER, when: 'Every boss is beaten and every puzzle solved', in: GEAR, text: 'Nothing left to beat, and nothing left to solve. You’ll stay anyway, won’t you?' },
  shrine: { part: AFTER, when: 'You can level up. One of the next two lines comes after it, and then what to do next', in: GEAR, text: 'You’re brighter than before. A shrine would like that.' },
  'shrine.map': { part: AFTER, when: 'After that, if you found a shrine before', in: GEAR, text: 'There’s one on your map.' },
  'shrine.look': { part: AFTER, when: 'After that, if you haven’t found one', in: GEAR, text: 'Look for old stones, standing in a ring.' },

  'open.wide': { part: MAIN, when: 'The opening, in the dark', in: ['wide', 'small'], rows: true, text: 'Oh? Another sentient being? How curious.\nIt’s been quiet here for so long.\nAt least, I think it’s been a while.\nMy memories seem to slip like a dream just after waking.\nBut that’s no matter for you…\nCould you be a friend?\nLet’s get a closer look at you.' },
  'wide.first': { part: MAIN, when: 'The first puzzle comes next', in: WIDE, text: 'See the red flag, by the dirt path? Someone left that puzzle unfinished. Rude.' },
  'wide.bench': { part: MAIN, when: 'You have a workbench in your bag', in: WIDE, text: 'Are you carrying a whole workbench? Put it down somewhere you like.' },
  'wide.sword': { part: MAIN, when: 'You know how to make a sword, but there is no workbench. Pictures of what you need show below', in: WIDE, text: 'A sword? How exciting. And a bit worrying. You’ll need a workbench first:' },
  'wide.sweet': { part: MAIN, when: 'You have no gem seed yet', in: WIDE, text: 'I smell something sweet, at the end of the old dirt path. I wonder if its seeds would grow in a planter.' },
  'wide.plant': { part: MAIN, when: 'You have a gem seed and a planter', in: WIDE, text: 'That seed is dreaming of a planter. I can tell.' },
  'wide.planter': { part: MAIN, when: 'You have a gem seed but no planter', in: WIDE, text: 'That seed wants to grow. Could we make it a planter, at your workbench?' },
  'wide.tuft': { part: MAIN, when: 'The first imp comes next', in: WIDE, text: 'Something prickly lives in a clearing beside the stone path. It jumps. I’ve been jumped at.' },

  'small.start': { part: OLD, when: 'No fence puzzle is solved', in: SMALL, text: 'There’s something odd along the dirt path. A fence puzzle, left unfinished. Rude.' },
  'small.some': { part: OLD, when: 'Some fence puzzles are solved', in: SMALL, text: 'That’s {solved} of {all} fence puzzles! The next is deeper in the forest. I peeked.', fills: { solved: '2', all: '3' } },
  'small.chest': { part: OLD, when: 'All fence puzzles are solved', in: SMALL, text: 'No more fence puzzles! Did you see the chest behind the last one? I can’t open it. No hands.' },
  'small.key': { part: OLD, when: 'You have the chest’s key', in: SMALL, text: 'That key fits a chest in the Mushroom Hollow, down the stone path. What do you suppose is inside?' },
  'small.stones': { part: OLD, when: 'The puzzle of stacked stones comes next', in: SMALL, text: 'Somebody stacked stones in the Mushroom Hollow, down the stone path. They never finished. Shall we?' },
  'small.armed': { part: OLD, when: 'You have a weapon', in: SMALL, text: 'Ooh, pointy. Someone crusty lives in the Mushroom Hollow, down the stone path. I’d keep that sharp.' },
  'small.done': { part: OLD, when: 'Everything is done', in: SMALL, text: 'You did it all! It’s quiet again. The nice kind. You’ll stay anyway, won’t you?' },

  'how.trail.branch': how('branches', 'Pick them up under trees'), 'how.trail.stone': how('stones', 'Pick them up beside water'),
  'how.trail.thistle_tuft': how('thistle tufts', 'Beat an imp. Each one drops it'), 'how.trail.glow_gem': how('gem fruit', 'Some lies at the end of the old dirt path. More grows from gem seeds in a planter'),
  'how.reed': how('reeds', 'Pick it along the water in the forest', ALL), 'how.amber': how('amber', 'Break amber rocks with a pickaxe, a bit further out in the forest', ALL),
  'how.glowcap': how('glowcaps', 'Pick one in the Mushroom Hollow', ALL), 'how.moon_moss': how('moon moss', 'Pick it in the Mushroom Hollow', ALL),
  'how.gear.birch_wood': how('light wood', 'Cut green trees with an axe'), 'how.gear.oak_wood': how('purple wood', 'Cut the purple trees of the Mushroom Hollow with an Amber Axe'), 'how.gear.redwood': how('birch wood', 'Cut the white birches of the Birch Grove with a Silver Axe'),
  'how.gear.dawnsilver': how('dawnsilver', 'Break silver rocks on the mountain with a pickaxe'),
  'how.gear.bark_curl': how('bark curls', 'Sometimes falls out of green trees while you cut them'), 'how.gear.owl_feather': how('owl feathers', 'Rarely falls out of green trees while you cut them'),
  'how.gear.big_acorn': how('big acorns', 'Sometimes falls out of the purple trees of the Mushroom Hollow while you cut them'), 'how.gear.curly_wood': how('curly wood', 'Rarely falls out of the purple trees of the Mushroom Hollow while you cut them'), 'how.gear.clover': how('clover', 'Rarely falls out of the purple trees of the Mushroom Hollow while you cut them'),
  'how.gear.red_cone': how('birch catkins', 'Sometimes falls out of the white birches of the Birch Grove while you cut them'), 'how.gear.red_resin': how('birch sap', 'Rarely falls out of the white birches of the Birch Grove while you cut them'),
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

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
  /** Each row of the text is said by itself: one after the other in the opening, and elsewhere a different one each time that people come close. */
  rows?: true;
}

const INTRO = ['intro'] as const, WIDE = ['wide'] as const, GEAR = ['intro', 'wide'] as const, SMALL = ['small'] as const, ALL = ['intro', 'wide', 'small'] as const;
const OPENS = 'The opening', TRAIL = 'The first trail, when you come close to him. He hovers over what comes next', NEW = 'As a new goal comes', ANY = 'At any time', AFTER = 'After the first trail', FREE = 'Once you beat the Seamantis', WARN = 'At places that may be too hard for you', MAIN = 'Only in the main world', OLD = 'Only in the old, small world', HOW = 'How to find things';
const THING = { thing: 'Wooden Sword' };
const go = (where: string, ...rows: string[]) => ({ part: TRAIL, when: where + ' (each row is another thing he says there, in turn)', in: INTRO, rows: true, text: rows.join('\n') }) as const;
const fresh = (goal: string, text: string) => ({ part: NEW, when: `Beside you, just before the goal about ${goal} comes up`, in: INTRO, text }) as const;
const now = (goal: string, text: string) => ({ part: FREE, when: `You click on him, and your goal is ${goal}`, in: GEAR, text }) as const;
const warn = (place: string, text: string) => ({ part: WARN, when: `You come close to ${place}, and your level is low for it. He says it once`, in: GEAR, text }) as const;
const stones = (place: string, text: string) => ({ part: WARN, when: `You pass the old stones into ${place}, and your level is below that area’s. After the first time there he takes turns between a few of these`, in: GEAR, text }) as const;
const how = (thing: string, text: string, where: readonly WimWorld[] = GEAR) => ({ part: HOW, when: `Under the list of what you still need: ${thing}`, in: where, text }) as const;

/** The ids are saved, so never rename one. One whose words are gone from the game can go. */
export const WIM_LINES = {
  'open.intro': { part: OPENS, when: 'In the dark, before you pick your look', in: INTRO, rows: true, text: 'Oh! You wake?\nIt’s been so so quiet.\nI counted the days… but I can’t count so big.\nI used to know lots of things. They floated off.\nBut now you awake!\nYou a friend?\nLet me have closer look.' },
  'wake.intro': { part: OPENS, when: 'After you pick your look, as you wake up. He speaks of the first puzzle about 17 seconds after the last row', in: ALL, rows: true, text: 'Look like friend to me!' },

  'go.puzzle': go('A puzzle', 'A game, how fun.', 'Hmm, how is this solved?', 'Puzzle, puzzle.'),
  'go.put': go('The spot for something that you carry: a workbench, a planter or a chest', 'Put it here! Here, here.', 'Plonk.'),
  'go.sticks': go('Beside you, while you need sticks or stones for the next thing', 'Sticks and stones! More, more, more.', 'Pick, pick, pick.', 'Ooh, a stick. More?'),
  'go.reeds': go('Beside you, while you need reeds', 'Reeds! Swishy swish.', 'By the water. Snip, snip.'),
  'go.more': go('Beside you, while you need anything else', 'More, more, more.'),
  'go.make': go('A workbench, once you have everything for the next thing', 'Make, make, make!', 'Tinker, tinker.', 'Tap, tap, tap.'),
  'go.wood': go('A tree, once you have an axe', 'Chippy chop.', 'Swingy swing swing.', 'Timber!'),
  'go.tablet': go('The tablet in the ruins', 'Old words. Ooh.', 'Read it, read it.'),
  'go.rock': go('The big rock, once you have a pickaxe', 'Bonk, bonk, bonk.', 'Knock, knock.'),
  'go.seed': go('An empty planter', 'Seed goes in. Plop!', 'Plant, plant.'),
  'go.grow': go('A planter where something grows that you need', 'Grow, grow, grow.', 'Is it done? How about now?'),
  'go.ripe': go('A planter where something is ripe that you need', 'Yum. Pick it, pick it.'),
  'go.build': go('Beside you, once, right after you make your wand', 'Build! Make!'),
  'go.imps': go('The first imps', 'Jumpy, jumpy! Bop, bop.', 'Swish, swish. Poke!'),
  'go.mantis': go('The Seamantis', 'Shh. Big, big, big.', 'Tickle the silk.'),
  'go.wait': go('The Seamantis, while your friends aren’t as far as you yet', 'Not yet, not yet. Your friends have to catch up first!', 'We wait for the others. Tap, tap, tap.'),
  'go.meet': go('The Seamantis, once your friends are ready too, until all of you are there', 'All together, or she won’t wake!', 'Where is everybody? Over here, over here!'),
  'go.sew': go('Beside you, once you have your first patch', 'Stitch, stitch! In your bag.'),

  'new.puzzle': fresh('the first puzzle', 'Ooh. What’s that, down the path?'),
  'new.tablet': fresh('the tablet', 'Old stones, over there. They have words on.'),
  'new.garden2': fresh('the second puzzle', 'Another one! Up the forest path.'),
  'new.garden3': fresh('the third puzzle', 'One more, farther along. Not that I’m counting.'),
  'new.imps': fresh('the first imps', 'Something prickly, up ahead. Rude little things.'),
  'new.mantis': fresh('the Seamantis', 'Shh. Somebody is sewing, up there.'),

  'new.soup': fresh('the smell of soup, once you could wake the shelled beast', 'Sniff. Sniff sniff. Smells like SOUP!'),
  'soup.near': { part: FREE, when: 'You come close to the mushroom cook for the first time', in: INTRO, text: 'There! A pot! A big, big pot!' },
  'new.farm': { part: NEW, when: 'Once you know how to cook, just before the first goal about farming and cooking comes up. He says it once', in: INTRO, text: 'Mmm, berries. They grow all along the paths. You could plant some. You could even cook some. I’d only watch, of course.' },

  rain: { part: ANY, when: 'A few seconds after it starts to rain, the first time you are there for it. He says it once', in: GEAR, text: 'Mmm pitter-patter.' },
  'tree.away': { part: ANY, when: 'The first time a rare tree that you chop gets away from you, once it is gone. He says it once', in: GEAR, text: 'Ooh, that was a spirit tree! Chop faster, faster next time.' },
  revive: { part: ANY, when: 'You lost your last heart, and Wim brings you back. He takes turns between this and the next ones', in: ALL, text: 'There you are. You went out like a candle. Please don’t do that again. I only just found you.' },
  'revive.again': { part: ANY, when: 'The same, however you fell (each row is another thing he says there)', in: ALL, rows: true, text: 'Up, up, up! Ground is for sleeping. Not now.\nYou fell down. I wasn’t scared. Maybe a little.\nYou wake again! I did that. You say: thank you, Wim.\nPoof, you were gone. I don’t like poof.\nI gave you some of my glow. Don’t spill it.' },
  'revive.hungry': { part: ANY, when: 'The same, if you fell in a fight and ate nothing during it. First time, and then only now and then', in: GEAR, text: 'Maybe you died because you were hungry. Food make healing faster.' },
  'revive.boss': { part: ANY, when: 'The same, if a boss was there (each row is another thing he says there)', in: ALL, rows: true, text: 'That one is big, big, big. We try again? You first.\nI closed my eyes. Did we win?' },
  'revive.tough': { part: ANY, when: 'The same, if an enemy at least two levels above you was after you (each row is another thing he says there)', in: GEAR, rows: true, text: 'Too strong! Next time we tiptoe.\nThose guys are too big. You grow first, then bop them.' },
  'revive.many': { part: ANY, when: 'The same, if four or more enemies were after you (each row is another thing he says there)', in: ALL, rows: true, text: 'So many! I can’t count so big.\nOne, two, lots! Not fair. Bop one, then run.' },
  lantern: { part: ANY, when: 'Not said for now, because nights are calm. One minute before dusk of your first dangerous night. On the first trail, a little after you learn to make a lantern', in: GEAR, text: 'It gets dark soon. Spooky things can’t stand a lantern. Just saying.' },
  walls: { part: ANY, when: 'Not said for now, because nights are calm. The morning after your first dangerous night, if you have no safe home yet', in: GEAR, text: 'They’re getting braver. Next time a light won’t do. Walls keep them out, too.' },
  dusk: { part: ANY, when: 'Not said for now, because nights are calm. One minute before dusk, after your first dangerous night, on three evenings without a safe home', in: GEAR, text: 'Things get spooky when dark. Build home for safety.' },
  home: { part: ANY, when: 'Not said for now, because nights are calm. Your first home with walls all around and a light inside is done', in: GEAR, text: 'Walls! A light! Nothing spooky gets in here.' },
  chest: { part: ANY, when: 'You put your first things into a storage chest. Not said for now, because raids are paused', in: ALL, text: 'Ooh, treasure! Word gets around in this forest, you know.' },
  'salt.some': { part: ANY, when: 'At the cooking station, when you put 3 spirit salt on a dish', in: GEAR, text: 'More.' },
  'salt.full': { part: ANY, when: 'At the cooking station, when you put 10 spirit salt on a dish, which is the most', in: GEAR, text: 'Okay.' },
  'glow.trail': { part: ANY, when: 'A floating glow cap comes to you in the Mushroom Hollow, and wants you to follow it', in: GEAR, rows: true, text: 'Ooh, a floaty glow cap! Follow it, follow it!\nIt’s back! Follow, follow!' },
  'new.mole': { part: ANY, when: 'The first time you come close to a fence puzzle with two portals. He says it once', in: GEAR, text: 'Those portals? Mice hop right through. Rude.' },
  'new.hogs': { part: ANY, when: 'The first time you come close to a fence puzzle with thistlehogs. He says it once', in: GEAR, text: 'Two hogs. Fence them apart and they’ll cry.' },
  'make.gather': { part: ANY, when: 'You ask Wim, and still need things to make something. Pictures of them show below', in: ALL, text: 'For the {thing}, I think we need these:', fills: THING },
  'make.bench': { part: ANY, when: 'You ask Wim, and have everything to make it at a workbench', in: ALL, text: 'You have it all! Go on, make the {thing} at a workbench. Can I watch?', fills: THING },
  'make.hand': { part: ANY, when: 'You ask Wim, and have everything to make it without a workbench', in: GEAR, text: 'You have it all! Look for the {thing} under Recipes in your bag.', fills: THING },
  'make.patch': { part: ANY, when: 'You ask Wim, and have everything to craft a patch, which you do in your Patchwork', in: GEAR, text: 'You have it all! Open your Patchwork and craft the {thing}. Can I watch?', fills: THING },
  putBench: { part: ANY, when: 'You ask Wim with a workbench in your bag', in: ALL, text: 'Are you carrying a whole workbench? Put it down somewhere nice.' },

  'warn.woods': stones('the woods past the bridges, on land where a river runs around the start', 'I wouldn’t cross yet. It might not be safe over there.'),
  'warn.hollow': stones('the Mushroom Hollow', 'It gets harder from here. You might not be strong enough yet.'),
  'warn.giants': stones('the Giant Trees', 'This is a harder area. You might want to get stronger first.'),
  'warn.brook': stones('the Boulder Brook', 'Entering a harder area. You might not be strong enough yet.'),
  'warn.birches': stones('the Birch Grove', 'Looks pretty, but it’s harder in here. You may not be ready yet.'),
  'warn.flowers': stones('the Giant Flowers', 'This area’s harder. Are you sure you’re strong enough?'),
  'warn.caps': stones('the Mushroom Forest or the Cap Stacks', 'Tougher things live in here. You might not be strong enough yet.'),
  'warn.shelves': stones('the Shelf Stumps', 'It’s a lot harder in here. I’d get stronger first.'),
  'warn.puffs': stones('the Puffball Field or the Spinning Floor', 'Much harder area. I’d get stronger first. Not that I care.'),
  'warn.glow': stones('the Glowing Deeps or the Bell Marsh', 'This is a really hard area. You might not be strong enough yet.'),
  'warn.camp': warn('a camp of imps', 'That’s a lot of imps. You might not be strong enough yet.'),
  'warn.down': warn('a field of thistle cubs', 'It’s harder in this field. You might not be ready yet.'),
  'warn.honey': warn('Honeywood', 'Harder area. Everybody in there is grumpy. Maybe get stronger first.'),
  'scary.guys': { part: WARN, when: 'Enemies near you are at least two levels above you, and aren’t after you yet. He takes turns between this and the next one, with a few minutes in between', in: GEAR, text: 'Oh, those guys look pretty scary.' },
  'scary.tough': { part: WARN, when: 'The same, every other time', in: GEAR, text: 'Those guys might be too tough for you.' },
  'warn.mist': { part: WARN, when: 'You come close to the mist before the mountain, and don’t have the light for it yet', in: GEAR, text: 'Nobody finds their way in that. Not without some kind of light.' },
  bye: { part: FREE, when: 'You beat the Seamantis. He says it once by himself, and from then on he only keeps you company', in: GEAR, text: 'Wow, you’ve got things under control. Now let’s explore the world!' },
  'now.sew': now('to sew on a patch', 'That patch wants a pocket. Look in your Patchwork.'),
  'now.dry': now('to connect a patch to your pendant', 'One of your patches is thirsty! It wants to sit beside your pendant.'),
  'now.beads': now('to connect a patch, once you have a connector', 'Ooh, beads! Pendant, bead, thirsty patch. Trickle, trickle.'),
  'now.patch': now('to make another patch', 'One patch looks lonely. Thistle imps carry the stuffing. They won’t mind. Well. They will.'),
  'now.xp': now('to earn XP for the first level', 'You’re starting to glow a little. Do a few more things.'),
  'now.shrine': now('to level up at a shrine', 'You’re brighter than before. A shrine would like that.'),
  'now.roles': now('to make a shield or a staff', 'A shield or a staff? I’d pick one. You have the hands.'),
  'now.role-on': now('to put the new shield or staff on', 'It won’t do much in your bag. Put it on your Patchwork.'),
  'now.stones': now('the stacked stones', 'Somebody stacked stones in the Mushroom Hollow. They never finished. Rude.'),
  'now.soup': now('to follow the smell of soup', 'Sniff, sniff. This way, this way.'),
  'now.pot': now('the mushroom cook’s riddle', 'Three things go in. I would eat all of them.'),
  'now.coal': now('to wake the shelled beast', 'That coal is still warm. The shelled beast will wake for it.'),
  'now.old': now('the old puzzle that wakes once the shelled beast is beaten', 'Something old poked out of the grass down in the Hollow. It wasn’t me.'),
  'now.river': now('the canoe from the old cave, until someone rides it down the river', 'A canoe! It’ll like the river. I’ll sit at the front.'),
  'now.trader': now('to talk to Ondalo at the end of the river', 'Somebody’s on the beach, with a big, big bag. I want to look inside.'),
  'now.mountain': now('the puzzle on the mountain', 'There’s a puzzle up on the mountain. I peeked.'),
  'now.bell': now('to wake the Tollstorm', 'A thundercloud up on the mountain is listening for that bell.'),
  'now.mist': now('to clear the mist before the mountain, once you have the light', 'You can clear the mountain mist now! It’s up north.'),
  'now.puzzles': now('the puzzles that are left', 'A few puzzles are still unfinished. Doesn’t that itch?'),
  'now.watch': now('to beat Brightbeard, behind the storm door in the west', 'There’s an old man out west with a very big beard. He wants to fight everybody. Just for fun.'),
  'now.lamps': now('to beat the Pandragon, behind the storm door in the south', 'Everything tasty keeps disappearing down south. Something in there must be very hungry.'),
  'now.stronger': now('to reach level 10, before the two bosses behind the storm doors', 'Those doors can wait. Let’s get you brighter first. Camps are good for that, and the high mountain!'),
  'now.rare': now('to hunt a rare enemy, which is in another area every night', 'Something rare is out there. It moves house every night. So picky.'),
  'now.camp': now('to clear an enemy camp', 'A whole camp of them! It fills up again every night. Bring a friend and there’s more for everyone.'),
  'now.midnight': now('to face the Seamantis again', 'She’s awake again. She has you in her silk now. Lots of you.'),
  'now.market': now('to find the market', 'The market! It’s behind a door in the cliffs, by the giant trees. Come on, come on.'),
  'now.mender': now('to find the old mender, far in the south', 'She’s far down south, where the mushrooms glow. I marked it on your map!'),
  'now.favor': now('to gather what the old mender asked for', 'Glowcaps, and her lost yarn. She loses a lot of yarn.'),
  'now.gate': now('to get off Ondalo’s beach, while its gate is shut', 'There’s a gate in the cliff. It only opens from in here. Lucky us.'),
  'now.tower': now('to light the lantern tower in the market, in worlds from before the city half rebuilt itself', 'The old lantern in the market is still dark. Your pearl could wake it.'),
  'now.mend': now('to go back to the market, with the power of the Tollstorm', 'It’s still calling me. Back to the market! Quick, quick!'),
  'now.pick': now('to pick your first wild plant', 'Something tasty grows beside the paths. Take one home! There’s a seed in it.'),
  'now.plant': now('to plant your first seed', 'That seed is dreaming of a planter. I can tell.'),
  'now.water': now('to water your first plant', 'Thirsty little thing. Water makes it grow faster. Drip, drip.'),
  'now.harvest': now('to harvest the first plant you grew', 'Your plant is all grown up. Now it’s just showing off. Pick it!'),
  'now.friend': now('to bring the cook’s soup to its old friend', 'Soup for a sleepyhead. Don’t spill. Don’t sip, either.'),
  'now.book': now('to read the recipe book', 'Somebody left a book beside the ruins. It smells of soup.'),
  'now.cook': now('to cook your first dish', 'Three things, into the pot. Then we wait. Then we sniff.'),
  'now.grow': now('to upgrade the cooking fire', 'Your little fire wants to be a kitchen. Feed it something new.'),
  'now.any': { part: FREE, when: 'You click on him, and your goal has no line of its own', in: GEAR, text: '“{goal}.” That’s what it says up there. I’m only the company.', fills: { goal: 'Forge the weapon' } },
  'now.none': now('nothing any more', 'Nothing left to do. We could just look at things.'),

  'trader.back': { part: FREE, when: 'You walk away from the beach before you have talked to Ondalo, and he wants to lead you back. The next row comes only if you walk away again some minutes later, and after the last one he leads you there without words', in: GEAR, rows: true, text: 'Wait, wait! Who was that, with the big bag? Let’s go say hello!\nWe didn’t say hello to the big bag person. This way, this way!' },
  'market.piece': { part: FREE, when: 'Ondalo gave you the moon piece', in: GEAR, text: 'Oh! I… that reminds me. I think I know where that’s from. That’s from the market. Let’s go!' },
  'beach.gate': { part: FREE, when: 'You come close to the gate at Ondalo’s beach from inside, and it is still barred', in: GEAR, text: 'It’s only barred on our side. Give it a push!' },
  'market.door': { part: FREE, when: 'You come close to the moon door in the cliff, and it is still shut', in: GEAR, text: 'Here! It’s a door. It’s missing its moon.' },
  'light.found': { part: FREE, when: 'You took the light in the temple of the ruined market', in: GEAR, text: 'Ooh, it’s warm! That mist up north is awfully cold. I bet it won’t like this.' },
  'mist.north': { part: FREE, when: 'Two minutes after you took the light, if the mist before the mountain is still there. He sets off to it, and the goal says “in the north” from then on', in: GEAR, text: 'Clear the mountain mist! It’s up in the north.' },
  'market.ruins': { part: FREE, when: 'You come out of the way through the cliffs and see the market', in: GEAR, text: 'Oh… Oh no. This is not how I remember it.' },

  'memory.begins': { part: FREE, when: 'You come up to him in front of the round temple. Two seconds later his memory of the market opens', in: GEAR, text: 'I remember…' },
  'memory.street': { part: FREE, when: 'In Wim’s memory of the market, over the picture of a busy street. The second row comes a little after the first', in: GEAR, rows: true, text: 'Streets was never quiet.\nAlways smelled of bread.' },
  'memory.fest': { part: FREE, when: 'In Wim’s memory of the market, over the picture of the moon fest. The second row comes a little after the first', in: GEAR, rows: true, text: 'When moon got big, danced.\nNobody want to go home.' },
  'memory.night': { part: FREE, when: 'In Wim’s memory of the market, over the picture of a family at their door. The second row comes a little after the first', in: GEAR, rows: true, text: 'Then lamps on. Sleepy time.\n“Night night! See you tomorrow!”' },
  'memory.town': { part: FREE, when: 'In Wim’s memory of the market, over the picture of the whole town, the last one. The second row comes a little after the first', in: GEAR, rows: true, text: 'So big, so bright.\nWhat happened...' },
  'memory.asks': { part: FREE, when: 'Two seconds after his memory of the market is over', in: GEAR, text: 'Are you going to leave me like they did?' },

  'late.doors': { part: FREE, when: 'The ending is over, and you are strong enough for the two bosses behind the storm doors. He says it once', in: GEAR, text: 'The storm is gone, and two old doors stand open. Far, far away. I’ll show you!' },
  'late.midnight': { part: FREE, when: 'You have beaten both bosses behind the storm doors', in: GEAR, text: 'Did you feel that? Back at the silky glade. She’s awake. And she’s angry.' },
  'mender.statue': { part: FREE, when: 'After his memory of the market he wanders off to a broken statue there, and you come up to him', in: GEAR, text: 'Wait. I know that swirl.' },
  'mender.hums': { part: FREE, when: 'At the broken statue in the market, right after that', in: GEAR, text: 'She hummed. Always hummed. And I got so sleepy...' },
  'mender.goes': { part: FREE, when: 'Right after that, as the goal to find the one who hums comes. Then he leads you there', in: GEAR, text: 'Maybe she still hums! Come!' },
  'mender.hears': { part: FREE, when: 'You were done with the market before the old mender was in the game. He says it once, and her place is circled on your map', in: GEAR, text: 'Somebody is humming, way down south. I know that hum!' },
  'mender.near': { part: FREE, when: 'You follow him to the old mender, and come close to her for the first time', in: GEAR, text: 'Shh. Hear it?' },
  'mend.calls': { part: FREE, when: 'You beat the Tollstorm, and he has taken in the power shard that it left. Then the goal about going back to the market comes up. He says it once', in: GEAR, text: 'I feel funny. I think something is calling me back to the market.' },
  'mend.way': { part: FREE, when: 'You come back to the ruined market with him after the Tollstorm. One row after the other', in: GEAR, rows: true, text: 'Here, here! Home place!\nCome to the middle. Quick, quick!' },
  'mend.wakes': { part: FREE, when: 'You are at the round gate in the middle of the market, and he feels a power, just before half of the city rebuilds itself. One row after the other', in: GEAR, rows: true, text: 'Hmm…\nI feel… something.\nThere is something I must do!' },
  'mend.done': { part: FREE, when: 'Half of the city stands again, before the last screen of the alpha. One row after the other', in: GEAR, rows: true, text: 'Woooah.\nI did that? I DID that!\nHmm. Only half, though. Rude.\nMore power, and I can fix it ALL!\nAnd then… maybe the spirits come home?' },
  'tower.lead': { part: FREE, when: 'You have the Storm Pearl, just before the goal about the lantern tower comes up. He says it once', in: GEAR, text: 'That pearl hums. The old lantern in the market used to hum like that.' },
  'tower.know': { part: FREE, when: 'The lantern tower in the market is lit, and spirits of the old people are back', in: GEAR, text: 'I know them. They used to wave at me. And then they didn’t.' },
  'tower.big': { part: FREE, when: 'Right after that, before the last screen of the alpha', in: GEAR, text: 'There was somebody else. Big, and warm. I think he was mine.' },

  puzzle1: { part: AFTER, when: 'The first puzzle isn’t solved yet', in: GEAR, text: 'There’s something odd at the end of the dirt path. Someone left it unfinished. Rude.' },
  puzzles: { part: AFTER, when: 'Some fence puzzles aren’t solved yet', in: GEAR, text: 'There’s another puzzle, deeper in the forest. It’s been waiting so long.' },
  thimble: { part: AFTER, when: 'You have the Golden Thimble', in: GEAR, text: 'That Golden Thimble belongs to someone. She hangs beside the stone path, on the way to the Mushroom Hollow. She’ll wake for it.' },
  needle: { part: AFTER, when: 'You have the Needle and a patch', in: GEAR, text: 'A Needle! And a patch to go with it. Look in your Patchwork. I love a pocket.' },
  stones: { part: AFTER, when: 'The puzzle of stacked stones comes next', in: GEAR, text: 'A shelled beast sleeps in the Mushroom Hollow, down the stone path. First, somebody stacked stones there and never finished.' },
  coal: { part: AFTER, when: 'You can wake the shelled beast', in: GEAR, text: 'That coal is still warm. The shelled beast will wake for it, in the Mushroom Hollow. I’d bring something sharp.' },
  mountain: { part: AFTER, when: 'You beat the shelled beast', in: GEAR, text: 'You beat the shelled beast! It looked so surprised. There’s a new path, up to the mountain. Do you think there’s a puzzle? I think there’s a puzzle.' },
  bell: { part: AFTER, when: 'You have the Sky Bell', in: GEAR, text: 'I know that bell. I think. Somebody up on the mountain has been listening for it.' },
  beatAll: { part: AFTER, when: 'You beat every boss, and puzzles are left', in: GEAR, text: 'All of them! You’re a little frightening, you know. But a few puzzles are still unfinished. Doesn’t that itch?' },
  allDone: { part: AFTER, when: 'Every boss is beaten and every puzzle solved', in: GEAR, text: 'Nothing left to beat, and nothing left to solve. You’ll stay anyway, won’t you?' },
  shrine: { part: AFTER, when: 'You ask him and can level up. One of the next two lines comes after it, and then what to do next', in: GEAR, text: 'You’re brighter than before. A shrine would like that.' },
  'shrine.map': { part: AFTER, when: 'After that, if you found a shrine before', in: GEAR, text: 'There’s one on your map.' },
  'shrine.look': { part: AFTER, when: 'After that, if you haven’t found one', in: GEAR, text: 'Look for old stones, standing in a ring.' },

  'open.wide': { part: MAIN, when: 'The opening, in the dark', in: ['wide', 'small'], rows: true, text: 'Oh! You wake?\nIt’s been so so quiet.\nI counted the days… but I can’t count so big.\nI used to know lots of things. They floated off.\nBut now you awake!\nYou a friend?\nLet me have closer look.' },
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
  'small.armed': { part: OLD, when: 'You have a weapon', in: SMALL, text: 'Ooh, pointy. A shelled beast lives in the Mushroom Hollow, down the stone path. I’d keep that sharp.' },
  'small.done': { part: OLD, when: 'Everything is done', in: SMALL, text: 'You did it all! It’s quiet again. The nice kind. You’ll stay anyway, won’t you?' },

  'how.trail.branch': how('branches', 'Pick them up under trees, or split light wood at a workbench, with an axe'), 'how.trail.stone': how('stones', 'Pick them up beside water'),
  'how.trail.thistle_tuft': how('thistle tufts', 'Beat an imp. Each one drops it'), 'how.trail.glow_gem': how('gem fruit', 'Some lies at the end of the old dirt path. More grows from gem seeds in a planter'),
  'how.brook_flax': how('brook flax', 'Pick it along the Boulder Brook, right behind Ondalo’s beach', ALL),
  'how.reed': how('reeds', 'Pick it along the water in the forest', ALL), 'how.amber': how('amber', 'Break amber rocks with a pickaxe. Most are at the Giant Trees and in the Mushroom Hollow', ALL),
  'how.glowcap': how('glowcaps', 'Pick one in the Mushroom Hollow', ALL), 'how.moon_moss': how('moon moss', 'Pick it in the Mushroom Hollow', ALL),
  'how.gear.birch_wood': how('light wood', 'Cut green trees with an axe'), 'how.gear.oak_wood': how('purple wood', 'Cut the purple trees of the Mushroom Hollow with an Amber Axe'), 'how.gear.redwood': how('birch wood', 'Cut the white birches of the Birch Grove with a Silver Axe'),
  'how.gear.dawnsilver': how('dawnsilver', 'Break silver rocks with an Amber Pickaxe. Some stand in the Birch Grove and deep in the Mushroom Hollow, and most on the mountain'),
  'how.gear.rose_quartz': how('rose quartz', 'Break the pink rocks of the Puffball Field, the Shelf Stumps and the Giant Flowers with a Silver Pickaxe'), 'how.gear.nightglass': how('nightglass', 'Break the dark rocks of the Glowing Deeps with a Rose Quartz Pickaxe'),
  'how.gear.golden_wood': how('golden wood', 'Cut a Golden Tree with a Silver Axe. A few stand in the forest, and you see them from far away'), 'how.gear.moon_wood': how('moon wood', 'Cut a Moon Tree in the Mushroom Hollow with a Rose Quartz Axe'), 'how.gear.ember_wood': how('ember wood', 'Cut an Ember Pine on the mountain with a Rose Quartz Axe'),
  'how.gear.bark_curl': how('bark curls', 'Falls out of green trees while you cut them. After five without one, the next has it for sure'), 'how.gear.owl_feather': how('owl feathers', 'Rarely falls out of green trees while you cut them'),
  'how.gear.clover': how('clover', 'Rarely falls out of the purple trees of the Mushroom Hollow while you cut them'),
  'how.gear.red_resin': how('birch sap', 'Rarely falls out of the white birches of the Birch Grove while you cut them'),
  'how.gear.star_iron': how('star iron', 'Lies in plain rocks that you break. After nine without one, the next has it for sure'), 'how.gear.blue_amber': how('blue amber', 'Rarely lies in amber rocks that you break'), 'how.gear.moonstone': how('moonstone', 'Lies in silver rocks that you break. After seven without one, the next has it for sure'),
  'how.gear.pale_silk': how('pale silk', 'Beat a Veteran. Each one drops some, and weaker enemies now and then'),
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

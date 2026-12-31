// The enemy camps, which stand first in the list for combat (/?test=feel), from the easiest to the hardest (IN_ORDER in rules/features/isles/index.ts).
// Each opens on the page for camps (/?test=camps) with a group that the computer plays, and the bar at the top asks about it there (address.ts). The link to one is /?test=camp-lamps.
import type { FreshRest } from './fresh-rest';
import { asked } from './quiet';
import type { IsleId } from '../rules/isles-land';

/** Those that are settled. They leave the list, and their links still open them. */
const SETTLED: readonly IsleId[] = ['quiet', 'watch', 'well', 'terraces', 'lair', 'den', 'brothers', 'court'];
/** people: how many it is meant for, with you. now: what is new in it since the last answer, for the camps of this round. */
const camp = (id: IsleId, people: 2 | 3 | 4, name: string, line: string, now?: string, round = now ? 5 : 4): FreshRest & { opens: string } => ({
  id: `camp-${id}`, round, by: 'Tobias', where: 'lab', task: 'GDXMG', tests: 'done', name: `Camp: ${name}`, line, opens: `test=camps&isle=${id}&party=damage.${people}.good.later`, ...(SETTLED.includes(id) && { old: true as const }),
  about: `${now ? `New in this round: ${now}` : 'The camp is set for the new enemies, and everyone wears gear for its level.'} It is meant for ${['two', 'three', 'four'][people - 2]} people. The others are played by the computer. In the panel you can change your role, the size of the group and how strong the enemies are. Useful to hear: is it as hard as the panel says, is it fun, and is anything unclear?`,
});
/** Lines of fresh.ts that stand before the camps while they wait for an answer, in this order, with the round each has there: what matters most for Tobias comes first, as on the project's status page. */
export const AHEAD: readonly { readonly id: string; readonly round?: number }[] = [
  { id: 'elements-run' }, { id: 'pandragon', round: 1 }, { id: 'daggers', round: 4 }, { id: 'halberd', round: 2 }, { id: 'greatbow' }, { id: 'nightglass-shield', round: 2 }, { id: 'busy-fight', round: 8 }, { id: 'knightshift', round: 6 }, { id: 'mantis-last', round: 4 }, { id: 'lantern', round: 2 }, { id: 'hit-stop' }, { id: 'from-where-it-is' }, { id: 'wooden-bow' }, { id: 'birch-three' }, { id: 'swing-rares' }, { id: 'wand-elements', round: 6 }, { id: 'land-answers', round: 2 }, { id: 'world-fires' }, { id: 'acorn-bash', round: 2 }, { id: 'crossbow', round: 2 }, { id: 'ember-clogs', round: 2 }, { id: 'cursor' }, { id: 'short-tips', round: 2 }, { id: 'forked-twig', round: 2 },
];
export const FRESH_CAMPS: readonly (FreshRest & { opens: string })[] = asked([
  // It has no copy in the lab, so it opens where it stands in the world.
  { id: 'camp-frozen', round: 2, by: 'Tobias', where: 'lab', task: 'C51de', tests: 'done', opens: 'stage=camp-frozen&party=damage.4.good.best&time=day', name: 'New camp: The Frozen Five, on the mountain', line: 'Beat the imps at the fire, then break the ice of whoever you want to fight first. The burst blinds every enemy nearby. Try two or three at once: the chest then gives more. Is it hard enough now?',
    about: 'New in this round: all five are of the highest rank now, and four levels above it. In simulated fights good groups of four won 6 of 10, and nearly all before. With five levels and all their health hardly any group won. The chest gives two golden acorns, blue silk and dawnsilver. It is for a group of four around level 9 and can be done alone too, because who comes out of the ice is weaker then. Beaten ones stay beaten until the next night. In the panel you choose your role, the size of the group, or to go alone. Useful to hear: is it clear what to do, is freeing several at once worth the risk, and is it as hard as you like?' },
  camp('quiet', 4, 'The Too-Quiet Camp', 'A village with hot soup and nobody up but the watchman. He has the key to the chest, and a drum to wake the others.', 'the watchman holds the key to the locked chest and sounds the alarm. For 90 seconds enemies come out of the huts at the same steady rate, however fast you beat them.'),
  camp('watch', 4, 'The Sleeping Watch', 'Climb to the ledge and on to the gate, before the guard gets to the horn. Then go up through the kitchen and the sleepers to the chief.', 'rocks and bushes show the edge where an invisible wall used to be, and your allies can’t pass it either. Nothing else changed.'),
  camp('ring', 3, 'The Fairy Ring (small)', 'Step into the ring of old mushrooms and get through three dances. Each brings more dancers than the one before.'),
  camp('supper', 2, 'Supper under the Rock (small)', 'Beat the imps in their nook under the rock. Two more are out for firewood and come back soon.'),
  camp('pier', 2, 'The Lone Pier (small)', 'Beat the Snare imps on their pier. Come off the boards before the nets fly.'),
  camp('well', 4, 'The Sunken Chest', 'Send the divers away and stand in the ring. The chest comes up as long as no enemy is in there with you.', 'stronger enemies in all but the third wave.'),
  camp('terraces', 4, 'The Honey Terraces', 'Climb from side to side up the hill of flower beds, with honey flying down from the step above, to the queen of the Grumblehives.', 'the way up is harder, and the big Grumblehives shoot one honey less at a time. If you wake two groups at once, the noise brings more of them, so go one by one.'),
  camp('lair', 3, 'The Old Mother’s Rock (small)', 'Beat the old beast on her rock. Two keep her company in the dry grass, and her grown cubs come once she is hurt.', 'the quick swings do half the damage and are drawn back longer. The danger now sits in the big attack, which shows itself more clearly and longer.'),
  camp('den', 4, 'The Bramble Den', 'Go up to the cave of the thistle cubs, along the ledge at the left or through the dry grass at the right. Whoever you leave behind comes when their mother calls.', 'each group by itself is a little easier. Wake two at once and more come, and whoever you leave behind brings the strongest of the family along.'),
  camp('beds', 4, 'The Watered Garden', 'Whatever falls in a bed grows back while it is watered. Get to the Drizzlepot behind the flowers first.'),
  camp('shields', 4, 'The Shield Wall', 'Three Barkguards block the way. One of you holds them in front, the others go around and hit their backs.'),
  camp('lamps', 4, 'Three Glowing Stones', 'Go around the wall, over the stairs at the left or at the right, and break the glowing stones on your way to the leader. Red makes fire fall, gold protects the leader, and green heals it.', 'the lanterns are glowing stones now, whose shell comes off with each blow until they break. The camp plays as before.', 6),
  camp('harbour', 4, 'The Netmakers’ Harbour', 'Go over the boardwalks to the harbour master under the old ship, over the market and the smokehouse or the short way at the right.'),
  camp('brothers', 4, 'The Two Brothers', 'Two old Grumpeaks. Whoever falls first gets up again, unless his brother falls too before the circle is full.', 'several of the helpers are of a lower rank.'),
  camp('town', 4, 'Kettle Cliff (large)', 'Take the whole imp town on its cliff. Two ways lead in, you can rest at the quiet fire, and the chief waits at the top.'),
  camp('court', 4, 'The Mushroom Court', 'Go to the feast in the Hollow: past the doorkeepers, through the dancers and up to the Bellstilt at the high table.', 'only one of the dancers still whirls. A Woolgather and an imp dance along, and other guests sit at the tables.'),
]);

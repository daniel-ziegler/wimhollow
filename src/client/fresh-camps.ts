// The enemy camps, which stand first in the list for combat (/?test=feel), from the easiest to the hardest (IN_ORDER in rules/features/isles/index.ts).
// Each opens on the page for camps (/?test=camps) with a group that the computer plays, and the bar at the top asks about it there (address.ts). The link to one is /?test=camp-lamps.
import type { FreshRest } from './fresh-rest';
import type { IsleId } from '../rules/isles-land';

/** people: how many it is meant for, with you. */
const camp = (id: IsleId, people: 2 | 3 | 4, name: string, line: string): FreshRest & { opens: string } => ({
  id: `camp-${id}`, round: 4, by: 'Tobias', where: 'lab', task: 'GDXMG', tests: 'done', name: `Camp: ${name}`, line, opens: `test=camps&isle=${id}&party=damage.${people}.good.later`,
  about: `The camp is now set for the new enemies and for ${['two', 'three', 'four'][people - 2]} people. The others are played by the computer. In the panel you can change your role, the size of the group and how strong the enemies are. Useful to hear: is it as hard as the panel says, is it fun, and is anything unclear?`,
});
/** All of them in a row. The bar asks about each one as soon as somebody goes to it. */
const TOUR: FreshRest & { opens: string } = {
  id: 'camp-tour', by: 'Tobias', where: 'lab', task: 'GDXMG', tests: 'done', opens: 'test=camps&party=damage.4.good.later', name: 'All sixteen camps, one after another',
  line: 'They go from a struggle to nearly unbeatable, and allies fight beside you. Beat one, open its chest and press “Next camp”. The panel says what each is about.',
  about: 'Four are new and each about one thing: 9 the Watered Garden, 10 the Shield Wall, 11 the Sunken Chest and 14 the Two Brothers. All others are set again for the harder enemies, and many call for help now. Everyone wears gear for the level that a camp is meant for. Useful to hear: which ones make you play together, and which are too easy or too hard? Under “Your role” you choose what you play.',
};
export const FRESH_CAMPS: readonly (FreshRest & { opens: string })[] = [
  TOUR,
  camp('quiet', 4, 'The Too-Quiet Camp', 'A village with hot soup and nobody at home. Open the chest and see. Next time, pull the huts down before you do.'),
  camp('watch', 4, 'The Sleeping Watch', 'Climb to the ledge and on to the gate, before the guard gets to the horn. Then go up through the kitchen and the sleepers to the chief.'),
  camp('ring', 3, 'The Fairy Ring (small)', 'Step into the ring of old mushrooms and get through three dances. Each brings more dancers than the one before.'),
  camp('supper', 2, 'Supper under the Rock (small)', 'Beat the imps in their nook under the rock. Two more are out for firewood and come back soon.'),
  camp('pier', 2, 'The Lone Pier (small)', 'Beat the Snare imps on their pier. Come off the boards before the nets fly.'),
  camp('terraces', 4, 'The Honey Terraces', 'Climb from side to side up the hill of flower beds, with honey flying down from the step above, to the queen of the Grumblehives.'),
  camp('lair', 3, 'The Old Mother’s Rock (small)', 'Beat the old beast on her rock. Two keep her company in the dry grass, and her grown cubs come once she is hurt.'),
  camp('den', 4, 'The Bramble Den', 'Go up to the cave of the thistle cubs, along the ledge at the left or through the dry grass at the right. Whoever you leave behind comes when their mother calls.'),
  camp('beds', 4, 'The Watered Garden', 'Whatever falls in a bed grows back while it is watered. Get to the Drizzlepot behind the flowers first.'),
  camp('shields', 4, 'The Shield Wall', 'Three Barkguards block the way. One of you holds them in front, the others go around and hit their backs.'),
  camp('well', 4, 'The Sunken Chest', 'Send the divers away and stand in the ring. The chest comes up as long as no enemy is in there with you.'),
  camp('lamps', 4, 'Three Lamps', 'Follow a beam to its lamp and put it out, or go straight for the leader on the hill. Red makes fire fall, gold protects the leader, and green heals it.'),
  camp('harbour', 4, 'The Netmakers’ Harbour', 'Go over the boardwalks to the harbour master under the old ship, over the market and the smokehouse or the short way at the right.'),
  camp('brothers', 4, 'The Two Brothers', 'Two old Grumpeaks. Whoever falls first gets up again, unless his brother falls too before the circle is full.'),
  camp('town', 4, 'Kettle Cliff (large)', 'Take the whole imp town on its cliff. Two ways lead in, you can rest at the quiet fire, and the chief waits at the top.'),
  camp('court', 4, 'The Mushroom Court', 'Go to the feast in the Hollow: past the doorkeepers, through the dancers and up to the Bellstilt at the high table.'),
];

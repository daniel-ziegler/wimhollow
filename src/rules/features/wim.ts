// Wim, the light blue spirit beside the ruin. It comes out of a lantern when someone lights it, and from then on it floats there for everyone.
// Talk to it, and it says the first step that you haven't done yet. Only the lantern is saved.
// client/wim.ts knows how far out of it Wim is, client/view/features/wim.ts draws both, and client/ui/features/wim.ts shows what Wim says.
import { byHand } from './crafting';
import type { Adventure, Note } from '../adventure';
import { holds, itemInfo, listItems, RECIPES, type ItemId, type RecipeId } from '../items';
import { isPatch } from '../patchwork';
import type { Thing } from '../things';
import type { Player } from '../world';
import { hasWon } from './ending';
import { goalsNote, hasGoals } from './has-goals';
import type { Feature } from './feature';
import { canLevelUp, hasUsed } from './levels';
import { hasSeen } from './map';
import { hasSewn } from './patchwork';
import { guideStep, isGuided, type GuideStep } from './guide-steps';
import { isMissing } from './puzzle-places';
import { GARDENS } from './puzzle-board';
import { fromRuin, ruinOf, type Spot } from './ruin';
import { lampSpot } from './testing';

/** What Wim says. `needs`: what you still have to find for it, with how you get each. */
export interface WimSays { text: string; needs: readonly { item: ItemId; have: number; of: number; how: string }[]; /** What it is about, where the words change along the way. */ about?: string }

/** Where the lantern stands, measured from the ruin's middle: the first of these with room for it. */
const BESIDE_RUIN = [[3.1, 3.6], [2.3, 4], [3.6, 4.6], [1.2, 4.3], [2.4, 5.2]] as const;
/** Where Wim floats, measured from the lantern: right of it on the screen. Nobody bumps into it. */
const BESIDE_LANTERN = { x: 0.86, z: -0.77 } as const;
/** From how far away it can be talked to, in tiles, with some room for a message that comes late. */
const NEAR = 8;
/** The lantern, on a land with a ruin. */
export const lanternOf = (things: Iterable<Thing>): Thing | undefined => { for (const t of things) if (t.kind === 'wim_lantern') return t; return undefined; };
/** Where Wim is, once someone has lit its lantern. */
export function wimIn(things: Iterable<Thing>): Spot | null {
  const lantern = lanternOf(things);
  return lantern?.state.lit ? { x: lantern.x + BESIDE_LANTERN.x, z: lantern.z + BESIDE_LANTERN.z } : null;
}

/** Puts the lantern beside the ruin. When the ruin has moved it goes along, and stays lit. */
function putLantern(adventure: Adventure) {
  const ruin = ruinOf(adventure.thingsOf('ruin')), old = lanternOf(adventure.thingsOf('wim_lantern'));
  if (!ruin) return;
  const spots = BESIDE_RUIN.map(([x, z]) => fromRuin(ruin, x, z)), far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
  if (old && spots.some(s => far(s, old) < 0.1)) return;
  const at = spots.find(s => adventure.spotFor('wim_lantern', s.x, s.z)) ?? spots[0]!;
  adventure.clearGround(at.x, at.z);
  adventure.add('wim_lantern', at.x, at.z, { lit: old?.state.lit === true });
  if (old) adventure.remove(old);
  // The lamp of the test tools stood close by and looked the same.
  for (const lamp of adventure.thingsOf('test_lamp')) if (far(lamp, lampSpot(adventure)) < 0.1) adventure.remove(lamp);
}

/** How you get what the recipes need. */
const HOW: { readonly [I in ItemId]?: string } = {
  branch: 'Pick them up in the forest', stone: 'Pick them up in the forest',
  glow_gem: 'Plant gem seeds and pick what grows', thistle_tuft: 'Fight enemies until one drops it', glowcap: 'Pick one in the Mushroom Hollow',
  reed: 'Pick it along the water in the forest', amber: 'Break amber rocks with a pickaxe, a bit further out in the forest', moon_moss: 'Pick it in the Mushroom Hollow',
};
/** Where that is different or can be said better in worlds with gear. */
const HOW_WITH_GEAR: { readonly [I in ItemId]?: string } = {
  glow_gem: 'Plant gem seeds in a planter and pick what grows', thistle_tuft: 'Fight imps and thistle cubs until one drops it',
  birch_wood: 'Cut green trees with an axe', oak_wood: 'Cut the purple trees of the Mushroom Hollow with an Amber Axe', redwood: 'Cut the white birches of the Birch Grove with a Silver Axe', dawnsilver: 'Break silver rocks on the mountain with a pickaxe',
  bark_curl: 'Sometimes falls out of green trees while you cut them', owl_feather: 'Rarely falls out of green trees while you cut them',
  big_acorn: 'Sometimes falls out of the purple trees of the Mushroom Hollow while you cut them', curly_wood: 'Rarely falls out of the purple trees of the Mushroom Hollow while you cut them', clover: 'Rarely falls out of the purple trees of the Mushroom Hollow while you cut them',
  red_cone: 'Sometimes falls out of the white birches of the Birch Grove while you cut them', red_resin: 'Rarely falls out of the white birches of the Birch Grove while you cut them',
  star_iron: 'Rarely lies in plain rocks that you break', blue_amber: 'Rarely lies in amber rocks that you break', moonstone: 'Rarely lies in silver rocks that you break, on the mountain',
};

/** On land with a first trail, where some of each waits in the glade. */
const HOW_ON_TRAIL: { readonly [I in ItemId]?: string } = { glow_gem: 'Some lies at the end of the old dirt path. More grows from gem seeds in a planter', thistle_tuft: 'Beat an imp. Each one drops it', branch: 'Pick them up under trees', stone: 'Pick them up beside water' };

const says = (text: string, needs: WimSays['needs'] = []): WimSays => ({ text, needs });
/** To gather for a recipe, or to make it once you have everything. */
function make(adventure: Adventure, player: Player, recipe: RecipeId): WimSays {
  const how = (item: ItemId) => (adventure.land.map.places ? HOW_ON_TRAIL[item] : undefined) ?? (adventure.gear ? HOW_WITH_GEAR[item] : undefined) ?? HOW[item] ?? '';
  const bag = adventure.bag(player), { needs, makes } = RECIPES[recipe], { name } = itemInfo(makes), about = `make ${recipe}`;
  if (byHand(adventure.gear, recipe) && holds(bag, needs)) return { ...says(`You have all you need! Open your bag and click the ${name} under Recipes to craft it.`), about };
  if (holds(bag, needs)) return { ...says(`You have all you need! Go to a workbench and craft the ${name}.`), about };
  return { ...says(`Gather this for the ${name}:`, listItems(needs).filter(([item, of]) => (bag[item] ?? 0) < of).map(([item, of]) => ({ item, have: bag[item] ?? 0, of, how: how(item) }))), about };
}

/** On the longer first trail. The goals say plainly what to do, and Wim says why. */
function nextOnIntro(adventure: Adventure, player: Player, step: GuideStep): WimSays | null {
  const bag = adventure.bag(player);
  switch (step) {
    case 'gather': return says('Branches lie under the trees, and stones by the water. Pick up a few of each. We’ll need them soon.');
    case 'puzzle': return says('The builders’ old puzzles wake things up. The one with the red flag, down the path, is a good first one.');
    case 'bench': return says('Put your workbench down here by the ruins, and we have a camp.');
    case 'axe': return make(adventure, player, 'axe_stone');
    case 'wood': return says('The trees here grow back quickly, so don’t be shy. Try your axe on one, and strike when the light is on the gold part.');
    case 'tablet': return says('There’s a tablet in the ruins, with old letters on it. Go up to it and read it.');
    case 'pick': return make(adventure, player, 'pick_stone');
    case 'rock': return says('There’s a big grey rock beside the path up into the forest. Hold, and let go at the right moment.');
    case 'garden2': return says('Follow the path up through the forest. The next puzzle is a bit harder than the first.');
    case 'planter': return bag.planter ? says('Put your planter down close to the workbench.') : make(adventure, player, 'planter');
    case 'seed': return says('That seed wants to grow. Put it in your planter.');
    case 'wand': return make(adventure, player, 'builders_wand');
    case 'build': return says('Hold your wand and build two pieces of a wall. Each takes a branch.');
    case 'chest': return bag.storage_chest ? says('Put your storage chest down in our camp, for everything you don’t want to carry.') : make(adventure, player, 'storage_chest');
    case 'garden3': return says('There’s one more puzzle, just along the path. Whatever wakes the next light must be there.');
    case 'sword': return make(adventure, player, 'thorn_sword');
    case 'imps': return says('Imps live in a clearing beside the stone path, and they wear thistles. Hit them right after they jump.');
    case 'boots': return make(adventure, player, 'leather_boots');
    case 'mantis': return says('The next old light hangs in the silk beside the stone path. Your Golden Thimble wakes her. When the ground turns red, get out of there.');
    case 'sew': return says('Her light shines again! Open Patchwork in your bag, and put the Bramble Thorn in a pocket next to your sword.');
    default: return null;
  }
}
/** On the first trail: what the group is learning now. */
function nextOnTrail(adventure: Adventure, player: Player, step: GuideStep): WimSays | null {
  if (adventure.intro) return nextOnIntro(adventure, player, step);
  const bag = adventure.bag(player);
  switch (step) {
    case 'bench': {
      if (bag.workbench) return says('A workbench! Put it down somewhere you like.');
      const next = make(adventure, player, 'workbench');
      return next.needs.length && adventure.knows('thorn_sword') ? { ...next, text: 'A sword… it’s been so long since I saw one. You’ll need a workbench first:' } : next;
    }
    case 'puzzle': return says('You woke me! Look, a red flag. Solve the old puzzle there, beside the dirt path.');
    case 'seed': return says(!bag.gem_seed ? 'Something sweet lies at the end of the old dirt path. Its seeds grow in a planter.' : bag.planter || adventure.thingsOf('planter').length ? 'That seed wants to grow. Put it in a planter.' : 'That seed wants to grow. Craft a planter for it at your workbench.');
    case 'tuft': return says('Something prickly lives in a clearing beside the stone path. Watch out when it jumps!');
    case 'sword': return make(adventure, player, 'thorn_sword');
    default: return null;
  }
}

/** The same where puzzles teach what the chest does elsewhere, and the cairns give each person what wakes the Wartlock. */
function nextWithGear(adventure: Adventure, player: Player): WimSays {
  const step = guideStep(adventure), trail = step && nextOnTrail(adventure, player, step);
  if (trail) return trail;
  const bag = adventure.bag(player), armed = listItems(bag).some(([item]) => itemInfo(item).wear === 'weapon'), row = GARDENS.filter(g => !isMissing(adventure.land.map, g.id)).map(g => adventure.thingsOf('garden').find(t => t.state.board === g.id));
  if (!row[0]?.state.solved) return says('There’s an old puzzle at the end of the dirt path. Solve it.');
  if (!armed && !adventure.thingsOf('workbench').length) return bag.workbench ? says('Put your workbench down somewhere nice.') : make(adventure, player, 'workbench');
  if (!armed) return make(adventure, player, 'thorn_sword');
  if (bag.golden_thimble && !bag.needle) return says('Your Golden Thimble wakes the Seamantis. She hangs beside the stone path, on the way to the Mushroom Hollow.');
  if (bag.needle && !hasSewn(adventure, player)) {
    if (listItems(bag).some(([item]) => isPatch(item))) return says('You have a Needle! Open Patchwork in your bag, and put a patch in a pocket.');
    if (adventure.knows('bramble_thorn')) return make(adventure, player, 'bramble_thorn');
  }
  // After the longer first trail: the way into the two other roles.
  if (adventure.intro && !bag.acorn_shield && !bag.bloom_staff && adventure.knows('acorn_shield')) {
    const next = make(adventure, player, 'acorn_shield');
    return { ...next, text: `Two lights still sleep! An Acorn Shield protects the others, and a Bloom Staff heals them. ${next.text}` };
  }
  if (hasWon(adventure, player)) {
    const rest = [...adventure.thingsOf('garden'), ...adventure.thingsOf('cairns')].some(t => t.state.solved !== true);
    if (bag.storm_pearl || bag.lightning_pendant) return rest ? says('You beat them all! But there are still puzzles that nobody has solved.') : says('You beat them all and solved every puzzle! Stay and play as long as you like.');
    if (bag.sky_bell) return says('Your Sky Bell wakes the Bellwether. It sleeps up on the mountain.');
    return says('You beat the Wartlock! Follow the new dirt path to the mountain, and solve the puzzle there.');
  }
  if (!row.every(g => g?.state.solved)) return says('There’s another puzzle, further into the forest. Solve that one, too.');
  if (!bag.waking_coal) return says('The Crusty One sleeps in the Mushroom Hollow, down the stone path. We have to beat it. First, solve the stacked stones there.');
  return says('Your Waking Coal wakes the Crusty One, in the Mushroom Hollow. Get better gear first. I’m not carrying you home!');
}

/** The first step that this person hasn't done. The group shares its puzzles, recipes and workbenches, and the rest is their own. How to solve a puzzle is never said here. */
export function nextStep(adventure: Adventure, player: Player): WimSays {
  if (adventure.gear) {
    const next = nextWithGear(adventure, player);
    // Shrines can be far away, so what comes next is said along with it.
    return canLevelUp(adventure, player) && !isGuided(adventure) ? { ...next, about: next.about ?? next.text, text: `You can level up at a shrine! ${adventure.thingsOf('shrine').some(s => !hasUsed(adventure, player, s) && hasSeen(player, s)) ? 'Your map shows the closest one you have found.' : 'Look for a ring of old stones.'} ${next.text}` } : next;
  }
  const bag = adventure.bag(player), armed = listItems(bag).some(([item]) => itemInfo(item).wear === 'weapon');
  if (hasWon(adventure, player)) return says('You did it all! The forest is safe. Stay and play as long as you like.');
  if (!adventure.knows('builders_wand')) {
    const gardens = adventure.thingsOf('garden'), solved = gardens.filter(g => g.state.solved === true).length;
    if (!solved) return says('Solve the fence puzzles. The dirt path leads to the first one.');
    if (solved < gardens.length) return says(`Solve the fence puzzles. You have ${solved} of ${gardens.length}! The next one is further into the forest.`);
    return says('The fence puzzles are solved! Open the chest behind the last one.');
  }
  if (!armed && !bag.builders_wand) {
    if (!adventure.thingsOf('workbench').length) return bag.workbench ? says('Put your workbench down somewhere nice.') : make(adventure, player, 'workbench');
    return make(adventure, player, 'builders_wand');
  }
  if (!armed && !adventure.knows('thorn_sword'))
    return bag.chest_key ? says('Your key opens the chest in the Mushroom Hollow. Follow the stone path there.') : says('Follow the stone path to the Mushroom Hollow. Solve the puzzle of stacked stones there.');
  if (!armed) return make(adventure, player, 'thorn_sword');
  return says('You have a weapon! Follow the stone path to the Mushroom Hollow and defeat the crusty one.');
}

const topicOf = ({ about, text }: WimSays) => about ?? text;
/** What Wim would talk about now. null while it is still in its lantern. */
export const wimsTopic = (adventure: Adventure, player: Player) => (lanternOf(adventure.thingsOf('wim_lantern'))?.state.lit ? topicOf(nextStep(adventure, player)) : null);
const heardNote = (adventure: Adventure, player: Player) => `wim:${adventure.key(player)}`;
/** What it told this person last. */
export const heardFromWim = (adventure: Adventure, player: Player) => adventure.recall(heardNote(adventure, player)) ?? null;

export const wim: Feature = {
  open: putLantern,
  use: {
    wim_lantern(adventure, _player, lantern) { if (!lantern.state.lit) adventure.change(lantern, { lit: true }); },
  },
  /** { talk: true }: they talk to it. */
  ask(adventure, player, { talk }) {
    const at = wimIn(adventure.things.values());
    // On the longer first trail it goes along with everyone.
    if (talk !== true || !at || (!adventure.intro && Math.hypot(player.x - at.x, player.z - at.z) > NEAR)) return;
    const next = nextStep(adventure, player), topic = topicOf(next);
    if (heardFromWim(adventure, player) !== topic) adventure.remember(heardNote(adventure, player), topic);
    // Where the goals don't show from the start, they come from Wim. In worlds with gear this note is for the tablet, a step of the longer trail.
    if (!adventure.gear && !hasGoals(adventure, player)) adventure.remember(goalsNote(adventure, player), true);
    adventure.news('wim', next as unknown as Note, player);
  },
};

// What is new on the one page for all combat work (/?test=feel), and what to wear and whom to meet to try it. The line at the top of that page (ui/newer.ts) offers these.
// Each line is a link too: /?test=spear opens the page with it chosen. Add a line here instead of making a page of your own (docs/guide/test-links.md).
import type { FeelFoes } from '../rules/features/feel-try';
import type { ImpKind } from '../rules/features/kinds';

export interface Fresh {
  /** Also the id for answers and comments about it (docs/notes.md). */
  id: string; name: string;
  /** What to do and to look at, in a sentence or two. PRESS becomes "Right click", or on a phone "Press the round off-hand button". */
  line: string;
  /** Main hand, off-hand, pendant and boots, then patches, as "Copy this setup" writes them. */
  feel: string; fight: FeelFoes | `${ImpKind}${string}`; /** Two friends stand beside you, who are hurt again and again. */ ally?: 'hurt';
  /** What "Mix anything" begins with: a material and an element, as `mix` in the address. */
  mix?: string;
  /** Begins the endless waves too. */
  waves?: true;
  /** Opens the patchwork too. */
  sews?: true;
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
/** The newest first. */
export const FRESH: readonly Fresh[] = [
  { id: 'sword-arrow', name: 'Silver Sword: one arrow with the last stab', line: 'Finish the combo. One bigger arrow of light flies straight ahead together with the stab, instead of three. The Buckle also throws one bigger knife along the same line. PRESS to throw your own.', feel: 'moonsliver,silver_knives,-,leather_boots,finish.buckle', fight: 'still', tests: 'running', said: 'Make it one arrow, slightly bigger, shooting out in the middle, with the swing' },
  { id: 'patch-list', name: 'Patchwork: soft beige pockets', line: 'Unused spaces are soft pockets in light beige. At the right of the patchwork, under Unused spaces, switch between four looks from plain to pockets.', feel: 'moonsliver,silver_knives,-,leather_boots,finish.buckle,answer.firefly', fight: 'still', sews: true },
  { id: 'bloom', name: 'Wooden Staff: only damage without a pendant', line: 'Point at an enemy and press once. Each pulse shoots a ray of pale wood, and the third is the strongest. It heals nobody. Press again to stop.', feel: 'bloom_staff,-,-,leather_boots', fight: 'imps', ally: 'hurt', tests: 'running', round: 1, said: 'Yes, the pendant decides' },
  { id: 'bloom-life', name: 'Wooden Staff: heals with the Life Pendant', line: 'Point at a friend and press once: now it heals. Swap the pendant for fire or lightning on the right to see those.', feel: 'bloom_staff,-,life_pendant,leather_boots', fight: 'imps', ally: 'hurt', tests: 'running' },
  { id: 'wand', name: 'Silver Wand: only damage without a pendant', line: 'Hold left click for both waves. They are silver now, hurt enemies and heal nobody.', feel: 'cloud_staff,silver_knives,-,leather_boots', fight: 'imps', ally: 'hurt', tests: 'running', round: 1, said: 'Yes, the pendant decides' },
  { id: 'wand-life', name: 'Silver Wand: heals with the Life Pendant', line: 'The waves are green, and heal every friend they meet as well as hurting enemies.', feel: 'cloud_staff,silver_knives,life_pendant,leather_boots', fight: 'imps', ally: 'hurt', tests: 'running' },
  { id: 'archer', name: 'Bow: body turns, elbow leads the draw', line: 'Hold left click. The body winds up until it stands side-on, the elbow goes back first and takes the string along. Watch the long third draw, with T for slow motion. Turn and elbow are sliders under “Drawing”.', feel: 'willow_bow,wooden_quiver,-,leather_boots', fight: 'apart', tests: 'running', said: 'Have the character turn its body for the wind up of the bow. Lead with elbow, like a real archer' },
  { id: 'jab', name: 'Silver Staff: jab with the sharp end when no pendant is on', line: 'PRESS for a quick jab with the back end, 30 damage. Hold it for up to 3 seconds: 50 damage, further, and it throws them back. Then put on a pendant on the right: it is a ray again.', feel: 'storm_staff,-,-,leather_boots', fight: 'still', tests: 'running', said: 'Maybe it’s just a charged jab with the back sharp point of the staff' },
  { id: 'bloom', name: 'Wooden Staff: only damage without a pendant', line: 'Point at an enemy and press once. Each pulse shoots a ray of pale wood, and the third is the strongest. It heals nobody. Press again to stop.', feel: 'bloom_staff,-,-,leather_boots', fight: 'imps', ally: 'hurt', tests: 'done', round: 1, said: 'Yes, the pendant decides' },
  { id: 'bloom-life', name: 'Wooden Staff: heals with the Life Pendant', line: 'Point at a friend and press once: now it heals. Swap the pendant for fire or lightning on the right to see those.', feel: 'bloom_staff,-,life_pendant,leather_boots', fight: 'imps', ally: 'hurt', tests: 'done' },
  { id: 'wand', name: 'Silver Wand: only damage without a pendant', line: 'Hold left click for both waves. They are silver now, hurt enemies and heal nobody.', feel: 'cloud_staff,silver_knives,-,leather_boots', fight: 'imps', ally: 'hurt', tests: 'done', round: 1, said: 'Yes, the pendant decides' },
  { id: 'wand-life', name: 'Silver Wand: heals with the Life Pendant', line: 'The waves are green, and heal every friend they meet as well as hurting enemies.', feel: 'cloud_staff,silver_knives,life_pendant,leather_boots', fight: 'imps', ally: 'hurt', tests: 'done' },
  { id: 'boss-wind', name: 'Bosses: claws and landings stir real wind', line: 'Fight the Wartlock and watch its claws and its smash: torn air in its own colors, no painted rings. The Bellwether and the Seamantis have it too, and so do the Bellstilt’s slam, a perfect block, a taunt and the spear’s dash.', feel: 'edelweiss_spear,-,-,leather_boots', fight: 'wartlock', tests: 'running', said: 'One great base system for effects, used everywhere' },
  { id: 'bow-range', name: 'Bows reach 30% further', line: 'Both bows shoot 30% further, and the arrows fly faster, so they take as long as before. Shoot from far away: whoever you hit comes for you. Range and speed are sliders under “Arrows”.', feel: 'willow_bow,wooden_quiver,-,leather_boots', fight: 'apart', tests: 'running' },
  { id: 'shield-hold', name: 'Shield: hold to block, let go to lower', line: 'PRESS and hold: the shield is up until you let go. Tap it just before a hit for a Perfect Block. Dash or attack while you hold, and it comes back up by itself.', feel: 'moonsliver,acorn_shield,-,leather_boots', fight: 'imps', tests: 'done' },
  { id: 'quiver', name: 'Bows need a quiver', line: 'Shoot, then take the quiver off with a right click on its slot: the bow doesn’t shoot, and the empty slot shows what is missing. Put it back on from the bag. It hangs on your back beside the bow.', feel: 'willow_bow,wooden_quiver,-,leather_boots', fight: 'apart', tests: 'running' },
  { id: 'horn-wind', name: 'Horn enemy: its burst blows the new wind', line: 'Walk right up to the Oompaw and hit it three times. It breathes in, and leaves and air swirl toward it. Then its burst shoots you back, with a ring, swirls, leaves and petals.', feel: 'moonsliver,-,-,leather_boots', fight: 'oompaw', tests: 'running', old: true, said: 'Feels good' },
  { id: 'materials', name: 'Weapons: all plain wood or plain silver', line: 'Every wooden weapon is now plain wood, and every silver one plain silver. Pick each on the right, then add a pendant to see its element.', feel: 'thorn_sword,-,-,leather_boots', fight: 'still', tests: 'done', old: true, said: 'Feels good' },
  { id: 'tiers', name: 'Enemy tiers: shown by looks, without names', line: 'One star is a Veteran, two an Elite, three a Champion. Traits have colors: orange is Beefy, red Aggressive, purple Deadly, teal Nimble, gray Stubborn. On the right, under Enemies, compare stars, body, colors and details.', feel: 'moonsliver,-,-,leather_boots', fight: 'imp,imp.veteran.aggressive,cub.elite.beefy.nimble,imp.champion.beefy.deadly.stubborn', round: 1, tests: 'running' },
  { id: 'bow', name: 'Bow: snappier release of each shot', line: 'Hold left click: two quick shots, then a long draw. The body stands still, the hand shoots back past the cheek, and string and bow snap. Press T for slow motion.', feel: 'willow_bow,wooden_quiver,-,leather_boots', fight: 'apart', tests: 'running', round: 1, said: 'The body should stay quiet, and the releasing arm should shoot back' },
  { id: 'endless', name: 'Endless waves: fight until you fall', line: 'Random enemies come from all sides, and each wave is harder. Your health is real, and it goes on until you fall. Start it with any gear under “Endless waves” on the right.', feel: 'moonsliver,silver_knives,-,leather_boots', fight: 'imps', waves: true, tests: 'done', old: true, said: 'Feels good' },
  { id: 'bow-back', name: 'Bow: stays ready, then goes on the back', line: 'Shoot once, then wait: the bow stays ready for a moment and goes over the shoulder onto the back. Shoot again, and it comes to the front with the first arrow. Walk and dash with it on the back too.', feel: 'willow_bow,wooden_quiver,-,leather_boots', fight: 'apart', tests: 'running' },
  { id: 'birch-bow', name: 'Birch Bow, in place of the Silver Bow', line: 'It takes the place of the Silver Bow and is just as strong. Hold left click for all three shots: one arrow, two, then the one through everybody, now honey-colored.', feel: 'ramhorn_bow,-,-,leather_boots', fight: 'apart', tests: 'done', said: 'There should be no silver bow, but instead, a rarer wood bow' },
  { id: 'mix', name: 'Wind on weapons: leaves and petals, no lines', line: 'You have the Silver Greatsword in wind. Stand still, walk, then swing: leaves and petals circle the blade, trail behind it and fly off. Then pick frost, shadow or radiance on the right: they have cold mist, dark smoke and motes of light of their own.', feel: 'frostfang,-,-,leather_boots', fight: 'apart', mix: '-,wind', tests: 'done', round: 2, old: true, said: 'Feels good' },
  { id: 'slow-motion', name: 'Slow motion and pause for any fight', line: 'Pick a speed under the combo at the bottom, or press T for slow and back. Y stops everything, and U goes on by one picture.', feel: 'moonsliver,silver_knives,-,leather_boots', fight: 'imps', old: true, said: 'Feels good' },
  { id: 'hammer', name: 'Silver Hammer: third blow is one slam', line: 'Hold left click. The third blow is one slam with one ring, and nothing comes after it. Whoever it stuns sees stars. Put on the Lightning Pendant, and they get a shock instead.', feel: 'bellringer,-,-,leather_boots', fight: 'still', tests: 'done', old: true, said: 'Feels good' },
  { id: 'silver-staff', name: 'Silver Staff: no lightning of its own', line: 'The Storm Staff has no lightning of its own any more. Hold left click for the combo, and PRESS for its jab.', feel: 'storm_staff,-,-,leather_boots', fight: 'still', tests: 'done', old: true, said: 'Feels good' },
  { id: 'silver-staff-lightning', name: 'Silver Staff with the Lightning Pendant', line: 'The same staff with the Lightning Pendant: sparks, jumps, and the ray is a bolt again.', feel: 'storm_staff,-,lightning_pendant,leather_boots', fight: 'still', tests: 'done', old: true, said: 'Feels good' },
  { id: 'silver-staff-fire', name: 'Silver Staff with the Fire Pendant', line: 'The same staff with the Fire Pendant: it burns, and so does the ray.', feel: 'storm_staff,-,fire_pendant,leather_boots', fight: 'still', tests: 'done', old: true, said: 'Feels good' },
  { id: 'whip', name: 'Swings: body first, then the blade whips', line: 'Hold left click for the whole combo. The body goes first and the blade whips through last, and each strike loops into the next. Try the wooden weapons too. Walk, stop and dash are new too. On the right, under Moves, you can switch back to compare.', feel: 'moonsliver,-,-,leather_boots', fight: 'still', tests: 'running' },
  { id: 'arrow-hits', name: 'Bow: every arrow shows its hit', line: 'Keep shooting at one enemy. The second quick arrow used to land without petals or an effect. Now each one shows its own, in the wood of the bow.', feel: 'willow_bow,wooden_quiver,-,leather_boots', fight: 'still', old: true, said: 'Feels good' },
  { id: 'one-flame', name: 'Fire Pendant: one flame around the blade', line: 'Attack, and PRESS to spin. Blade and trail are one fire with one outline, which the swing drags along. Try the spear, the hammer and a sword too.', feel: 'frostfang,-,fire_pendant,leather_boots', fight: 'still', tests: 'done' },
  { id: 'send', name: 'Sliders: send them to Claude with one press', line: 'Move any slider, then press “Send to Claude” under the sliders on the left. No screenshot or copying needed.', feel: 'moonsliver,silver_knives,-,leather_boots', fight: 'apart' },
  { id: 'woody-hits', name: 'Wooden Sword: hits send off wood chips', line: 'The Wooden Sword now sends off wood chips and pale splinters. Add the Fire Pendant: the chips glow and char. The hit effects are on the right, under Enemy settings.', feel: 'thorn_sword,-,-,leather_boots', fight: 'still' },
  { id: 'spear', name: 'Spear: faster dash', line: 'PRESS and hold for a second, then let go. The dash is there in little more than half the time, and the three stabs are as before.', feel: 'edelweiss_spear,-,-,leather_boots', fight: 'imps', round: 2, old: true, said: 'Feels good' },
  { id: 'calm-fire', name: 'Calmer fire, with sliders', line: 'Keep attacking in every direction, also toward and away from you. The flames stay round when the blade points at you, and every slider of the trail on the left now moves the fire.', feel: 'frostfang,-,fire_pendant,leather_boots', fight: 'still', old: true },
  { id: 'bolt', name: 'Silver Staff bolt: 30 to 50 damage, 1 to 6 enemies', line: 'PRESS for a quick bolt of 30 damage, or hold it for 3 seconds: 50 damage, and up to 6 enemies instead of 1.', feel: 'storm_staff,-,lightning_pendant,leather_boots', fight: 'still', round: 1, said: 'The damage difference from charging is too big' },
  { id: 'windows', name: 'Bag and Patchwork in a small window', line: 'Make the browser window small, then open the bag and the Patchwork.', feel: 'moonsliver,silver_knives,-,leather_boots,finish.buckle', fight: 'still', sews: true },
  { id: 'storm', name: 'Silver Staff: hangs back, then whips through', line: 'Hold left click. Before each hit the staff hangs back, then whips through the enemy: the slash, both ends of the twirl, and the big last hit.', feel: 'storm_staff,-,-,leather_boots', fight: 'still', round: 1, said: 'The twirls need way more clear oomph on the hits' },
  { id: 'smash', name: 'Silver Greatsword smash wind-up', line: 'Keep attacking and watch the fourth hit. The sword goes over the shoulder and far down behind the back before it comes down.', feel: 'frostfang,-,-,leather_boots', fight: 'still', old: true, said: 'Feels good' },
  { id: 'reacts', name: 'Enemy settings', line: 'Hit the enemies, and change how they respond on the right, under Enemy settings.', feel: 'moonsliver,-,-,leather_boots', fight: 'apart', old: true, said: 'Feels good' },
  { id: 'wind', name: 'Wind of swings and slams', line: 'Pick a wind at the top right, then hold left click for the whole combo. Its last hit sends out the ring.', feel: 'bellringer,-,-,leather_boots', fight: 'still', old: true, said: 'Feels good, with Torn gust' },
  { id: 'fire', name: 'Burning weapons', line: 'Stand still, walk, attack, and PRESS to spin. The flames stay on the blade, and a swing leaves its fire in the air. Try other weapons too.', feel: 'frostfang,-,fire_pendant,leather_boots', fight: 'still', old: true, said: 'Feels good' },
  { id: 'side-slashes', name: 'Silver Greatsword side slashes', line: 'Keep attacking. The first two hits sweep low through the enemy and curl up at the end.', feel: 'frostfang,-,-,leather_boots', fight: 'still', old: true, said: 'Feels good' },
  { id: 'pull', name: 'Swings pull you along', line: 'Attack with no dash before the swing: the weapon pulls you as it comes around. Then try the other weapons.', feel: 'frostfang,-,-,leather_boots', fight: 'imps', old: true, said: 'Feels good' },
  { id: 'efficacy', name: 'Patchwork: patches that raise efficacy', line: 'Attack and watch the damage. On the right, under Patches, turn the Sun Button and the Sunflower on and off.', feel: 'moonsliver,silver_knives,fire_pendant,leather_boots,answer.firefly,sun_button,sunflower', fight: 'still' },
  { id: 'hits', name: 'Hit effects, made from weapon and pendant', line: 'Pick a hit effect on the right, under Enemy settings, and hit the enemies. It is made from your weapon and its pendant, so change both.', feel: 'moonsliver,-,-,leather_boots', fight: 'still' },
  { id: 'buckle', name: 'Buckle patch: sword and knives together', line: 'Finish a combo: a free knife flies out and sticks. PRESS to throw a knife: your sword also cuts where it hits.', feel: 'moonsliver,silver_knives,-,leather_boots,finish.buckle', fight: 'imps' },
  { id: 'twirl', name: 'Silver Greatsword: spin while you walk', line: 'PRESS to spin. Walk through them while you turn.', feel: 'frostfang,-,-,leather_boots', fight: 'still' },
  { id: 'lightning', name: 'Lightning Pendant: jumps between enemies', line: 'Hit one enemy. The lightning jumps on to the others.', feel: 'moonsliver,-,lightning_pendant,leather_boots', fight: 'apart' },
  { id: 'numbers', name: 'Damage numbers', line: 'Orange for fire, blue for lightning, green for life. Change the pendant to see each.', feel: 'moonsliver,silver_knives,fire_pendant,leather_boots', fight: 'still', old: true, said: 'The colors of the elements' },
  { id: 'knives', name: 'Throwing knives: they stick and come back', line: 'PRESS to throw a knife. It sticks in the enemy, and comes back after 8 seconds or when the enemy dies.', feel: 'moonsliver,silver_knives,-,leather_boots', fight: 'imps' },
  { id: 'offhands', name: 'Off-hands', line: 'PRESS to use your off-hand.', feel: 'moonsliver,acorn_shield,-,leather_boots', fight: 'imps', old: true },
  { id: 'wartlock', name: 'The Wartlock', line: 'Fight the boss with any gear.', feel: 'moonsliver,silver_knives,-,leather_boots', fight: 'wartlock', old: true },
  { id: 'patchwork', name: 'Patchwork', line: 'Sew it yourself. Your gear and all patches are in the bag.', feel: 'moonsliver,silver_knives,-,leather_boots,finish.buckle', fight: 'still', sews: true, old: true },
];

let puts: ((entry: Fresh) => void) | null = null;
/** For the page itself: how it puts an entry's gear on and brings its enemies and friends. */
export const onTryFresh = (put: (entry: Fresh) => void) => { puts = put; };
/** Puts on an entry's gear, with its enemies and friends, and says what to do. False where there is no such entry, or not this page. */
export function tryFresh(id: string): boolean {
  const entry = FRESH.find(f => f.id === id);
  if (!entry || !puts) return false;
  puts(entry);
  return true;
}

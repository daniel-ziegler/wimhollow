// What of the one list (one-list.ts) can be tried and judged on a phone. The list has a switch at the top for it: "Mobile" shows only these, "Desktop" everything. It is the same list with the same answers, so nothing is asked twice.
// A line belongs here if it opens well on a small screen and fingers are enough to judge it: how something looks, windows, shops, farming, cooking. How a fast weapon feels needs a mouse and keys, so it doesn't.
// Each has what to do in words for fingers, because the line itself often names keys. Change them together.
import { hands } from './hands';
import { FIRST } from './one-list';

export const ON_PHONE: Readonly<Record<string, string>> = {
  'shadow-burst': 'Hold the big sword button and watch the shadow climb up the enemy with each hit, and sink as it fades. At the end of the combo your own shadow towers up and cuts. Does that feel huge? “With a chain” stacks fastest.',
  'light-shared': 'Hold the big sword button in the middle of the group and watch the light grow. You and your friend get a buff when it touches you, and glow more the stronger it is. Does it feel good to light up a whole crowd?',
  'fire-ten': 'Hold the big sword button until enemies wear a crown of flames: those are full. Then keep as many as you can at full. Is it fun to keep them burning?',
  'three-builds': 'Hold the big sword button and watch the flames jump with each Finisher. Then tap “Fire · Change” and pick Shadow: after a Finisher, dash through the enemy with the boots button. Then Radiance, against Ten. Do they feel like three different ways to play?',
  'element-bases': 'Pick an element at the left, then one of its three forms. Which form of each do you want to keep playing?',
  'area-patches': 'Hold the big sword button: your Finisher throws one flame. Then tap Menus, then Patchwork, and bring more Fire into the Candle’s area, until five fly at once.',
  'patch-ideas': 'Tap Menus, then Patchwork, and move things until the layout points at the top go up. Then close it and land Finishers to feel the difference.',
  'new-seekers': 'Tap “Patchwork”, then the Hot Coal on the board to see how many Fire patches it counts, and bring it more of them. Close it and fight. Then try another from the table. Which one made you want to build everything around it?',
  'new-prices': 'Tap “Patchwork”, then the Siphon between your sword and the Crow Feather: one gets weaker, and the other much stronger. Close it, fight, and then put it between other things. What did you like to weaken, and for what?',
  'new-hearts': 'Tap “Patchwork”, drag a heart from the table onto the board, fight, and swap it for another. Tap one to read what it does there. Which do you want, and did you care where it lay?',
  'new-board': 'Fight, then tap “Patchwork”, move a few patches and fight again. Tap one to read what it does right now, and again to turn it. Did moving them change how you fight?',
  'open-sides': 'Drag the Quick Feather so that it speeds up your sword and slows down your boots, and tap it to turn it. Could you tell which sides connect before you tried?',
  'middle-hearts': 'Land a Finisher and watch the heart beat and the bells ring around you. Then tap Menus and Patchwork, and move both: the more goes off beside them, the more they do. In a corner they hardly help.',
  'strong-edge': 'Tap Menus, then Patchwork, and move a patch into the gold notch of your shield, boots or pendant: it works twice as well there. Then swap your weapon with the button at the left and see where its notch is.',
  'pendant-powers': 'Tap your pendant’s button in the fight, then open “Change” at the left and pick the next ability. Which of the six do you want to press again, and which feel flat?',
  'tank-pendants': 'Hit with the big sword button and tap your pendant’s button. Then swap the pendant with the button at the left.',
  'cat-crits': 'Hold the big sword button. A golden star is a critical hit: it sets off your Seed Pod, and that your Echo Shell. Then tap Menus, then Patchwork, tap the Black Cat, and pack more Shadow around it.',
  'last-blow': 'Hit the dazed Tollstorm once with the big sword button. Does it feel like you just beat a boss?',
  'shadow-slash': 'Hold the big sword button and watch the arc behind your blade.',
  'torn-air': 'Dash with the boots button, then hit with the big sword button. Watch the air behind you and the light that goes into your sword.',
  'element-bodies': 'Fight the crowd with the big sword button, then turn to others. Can you tell at a glance who burns the most?',
  'quiet-enemies': 'Watch the group fight, or join in with the big sword button. Can you see each enemy, and what it does next?',
  'busy-fight': 'Fight the crowd with three friends, with the big sword button. Do you always see yourself, and which enemy is about to attack?',
  'pandragon': 'Look at it from all sides: the green spikes grow out of its scales, a mohawk runs from its forehead into them, and it has small tufts on its chest, flanks and tail.',
  'knightshift': 'Watch how he draws back and swings, how his weapons glow only while they are fast, and how his hair and beard flow. The tabs at the left choose his weapon and stage.',
  'damage-sources': 'Fight with the big shield button. Do the big hits stay in front, and is the size right? Tap the camp’s name at the left for “As before”, to compare.',
  'bolt-elements': 'Press the round button with your weapon near the enemies, or hold it for 3 seconds. Then pick Shadow and Wind in the tabs at the left.',
  'three-backpacks': 'Walk to Ondalo, tap the button over him and look at the three backpacks at the top.',
  'name-tags': 'Walk around your friends and read their names, then fight with the big sword button. Then tap the round menu button at the top left and turn off “Names over friends”.',
  'screen-craft': 'Turn your sound on and tap Craft. Then tap it quickly a few times, and once with “All”.',
  'cave': 'Tap the button over the sign and watch the puzzle come up. Then tap “Solve it for me” and watch it sink, and the cave come up in its place.',
  'pull-plants': 'Walk to the glowcaps at the lower left, tap the button over them and keep a finger on the ground to walk: you stay until they plop out, and then go. Then tap the ring in the middle of a pull, and it stops.',
  'last-maps': 'Scroll through his list with your finger, and buy the map to the Nightglass Halberd.',
  'too-hard': 'You have only stone tools. Hit a purple tree and a silver rock: they bounce off, and you read what you need.',
  'starlit-fruits': 'Plant a dewberry or a heartbeet in the empty garden plot. Then tap a Starlit Fruit in your bar and use it on the plant.',
  'ghost-gardener': 'Stand beside the garden and watch: your ghost harvests what is ripe, plants it again and puts it all into the chest.',
  'garden-feel': 'With your sound on, tap Pick over the heartbeets. Then plant seeds, fill your pail at the pond and water them. “Garden sounds” at the left turns them off.',
  'big-harvest': 'Pick the four heartbeets in front of you, the huge one too. Then tap Menus and Professions, and pick any one more for Farming.',
  'professions-found': 'Tap Take at the acorn in front of you, then tap Menus and Professions. From level 4 on, open “Everything you can gather” at the bottom and tap a picture for more about it.',
  'gathering-levels': 'Tap Menus and Professions, and pick one for Gathering at each level and any one more at 16. Then go chop and mine.',
  'hold-to-eat': 'Tap the plain Nutshell Pie in your bar and hold the button over your head until its ring is full. Then eat the tasty one: the card says what it takes the place of.',
  'spirit-salt': 'Walk up to the cooking station and pick three plants. Press + in the row for Spirit salt below them and watch the chances change. Then cook.',
  'simpler-cooking': 'Cook a dish at the station and look at its chances. Then choose the same plants again and add spices. In the pan, flip it when the ring closes.',
  'screen-inventory': '',
};

/** What matters most on a phone, beside what does everywhere (`FIRST`). */
const FIRST_HERE: readonly string[] = ['last-maps', 'screen-inventory'];

export type Kind = 'mobile' | 'desktop';
const KEEPS = 'wimhollow-list-for';
const stored = (): string | null => { try { return localStorage.getItem(KEEPS); } catch { return null; } };
/** What this device shows: what somebody chose on it, or else what fits it. */
let kind: Kind | null = null;
export const listFor = (): Kind => { if (!kind) { const was = stored(); kind = was === 'mobile' || was === 'desktop' ? was : hands.touch && Math.min(innerWidth, innerHeight) < 600 ? 'mobile' : 'desktop'; } return kind; };
export function showFor(next: Kind) { kind = next; try { localStorage.setItem(KEEPS, next); } catch { /* only until the page closes then */ } }
export const fitsPhone = (f: { readonly id: string }) => f.id in ON_PHONE;
export const inList = (f: { readonly id: string }) => listFor() === 'desktop' || fitsPhone(f);
/** Whether it is asked first, and counted in the bar. Everything else is folded. */
export const isFirst = (f: { readonly id: string }) => FIRST.includes(f.id) || (listFor() === 'mobile' && FIRST_HERE.includes(f.id));
/** In the order in which it is asked: what matters most first, and otherwise as it was. */
export const inOrder = <F extends { readonly id: string }>(all: readonly F[]): F[] => [...all.filter(isFirst), ...all.filter(f => !isFirst(f))];

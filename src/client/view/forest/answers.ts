// How enemies, what people build, rain and the night answer blows. Only for looks.
// Each of these is a few more numbers for something that is drawn anyway, so there is no new thing to draw, and nothing runs while nobody fights. The sliders are for /?test=land-foes, and 0 turns one off.
import { tuned } from '../../tune';

export const MORE = tuned('leather_boots', 'How enemies, rain and lamps answer', { shines: 1, plows: 1, pools: 1, drips: 1, steam: 1, scatter: 1, flicker: 1 }, {
  shines: ['Elements light up enemies, walls and stones', 0, 2.5], plows: ['Enemies you knock back part the plants', 0, 1], pools: ['Blows splash in puddles', 0, 1], drips: ['Wet trees and walls drip when struck', 0, 2],
  steam: ['Fire steams on water and in rain', 0, 2], scatter: ['Fireflies scatter from blows', 0, 2], flicker: ['Lamps and fires duck in the wind', 0, 2],
});

/** How trees and rocks take a blow, for /?test=land-cuts. drag: how long the blade drags in them, where 1 is about a tenth of a second for a sword. marks: how many seconds a cut stays. */
export const TAKEN = tuned('leather_boots', 'How trees and rocks take a blow', { drag: 1, marks: 2.6, leaves: 1 }, {
  drag: ['The blade drags through wood and along stone', 0, 2.5], marks: ['Cuts in bark and rock stay for, in seconds', 0, 8], leaves: ['Elements change the leaves that fly off', 0, 1],
});

/** What passes through the plants by itself, for /?test=land-embers. */
export const PASSES = tuned('leather_boots', 'Plants around burning and defeated enemies', { foes: 1, falls: 1 }, {
  foes: ['Burning enemies light the plants they run through', 0, 2], falls: ['A defeated enemy parts the plants', 0, 2],
});

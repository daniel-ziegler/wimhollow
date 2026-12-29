// How the land answers blows and effects: water, grass, the plants that an element goes through, and the flapkins. Only for looks.
// Each of these is a few more numbers for something that is drawn anyway, so there is no new thing to draw, and nothing runs while nobody fights. The sliders are for /?test=land-answers, and 0 turns one off.
import { tuned } from '../../tune';

export const ANSWERS = tuned('leather_boots', 'How the land answers', { splashes: 1, mirrors: 1, dust: 1, pressed: 1, cut: 3, grows: 1, flees: 1 }, {
  splashes: ['Rings and drops on water', 0, 1], mirrors: ['Elements shine on water', 0, 2.5], dust: ['Dust fits the ground', 0, 1], pressed: ['Slams press grass flat, seconds', 0, 4], cut: ['Bits of plants off a swing', 0, 10],
  grows: ['Plants rise with Life, sink with Shadow', 0, 2], flees: ['Flapkins fly from blows', 0, 1],
});
/** The sliders as the shaders get them: how far plants rise or sink, and the shine on water. */
export const answers = { get x() { return ANSWERS.grows; }, get y() { return ANSWERS.mirrors; } };
/** How tall a plant stands while something green (Life) or violet (Shadow) of kindle.ts goes through it, next to its own height. */
export const RISEN_GLSL = /* glsl */`uniform vec2 uAnswers;
float risen(vec4 k) { return 1. + uAnswers.x*(.5*smoothstep(.06, .34, k.g - max(k.r, k.b)) - .3*smoothstep(.05, .22, min(k.r, k.b) - k.g)); }`;

/** What lies underfoot, as far as a blow can tell. `wet`: any ground on a rainy day. */
export type Ground = 'water' | 'snow' | 'sand' | 'wet' | 'land';

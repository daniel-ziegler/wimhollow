// Nothing that is drawn on a flat shape may still show where that shape ends, or it looks cut off by an invisible box.
// So the shape gets room to spare around what is on it, and `room` lets whatever comes too close to its edge fade out before it. New paints on a flat shape need both. "npm run cut-off" finds those that forgot.
/** For a fragment shader, to multiply the strength of a paint with. at: where on the shape, from -1 to 1 both ways. It is 1 nearly everywhere, and 0 at the edge. */
export const ROOM = /* glsl */`float room(vec2 at) { vec2 e = clamp((1. - abs(at))/max(fwidth(at)*2., vec2(.05)) - .5, 0., 1.); return e.x*e.y; }`;
/** How much larger than what is on it a shape should be at least. */
export const SPARE = 1.15;

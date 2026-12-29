// What the painted pictures of the mountain cover, as in concept/picture.js, which paints them: tiles right and up on the screen from its middle, points for each tile, how many pictures, and how many points of its neighbors each one has at its sides.
export const PICTURE = { left: -33, right: 33, top: 32.5, bottom: -28.5, px: 96, cols: 4, rows: 4, pad: 56 } as const;
/** Pictures that belong together. u, v: where their middle lies in the mountain's tiles. */
export interface Sheet { readonly name: string; readonly u: number; readonly v: number; readonly left: number; readonly right: number; readonly top: number; readonly bottom: number; readonly px: number; readonly cols: number; readonly rows: number; readonly pad: number; /** How high its flat ground lies, on the larger mountain. */ readonly y?: number }
/** The first part of the mountain, whose land goes on past its pictures, so that clouds cover their edges. Each area around it is an island with pictures of its own, see areas.ts. */
export const FIRST: Sheet = { name: '', u: 0, v: 0, ...PICTURE };
/** The camera looks down at 40 degrees: how tall an upright tile and one along the ground are on the screen. */
export const COS = Math.cos(40 * Math.PI / 180), SIN = Math.sin(40 * Math.PI / 180);
/** What the screen shows, in the same tiles: its middle and its size. */
export interface Seen { u: number; s: number; wide: number; tall: number }

/** A color of the mountain in the light there. In the orange light of the evening snow would look like sand, so it turns rosy instead, and a lamp doesn't blind on it. */
export const SNOWLIGHT_GLSL = /* glsl */`
vec3 mountainLight(vec3 c, vec3 k) { float white = smoothstep(.25, .7, dot(c, vec3(.3, .6, .1))), most = max(k.r, max(k.g, k.b));
  k = mix(k, vec3(most, mix(k.g, most, .46), mix(k.b, most, .64)), step(k.b, k.r)*mix(.3, 1., white)); k /= 1. + max(0., most - .8)*.75*white; return inLight(c, k); }`;

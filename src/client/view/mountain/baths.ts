// People in the low pools of the Hot Springs: how high the stone under them is, how deep they sink, how they climb over the rim, and what the water does around them (water.ts).
// Everything follows from where they stand, so it is the same for friends, for whoever comes back in a pool, and for someone who stops halfway.
import * as THREE from 'three';
import { shoreAt, POOL, RIM } from '../../../rules/pools';
import { onMountain } from '../../../rules/mountain';
import { between } from '../../../rules/numbers';
import { RISE } from './rise';

/** How far below the water their feet are, in tiles: it comes up to right below their eyes. */
const DEEP = 0.88;
export interface Bath { /** What they stand on, without how deep they are in it. */ high: number; /** From 0 to 1, where the water reaches their eyes. */ sunk: number; /** How far over the rim they are: 0 on either side and 1 on top. */ climbs: number; /** 0 as the climb begins outside, and 1 once they are in. */ along: number; /** How far down they are, in tiles. */ down: number }
/** Only for places on the larger mountain. null where there is no pool. */
export function bathAt(x: number, z: number): Bath | null {
  const d = shoreAt(x, z); if (d <= RIM.from) return null;
  const sunk = between(-0.05, RIM.sunk, d), up = between(RIM.from, RIM.top, d);
  return { high: POOL.rim * up + (POOL.water - POOL.rim) * between(RIM.top, 0.15, d), sunk, climbs: up * (1 - sunk), along: between(RIM.from, RIM.sunk, d), down: DEEP * sunk };
}

const MOST = 6;
/** Who is in the water near you, for its shader: where, in the numbers of its picture, how deep from 0 to 1, and how much they move. */
export const BATHERS = { value: Array.from({ length: MOST }, () => new THREE.Vector4()) };
let found = 0;
export const clearBathers = () => { for (let i = 0; i < found; i++) BATHERS.value[i]!.z = 0; found = 0; };
export function addBather(x: number, z: number, sunk: number, moves: number) { if (found >= MOST) return; const { u, v } = onMountain(x, z); BATHERS.value[found++]!.set(u, v - POOL.water * RISE, sunk, moves); }
/** In the water's shader, where `c` is its color so far, `at` the place and `t` the time. Their coat shows through as a soft dark shape, the water closes around them in a pale line, and rings go out, more of them as they wade. */
export const BATHERS_GLSL = /* glsl */`for (int i = 0; i < ${MOST}; i++) { vec4 who = uBathers[i]; if (who.z <= 0.) continue; vec2 r = at - who.xy; float e = length(r); if (e > 2.6) continue;
      float rough = (ns(at*6. + vec2(t*.5, -t*.35)) - .5)*.09, body = e + rough;
      vec2 low = r - vec2(0., .36); c = mix(c, c*vec3(.50, .66, .78), (1. - smoothstep(.10, .66, length(low*vec2(1.15, .9)) + rough))*.7*who.z);
      float wave = sin(e*9.5 - t*3.4 + ns(at*1.8)*1.4); c = mix(c, vec3(.88, .985, .96), smoothstep(.35, 1., wave)*exp(-e*1.55)*smoothstep(.25, .5, e)*(.34 + .5*who.w)*who.z);
      c = mix(c, vec3(.97, 1., .985), (1. - smoothstep(.015, .07, abs(body - .285 - .02*sin(t*1.7))))*(.42 + .3*who.w)*who.z); }`;

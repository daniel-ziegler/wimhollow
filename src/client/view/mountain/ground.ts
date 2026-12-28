// How high the ground of the mountain is, where its snow lies, and what the drawing needs to know about both. The rules only know where people can walk.
import * as THREE from 'three';
import { again } from '../decoded';
import { fromMountain, GATE, isBeyond, onMountain } from '../../../rules/mountain';
import { HIGHS } from '../market/heights';
import picture from './pictures/ground.webp';

/** What the ground's picture covers: tiles right and down on the screen, as WHOLE in concept/picture.js. */
export const GRID = { left: -30, back: -40, each: 0.1, wide: 1940, deep: 840 } as const;
const { left, back, each, wide, deep } = GRID;

/** For the shadows of people, which lie on the ground: see ink.ts. */
export const HEIGHTS = { ...HIGHS.values, uHeights: { value: null as THREE.Texture | null }, uHasHeights: { value: 0 } };
export const HEIGHTS_GLSL = /* glsl */`uniform sampler2D uHeights; uniform float uHasHeights; ${HIGHS.glsl}
/** How high the ground is that something stands on. It is flat everywhere but on the mountain and in the ruined market. */
float standsOn(vec2 p) { float low = inRuins(p); if (low != 0. || uHasHeights < .5) return low; vec2 d = p - vec2(${GATE.x.toFixed(2)}, ${GATE.z.toFixed(2)}); float u = ${GATE.u.toFixed(2)} + dot(d, vec2(.7431, -.6691)), v = ${GATE.v.toFixed(2)} + dot(d, vec2(.6691, .7431));
  if (v > ${(GATE.v + 2).toFixed(1)} || u < ${left.toFixed(1)} || u > ${(left + wide * each).toFixed(1)}) return 0.; return texelFetch(uHeights, clamp(ivec2(vec2(u - ${left.toFixed(1)}, v - ${back.toFixed(1)})/${each}), ivec2(0), ivec2(${wide - 1}, ${deep - 1})), 0).r; }`;

let high: Float32Array | null = null, snow: Uint8Array | null = null, sunny: Uint8Array | null = null, asked: Promise<void> | undefined;

async function load() {
  const data = await (await fetch(picture)).blob(), image = await createImageBitmap(data, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(wide, deep * 2), pen = canvas.getContext('2d', { willReadFrequently: true })!, n = wide * deep;
  pen.drawImage(image, 0, 0); image.close();
  const dots = pen.getImageData(0, 0, wide, deep * 2).data, y = new Float32Array(n), white = new Uint8Array(n), sun = new Uint8Array(n);
  // In red and green how high it is, in thousandths of a tile from 12 below. Under that where the sun reaches, and the snow.
  for (let k = 0; k < n; k++) { y[k] = (dots[k * 4]! * 256 + dots[k * 4 + 1]!) / 1000 - 12; sun[k] = dots[(k + n) * 4]!; white[k] = dots[(k + n) * 4 + 1]! > 128 ? 1 : 0; }
  high = y; snow = white; sunny = sun;
  const texture = new THREE.DataTexture(y, wide, deep, THREE.RedFormat, THREE.FloatType);
  texture.needsUpdate = true;
  HEIGHTS.uHeights.value = texture; HEIGHTS.uHasHeights.value = 1;
}
/** Loads it once, for land with the mountain. */
export const groundReady = () => (asked ??= again(load));
export const hasGround = () => high !== null;

/** Between four points of a list. */
function read(list: ArrayLike<number>, u: number, v: number) {
  const a = Math.min(wide - 1.001, Math.max(0, (u - left) / each - 0.5)), b = Math.min(deep - 1.001, Math.max(0, (v - back) / each - 0.5)), i = Math.floor(a), j = Math.floor(b), x = a - i, y = b - j, k = j * wide + i;
  return (list[k]! * (1 - x) + list[k + 1]! * x) * (1 - y) + (list[k + wide]! * (1 - x) + list[k + wide + 1]! * x) * y;
}
/** In the mountain's own tiles. Far below 0 are the clouds. */
export const highIn = (u: number, v: number) => (high ? read(high, u, v) : 0);
export const snowIn = (u: number, v: number) => snow !== null && read(snow, u, v) > 0.9;
export const sunIn = (u: number, v: number) => (sunny ? read(sunny, u, v) / 255 : 1);

const FOOT = 0.16; // evens out the steps of the stairs
/** How high someone stands on the mountain or its bridges or in the ruined market, and 0 in the forest. */
export function heightAt(x: number, z: number) {
  const low = HIGHS.at(x, z);
  if (low !== 0) return low;
  if (!high) return 0;
  const { u, v } = onMountain(x, z);
  if (v > GATE.v + 2 || (!isBeyond(x, z) && Math.abs(u - GATE.u) > 2)) return 0;
  let sum = 0;
  for (const [a, b] of [[0, 0], [FOOT, 0], [-FOOT, 0], [0, FOOT], [0, -FOOT]] as const) sum += Math.max(-1.2, highIn(u + a, v + b));
  return sum / 5;
}
/** How high the ground is that you stand on, which everything that features draw is lifted by (`View.lift`). */
export const yours = { lift: 0 };
/** How much higher or lower than your own ground a place is, for something that a feature draws there. 0 in the forest. */
export const aboveYou = (x: number, z: number) => (high || yours.lift !== 0 ? heightAt(x, z) - yours.lift : 0);
export { fromMountain, onMountain };

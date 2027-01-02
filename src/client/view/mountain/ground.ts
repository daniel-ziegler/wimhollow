// How high the ground of the mountain is, where its snow lies, and what the drawing needs to know about both. The rules only know where people can walk.
import { bridgeHigh, builtAt } from '../decks';
import { bathAt } from './baths';
import * as THREE from 'three';
import { again } from '../decoded';
import type { WorldMap } from '../../../rules/map';
import { CLIMB_BRIDGE, fromMountain, GATE, mountainOf, onMountain } from '../../../rules/mountain';
import { DISC_GLSL, DISC_VALUES, discAt } from '../discs';
import { highs, HIGHS } from '../market/heights';
import climbPicture from './pictures/climb-ground.webp';
import picture from './pictures/ground.webp';

/** What the ground's picture covers: tiles right and down on the screen, as WHOLE in concept/picture.js. */
interface Grid { readonly left: number; readonly back: number; readonly each: number; readonly wide: number; readonly deep: number }
const ISLANDS: Grid = { left: -30, back: -40, each: 0.1, wide: 1940, deep: 840 };
/** The same for the larger mountain, as CLIMB_WHOLE there. */
const CLIMB: Grid = { left: -270, back: -312, each: 0.2, wide: 2900, deep: 1680 };
/** The mountain of the land that is drawn. A page only ever draws one kind. */
let grid = ISLANDS, mine = mountainOf({});
/** What a page draws: the larger mountain, or the small islands of every older land. */
export const isClimb = () => grid === CLIMB;
/** Past the end of the forest, on the mountain that is drawn. */
export const isUpThere = (x: number, z: number) => mine.isBeyond(x, z);

/** For the shadows of people, which lie on the ground: see ink.ts. */
export const HEIGHTS = { ...HIGHS.values, ...DISC_VALUES, uHeights: { value: null as THREE.Texture | null }, uHasHeights: { value: 0 }, uGrid: { value: new THREE.Vector4() }, uGridSize: { value: new THREE.Vector4() } };
const say = () => { const { left, back, each, wide, deep } = grid; HEIGHTS.uGrid.value.set(left, back, each, isClimb() ? 1 : 0); HEIGHTS.uGridSize.value.set(wide, deep, 0, 0); };
say();
export const HEIGHTS_GLSL = /* glsl */`uniform sampler2D uHeights; uniform float uHasHeights; uniform vec4 uGrid, uGridSize; ${HIGHS.glsl} ${DISC_GLSL}
/** A place in the mountain's own tiles, and whether it is up there. */
vec2 inHill(vec2 p, out bool up) { vec2 d = p - vec2(${GATE.x.toFixed(2)}, ${GATE.z.toFixed(2)}); float u = ${GATE.u.toFixed(2)} + dot(d, vec2(.7431, -.6691)), v = ${GATE.v.toFixed(2)} + dot(d, vec2(.6691, .7431));
  up = uGrid.w < .5 ? v < ${(GATE.v + 2).toFixed(1)} : v < ${CLIMB_BRIDGE.line.toFixed(1)} || (v < ${(CLIMB_BRIDGE.foot.v + 0.4).toFixed(2)} && abs(u - ${CLIMB_BRIDGE.foot.u.toFixed(2)} - (v - ${CLIMB_BRIDGE.foot.v.toFixed(2)})*${((CLIMB_BRIDGE.ends.u - CLIMB_BRIDGE.foot.u) / (CLIMB_BRIDGE.ends.v - CLIMB_BRIDGE.foot.v)).toFixed(4)}) < 2.2);
  return vec2(u, v); }
/** Whether somewhere is on the painted mountain. */
bool onHill(vec2 p) { if (uHasHeights < .5) return false; bool up; inHill(p, up); return up; }
/** How high the ground is that something stands on. It is flat everywhere but on the mountain and in the ruined market. */
float standsOn(vec2 p) { float disc = onDisc(p); if (disc > 0.) return disc; float low = inRuins(p); if (low != 0. || uHasHeights < .5) return low;
  bool up; vec2 at = inHill(p, up); float u = at.x, v = at.y;
  if (!up || u < uGrid.x || u > uGrid.x + uGridSize.x*uGrid.z) return 0.; return highOf(texelFetch(uHeights, clamp(ivec2((vec2(u, v) - uGrid.xy)/uGrid.z), ivec2(0), ivec2(uGridSize.xy) - 1), 0).rg); }`;

/** In thousandths of a tile from 12 below. */
let high: Uint16Array<ArrayBuffer> | null = null, snow: Uint8Array | null = null, asked: Promise<void> | undefined;

/** Over a megabyte, which would otherwise hold up what the beginning shows. Where somebody begins up there, the loading screen waits for it (`missing` in mountain.ts). */
async function load() {
  const { wide, deep } = grid, data = await (await fetch(isClimb() ? climbPicture : picture, { priority: 'low' })).blob(), image = await createImageBitmap(data, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(wide, deep * 2), pen = canvas.getContext('2d', { willReadFrequently: true })!, n = wide * deep;
  pen.drawImage(image, 0, 0); image.close();
  const dots = pen.getImageData(0, 0, wide, deep * 2).data, y = new Uint16Array(n), white = new Uint8Array(n);
  // In red and green how high it is, in thousandths of a tile from 12 below. Under that, in green, the snow.
  for (let k = 0; k < n; k++) { y[k] = dots[k * 4]! * 256 + dots[k * 4 + 1]!; white[k] = dots[(k + n) * 4 + 1]! > 128 ? 1 : 0; }
  high = y; snow = white;
  const texture = highs(y, wide, deep);
  HEIGHTS.uHeights.value = texture; HEIGHTS.uHasHeights.value = 1;
}
/** Loads it once, for land with the mountain. */
export const groundReady = (map?: WorldMap) => {
  if (map && !asked) { grid = map.mountain === 'climb' ? CLIMB : ISLANDS; mine = mountainOf(map); say(); }
  return (asked ??= again(load));
};
export const hasGround = () => high !== null;

/** Between four points of a list. */
function read(list: ArrayLike<number>, u: number, v: number) {
  const { left, back, each, wide, deep } = grid;
  const a = Math.min(wide - 1.001, Math.max(0, (u - left) / each - 0.5)), b = Math.min(deep - 1.001, Math.max(0, (v - back) / each - 0.5)), i = Math.floor(a), j = Math.floor(b), x = a - i, y = b - j, k = j * wide + i;
  return (list[k]! * (1 - x) + list[k + 1]! * x) * (1 - y) + (list[k + wide]! * (1 - x) + list[k + wide + 1]! * x) * y;
}
/** In the mountain's own tiles. Far below 0 are the clouds. */
export const highIn = (u: number, v: number) => (high ? read(high, u, v) / 1000 - 12 : 0);
export const snowIn = (u: number, v: number) => snow !== null && read(snow, u, v) > 0.9;
/** How much of a rainy day comes down as snow where you are, from 0 to 1. features/rain.ts works it out, and the snow and the sound of the rain go by it. */
export const snowfall = { much: 0 };
/** How much of the ground around a place lies under snow, from 0 to 1. Cliffs, water and the air beyond the edge count for nothing, or it would rain on a white ledge. */
export function snowyAround(x: number, z: number) {
  if (!snow || !mine.isBeyond(x, z)) return 0;
  const { u, v } = onMountain(x, z);
  let white = 0, all = 0;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    const a = u + i * 3, b = v + j * 3;
    if (mine.roomIn(a, b) <= 0) continue;
    all++; if (snowIn(a, b)) white++;
  }
  return all ? white / all : 0;
}
export const onSnow = (x: number, z: number) => { if (!snow || !mine.isBeyond(x, z)) return false; const { u, v } = onMountain(x, z); return snowIn(u, v); };

const FOOT = 0.16; // evens out the steps of the stairs
/** How high someone stands on what people built, or on the mountain or its bridges or in the ruined market, and 0 in the forest. */
/** story: of whom it is about, or left out for you and for what is on the ground. */
export const heightAt = (x: number, z: number, story?: number) => (story ? 0 : discAt(x, z)) || groundAt(x, z) + builtAt(x, z, story);
/** The same without the round stones of the puzzles. */
export function groundAt(x: number, z: number) {
  const low = HIGHS.at(x, z);
  if (low !== 0) return low;
  if (!high) return 0;
  const { u, v } = onMountain(x, z);
  if (isClimb() ? !mine.isBeyond(x, z) : v > GATE.v + 2 || (!mine.isBeyond(x, z) && Math.abs(u - GATE.u) > 2)) return 0;
  const bath = isClimb() ? bathAt(x, z) : null; if (bath) return bath.high;
  let sum = 0;
  for (const [a, b] of [[0, 0], [FOOT, 0], [-FOOT, 0], [0, FOOT], [0, -FOOT]] as const) sum += Math.max(-1.2, highIn(u + a, v + b));
  return sum / 5;
}
/** How high the ground is that you stand on, which everything that features draw is lifted by (`View.lift`). */
export const yours = { lift: 0 };
/** How much higher or lower than your own ground a place is, for something that a feature draws there. 0 in the forest, except on a bridge, which lifts whatever is on it and never the picture. */
export const aboveYou = (x: number, z: number) => (high || yours.lift !== 0 ? heightAt(x, z) - yours.lift : 0) + bridgeHigh(x, z);
export { fromMountain, onMountain };

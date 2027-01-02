// How high the ground of the ruined market is. The rules only know where people can walk. mountain/ground.ts asks here first.
import * as THREE from 'three';
import { fromMarket, marketOf, onMarket } from '../../market-place';
import type { MarketShape } from '../../../rules/market';
import { again } from '../decoded';
import usual from './pictures/ground.webp';
import large from './pictures-divided/ground.webp';
import mended from './pictures-divided/mended-ground.webp';

/** What the picture covers: as the rules' grid, but twice as fine. */
let left = 0, back = 0, each = 0.1, wide = 0, deep = 0;
const values = { uRuins: { value: null as THREE.Texture | null }, uHasRuins: { value: 0 }, /** Where its first square begins. */ uRuinsFrom: { value: new THREE.Vector2() }, /** Its middle on the map. */ uRuinsAt: { value: new THREE.Vector2() } };
/** In thousandths of a tile from 12 below. Kept so, it takes half the room that whole numbers with a fraction do, here and on the graphics chip. */
let high: Uint16Array<ArrayBuffer> | null = null, asked: Promise<void> | undefined;

/** Such heights as a picture for the paints, which read them with `highOf`. The smaller half of each number comes first. */
export function highs(list: Uint16Array<ArrayBuffer>, wide: number, deep: number) {
  const texture = new THREE.DataTexture(new Uint8Array(list.buffer), wide, deep, THREE.RGFormat); texture.needsUpdate = true;
  return texture;
}

async function load(shape: MarketShape, rebuilt = false) {
  const { grid } = marketOf(shape), picture = rebuilt ? mended : shape === 'large' ? large : usual;
  left = grid.left; back = grid.back; each = grid.each / 2; wide = grid.wide * 2; deep = grid.deep * 2;
  const image = await createImageBitmap(await (await fetch(picture, { priority: 'low' })).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), pen = new OffscreenCanvas(wide, deep).getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0); image.close();
  // In red and green, in thousandths of a tile from 12 below.
  const dots = pen.getImageData(0, 0, wide, deep).data, y = new Uint16Array(wide * deep);
  for (let k = 0; k < y.length; k++) y[k] = dots[k * 4]! * 256 + dots[k * 4 + 1]!;
  high = y;
  const texture = highs(y, wide, deep);
  values.uRuins.value?.dispose(); values.uRuins.value = texture; values.uRuinsFrom.value.set(left, back); values.uHasRuins.value = 1; const { x, z } = fromMarket(0, 0); values.uRuinsAt.value.set(x, z);
}
/** Loads it once, for land with the market. */
export const marketGround = (shape: MarketShape) => (asked ??= again(() => load(shape)));
/** The other ground once half of the city stands again, or the first one. */
export const changeGround = (shape: MarketShape, rebuilt: boolean) => { asked = again(() => load(shape, rebuilt)); };
export const hasMarketGround = () => high !== null;

export const HIGHS = {
  values,
  glsl: /* glsl */`uniform sampler2D uRuins; uniform float uHasRuins; uniform vec2 uRuinsFrom, uRuinsAt;
float highOf(vec2 halves) { vec2 b = floor(halves*255. + .5); return (b.y*256. + b.x)/1000. - 12.; }
float inRuins(vec2 p) { if (uHasRuins < .5) return 0.; vec2 d = p - uRuinsAt; ivec2 at = ivec2(floor((vec2(dot(d, vec2(.7431, -.6691)), dot(d, vec2(.6691, .7431))) - uRuinsFrom)/.1)), size = textureSize(uRuins, 0);
  return at.x < 0 || at.y < 0 || at.x >= size.x || at.y >= size.y ? 0. : highOf(texelFetch(uRuins, at, 0).rg); }`,
  /** How high someone stands there. 0 everywhere else. */
  at(x: number, z: number): number {
    if (!high) return 0;
    const { r, u } = onMarket(x, z), a = (r - left) / each - 0.5, b = (u - back) / each - 0.5, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, k = j * wide + i;
    if (i < 0 || j < 0 || i >= wide - 1 || j >= deep - 1) return 0;
    const from = (n: number) => high![n]! - 12_000; // taken off first, so that level ground is exactly 0
    return ((from(k) * (1 - f) + from(k + 1) * f) * (1 - g) + (from(k + wide) * (1 - f) + from(k + wide + 1) * f) * g) / 1000;
  },
};

// How high the ground of the ruined market is. The rules only know where people can walk. mountain/ground.ts asks here first.
import * as THREE from 'three';
import { fromMarket, MARKET_GRID, onMarket } from '../../../rules/market';
import { again } from '../decoded';
import picture from './pictures/ground.webp';

/** What the picture covers: as the rules' grid, but twice as fine. */
const { left, back } = MARKET_GRID, each = MARKET_GRID.each / 2, wide = MARKET_GRID.wide * 2, deep = MARKET_GRID.deep * 2;
const values = { uRuins: { value: null as THREE.Texture | null }, uHasRuins: { value: 0 } }, middle = fromMarket(0, 0), n = (v: number) => v.toFixed(2);
let high: Float32Array | null = null, asked: Promise<void> | undefined;

async function load() {
  const image = await createImageBitmap(await (await fetch(picture)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), pen = new OffscreenCanvas(wide, deep).getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0); image.close();
  // In red and green, in thousandths of a tile from 12 below.
  const dots = pen.getImageData(0, 0, wide, deep).data, y = new Float32Array(wide * deep);
  for (let k = 0; k < y.length; k++) y[k] = (dots[k * 4]! * 256 + dots[k * 4 + 1]!) / 1000 - 12;
  high = y;
  const texture = new THREE.DataTexture(y, wide, deep, THREE.RedFormat, THREE.FloatType);
  texture.needsUpdate = true;
  values.uRuins.value = texture; values.uHasRuins.value = 1;
}
/** Loads it once, for land with the market. */
export const marketGround = () => (asked ??= again(load));
export const hasMarketGround = () => high !== null;

export const HIGHS = {
  values,
  glsl: /* glsl */`uniform sampler2D uRuins; uniform float uHasRuins;
float inRuins(vec2 p) { if (uHasRuins < .5) return 0.; vec2 d = p - vec2(${n(middle.x)}, ${n(middle.z)}); ivec2 at = ivec2(floor((vec2(dot(d, vec2(.7431, -.6691)), dot(d, vec2(.6691, .7431))) - vec2(${n(left)}, ${n(back)}))/${n(each)}));
  return at.x < 0 || at.y < 0 || at.x >= ${wide} || at.y >= ${deep} ? 0. : texelFetch(uRuins, at, 0).r; }`,
  /** How high someone stands there. 0 everywhere else. */
  at(x: number, z: number): number {
    if (!high) return 0;
    const { r, u } = onMarket(x, z), a = (r - left) / each - 0.5, b = (u - back) / each - 0.5, i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, k = j * wide + i;
    if (i < 0 || j < 0 || i >= wide - 1 || j >= deep - 1) return 0;
    return (high[k]! * (1 - f) + high[k + 1]! * f) * (1 - g) + (high[k + wide]! * (1 - f) + high[k + wide + 1]! * f) * g;
  },
};

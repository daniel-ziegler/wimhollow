// The path of flat stones: a repeating pattern of them, painted ahead by scripts/rocks/slab.js in the look of the big rocks and laid onto the ground.
// Each stone lies there whole or not at all, so the edges of the path are uneven. Becca chose this look.
import * as THREE from 'three';
import { pictureAt } from '../decoded';
import ids from './slab-ids.png';
import painted from './slabs.webp';

/** How many stones the pattern has each way, and after how many tiles it repeats. "node scripts/rocks/paint.mjs slabs ids" paints it again after a change. */
export const ACROSS_PATTERN = 10, PERIOD = 8.6;

/** The pictures for a shader. Until they are here, no stones show. bare: land that has none. */
export function slabPictures(bare = false) {
  const none = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t as THREE.Texture; };
  const all = { uSlabs: { value: none() }, uSlabIds: { value: none() } };
  const fetch = (into: { value: THREE.Texture }, url: string, set: (t: THREE.Texture) => void) => void pictureAt(url).then(t => {
    t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; set(t); t.needsUpdate = true; into.value.dispose(); into.value = t;
  });
  if (bare) return all;
  fetch(all.uSlabs, painted, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.premultiplyAlpha = true; });
  fetch(all.uSlabIds, ids, t => { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; });
  return all;
}

/** Needs the paint's TURF. */
export const SLABS = /* glsl */`uniform sampler2D uSlabs, uSlabIds;
/** The middle of the last stone asked for. */
vec2 slabMiddle = vec2(0.);
/** The stone at a place, its color already multiplied by how much it covers. Its shadow is black that covers a part. */
vec4 slab(vec2 p) {
  vec2 uv = p/${PERIOD.toFixed(2)}; vec4 stone = texture(uSlabs, uv); vec3 id = texture(uSlabIds, uv).rgb;
  // The path passes a stone's middle, not the spot, so none is cut. Some reach further out than others.
  slabMiddle = p + (fract(id.rg*255./256. - uv + .5) - .5)*${PERIOD.toFixed(2)};
  return stone*step(.84 - .68*id.b, stony(slabMiddle)); }`;

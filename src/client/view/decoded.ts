// Fetches a picture for the graphics chip and has the browser take it apart beside the game. An ordinary image is only taken apart when it is first drawn, and a large one stops the picture for that long.
import * as THREE from 'three';

/** premultiply: for pictures with clear parts, as `premultiplyAlpha` of a texture. Set `flipY` to false, because the rows are not turned over. */
export async function decoded(url: string, premultiply: boolean): Promise<THREE.Texture> {
  let texture: THREE.Texture;
  try {
    const bitmap = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: premultiply ? 'premultiply' : 'none', colorSpaceConversion: 'none' });
    texture = new THREE.Texture(bitmap); texture.addEventListener('dispose', () => bitmap.close());
  } catch { texture = await new THREE.TextureLoader().loadAsync(url); } // older browsers, and pages that may not fetch
  texture.premultiplyAlpha = premultiply; texture.needsUpdate = true;
  return texture;
}
/** Lets the browser draw a picture first, between two pieces of work that would stop one together. */
export const breath = () => new Promise<void>(done => setTimeout(done, 20));

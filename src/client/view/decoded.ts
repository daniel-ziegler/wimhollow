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

const AT_ONCE = 2 ** 21; // bytes for each picture
/** Sends a large picture to the graphics chip a few rows at a time, because all of it together holds up the game for a moment. Nothing may draw with it until `next` says that all of it is there. */
export class Rows {
  private readonly from: THREE.Texture;
  private row = -1;
  /** Only for pictures that were taken apart ahead (`Rows.fits`). */
  constructor(private readonly to: THREE.Texture) { this.from = new THREE.Texture(to.image); to.source.dataReady = to.mipmapsAutoUpdate = false; }
  static fits({ image }: THREE.Texture) { return typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap; }
  /** Call once for each picture of the game. True once all of it is there. */
  next(renderer: THREE.WebGLRenderer): boolean {
    const { from, to, row } = this, { width, height } = to.image as ImageBitmap;
    // First only room for it.
    if (row < 0) { renderer.initTexture(to); this.row = 0; return false; }
    const end = Math.min(height, row + Math.max(1, Math.floor(AT_ONCE / width / 4)));
    if (end === height) this.whole(); // the smaller copies of it are made from all rows
    renderer.copyTextureToTexture(from, to, new THREE.Box2(new THREE.Vector2(0, row), new THREE.Vector2(width, end)), new THREE.Vector2(0, row));
    this.row = end;
    return end === height;
  }
  /** From here on it is like any other, which Three.js sends whole if the chip ever loses it. */
  whole() { this.to.source.dataReady = this.to.mipmapsAutoUpdate = true; }
}

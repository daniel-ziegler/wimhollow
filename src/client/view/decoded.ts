// Fetches a picture for the graphics chip and has the browser take it apart beside the game. An ordinary image is only taken apart when it is first drawn, and a large one stops the picture for that long.
import * as THREE from 'three';

/** Loads something, and tries again for as long as that fails: after a second, then two, and at last every half a minute. A connection that drops for a moment, or a computer that goes to sleep, would otherwise leave it missing until the page loads anew. */
export async function again<T>(load: () => Promise<T>): Promise<T> {
  for (let wait = 1; ; wait = Math.min(30, wait * 2)) {
    try { return await load(); } catch (error) { console.warn(`Something did not load. Trying again in ${wait} s`, error); }
    await new Promise(done => setTimeout(done, wait * 1000));
  }
}
/** An ordinary picture, however often it takes. */
export const pictureAt = (url: string): Promise<THREE.Texture> => again(() => new THREE.TextureLoader().loadAsync(url));

/** premultiply: for pictures with clear parts, as `premultiplyAlpha` of a texture. flip: whether its last row is at the bottom, as Three.js usually has it. Without that, set `flipY` to false. */
export const decoded = (url: string, premultiply: boolean, flip = false): Promise<THREE.Texture> => again(() => decode(url, premultiply, flip));
async function decode(url: string, premultiply: boolean, flip: boolean): Promise<THREE.Texture> {
  let texture: THREE.Texture;
  try {
    const bitmap = await createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: premultiply ? 'premultiply' : 'none', colorSpaceConversion: 'none', imageOrientation: flip ? 'flipY' : 'from-image' });
    texture = new THREE.Texture(bitmap); texture.flipY = false; texture.addEventListener('dispose', () => bitmap.close());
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

/** Large pictures on their way to the graphics chip, one after the other. */
export class Coming {
  private readonly all: { show: () => void; drop: () => void; rows: Rows[] }[] = [];
  /** show: called once all of them are there, or right away where they can't be sent in parts. drop: throws them away if that never happens. */
  add(pictures: readonly THREE.Texture[], show: () => void, drop: () => void = () => {}) { if (pictures.every(Rows.fits)) this.all.push({ show, drop, rows: pictures.map(p => new Rows(p)) }); else show(); }
  /** Call once for each picture of the game. hurried: sends everything, for behind the loading screen, where nobody sees a picture that takes longer. */
  send(renderer: THREE.WebGLRenderer, hurried: boolean) {
    for (let first = this.all[0]; first; first = hurried ? this.all[0] : undefined) {
      if (!first.rows.length || first.rows[0]!.next(renderer)) first.rows.shift();
      if (!first.rows.length) { this.all.shift(); first.show(); }
    }
  }
  /** The graphics chip lost everything. Three.js sends it again by itself, and then all together. */
  renew() { for (const { rows, show } of this.all.splice(0)) { for (const r of rows) r.whole(); show(); } }
  dispose() { for (const { drop } of this.all.splice(0)) drop(); }
}
/** For whatever has no view of its own to send them. view.ts does it. */
const coming = new Coming();
export const sendComing = (renderer: THREE.WebGLRenderer, hurried: boolean) => coming.send(renderer, hurried), renewComing = () => coming.renew();
/** Done once the graphics chip has all of them, so that the first picture with them takes no longer than others. */
export const onChip = (pictures: readonly THREE.Texture[]) => new Promise<void>(done => coming.add(pictures, done));

// Sends pieces of a large map to the graphics chip, each on its own. Three.js by itself hands over the whole map for every single row that changed, and Firefox copies all of it each time:
// 22 MB for 24 points. While people walked and new land came, pictures took 200 milliseconds there.
import * as THREE from 'three';

export class Pieces {
  private waiting: { x: number; y: number; wide: number; high: number }[] = [];
  /** data: the numbers of the map, `each` for every point. */
  constructor(private readonly map: THREE.DataTexture, private readonly data: Uint8Array, private readonly each: number) {
    // Whatever changed before the whole map goes is in it.
    map.onUpdate = () => { this.waiting = []; };
  }
  /** Call after changing the points of this piece. */
  changed(x: number, y: number, wide: number, high: number) { this.waiting.push({ x, y, wide, high }); }
  /** The graphics chip lost the map, so it needs the whole of it once more. */
  renew() { this.map.needsUpdate = true; }
  /** Call before each picture. */
  send(renderer: THREE.WebGLRenderer) {
    const { map, data, each } = this, all = map.image.width * each, at = new THREE.Vector2();
    // The list may be emptied on the way, when the first of them finds that the chip has no map at all yet.
    for (let next = this.waiting.shift(); next; next = this.waiting.shift()) {
      const { x, y, wide, high } = next, row = wide * each, part = new Uint8Array(row * high);
      for (let j = 0; j < high; j++) part.set(data.subarray((y + j) * all + x * each, (y + j) * all + x * each + row), j * row);
      renderer.copyTextureToTexture(new THREE.DataTexture(part, wide, high, map.format as THREE.PixelFormat), map, null, at.set(x, y));
    }
  }
}

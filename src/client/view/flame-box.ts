// The part of the picture that flames and their light reach. The paint that turns heat into flames works hard for every point, so it only covers this part.
import type * as THREE from 'three';

/** Flames are drawn this far from their puffs at most, in tiles: they waver, and frost breaks into splinters. */
const WAVERS = 1;
/** Light this weak changes no color, not even where all lights lie on each other. */
const NOTHING = 0.0004;
/** How far a light reaches, in tiles. It fades like the wider of the two parts of `light` in the shaders. */
const reachOf = (power: number, strong: number) => Math.sqrt(Math.max(1, power) / 0.6 * Math.max(0, Math.log(0.45 * power * Math.max(1, strong) / NOTHING)));

export class FlameBox {
  private left = 0; private right = 0; private low = 0; private high = 0; private wide = 1; private tall = 1;
  private readonly across: number[] = [0, 0, 0, 0]; private readonly upward: number[] = [0, 0, 0, 0];
  /** Call it first in each picture. lift: how much higher everything stands than its own numbers say. */
  begin(camera: THREE.OrthographicCamera, lift = 0) {
    const e = camera.matrixWorld.elements, way = (i: number, from: number) => [e[i]!, e[i + 1]!, e[i + 2]!, e[i + 1]! * lift - e[i]! * e[12]! - e[i + 1]! * e[13]! - e[i + 2]! * e[14]! - from];
    this.across.splice(0, 4, ...way(0, camera.left)); this.upward.splice(0, 4, ...way(4, camera.bottom));
    this.wide = camera.right - camera.left; this.tall = camera.top - camera.bottom;
    this.left = this.low = Infinity; this.right = this.high = -Infinity;
  }
  add(x: number, y: number, z: number, reach: number) {
    const { across: a, upward: u } = this, h = a[0]! * x + a[1]! * y + a[2]! * z + a[3]!, v = u[0]! * x + u[1]! * y + u[2]! * z + u[3]!;
    if (h - reach < this.left) this.left = h - reach; if (h + reach > this.right) this.right = h + reach;
    if (v - reach < this.low) this.low = v - reach; if (v + reach > this.high) this.high = v + reach;
  }
  /** All puffs: their places with their sizes, and how long they are drawn out. */
  puffs(count: number, places: ArrayLike<number>, long: ArrayLike<number>) {
    for (let i = 0; i < count; i++) this.add(places[i * 4]!, places[i * 4 + 1]!, places[i * 4 + 2]!, places[i * 4 + 3]! * (1 + Math.hypot(long[i * 2]!, long[i * 2 + 1]!)) + WAVERS);
  }
  /** strong: what the shader multiplies all light with. */
  light(at: { readonly x: number; readonly y: number; readonly z: number; readonly power: number }, strong = 1) { this.add(at.x, at.y, at.z, reachOf(at.power, strong)); }
  /** Writes it as shares of the picture: left, bottom, right, top. All zeros when there is nothing in it. */
  to(box: THREE.Vector4) {
    const share = (at: number, all: number) => Math.min(1, Math.max(0, at / all));
    if (this.left > this.right) box.set(0, 0, 0, 0); else box.set(share(this.left, this.wide), share(this.low, this.tall), share(this.right, this.wide), share(this.high, this.tall));
  }
}
/** For a plane from 0 to 1 that covers only `uBox` of the picture. */
export const BOX_VERTEX = 'uniform vec4 uBox; out vec2 vUv; void main() { vUv = mix(uBox.xy, uBox.zw, uv); gl_Position = vec4(vUv*2. - 1., 0., 1.); }';
/** Sends only the part of these that is in use. */
export function sendFirst(count: number, ...all: THREE.InstancedBufferAttribute[]) { for (const a of all) { a.clearUpdateRanges(); a.addUpdateRange(0, count * a.itemSize); a.needsUpdate = true; } }

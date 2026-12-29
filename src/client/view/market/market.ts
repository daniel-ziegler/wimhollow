// The ruined market behind the moon door. Like the mountain it is painted ahead as the camera sees it: squares of color, each with how near every spot is, so that people walk in front of walls and behind them.
// Only the squares near you are kept. How they were painted is in docs/guide/land.md.
import * as THREE from 'three';
import { DOOR, fromMarket, onMarket, type MarketShape } from '../../../rules/market';
import { custom } from '../ink';
import type { Look } from '../land';
import { LOOK_FROM } from '../ruin/picture';
import { hasMarketGround, marketGround } from './heights';

type Files = Record<string, string>;
/** The pictures of a shape. A square's number has its row in front and its column behind: `row` is how much one row counts. `left` and `top` are where the first one begins. */
interface Painted { readonly files: Files; readonly row: number; readonly left: number; readonly top: number }
const USUAL: Painted = { files: import.meta.glob('./pictures/*.webp', { eager: true, query: '?url', import: 'default' }), row: 10, left: -60, top: 40 };
const LARGE: Painted = { files: import.meta.glob('./pictures-divided/*.webp', { eager: true, query: '?url', import: 'default' }), row: 20, left: -102, top: 52 };
/** How many tiles of the screen a square is wide and high. */
const SIZE = 12, SIN = LOOK_FROM.y;
/** In tiles from the edge of the screen: when a picture is loaded, and when it is given back. */
const LOAD = 12, DROP = 18;
/** So close to the door the browser fetches all of it. */
const SOON = 24;

interface Square { readonly number: number; readonly x: number; readonly y: number; readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; loading: Promise<void> | null; ready: boolean; /** Didn't load, so nothing waits for it. It is tried again. */ failed: boolean }

export class Market {
  readonly group = new THREE.Group();
  /** Pictures that should be in view and aren't there yet. */
  missing = 0;
  private readonly squares: Square[];
  private gone = false;
  private asked = false;

  private readonly painted: Painted;
  private readonly urls = new Map<string, string>();

  constructor(shape: MarketShape) {
    this.painted = shape === 'large' ? LARGE : USUAL;
    for (const [path, url] of Object.entries(this.painted.files)) this.urls.set(path.slice(path.lastIndexOf('/') + 1), url);
    this.squares = [...this.urls.keys()].flatMap(name => { const number = /^color-(\d+)\.webp$/.exec(name)?.[1]; return number === undefined ? [] : [this.square(Number(number))]; });
    void marketGround(shape);
  }

  private square(number: number): Square {
    const { row, left, top } = this.painted, x = left + number % row * SIZE, y = top - Math.floor(number / row) * SIZE, shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute([[x, y], [x, y - SIZE], [x + SIZE, y - SIZE], [x + SIZE, y]].flatMap(([r, s]) => { const at = fromMarket(r!, -s! / SIN); return [at.x, 0, at.z]; }), 3));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0], 2));
    shape.setIndex([0, 1, 2, 0, 2, 3]);
    const paint = custom(/* glsl */`out vec2 vUv, vDepth; out vec3 vWorld;
void main() { vUv = uv; vWorld = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); vDepth = vec2(gl_Position.z, projectionMatrix[2][2]); }`,
    /* glsl */`in vec2 vUv, vDepth; in vec3 vWorld; uniform sampler2D uColor, uDepth; uniform vec3 uFrom;
void main() {
  vec2 d = floor(texture(uDepth, vUv).rg*255. + .5); float near = (d.x*256. + d.y - 2000.)/100.;
  if (near > 20.) discard; // Nothing was painted there.
  vec3 c = texture(uColor, vUv).rgb;
  if (uDark > 0.) c = screen(inLight(mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.0405, c)), lightOn(vWorld + uFrom*near)));
  o = vec4(c, 1.); gl_FragDepth = clamp((vDepth.x + near*vDepth.y)*.5 + .5, 0., 1.); }`, { uColor: { value: null }, uDepth: { value: null }, uFrom: { value: LOOK_FROM } }, { stencilWrite: false });
    const mesh = new THREE.Mesh(shape, paint);
    mesh.renderOrder = -3; mesh.visible = false; mesh.frustumCulled = false; this.group.add(mesh);
    return { number, x, y, mesh, loading: null, ready: false, failed: false };
  }

  private async load(square: Square) {
    const kinds = ['color', 'depth'] as const, images = await Promise.all(kinds.map(async kind => createImageBitmap(await (await fetch(this.urls.get(`${kind}-${square.number}.webp`)!)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })));
    if (this.gone) { for (const image of images) image.close(); return; }
    kinds.forEach((kind, k) => {
      const texture = new THREE.Texture(images[k]!), painted = kind === 'color';
      Object.assign(texture, { flipY: false, colorSpace: THREE.NoColorSpace, unpackAlignment: 1, generateMipmaps: painted, minFilter: painted ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: painted ? THREE.LinearFilter : THREE.NearestFilter });
      texture.needsUpdate = true;
      texture.onUpdate = () => { images[k]!.close(); texture.onUpdate = null; };
      square.mesh.material.uniforms[painted ? 'uColor' : 'uDepth']!.value = texture;
    });
    square.ready = true; square.failed = false;
  }
  private drop(square: Square) {
    for (const name of ['uColor', 'uDepth']) { const u = square.mesh.material.uniforms[name]!; (u.value as THREE.Texture | null)?.dispose(); u.value = null; }
    square.ready = false; square.loading = null;
  }
  /** The graphics chip lost its pictures. They load again. */
  renew() { for (const square of this.squares) if (square.ready) this.drop(square); }

  frame(look: Look, _hurried: boolean) {
    const { r, u } = onMarket(look.focus.x, look.focus.z), s = -u * SIN, { wide, tall } = look;
    if (!this.asked && !__TRY__ && Math.hypot(r - DOOR.r, u - DOOR.u) < SOON) { this.asked = true; for (const url of this.urls.values()) { const image = new Image(); image.fetchPriority = 'low'; image.src = url; } }
    this.missing = 0;
    for (const square of this.squares) {
      const far = Math.max(square.x - r - wide / 2, r - wide / 2 - square.x - SIZE, s - tall / 2 - square.y, square.y - SIZE - s - tall / 2);
      if (far < LOAD) square.loading ??= this.load(square).catch(error => { console.error('A picture of the market did not load', error); square.failed = true; setTimeout(() => { square.loading = null; }, 4000); });
      else if (far > DROP && square.ready) this.drop(square);
      if (far < 0 && !square.failed && !(square.ready && hasMarketGround())) this.missing++;
      square.mesh.visible = square.ready && far < 0;
    }
  }

  dispose() { this.gone = true; for (const square of this.squares) { this.drop(square); square.mesh.geometry.dispose(); square.mesh.material.dispose(); } }
}

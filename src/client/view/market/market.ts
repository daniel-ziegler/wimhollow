// The ruined market behind the moon door. Like the mountain it is painted ahead as the camera sees it: squares of color, each with how near every spot is, so that people walk in front of walls and behind them.
// Some squares are painted twice more, without the walls and roofs that hide what is behind them: `inside` shows what is in a house, `behind` what lies behind all of it. Around whoever stands there those show instead.
// Only the squares near you are kept. How they were painted is in docs/guide/land.md.
import * as THREE from 'three';
import { DOOR, fromMarket, onMarket, type MarketShape } from '../../../rules/market';
import { custom } from '../ink';
import type { Look } from '../land';
import { LOOK_FROM } from '../ruin/picture';
import { hasMarketGround, HIGHS, marketGround } from './heights';
import { Hiding } from './hides';
import { Opening } from '../opening';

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
/** How wide it opens around you and around Wim, in tiles, and where the middle of that is above the ground. */
const OPEN = { me: 1.4, wim: 0.95, high: 0.5 };
const CUTS = ['inside', 'behind'] as const;
const PICTURES = { color: 'uColor', depth: 'uDepth', 'inside-color': 'uInside', 'inside-depth': 'uInsideDepth', 'behind-color': 'uBehind', 'behind-depth': 'uBehindDepth' } as const;

interface Square { readonly number: number; readonly x: number; readonly y: number; readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; loading: Promise<void> | null; ready: boolean; /** Didn't load, so nothing waits for it. It is tried again. */ failed: boolean; /** Whether it was painted without its walls too, and whether those pictures are asked for. */ readonly cuts: boolean; cutting: boolean }

export class Market {
  readonly group = new THREE.Group();
  /** Pictures that should be in view and aren't there yet. */
  missing = 0;
  private readonly squares: Square[];
  private gone = false;
  private asked = false;
  /** Around you and around Wim: where, and how wide. */
  private readonly holes = [new THREE.Vector4(), new THREE.Vector4()];
  private readonly mine = new Opening(); private readonly wims = new Opening();
  private readonly hiding: Hiding;

  private readonly painted: Painted;
  private readonly urls = new Map<string, string>();

  constructor(shape: MarketShape) {
    this.painted = shape === 'large' ? LARGE : USUAL;
    for (const [path, url] of Object.entries(this.painted.files)) this.urls.set(path.slice(path.lastIndexOf('/') + 1), url);
    this.hiding = new Hiding(shape);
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
    /* glsl */`in vec2 vUv, vDepth; in vec3 vWorld; uniform sampler2D uColor, uDepth, uInside, uInsideDepth, uBehind, uBehindDepth; uniform vec3 uFrom; uniform vec4 uOpenings[2]; uniform float uCuts;
float nearOf(sampler2D s) { vec2 d = floor(texture(s, vUv).rg*255. + .5); return (d.x*256. + d.y - 2000.)/100.; }
// Whether what is there hides whoever stands in the middle of an opening.
bool hides(float near, vec4 hole) { vec3 d = vWorld + uFrom*near - hole.xyz; return hole.w > 0. && d.y > -.2 && dot(d, uFrom) > .35 && length(vec2(d.x*.7431 - d.z*.6691, dot(d, cross(uFrom, vec3(.7431, 0., -.6691))))) < hole.w; }
bool hides(float near) { return hides(near, uOpenings[0]) || hides(near, uOpenings[1]); }
void main() {
  float near = nearOf(uDepth);
  if (near > 20.) discard; // Nothing was painted there.
  vec3 c = texture(uColor, vUv).rgb;
  if (uCuts > .5 && hides(near)) {
    float a = nearOf(uInsideDepth), b = nearOf(uBehindDepth);
    if (a < 20. && (b > 20. || !hides(a))) { near = a; c = texture(uInside, vUv).rgb; } else if (b < 20.) { near = b; c = texture(uBehind, vUv).rgb; }
  }
  if (uDark > 0.) c = screen(inLight(mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.0405, c)), lightOn(vWorld + uFrom*near)));
  o = vec4(c, 1.); gl_FragDepth = clamp((vDepth.x + near*vDepth.y)*.5 + .5, 0., 1.); }`, { uColor: { value: null }, uDepth: { value: null }, uInside: { value: null }, uInsideDepth: { value: null }, uBehind: { value: null }, uBehindDepth: { value: null }, uCuts: { value: 0 }, uOpenings: { value: this.holes }, uFrom: { value: LOOK_FROM } }, { stencilWrite: false });
    const mesh = new THREE.Mesh(shape, paint);
    mesh.renderOrder = -3; mesh.visible = false; mesh.frustumCulled = false; this.group.add(mesh);
    return { number, x, y, mesh, loading: null, ready: false, failed: false, cuts: this.urls.has(`inside-color-${number}.webp`), cutting: false };
  }

  /** Loads some of its pictures. False if the market is gone or the square isn't needed any more. */
  private async fetch(square: Square, kinds: readonly (keyof typeof PICTURES)[]) {
    const images = await Promise.all(kinds.map(async kind => createImageBitmap(await (await fetch(this.urls.get(`${kind}-${square.number}.webp`)!)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })));
    if (this.gone || !square.loading) { for (const image of images) image.close(); return false; }
    kinds.forEach((kind, k) => {
      const texture = new THREE.Texture(images[k]!), painted = kind.endsWith('color');
      Object.assign(texture, { flipY: false, colorSpace: THREE.NoColorSpace, unpackAlignment: 1, generateMipmaps: painted, minFilter: painted ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: painted ? THREE.LinearFilter : THREE.NearestFilter });
      texture.needsUpdate = true;
      texture.onUpdate = () => { images[k]!.close(); texture.onUpdate = null; };
      square.mesh.material.uniforms[PICTURES[kind]]!.value = texture;
    });
    return true;
  }
  private async load(square: Square) { if (await this.fetch(square, ['color', 'depth'])) { square.ready = true; square.failed = false; } }
  /** What is behind its walls, once the square itself is there. */
  private async cut(square: Square) {
    square.cutting = true;
    if (await this.fetch(square, CUTS.flatMap(cut => [`${cut}-color`, `${cut}-depth`] as const))) square.mesh.material.uniforms.uCuts!.value = 1;
  }
  private drop(square: Square) {
    for (const name of Object.values(PICTURES)) { const u = square.mesh.material.uniforms[name]!; (u.value as THREE.Texture | null)?.dispose(); u.value = null; }
    square.mesh.material.uniforms.uCuts!.value = 0;
    square.ready = square.cutting = false; square.loading = null;
  }
  /** The graphics chip lost its pictures. They load again. */
  renew() { for (const square of this.squares) if (square.ready) this.drop(square); }

  /** Walls open only around whoever is behind one, not beside it. */
  private open(look: Look) {
    const [me, wim] = this.holes, { elapsed } = look;
    const hole = (into: THREE.Vector4, at: { x: number; z: number } | null, opening: Opening, wide: number) => { const now = opening.frame(at && this.hiding.at(at.x, at.z, opening.now > 0) ? 1 : 0, elapsed); if (at) into.set(at.x, HIGHS.at(at.x, at.z) + OPEN.high, at.z, 0); into.w = now * wide; };
    hole(me!, look.me, this.mine, OPEN.me); hole(wim!, look.wim, this.wims, OPEN.wim);
  }

  frame(look: Look, _hurried: boolean) {
    this.open(look);
    const { r, u } = onMarket(look.focus.x, look.focus.z), s = -u * SIN, { wide, tall } = look;
    if (!this.asked && !__TRY__ && Math.hypot(r - DOOR.r, u - DOOR.u) < SOON) { this.asked = true; for (const url of this.urls.values()) { const image = new Image(); image.fetchPriority = 'low'; image.src = url; } }
    this.missing = 0;
    for (const square of this.squares) {
      const far = Math.max(square.x - r - wide / 2, r - wide / 2 - square.x - SIZE, s - tall / 2 - square.y, square.y - SIZE - s - tall / 2);
      if (far < LOAD) square.loading ??= this.load(square).catch(error => { console.error('A picture of the market did not load', error); square.failed = true; setTimeout(() => { square.loading = null; }, 4000); });
      else if (far > DROP && square.ready) this.drop(square);
      if (far < 0 && !square.failed && !(square.ready && hasMarketGround())) this.missing++;
      if (far < 1 && square.ready && square.cuts && !square.cutting) void this.cut(square).catch(error => { console.error('A picture of the market did not load', error); setTimeout(() => { square.cutting = false; }, 4000); });
      square.mesh.visible = square.ready && far < 0;
    }
  }

  dispose() { this.gone = true; for (const square of this.squares) { this.drop(square); square.mesh.geometry.dispose(); square.mesh.material.dispose(); } }
}

// The mountain past the first corner of the forest. Its land is painted ahead as the camera sees it (`concept/`, see docs/guide/land.md): 16 pictures, each with how near
// every spot is, so that people walk in front of cliffs and behind them. Its trees (trees.ts) and flowers (flowers.ts) stand on it one by one. Only the pictures near you are kept.
import * as THREE from 'three';
import { fromMountain, GATE, isBeyond, onMountain } from '../../../rules/mountain';
import { custom } from '../ink';
import type { Scenery } from '../../../rules/map';
import type { Look } from '../land';
import { LOOK_FROM } from '../ruin/picture';
import { fetchMountain } from '../pictures';
import { Breeze } from './breeze';
import { groundReady, hasGround } from './ground';
import type { Tread } from '../forest/tread';
import { Flowers } from './flowers';
import { Kitelets } from './kitelets';
import { PICTURE, SIN, SNOWLIGHT_GLSL, type Seen } from './picture';
import { Footprints } from './prints';
import { Snow } from './snow';
import { Trees } from './trees';

const FILES = import.meta.glob('./pictures/*.webp', { eager: true, query: '?url', import: 'default' });
const KINDS = ['color', 'depth'] as const;
const { left, top, right, bottom, px, cols, rows, pad } = PICTURE, WIDE = (right - left) / cols, TALL = (top - bottom) / rows;
/** In tiles from the edge of the screen: when a picture is loaded, and when it is given back. */
const LOAD = 12, DROP = 18;
/** How far from the end of the forest the browser fetches all that is still missing: about 10 seconds of walking. */
const SOON = 45;
/** The clouds are drawn this far around it. Under them the picture's edge disappears. */
const AROUND = 110;
/** A little of the clouds covers the end of the forest's ground, which is cut straight. */
export const CUT = GATE.v - 0.5;

const n = (value: number) => value.toFixed(3);
/** The end of the forest, and the clouds. Both are the same as in the pictures. */
export const LAND = /* glsl */`${SNOWLIGHT_GLSL}
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 clouds(vec2 p) { p.y -= 10.73; float w = ns(p*vec2(.16, .42) + 3.)*.62 + ns(p*vec2(.5, 1.1) + 8.)*.28 + ns(p*2.1)*.1; return mix(mix(vec3(.898, .922, .941), vec3(.949, .957, .953), smoothstep(.408, .432, w)), vec3(.980, .984, .965), smoothstep(.538, .562, w)); }
/** Down the screen from here the forest begins. */
float brink(float u) { return ${n(GATE.v)} + (ns(vec2(u*.7, 3.)) - .5)*.7 + (ns(vec2(u*3.1, 9.)) - .5)*.16; }
/** Colors of a picture in the light of the day. By day they are as they were painted. */
vec3 lit(vec3 c, vec3 at) { if (uDark <= 0.) return c; vec3 l = mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.0405, c)); return screen(mountainLight(l, lightOn(at))); }`;

/** The grass up here is a little bluer than in the forest. Only what is green in the picture changes, and not the trees and flowers. */
export const COOL = /* glsl */`vec3 cool(vec3 c) { float green = smoothstep(.02, .14, c.g - max(c.r, c.b)); return mix(c, vec3(c.r*.80, c.g*.965, c.b + (c.g - c.b)*.34), green); }`;

/** The pieces of the painted ground, for what bends and breaks it, see turf.ts. */
export const painted: { tiles: readonly Tile[] } = { tiles: [] };

interface Tile { x: number; y: number; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; shown: number; loading: Promise<void> | null; ready: boolean }

export class Mountain {
  readonly group = new THREE.Group();
  readonly breeze = new Breeze();
  /** Pictures that should be in view and aren't there yet. */
  missing = 0;
  private readonly tiles: Tile[];
  private readonly back: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Where a garden has its own ground: its middle, in the mountain's tiles, and its radius. */
  private readonly plot = { value: new THREE.Vector3(0, 0, 0) };
  private readonly wind = { value: new THREE.Vector4(0, -99, 0, 1) };
  private readonly seen = { value: new THREE.Vector4(0, 0, 1, 1) };
  private readonly snow = new Snow(this.breeze, this.seen);
  readonly prints = new Footprints();
  private kitelets: Kitelets | null = null;
  private gone = false;

  private readonly flowers: Flowers;
  private readonly trees = new Trees(this.wind, LAND);

  constructor(tread: Tread) {
    this.flowers = new Flowers(tread, this.wind, this.plot, LAND);
    this.back = new THREE.Mesh(this.quad(-AROUND, AROUND, -(GATE.v + 2) * SIN, AROUND), custom(/* glsl */`in vec2 aAt; out vec2 vAt; out vec3 vWorld; void main() { vAt = aAt; vWorld = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`,
      /* glsl */`in vec2 vAt; in vec3 vWorld; ${LAND} void main() { if (vAt.y > brink(vAt.x)) discard; o = vec4(lit(clouds(vAt), vWorld), 1.); }`, {}, { depthWrite: false }));
    this.back.renderOrder = -4; this.group.add(this.back, this.prints.mesh, this.flowers.mesh, this.trees.group, this.snow.group);
    this.tiles = Array.from({ length: cols * rows }, (_, i) => this.tile(i)); painted.tiles = this.tiles;
    void groundReady().then(() => { if (!this.gone && hasGround()) { this.kitelets = new Kitelets(this.breeze); this.group.add(this.kitelets.group); } });
    this.group.visible = false;
  }

  /** A piece of the flat ground that fills this much of the screen: from left to right, and from low to high. */
  private quad(from: number, to: number, low: number, high: number) {
    const shape = new THREE.BufferGeometry(), corners = [[from, high], [from, low], [to, low], [to, high]] as const;
    shape.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([u, s]) => { const { x, z } = fromMountain(u, -s / SIN); return [x, 0, z]; }), 3));
    shape.setAttribute('aAt', new THREE.Float32BufferAttribute(corners.flatMap(([u, s]) => [u, -s / SIN]), 2));
    // The pictures have a little of their neighbors at their sides, for what the wind moves across.
    const side = pad / (WIDE * px + pad * 2);
    shape.setAttribute('uv', new THREE.Float32BufferAttribute([side, 0, side, 1, 1 - side, 1, 1 - side, 0], 2));
    shape.setIndex([0, 1, 2, 0, 2, 3]);
    return shape;
  }

  private tile(i: number): Tile {
    const x = left + (i % cols) * WIDE, y = top - Math.floor(i / cols) * TALL, uniforms: Record<string, THREE.IUniform> = { uPlot: this.plot, uFrom: { value: LOOK_FROM }, uShown: { value: 0 }, uColor: { value: null }, uDepth: { value: null } };
    const paint = custom(/* glsl */`in vec2 aAt; out vec2 vUv, vAt; out vec3 vWorld; out vec2 vDepth;
void main() { vUv = uv; vAt = aAt; vWorld = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); vDepth = vec2(gl_Position.z, projectionMatrix[2][2]); }`,
    /* glsl */`in vec2 vUv, vAt; in vec3 vWorld; in vec2 vDepth; uniform sampler2D uColor, uDepth; uniform vec3 uFrom, uPlot; uniform float uShown; ${LAND} ${COOL}
void main() {
  vec2 d = texture(uDepth, vUv).rg;
  d = floor(d*255. + .5); float near = (d.x*256. + d.y - 2000.)/100.;
  if (uPlot.z > 0.) { // a garden's ground shows instead of the grass and flowers here, up to a ragged edge, and nothing of it past that, as far as the corners of its square
    float past = distance(vAt, uPlot.xy) - uPlot.z + (ns(vAt*vec2(9., 5.)) - .5)*.22;
    if (past < 0. && near < 1.4) near = -.5; else if (past < 3.6) near = max(near, .05);
  }
  if (vAt.y > brink(vAt.x) && near < .06) discard;
  // Around the end of the forest the clouds lie over what is left of its ground.
  if (vAt.y > ${n(CUT - 0.4)}) near = max(near, .03);
  vec3 c = cool(texture(uColor, vUv).rgb); float edge = min(vAt.x - ${n(left)}, ${n(right)} - vAt.x), high = ${n(top)} + vAt.y*${n(SIN)};
  float thick = max(1. - uShown, 1. - smoothstep(0., .35, min(edge/4., high/2.5) - ns(vAt*vec2(.3, .8))*.55)); if (thick > 0.) c = mix(c, clouds(vAt), thick);
  o = vec4(lit(c, vWorld + uFrom*near), 1.); gl_FragDepth = clamp((vDepth.x + near*vDepth.y)*.5 + .5, 0., 1.); }`, uniforms, { stencilWrite: false });
    const mesh = new THREE.Mesh(this.quad(x, x + WIDE, y - TALL, y), paint);
    mesh.renderOrder = -3; mesh.visible = false; this.group.add(mesh);
    return { x, y, mesh, shown: 0, loading: null, ready: false };
  }

  private async load(tile: Tile, i: number) {
    const images = await Promise.all(KINDS.map(async kind => createImageBitmap(await (await fetch(FILES[`./pictures/${kind}-${i}.webp`]!)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })));
    if (this.gone) { for (const image of images) image.close(); return; }
    KINDS.forEach((kind, k) => {
      const texture = new THREE.Texture(images[k]!), painted = kind === 'color';
      Object.assign(texture, { flipY: false, colorSpace: THREE.NoColorSpace, unpackAlignment: 1, generateMipmaps: painted, minFilter: painted ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter, magFilter: painted ? THREE.LinearFilter : THREE.NearestFilter });
      texture.needsUpdate = true;
      texture.onUpdate = () => { images[k]!.close(); texture.onUpdate = null; };
      tile.mesh.material.uniforms[`u${kind[0]!.toUpperCase()}${kind.slice(1)}`]!.value = texture;
    });
    tile.ready = true;
  }
  private drop(tile: Tile) {
    for (const name of ['uColor', 'uDepth']) { const u = tile.mesh.material.uniforms[name]!; (u.value as THREE.Texture | null)?.dispose(); u.value = null; }
    tile.ready = false; tile.loading = null; tile.shown = 0;
  }

  /** The graphics chip lost its pictures, and once it had them they weren't kept here. They load again. */
  renew() { for (const tile of this.tiles) if (tile.ready) this.drop(tile); this.trees.renew(); }

  /** Makes room for the ground of a garden, which lies flat. One at a time. Returns how to take it back. */
  makeRoom(x: number, z: number, radius: number) { const { u, v } = onMountain(x, z), { value } = this.plot; value.set(u, v, radius); return () => { value.z = 0; }; }

  firsNear(x: number, z: number, far: number) { return this.trees.near(x, z, far); }
  /** Someone strikes one of its firs. way: which way it is pushed. */
  strike(fir: Scenery, way: number, hard: number) { this.trees.strike(fir, way, hard); }

  /** look.focus is the place on the flat ground in the middle of the screen. at: where you really are. hurried: nobody sees the picture yet. */
  frame(look: Look, hurried: boolean) {
    const { u, v } = onMountain(look.focus.x, look.focus.z), s = -v * SIN, { wide, tall, elapsed } = look, seen: Seen = { u, s, wide, tall };
    const off = (t: Tile) => Math.max(t.x - u - wide / 2, u - wide / 2 - t.x - WIDE, s - tall / 2 - t.y, t.y - TALL - s - tall / 2);
    if (v < GATE.v + SOON) { fetchMountain(); this.flowers.load(); }
    this.missing = hasGround() || v > GATE.v + 40 ? 0 : 1;
    this.tiles.forEach((tile, i) => {
      const far = off(tile);
      if (far < LOAD) tile.loading ??= this.load(tile, i).catch(error => { console.error('A picture of the mountain did not load', error); setTimeout(() => { tile.loading = null; }, 4000); });
      else if (far > DROP && tile.ready) this.drop(tile);
      if (far < 0 && !tile.ready) this.missing++;
      tile.shown = tile.ready ? (hurried || far > 0 ? 1 : Math.min(1, tile.shown + elapsed * 2)) : 0;
      tile.mesh.material.uniforms.uShown!.value = this.flowers.shown.value[i] = tile.shown;
      tile.mesh.visible = tile.ready && far < 0;
    });
    this.trees.frame(seen, elapsed, hurried, LOAD, DROP); this.missing += this.trees.missing;
    this.group.visible = s + tall / 2 > -(GATE.v + 2) * SIN;
    if (!this.group.visible) return;
    this.breeze.frame(elapsed, u - wide / 2);
    const { x, y, z, w } = this.breeze.wind;
    this.wind.value.set(x, y, z, w); this.seen.value.set(u, s, wide / 2, tall / 2);
    const me = look.me && isBeyond(look.me.x, look.me.z) ? onMountain(look.me.x, look.me.z) : null;
    this.kitelets?.frame(Math.min(elapsed, 0.1), me, seen);
    this.snow.frame(Math.min(elapsed, 0.1), seen, me?.v ?? 99);
  }

  dispose() {
    this.gone = true;
    if (painted.tiles === this.tiles) painted.tiles = [];
    for (const tile of this.tiles) { this.drop(tile); tile.mesh.geometry.dispose(); tile.mesh.material.dispose(); }
    this.back.geometry.dispose(); this.back.material.dispose(); this.snow.dispose(); this.flowers.dispose(); this.trees.dispose(); this.prints.dispose(); this.kitelets?.dispose();
  }
}

/** The ground of one piece of the forest without what lies past its end. A flat shape from 0, 0 to `size`. null where nothing of it is left. */
export function cutGround(x0: number, z0: number, size: number): THREE.BufferGeometry | null {
  const down = (x: number, z: number) => onMountain(x0 + x, z0 + z).v - CUT, corners = [[0, 0], [0, size], [size, size], [size, 0]] as const, kept: [number, number][] = [];
  corners.forEach(([x, z], i) => {
    const [a, b] = corners[(i + 1) % 4]!, here = down(x, z), next = down(a, b);
    if (here >= 0) kept.push([x, z]);
    if (here >= 0 !== next >= 0) { const k = here / (here - next); kept.push([x + (a - x) * k, z + (b - z) * k]); }
  });
  if (kept.length < 3) return null;
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(kept.flatMap(([x, z]) => [x, 0, z]), 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(kept.flatMap(() => [0, 1, 0]), 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(kept.flatMap(([x, z]) => [x / size, 1 - z / size]), 2));
  shape.setIndex(kept.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
  return shape;
}

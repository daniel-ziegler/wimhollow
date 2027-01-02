// The mountain past the first corner of the forest. Its land is painted ahead as the camera sees it (`concept/`, see docs/guide/land.md): 16 pictures, and 12 for each of the areas around it (areas.ts), each with how near
// every spot is, so that people walk in front of cliffs and behind them. Its trees (trees.ts) and flowers (flowers.ts) stand on it one by one. Only the pictures near you are kept.
import * as THREE from 'three';
import { fromMountain, GATE, mountainOf, onMountain, type Mountains } from '../../../rules/mountain';
import { PLAYER_RADIUS } from '../../../rules/config';
import { custom } from '../ink';
import type { Scenery, WorldMap } from '../../../rules/map';
import type { Look } from '../land';
import { LOOK_FROM } from '../ruin/picture';
import { fetchMountain } from '../pictures';
import { PRETTIER } from '../prettier';
import type { Lamp } from '../sky';
import { areasOf, fileOf, type MountainArea } from './areas';
import { BATHERS } from './baths';
import { Breeze } from './breeze';
import { CRYSTAL_LAMPS } from './crystals';
import { groundReady, hasGround, heightAt } from './ground';
import type { Tread } from '../forest/tread';
import { Flowers } from './flowers';
import flowerList from './flowers.json';
import { Kitelets } from './kitelets';
import flowerPicture from './pictures/flowers.webp';
import { COS, FIRST, SIN, SNOWLIGHT_GLSL, type Seen, type Sheet } from './picture';
import { Footprints } from './prints';
import { Snow } from './snow';
import { Trees } from './trees';
import treeList from './trees.json';
import { Vapor, waterGlsl } from './water';

const FILES: Record<string, string> = import.meta.glob('./pictures/*.webp', { eager: true, query: '?url', import: 'default' });
const fileFor = ({ name }: Sheet, picture: string) => (name ? fileOf(name, picture) : FILES[`./pictures/${picture}.webp`]);
const KINDS = ['color', 'depth', 'water'] as const;
const { left, top, right } = FIRST, wideOf = (s: Sheet) => (s.right - s.left) / s.cols, tallOf = (s: Sheet) => (s.top - s.bottom) / s.rows;
/** In tiles from the edge of the screen: when a picture is loaded, and when it is given back. */
const LOAD = 12, DROP = 18;
/** The same for the small picture of a whole area (concept/small-climb.py), which shows until the others are there. Without it a slow connection left white squares of clouds in the land. */
const SMALL_LOAD = 60, SMALL_DROP = 90;
/** So long after the start the browser fetches all of them, less than 2 MB, for whoever travels up there in one step. */
const SMALL_AHEAD_MS = 15_000;
/** How far from the end of the forest the browser fetches all that is still missing: about 10 seconds of walking. */
const SOON = 45;
/** The clouds are drawn this far around it, and further to the right, where the areas lie. Under them the picture's edge disappears. */
const AROUND = 110, EAST = 260, LOW = 110;
/** The same for the larger mountain, from its middle. `deep`: so far down they lie, below the land and the cliffs of the start. */
const CLIMB_CLOUDS = { left: -400, right: 420, low: 230, high: 420, deep: 30 } as const;
/** Along the side of the forest that faces the areas, clouds begin this far past its edge, inside the mist there. */
export const FOREST_ENDS = -16;
/** A little of the clouds covers the end of the forest's ground, which is cut straight. */
export const CUT = GATE.v - 0.5;

/** So many tiles before its right side the first part of the mountain is gone, because the larches' island begins there. */
const BESIDE = 1.5;

const n = (value: number) => value.toFixed(3);
/** How much further from the camera something is for each tile that it lies lower. */
const DEEPER = 1 / SIN;
/** The end of the forest, and the clouds. Both are the same as in the pictures. */
export const LAND = /* glsl */`${SNOWLIGHT_GLSL}
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 clouds(vec2 p) { p.y -= 10.73; float w = ns(p*vec2(.16, .42) + 3.)*.62 + ns(p*vec2(.5, 1.1) + 8.)*.28 + ns(p*2.1)*.1; return mix(mix(vec3(.898, .922, .941), vec3(.949, .957, .953), smoothstep(.408, .432, w)), vec3(.980, .984, .965), smoothstep(.538, .562, w)); }
/** Down the screen from here the forest begins. */
float brink(float u) { return ${n(GATE.v)} + (ns(vec2(u*.7, 3.)) - .5)*.7 + (ns(vec2(u*3.1, 9.)) - .5)*.16; }
bool inForest(float u, float v, vec3 at) { return v > brink(u) && at.z > ${n(FOREST_ENDS + 2)}; }
/** How much the clouds cover the first part of the mountain near the sides of its pictures. Its land goes on past them, and the areas beside it reach under its right side. */
float sideMist(vec2 at) { float edge = min(at.x - ${n(left)}, ${n(right - BESIDE)} - at.x), high = ${n(top)} + at.y*${n(SIN)}; return 1. - smoothstep(0., .35, min(edge/4., high/2.5) - ns(at*vec2(.3, .8))*.55); }
/** Colors of a picture in the light of the day. By day they are as they were painted. */
// Slate is blue already. In the blue light of the night it would turn into a strong royal blue, unlike any other stone, so its own color fades first.
vec3 slate(vec3 c, vec3 k) { float gray = dot(c, vec3(.3, .6, .1)), blue = (c.b - max(c.r, c.g))/max(c.b, .001); return mix(c, vec3(gray*1.15), smoothstep(.2, .6, blue)*(1. - smoothstep(.12, .4, gray))*smoothstep(0., .4, k.b - k.r)*.75); }
vec3 lit(vec3 c, vec3 at) { if (uDark <= 0.) return c; vec3 l = mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.0405, c)), k = lightOnLand(at); return screen(mountainLight(slate(l, k), k)); }`;

/** The grass up here is a little bluer than in the forest. Only what is green in the picture changes, and not the trees and flowers. */
export const COOL = /* glsl */`vec3 cool(vec3 c) { float green = smoothstep(.02, .14, c.g - max(c.r, c.b)); return mix(c, vec3(c.r*.80, c.g*.965, c.b + (c.g - c.b)*.34), green); }`;

/** The pieces of the painted ground, for what bends and breaks it, see turf.ts. */
export const painted: { tiles: readonly Tile[] } = { tiles: [] };

interface Tile { readonly sheet: Sheet; readonly number: number; readonly wide: number; readonly tall: number; x: number; y: number; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; /** What its paint was last told of `shown`. */ told: number; shown: number; loading: Promise<void> | null; ready: boolean }
/** The small picture of a whole area: its colors, and how near each spot is. */
interface Small { readonly color: { value: THREE.Texture | null }; readonly depth: { value: THREE.Texture | null }; readonly has: { value: number }; loading: Promise<void> | null }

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
  private readonly trees = new Trees(this.wind, LAND, { px: treeList.px, pages: treeList.pages.map((page, i) => ({ ...page, file: FILES[`./pictures/trees-${i}.webp`]! })) });
  /** What grows in each area around it, and the mist over its water. */
  private readonly shape: Mountains;
  private readonly climb: boolean;
  private readonly smalls = new Map<Sheet, Small>();
  private readonly areas: { readonly area: MountainArea; readonly flowers: Flowers; readonly trees: Trees; readonly vapor: Vapor | null }[];

  constructor(tread: Tread, map: WorldMap) {
    const all = areasOf(map); this.shape = mountainOf(map); this.climb = map.mountain === 'climb';
    this.flowers = new Flowers(tread, this.wind, this.plot, LAND, { ...flowerList, file: flowerPicture }, FIRST);
    this.areas = all.map(area => ({ area, flowers: new Flowers(tread, this.wind, this.plot, LAND, area.flowers, area), trees: new Trees(this.wind, LAND, area.trees, area), vapor: area.water && new Vapor(area, this.wind, LAND) }));
    for (const { flowers, trees, vapor } of this.areas) { this.group.add(flowers.mesh, trees.group); if (vapor) this.group.add(vapor.mesh); }
    // Seen from the highest areas, the clouds lie further away than the camera reaches, which left black holes under the cliffs. They are behind everything, so all of them count as equally far, at the end of what it sees.
    // Moving only what is too far would tilt the whole sheet, whose corners are far outside the picture, and lay it over the forest.
    this.back = new THREE.Mesh(this.climb ? this.quad(CLIMB_CLOUDS.left, CLIMB_CLOUDS.right, -CLIMB_CLOUDS.low * SIN, CLIMB_CLOUDS.high * SIN, 0, -CLIMB_CLOUDS.deep) : this.quad(-AROUND, EAST, -(GATE.v + LOW) * SIN, AROUND), custom(/* glsl */`in vec2 aAt; out vec2 vAt; out vec3 vWorld; void main() { vAt = aAt; vWorld = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.);${this.climb ? ' gl_Position.z = gl_Position.w*.9999;' : ''} }`,
      /* glsl */`in vec2 vAt; in vec3 vWorld; ${LAND} void main() { ${this.climb ? '' : 'if (inForest(vAt.x, vAt.y, vWorld)) discard; '}o = vec4(lit(clouds(vAt), vWorld), 1.); }`, {}, { depthWrite: false }));
    this.back.renderOrder = -4; this.group.add(this.back, this.prints.mesh, this.snow.group); if (!this.climb) this.group.add(this.flowers.mesh, this.trees.group);
    for (const sheet of all) if (fileFor(sheet, 'small-color')) this.smalls.set(sheet, { color: { value: null }, depth: { value: null }, has: { value: 0 }, loading: null });
    if (!__TRY__ && this.smalls.size) setTimeout(() => { if (!this.gone) for (const sheet of this.smalls.keys()) for (const kind of ['small-color', 'small-depth']) { const image = new Image(); image.fetchPriority = 'low'; image.src = fileFor(sheet, kind)!; } }, SMALL_AHEAD_MS);
    this.tiles = [...(this.climb ? [] : [FIRST]), ...all].flatMap(sheet => Array.from({ length: sheet.cols * sheet.rows }, (_, i) => i).filter(i => fileFor(sheet, `color-${i}`)).map(i => this.tile(sheet, i))); painted.tiles = this.tiles.filter(t => t.sheet === FIRST);
    void groundReady(map).then(() => { if (!this.gone && hasGround() && !this.climb) { this.kitelets = new Kitelets(this.breeze); this.group.add(this.kitelets.group); } });
    this.group.visible = false;
  }

  /** A piece of the flat ground that fills this much of the screen: from left to right, and from low to high. side: how much of a picture at its sides belongs to its neighbors, for what the wind moves across. */
  private quad(from: number, to: number, low: number, high: number, side = 0, y = 0) {
    const shape = new THREE.BufferGeometry(), corners = [[from, high], [from, low], [to, low], [to, high]] as const;
    shape.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([u, s]) => { const { x, z } = fromMountain(u, (y * COS - s) / SIN); return [x, y, z]; }), 3));
    shape.setAttribute('aAt', new THREE.Float32BufferAttribute(corners.flatMap(([u, s]) => [u, -s / SIN]), 2));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute([side, 0, side, 1, 1 - side, 1, 1 - side, 0], 2));
    shape.setIndex([0, 1, 2, 0, 2, 3]);
    return shape;
  }

  private tile(sheet: Sheet, i: number): Tile {
    const area = this.areas.find(a => a.area === sheet)?.area, base = sheet.y ?? 0, WIDE = wideOf(sheet), TALL = tallOf(sheet), { px, pad, cols } = sheet, x = sheet.u + sheet.left + (i % cols) * WIDE, y = sheet.top - sheet.v * SIN + base * COS - Math.floor(i / cols) * TALL, uniforms: Record<string, THREE.IUniform> = { uPlot: this.plot, uFrom: { value: LOOK_FROM }, uShown: { value: 0 }, uColor: { value: null }, uDepth: { value: null }, uWater: { value: null }, uWind: this.wind, uBathers: BATHERS }, small = this.smalls.get(sheet), side = pad / (WIDE * px + pad * 2);
    // What differs from tile to tile is told in numbers beside the paint. Written into it, every tile would be a shader of its own, and the browser builds all of them before anyone can play.
    const told = (...values: number[]) => values.map(value => Number(n(value)));
    if (small) Object.assign(uniforms, { uSmall: small.color, uSmallDepth: small.depth, uHasSmall: small.has, uCell: { value: new THREE.Vector4().fromArray(told(i % cols, Math.floor(i / cols), cols, sheet.rows)) }, uSide: { value: new THREE.Vector2().fromArray(told(side, 1 - side * 2)) } });
    if (area) uniforms.uDeep = { value: new THREE.Vector3().fromArray(told(Math.max(-13.4 - base * DEEPER, -19.9), -4.5 - base * DEEPER, Math.max(-10 - base * DEEPER, -19.9))) };
    const paint = custom(/* glsl */`in vec2 aAt; out vec2 vUv, vAt; out vec3 vWorld; out vec2 vDepth;${small ? ' out vec2 vSmall; uniform vec4 uCell; uniform vec2 uSide;' : ''}
void main() { vUv = uv; vAt = aAt;${small ? ' vSmall = (vec2((uv.x - uSide.x)/uSide.y, uv.y) + uCell.xy)/uCell.zw;' : ''} vWorld = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); vDepth = vec2(gl_Position.z, projectionMatrix[2][2]); }`,
    /* glsl */`in vec2 vUv, vAt; in vec3 vWorld; in vec2 vDepth; uniform sampler2D uColor, uDepth; uniform vec3 uFrom, uPlot; uniform float uShown; ${small ? 'uniform sampler2D uSmall, uSmallDepth; uniform float uHasSmall; in vec2 vSmall;' : ''} ${area ? 'uniform vec3 uDeep;' : ''} ${LAND} ${COOL} ${area?.water ? waterGlsl(area) : ''}
void main() {
  vec2 d = ${small ? 'uShown <= 0. ? texture(uSmallDepth, vSmall).rg : ' : ''}texture(uDepth, vUv).rg;
  d = floor(d*255. + .5); float near = (d.x*256. + d.y - 2000.)/100.;
  if (uPlot.z > 0.) { // a garden's ground shows instead of the grass and flowers here, up to a ragged edge, and nothing of it past that, as far as the corners of its square
    float past = distance(vAt, uPlot.xy) - uPlot.z + (ns(vAt*vec2(9., 5.)) - .5)*.22;
    if (past < 0. && near < 1.4) near = -.5; else if (past < 3.6) near = max(near, .05);
  }
  ${this.climb ? '' : 'if (near < .06 && inForest(vAt.x, vAt.y, vWorld)) discard;'}
${area ? /* glsl */`
  // An area ends in the mist, and past that others show, or only clouds. Where nothing was painted it says 20.9.
  if (near < uDeep.x || near > 20.) discard;
  vec3 c = ${small ? 'uShown >= 1. ? texture(uColor, vUv).rgb : uHasSmall > 0. ? mix(texture(uSmall, vSmall).rgb, texture(uColor, vUv).rgb, uShown) : ' : ''}texture(uColor, vUv).rgb; c = cool(c);${area.water ? ' vec4 wet = texture(uWater, vUv); if (wet.g > .02) c = flowing(c, wet, vAt);' : ''}
  float thick = max(${small ? 'uHasSmall > 0. ? 0. : ' : ''}1. - uShown, smoothstep(uDeep.y, uDeep.z, near)); if (thick > 0.) c = mix(c, clouds(vAt), thick);` : /* glsl */`
  // Around the end of the forest the clouds lie over what is left of its ground.
  if (vAt.y > ${n(CUT - 0.4)}) near = max(near, .03);
  // Past its own sides an area may begin, so nothing of it is left there, not even clouds.
  float gone = sideMist(vAt); if (gone >= 1.) discard;
  vec3 c = cool(texture(uColor, vUv).rgb); float thick = max(1. - uShown, gone); if (thick > 0.) c = mix(c, clouds(vAt), thick);`}
  // Clouds have the light of the flat ground, as those behind everything do. Otherwise their edge shows in the evening.
  o = vec4(lit(c, vWorld + uFrom*near*(1. - thick)), 1.); gl_FragDepth = clamp((vDepth.x + near*vDepth.y)*.5 + .5, 0., 1.); }`, uniforms, { stencilWrite: false });
    const mesh = new THREE.Mesh(this.quad(x, x + WIDE, y - TALL, y, pad / (WIDE * px + pad * 2), base), paint);
    mesh.renderOrder = -3; mesh.visible = false; this.group.add(mesh);
    return { sheet, number: i, wide: WIDE, tall: TALL, x, y, mesh, shown: 0, told: 0, loading: null, ready: false };
  }

  /** Puts these pictures of a sheet into the uniforms. seen: whether a gap shows until they are there. Returns false if nobody needs them any more. */
  private async fetch(sheet: Sheet, files: readonly { readonly picture: string; readonly to: { value: unknown }; readonly kind: 'color' | 'depth' | 'water' }[], seen: boolean) {
    const images = await Promise.all(files.map(async ({ picture }) => {
      const answer = await fetch(fileFor(sheet, picture)!, { priority: seen ? 'high' : 'auto' });
      if (!answer.ok) throw new Error(`${picture} of ${sheet.name}: ${answer.status}`);
      return createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    }));
    if (this.gone) { for (const image of images) image.close(); return false; }
    files.forEach(({ to, kind }, k) => {
      const texture = new THREE.Texture(images[k]!), painted = kind === 'color', soft = kind !== 'depth';
      Object.assign(texture, { flipY: false, colorSpace: THREE.NoColorSpace, unpackAlignment: 1, generateMipmaps: painted, minFilter: painted ? THREE.LinearMipmapLinearFilter : soft ? THREE.LinearFilter : THREE.NearestFilter, magFilter: soft ? THREE.LinearFilter : THREE.NearestFilter });
      texture.needsUpdate = true;
      texture.onUpdate = () => { images[k]!.close(); texture.onUpdate = null; };
      // One that was never drawn still has its picture, which takes megabytes.
      texture.addEventListener('dispose', () => images[k]!.close());
      to.value = texture;
    });
    return true;
  }
  private async load(tile: Tile, seen: boolean) {
    const { uniforms } = tile.mesh.material, kinds = KINDS.filter(kind => fileFor(tile.sheet, `${kind}-${tile.number}`));
    tile.ready = await this.fetch(tile.sheet, kinds.map(kind => ({ picture: `${kind}-${tile.number}`, kind, to: uniforms[`u${kind[0]!.toUpperCase()}${kind.slice(1)}`]! })), seen);
  }
  private async loadSmall(sheet: Sheet, small: Small) {
    if (await this.fetch(sheet, [{ picture: 'small-color', kind: 'color', to: small.color }, { picture: 'small-depth', kind: 'depth', to: small.depth }], true)) small.has.value = 1;
  }
  private dropSmall(small: Small) { for (const u of [small.color, small.depth]) { u.value?.dispose(); u.value = null; } small.has.value = 0; small.loading = null; }
  private drop(tile: Tile) {
    for (const name of ['uColor', 'uDepth', 'uWater']) { const u = tile.mesh.material.uniforms[name]!; (u.value as THREE.Texture | null)?.dispose(); u.value = null; }
    tile.ready = false; tile.loading = null; tile.shown = 0;
  }

  /** The graphics chip lost its pictures, and once it had them they weren't kept here. They load again. */
  renew() { for (const tile of this.tiles) if (tile.ready) this.drop(tile); for (const small of this.smalls.values()) if (small.has.value) this.dropSmall(small); this.trees.renew(); for (const { trees } of this.areas) trees.renew(); }

  /** Makes room for the ground of a garden, which lies flat. One at a time. Returns how to take it back. */
  makeRoom(x: number, z: number, radius: number) { const { u, v } = onMountain(x, z), { value } = this.plot; value.set(u, v, radius); return () => { value.z = 0; }; }

  /** What shines up here at night. */
  get lamps(): readonly Lamp[] { return this.climb && PRETTIER.crystals ? CRYSTAL_LAMPS : []; }

  private get forests() { return this.climb ? this.areas.map(a => a.trees) : [this.trees, ...this.areas.map(a => a.trees)]; }
  firsNear(x: number, z: number, far: number) { return this.forests.flatMap(trees => trees.near(x, z, far)); }
  /** Someone strikes one of its firs. way: which way it is pushed. */
  strike(fir: Scenery, way: number, hard: number) { for (const trees of this.forests) if (trees.has(fir)) trees.strike(fir, way, hard); }

  /** look.focus is the place on the flat ground in the middle of the screen. at: where you really are. hurried: nobody sees the picture yet. */
  frame(look: Look, hurried: boolean) {
    const { u, v } = onMountain(look.focus.x, look.focus.z), s = -v * SIN, { wide, tall, elapsed } = look, seen: Seen = { u, s, wide, tall };
    const off = (t: Tile) => Math.max(t.x - u - wide / 2, u - wide / 2 - t.x - t.wide, s - tall / 2 - t.y, t.y - t.tall - s - tall / 2);
    if (v < GATE.v + SOON && !this.climb) { fetchMountain(); this.flowers.load(); }
    this.missing = hasGround() || v > GATE.v + 40 ? 0 : 1;
    for (const tile of this.tiles) {
      const far = off(tile);
      if (far < LOAD) tile.loading ??= this.load(tile, far < 0).catch(error => { console.error('A picture of the mountain did not load', error); setTimeout(() => { tile.loading = null; }, 1500); });
      else if (far > DROP && tile.ready) this.drop(tile);
      if (far < 0 && !tile.ready) this.missing++;
      tile.shown = tile.ready ? (hurried || far > 0 ? 1 : Math.min(1, tile.shown + elapsed * 2)) : 0;
      if (tile.shown !== tile.told) tile.mesh.material.uniforms.uShown!.value = (this.areas.find(a => a.area === tile.sheet)?.flowers ?? this.flowers).shown.value[tile.number] = tile.told = tile.shown;
      tile.mesh.visible = (tile.ready || (this.smalls.get(tile.sheet)?.has.value ?? 0) > 0) && far < 0;
    }
    if (!this.climb) { this.trees.frame(seen, elapsed, hurried, LOAD, DROP); this.missing += this.trees.missing; }
    for (const { area, flowers, trees, vapor } of this.areas) {
      const far = Math.max(area.u + area.left - u - wide / 2, u - wide / 2 - area.u - area.right, area.bottom - area.v * SIN + (area.y ?? 0) * COS - s - tall / 2, s - tall / 2 - area.top + area.v * SIN - (area.y ?? 0) * COS);
      trees.frame(seen, elapsed, hurried, LOAD, DROP); this.missing += trees.missing;
      const small = this.smalls.get(area);
      if (small && far < SMALL_LOAD) small.loading ??= this.loadSmall(area, small).catch(error => { console.error('The small picture of an area did not load', error); setTimeout(() => { small.loading = null; }, 1500); });
      else if (small?.has.value && far > SMALL_DROP) this.dropSmall(small);
      if (far < LOAD && area.flowers.plants.length) flowers.load();
      flowers.near = far < 0; if (far < 0) flowers.pick(seen); if (vapor) vapor.mesh.visible = far < 0;
    }
    const placed = (at: { x: number; z: number } | null | undefined) => at && this.shape.isBeyond(at.x, at.z) ? { ...onMountain(at.x, at.z), y: heightAt(at.x, at.z) } : null;
    const you = placed(look.me), spot = you && look.me, foe = placed(look.foe);
    const wim = look.wim && this.shape.isBeyond(look.wim.x, look.wim.z) ? { ...onMountain(look.wim.x, look.wim.z), y: look.wim.y - 0.5 } : null;
    const fighters = (look.fighters ?? []).flatMap(f => { const at = placed(f); return at ? [{ ...at, room: f.room }] : []; });
    const there = look.walkers.filter(w => this.shape.isBeyond(w.x, w.z)); if (spot) there.push({ ...spot, r: PLAYER_RADIUS });
    for (const trees of this.forests) { trees.bump(there); trees.open(you, wim, elapsed, look.fighting, foe); trees.clear(fighters, elapsed); }
    this.group.visible = s + tall / 2 > -(this.climb ? CLIMB_CLOUDS.low : GATE.v + 2) * SIN;
    if (!this.group.visible) return;
    this.breeze.frame(elapsed, u - wide / 2);
    const { x, y, z, w } = this.breeze.wind;
    this.wind.value.set(x, y, z, w); this.seen.value.set(u, s, wide / 2, tall / 2);
    const me = look.me && this.shape.isBeyond(look.me.x, look.me.z) ? onMountain(look.me.x, look.me.z) : null;
    this.kitelets?.frame(Math.min(elapsed, 0.1), me, seen);
    this.snow.frame(Math.min(elapsed, 0.1), seen, me?.v ?? 99);
  }

  dispose() {
    this.gone = true;
    if (painted.tiles[0] === this.tiles[0]) painted.tiles = [];
    for (const { flowers, trees, vapor } of this.areas) { flowers.dispose(); trees.dispose(); vapor?.dispose(); }
    for (const small of this.smalls.values()) this.dropSmall(small);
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

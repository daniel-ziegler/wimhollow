// The firs of the mountain. Each is its own picture, painted ahead with the land (`__plants` in concept/bake.js), and leans and sways as a whole from its foot, so that nothing ripples.
// Its tip follows the trunk a little later, and its branches the tip.
import * as THREE from 'three';
import type { Scenery } from '../../../rules/map';
import { fromMountain, onMountain } from '../../../rules/mountain';
import { custom } from '../ink';
import { Clearing, clearing, type Fighter } from '../clearing';
import { openAt, Opening } from '../opening';
import { BREEZE_GLSL } from './breeze';
import { COS, FIRST, SIN, type Seen, type Sheet } from './picture';

const n = (value: number) => value.toFixed(4);
interface Place { u: number; v: number; y: number }
type Tree = [u: number, v: number, y: number, x: number, top: number, wide: number, high: number, left: number, low: number];
/** Trees side by side in pictures, and where each of them stands. */
export interface Forest { readonly px: number; readonly pages: readonly { readonly file: string; readonly wide: number; readonly high: number; readonly plants: readonly (readonly number[])[] }[] }
interface Page { readonly file: string; readonly plants: readonly Tree[];  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; box: { left: number; right: number; low: number; high: number }; loading: Promise<void> | null; ready: boolean; shown: number }

/** So many firs can shake at once. How fast a blow pushes one over, for each tile of its height, and how it swings back. */
const MOST_STRUCK = 4, PUSH = 0.5, STIFF = 170, SLOWS = 5;
/** How wide the foot of a tree is, for its size, how close a body is that touches it, and how hard that shakes it. */
const FOOT = 0.32, TOUCH = 0.09, BUMP = 0.42;
/** How far around you what hides you opens, in tiles. */
const OPEN = 0.95;
/** The same in a fight, so that you see who fights you too, and about how long it takes to get there, in seconds. */
const IN_FIGHT = 2.3, WIDENS = 0.3;
/** How fast trees behind you close again once no enemy is there, in tiles a second. */
const SINKS = 3;
/** The same around Wim, and the parts of Wim on the screen, from its middle. */
const WIM_OPEN = 0.65, WIM = [-0.2, 0, 0.2];
/** How far the side of a tree is from the middle of you when it begins to open and when it is all open. It covers one side of you at the first. */
const SOON = 0.12, FULL = -0.1;
/** Your feet, your middle and your head on the screen, in tiles from your middle. */
const BODY = [-0.3, 0.1, 0.5];
/** Where the middle of a body is on the picture. */
const highOf = (at: Place) => at.v - (at.y + 0.5) * COS / SIN;
const BEND = /* glsl */`in vec4 aRoot, aCut, aCard; in float aDown, aThin; ${BREEZE_GLSL}
uniform vec3 uStruck[${MOST_STRUCK}]; out vec2 vUv, vAt; out vec3 vWorld; out float vDown; out vec3 vCard; flat out float vThin;
const vec3 RIGHT = vec3(.7431, 0., -.6691), UPS = vec3(${n(-0.6691 * SIN)}, ${n(COS)}, ${n(-0.7431 * SIN)});
/** The breeze here, so many seconds ago. */
float gustAt(float ago) { return uWind.w*blows(uWind.x - ago - uWind.y - (aRoot.w - uWind.z)*.07); }
void main() {
  vUv = aCut.xy + position.xy*aCut.zw; float side = aCard.x + position.x*aCard.z, rise = aCard.y + position.y*aCard.w, tall = aCard.y + aCard.w, up = clamp(rise/tall, 0., 1.); vCard = vec3(side, rise, tall); vThin = aThin;
  float own = fract(aRoot.w*7.31 + aDown*3.17), t = uWind.x*(.92 + .16*own) + own*40., edge = clamp(side/(aCard.z*.5), -1., 1.);
  // The trunk hardly bends near the ground and most at its tip. Heavier trees give way later.
  float ago = .35*own + .05*tall, lean = tall*.085*(gustAt(ago + .22*up) + uWind.w*.05*sin(t*1.15 - up*.5))*pow(up, 1.7);
  for (int i = 0; i < ${MOST_STRUCK}; i++) if (abs(uStruck[i].x - aRoot.w) + abs(uStruck[i].y - aDown) < .01) lean += uStruck[i].z*tall*pow(up, 1.4);
  // Branches: those the wind meets are pressed to the trunk, those behind it lift and swing, a little later than the trunk.
  float late = gustAt(ago + .4), far = abs(edge)*(1. - up*.6)*smoothstep(0., .12, up), bob = sin(t*2.7 + (edge < 0. ? 1.9 : 0.) + up*3.);
  vec2 branch = far*vec2(late*(edge < 0. ? .1 : .05) + .012*bob*late, late*(edge > 0. ? .07 : -.02) + bob*(.035*late + .006*uWind.w));
  vec2 card = vec2(side + lean, rise - lean*lean*.5/max(tall, 1.)) + branch;
  vec3 w = aRoot.xyz + RIGHT*card.x + UPS*card.y; vWorld = (modelMatrix*vec4(w, 1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWorld, 1.);
  vAt = vec2(aRoot.w + card.x, aDown - (aRoot.y*${n(COS)} + card.y)/${n(SIN)});
  // Stacked as the cone that it is: its lower branches reach toward the viewer, over what lies at its foot.
  float reach = max(aCard.z*.42*(1. - up)*sqrt(1. - edge*edge*.96), -rise/${n(SIN)}), high = max(0., rise + reach*${n(SIN)})/${n(COS)};
  vDown = aDown + reach;
  gl_Position.z = (projectionMatrix*viewMatrix*modelMatrix*vec4(aRoot.xyz + vec3(.6691*reach, high + .03, .7431*reach), 1.)).z;
}`;

export class Trees {
  readonly group = new THREE.Group();
  /** Pictures that should be in view and aren't there yet. */
  missing = 0;
  private readonly pages: Page[];
  /** Those that someone struck: where they stand, and how far they lean along the picture. */
  private readonly leans = { value: Array.from({ length: MOST_STRUCK }, () => new THREE.Vector3(1e6, 1e6, 0)) };
  /** The middle of your body on the picture, how far down the mountain you stand, and how wide the trees are open around you. Then the same for Wim. */
  private readonly me = { value: [new THREE.Vector4(), new THREE.Vector4()] as const };
  private readonly speeds = new Array<number>(MOST_STRUCK).fill(0);
  private next = 0;
  /** Every tree, as something that can be struck. The rules only know the solid circles they stand on. */
  private readonly firs: Scenery[];
  /** Those that someone leans against. */
  private touched = new Set<Scenery>();
  private gone = false;
  private readonly px: number;

  /** land: the shader's functions for the light on the mountain and the clouds around it. */
  constructor(wind: { value: THREE.Vector4 }, land: string, { px, pages }: Forest, sheet: Sheet = FIRST) {
    this.px = px;
    this.firs = pages.flatMap(({ plants }) => (plants as readonly Tree[]).map(([u, v, , , , , high]) => ({ id: -1, kind: 'pine' as const, ...fromMountain(u, v), radius: 0.35, size: high / px / 4 }))).map((s, i) => ({ ...s, id: -1 - i }));
    const card = new THREE.PlaneGeometry(1, 1, 8, 14).translate(0.5, 0.5, 0);
    this.pages = pages.map(({ file, wide, high, plants }, i) => {
      const shape = new THREE.InstancedBufferGeometry(), root: number[] = [], cut: number[] = [], size: number[] = [], down: number[] = [], box = { left: 1e9, right: -1e9, low: 1e9, high: -1e9 };
      shape.index = card.index; shape.setAttribute('position', card.getAttribute('position'));
      for (const [u, v, y, x0, y0, w, h, l, d] of plants as readonly Tree[]) {
        const { x, z } = fromMountain(u, v), s = -v * SIN + y * COS;
        root.push(x, y, z, u); cut.push(x0 / wide, 1 - (y0 + h) / high, w / wide, h / high); size.push(l, d, w / px, h / px); down.push(v);
        box.left = Math.min(box.left, u + l); box.right = Math.max(box.right, u + l + w / px); box.low = Math.min(box.low, s + d); box.high = Math.max(box.high, s + d + h / px);
      }
      shape.setAttribute('aRoot', new THREE.InstancedBufferAttribute(new Float32Array(root), 4)); shape.setAttribute('aCut', new THREE.InstancedBufferAttribute(new Float32Array(cut), 4));
      shape.setAttribute('aCard', new THREE.InstancedBufferAttribute(new Float32Array(size), 4)); shape.setAttribute('aDown', new THREE.InstancedBufferAttribute(new Float32Array(down), 1));
      const thin = new THREE.InstancedBufferAttribute(new Float32Array(plants.length), 1); thin.setUsage(THREE.DynamicDrawUsage); shape.setAttribute('aThin', thin);
      shape.instanceCount = plants.length;
      const mesh = new THREE.Mesh(shape, custom(BEND, /* glsl */`in vec2 vUv, vAt; in vec3 vWorld; in float vDown; in vec3 vCard; flat in float vThin; uniform sampler2D uPicture; uniform float uShown; uniform vec4 uMe[2]; ${land}
float chance(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
/** Whether this spot is open around you, or around Wim. These trees are painted whole, so nobody knows their single sprays. The edge is made of pointed pieces like them instead, which stay where they are on the tree and go one at a time. */
bool opened(vec4 me) {
  vec2 p = vAt*vec2(1., ${n(SIN)}), q = p - me.xy*vec2(1., ${n(SIN)}); float far = length(q), wide = me.w;
  if (vDown <= me.z || far > wide*1.16) return false;
  if (far < wide*.45) return true;
  const vec2 CELL = vec2(.17, .15); vec2 home = floor(p/CELL);
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
    vec2 id = home + vec2(i, j); float a = chance(id + 11.), b = chance(id + 57.); vec2 off = p - (id + .5 + (vec2(b, a) - .5)*.4)*CELL;
    float edge = wide*(.76 + .36*a), left = smoothstep(edge*.84, edge, length(q - off)), turn = (b < .5 ? -1. : 1.)*(.5 + .6*a);
    vec2 v = mat2(cos(turn), -sin(turn), sin(turn), cos(turn))*off/(vec2(.075, .19)*(.85 + .3*b)*max(left, .001));
    if (left > .3 && abs(v.x) < 1. - v.y*v.y) return false; }
  return true; }
/** How much is left here of a tree that makes way for a fight, from 0 to 1. Gaps in the shape of its sprays open all over it, each in its own time and the upper ones first, until they meet. */
float stays(float gone) {
  const vec2 CELL = vec2(.34, .3); vec2 p = vCard.xy + vCard.z*vec2(3.7, 1.3), home = floor(p/CELL); float high = clamp(vCard.y/vCard.z, 0., 1.), left = 1.;
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) {
    vec2 id = home + vec2(i, j); float a = chance(id + 23.), b = chance(id + 71.), wide = smoothstep(0., .55, gone*1.55 - a*.6 - (1. - high)*.35), turn = (b - .5)*1.4; vec2 off = p - (id + .5 + (vec2(b, a) - .5)*.4)*CELL;
    vec2 v = mat2(cos(turn), -sin(turn), sin(turn), cos(turn))*off/(vec2(.36, .56)*max(wide, .001)); left = min(left, smoothstep(-.12, .12, abs(v.x) + v.y*v.y - 1.)); }
  return left*(1. - smoothstep(.8, 1., gone)); }
/** The trunk below. It fades out upward, so that it shows what stands in the way and hides nobody behind it. */
vec4 trunk() {
  float high = min(.45*vCard.z, 2.2), up = vCard.y/high, wide = (.05 + .028*vCard.z)*(1. - up*.35) + .06*smoothstep(.3, 0., vCard.y), far = abs(vCard.x) - wide, side = vCard.x/max(wide, .01);
  float grain = chance(floor(vec2(vCard.x*17. + sin(vCard.y*3.)*.5, vCard.y*2.6 + vCard.z)));
  vec3 c = mix(vec3(.30, .17, .13), vec3(.47, .29, .20), smoothstep(-.9, .7, -side)); c *= .9 + .18*grain; c = mix(c, vec3(.16, .09, .09), smoothstep(-.035, -.012, far)*.8);
  return vec4(c, smoothstep(.012, -.012, far)*step(0., vCard.y)*smoothstep(1., .45, up)); }
void main() { vec4 c = texture(uPicture, vUv); float bare = 0.;
  if (vThin > 0.) { vec4 wood = trunk(); float leaves = vThin >= 1. ? 0. : stays(vThin)*c.a; bare = wood.a*(1. - leaves)*smoothstep(0., .3, vThin); float all = leaves + bare; if (all < .08) discard; c = vec4((c.a > .01 ? c.rgb/c.a*leaves : vec3(0.)) + wood.rgb*bare, all); }
  if (c.a < .08) discard; c.rgb /= c.a;
  // What hides you opens around you.
  if (bare < .5) for (int i = 0; i < 2; i++) if (uMe[i].w > 0. && opened(uMe[i])) discard;
${sheet !== FIRST ? '' : /* glsl */`
  // At the edges of the land the trees fade into the clouds, as the ground does.
  c.a *= 1. - sideMist(vAt);`}
  o = vec4(lit(c.rgb, vWorld), c.a*uShown); }`, { uWind: wind, uStruck: this.leans, uMe: this.me, uPicture: { value: null }, uShown: { value: 0 } }, { transparent: true }));
      // After the small plants, and from the back to the front.
      mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -2.4 + i * 0.01; this.group.add(mesh);
      return { file, plants: plants as unknown as readonly Tree[], mesh, box, loading: null, ready: false, shown: 0 };
    });
  }

  private async load(page: Page) {
    const image = await createImageBitmap(await (await fetch(page.file)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'premultiply', imageOrientation: 'flipY' });
    if (this.gone) { image.close(); return; }
    const texture = new THREE.Texture(image);
    Object.assign(texture, { flipY: false, colorSpace: THREE.NoColorSpace, premultiplyAlpha: false, minFilter: THREE.LinearMipmapLinearFilter });
    texture.needsUpdate = true; texture.onUpdate = () => { image.close(); texture.onUpdate = null; };
    page.mesh.material.uniforms.uPicture!.value = texture; page.ready = true;
  }
  private drop(page: Page) { const u = page.mesh.material.uniforms.uPicture!; (u.value as THREE.Texture | null)?.dispose(); u.value = null; page.ready = false; page.loading = null; page.shown = 0; }

  /** See `Mountain.renew`. */
  renew() { for (const page of this.pages) if (page.ready) this.drop(page); }

  /** load and drop: tiles from the edge of the screen. */
  frame({ u, s, wide, tall }: Seen, elapsed: number, hurried: boolean, load: number, drop: number) {
    this.missing = 0;
    this.leans.value.forEach((lean, i) => {
      for (let left = Math.min(elapsed, 0.1); left > 0; left -= 0.016) { const t = Math.min(left, 0.016); this.speeds[i]! -= (lean.z * STIFF + this.speeds[i]! * SLOWS) * t; lean.z += this.speeds[i]! * t; }
    });
    this.pages.forEach(page => {
      const { left, right, low, high } = page.box, far = Math.max(left - u - wide / 2, u - wide / 2 - right, low - s - tall / 2, s - tall / 2 - high);
      if (far < load) page.loading ??= this.load(page).catch(error => { console.error('A picture of trees did not load', error); setTimeout(() => { page.loading = null; }, 4000); });
      else if (far > drop && page.ready) this.drop(page);
      if (far < 0 && !page.ready) this.missing++;
      page.shown = page.ready ? (hurried || far > 0 ? 1 : Math.min(1, page.shown + elapsed * 2)) : 0;
      page.mesh.material.uniforms.uShown!.value = page.shown; page.mesh.visible = page.ready && far < 1;
    });
  }

  near(x: number, z: number, far: number): Scenery[] { return this.firs.filter(s => Math.hypot(s.x - x, s.z - z) - s.radius < far); }
  private readonly cleared = new Clearing<Tree>();
  /** Thins out the trees in front of those who fight. Places are in the mountain's tiles. */
  clear(fighters: readonly (Place & { room: number })[], elapsed: number) {
    const was = [...this.cleared.keys()];
    if (!this.cleared.frame(fighters as unknown as readonly Fighter[], elapsed, () => this.hiding(fighters))) return;
    const told = new Set([...was, ...this.cleared.keys()]);
    for (const page of this.pages) {
      const thin = page.mesh.geometry.getAttribute('aThin') as THREE.InstancedBufferAttribute; let changed = false;
      page.plants.forEach((tree, i) => { if (told.has(tree)) { thin.setX(i, this.cleared.of(tree)); changed = true; } });
      if (changed) thin.needsUpdate = true;
    }
  }
  private *hiding(fighters: readonly (Place & { room: number })[]) {
    for (const page of this.pages) if (page.ready) for (const tree of page.plants) for (const at of fighters) {
      const [u, v, y, , , w, h] = tree; if (Math.abs(u - at.u) > 8 || v < at.v - 1 || v > at.v + 16) continue;
      const middle = (v - highOf(at)) * SIN - y * COS, tall = h / this.px, half = w / this.px / 2;
      if (BODY.some(part => { const up = middle + part, narrow = 1 - up / tall; return up > -at.room && up < tall + at.room * 0.5 && Math.abs(u - at.u) < half * Math.max(0, Math.min(1, narrow)) * 0.9 + at.room && at.v + 0.1 - v - half * 0.84 * narrow < 0; })) { yield tree; break; }
    }
  }
  private readonly opens = [new Opening(), new Opening()] as const;
  /** How wide it opens around you by now, and how far behind you trees still open. */
  private wide = OPEN; private up = 0;
  /** Opens the trees in front of you and of Wim, the more of them one covers. at: where you stand, in the mountain's tiles, and how high. Wim is half a tile above its own. */
  open(you: Place | null, wim: Place | null, elapsed: number, fighting = false, /** An enemy close to you. What hides it opens around you as well. */ foe: Place | null = null) {
    this.wide += ((fighting && !clearing.on ? IN_FIGHT : OPEN) - this.wide) * (1 - Math.exp(-elapsed / WIDENS));
    this.around(this.me.value[0], this.opens[0], you, this.wide, BODY, elapsed, foe); this.around(this.me.value[1], this.opens[1], wim, WIM_OPEN, WIM, elapsed);
  }
  private around(value: THREE.Vector4, opening: Opening, at: Place | null, most: number, body: readonly number[], elapsed: number, foe: Place | null = null) {
    const gap = Math.min(this.gapOf(at, body), at ? this.gapOf(foe, BODY) : Infinity);
    value.w = most * opening.frame(openAt(gap, SOON, FULL), elapsed, gap);
    // An enemy further up is hidden by trees that stand behind you, so those open too. It is another enemy each picture, so this comes back slowly.
    if (at && body === BODY) this.up = Math.min(Math.max(at.v - (foe?.v ?? at.v), this.up - elapsed * SINKS, 0), IN_FIGHT);
    if (at) value.set(at.u, highOf(at), at.v + 0.1 - (body === BODY ? this.up : 0), value.w);
  }
  /** How many tiles are left until a tree hides any part of a body: how far it is beside the cone of a tree, above or below it, and in front of it. */
  private gapOf(at: Place | null, body: readonly number[]) {
    let gap = Infinity;
    if (!at) return gap;
    const high = highOf(at);
    for (const page of this.pages) if (page.ready) for (const [u, v, y, , , w, h] of page.plants) {
      if (Math.abs(u - at.u) > 12 || Math.abs(v - at.v) > 24) continue;
      const middle = (v - high) * SIN - y * COS, tall = h / this.px, half = w / this.px / 2;
      // A cone covers your feet first beside it, and your head at its foot.
      for (const part of body) { const up = middle + part, narrow = 1 - up / tall; gap = Math.min(gap, Math.max(Math.abs(u - at.u) - half * narrow * 0.9, -up, up - tall, at.v + 0.1 - v - half * 0.84 * narrow)); }
    }
    return gap;
  }
  has(fir: Scenery) { return this.firs.includes(fir); }
  /** Whoever bumps into one makes it sway a little, once for each time. */
  bump(walkers: Iterable<{ x: number; z: number; r: number }>) {
    const now = new Set<Scenery>();
    for (const w of walkers) for (const fir of this.near(w.x, w.z, 1.2)) {
      if (Math.hypot(fir.x - w.x, fir.z - w.z) > fir.size * FOOT + w.r + TOUCH) continue;
      now.add(fir);
      if (!this.touched.has(fir)) this.strike(fir, Math.atan2(fir.x - w.x, fir.z - w.z), BUMP);
    }
    this.touched = now;
  }
  /** They are flat pictures, so only what goes along the picture shows. A blow straight into it or out of it still makes them shiver. */
  strike(fir: Scenery, way: number, hard: number) {
    const { u, v } = onMountain(fir.x, fir.z), { value } = this.leans;
    let i = value.findIndex(l => Math.abs(l.x - u) + Math.abs(l.y - v) < 0.01);
    if (i < 0) { i = this.next++ % MOST_STRUCK; value[i]!.set(u, v, 0); this.speeds[i] = 0; }
    const across = Math.sin(way) * 0.7431 - Math.cos(way) * 0.6691;
    this.speeds[i] = Math.max(-1, Math.min(1, this.speeds[i]! + PUSH * hard * (Math.abs(across) < 0.4 ? 0.4 * (Math.sign(across) || 1) : across)));
  }

  dispose() { this.gone = true; for (const page of this.pages) { this.drop(page); page.mesh.geometry.dispose(); page.mesh.material.dispose(); } }
}

// The poppies, gentians and heather of the mountain. Each is its own small picture, painted ahead with the land (`__flowers` in concept/bake.js), so that it bends away from
// whoever walks there just as the plants of the forest do: both read the same map of bent stems (forest/tread.ts).
import { KINDLED_GLSL, KINDLE_GLSL, kindles } from '../forest/kindle';
import * as THREE from 'three';
import { fromMountain, GATE } from '../../../rules/mountain';
import { pictureAt } from '../decoded';
import { BARE } from '../discs';
import { BEND_UNIT, type Tread } from '../forest/tread';
import { custom } from '../ink';
import { LOOK_FROM } from '../ruin/picture';
import { BREEZE_GLSL } from './breeze';
import { COS, SIN, type Seen, type Sheet } from './picture';

/** How much further than the picture reaches flowers are drawn, in tiles, so that they are only picked again after that many steps. */
const AROUND = 5;
/** How far a flower or shrub reaches around its foot at most. */
const REACH = 3;
/** What lies under a shrub, in `aMore.x`, where a flower has 0 and a shrub 1: its shade, which falls to the right as everything's there. */
const SHADE = 2;
/** Only round shrubs have it, whose picture reaches this far below the middle of their foot, in tiles. Reeds and the red berries, stiff as well, stand on thin stems. */
const ROUND = -0.2;
const n = (value: number) => value.toFixed(4);

/** Small plants side by side in one picture, and where each of them stands. */
export interface Bed { readonly file: string; readonly px: number; readonly wide: number; readonly high: number; readonly plants: readonly (readonly number[])[] }

export class Flowers {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  /** How much of each of the land's pictures shows, from 0 to 1. */
  readonly shown = { value: [] as number[] };
  private readonly file: string;
  private picture: THREE.Texture | null = null;
  private asked = false; private gone = false;
  /** Where each stands in the picture, right and up, and everything about it in the order of the list. */
  private readonly spots: Float32Array;
  private readonly whole: readonly { readonly all: Float32Array; readonly part: THREE.InstancedBufferAttribute }[];
  private picked: Seen | null = null;

  /** plot: a garden's middle and size, where none grow. land: the shader's functions for the light on the mountain. */
  constructor(tread: Tread, wind: { value: THREE.Vector4 }, plot: { value: THREE.Vector3 }, land: string, { file, px, wide, high, plants }: Bed, { u: atU, v: atV, y: base = 0, left, right, top, bottom, cols, rows }: Sheet) {
    this.file = file; this.shown.value = new Array<number>(cols * rows).fill(0);
    const card = new THREE.PlaneGeometry(1, 1, 4, 4).translate(0.5, 0.5, 0), shape = new THREE.InstancedBufferGeometry();
    shape.index = card.index; shape.setAttribute('position', card.getAttribute('position'));
    const at: number[] = [], root: number[] = [], cut: number[] = [], card4: number[] = [], more: number[] = [];
    // From the back to the front, as they are in the list.
    for (const [u, v, y, x0, y0, w, h, l, d, kind] of (plants as readonly (readonly [number, number, number, number, number, number, number, number, number, number])[]).flatMap(p => (p[9] && p[8] < ROUND ? [[...p.slice(0, 9), SHADE] as unknown as typeof p, p] : [p]))) {
      const { x, z } = fromMountain(u, v), s = -(v - atV) * SIN + (y - base) * COS, tile = Math.max(0, Math.min(rows - 1, Math.floor((top - s) / (top - bottom) * rows))) * cols + Math.max(0, Math.min(cols - 1, Math.floor((u - atU - left) / (right - left) * cols)));
      root.push(x, y, z, u); at.push(u, y * COS - v * SIN); more.push(kind, tile);
      if (kind === SHADE) { const across = w / px; cut.push(0, 0, 1, 1); card4.push(l + across * 0.1, -across * 0.42, across * 1.08, across * 0.7); continue; }
      cut.push(x0 / wide, 1 - (y0 + h) / high, w / wide, h / high); card4.push(l, d, w / px, h / px);
    }
    this.whole = ([['aRoot', root, 4], ['aCut', cut, 4], ['aCard', card4, 4], ['aMore', more, 2]] as const).map(([name, values, size]) => {
      const all = new Float32Array(values), part = new THREE.InstancedBufferAttribute(all.slice(), size);
      shape.setAttribute(name, part);
      return { all, part };
    });
    this.spots = new Float32Array(at);
    shape.instanceCount = at.length / 2;
    this.mesh = new THREE.Mesh(shape, custom(/* glsl */`in vec4 aRoot, aCut, aCard; in vec2 aMore; uniform vec3 uPlot, uBare; uniform sampler2D uTread; ${KINDLED_GLSL} flat out vec4 vKindle; out float vUp; uniform float uShown[${cols * rows}]; ${BREEZE_GLSL}
out vec2 vUv; flat out float vShade; out vec3 vWorld; out float vShown;
/** How much closer to the camera a shrub's front is than its middle. */
const vec3 FRONT = vec3(${n(0.3 * LOOK_FROM.x)}, ${n(0.3 * LOOK_FROM.y)}, ${n(0.3 * LOOK_FROM.z)});
const vec3 RIGHT = vec3(.7431, 0., -.6691), UPS = vec3(${n(-0.6691 * SIN)}, ${n(COS)}, ${n(-0.7431 * SIN)});
/** How far a body bends what stands at a place. */
vec2 bent(vec2 at) { return (texture(uTread, at*${n(tread.across)}).xy*255. - 128.)/${n(BEND_UNIT)}; }
void main() {
  vUv = aCut.xy + position.xy*aCut.zw; vShown = uShown[int(aMore.y)];
  if (uPlot.z > 0. && distance(vec2(aRoot.w, dot(aRoot.xz - vec2(${n(GATE.x)}, ${n(GATE.z)}), vec2(.6691, .7431)) + ${n(GATE.v)}), uPlot.xy) < uPlot.z + .3) vShown = 0.;
  if (distance(aRoot.xz, uBare.xy) < uBare.z) vShown = 0.;
  vShade = step(1.5, aMore.x);
  if (vShade > .5) { vKindle = vec4(0.); vUp = 0.; vec3 lies = aRoot.xyz + RIGHT*(aCard.x + position.x*aCard.z) - vec3(.6691, 0., .7431)*(aCard.y + position.y*aCard.w); vWorld = (modelMatrix*vec4(lies, 1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWorld, 1.); gl_Position.z = (projectionMatrix*viewMatrix*vec4(vWorld + FRONT, 1.)).z; return; }
  float side = aCard.x + position.x*aCard.z, rise = aCard.y + position.y*aCard.w, tall = aCard.y + aCard.w, up = clamp(rise/tall, 0., 1.), stiff = aMore.x;
  // The same as for the plants of the forest: what is beside a body bends away from it, what is under it goes down, and a stem keeps its length.
  vec4 tread = texture(uTread, aRoot.xz*${n(tread.across)}); vKindle = texture(uKindle, aRoot.xz*${n(tread.across)}); vUp = up; tread.a = max(tread.a, alight(vKindle)); vec2 push = bent(aRoot.xz + RIGHT.xz*side*.8);
  // Nobody walks into a shrub, so it feels whoever touches it from any side.
  if (stiff > .5) push += .55*(bent(aRoot.xz + vec2(.669, .743)*.4) + bent(aRoot.xz - vec2(.669, .743)*.4) + bent(aRoot.xz + RIGHT.xz*.4) + bent(aRoot.xz - RIGHT.xz*.4)); push *= smoothstep(.01, .05, length(push))*mix(1.5, 1., stiff);
  float bend = min(length(push), 1.3), high = up; vec2 aside = vec2(0.); if (bend > .02) { high = sin(bend*up)/bend; aside = normalize(push)*(1. - cos(bend*up))/bend; }
  float t = uWind.x, blow = mix(.34, .1, stiff)*max(rise, 0.)*(1. - tread.b), gust = breezeAt(aRoot.w), sway = blow*1.6*(gust + .07*sin(t*1.1 + aRoot.w*.7 + side)) + min(blow, .1)*(gust*.9 + .06)*.45*sin(t*7. + aRoot.w*4.1 + rise*6.3);
  float stood = rise > 0. ? high*tall*(1. - .4*tread.b) : rise;
  vec3 w = aRoot.xyz + RIGHT*(side + sway) + UPS*stood + vec3(aside.x, 0., aside.y)*tall; vWorld = (modelMatrix*vec4(w, 1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWorld, 1.);
  // Stacked as if each stood straight up where it grows. Close to a body they count as lying flat, so that none hides a face.
  // A shrub is a round bush, so its front is closer than its middle. Without that the painted blades around it, whose depth is only known in coarse squares, would bite pieces out of it.
  vec3 stands = aRoot.xyz + (rise > 0. ? vec3(0., (1. - tread.a)*rise/${n(COS)} + .03, 0.) : vec3(UPS.x, 0., UPS.z)*rise/${n(SIN * SIN)} + vec3(0., .03, 0.)) + stiff*(1. - tread.a)*FRONT; gl_Position.z = (projectionMatrix*viewMatrix*modelMatrix*vec4(stands, 1.)).z;
}`, /* glsl */`in vec2 vUv; flat in float vShade; in vec3 vWorld; in float vShown; in float vUp; flat in vec4 vKindle; uniform sampler2D uPicture; ${land} ${KINDLE_GLSL}
void main() {
  if (vShade > .5) { vec2 p = vUv*2. - 1.; float a = atan(p.y, p.x), edge = length(p)*(1. + .05*sin(a*5. + vWorld.x) + .04*sin(a*9.)), dark = .42*(1. - smoothstep(.86, .97, edge))*vShown; if (dark < .02) discard; vec3 ground = vec3(.09, .27, .33); o = vec4(lit(ground, vWorld), dark); return; }
  vec4 c = texture(uPicture, vUv); if (c.a*vShown < .08) discard; vec3 leaf = c.rgb/c.a; o = vec4(kindled(lit(leaf, vWorld), leaf, vKindle, vUp, fract(sin(dot(floor(vUv*180.), vec2(12.99, 78.23)))*43758.5)), c.a*vShown); }`, { ...BARE, uTread: { value: tread.map }, uKindle: { value: tread.kindle.map }, uKindles: { value: kindles }, uWind: wind, uPlot: plot, uShown: this.shown, uPicture: { value: null } }, { transparent: true }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -2.5;
    this.mesh.visible = false;
  }

  private ready = false;
  private inView = true;
  /** Whether they may be in the picture. */
  get near() { return this.inView; }
  set near(near: boolean) { this.inView = near; this.mesh.visible = near && this.ready; }

  /** Keeps only those that are in the picture or close to it. The others cost as much to draw, although nobody sees them. */
  pick({ u, s, wide, tall }: Seen) {
    const was = this.picked;
    if (was && wide <= was.wide && tall <= was.tall && Math.abs(u - was.u) < AROUND && Math.abs(s - was.s) < AROUND) return;
    this.picked = { u, s, wide, tall };
    const right = wide / 2 + AROUND + REACH, up = tall / 2 + AROUND + REACH, { spots, whole } = this;
    let many = 0;
    for (let i = 0; i < spots.length / 2; i++) {
      if (Math.abs(spots[i * 2]! - u) > right || Math.abs(spots[i * 2 + 1]! - s) > up) continue;
      for (const { all, part } of whole) for (let k = 0, size = part.itemSize; k < size; k++) part.array[many * size + k] = all[i * size + k]!;
      many++;
    }
    for (const { part } of whole) { part.clearUpdateRanges(); part.addUpdateRange(0, many * part.itemSize); part.needsUpdate = true; }
    this.mesh.geometry.instanceCount = many;
  }

  /** Loads their picture, once. Until it is there, none show. */
  load() {
    if (this.asked) return;
    this.asked = true;
    void pictureAt(this.file).then(picture => {
      if (this.gone) { picture.dispose(); return; }
      picture.colorSpace = THREE.NoColorSpace; picture.premultiplyAlpha = true; picture.needsUpdate = true;
      this.mesh.material.uniforms.uPicture!.value = this.picture = picture; this.ready = true; this.mesh.visible = this.near;
    });
  }

  dispose() { this.gone = true; this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.picture?.dispose(); }
}

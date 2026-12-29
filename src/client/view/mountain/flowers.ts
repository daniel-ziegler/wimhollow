// The poppies, gentians and heather of the mountain. Each is its own small picture, painted ahead with the land (`__flowers` in concept/bake.js), so that it bends away from
// whoever walks there just as the plants of the forest do: both read the same map of bent stems (forest/tread.ts).
import * as THREE from 'three';
import { fromMountain, GATE } from '../../../rules/mountain';
import { pictureAt } from '../decoded';
import { BARE } from '../discs';
import { BEND_UNIT, type Tread } from '../forest/tread';
import { custom } from '../ink';
import { BREEZE_GLSL } from './breeze';
import { COS, SIN, type Sheet } from './picture';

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

  /** plot: a garden's middle and size, where none grow. land: the shader's functions for the light on the mountain. */
  constructor(tread: Tread, wind: { value: THREE.Vector4 }, plot: { value: THREE.Vector3 }, land: string, { file, px, wide, high, plants }: Bed, { u: atU, v: atV, y: base = 0, left, right, top, bottom, cols, rows }: Sheet) {
    this.file = file; this.shown.value = new Array<number>(cols * rows).fill(0);
    const card = new THREE.PlaneGeometry(1, 1, 4, 4).translate(0.5, 0.5, 0), shape = new THREE.InstancedBufferGeometry();
    shape.index = card.index; shape.setAttribute('position', card.getAttribute('position'));
    const root: number[] = [], cut: number[] = [], card4: number[] = [], more: number[] = [];
    // From the back to the front, as they are in the list.
    for (const [u, v, y, x0, y0, w, h, l, d, stiff] of plants as readonly (readonly [number, number, number, number, number, number, number, number, number, number])[]) {
      const { x, z } = fromMountain(u, v), s = -(v - atV) * SIN + (y - base) * COS, tile = Math.max(0, Math.min(rows - 1, Math.floor((top - s) / (top - bottom) * rows))) * cols + Math.max(0, Math.min(cols - 1, Math.floor((u - atU - left) / (right - left) * cols)));
      root.push(x, y, z, u); cut.push(x0 / wide, 1 - (y0 + h) / high, w / wide, h / high); card4.push(l, d, w / px, h / px); more.push(stiff, tile);
    }
    shape.setAttribute('aRoot', new THREE.InstancedBufferAttribute(new Float32Array(root), 4)); shape.setAttribute('aCut', new THREE.InstancedBufferAttribute(new Float32Array(cut), 4));
    shape.setAttribute('aCard', new THREE.InstancedBufferAttribute(new Float32Array(card4), 4)); shape.setAttribute('aMore', new THREE.InstancedBufferAttribute(new Float32Array(more), 2));
    shape.instanceCount = plants.length;
    this.mesh = new THREE.Mesh(shape, custom(/* glsl */`in vec4 aRoot, aCut, aCard; in vec2 aMore; uniform vec3 uPlot, uBare; uniform sampler2D uTread; uniform float uShown[${cols * rows}]; ${BREEZE_GLSL}
out vec2 vUv; out vec3 vWorld; out float vShown;
const vec3 RIGHT = vec3(.7431, 0., -.6691), UPS = vec3(${n(-0.6691 * SIN)}, ${n(COS)}, ${n(-0.7431 * SIN)});
/** How far a body bends what stands at a place. */
vec2 bent(vec2 at) { return (texture(uTread, at*${n(tread.across)}).xy*255. - 128.)/${n(BEND_UNIT)}; }
void main() {
  vUv = aCut.xy + position.xy*aCut.zw; vShown = uShown[int(aMore.y)];
  if (uPlot.z > 0. && distance(vec2(aRoot.w, dot(aRoot.xz - vec2(${n(GATE.x)}, ${n(GATE.z)}), vec2(.6691, .7431)) + ${n(GATE.v)}), uPlot.xy) < uPlot.z + .3) vShown = 0.;
  if (distance(aRoot.xz, uBare.xy) < uBare.z) vShown = 0.;
  float side = aCard.x + position.x*aCard.z, rise = aCard.y + position.y*aCard.w, tall = aCard.y + aCard.w, up = clamp(rise/tall, 0., 1.), stiff = aMore.x;
  // The same as for the plants of the forest: what is beside a body bends away from it, what is under it goes down, and a stem keeps its length.
  vec4 tread = texture(uTread, aRoot.xz*${n(tread.across)}); vec2 push = bent(aRoot.xz + RIGHT.xz*side*.8);
  // Nobody walks into a shrub, so it feels whoever touches it from any side.
  if (stiff > .5) push += .55*(bent(aRoot.xz + vec2(.669, .743)*.4) + bent(aRoot.xz - vec2(.669, .743)*.4) + bent(aRoot.xz + RIGHT.xz*.4) + bent(aRoot.xz - RIGHT.xz*.4)); push *= smoothstep(.01, .05, length(push))*mix(1.5, 1., stiff);
  float bend = min(length(push), 1.3), high = up; vec2 aside = vec2(0.); if (bend > .02) { high = sin(bend*up)/bend; aside = normalize(push)*(1. - cos(bend*up))/bend; }
  float t = uWind.x, blow = mix(.34, .1, stiff)*max(rise, 0.)*(1. - tread.b), gust = breezeAt(aRoot.w), sway = blow*1.6*(gust + .07*sin(t*1.1 + aRoot.w*.7 + side)) + min(blow, .1)*(gust*.9 + .06)*.45*sin(t*7. + aRoot.w*4.1 + rise*6.3);
  float stood = rise > 0. ? high*tall*(1. - .4*tread.b) : rise;
  vec3 w = aRoot.xyz + RIGHT*(side + sway) + UPS*stood + vec3(aside.x, 0., aside.y)*tall; vWorld = (modelMatrix*vec4(w, 1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vWorld, 1.);
  // Stacked as if each stood straight up where it grows. Close to a body they count as lying flat, so that none hides a face.
  vec3 stands = aRoot.xyz + (rise > 0. ? vec3(0., (1. - tread.a)*rise/${n(COS)} + .03, 0.) : vec3(UPS.x, 0., UPS.z)*rise/${n(SIN * SIN)} + vec3(0., .03, 0.)); gl_Position.z = (projectionMatrix*viewMatrix*modelMatrix*vec4(stands, 1.)).z;
}`, /* glsl */`in vec2 vUv; in vec3 vWorld; in float vShown; uniform sampler2D uPicture; ${land}
void main() { vec4 c = texture(uPicture, vUv); if (c.a*vShown < .08) discard; o = vec4(lit(c.rgb/c.a, vWorld), c.a*vShown); }`, { ...BARE, uTread: { value: tread.map }, uWind: wind, uPlot: plot, uShown: this.shown, uPicture: { value: null } }, { transparent: true }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = -2.5;
    this.mesh.visible = false;
  }

  private ready = false;
  private inView = true;
  /** Whether they may be in the picture. */
  get near() { return this.inView; }
  set near(near: boolean) { this.inView = near; this.mesh.visible = near && this.ready; }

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

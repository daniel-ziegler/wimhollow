// The firs of the mountain. Each is its own picture, painted ahead with the land (`__plants` in concept/bake.js), and leans and sways as a whole from its foot, so that nothing ripples.
// Its tip follows the trunk a little later, and its branches the tip.
import * as THREE from 'three';
import type { Scenery } from '../../../rules/map';
import { fromMountain, onMountain } from '../../../rules/mountain';
import { custom } from '../ink';
import { BREEZE_GLSL } from './breeze';
import { COS, PICTURE, SIN, type Seen } from './picture';
import list from './trees.json';

const FILES = import.meta.glob('./pictures/trees-*.webp', { eager: true, query: '?url', import: 'default' });
const { px, pages } = list, n = (value: number) => value.toFixed(4);
type Tree = [u: number, v: number, y: number, x: number, top: number, wide: number, high: number, left: number, low: number];
interface Page { mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; box: { left: number; right: number; low: number; high: number }; loading: Promise<void> | null; ready: boolean; shown: number }

/** So many firs can shake at once. How fast a blow pushes one over, for each tile of its height, and how it swings back. */
const MOST_STRUCK = 4, PUSH = 0.5, STIFF = 170, SLOWS = 5;
const BEND = /* glsl */`in vec4 aRoot, aCut, aCard; in float aDown; ${BREEZE_GLSL}
uniform vec3 uStruck[${MOST_STRUCK}]; out vec2 vUv, vAt; out vec3 vWorld;
const vec3 RIGHT = vec3(.7431, 0., -.6691), UPS = vec3(${n(-0.6691 * SIN)}, ${n(COS)}, ${n(-0.7431 * SIN)});
/** The breeze here, so many seconds ago. */
float gustAt(float ago) { return uWind.w*blows(uWind.x - ago - uWind.y - (aRoot.w - uWind.z)*.07); }
void main() {
  vUv = aCut.xy + position.xy*aCut.zw; float side = aCard.x + position.x*aCard.z, rise = aCard.y + position.y*aCard.w, tall = aCard.y + aCard.w, up = clamp(rise/tall, 0., 1.);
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
  gl_Position.z = (projectionMatrix*viewMatrix*modelMatrix*vec4(aRoot.xyz + vec3(.6691*reach, high + .03, .7431*reach), 1.)).z;
}`;

export class Trees {
  readonly group = new THREE.Group();
  /** Pictures that should be in view and aren't there yet. */
  missing = 0;
  private readonly pages: Page[];
  /** Those that someone struck: where they stand, and how far they lean along the picture. */
  private readonly leans = { value: Array.from({ length: MOST_STRUCK }, () => new THREE.Vector3(1e6, 1e6, 0)) };
  private readonly speeds = new Array<number>(MOST_STRUCK).fill(0);
  private next = 0;
  /** Every fir, as something that can be struck. The rules only know the solid circles they stand on. */
  private readonly firs: Scenery[] = pages.flatMap(({ plants }) => (plants as Tree[]).map(([u, v, , , , , high]) => ({ id: -1, kind: 'pine' as const, ...fromMountain(u, v), radius: 0.35, size: high / px / 4 }))).map((s, i) => ({ ...s, id: -1 - i }));
  private gone = false;

  /** land: the shader's functions for the light on the mountain and the clouds around it. */
  constructor(wind: { value: THREE.Vector4 }, land: string) {
    const card = new THREE.PlaneGeometry(1, 1, 8, 14).translate(0.5, 0.5, 0);
    this.pages = pages.map(({ wide, high, plants }, i) => {
      const shape = new THREE.InstancedBufferGeometry(), root: number[] = [], cut: number[] = [], size: number[] = [], down: number[] = [], box = { left: 1e9, right: -1e9, low: 1e9, high: -1e9 };
      shape.index = card.index; shape.setAttribute('position', card.getAttribute('position'));
      for (const [u, v, y, x0, y0, w, h, l, d] of plants as Tree[]) {
        const { x, z } = fromMountain(u, v), s = -v * SIN + y * COS;
        root.push(x, y, z, u); cut.push(x0 / wide, 1 - (y0 + h) / high, w / wide, h / high); size.push(l, d, w / px, h / px); down.push(v);
        box.left = Math.min(box.left, u + l); box.right = Math.max(box.right, u + l + w / px); box.low = Math.min(box.low, s + d); box.high = Math.max(box.high, s + d + h / px);
      }
      shape.setAttribute('aRoot', new THREE.InstancedBufferAttribute(new Float32Array(root), 4)); shape.setAttribute('aCut', new THREE.InstancedBufferAttribute(new Float32Array(cut), 4));
      shape.setAttribute('aCard', new THREE.InstancedBufferAttribute(new Float32Array(size), 4)); shape.setAttribute('aDown', new THREE.InstancedBufferAttribute(new Float32Array(down), 1));
      shape.instanceCount = plants.length;
      const mesh = new THREE.Mesh(shape, custom(BEND, /* glsl */`in vec2 vUv, vAt; in vec3 vWorld; uniform sampler2D uPicture; uniform float uShown; ${land}
void main() { vec4 c = texture(uPicture, vUv); if (c.a < .08) discard; c.rgb /= c.a;
  // At the edges of the land the clouds cover the trees as they do the ground.
  float edge = min(vAt.x - ${n(PICTURE.left)}, ${n(PICTURE.right)} - vAt.x), high = ${n(PICTURE.top)} + vAt.y*${n(SIN)}, thick = 1. - smoothstep(0., .35, min(edge/4., high/2.5) - ns(vAt*vec2(.3, .8))*.55); if (thick > 0.) c.rgb = mix(c.rgb, clouds(vAt), thick);
  o = vec4(lit(c.rgb, vWorld), c.a*uShown); }`, { uWind: wind, uStruck: this.leans, uPicture: { value: null }, uShown: { value: 0 } }, { transparent: true }));
      // After the small plants, and from the back to the front.
      mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = -2.4 + i * 0.01; this.group.add(mesh);
      return { mesh, box, loading: null, ready: false, shown: 0 };
    });
  }

  private async load(page: Page, i: number) {
    const image = await createImageBitmap(await (await fetch(FILES[`./pictures/trees-${i}.webp`] as string)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'premultiply', imageOrientation: 'flipY' });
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
    this.pages.forEach((page, i) => {
      const { left, right, low, high } = page.box, far = Math.max(left - u - wide / 2, u - wide / 2 - right, low - s - tall / 2, s - tall / 2 - high);
      if (far < load) page.loading ??= this.load(page, i).catch(error => { console.error('A picture of trees did not load', error); setTimeout(() => { page.loading = null; }, 4000); });
      else if (far > drop && page.ready) this.drop(page);
      if (far < 0 && !page.ready) this.missing++;
      page.shown = page.ready ? (hurried || far > 0 ? 1 : Math.min(1, page.shown + elapsed * 2)) : 0;
      page.mesh.material.uniforms.uShown!.value = page.shown; page.mesh.visible = page.ready && far < 1;
    });
  }

  near(x: number, z: number, far: number): Scenery[] { return this.firs.filter(s => Math.hypot(s.x - x, s.z - z) - s.radius < far); }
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

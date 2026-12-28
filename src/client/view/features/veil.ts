// The mist over the first island of the mountain, which hides the far half of the bridge and leaves only an outline of what comes after it, and the light of the Wartlock that clears it.
// Where it stops people is `veilAt` in rules/mountain.ts, and who has a light is in client/mist.ts.
import * as THREE from 'three';
import { LIGHT } from '../../../rules/features/mist';
import { fromMountain, GATE, onMountain } from '../../../rules/mountain';
import { between as smooth } from '../../../rules/numbers';
import type { Game } from '../../game';
import type { MistAround } from '../../mist';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { LAMPLIGHT, SKY, type Lamp } from '../sky';
import { Lights } from './goals';
import { MIST_GLSL } from './mist-close';

/** Its flat sheets, one above the other: how many, and the height of the lowest and the highest, in tiles. */
const SHEETS = { many: 7, low: 0.3, high: 6.4 } as const;
/** What they cover, in the mountain's own tiles. */
const OVER = { left: -52, right: 24, back: 8, front: 44 } as const;
/** The middle of the first island. For whoever has a light all of it goes away from this far off, and is gone from there, in tiles. */
const ISLAND = { u: -8, v: 31 }, GOES = { from: 34, gone: 17 } as const;
/** How fast it goes and comes back: most of the way in this many milliseconds. */
const SLOW = 700;
/** At most this many lights of other people make a hole in it. */
const HOLES = 6;
/** The light floats beside whoever has it this near to the island, in tiles. */
const SHOWS = { from: 52, whole: 42 } as const;
const GOLD = { uPale: 0xfff3c4, uBlue: 0xffc65c, uGlow: 0xffd98a } as const;

export class Veil {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = [];
  private readonly lights = new Lights();
  /** How much of it is there for you. */
  private much = 1; private began = false;
  private readonly values = { uTime: { value: 0 }, uTint: SKY.uTint, uPale: { value: COLORS.mist.map(c => new THREE.Color(c)) }, uMuch: { value: 1 }, uHoles: { value: Array.from({ length: HOLES }, () => new THREE.Vector3()) } };
  private readonly sheets: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  constructor() {
    const at: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i < SHEETS.many; i++) {
      const y = SHEETS.low + (SHEETS.high - SHEETS.low) * i / (SHEETS.many - 1), n = i * 4;
      for (const [u, v] of [[OVER.left, OVER.back], [OVER.left, OVER.front], [OVER.right, OVER.front], [OVER.right, OVER.back]] as const) { const { x, z } = fromMountain(u, v); at.push(x, y, z); uv.push(u, v); }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index);
    this.sheets = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.values, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */`out vec3 vAt; out vec2 vOn; void main() { vAt = position; vOn = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
      fragmentShader: /* glsl */`${MIST_GLSL} uniform float uMuch; uniform vec3 uHoles[${HOLES}]; in vec3 vAt; in vec2 vOn; out vec4 o;
        void main() {
          float high = (vAt.y - ${SHEETS.low})/${(SHEETS.high - SHEETS.low).toFixed(2)}, wave = (ns(vOn*vec2(.16, .3) + uTime*.04) - .5)*3.;
          // From the middle of the bridge on, and thinner again toward the next island.
          float v = vOn.y - (vAt.y - .3)*.95, deep = min(min((39.2 - v + wave)/3.6, (v - 13. + wave)/9.), min((vOn.x + 46. + wave*2.)/14., (14. - vOn.x + wave*2.)/14.));
          for (int i = 0; i < ${HOLES}; i++) if (uHoles[i].z > 0.) deep = min(deep, mix(1.3, (distance(vAt.xz, uHoles[i].xy) - uHoles[i].z*3.6)/3., uHoles[i].z));
          deep = min(deep, 1.35) - (1. - uMuch)*2.6;
          float c = deep + (billow(vAt.xz*.8 + high*17.) - .62)*.8 - high*.3, e = fwidth(c) + 1e-4, a = smoothstep(-e, e, c);
          if (a < .01) discard;
          vec3 color = mix(uPale[0], uPale[1], smoothstep(.12 - e, .12 + e, high + (.2 - c)*.35)); color = mix(uPale[2], color, smoothstep(.05 - e, .05 + e, c));
          o = vec4(screen(dim(color)), a*mix(.16, .42, smoothstep(.1, 1.1, deep))); }`,
    }));
    this.sheets.renderOrder = 59; this.sheets.frustumCulled = false;
    const { uniforms } = this.lights.mesh.material;
    for (const [name, color] of Object.entries(GOLD)) uniforms[name] = { value: new THREE.Color(color) };
    this.lights.mesh.renderOrder = 61;
    this.group.add(this.sheets, this.lights.mesh);
  }

  frame(game: Game, mist: MistAround, now: number, elapsed: number) {
    const me = game.me?.shown, { mountain } = game.land.map;
    this.lamps.length = 0; this.group.visible = Boolean(mountain && me);
    if (!mountain || !me) return;
    const mine = onMountain(me.x, me.z), far = Math.hypot(mine.u - ISLAND.u, mine.v - ISLAND.v), lit = mist.light.has(game.you);
    this.sheets.visible = far < 75;
    // The whole scene is lifted to where you stand, but the mist stays where it is.
    this.sheets.position.y = -heightAt(me.x, me.z);
    const wants = lit ? smooth(GOES.gone, GOES.from, far) : 1;
    this.much = this.began ? this.much + (wants - this.much) * (1 - Math.exp(-elapsed / SLOW)) : wants; this.began = true;
    this.sheets.visible &&= this.much > 0.01;
    const { uTime, uMuch, uHoles } = this.values;
    uTime.value = now / 1000 % 5000; uMuch.value = this.much;
    for (const hole of uHoles.value) hole.z = 0;
    let n = 0, holes = 0;
    for (const at of far < 90 ? mist.lights : []) {
      const on = onMountain(at.x, at.z), shows = smooth(SHOWS.from, SHOWS.whole, Math.hypot(on.u - ISLAND.u, on.v - ISLAND.v));
      if (shows <= 0) continue;
      if (holes < HOLES) uHoles.value[holes++]!.set(at.x, at.z, on.v < GATE.v + LIGHT.far ? 1 : 0);
      // It circles slowly over their head, with a few sparks around it.
      const t = now / 1000, turn = t * 0.7 + holes * 2, x = at.x + Math.cos(turn) * 0.55, z = at.z + Math.sin(turn) * 0.55, y = 2.35 + 0.09 * Math.sin(t * 1.9), high = heightAt(at.x, at.z) - heightAt(me.x, me.z);
      this.lights.put(n++, x, y + high, z, 0.62 * (1 + 0.05 * Math.sin(t * 5.3)), shows);
      for (let i = 0; i < 4; i++) { const k = (t / 1.6 + i / 4) % 1, a = i * 1.9 + Math.floor(t / 1.6 + i / 4) * 2.4; this.lights.put(n++, x + Math.cos(a) * 0.4 * k, y + high + 0.5 * k, z + Math.sin(a) * 0.4 * k, 0.12, shows * Math.min(1, k * 5, (1 - k) * 2)); }
      this.lamps.push({ x: at.x, y: 1.4 + high, z: at.z, wide: 4.5 * shows, color: LAMPLIGHT.gold });
    }
    this.lights.done(n);
  }
}

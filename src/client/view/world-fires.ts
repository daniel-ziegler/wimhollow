// Every fire that burns in the world: under pots, in camps, in lanterns. It is the fire of the burning sword (pack/edge.ts), in the same flat colors with the same edges, drawn on one card for each fire.
// All of its movement happens in the shader, so all fires of one place are a single thing to draw, however many there are.
import * as THREE from 'three';
import { LOOK } from '../pack/look';
import { linear, NOISE } from '../pack/field';
import type { Thing } from '../../rules/things';

/** From the edge to the heart, then the light around it. `hearth` is the game's fire. The others are for fires whose color says something, such as the three lamps of a camp. */
const COLORS_OF = {
  hearth: [LOOK.fire.deep, LOOK.fire.middle, LOOK.fire.bright, LOOK.fire.core, LOOK.fire.glow],
  red: ['#a81f3f', '#e23c46', '#ff7d52', '#ffd9a0', '#ff4a3c'], gold: ['#d9821f', '#f8b233', '#ffdc67', '#fffbd6', '#ffc53c'], green: ['#157a72', '#2bb59a', '#86ecbd', '#f0ffe6', '#3fe0b4'],
} as const;
export type FireColor = keyof typeof COLORS_OF;
const COLORS = Object.keys(COLORS_OF) as FireColor[];
/** Where its foot is. size: how wide it is at its foot, in tiles, about. tall: how many times as high as that. */
export interface WorldFire { readonly x: number; readonly y: number; readonly z: number; readonly size: number; readonly tall?: number; readonly color?: FireColor }

/** Along the ground toward the camera, which never turns. */
export const NEARER = { x: 0.669, z: 0.743 } as const;
/** A fire under a pot: most of it burns right below, and a few flames lick up in front. far: how far out those are, in tiles. middle: how tall the fire below is, low enough for an open pot that no flame comes up through what is in it. */
export const underPot = (x: number, y: number, z: number, size: number, far: number, tall: number, middle: number): WorldFire[] => [{ x, y, z, size, tall: middle }, ...([[-0.56, 0.54, 1], [0, 0.64, 0.72], [0.6, 0.5, 0.92]] as const).map(([side, part, high]) => ({ x: x + NEARER.x * far + NEARER.z * side * size, y, z: z + NEARER.z * far - NEARER.x * side * size, size: size * part, tall: tall * high }))];
const LAMP_FIRES = { lampred: 'red', lampgold: 'gold', lampteal: 'green' } as const;
/** Whether a fire can burn there at all, asked before anything is worked out. */
export const burnsAt = ({ kind, state }: Thing) => kind === 'lantern' || (kind === 'landmark' && (state.look === 'fire' || state.look === 'cookpot' || state.look === 'restfire' || Object.hasOwn(LAMP_FIRES, String(state.look))));
/** The fires of a thing that stands there. y: how high its ground is. */
export function firesOf({ kind, x, z, state }: Thing, y: number): WorldFire[] {
  if (kind === 'lantern') return [{ x: x + NEARER.x * 0.13, y: y + 0.36, z: z + NEARER.z * 0.13, size: 0.2, tall: 1.5 }];
  if (state.look === 'fire') return [{ x, y: y + 0.1, z, size: 0.62, tall: 1.6 }];
  if (state.look === 'cookpot') return underPot(x, y + 0.1, z, 0.6, 0.42, 1.1, 0.9);
  if (state.look === 'restfire') return underPot(x, y + 0.12, z, 0.68, 0.36, 1.35, 1.1);
  // The lamps of a camp burn lower with each blow (isle-shapes.ts).
  return [{ x, y: y + 1.24, z, size: 0.36 * (1 - 0.13 * Number(state.worn ?? 0)), tall: 1.75, color: LAMP_FIRES[state.look as keyof typeof LAMP_FIRES] }];
}

/** The card, in sizes of its fire: half its width, how far it goes below the foot, and its height for each part of `tall`. */
const CARD = { half: 1.7, low: 0.3, high: 1.75 };
const VERTEX = /* glsl */`in vec4 aAt; in vec3 aHow; out vec2 vP; flat out float vTall, vSeed; flat out int vColor;
void main() {
  vTall = aHow.x; vColor = int(aHow.y + .5); vSeed = aHow.z; vP = vec2((uv.x - .5)*2.*${CARD.half.toFixed(2)}, mix(-${CARD.low.toFixed(2)}, ${CARD.high.toFixed(2)}*vTall, uv.y));
  // It stands upright and turns only to the side, so the ground never cuts it, and stones and logs in front of it hide its foot. The camera looks down, so it is drawn taller by as much as that shortens it.
  vec3 side = vec3(viewMatrix[0][0], 0., viewMatrix[2][0]); side /= max(length(side), .001);
  gl_Position = projectionMatrix*viewMatrix*vec4(aAt.xyz + (side*vP.x + vec3(0., vP.y/max(viewMatrix[1][1], .4), 0.))*aAt.w, 1.);
}`;
const FRAGMENT = /* glsl */`precision highp float; in vec2 vP; flat in float vTall, vSeed; flat in int vColor; out vec4 o; uniform float uTime; uniform vec3 uColors[${COLORS.length * 5}]; ${NOISE}
float part(float at, float x) { float w = min(fwidth(x), .1)*.75 + 1e-5; return smoothstep(at - w, at + w, x); }
void main() {
  float T = uTime, v = clamp(vP.y/vTall, 0., 1.6), sum = 0.; vec2 p = vP;
  // The whole fire leans and wavers, the more the higher.
  p.x += (ns(vec2(p.y*1.5 - T*2.1, vSeed)) - .5)*.55*v + (ns(vec2(p.y*4.2 - T*4.3, vSeed + 5.)) - .5)*.2*v;
  for (int i = 0; i < 5; i++) {
    float n = float(i), s = vSeed + n*13.7, off = (n - 2.)*.21 + (h1(vec2(s, 2.)) - .5)*.08, mid = 1. - abs(n - 2.)*.24;
    // Each tongue shoots up and sinks back at a pace of its own.
    float high = vTall*mid*(.6 + .62*ns(vec2(T*(1.5 + .23*n), s))), k = clamp(p.y/high, 0., 1.), r = .27*(.75 + .4*mid);
    float x = p.x - off*(1. - .55*k), wide = r*sqrt(1. - k)*(1. - .3*k), d = p.y < 0. ? r - length(vec2(x, p.y*1.25)) : p.y > high ? -(p.y - high) - abs(x) : wide - abs(x);
    sum += exp(6.*min(d/r, 1.05));
  }
  float heat = log(max(sum, 1e-4))/6.;
  // It tears at its top, and pieces come off and go up.
  heat += (fb(vec2(p.x*3.4, p.y*2.3 - T*3.4) + vSeed) - .5)*(.35 + 1.25*v) - .34*v;
  heat -= 2.*smoothstep(1.2, 1.55, v);
  // Sparks.
  float spark = -1.;
  for (int i = 0; i < 4; i++) { float n = float(i), t = T*(.42 + .07*n) + n*.27 + vSeed, at = fract(t), s = h1(vec2(floor(t), n + 3.)); vec2 q = vP - vec2((s - .5)*1.1 + .16*sin(at*7. + n*2.), vTall*(.35 + 1.15*at)); spark = max(spark, 1. - length(q)/(.055*(1. - at)*step(.35, s) + 1e-4)); }
  int c = vColor*5; float x = max(.09 + heat, spark > 0. ? .6 : 0.), a = max(part(0., heat), part(0., spark)); x = clamp(x, 0., 1.);
  vec3 color = mix(mix(mix(uColors[c], uColors[c + 1], part(.3, x)), uColors[c + 2], part(.56, x)), uColors[c + 3], part(.84, x));
  // Its light in the air around it, which is over well before the edge of the card.
  vec2 g = vec2(vP.x/${CARD.half.toFixed(2)}, (vP.y - .42*vTall)/(vTall*.42 + ${CARD.low.toFixed(2)})); if (g.y > 0.) g.y *= .55; float light = 1. - smoothstep(0., .98, length(g)); light *= light*(.2 + .06*ns(vec2(T*5., vSeed)));
  if (a < .004 && light < .004) discard;
  o = vec4(screen(color)*a + screen(uColors[c + 4])*light*(1. - .8*a), a);
}`;

export class WorldFires {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private at!: THREE.InstancedBufferAttribute; private how!: THREE.InstancedBufferAttribute; private room = 0;
  constructor() {
    const paint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uTime: { value: 0 }, uColors: { value: COLORS.flatMap(name => COLORS_OF[name].map(linear)) } } });
    this.mesh = new THREE.Mesh(new THREE.InstancedBufferGeometry(), paint); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6.8; this.mesh.visible = false;
    this.fit(8);
  }
  private fit(many: number) {
    const card = new THREE.PlaneGeometry(1, 1), shape = new THREE.InstancedBufferGeometry(), each = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(many * size), size).setUsage(THREE.DynamicDrawUsage);
    shape.setIndex(card.index); for (const name of ['position', 'uv']) shape.setAttribute(name, card.getAttribute(name));
    shape.setAttribute('aAt', this.at = each(4)); shape.setAttribute('aHow', this.how = each(3)); shape.instanceCount = 0;
    this.mesh.geometry.dispose(); this.mesh.geometry = shape; this.room = many;
  }
  /** Once for each picture, with all that burn in it. */
  place(all: readonly WorldFire[], now: number) {
    this.mesh.visible = all.length > 0;
    if (!all.length) return;
    if (all.length > this.room) this.fit(all.length * 2);
    all.forEach(({ x, y, z, size, tall = 1.5, color = 'hearth' }, i) => { this.at.setXYZW(i, x, y, z, size); this.how.setXYZ(i, tall, COLORS.indexOf(color), Math.abs(x * 3.7 + z * 5.3) % 50); });
    this.at.needsUpdate = this.how.needsUpdate = true; this.mesh.geometry.instanceCount = all.length;
    this.mesh.material.uniforms.uTime!.value = now / 1000 % 1000;
  }
  /** One of it, for the loading screen. */
  static sample() { const one = new WorldFires(); one.place([{ x: 0, y: 0, z: 0, size: 1 }], 0); return one.mesh; }
}

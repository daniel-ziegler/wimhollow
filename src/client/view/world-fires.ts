// Every fire that burns in the world: under pots, in camps, in lanterns. Each is one connected flame in the flat colors of the burning sword (pack/edge.ts), with few lines, and has the shape that its place gives it.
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
/** open: one tall flame with licks at its sides, for campfires. low: wide, and it parts around the pot above it. drop: a single quiet flame, for lamps. behind: what shows of a fire behind the pot over it. mouth: an open fire inside an arched opening, which it never leaves. */
const SHAPES = ['open', 'low', 'drop', 'behind', 'mouth'] as const;
/** What hangs over a fire, as a ball: how high its middle is above the fire's foot, how wide it is from there to its side, and how far behind the fire it hangs. */
interface Over { readonly up: number; readonly r: number; readonly far: number }
export interface WorldFire { readonly x: number; readonly y: number; readonly z: number; readonly size: number; readonly tall?: number; readonly color?: FireColor; readonly shape?: (typeof SHAPES)[number]; readonly over?: Over; /** The opening of a `mouth`, in tiles: how high and how wide to each side, and which way its wall faces. */ readonly within?: { readonly high: number; readonly half: number; readonly turn: number } }

/** Along the ground toward the camera, which never turns. */
export const NEARER = { x: 0.669, z: 0.743 } as const;
/** A fire under a flat pan, which only spreads. far: how far in front of the middle it stands, in tiles, so that it licks up before the logs. */
export const underPan = (x: number, y: number, z: number, size: number, far: number, tall: number): WorldFire[] => [{ x: x + NEARER.x * far, y, z: z + NEARER.z * far, size, tall, shape: 'low' }];
/** A fire in the arch of an oven or a stove. Its card lies flat in front of the dark of the opening, so the stones around it stand before the flames. */
export const inMouth = (x: number, y: number, z: number, half: number, high: number, turn: number, tall: number): WorldFire[] => [{ x, y, z, size: half * 0.98, tall, shape: 'mouth', within: { high, half, turn } }];
/** A fire all around a pot, whose middle hangs `up` above the fire's foot and which is `r` to its side: one flame behind the pot, and one in front that licks up its sides and its front. */
export function underPot(x: number, y: number, z: number, size: number, up: number, r: number): WorldFire[] {
  // The front flame stands before the pot, so the pot never cuts it. It is raised by as much as makes its foot look as if it stood among the logs, just before the middle.
  const near = r + 0.05, back = -(r + 0.05), lift = (near - r * 0.72) * 0.84, at = (far: number, high: number) => ({ x: x + NEARER.x * far, y: y + high, z: z + NEARER.z * far, size, over: { up: up - high, r, far } });
  return [{ ...at(back, 0), shape: 'behind' }, { ...at(near, lift), shape: 'low' }];
}
const LAMP_FIRES = { lampred: 'red', lampgold: 'gold', lampteal: 'green' } as const;
/** Whether a fire can burn there at all, asked before anything is worked out. */
export const burnsAt = ({ kind, state }: Thing) => kind === 'lantern' || (kind === 'landmark' && (state.look === 'fire' || state.look === 'cookpot' || state.look === 'restfire' || Object.hasOwn(LAMP_FIRES, String(state.look))));
/** The fires of a thing that stands there. y: how high its ground is. */
export function firesOf({ kind, x, z, state }: Thing, y: number): WorldFire[] {
  if (kind === 'lantern') return [{ x: x + NEARER.x * 0.13, y: y + 0.36, z: z + NEARER.z * 0.13, size: 0.2, tall: 1.9, shape: 'drop' }];
  if (state.look === 'fire') return [{ x, y: y + 0.1, z, size: 0.52, tall: 1.75 }];
  if (state.look === 'cookpot') return underPot(x, y + 0.04, z, 0.42, 0.68, 0.53);
  if (state.look === 'restfire') return underPot(x, y + 0.04, z, 0.37, 0.82, 0.235);
  // The lamps of a camp burn lower with each blow (isle-shapes.ts).
  return [{ x, y: y + 1.24, z, size: 0.36 * (1 - 0.13 * Number(state.worn ?? 0)), tall: 1.4, shape: 'drop', color: LAMP_FIRES[state.look as keyof typeof LAMP_FIRES] }];
}

/** The card, in sizes of its fire: half its width, how far it goes below the foot, and its height for each part of `tall`. */
const CARD = { half: 1.7, low: 0.3, high: 1.75 };
const VERTEX = /* glsl */`in vec4 aAt; in vec4 aHow; in vec3 aOver; out vec2 vP; flat out vec2 vOver; flat out float vTall, vSeed; flat out int vColor, vShape;
void main() {
  vColor = int(aHow.y + .5); vSeed = aHow.z; vShape = int(aHow.w + .5);
  // Where the middle of the pot is on this card, as the camera sees it, and its half width.
  vOver = vec2(dot(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), vec3(-${NEARER.x}*aOver.z, aOver.x, -${NEARER.z}*aOver.z)), aOver.y)/aAt.w;
  bool mouth = vShape == ${SHAPES.indexOf('mouth')}; if (mouth) vOver = vec2(aOver.x*max(viewMatrix[1][1], .4), aOver.y)/aAt.w;
  // Its card reaches as high as the highest licks beside the pot, and a little further.
  vTall = aOver.y > 0. && !mouth ? (vOver.x + vOver.y*1.7)/${CARD.high.toFixed(2)} : aHow.x; vP = vec2((uv.x - .5)*2.*${CARD.half.toFixed(2)}, mix(-${CARD.low.toFixed(2)}, ${CARD.high.toFixed(2)}*vTall + (aOver.y > 0. && !mouth ? .35 : 0.), uv.y));
  // It stands upright and turns only to the side, so the ground never cuts it, and stones and logs in front of it hide its foot. The camera looks down, so it is drawn taller by as much as that shortens it.
  vec3 side = vec3(viewMatrix[0][0], 0., viewMatrix[2][0]); side /= max(length(side), .001); if (mouth) side = vec3(cos(aOver.z), 0., -sin(aOver.z));
  vec3 at = aAt.xyz + (side*vP.x + vec3(0., vP.y/max(viewMatrix[1][1], .4), 0.))*aAt.w; gl_Position = projectionMatrix*viewMatrix*vec4(at, 1.);
  // In front of a pot it is as deep as the pot is round, and not flat: then legs and posts beside the pot stand before the flames, as they do in the world. It looks the same, only what hides it changes.
  if (vShape == ${SHAPES.indexOf('low')} && aOver.y > 0.) {
    float across = vP.x*aAt.w, back = aOver.z - sqrt(max(aOver.y*aOver.y - across*across, 0.)) - .05;
    vec3 eye = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); back = min(back, max(at.y - aAt.y, 0.)*length(eye.xz)/max(eye.y, .2));
    vec4 deep = projectionMatrix*viewMatrix*vec4(at - eye*max(back, 0.)/max(length(eye.xz), .2), 1.); gl_Position.z = deep.z/deep.w*gl_Position.w;
  }
}`;
const FRAGMENT = /* glsl */`precision highp float; in vec2 vP; flat in vec2 vOver; flat in float vTall, vSeed; flat in int vColor, vShape; out vec4 o; uniform float uTime; uniform vec3 uColors[${COLORS.length * 5}]; ${NOISE}
float part(float at, float x) { float w = min(fwidth(x), .1)*.75 + 1e-5; return smoothstep(at - w, at + w, x); }
// One tongue: round at its foot, full below and drawn out to a tip that bends over. 1 in its heart, 0 at its edge.
float tongue(vec2 p, float foot, float bend, float high, float r) {
  float k = clamp(p.y/high, 0., 1.), x = p.x - foot - bend*k*k, wide = (1. - k*k*(3. - 2.*k) + .5*k*(1. - k));
  return p.y < 0. ? 1. - length(vec2(x/r, p.y/.3)) : wide - abs(x)/r - max(p.y - high, 0.)*4.;
}
// Joins two into one without a line between them.
float join(float a, float b, float soft) { float h = max(soft - abs(a - b), 0.)/soft; return max(a, b) + h*h*soft*.25; }
float slow(float pace, float n) { return ns(vec2(uTime*pace, vSeed + n*7.3)); }
void main() {
  float T = uTime, v = clamp(vP.y/vTall, 0., 1.4), outer, inner, heart = 9., warm = 0.; vec2 p = vP - vec2(0., .3);
  // All of it sways as one, in a wave that runs up through it.
  float sway = sin(p.y/vTall*3.4 - T*4.6 + vSeed)*.13 + (slow(1.1, 1.) - .5)*.4;
  if (vShape == ${SHAPES.indexOf('drop')}) {
    // A still flame behind glass or between posts: a single drop that only bends and breathes.
    p.x += sway*.7*v; outer = inner = tongue(p, 0., 0., vTall*(.86 + .16*slow(1.7, 2.)), .5);
  } else if (vShape == ${SHAPES.indexOf('low')} && vOver.y > 0.) {
    // Under a pot: it streams around it as water does around a stone, so one flame parts below and licks up both sides.
    // Above the pot's middle it goes straight up, so no lick bends in over the soup.
    vec2 q = vP - vec2(0., vOver.x); float R = vOver.y, far = max(length(vec2(q.x, min(q.y, 0.))), R*.8), high = vOver.x + R*.8 - .3, apart = far/R;
    v = clamp(p.y/high, 0., 1.4);
    p.x = q.x*(1. - R*R*.9/(far*far)) + sway*.35*v*smoothstep(R, R*1.6, far);
    // It begins narrow at the logs, and opens like a cup toward the pot.
    p.x /= mix(.68, 1., smoothstep(0., max(vOver.x - R*.7, .3), p.y));
    float bed = tongue(p, 0., 0., high*(.62 + .08*slow(1.2, 2.)), .82); outer = bed;
    // Two licks run up each side in turn, one close to the pot and one that bends away from it.
    for (int i = 0; i < 4; i++) { float side = float(i % 2)*2. - 1., outward = float(i/2); outer = join(outer, tongue(p, side*mix(.2, .46, outward), side*.12*outward, high*(mix(.68, .45, outward) + .5*slow(1.9, side + 6. + outward*5.)), mix(.3, .34, outward)), .3); }
    outer = min(outer, (apart - .9)*3.5);
    // Its front: licks that follow the pot's roundness, together at its bottom and spread out at its middle. m runs across the pot from side to side, up is the height from its bottom.
    float m = q.x/max(sqrt(max(R*R - min(q.y, 0.)*min(q.y, 0.), 0.)), R*.45), up = (q.y + R*1.06)/R, front = -1.;
    for (int i = 0; i < 3; i++) {
      float n = float(i), at = (n - 1.)*.56 + (slow(.6, n + 20.) - .5)*.16, top = .34 + .64*slow(1.7 + .15*n, n + 25.), k = clamp(up/top, 0., 1.);
      front = join(front, (1. - k*k*(3. - 2.*k) + .4*k*(1. - k)) - abs(m - at - sway*.25*k)/mix(.75, .3, smoothstep(0., .55, k)) - max(up - top, 0.)*5., .25);
    }
    front = min(front, (up + .15)*6.); outer = join(outer, front, .3);
    heart = tongue(vec2(q.x, p.y + .12), 0., sway*.3, 1.7 + .3*slow(2.2, 40.), 1.); outer = max(outer, heart - .4); inner = min(max(join(bed + .1, front - .12, .35), heart), outer + .1);
    warm = (1. - smoothstep(.94, 1., length(q)/R))*smoothstep(.2, -1.1, q.y/R)*(.3 + .14*ns(vec2(T*5., vSeed + 3.)));
  } else if (vShape == ${SHAPES.indexOf('behind')}) {
    // Behind the pot only its tips show, beside the pot and over its far rim. It has no hot heart, so that it stays in the background.
    vec2 q = vP - vec2(0., vOver.x); float R = vOver.y; outer = -1.; v = clamp(.55 + .45*q.y/(R*1.3), 0., 1.4);
    for (int i = 0; i < 5; i++) { float n = float(i) - 2.; outer = join(outer, tongue(p, n*R*.4, n*R*.05 + sway*.4, vOver.x + R*(.55 + 1.1*slow(1.6 + .1*n, n + 30.) - .12*abs(n)), R*.42), .35); }
    inner = min(outer - .1, .6);
  } else if (vShape == ${SHAPES.indexOf('low')}) {
    // Under a pot it can't rise, so it spreads: a low bed, whose tips lick outward along the pot.
    p.x += sway*.6*v;
    float bed = tongue(p, 0., 0., vTall*.62, 1.05);
    outer = bed;
    for (int i = 0; i < 3; i++) { float n = float(i), side = n - 1.; outer = join(outer, tongue(p, side*.58 + (slow(.5, n + 3.) - .5)*.16, side*.26, vTall*(.62 + .5*slow(1.5 + .2*n, n + 6.))*(1. - .1*abs(side)), .4), .5); }
    inner = join(bed, outer - .3, .3); heart = bed;
  } else {
    // An open fire: one tall flame, and a smaller lick at each side that comes and goes.
    p.x += sway*v;
    float main = tongue(p, 0., 0., vTall*(.88 + .2*slow(1.6, 2.)), .66); outer = main;
    for (int i = 0; i < 2; i++) { float side = float(i)*2. - 1.; outer = join(outer, tongue(p, side*.42, side*.12, vTall*(.3 + .5*slow(1.3, side + 5.)), .32), .45); }
    // Now and then its tip comes off, goes up and is gone.
    float t = T*.75 + vSeed, at = fract(t), r = .13*(1. - at)*smoothstep(0., .15, at)*step(.3, h1(vec2(floor(t), 4.)));
    if (r > .01) outer = max(outer, tongue(p - vec2((h1(vec2(floor(t), 9.)) - .5)*.3, vTall*(.88 + .5*at)), 0., .05, r*3., r));
    inner = main;
  }
  // In an oven it stays inside the opening, with its light: straight sides, and round above.
  float inside = 1.; if (vShape == ${SHAPES.indexOf('mouth')}) inside = 1. - length(vec2(vP.x/vOver.y, max(vP.y/vOver.x - .45, 0.)/.55));
  // Like the sword's fire, it is torn toward its tips, by noise that rises through it, and a fleck comes off now and then.
  outer += (ns(vec2(p.x*2.6 + vSeed, p.y*2.2 - T*3.4)) - .5)*(vShape == ${SHAPES.indexOf('drop')} ? .16 : .5)*smoothstep(.15, .9, v);
  int c = vColor*5; float a = part(0., min(outer, inside));
  // Flat tones, each inside the one before. The darkest is only a rim that grows toward the tips.
  vec3 color = mix(mix(mix(uColors[c], uColors[c + 1], part(.16*smoothstep(.2, .9, v), outer)), uColors[c + 2], part(.34, min(inner, outer))), uColors[c + 3], part(.68, min(min(inner, outer), heart) - .22*v));
  // Its light in the air around it, which is over well before the edge of the card.
  vec2 g = vec2(vP.x/${CARD.half.toFixed(2)}, (vP.y - .42*vTall)/(vTall*.42 + ${CARD.low.toFixed(2)})); if (g.y > 0.) g.y *= .55; float light = 1. - smoothstep(0., .98, length(g)); light *= vShape == ${SHAPES.indexOf('behind')} ? 0. : light*(.2 + .06*ns(vec2(T*5., vSeed)))*part(0., inside);
  if (a < .004 && light < .004 && warm < .004) discard;
  o = vec4(screen(color)*a + screen(uColors[c + 4])*(light*(1. - .8*a) + warm*(1. - a)), a);
}`;

export class WorldFires {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private at!: THREE.InstancedBufferAttribute; private how!: THREE.InstancedBufferAttribute; private over!: THREE.InstancedBufferAttribute; private room = 0;
  constructor() {
    const paint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uTime: { value: 0 }, uColors: { value: COLORS.flatMap(name => COLORS_OF[name].map(linear)) } } });
    this.mesh = new THREE.Mesh(new THREE.InstancedBufferGeometry(), paint); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6.8; this.mesh.visible = false;
    this.fit(8);
  }
  private fit(many: number) {
    const card = new THREE.PlaneGeometry(1, 1, 14), shape = new THREE.InstancedBufferGeometry(), each = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(many * size), size).setUsage(THREE.DynamicDrawUsage);
    shape.setIndex(card.index); for (const name of ['position', 'uv']) shape.setAttribute(name, card.getAttribute(name));
    shape.setAttribute('aAt', this.at = each(4)); shape.setAttribute('aHow', this.how = each(4)); shape.setAttribute('aOver', this.over = each(3)); shape.instanceCount = 0;
    this.mesh.geometry.dispose(); this.mesh.geometry = shape; this.room = many;
  }
  /** Once for each picture, with all that burn in it. */
  place(all: readonly WorldFire[], now: number) {
    this.mesh.visible = all.length > 0;
    if (!all.length) return;
    if (all.length > this.room) this.fit(all.length * 2);
    all.forEach(({ x, y, z, size, tall = 1.5, color = 'hearth', shape = 'open', over, within }, i) => { this.at.setXYZW(i, x, y, z, size); this.how.setXYZW(i, tall, COLORS.indexOf(color), Math.abs(x * 3.7 + z * 5.3) % 50, SHAPES.indexOf(shape)); this.over.setXYZ(i, over?.up ?? within?.high ?? 0, over?.r ?? within?.half ?? 0, over?.far ?? within?.turn ?? 0); });
    this.at.needsUpdate = this.how.needsUpdate = this.over.needsUpdate = true; this.mesh.geometry.instanceCount = all.length;
    this.mesh.material.uniforms.uTime!.value = now / 1000 % 1000;
  }
  /** One of it, for the loading screen. */
  static sample() { const one = new WorldFires(); one.place([{ x: 0, y: 0, z: 0, size: 1 }], 0); return one.mesh; }
}

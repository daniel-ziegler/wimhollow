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
/** open: one tall flame with licks at its sides, for campfires. low: under a pot, where it parts around it and licks up its front. ring: under a pan, where it can't rise and comes out all around. drop: a single quiet flame, for lamps. behind: what shows of a fire behind the pot over it. mouth: an open fire inside an arched opening, which it never leaves. */
const SHAPES = ['open', 'low', 'drop', 'behind', 'mouth', 'ring'] as const;
/** What hangs over the middle of a fire, as a ball: how high its middle is above the fire's foot, and how wide it is from there to its side. */
interface Over { readonly up: number; readonly r: number }
export interface WorldFire { readonly x: number; readonly y: number; readonly z: number; readonly size: number; readonly tall?: number; readonly color?: FireColor; readonly shape?: (typeof SHAPES)[number]; readonly over?: Over; /** The opening of a `mouth`, in tiles: how high and how wide to each side, and which way its wall faces. */ readonly within?: { readonly high: number; readonly half: number; readonly turn: number } }

/** Along the ground toward the camera, which never turns. */
export const NEARER = { x: 0.669, z: 0.743 } as const;
/** A fire under a flat pan, which only spreads: a ring of low licks around it. half: how wide the pan is to its side. */
export const underPan = (x: number, y: number, z: number, size: number, half: number, tall: number): WorldFire[] => [{ x, y, z, size, tall, shape: 'ring', over: { up: 0, r: half } }];
/** A fire in the arch of an oven or a stove. Its card lies flat in front of the dark of the opening, so the stones around it stand before the flames. */
export const inMouth = (x: number, y: number, z: number, half: number, high: number, turn: number, tall: number): WorldFire[] => [{ x, y, z, size: half * 0.98, tall, shape: 'mouth', within: { high, half, turn } }];
/** A fire all around a pot, whose middle hangs `up` above the fire's foot and which is `r` to its side: one flame behind the pot, and one in front that licks up its sides and its front. Both stand on the same round bed. */
export const underPot = (x: number, y: number, z: number, size: number, up: number, r: number): WorldFire[] => (['behind', 'low'] as const).map(shape => ({ x, y, z, size, shape, over: { up, r } }));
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

/** The card, in sizes of its fire: half its width, how far it goes below the foot, and its height for each part of `tall`. Below the foot it lies on the ground toward the camera, for the near half of the round bed and the light around it. */
const CARD = { half: 1.85, low: 0.98, high: 1.75 };
/** How flat a circle on the ground looks from the camera (`lookFrom` in land.ts). */
const FLAT = '.558';
const is = (shape: (typeof SHAPES)[number]) => `vShape == ${SHAPES.indexOf(shape)}`;
const VERTEX = /* glsl */`in vec4 aAt; in vec4 aHow; in vec3 aOver; out vec2 vP; flat out vec2 vOver; flat out float vTall, vSeed; flat out int vColor, vShape; flat out vec4 vSlow[4]; flat out float vFlick; flat out vec4 vFront[5]; uniform float uTime; ${NOISE}
void main() {
  vColor = int(aHow.y + .5); vSeed = aHow.z; vShape = int(aHow.w + .5);
  // How each lick goes up and down by itself: the same for the whole card, so it is worked out here and not for each point. 0 is its sway, 1 the middle, 2 to 5 the sides, 6 to 10 the near edge, and 11 to 15 where those stand.
  for (int i = 0; i < 16; i++) vSlow[i/4][i%4] = ns(vec2(uTime*(i == 0 ? 1.1 : i < 2 ? 1.6 : i < 6 ? 1.5 + .1*float(i) : i < 11 ? 1.1 + .1*float(i) : .55), vSeed + float(i)*7.3));
  vFlick = ns(vec2(uTime*5., vSeed));
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), eye = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]); float c = max(up.y, .4), e = max(eye.y, .2);
  // Where the middle of the pot is on this card, as the camera sees it, and its half width.
  bool mouth = ${is('mouth')}, pot = aOver.x > 0. && !mouth; vOver = vec2(aOver.x*c, aOver.y)/aAt.w;
  // The licks at the front of a pot: where each stands on the near edge of the bed, where its tip is on the belly, and how high that is above its foot.
  for (int i = 0; i < 5; i++) {
    float turn = (float(i) - 2.)*.52 + (vSlow[(11 + i)/4][(11 + i)%4] - .5)*.3, lat = mix(-.65, .6, vSlow[(6 + i)/4][(6 + i)%4]); vec2 foot = min(vOver.y*.78, .8)*.9*vec2(sin(turn), -cos(turn)*${FLAT}), tip = vec2(0., vOver.x) + vOver.y*vec2(cos(lat)*sin(turn), sin(lat)*.83 - cos(lat)*cos(turn)*${FLAT});
    vFront[i] = vec4(foot, tip.x, max(tip.y - foot.y, .25));
  }
  // Its card reaches as high as the highest licks beside the pot, and a little further.
  vTall = pot ? (vOver.x + vOver.y*1.7)/${CARD.high.toFixed(2)} : aHow.x; vP = vec2((uv.x - .5)*2.*(${is('behind')} ? vOver.y*1.35 + .15 : ${CARD.half.toFixed(2)}), mix(${is('behind')} ? .05 : -${CARD.low.toFixed(2)}, ${CARD.high.toFixed(2)}*vTall + (pot ? .35 : 0.), uv.y));
  if (mouth) { gl_Position = projectionMatrix*viewMatrix*vec4(aAt.xyz + (vec3(cos(aOver.z), 0., -sin(aOver.z))*vP.x + vec3(0., vP.y/c, 0.))*aAt.w, 1.); return; }
  // On the screen it is flat. How near each point is follows the round fire that it shows, and only decides what hides it: an upright roll that stands on the bed, and the ground around its foot. So the far logs lie behind the flames and the near ones before them, and poles beside a pot stand where they do in the world.
  vec2 p = vP*aAt.w; float r = pot || ${is('ring')} ? aOver.y + .05 : .34*aAt.w, roll = sqrt(max(r*r - p.x*p.x, 0.)); if (${is('behind')}) roll = -r; if (${is('open')}) roll *= 1. - .8*clamp(uv.y*1.6 - .5, 0., 1.);
  float near = ${is('drop')} ? p.y*e/c : max(p.y*e/c + roll/c, .03 - p.y*c/e);
  vec3 side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); gl_Position = projectionMatrix*viewMatrix*vec4(aAt.xyz + side*p.x + up*p.y + eye*near, 1.);
}`;
const FRAGMENT = /* glsl */`precision highp float; in vec2 vP; flat in vec2 vOver; flat in float vTall, vSeed; flat in int vColor, vShape; flat in vec4 vSlow[4]; flat in float vFlick; flat in vec4 vFront[5]; out vec4 o; uniform float uTime; uniform vec3 uColors[${COLORS.length * 5}]; ${NOISE}
float part(float at, float x) { float w = min(fwidth(x), .1)*.75 + 1e-5; return smoothstep(at - w, at + w, x); }
// One tongue: round at its foot, full below and drawn out to a tip that bends over. 1 in its heart, 0 at its edge.
float tongue(vec2 p, float foot, float bend, float high, float r) {
  float k = clamp(p.y/high, 0., 1.), x = p.x - foot - bend*k*k, wide = (1. - k*k*(3. - 2.*k) + .5*k*(1. - k));
  return p.y < 0. ? 1. - length(vec2(x/r, p.y/max(r*${FLAT}, .2))) : wide - abs(x)/r - max(p.y - high, 0.)*4.;
}
// Joins two into one without a line between them.
float join(float a, float b, float soft) { float h = max(soft - abs(a - b), 0.)/soft; return max(a, b) + h*h*soft*.25; }
// One that stands on the round bed, at this turn from the front (0) over the right to the back. It leans toward the middle.
float lick(vec2 p, float turn, float bed, float high, float r, float bend) { vec2 foot = bed*vec2(sin(turn), -cos(turn)*${FLAT}); return tongue(p - foot, 0., bend - foot.x*.55, high, r); }
// The bed itself: a round of embers that lies on the ground.
float disc(vec2 p, float r) { return 1. - length(vec2(p.x, p.y/${FLAT}))/r; }
float slow(int i) { return vSlow[i/4][i%4]; }
// The hottest part: a round that lies in the bed, with one swell in its middle.
float glowing(vec2 p, float r, float high) { return max(disc(p, r*1.5*(.9 + .2*slow(10))), .0) + .5*max(tongue(p, 0., 0., high*(.5 + .12*slow(9)), r*.8), 0.); }
void main() {
  float T = uTime, v = clamp(vP.y/vTall, 0., 1.4), outer, inner, heart = 9., warm = 0.; vec2 p = vP - vec2(0., .3);
  // All of it sways as one, in a wave that runs up through it.
  float sway = sin(p.y/vTall*3.4 - T*4.6 + vSeed)*.13 + (slow(0) - .5)*.4;
  // Most of the card has only light, and is done at once.
  if (abs(vP.x) > (vOver.y > 0. ? vOver.y*1.35 + .15 : 1.05) || vP.y < -.62) { outer = inner = -1.; }
  else if (${is('drop')}) {
    // A still flame behind glass or between posts: a single drop that only bends and breathes.
    p.x += sway*.7*v; outer = inner = tongue(p, 0., 0., vTall*(.86 + .16*slow(1)), .5);
  } else if (${is('low')}) {
    // Under a pot: it stands all around the bed, and streams around the pot as water does around a stone. Above the pot's middle it goes straight up, so no lick bends in over the soup.
    p = vP; vec2 q = vP - vec2(0., vOver.x); float R = vOver.y, far = max(length(vec2(q.x, min(q.y, 0.))), R*.8), high = vOver.x + R*.8, wide = min(R*.78, .8);
    v = clamp(p.y/high, 0., 1.4); p.x = q.x*(1. - R*R*.52/(far*far)*smoothstep(-.1, .5, p.y)) + sway*.35*v*smoothstep(R, R*1.6, far);
    float bed = disc(vP, wide*1.25); outer = bed;
    // Two licks run up each side in turn, from the near and the far part of the bed.
    for (int i = 0; i < 4; i++) { float side = float(i % 2)*2. - 1., back = float(i/2); outer = join(outer, lick(p, side*mix(1.05, 1.9, back), wide, high*(mix(.62, .5, back) + .5*slow(2 + i)), .3, side*.22), .22); }
    outer = min(outer, max((far/R - .9)*3.5, bed*1.5));
    // Under a kettle that hangs high, the middle is filled up to its bottom.
    outer = join(outer, tongue(vP, 0., 0., max((vOver.x - R)*1.5, .1), .5), .2);
    // What lies under the pot is hidden by its round bottom, so of the bed a crescent shows.
    float belly = (length(q)/R - .9)*8.; outer = min(outer, max(belly, outer - 2.*smoothstep(0., -.4, belly)));
    // Its front: licks that stand around the near edge of the bed, and come out from under the pot and up along its belly, as far as a ring around it that the camera sees from above. So the one in the middle is short, and the others fan out and reach higher, into those at the sides.
    float front = -1.;
    if (q.y < R*.45) for (int i = 0; i < 5; i++) {
      vec4 f = vFront[i]; float k = clamp((vP.y - f.y)/f.w, 0., 1.);
      front = join(front, tongue(vec2(vP.x - mix(f.x, f.z, k*(2. - k)) - sway*.15*k, vP.y - f.y), 0., 0., f.w, .3), .2);
    }
    float near = min(bed, belly); outer = join(outer, front, .2); inner = min(join(near*1.2, front - .1, .25), outer);
    heart = min(disc(vP + vec2(0., .1), wide*1.25)*1.3 + .12*slow(9) + .14*max(front, 0.), belly + .68);
    warm = (1. - smoothstep(.94, 1., length(q)/R))*smoothstep(.2, -1.1, q.y/R)*(.3 + .14*vFlick);
  } else if (${is('behind')}) {
    // Behind the pot only its tips show, beside the pot and over its far rim. It has no hot heart, so that it stays in the background.
    p = vP; vec2 q = vP - vec2(0., vOver.x); float R = vOver.y; outer = -1.; v = clamp(.55 + .45*q.y/(R*1.3), 0., 1.4);
    for (int i = 0; i < 5; i++) { float n = float(i) - 2.; outer = join(outer, tongue(p - vec2(0., R*.35), n*R*.4, n*R*.05 + sway*.4, vOver.x + R*(.3 + 1.1*slow(6 + i) - .12*abs(n)), R*.42), .35); }
    inner = min(outer - .1, .3);
  } else if (${is('ring')}) {
    // Under a pan it can't rise, so it comes out around its near edge: a round bed, with short licks along it.
    p = vP; float R = vOver.y, bed = min(disc(p, R*.98), (.02 - p.y)*3.); outer = bed;
    for (int i = 0; i < 5; i++) { float n = float(i) - 2.; outer = join(outer, lick(p, n*.62 + (slow(11 + i) - .5)*.3, R*.82, vTall*(.34 + .4*slow(6 + i)), .3, n*.16 + sway*.3), .2); }
    inner = outer - .12; heart = -1.; v = clamp((p.y + R*.5)/vTall, 0., 1.4);
  } else if (${is('mouth')}) {
    // In an arch: one flame, and a smaller lick at each side.
    p.x += sway*v; float main = tongue(p, 0., 0., vTall*(.88 + .2*slow(1)), .66); outer = main;
    for (int i = 0; i < 2; i++) { float side = float(i)*2. - 1.; outer = join(outer, tongue(p, side*.42, side*.12, vTall*(.3 + .5*slow(2 + i)), .32), .45); }
    inner = main;
  } else {
    // An open fire: it stands on a round bed. Licks at the back and the sides in the darker tone, a tall one in the middle, and short bright ones at the near edge, which begin lower on the screen.
    p = vP; p.x += sway*v; const float wide = .44; float bed = disc(p, .74), main = tongue(p, 0., 0., vTall*(.95 + .14*slow(1)), .5); outer = join(bed, main, .2);
    for (int i = 0; i < 4; i++) { float side = float(i % 2)*2. - 1., back = float(i/2); outer = join(outer, lick(p, side*mix(1.45, 2.2, back), wide, vTall*(mix(.2, .36, back) + .42*slow(2 + i)), .27, side*.26), .2); }
    float front = bed; for (int i = 0; i < 3; i++) { float n = float(i) - 1.; front = join(front, lick(p, n*.85 + (slow(11 + i) - .5)*.3, wide*.9, vTall*(.3 + .34*slow(6 + i)), .27, n*.05), .2); }
    outer = join(outer, front, .2); inner = join(front, main - .1, .25); heart = glowing(p + vec2(0., .04), .42, vTall);
    // Now and then its tip comes off, goes up and is gone.
    float t = T*.75 + vSeed, at = fract(t), r = .13*(1. - at)*smoothstep(0., .15, at)*step(.3, h1(vec2(floor(t), 4.)));
    if (r > .01) outer = max(outer, tongue(p - vec2((h1(vec2(floor(t), 9.)) - .5)*.3, vTall*(1.04 + .5*at)), 0., .05, r*3., r));
  }
  // In an oven it stays inside the opening, with its light: straight sides, and round above.
  float inside = 1.; if (${is('mouth')}) inside = 1. - length(vec2(vP.x/vOver.y, max(vP.y/vOver.x - .45, 0.)/.55));
  // Like the sword's fire, it is torn toward its tips, by noise that rises through it, and a fleck comes off now and then.
  if (outer > -.6) outer += (ns(vec2(p.x*2.6 + vSeed, p.y*2.2 - T*3.4)) - .5)*(${is('drop')} ? .16 : ${is('open')} ? .36 : .5)*smoothstep(.15, .9, v);
  int c = vColor*5; float a = part(0., min(outer, inside));
  bool round = ${is('low')} || ${is('open')};
  // Flat tones, each inside the one before. The darkest is only a rim that grows toward the tips.
  vec3 color = mix(mix(mix(uColors[c], uColors[c + 1], part(.16*smoothstep(.2, .9, v), outer)), uColors[c + 2], part(.34, min(inner, outer))), uColors[c + 3], part(.68, min(round ? min(heart, outer*2.5) : min(min(inner, outer), heart), 9.) - .22*v));
  // Its light: an oval that lies on the ground around it, and a little in the air. Both are over well before the edge of the card.
  float light = 0.;
  if (${is('mouth')} || ${is('drop')}) { vec2 g = vec2(vP.x/1.7, (vP.y - .42*vTall)/(vTall*.42 + .3)); if (g.y > 0.) g.y *= .55; light = 1. - smoothstep(0., .98, length(g)); light *= light*(.2 + .06*vFlick)*part(0., inside); }
  else if (!(${is('behind')})) { float lies = max(disc(vP, 1.8), 0.), air = max(1. - length(vec2(vP.x/1.5, (vP.y - .4*vTall)/(vTall*(vP.y > .4*vTall ? .9 : .6)))), 0.); light = (lies*lies*.34 + air*air*.14)*(.88 + .24*vFlick); }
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
    const card = new THREE.PlaneGeometry(1, 1, 12, 8), shape = new THREE.InstancedBufferGeometry(), each = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(many * size), size).setUsage(THREE.DynamicDrawUsage);
    shape.setIndex(card.index); for (const name of ['position', 'uv']) shape.setAttribute(name, card.getAttribute(name));
    shape.setAttribute('aAt', this.at = each(4)); shape.setAttribute('aHow', this.how = each(4)); shape.setAttribute('aOver', this.over = each(3)); shape.instanceCount = 0;
    this.mesh.geometry.dispose(); this.mesh.geometry = shape; this.room = many;
  }
  /** Once for each picture, with all that burn in it. */
  place(all: readonly WorldFire[], now: number) {
    this.mesh.visible = all.length > 0;
    if (!all.length) return;
    if (all.length > this.room) this.fit(all.length * 2);
    all.forEach(({ x, y, z, size, tall = 1.5, color = 'hearth', shape = 'open', over, within }, i) => { this.at.setXYZW(i, x, y, z, size); this.how.setXYZW(i, tall, COLORS.indexOf(color), Math.abs(x * 3.7 + z * 5.3) % 50, SHAPES.indexOf(shape)); this.over.setXYZ(i, over?.up ?? within?.high ?? 0, over?.r ?? within?.half ?? 0, within?.turn ?? 0); });
    this.at.needsUpdate = this.how.needsUpdate = this.over.needsUpdate = true; this.mesh.geometry.instanceCount = all.length;
    this.mesh.material.uniforms.uTime!.value = now / 1000 % 1000;
  }
  /** One of it, for the loading screen. */
  static sample() { const one = new WorldFires(); one.place([{ x: 0, y: 0, z: 0, size: 1 }], 0); return one.mesh; }
}

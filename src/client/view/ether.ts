// Light as thin as breath: a few strands that wander, drift apart and dissolve, each time in another way. For what should look like a spirit and not like a drawn line.
// Each piece is one flat strip between two places, and all that shows on it is worked out for every point of the picture, so it costs four corners and has no edges.
// The Emberwood Greatbow uses it: behind its arrows, for the way that they are about to take, for the line of its right click on the ground, and for what is drawn in to that line (features/greatbow.ts).
import * as THREE from 'three';
import { share } from '../others';

const VERTEX = /* glsl */`uniform vec2 uSize; uniform float uNear, uBend; out vec2 vAt; void main() { vAt = vec2(position.y*uSize.x, position.x*2.*uSize.y); vec4 at = modelViewMatrix*vec4(position, 1.); at.xyz += mat3(viewMatrix)*vec3(0., uBend*4.*position.y*(1. - position.y), 0.); gl_Position = projectionMatrix*at; at.z += uNear; vec4 near = projectionMatrix*at; gl_Position.z = near.z/near.w*gl_Position.w; }`;
const SHARED = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; uniform vec2 uSize; uniform vec3 uGlow, uCore; uniform float uMuch, uT, uSeed, uOn, uSpeed;
float rnd(float n) { return fract(sin(n*127.1 + 11.7)*43758.5453); }
float soft(float x) { float i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(rnd(i), rnd(i + 1.), f); }
float wander(float x) { return soft(x)*2. - 1. + .5*(soft(x*2.3 + 40.)*2. - 1.); }
/** Light lies over the picture and only partly covers it. bright: its white heart. airy: the glow around that. */
void shine(float bright, float airy) { float a = clamp(bright + airy, 0., 1.)*uMuch; if (a < .004) discard; o = vec4(mix(uGlow, uCore, clamp(bright*1.5, 0., 1.))*a, a*.72); }
`;
/** What an arrow leaves in the air. Right behind it the light is one bright body. Then it comes apart into strands, which curl away from each other as they fade. */
const WAKE = /* glsl */`${SHARED}
void main() {
  float d = vAt.x, s = vAt.y, behind = uOn - d; if (behind < 0.) discard;
  float age = clamp(behind/uSpeed/LASTS, 0., 1.), bright = 0., airy = 0.;
  for (int i = 0; i < 3; i++) {
    float k = float(i), seed = uSeed + k*37.3, far = .03 + (.16 + .13*k)*smoothstep(0., .9, age);
    float at = s - far*wander(d*(.42 + .13*k) + seed - age*.9) - .05*age*wander(d*1.7 + seed*2.), w = (.02 + .045*age)*(.35 + 1.1*soft(d*.7 + seed*3.)), x = abs(at);
    float part = (k < .5 ? 1. : .62)*smoothstep(.12 + .5*age, .62 + .4*age, soft(d*.6 + seed*5. + age*.7));
    bright += part*exp(-x*x/(w*w)); airy += part*.3*exp(-x/(w*4. + .03));
  }
  float left = pow(1. - age, 1.7); bright *= left*.8; airy *= left;
  // The body of light that the arrow pulls along.
  float w = .05 + .035*behind, body = exp(-behind/1.5); bright += body*.9*exp(-s*s/(w*w)); airy += .5*exp(-behind/2.4)*exp(-s*s/(w*w*9.));
  // Where it left the bow the air flashes for a moment.
  airy += .9*exp(-pow((d - 1.1)/.5, 2.) - s*s/.05)*pow(max(0., 1. - age*3.2), 2.);
  float edge = smoothstep(uSize.y, uSize.y*.6, abs(s))*smoothstep(0., .5, d)*smoothstep(uSize.x, uSize.x - .8, d);
  edge *= smoothstep(0., .55, behind); shine(bright*edge, airy*edge);
}`;
/** What the arrow of the greatbow's right click leaves: two thick streams of light that wind around its way, wider and wider, around a bright core. */
const TORRENT = /* glsl */`${SHARED}
void main() {
  float d = vAt.x, s = vAt.y, behind = uOn - d; if (behind < 0.) discard;
  float age = clamp(behind/uSpeed/LASTS, 0., 1.), bright = 0., airy = 0., opens = smoothstep(0., 2.2, behind)*(.2 + .34*age);
  for (int i = 0; i < 3; i++) {
    float k = float(i), seed = uSeed + k*31.7, turn = d*.8 - age*1.5 + k*2.6 + 2.1*wander(d*.33 + seed), front = .5 + .5*cos(turn);
    float at = s - opens*sin(turn)*(.35 + 1.1*soft(d*.55 + seed)) - .1*age*wander(d*1.4 + seed), w = (.028 + .05*age)*(.4 + .9*front)*(.35 + 1.3*soft(d*.6 + seed*3.))*(1.25 - .35*k), x = abs(at);
    float part = (.35 + .65*front)*smoothstep(.05 + .6*age, .5 + .5*age, soft(d*.55 + seed*5. + age*.5));
    bright += part*exp(-x*x/(w*w)); airy += part*.42*exp(-x/(w*3.5 + .04));
  }
  float left = pow(1. - age, 1.5); bright *= left; airy *= left;
  float w = .075 + .04*behind, body = exp(-behind/2.2); bright += body*exp(-s*s/(w*w)); airy += .75*exp(-behind/3.2)*exp(-s*s/(w*w*10.));
  airy += 1.1*exp(-pow((d - 1.2)/.6, 2.) - s*s/.1)*pow(max(0., 1. - age*2.6), 2.);
  float edge = smoothstep(uSize.y, uSize.y*.6, abs(s))*smoothstep(0., .5, d)*smoothstep(uSize.x, uSize.x - .8, d)*smoothstep(0., .55, behind); shine(bright*edge, airy*edge);
}`;
/** Light that streams in from all around to the middle, where the tip of an arrow is. uOn: how far it has come, from 0 to 1. */
const GATHERS = /* glsl */`${SHARED}
void main() {
  vec2 p = vec2(vAt.x - uSize.x*.5, vAt.y)/uSize.y; float r = length(p), bright = 0., airy = 0.;
  float turn = atan(p.y, p.x) + 1.1*r*r - .5*uOn;
  for (int i = 0; i < 2; i++) {
    float k = float(i), many = 7. + 4.*k, at = (turn/6.28318 + .5 + .07*wander(r*2. + uSeed + k*9.))*many, cell = mod(floor(at), many), own = rnd(cell*1.7 + uSeed + k*13.), x = abs(fract(at) - .5)*r*6.28/many;
    float t = fract(own*3.7 + uOn*(1.3 + .5*own)), head = 1. - t, tail = (r - head)/(.16 + .3*own), part = smoothstep(0., .12, tail)*pow(max(0., 1. - tail), 1.5)*step(0., tail)*smoothstep(0., .25, t)*step(.25, own);
    float w = .012 + .016*own; bright += part*exp(-x*x/(w*w)); airy += .35*part*exp(-x/(w*3.));
  }
  airy += (.25 + .75*uOn)*.8*exp(-r*r/(.012 + .03*uOn)); bright += uOn*uOn*.9*exp(-r*r/.006);
  float edge = smoothstep(1., .7, r); shine(bright*edge, airy*edge);
}`;
/** A curtain of light that stands on the ground, like the northern lights: bright at its foot, and torn into rays that wander along it. uOn: how high it is, from 0 to 1. uSpeed: how little of a bright line its foot is. */
const VEIL = /* glsl */`${SHARED}
void main() {
  float d = vAt.x, q = vAt.y/uSize.y*.5 + .5, bends = d + .3*wander(q*1.2 + d*.3 + uSeed + uT*.5);
  float high = uOn*(.3 + .75*soft(d*.55 + uSeed + uT*.6))*(.7 + .3*soft(bends*3.1 - uT*1.3)), up = q/max(.02, high);
  float rays = pow(soft(bends*2.6 + uSeed*2. + uT*.9), 2.2)*.8 + .4*pow(soft(bends*6.3 - uT*1.4), 3.);
  float fades = pow(max(0., 1. - up), .95), airy = (.3 + 1.15*rays)*fades, bright = .9*rays*rays*fades*fades + .6*(1. - uSpeed)*exp(-(q - .04)*(q - .04)/.0016)*min(1., uOn*2.);
  float edge = smoothstep(0., 1.3, d)*smoothstep(uSize.x, uSize.x - 2.2, d)*mix(smoothstep(0., .05, q), smoothstep(0., .16, q), uSpeed)*smoothstep(1., .8, q); shine(bright*edge, airy*edge);
}`;
/** Light that wells up out of the ground around somebody's feet and holds them, like roots made of light. It lies flat. uOn: how far it has spread, from 0 to 1. uSpeed: how bright it flares. */
const POOL = /* glsl */`${SHARED}
void main() {
  vec2 p = vec2(vAt.x - uSize.x*.5, vAt.y)/uSize.y; float r = length(p), turn = atan(p.y, p.x), bright = 0., airy = 0.;
  for (int i = 0; i < 2; i++) {
    float k = float(i), many = 6. + 3.*k, at = (turn/6.28318 + .5 + .055*sin(r*7. + uSeed + k*3. + uT*.7))*many, cell = mod(floor(at), many), own = rnd(cell*2.3 + uSeed + k*17.), far = uOn*(.55 + .42*own), x = abs(fract(at) - .2 - .6*rnd(cell + uSeed*2. + k))*r*6.28/many;
    float w = (.05 + .05*own)*max(0., 1. - r/far) + .006, part = smoothstep(far, far*.45, r)*smoothstep(.1, .3, r);
    bright += part*exp(-x*x/(w*w)); airy += .5*part*exp(-x/(w*2.5));
  }
  float body = uOn*(.5 + .16*sin(turn*3. + uSeed + uT*.8) + .1*sin(turn*5. - uT*1.1 + uSeed*2.));
  airy += (.75 + .6*uSpeed)*smoothstep(body, body*.25, r); bright = bright*(.55 + .5*uSpeed) + .5*uSpeed*smoothstep(body, 0., r);
  float edge = smoothstep(1., .8, r); shine(bright*edge, airy*edge);
}`;
/** The light of that pool on whoever stands in it: it rises from below over their feet and is gone at their middle. It stands, and its foot follows the round of the pool. uSpeed: how bright it flares, which also carries it higher. */
const RISES = /* glsl */`${SHARED}
void main() {
  float x = vAt.y/uSize.y, d = vAt.x/uSize.x - .2*(1. - sqrt(max(0., 1. - x*x))); if (d < 0.) discard;
  float high = (.62 + .38*uSpeed)*(.6 + .55*soft(x*2.6 + uSeed + uT*.5)), rays = .35 + .9*pow(soft(x*5. + uSeed*3. - uT*.8), 1.6);
  float fades = pow(max(0., 1. - d/high), 1.5)*uOn, side = pow(max(0., 1. - x*x), .8)*smoothstep(1., .75, abs(x))*smoothstep(0., .14, d)*smoothstep(1., .75, vAt.x/uSize.x);
  shine((.4 + .5*uSpeed)*rays*rays*fades*fades*side, (.55 + .75*rays)*fades*side);
}`;
/** What the last and strongest arrow of the greatbow leaves: one broad, straight body of white light, with the air torn open to both sides behind its tip. */
const COMET = /* glsl */`${SHARED}
void main() {
  float d = vAt.x, s = vAt.y, behind = uOn - d; if (behind < 0.) discard;
  float age = clamp(behind/uSpeed/LASTS, 0., 1.), left = pow(1. - age, 1.6), q = abs(s), side = s < 0. ? 1. : 2.;
  // The body: thick right behind the tip, and torn into long pieces as it goes.
  float w = (.05 + .11*smoothstep(0., 1.6, behind))*(1. - .55*age)*(.75 + .5*soft(d*.5 + uSeed)), torn = smoothstep(.1 + .9*age, .45 + .9*age, soft(d*.8 + uSeed*3.) + .45);
  float bright = exp(-s*s/(w*w))*left*(.35 + .65*torn), airy = .7*exp(-s*s/(w*w*7.))*left;
  // Two wings of air, swept back from it, that open and tear.
  float opens = (.1 + .62*(1. - exp(-behind*.42)))*(.8 + .4*soft(d*.6 + side*9. + uSeed)), wing = (.02 + .06*min(1., behind*.3))*(.5 + soft(d*.9 + side*5. + uSeed)), off = (q - (opens + .1*wander(d*.8 + side*21. + uSeed)*min(1., behind*.4))*uSize.y)/wing;
  float wings = pow(max(0., 1. - age*1.7), 1.5)*smoothstep(.3 + .5*age, .75 + .4*age, soft(d*1.1 + side*13. + uSeed) + .12);
  bright += .75*wings*exp(-off*off); airy += .4*wings*exp(-abs(off)*.5)*step(q, opens*uSize.y + wing);
  // The air bursts open in front of the bow.
  airy += 1.3*exp(-pow((d - 1.3)/.75, 2.) - s*s/.2)*pow(max(0., 1. - age*2.4), 2.);
  float edge = smoothstep(uSize.y, uSize.y*.75, q)*smoothstep(0., .5, d)*smoothstep(uSize.x, uSize.x - .8, d)*smoothstep(0., .45, behind); shine(bright*edge, airy*edge);
}`;
/** A line that lies on the ground like light through mist. uOn: how far it has run. uSpeed: how lively it is, from 0 to 1. */
const LINE = /* glsl */`${SHARED}
void main() {
  float d = vAt.x, s = vAt.y, bright = 0., airy = 0.;
  for (int i = 0; i < 2; i++) {
    float k = float(i), seed = uSeed + k*23.1, far = .035 + .05*k + .1*uSpeed*k;
    float at = s - far*wander(d*(.5 + .2*k) + seed + uT*(.35 - .8*k)), w = (.014 + .02*uSpeed)*(.5 + soft(d*.8 + seed*3. - uT*.6)), x = abs(at), part = (1. - .45*k)*(.3 + .7*soft(d*.9 + seed*5. - uT*(1.1 + k)));
    bright += part*exp(-x*x/(w*w)); airy += part*.3*exp(-x/(w*3.5 + .03));
  }
  airy += .2*(.6 + .4*soft(d*.5 - uT))*exp(-s*s/(.04 + .03*uSpeed));
  float edge = smoothstep(uSize.y, uSize.y*.5, abs(s))*smoothstep(0., 1.1, d)*smoothstep(uOn, uOn - 1.6, d)*(1. - .55*d/uSize.x);
  shine(bright*edge, airy*edge);
}`;
/** The way that an arrow is about to take through the air, as a spirit foresees it. uSpeed: how close it is to being let go, from 0 to 1. Its strands come together onto the way as that gets closer, and a faint light runs ahead along them. */
const PATH = /* glsl */`${SHARED}
void main() {
  float d = vAt.x, s = vAt.y, bright = 0., airy = 0., loose = 1. - .75*uSpeed;
  for (int i = 0; i < 2; i++) {
    float k = float(i), seed = uSeed + k*23.1, far = (.05 + .09*k)*loose*smoothstep(0., 1.5, d);
    float at = s - far*wander(d*(.45 + .2*k) + seed - uT*(.5 + .5*k)), w = (.012 + .012*uSpeed)*(.6 + .8*soft(d*.8 + seed*3. - uT)), x = abs(at), part = (1. - .4*k)*(.35 + .65*soft(d*.7 + seed*5. - uT*(2.4 + k)));
    bright += part*exp(-x*x/(w*w)); airy += part*.3*exp(-x/(w*4. + .03));
  }
  airy += .22*(.5 + .5*soft(d*.45 - uT*1.8))*exp(-s*s/(.018 + .02*loose));
  float edge = smoothstep(uSize.y, uSize.y*.5, abs(s))*smoothstep(0., .6, d)*smoothstep(uSize.x, uSize.x - 3., d)*(1. - .5*d/uSize.x);
  shine(bright*edge, airy*edge);
}`;
/** Breath that is drawn in from both sides to the line in the middle. uOn: how far out it still is, from 1 to 0. */
const DRAWN = /* glsl */`${SHARED}
void main() {
  float d = vAt.x, s = vAt.y, side = sign(s), q = abs(s)/uSize.y, bright = 0., airy = 0.;
  // A thin mist goes in front, in one wave that is nowhere straight.
  float wave = uOn + .16*wander(d*.45 + uSeed + side*5.)*min(1., uOn*2.5), gone = q - wave;
  airy += .34*(.55 + .45*soft(d*.8 + q*2. + uSeed))*smoothstep(-.1, .05, gone)*exp(-max(0., gone)/.2);
  for (int i = 0; i < 2; i++) {
    float k = float(i), seed = uSeed + k*19.7 + side*7.3;
    // Each strand comes in after it on a bent way of its own, some long and some hardly there.
    float u = (d + (.5 + .4*k)*wander(q*1.3 + seed)*q + .8*q*q*side)*(.55 + .4*k) + seed*3., cell = floor(u), own = rnd(cell*1.7 + seed*2.), at = abs(fract(u) - .5 - .5*(rnd(cell + seed) - .5)), goes = .25 + .55*own*own;
    float t = clamp((q - wave + .1*rnd(cell*3.1 + seed))/goes, 0., 1.), w = .012 + .055*sin(3.1416*pow(t, .6))*(.4 + own), part = smoothstep(.0, .22, t)*pow(1. - t, 1.3)*smoothstep(.2, .7, own);
    bright += .75*part*exp(-at*at/(w*w)); airy += part*.3*exp(-at/(w*2.5 + .02));
  }
  float edge = (1. - smoothstep(.72, 1., q))*smoothstep(.2, 1.4, d)*smoothstep(uSize.x, uSize.x - 1.4, d);
  shine(bright*edge*.8, airy*edge);
}`;
/** Air that an arrow of wood tears open: pale streaks that run along its way, whole right behind it and in shreds further back. In clean steps like the gust of a blade, not as soft as light. */
const GUST = /* glsl */`${SHARED}
float rows(float x, float y) { float i = floor(y), f = fract(y); f = f*f*(3. - 2.*f); return mix(soft(x + rnd(i)*60.), soft(x + rnd(i + 1.)*60.), f); }
void main() {
  float d = vAt.x, behind = uOn - d; if (behind < 0.) discard;
  float age = clamp(behind/uSpeed/GUST_LASTS, 0., 1.), s = vAt.y - .05*age*wander(d*.5 + uSeed), f = .6*rows(d*.45 + uSeed, s*17. + uSeed) + .4*rows(d*1.3 - uSeed, s*38. + uSeed*3.);
  // It opens behind the tip, and each side ends where its own streaks do.
  float wide = uSize.y*(.16 + .74*(1. - exp(-behind*.75)))*(1. + .15*wander(d*.6 + sign(s)*7. + uSeed)), v = 1. - abs(s)/wide - (1. - f)*(.3 + 1.15*age) - .5*age;
  float e = fwidth(v)*.75 + .004, rim = smoothstep(-e, e, v), mid = smoothstep(-e, e, v - .16), heart = smoothstep(-e, e, v - .4);
  float a = (rim*.3 + mid*.32 + heart*.3)*(1. - age*age)*smoothstep(0., .5, d)*smoothstep(uSize.x, uSize.x - .8, d)*uMuch; if (a < .004) discard;
  o = vec4(mix(uGlow*mix(.72, 1., mid), uCore, max(heart, mid*.35))*a, a);
}`;
/** How long an arrow's wake stays in the air, in seconds. */
export const WAKE_LASTS = 0.46, GUST_LASTS = 0.34;
const KINDS = { wake: WAKE, torrent: TORRENT, gathers: GATHERS, veil: VEIL, pool: POOL, rises: RISES, comet: COMET, line: LINE, path: PATH, drawn: DRAWN, gust: GUST };
/** Its white heart, and the glow around that: moonlight on birch. */
export const MOONLIT = { glow: '#b9c8ff', core: '#ffffff' };
/** The glow of its right click, which is deeper, so that both are told apart at a glance. */
export const DEEP_LIGHT = '#7f86ff';

const along = new THREE.Vector3(), across = new THREE.Vector3(), face = new THREE.Vector3(), SQUARE = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), BENDS = new THREE.PlaneGeometry(1, 1, 1, 10).translate(0, 0.5, 0);
export class Ether {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly uniforms = { uSize: { value: new THREE.Vector2() }, uGlow: { value: new THREE.Vector3() }, uCore: { value: new THREE.Vector3() }, uMuch: { value: 0 }, uT: { value: 0 }, uSeed: { value: 0 }, uOn: { value: 0 }, uSpeed: { value: 0 }, uNear: { value: 0 }, uBend: { value: 0 } };
  constructor(kind: keyof typeof KINDS, order = 9) {
    this.mesh = new THREE.Mesh(kind === 'gust' ? BENDS : SQUARE, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: KINDS[kind].replace('GUST_LASTS', GUST_LASTS.toFixed(2)).replace('LASTS', WAKE_LASTS.toFixed(2)), side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; this.mesh.visible = false;
  }
  /** One picture of it, from one place to another and `wide` to each side. eye: from the camera into the world, or straight down for what lies on the ground. on and speed: see the kind. */
  show(from: THREE.Vector3, to: THREE.Vector3, wide: number, eye: THREE.Vector3, { much, seed, now, on, speed, near = 0, bend = 0, glow = MOONLIT.glow, core = MOONLIT.core }: { much: number; seed: number; now: number; on: number; speed: number; /** So much nearer to the camera does it count, in tiles, so that short grass doesn't cover what lies on the ground. */ near?: number; /** So much higher is its middle than its ends, in tiles. Only the gust bends. */ bend?: number; glow?: string; core?: string }) {
    const { uniforms: u, mesh } = this, long = along.subVectors(to, from).length(); mesh.visible = much > 0.01 && long > 0.05; if (!mesh.visible) return;
    across.crossVectors(along, eye).normalize(); face.crossVectors(across, along).normalize();
    mesh.matrix.makeBasis(across.multiplyScalar(wide * 2), along, face).setPosition(from); mesh.matrixWorldNeedsUpdate = true;
    u.uSize.value.set(long, wide); u.uMuch.value = much * share(); u.uT.value = now / 1000 % 1000; u.uSeed.value = seed; u.uOn.value = on; u.uSpeed.value = speed; u.uNear.value = near; u.uBend.value = bend;
    for (const [value, color] of [[u.uGlow.value, glow], [u.uCore.value, core]] as const) { const n = Number.parseInt(color.slice(1), 16); value.set(n >> 16, n >> 8 & 255, n & 255).divideScalar(255); }
  }
  dispose() { this.mesh.material.dispose(); }
}

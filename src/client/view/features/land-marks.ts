// Where something is about to come down: a plain red circle that fills up until it hits. Every warning looks like that, and only its shape says what comes (strip.ts).
// The storm bell of the Tollstorm is all blue lightning instead. The older looks, drawn as what lands there, are still here for the lab to compare.
// The rules use a circle, and every edge here only ever bites into that circle a little, so what looks safe is safe.
import * as THREE from 'three';
import { layFlat } from '../decks';
import { ON_GROUND } from '../ink';

/** On: warnings are drawn as what lands there. some: they are plain red, but a few have a little shape of their own in that red (SOME, and SOME_STRIPS in strip.ts). Only the combat lab has a switch for both, to compare (ui/features/feel-try.ts). */
export const LAND = { on: false, some: true };
/** What every plain warning is painted with. d: how far outside of its shape, in tiles. full: whether it has filled up to here. */
export const PLAIN_GLSL = /* glsl */`vec4 plain(float d, float full, float px, float show) {
  float inside = 1. - smoothstep(-px, 0., d), edge = inside*smoothstep(-.06 - px, -.06, d);
  return vec4(mix(vec3(1., .09, .1), vec3(1., .42, .34), edge), show*inside*max(edge, mix(.42, .78, full)));
}
/** The same with a little drawing in it, in a deeper and a lighter red. */
vec4 plainWith(float d, float full, float px, float show, float deep, float light) {
  vec4 c = plain(d, full, px, show); float inside = 1. - smoothstep(-px, 0., d), edge = inside*smoothstep(-.06 - px, -.06, d);
  deep *= inside*(1. - edge); light *= inside*(1. - edge);
  return vec4(mix(mix(c.rgb, vec3(.5, .02, .06), deep), vec3(1., .5, .42), light), max(c.a, show*max(deep*.82, light*.85)));
}`;
/** outer: how far the wave behind a smash will go. front: that wave as it runs. bell: how far the sound goes, which boulders stop. */
export type LandLook = 'smash' | 'scorch' | 'net' | 'rock' | 'honey' | 'rip' | 'front' | 'outer' | 'bell' | 'plain';
const LOOKS: readonly LandLook[] = ['smash', 'scorch', 'net', 'rock', 'honey', 'rip', 'front', 'outer', 'bell', 'plain'];
/** Those that keep a shape of their own while the rest is plain red: cracks under a smash, the meshes of a net, a puddle of honey. */
const SOME: readonly LandLook[] = ['smash', 'net', 'honey'];
/** In how many ways around the reach of a bell is written down. */
const WAYS = 512;

const FRAGMENT = /* glsl */`varying vec2 vP; uniform float uR, uFill, uShow, uAge, uSeed, uFrom, uDeep, uHole; uniform sampler2D uReach;
const float TAU = 6.2831853; const vec3 RED = vec3(.87, .12, .16), RIM = vec3(1., .87, .5), DARK = vec3(.24, .07, .09);
float h1(float n) { return fract(sin(n*127.1 + uSeed)*43758.5); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed)*43758.5); }
float jag(float s, float step, float seed) { float i = floor(s/step), f = fract(s/step); return mix(h1(i + seed), h1(i + 1. + seed), f)*2. - 1.; }
/** The same around a circle in n pieces, without a seam. */
float turn(float t, float n, float seed) { float s = (t/TAU + .5)*n, i = floor(s); return mix(h1(mod(i, n) + seed), h1(mod(i + 1., n) + seed), fract(s)); }
float line(float off, float wide, float px) { return 1. - smoothstep(wide, wide + px, abs(off)); }
/** Jagged cracks out from the middle, as long as \`far\`, thinner the further they go. */
float cracks(float l, float t, float n, float far, float from, float px) {
  float k = floor(t/TAU*n + .5), id = mod(k + n, n), q = t - k/n*TAU - (h1(id + 3.) - .5)*.35, s = l*cos(q), a = l*sin(q), own = far*mix(.72, 1., h1(id + 9.));
  float on = step(from, l)*step(l, own), wide = .095*max(0., 1. - .75*(l - from)/max(own - from, .01));
  float c = on*line(a - .17*jag(s, .34, id*7.)*smoothstep(from, from + .4, l), wide, px);
  // Each splits once on its way.
  float fork = from + (own - from)*.45, side = h1(id + 20.) > .5 ? 1. : -1.;
  return max(c, on*step(fork, l)*line(a - side*(l - fork)*.55 - .1*jag(s, .26, id*5. + 2.), wide*.7, px));
}
${PLAIN_GLSL}
void main() {
#if LOOK == 9
  float e = length(vP), p = max(fwidth(vP.x), fwidth(vP.y))*1.2;
  if (uHole > 0.) {
    gl_FragColor = plain(max(e - uR, uHole - e), step(e, mix(uHole, uR, uFill)), p, uShow*.8);
    #include <colorspace_fragment>
    return;
  }
  if (e < uFrom) discard;
  gl_FragColor = plain(uDeep > 2. ? max(e - uR, uFrom - e) : e - uR, step(e, uR*uFill), p, uShow*(uFrom > 0. ? min(1., .4*uDeep) : 1.));
  #include <colorspace_fragment>
  return;
#endif
  float l = length(vP), t = atan(vP.x, vP.y), px = max(fwidth(vP.x), fwidth(vP.y))*1.2, R = uR, d, ink = 0., glow = 0., wide = .07, full;
  vec3 inkOf = DARK, glowOf = RIM, base = RED, rim = RIM; float weak = .38, strong = .62;
#if LOOK == 0
  d = l - R*(1. - .1*turn(t, 26., 1.));
  ink = cracks(l, t, 9., R*uFill*1.02, 0., px);
  // Slabs that break along a ring, once the cracks have passed.
  ink = max(ink, step(R*.5, R*uFill)*line(l - R*(.44 + .07*turn(t, 14., 5.)), .035, px)*step(.35, turn(t, 9., 8.)));
#elif LOOK == 1
  // Flames lick inward from the edge, and the ground chars from the middle with embers in its cracks.
  float beat = floor(uAge*10.), tongues = (t/TAU + .5)*19., which = floor(tongues), lean = fract(tongues);
  // Each tongue leans over to one side, and is as long as it likes at every beat.
  d = l - R*(1. - .13*(.35 + .65*h1(which + mod(beat, 4.)*31.))*(lean < .3 ? lean/.3 : (1. - lean)/.7));
  float burnt = l - R*uFill*(.86 + .12*turn(t, 13., 4.));
  vec2 g = vP*2.1, cell = floor(g), f = fract(g); float near = 9., next = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); float e = length(o + .15 + .7*vec2(h2(cell + o), h2(cell + o + 40.)) - f); if (e < near) { next = near; near = e; } else next = min(next, e); }
  ink = .95*(1. - smoothstep(0., px, burnt)); glow = .9*line(next - near, .045, px*1.5)*step(burnt, 0.)*step(.3, h2(cell + 7.)); glowOf = vec3(1., .42, .1);
  glow = max(glow, line(burnt, .05, px));
  rim = vec3(1., .66, .2); wide = .09; weak = .52; base = vec3(.93, .1, .07);
#elif LOOK == 2
  // The rim of the net hangs in small bows between its weights.
  d = l - R*(1. - .07*abs(sin(t*7.)));
  float a = .35; vec2 g = mat2(cos(a), sin(a), -sin(a), cos(a))*vP/.36, m = abs(fract(g) - .5);
  glow = max(line((.5 - m.x)*.36, .024, px), line((.5 - m.y)*.36, .024, px)); glow = max(glow, 1. - smoothstep(.055, .055 + px, length(.5 - m)*.36));
  float on = floor(t/TAU*14. + .5)/14.*TAU; glow = max(glow, 1. - smoothstep(.075, .075 + px, length(vP - R*.97*vec2(sin(on), cos(on)))));
  glowOf = vec3(1., .95, .8); rim = glowOf;
#elif LOOK == 3
  float side = (floor((t/TAU + .5)*7.) + .5)/7.*TAU - TAU*.5;
  d = l*cos(t - side) - R*.91;
  // The shadow of the stone, larger the closer it is, and cracks where it will strike.
  ink = max(1. - smoothstep(0., px, l - R*uFill*(.42 + .14*turn(t, 6., 3.))), cracks(l, t, 5., R*.92*uFill, R*.3*uFill, px));
#elif LOOK == 4
  d = l - R*(.955 + .028*sin(t*5. + uSeed) + .017*sin(t*8. + 2.));
  float pour = l - R*uFill*(.9 + .06*sin(t*5. + uSeed) + .04*sin(t*8. + 2.));
  ink = .5*(1. - smoothstep(0., px, pour)); inkOf = vec3(1., .6, .1);
  // Its shine, a bent stroke on one side.
  glow = line(l - R*uFill*.66, .045*R, px)*step(abs(t + 2.3), .5)*step(.25, uFill); glowOf = vec3(1., .94, .7); rim = vec3(.72, .13, .1); wide = .09;
#elif LOOK == 5
  // Cut out with zigzag scissors, stitched along the edge, and slit open from the middle.
  float n = floor(R*TAU/.42), z = abs(fract(t/TAU*n) - .5)*2.;
  d = l - (R - .13*z);
  glow = line(l - (R - .33), .035, px)*step(.42, fract(t/TAU*n*.75)); glowOf = vec3(1., .95, .86);
  float k = floor(t/TAU*5. + .5), q = t - k/5.*TAU, s = l*cos(q), far = R*.78*uFill;
  ink = step(s, far)*(1. - smoothstep(0., px, abs(l*sin(q)) - .24*sin(3.1416*clamp(s/max(far, .01), 0., 1.))));
#elif LOOK == 6
  // Clods of earth, thrown up along the front. Its outer side is where it hurts.
  float n = floor(R*TAU/.62), i = floor((t/TAU + .5)*n), f = fract((t/TAU + .5)*n), high = .16 + .22*h1(i);
  float back = .13*step(.55, h1(i + 60.)), clod = max(l - R + back, max(R - back - high - l, (abs(f - .5) - .3 - .16*h1(i + 30.))*.5));
  float gone = R - l, tail = step(0., gone)*step(gone, .95)*cracks(l, t, 13., R, max(0., R - .95), px);
  float solid = 1. - smoothstep(0., px, clod), side = solid*(1. - smoothstep(0., px, R - back - .08 - l));
  gl_FragColor = vec4(mix(mix(DARK, vec3(.94, .4, .22), solid), RIM, side), uShow*max(solid, tail*.75*(1. - gone/.95)));
  #include <colorspace_fragment>
  return;
#elif LOOK == 7
  d = l - R*(1. - .075*turn(t, 44., 2.)); weak = .13; strong = .2; wide = .045;
  if (l < uFrom) discard;
  ink = .55*cracks(l, t, 17., R*.97, uFrom, px);
#else
  R = texture2D(uReach, vec2(t/TAU + .5, .5)).r;
  // The storm in its bell. The bolts in it are real ones (ground-lightning.ts), and here is only how far it goes and how close it is.
  float beat = mod(floor(uAge*9.), 3.)*31., head = uR*uFill; d = l - R + .1*abs(jag(t*uR, .5, beat));
  float within = 1. - smoothstep(-px, 0., d), rimmed = within*smoothstep(-.11 - px, -.11, d), dark = within*smoothstep(-.045 - px, -.045, d);
  // A front of light runs out along with them.
  float front = line(l - head, .05, px)*step(uFill, .99);
  vec3 blue = mix(vec3(.1, .2, 1.), vec3(.5, .84, 1.), max(rimmed, front)); blue = mix(blue, vec3(.06, .2, .9), dark);
  gl_FragColor = vec4(blue, uShow*within*max(max(rimmed, front*.8), mix(.2, .36, step(l, head))*uDeep));
  #include <colorspace_fragment>
  return;
#endif
#if LOOK == 1 || LOOK == 4
  full = 1. - smoothstep(0., px, l - R*uFill);
#else
  full = step(l, uR*uFill);
#endif
#ifdef SOME
#if LOOK == 4
  ink = 0.;
#endif
  gl_FragColor = plainWith(d, full, px, uShow, ink, glow);
  #include <colorspace_fragment>
  return;
#endif
  float inside = 1. - smoothstep(-px, 0., d), edge = inside*smoothstep(-wide - px, -wide, d), alpha = mix(weak, strong, full);
  vec3 c = mix(mix(base, inkOf, ink), glowOf, glow); c = mix(c, rim, edge);
  gl_FragColor = vec4(c, uShow*inside*max(max(edge*.95, alpha), max(ink*.88, glow*.92)));
  #include <colorspace_fragment>
}`;
const SHAPE = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
export type LandMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

/** One of them, radius in tiles. reach: for the bell, how far it goes each way. Whoever takes it away disposes of its material. */
export function landMark(look: LandLook, x: number, z: number, radius: number, { from = 0, hole = 0, deep = 1, reach, drawn = LAND.on || look === 'bell' || look === 'front' }: { /** Not plain, whatever the switch says: for what isn't a warning but there already. */ drawn?: boolean; /** For `outer`: where the circle inside it ends. */ from?: number; /** For a plain one: everything is hit but what is this close to the middle. */ hole?: number; reach?: (way: number) => number; /** For the bell: how much more strongly its area is painted. */ deep?: number } = {}): LandMesh {
  let far: THREE.DataTexture | null = null;
  if (reach) {
    far = new THREE.DataTexture(Float32Array.from({ length: WAYS }, (_, i) => reach(((i + 0.5) / WAYS - 0.5) * Math.PI * 2)), WAYS, 1, THREE.RedFormat, THREE.FloatType);
    far.wrapS = THREE.RepeatWrapping; far.needsUpdate = true;
  }
  const some = !drawn && LAND.some && SOME.includes(look);
  const paint = new THREE.ShaderMaterial({
    transparent: true, ...ON_GROUND, defines: { LOOK: LOOKS.indexOf(drawn || some ? look : 'plain'), ...(some && { SOME: 1 }) }, fragmentShader: FRAGMENT,
    vertexShader: 'varying vec2 vP; uniform float uR; void main() { vP = position.xz*(uR + .1); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP.x, 0., vP.y, 1.); }',
    uniforms: { uR: { value: radius }, uFill: { value: 0 }, uShow: { value: 0 }, uAge: { value: 0 }, uSeed: { value: (x * 7.3 + z * 3.1) % 6 }, uFrom: { value: from }, uDeep: { value: deep }, uHole: { value: hole }, uReach: { value: far } },
  });
  if (far) paint.addEventListener('dispose', () => far.dispose());
  const mesh: LandMesh = new THREE.Mesh(SHAPE, paint);
  layFlat(mesh, x, z, 0.05); mesh.renderOrder = look === 'outer' || look === 'bell' ? -5 : -3; mesh.frustumCulled = false;
  return mesh;
}
export const isLand = (m: THREE.Object3D | undefined): m is LandMesh => m instanceof THREE.Mesh && m.geometry === SHAPE;
/** Lets go of one. All circles share one geometry, and others have their own. */
export function dropMark(mesh: LandMesh) { if (mesh.geometry !== SHAPE) mesh.geometry.dispose(); mesh.material.dispose(); }
/** fill: how close the hit is, and show: how clearly it can be seen, both from 0 to 1. age: in seconds. */
export function fillMark({ material: { uniforms: u } }: LandMesh, fill: number, show: number, age: number, radius?: number) {
  u.uFill!.value = Math.min(1, fill); u.uShow!.value = show; u.uAge!.value = age;
  if (radius !== undefined) u.uR!.value = radius;
}

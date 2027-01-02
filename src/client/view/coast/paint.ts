// How the shore is painted: rock and columns, the sand, and the sea. It continues forest/paint.ts, whose `turf`, `lit` and light it uses, so that the grass on a rim has no seam.
import * as THREE from 'three';
import { CLOUDS } from '../../../rules/coast';
import { GATE } from '../../../rules/mountain';
import { COS, SIN, SNOWLIGHT_GLSL } from '../mountain/picture';
import { SHINING_GLSL } from '../forest/kindle';
import { KIND } from './rock';

const color = (hex: string) => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map(v => v.toFixed(4)).join(', ')})`; };

export const SAND = /* glsl */`
/** Sand in broad patches with soft ripples, darker where the sea has been. */
vec3 sand(vec2 p, float edge) { vec2 q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)*1.55); float t = ns(q*vec2(.45, .9) + 5.)*.7 + ns(q*vec2(1.6, 3.) + 2.)*.3;
  vec3 s = t > .6 ? ${color('#f3dcae')} : t > .36 ? ${color('#ead0a0')} : ${color('#dfc291')}; float ripple = ns(vec2(q.x*.9 + ns(q*.7)*1.6, q.y*6.5)); s = mix(s, s*.945, smoothstep(.62, .66, ripple)*smoothstep(1.4, 2.2, edge));
  float damp = edge + (ns(q*vec2(.8, 1.) + 8.) - .5)*.7; s = mix(${color('#c9a87c')}, s, smoothstep(1., 1.1, damp)); return mix(${color('#b3936f')}, s, smoothstep(.42, .5, damp)); }`;

const NOISE = /* glsl */`
float h3(vec3 p) { p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return n3(p)*.55 + n3(p*2.1 + 7.)*.29 + n3(p*4.3 + 3.)*.16; }`;

/** Painted by where it was made. A step inside the land is then moved toward the camera, see drops.ts. */
export const ROCK_VERTEX = /* glsl */`in vec3 aLook; out vec3 vAt, vN, vLook; void main() { vec4 w = modelMatrix*vec4(position, 1.); vAt = position; vN = normal; vLook = aLook; gl_Position = projectionMatrix*viewMatrix*w;
  // Such a step counts as lying nearly flat on the ground where it is seen, so that it is behind everything that stands there: whoever stands at its foot, and the plants on its rim.
  // So does the turf on every rim, or it would hide the blades that grow there.
  if (modelMatrix[3].y > 0. || (w.y > .004 && int(aLook.y + .5) == ${KIND.turf})) gl_Position.z = (projectionMatrix*viewMatrix*vec4(w.xyz - uAway*((w.y - .004 - .004*w.y)/uAway.y), 1.)).z; }`;
export const ROCK_FRAGMENT = /* glsl */`in vec3 vAt, vN, vLook; uniform sampler2D uBlades; uniform float uBladeStrength; ${NOISE}
void main() {
  vec3 n = normalize(vN), at = vec3(vAt.x, 0., vAt.z); vec2 p = vAt.xz; vec3 k = lightOn(at); float mist = mistOn(at); int kind = int(vLook.y + .5);
  if (kind == ${KIND.glow}) { vec3 c = mix(${color('#7fe6cf')}, ${color('#dcfaf0')}, smoothstep(.3, .9, vLook.x + n.y*.3)); o = shown(inMist(c*mix(inLight(vec3(1.), k), vec3(1.1), .5 + .5*uDark), mist)); return; }
  bool violet = kind == ${KIND.column} || kind == ${KIND.lid} || hollow(p) > .5, column = kind == ${KIND.column} || kind == ${KIND.lid};
  float t = dot(n, normalize(vec3(-.6, .86, .42))), s = sunny(p, ground(p).r);
  // Grass that grows over the rim, hangs down in tongues and sits on the upper ledges. Only a little hangs down, so that the tufts of "over" in plants.ts reach past most of it.
  if (kind == ${KIND.turf} || kind == ${KIND.lid}) {
    float hang = kind == ${KIND.lid} ? .1 + .12*n3(vec3(p*5., 2.)) : .05 + .5*pow(n3(vec3(p.x*1.5, 4., p.y*1.5)), 2.4) + .1*n3(vec3(p.x*7., vAt.y*1.5, p.y*7.));
    float rag = (n3(vAt*2.3) - .5)*.8 + (n3(vAt*11.) - .5)*.25;
    if (vAt.y > -hang || (kind == ${KIND.turf} && vAt.y > -2.6 && n.y + rag > 1.04 + .12*max(0., -vAt.y))) {
      vec2 q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)); float stroke = texture(uBlades, vec2(q.x, -q.y)/5.).r*2. - 1.; vec3 c = turf(p, stroke)*(1. + stroke*uBladeStrength);
      // A path goes on over the rim to its bridge.
      if (kind == ${KIND.turf} && vAt.y > -.03) { vec4 dirt = earth(p, c, stroke, fromPath(p)); c = mix(c, dirt.rgb, dirt.a); if (stony(p) > .02) { vec4 stone = slab(p); if (violet) stone.rgb = stone.g > stone.r*1.08 ? stone.rgb*vec3(.5, .8, 2.2) : stone.rgb*vec3(.62, .56, 1.05); c = c*(1. - stone.a) + stone.rgb; } }
      c *= mix(.62, 1., max(smoothstep(-hang + .02, -hang + .08, vAt.y), step(-.03, vAt.y)))*mix(.82, 1., smoothstep(-.14, -.06, vAt.y));
      o = shown(inMist(inLight(lit(c, s), k), mist)); return; } }
  vec3 stone = vLook.x < .5 ? mix(${color('#857b88')}, ${color('#a8998b')}, vLook.x*2.) : mix(${color('#a8998b')}, ${color('#c2b097')}, vLook.x*2. - 1.);
  // Near the Hollow the brown rock slowly takes on its violet.
  float tinge = column ? 1. : smoothstep(.12, .72, hollowness(p) + (fbm(vAt*.9 + 2.) - .5)*.3);
  vec3 c = mix(stone, mix(${color('#6f6390')}, ${color('#a08fa9')}, vLook.x), tinge);
  float rough = fbm(vAt*1.7) - .5, light = t + rough*(column ? .2 : .42) - vLook.z*.45;
  vec3 deep = c*vec3(.46, .44, .60), dim = c*vec3(.68, .66, .78), mid = c*vec3(.9, .9, .94), high = min(c*vec3(1.12, 1.09, 1.02) + .01, vec3(1.));
  c = mix(deep, dim, smoothstep(-.17, -.11, light)); c = mix(c, mid, smoothstep(.1, .15, light)); c = mix(c, high, smoothstep(.5, .56, light));
  c *= 1. - .09*smoothstep(.58, .62, fbm(vAt*.8 + 5.));
  // A little moss where rain lies.
  float moss = n.y + (fbm(vAt*1.9 + 3.) - .5)*.85 + (n3(vAt*9.) - .5)*.1; if (!column && moss > 1.12) c = violet ? ${color('#6a86b8')} : mix(${color('#6f9a45')}, ${color('#9dbf52')}, step(.55, t));
  // Wet just above the water, whose height the paint of the sea knows better: this only looks at how low it is.
  c *= mix(uShade, uSun, smoothstep(-.1, .2, light)*.8 + .2);
  o = shown(inMist(inLight(c, k), mist)); }`;

/** Foam on the sea. */
export const FOAM = color('#f1f8ee');
/** How fast a river runs, in tiles a second, and how many tiles out into the sea it can be seen. */
export const RUNS = '3.4', REACH = 12;
/** Times how high something is, and `up`: how far from it the ground lies that it is seen in front of. */
export const LEVEL = 1.853;

export const SEA_VERTEX = /* glsl */`in vec2 aSea; in vec4 aRun; out vec3 vAt; out vec4 vRun; out vec2 vSea; void main() { vRun = aRun; vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; vSea = aSea; gl_Position = projectionMatrix*viewMatrix*w; }`;
const tones = (name: string, list: readonly string[]) => list.map((c, i) => `vec3 ${name}${i} = ${color(c)};`).join(' ');
/** The open sea this far from land, with its swells. q is laid out across the screen. A river takes this color on where it runs out, so that no line shows between them. */
export const OPEN_SEA = /* glsl */`
vec3 openSea(vec2 q, float near, float hollow) {
  float wobble = (ns(q*vec2(.55, .8) + 4.) - .5)*1.5 + (ns(q*vec2(1.5, 2.3) + uTime*vec2(.05, .03)) - .5)*.35, d = near + wobble*smoothstep(.1, 1.4, near);
  ${tones('a', ['#86cbb6', '#52aea8', '#30909b', '#226f88', '#1a5877'])} ${tones('b', ['#8cc4cc', '#5e9fba', '#457da6', '#38618f', '#2d4a78'])}
  vec3 c = mix(mix(a0, b0, hollow), mix(a1, b1, hollow), smoothstep(.65, .85, d)); c = mix(c, mix(a2, b2, hollow), smoothstep(1.57, 1.83, d)); c = mix(c, mix(a3, b3, hollow), smoothstep(2.84, 3.16, d)); c = mix(c, mix(a4, b4, hollow), smoothstep(4.6, 5., d));
  // Broad swells come in slowly: a tone lighter toward the sun, one darker behind.
  float swell = ns(vec2(q.x*.22 + q.y*.10 + uTime*.05, q.y*.95 - q.x*.16 + uTime*.11) + 11.)*.72 + ns(q*vec2(.7, 2.3) + vec2(3., uTime*.16))*.28, far = smoothstep(.8, 2.4, near);
  c = mix(c, c*vec3(1.14, 1.12, 1.07) + .012, smoothstep(.60, .635, swell)*far*.75); return mix(c, c*vec3(.86, .9, .94), smoothstep(.36, .325, swell)*far*.7); }`;
/** Waves on a beach: how many tiles up the sand each gets at least, and up to how many more. And how far apart in time the stretches of a beach are, in waves: little, because everyone hears them all at once. When they come is in waves.ts. */
const WAVES = { apart: 0.35, least: 0.35, more: 1.2 };
/** What the river and the sea share where one runs out into the other. Each paints its own side by these, so they have to stay the same for both. */
export const MOUTH = /* glsl */`
/** How deep the sea and the end of a river look at most, see openSea. */
const float DEEP = 4.1;
/** Long soft streaks that run with the water. */
vec3 running(vec3 c, float run, float aside, float fast, vec3 pale, vec3 white) {
  float streak = ns(vec2(run*.42, aside*3.1 + 20.))*.72 + ns(vec2(run*1.1, aside*6.5))*.28;
  c = mix(c, pale, smoothstep(.54, .84, streak)*fast*.5); c *= 1. - smoothstep(.46, .22, streak)*fast*.13;
  return mix(c, white, smoothstep(.8, .95, ns(vec2(run*.6 + 40., aside*5.)))*fast*.32); }
/** How much streaks show this far from the middle. They follow 'aside', so none of them ends across the way it runs. Some mouths are wider than the river's own band: no streak may begin out there where the sea takes over. */
float current(float aside) { return smoothstep(4.4, 3.4, abs(aside)); }
/** How much of the waves on the sand is left this far into a river. */
float waves(float river) { return 1. - smoothstep(.2, 2.6, river); }
/** Waves on a beach. Each comes in over the shallows, slides up the sand, rests and slips back. Every stretch of beach has its own reach, and comes a little sooner or later than the sound. 'tide' counts them: whole numbers are when one gets to the land. The sea paints what is past the edge of the land by this and WASH_FRAGMENT what is on the sand, so both have to ask the same. */
float tide(vec2 p) { return uTide + (ns(p*.045 + 3.) - .5)*${WAVES.apart.toFixed(2)}; }
/** How many tiles up the sand wave number n gets. */
float reaching(vec2 p, float n) { return (${WAVES.least.toFixed(2)} + ${WAVES.more.toFixed(2)}*ns(p*.26 + mod(n, 97.)*vec2(5.3, 2.7)))*smoothstep(.2, 1.8, sandy(p)); }
/** How much of that way the water is up, for the part of a wave that has passed. */
float upSand(float t) { float in1 = 1. - min(t/.34, 1.); return (1. - in1*in1)*(1. - smoothstep(.44, 1., t)); }
/** The edge of the water, in tiles up the sand. It is always a little past the edge of the land. */
float waterline(vec2 p, float n, float t) { return .05 + .03*sin(uTime*1.1 + p.x*.7 + p.y*.5) + reaching(p, n)*upSand(t); }
/** Foam d tiles behind the water's edge: full as a wave comes up, thin and full of holes as it goes. */
float froth(vec2 q, float d, float t) {
  float fresh = smoothstep(0., .1, t)*(1. - smoothstep(.3, .75, t)), band = (.08 + .15*ns(q*2.1 + 7.))*mix(.75, 1.25, fresh); vec2 bent = mat2(.8, .6, -.6, .8)*q + .5*vec2(ns(q*2.6 + 4.), ns(q*2.6 + 50.)); float holes = ns(bent*4.1 + 9.)*.75 + ns(bent*8.7 + 3.)*.25;
  float edge = (1. - smoothstep(band, band + .03, d))*(1. - smoothstep(mix(.52, .62, fresh), mix(.58, .68, fresh), holes)*smoothstep(.03, .08, d));
  // Right behind it some foam stays in a loose net, until it is gone.
  float net = (1. - smoothstep(.02, .045, abs(ns(q*vec2(2.3, 2.9) + 30.) - .5)))*smoothstep(.1, .6, fresh)*(1. - smoothstep(band + .1, band + .55, d)); return max(edge, net*.35)*smoothstep(-.02, .01, d); }
/** What a beach's shallow water looks like right at the land. */
vec3 shallow(vec3 c) { return mix(c, ${color('#d8e2bf')}, .5); }
/** The water on the sand of a beach, w tiles from dry ground: pale where it is shallow, foam at its edge, and one long wave after another that comes in to slide up the sand. */
vec3 surf(vec3 c, vec2 p, vec2 q, float w, float beach, vec3 foam) {
  float lap = w + (ns(q*vec2(1.1, 1.4) + 2.) - .5)*.34*smoothstep(0., .4, w); c = mix(c, mix(shallow(c), c, smoothstep(.1, .75, lap)), beach);
  float now = tide(p), n = floor(now), t = now - n; c = mix(c, foam, froth(q, w + waterline(p, n, t), t)*beach);
  // The next one on its way: a lighter back with a low shade behind it, and foam only where it begins to break, close to the land.
  float come = smoothstep(.52, 1., t), off = lap - 2.7*(1. - come*(.35 + .65*come)), strong = smoothstep(.0, .35, come)*beach*smoothstep(.2, 1.8, sandy(p));
  c = mix(c, c*vec3(1.13, 1.1, 1.05) + .02, smoothstep(-.06, 0., off)*(1. - smoothstep(.12, .42, off))*strong); c = mix(c, c*vec3(.87, .92, .95), smoothstep(.34, .5, off)*(1. - smoothstep(.55, .95, off))*strong*.8);
  float thick = .16*smoothstep(.3, .75, ns(q*vec2(.42, .2) + 15. + n*3.) + .35*come)*smoothstep(.62, 1., come);
  return mix(c, foam, (1. - smoothstep(thick - .02, thick + .02, abs(off - .03)))*step(.02, thick)*(1. - .8*smoothstep(.56, .62, ns(q*3.7 + 40.)))*strong); }`;

/** vSea: how much of a beach is near, and how much of the Hollow. vRun: how far the water of a river has come, how far it is from its middle, 1 where one is near, and how many tiles out at sea it is, below 0 where that water comes in and everything drifts to the land. */
export const SEA_FRAGMENT = /* glsl */`in vec3 vAt; in vec4 vRun; in vec2 vSea; uniform sampler2D uContact; uniform vec3 uSquare, uWater[10];${OPEN_SEA}${MOUTH}${SHINING_GLSL}
void main() {
  // The sea lies a little lower than the river. Beside one it is painted as if it didn't, so that a streak goes on right where it was.
  vec2 p = vAt.xz + uUp.xz*(vAt.y*${LEVEL}*vRun.z), q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)*1.55); float beach = smoothstep(.6, .95, vSea.x), hollow = smoothstep(.1, .9, vSea.y);
  // Along a beach too, or a wave would jump where it goes up on the sand.
  vec2 from = p; p += uUp.xz*(vAt.y*${LEVEL}*(1. - vRun.z)*smoothstep(.9, 1., vSea.x)); q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)*1.55); float edge = coast(p);
  // It goes on a little way under land that is higher above it, so that no gap shows in between.
  if (beach > .5 && edge > .2 + max(0., -.1 - vAt.y)*4.) discard;
  float w = max(0., -edge), rock = texture(uContact, (from - uSquare.xy)/uSquare.z).r*4.;
  // Where a river runs out, both depths add up, so that the shallows bend around the corner of the land into it. Right between the two, only the river's own is left, which the river goes by too.
  // Further out the ground's map isn't filled in, and would say that all of it is a river. There no water is further into it than its middle allows.
  // How wide it has fanned out goes by how far the water has come, not by the nearest land: that bent the streaks around every corner of the coast.
  float out0 = abs(vRun.w), way = vRun.w < 0. ? -1. : 1., out2 = out0*out0/(out0 + 3.), fan = 1. + out2*.15;
  float river = vRun.z > .01 ? min(4. - ground(p).a*8., mix(9., 3.9 - abs(vRun.y)/fan, smoothstep(.8, 3.5, w))) : -4., bed = max(0., river), near = min(DEEP, length(vec2(min(w, rock + .1), bed*1.25)));
  vec3 c = openSea(q, near, hollow);
  // The river goes on into the sea: it fans out, slows down and is lost.
  float left = vRun.z > .01 ? vRun.z*smoothstep(${REACH.toFixed(1)}, 3., w + (ns(q*.45 + 50.) - .5)*4.) : 0.;
  if (left > 0.) {
    float run = vRun.x + way*.045*out2*out2 - uTime*${RUNS}, aside = vRun.y/fan + (ns(vec2(run*.16, 3.)) - .5)*.7, core = 3.9 - abs(vRun.y)/fan, out1 = smoothstep(0., 3., w);
    // Its own water is a little lighter, in soft patches that drift out.
    float cloud = core + (ns(vec2(run*.3, aside*.9 + 7.)) - .5)*3.4; c = mix(c, mix(uWater[1], uWater[2], .35), smoothstep(.2, 2.2, cloud)*left*out1*.42);
    // Streaks along the banks drift on too. Each is lost after a few tiles, the sooner the further it is from the middle.
    float lasts = 3.5 + 3.5*max(0., 4.4 - abs(aside)) + (ns(vec2(aside*1.7 + 9., run*.08)) - .5)*4.;
    float goes = max(smoothstep(.6, 2.6, core), 1. - smoothstep(lasts*.25, lasts, out0));
    c = running(c, run, aside, mix(smoothstep(.25, .9, river), goes, smoothstep(0., 2., w))*current(aside)*left, uWater[0], mix(uWater[4], uWater[0], .6*out1));
    // Where it meets the swell, low ripples bow out around it and break up.
    float bow = out0 + .03*vRun.y*vRun.y + (ns(q*vec2(.3, .42) + 21.) - .5)*1.3;
    for (int i = 0; i < 3; i++) { float age = fract(way*uTime*.06 + float(i)/3.), line = abs(bow - 3.6 - 6.*age), thick = .085*smoothstep(.45, .8, ns(q*vec2(.9, 1.3) + float(i)*17. + 3.))*sin(age*3.1416);
      c = mix(c, uWater[4], (1. - smoothstep(thick - .02, thick + .02, line))*step(.02, thick)*smoothstep(-.6, .8, core)*smoothstep(1., 3., w)*vRun.z*.5); }
  }
  vec3 foam = mix(${FOAM}, ${color('#eef0fa')}, hollow);
  // Foam only where it meets something. It breathes a little, and the ring around it breaks and closes again.
  // A calm swell rises and sinks along it, each stretch at its own moment.
  float breath = .03*sin(uTime*1.1 + p.x*.7 + p.y*.5) + .065*sin(uTime*.74 + ns(p*.09 + 5.)*11.), n1 = ns(q*2.1 + 7.), n2 = ns(q*5.2 + uTime*.25), wide = .07 + .2*n1*n1 + .07*n2 + breath;
  c = mix(c, mix(c, foam, .38), 1. - smoothstep(wide + .13, wide + .17, rock)); c = mix(c, foam, 1. - smoothstep(wide - .015, wide + .015, rock));
  float ring = abs(rock - .52 - .2*(n1 - .5) - .1*n2 - breath*2.), here = smoothstep(.46, .56, ns(q*1.15 + 31. + uTime*.06)); c = mix(c, foam, (1. - smoothstep(.018, .038, ring))*here*.72);
  beach *= waves(river); if (beach > 0.) c = surf(c, p, q, length(vec2(w, bed)), beach, foam);
  // The low mist of dawn drifts out over the beach and is lost soon after: the ground's map, which it goes by, ends a few tiles from land, and the mist ended there in a straight line.
  float off = 1. - smoothstep(.5, 5.5, w); vec3 on = vec3(p.x, 0., p.y); o = shown(inMist(shining(inLight(c*vec3(1.04), lightOn(on)), p), mistOn(on, off)*smoothstep(0., .5, off))); }`;

/** The waves on the sand, drawn over the land, which is a picture of its own that is drawn too rarely for them: a thin sheet of water, its foam, and the sand that it leaves wet. */
export const WASH_VERTEX = /* glsl */`out vec3 vAt; void main() { vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
export const WASH_FRAGMENT = /* glsl */`in vec3 vAt;${OPEN_SEA}${MOUTH}${SHINING_GLSL}
void main() {
  vec2 p = vAt.xz; float edge = coast(p); if (edge < -.08 || edge > 5.) discard; // a little past the edge of the land, or single points of it show in a row there
  float shore = ground(p).a*8. - 4.; if (shore < 0. || sandy(p) < 0.) discard;
  // The sand's own stripes bend into a river in the same way. Further up its banks there are no waves.
  float e = min(edge, shore*1.3 + edge*.4), calm = 1. - smoothstep(.8, 2.6, edge - e); if (e > ${(WAVES.least + WAVES.more + 0.2).toFixed(2)} || calm <= 0.) discard;
  float now = tide(p), n = floor(now), t = now - n, line = waterline(p, n, t)*calm, d = line - e, most = t < .44 ? line : reaching(p, n)*calm, last = reaching(p, n - 1.)*calm;
  // Wet sand dries slowly, until the next wave comes over it.
  float wet = max((1. - smoothstep(most - .05, most + .05, e))*(t < .44 ? 1. : mix(1., .4, (t - .44)/.56)), (1. - smoothstep(last - .05, last + .05, e))*mix(.4, 0., min(1., t/.7)))*.5;
  vec2 q = vec2(dot(p, uRight.xz), dot(p, uUp.xz)*1.55); float violet = smoothstep(.1, .9, hollowness(p));
  vec3 c = ${color('#9a7b58')}; float a = wet;
  float water = smoothstep(-.01, .02, d)*max(mix(.3, .8, smoothstep(0., 1.3, d)), 1. - smoothstep(0., .45, e)); c = mix(c, shallow(openSea(q, 0., violet)), water/max(.001, water + a*(1. - water))); a = water + a*(1. - water);
  float white = froth(q, d, t)*.95; c = mix(c, mix(${FOAM}, ${color('#eef0fa')}, violet), white/max(.001, white + a*(1. - white))); a = white + a*(1. - white);
  if (a < .01) discard;
  o = shown(inMist(shining(inLight(c*vec3(1.04), lightOn(vAt)), p), mistOn(vAt))); o.a = a; }`;

/** What clouds look like in the mountain's own tiles, as in its pictures. */
const CLOUDY = /* glsl */`
${SNOWLIGHT_GLSL}
float cloudHash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float cloudNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(cloudHash(i), cloudHash(i + vec2(1, 0)), f.x), mix(cloudHash(i + vec2(0, 1)), cloudHash(i + 1.), f.x), f.y); }
vec3 cloudy(vec2 p) { p.y -= 10.73; float w = cloudNoise(p*vec2(.16, .42) + 3.)*.62 + cloudNoise(p*vec2(.5, 1.1) + 8.)*.28 + cloudNoise(p*2.1)*.1; return mix(mix(vec3(.898, .922, .941), vec3(.949, .957, .953), smoothstep(.408, .432, w)), vec3(.980, .984, .965), smoothstep(.538, .562, w)); }
/** The light of the hour on a cloud. */
vec3 inNight(vec3 c) { return uDark > 0. ? shown(mountainLight(mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.0405, c)), lightOn(vec3(vAt.x, 0., vAt.z)))).rgb : c; }`;
/** The same paint on land where clouds lie on the sea below the mountain (`below` in rules/coast.ts). They are those of the mountain's pictures (`clouds` in mountain/mountain.ts). */
const f = (n: number) => n.toFixed(2);
export const intoClouds = (fragment: string, rock: boolean) => fragment.replace(/void main\(\) ?\{/, 'void painted() {') + /* glsl */`
${CLOUDY}
void main() {
  painted();
  vec2 g = vAt.xz - vec2(${GATE.x.toFixed(2)}, ${GATE.z.toFixed(2)}), at = vec2(${GATE.u.toFixed(2)} + dot(g, vec2(.7431, -.6691)), ${GATE.v.toFixed(2)} + dot(g, vec2(.6691, .7431)));
  float below = (${f(CLOUDS.half)} + ${f(CLOUDS.bay)}*clamp((at.x - ${f(CLOUDS.from)})/${f(CLOUDS.in)}, 0., 1.)*clamp((${f(CLOUDS.to)} - at.x)/${f(CLOUDS.out)}, 0., 1.) - at.y)/${f(CLOUDS.soft)} + .5;
  if (below > .1) {
    at.y -= vAt.y*${(COS / SIN).toFixed(4)};
    float wave = cloudNoise(at*vec2(.09, .2) + 4.)*.7 + cloudNoise(at*vec2(.35, .8) + 9.)*.3, thick = smoothstep(.54, .58, below + (wave - .5)*.6)${rock ? '*smoothstep(-.9, -4.2, vAt.y + (cloudNoise(at*vec2(.8, .5)) - .5)*1.4)' : ''};
    if (thick > 0.) o.rgb = mix(o.rgb, inNight(cloudy(at)), thick);
  } }`;

/** Puffs of cloud right behind the start's upper cliff, so that the land ends in them. Each is a round shape that faces the camera, of the same clouds as those behind it with a bright upper edge. `aLook`: the place in it, from -1 to 1, and which one it is. */
export const PUFF_FRAGMENT = /* glsl */`in vec3 vAt, vN, vLook;${CLOUDY}
void main() {
  vec2 p = vLook.xy; float far = 9.;
  // Several balls, the largest in the middle.
  for (int i = 0; i < 5; i++) { float k = float(i), h = cloudHash(vec2(vLook.z, k)), r = i == 0 ? .56 : mix(.24, .42, h); vec2 c = i == 0 ? vec2(0., -.2) : vec2((k - 2.5)*.36, -.42 + .3*cloudHash(vec2(vLook.z + 5., k)) + .1*(1. - abs(k - 2.5))); far = min(far, length(p - c) - r); }
  if (far > 0. || p.y < -.62) discard;
  vec2 g = vAt.xz - vec2(${GATE.x.toFixed(2)}, ${GATE.z.toFixed(2)}), at = vec2(${GATE.u.toFixed(2)} + dot(g, vec2(.7431, -.6691)), ${GATE.v.toFixed(2)} + dot(g, vec2(.6691, .7431)) - vAt.y*${(COS / SIN).toFixed(4)});
  float rim = far + smoothstep(.1, -.35, p.y)*.4 + (cloudNoise(at*3.) - .5)*.05; vec3 c = mix(cloudy(at), vec3(.995, .996, .985), smoothstep(-.105, -.085, rim)); c = mix(c, vec3(.878, .908, .936), smoothstep(-.32, -.29, rim)*smoothstep(-.12, -.14, rim)*.55);
  o = shown(vec3(1.)); o.rgb = inNight(c); }`;

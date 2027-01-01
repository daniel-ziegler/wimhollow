// The light at each time of day, and everything that shines at night. The phases themselves are in rules/daytime.ts.
import * as THREE from 'three';
import { rainAt, wetAt } from '../../rules/rain';
import { lightAt, ROUND_MS, type Phase } from '../../rules/daytime';
import type { Spot } from '../../rules/hollow';
import { LIGHT } from './palette';
import { mix as lerp } from '../../rules/numbers';

type Three = readonly [number, number, number];
/** How one time of day looks. By day everything here changes nothing. */
interface Light {
  /** What sunlight and shade multiply colors by. */
  sun: Three; shade: Three;
  /** Colors all of it, and once more what is high up, such as treetops in the first sun. */
  tint: Three; top: Three;
  /** How much the lights show, from 0 to 1. */
  dark: number;
  mist: number;
  /** How clearly the moon and stars show in the water. */
  moon: number;
  /** 0 has the sun on the left, and 1 has the sun or moon on the right. */
  late: number;
}
const DAY: Light = { sun: LIGHT.sun, shade: LIGHT.shade, tint: [1, 1, 1], top: [1, 1, 1], dark: 0, mist: 0, moon: 0, late: 0 };
const DAWN: Light = { ...DAY, sun: [1.75, 1.22, 1.12], shade: [0.56, 0.62, 1.02], tint: [1.02, 0.82, 0.86], top: [1.75, 1.22, 0.92], dark: 0.3, mist: 1 };
const DUSK: Light = { ...DAY, sun: [1.72, 1.12, 0.98], shade: [0.5, 0.56, 1], tint: [0.86, 0.5, 0.47], top: [2.1, 1.12, 0.55], dark: 0.62, late: 1 };
const NIGHT: Light = { ...DAY, sun: [1.5, 1.6, 1.6], shade: [0.5, 0.7, 0.9], tint: [0.115, 0.175, 0.34], top: [0.9, 1.08, 1.3], dark: 1, moon: 1, late: 1 };
/** The forest's light, and the Mushroom Hollow's, which keeps its purple. */
const FOREST: Record<Phase, Light> = { dawn: DAWN, day: DAY, dusk: DUSK, night: NIGHT };
const HOLLOW: Record<Phase, Light> = {
  day: DAY, dusk: DUSK,
  dawn: { ...DAWN, sun: [1.8, 1.42, 1.12], shade: [0.46, 0.66, 1], tint: [1, 0.84, 0.9], top: [1.62, 1.26, 0.82] },
  night: { ...NIGHT, shade: [0.55, 0.68, 0.85], tint: [0.165, 0.165, 0.36], top: [1.1, 1.15, 1.1] },
};

/** The Glowing Deeps, where it is never quite day. */
const DEEPS: Light = { ...DAY, tint: [0.3, 0.31, 0.6], top: [1.15, 1.1, 1.1], dark: 0.86 };

/** A light that shows when it is dark. `flower` also makes the petals around it shine. `even`: as clear far out as near it, and it ends soon after. */
export interface Lamp { x: number; y: number; z: number; wide: number; color: Three; flower?: boolean; even?: boolean }
/** A light fades out over this many times its `wide`. */
export const FADE = 1.3;
export const MOST_LAMPS = 28, MOST_MOONS = 4;
export const LAMPLIGHT = { gold: [1.45, 0.86, 0.38], person: [0.95, 0.62, 0.36], blue: [0.42, 0.85, 1.35], mint: [0.4, 1.25, 0.95], pink: [1.35, 0.5, 0.9], rose: [1.25, 0.55, 0.62], violet: [0.95, 0.5, 1.4], pale: [0.92, 0.88, 0.66], spirit: [0.62, 0.98, 1.3] } as const satisfies Record<string, Three>;

const EARLY = new THREE.Vector3(...LIGHT.from).normalize();
/** Where the light comes from at dusk and at night. The shadows of trees at that time come from here too, see forest.ts. */
export const LATE = new THREE.Vector3(0.52, 0.86, -0.68).normalize();
const vec = (a: Three = [1, 1, 1]) => ({ value: new THREE.Vector3(...a) });
const fresh = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat);
fresh.needsUpdate = true;

/** The most puddles that one picture shows. */
export const MOST_PUDDLES = 26;
/** What this picture shows, for what fills all of it, such as rain: its middle, which way right and up are, and how many tiles it is wide and high. View keeps it. */
export const PICTURE = { uAt: { value: new THREE.Vector3() }, uAcross: { value: new THREE.Vector3(1, 0, 0) }, uUpward: { value: new THREE.Vector3(0, 1, 0) }, uWide: { value: new THREE.Vector2(30, 16) } };
/** Shared by everything that is drawn. */
export const SKY = {
  /** How hard it rains and how wet the ground is, as this browser shows it, from 0 to 1. Puddles: where, how wide, and a number of its own for its shape. */
  uRain: { value: 0 }, uWet: { value: 0 }, uPuddles: { value: Array.from({ length: MOST_PUDDLES }, () => new THREE.Vector4()) },
  uToSun: { value: EARLY.clone() }, uSun: vec(LIGHT.sun), uShade: vec(LIGHT.shade), uTint: vec(), uTop: vec(),
  uDark: { value: 0 }, uMist: { value: 0 }, uMoon: { value: 0 }, uLate: { value: 0 },
  /** Like uMap's sunlight, for when the light comes from LATE. */
  uLateMap: { value: fresh as THREE.Texture },
  uLamps: { value: Array.from({ length: MOST_LAMPS }, () => new THREE.Vector4()) }, uLampColors: { value: Array.from({ length: MOST_LAMPS }, () => new THREE.Vector4()) }, uLampCount: { value: 0 },
  /** Where the moon shows in the water: its place and size. */
  uMoons: { value: Array.from({ length: MOST_MOONS }, () => new THREE.Vector3()) },
};
export const lateShadows = (map: THREE.Texture | null) => { SKY.uLateMap.value = map ?? fresh; };

/** A moment to keep showing, for looking at it. Only this browser sees it. */
let kept: number | null = null;
export const keepTime = (moment: number | null) => { kept = moment; };
/** How far this browser is ahead of everyone else's time of day, on pages made for trying. */
let ahead = 0;
/** Begins at this many milliseconds after dawn, and goes on from there. */
export const startTime = (from: number) => { kept = null; ahead = from - Date.now() % ROUND_MS; };
/** A world of one's own has its own time of day, which has to be the same again next time (client/solo). */
export const aheadBy = () => ahead;
export const goAhead = (by: number) => { ahead = by; };
/** Goes to a moment at once, such as the next rainy day, and on from there. For pages made for trying. */
export const jumpTo = (moment: number) => { kept = null; ahead = moment - Date.now(); };
/** The light of a story, which waits for people instead of following the clock, see client/story-light.ts. null follows the clock. */
let told: number | null = null;
export const tellTime = (moment: number | null) => { told = moment; };
/** The clock that everyone shares, on this browser. */
export const clock = () => Date.now() + ahead;
/** The moment that this browser shows. */
export const moment = () => kept ?? told ?? clock();

/** On a rainy day: less difference between sun and shade, all of it a little darker and cooler, and lamps that show a little. */
const RAINY = { sun: [0.98, 1.03, 1.03], shade: [0.52, 0.68, 0.8], tint: [0.6, 0.71, 0.82], dark: 0.36 } as const;
function clouded(light: Light, much: number): Light {
  if (much <= 0) return light;
  const three = (from: Three, to: Three): Three => [lerp(from[0], to[0], much), lerp(from[1], to[1], much), lerp(from[2], to[2], much)], { tint: t } = light;
  return { ...light, sun: three(light.sun, RAINY.sun), shade: three(light.shade, RAINY.shade), tint: three(t, [t[0] * RAINY.tint[0], t[1] * RAINY.tint[1], t[2] * RAINY.tint[2]]), top: three(light.top, [1, 1, 1]), dark: Math.max(light.dark, RAINY.dark * much), moon: light.moon * (1 - much) };
}
/** The fastest that the weather changes on the screen, for each second: the rain, the ground as it gets wet, and as it dries. */
const TURNS = { rain: 0.3, wets: 0.17, dries: 0.08 };
/** The same while a scene holds the rain back, and as it comes back afterwards: about 1 second to go, and 9 to be as strong as before. */
const HELD = { goes: 1, comes: 0.11 };
let held: 'dry' | 'back' | null = null;
/** A scene wants no rain, to be seen or heard, until it says that it is over. Then the rain comes back slowly. The ground stays wet. */
export const holdRain = (holds: boolean) => { held = holds ? 'dry' : held && 'back'; };
let weathered = false;
/** Follows the rain. Call it for each picture, before `shine`. A story and a kept time of day have no rain. */
export function weather(elapsedMs: number, falls: boolean) {
  const now = kept === null && told === null && falls ? clock() : null, rain = now === null ? 0 : rainAt(now), wet = now === null ? 0 : wetAt(now), s = elapsedMs / 1000, { uRain, uWet } = SKY;
  if (!weathered) { weathered = true; uRain.value = rain; uWet.value = wet; return; }
  const toward = (is: number, to: number, up: number, down: number) => (to > is ? Math.min(to, is + up * s) : Math.max(to, is - down * s));
  uRain.value = held === 'dry' ? toward(uRain.value, 0, 0, HELD.goes) : toward(uRain.value, rain, held ? HELD.comes : TURNS.rain, TURNS.rain);
  if (held === 'back' && uRain.value >= rain) held = null;
  uWet.value = toward(uWet.value, wet, TURNS.wets, TURNS.dries);
}

function blend(a: Light, b: Light, t: number): Light {
  if (t <= 0 || a === b) return a;
  const three = (p: Three, q: Three): Three => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
  return { sun: three(a.sun, b.sun), shade: three(a.shade, b.shade), tint: three(a.tint, b.tint), top: three(a.top, b.top),
    dark: lerp(a.dark, b.dark, t), mist: lerp(a.mist, b.mist, t), moon: lerp(a.moon, b.moon, t), late: lerp(a.late, b.late, t) };
}
/** The light of how the game begins, over the one that this browser shows: a moment, and how much of it shows, from 0 to 1. The two lights mix directly,
 *  so that nothing of the hours between them flashes by. null shows only the usual light. */
let opening: { at: number; share: number } | null = null;
export const openWith = (light: { at: number; share: number } | null) => { opening = light; };
function lightOf(now: number, hollow: number) { const { from, to, mix } = lightAt(now); return blend(blend(FOREST[from], HOLLOW[from], hollow), blend(FOREST[to], HOLLOW[to], hollow), mix); }
/** Sets the light for one picture. hollow is how far the picture is in the Mushroom Hollow, from 0 to 1. now is null where there is always day. */
export function shine(now: number | null, hollow: number, deeps = 0) {
  let light = now === null ? DAY : lightOf(kept ?? now, hollow);
  if (opening && now !== null) light = blend(light, lightOf(opening.at, hollow), opening.share);
  if (deeps > 0 && now !== null) light = blend(light, { ...DEEPS, sun: light.sun, shade: light.shade, late: light.late, moon: light.moon, dark: Math.max(light.dark, DEEPS.dark), tint: light.dark > DEEPS.dark ? light.tint : DEEPS.tint }, deeps);
  if (now !== null) light = clouded(light, SKY.uRain.value * (1 - deeps));
  SKY.uSun.value.set(...light.sun); SKY.uShade.value.set(...light.shade); SKY.uTint.value.set(...light.tint); SKY.uTop.value.set(...light.top);
  SKY.uDark.value = light.dark; SKY.uMist.value = light.mist; SKY.uMoon.value = light.moon; SKY.uLate.value = light.late;
  // Passes high overhead, so shadows shrink and grow again on the other side.
  SKY.uToSun.value.lerpVectors(EARLY, LATE, light.late).normalize();
}
/** The lights to show, the most important first. */
export function lightLamps(lamps: readonly Lamp[]) {
  const n = SKY.uLampCount.value = Math.min(lamps.length, MOST_LAMPS);
  for (let i = 0; i < n; i++) {
    const { x, y, z, wide, color, flower, even } = lamps[i]!;
    SKY.uLamps.value[i]!.set(x, y, z, wide * FADE); SKY.uLampColors.value[i]!.set(color[0], color[1], color[2], flower ? 1 : even ? -1 : 0);
  }
}

/** The lights of one moment, for a picture that is drawn over several. */
export interface Lit { lamps: THREE.Vector4[]; colors: THREE.Vector4[]; count: number }
const vectors = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
export const noLights = (): Lit => ({ lamps: vectors(MOST_LAMPS), colors: vectors(MOST_LAMPS), count: 0 });
export function keepLights(to: Lit) { to.count = SKY.uLampCount.value; for (let i = 0; i < to.count; i++) { to.lamps[i]!.copy(SKY.uLamps.value[i]!); to.colors[i]!.copy(SKY.uLampColors.value[i]!); } }
/** Everything is drawn in these lights from now on. Returns the ones from before. */
export function useLights({ lamps, colors, count }: Lit): Lit {
  const was = { lamps: SKY.uLamps.value, colors: SKY.uLampColors.value, count: SKY.uLampCount.value };
  SKY.uLamps.value = lamps; SKY.uLampColors.value = colors; SKY.uLampCount.value = count; return was;
}
/** At most this many lights that moved are followed, first those that matter most. */
export const MOST_MOVED = 8;
/** Which lights of one moment are not the same in the other. */
export function movedLights(of: Lit, than: Lit, lamps: THREE.Vector4[], colors: THREE.Vector4[]): number {
  let n = 0;
  for (let i = 0; i < of.count && n < MOST_MOVED; i++) {
    const lamp = of.lamps[i]!, color = of.colors[i]!; let same = false;
    for (let j = 0; j < than.count && !same; j++) same = than.lamps[j]!.equals(lamp) && than.colors[j]!.equals(color);
    if (!same) { lamps[n]!.copy(lamp); colors[n]!.copy(color); n++; }
  }
  return n;
}

/** Where the moon stands in the water, nearest first. */
export const showMoons = (moons: readonly (Spot & { size: number })[]) => SKY.uMoons.value.forEach((spot, i) => { const m = moons[i]; if (m) spot.set(m.x, m.z, m.size); else spot.set(0, 0, 0); });

/** Goes before SKY_GLSL in a fragment shader: less than one step of a screen's color, so that a slow fade in the dark shows no bands. */
export const GRAIN_GLSL = '#define GRAIN (uDark > 0. ? (fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5)/255. : 0.)\n';
/** How strong a light is. f: 1 at the lamp and 0 at its end. kind: the last number of its color, below 0 for an even one. */
export const FADES_GLSL = 'float fades(float f, float kind) { return kind < -.5 ? smoothstep(0., .42, f)*(.42 + .2*f) : f*f*f*.7; }\n';
/** For shaders. They have to declare uMap and uMapBox, the map of the ground, before this. */
export const SKY_GLSL = /* glsl */`
#ifndef GRAIN
#define GRAIN 0.
#endif
uniform sampler2D uLateMap; uniform vec4 uLamps[${MOST_LAMPS}], uLampColors[${MOST_LAMPS}]; uniform vec3 uTint, uTop; uniform float uDark, uMist, uLate; uniform int uLampCount;
${FADES_GLSL}const vec2 ACROSS = vec2(.743, -.669), UPWARD = vec2(-.669, -.743);
/** The sun on the ground at a place of the map. off moves the edge of the shade a little. */
float sunOn(vec2 at, float early, float off, float low, float high) { float s = smoothstep(low, high, early + off); return uLate <= 0. ? s : mix(s, smoothstep(low, high, texture(uLateMap, at).r + off), uLate); }
/** What the time of day and the lights around a place multiply colors by. Lights fade out evenly, without an edge. */
vec3 lightOn(vec3 p, float high) { if (uDark <= 0.) return vec3(1.);
  vec3 k = uTint*mix(vec3(1.), uTop, high), glow = vec3(0.);
  for (int i = 0; i < ${MOST_LAMPS}; i++) { if (i >= uLampCount) break; vec3 d = (p - uLamps[i].xyz)*vec3(1., .75, 1.); float f = 1. - dot(d, d)/(uLamps[i].w*uLamps[i].w); if (f > 0.) glow += uLampColors[i].rgb*fades(f, uLampColors[i].w); }
  return k + glow*uDark*uDark; }
/** The low sun reaches what stands up high, in two clean steps. */
vec3 lightOn(vec3 p) { return lightOn(p, smoothstep(1.8, 1.83, p.y)*.4 + smoothstep(3.4, 3.43, p.y)*.6); }
/** The same for painted land that rises by itself, such as the market and the mountain: there a step would draw a straight line across paths and grass. */
vec3 lightOnLand(vec3 p) { return lightOn(p, smoothstep(.8, 2.8, p.y)*.4 + smoothstep(2.4, 4.4, p.y)*.6); }
/** A color in that light. Without light, colors turn a little gray. Under a colored light they take on its color, so that violet shows on green grass. */
vec3 inLight(vec3 c, vec3 k) { if (uDark <= 0.) return c; float gray = dot(c, vec3(.3, .6, .1)), most = max(k.r, max(k.g, k.b));
  c = mix(c, vec3(gray*1.25), smoothstep(.36, .9, most)*(1. - min(k.r, min(k.g, k.b))/most)*uDark*uDark*.7); return mix(c, gray*vec3(.85, 1., 1.2), uDark*.28*clamp(1.2 - k.r, 0., 1.))*k; }
float mistHash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float mistNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(mistHash(i), mistHash(i + vec2(1, 0)), f.x), mix(mistHash(i + vec2(0, 1)), mistHash(i + 1.), f.x), f.y); }
/** The low mist of dawn, in flat layers. It rises out of nothing and sinks away again. It keeps off the water, where it looked like clouds in it: Becca asked for clear ponds. near: how much of it there is, from 0 to 1, so that its patches get smaller toward 0. */
float mistOn(vec3 p, float near) { if (uMist <= 0. || p.y > 2. || near <= 0.) return 0.;
  float dry = near*smoothstep(-.1, 1.8, textureLod(uMap, (p.xz - uMapBox.xy)*uMapBox.zw, 0.).a*8. - 4.); vec2 q = vec2(dot(p.xz, ACROSS), dot(p.xz, UPWARD));
  float f = mistNoise(vec2(q.x*.16, q.y*.42) + 4.)*.62 + mistNoise(vec2(q.x*.5, q.y*1.3) + 8.)*.28 + mistNoise(vec2(q.x*1.6, q.y*3.4))*.1 - (1. - dry)*.6 - max(p.y, 0.)*.26 - (1. - uMist)*.4 + .05;
  return (smoothstep(.6, .612, f)*.17 + smoothstep(.68, .692, f)*.16 + smoothstep(.76, .772, f)*.14)*min(1., uMist*2.); }
float mistOn(vec3 p) { return mistOn(p, 1.); }
// Less of it on what is dark, such as trunks and roots: there its flat layers looked like gray pieces cut off at their feet.
vec3 inMist(vec3 c, float a) { return a <= 0. ? c : mix(c, vec3(.88, .7, .92), a*mix(.12, 1., smoothstep(.04, .22, dot(c, vec3(.3, .6, .1))))); }`;

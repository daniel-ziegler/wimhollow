// The official look for anything solid: flat color in clean steps, a thin ink line around each part, and a crisp shadow.
// Colors and light follow the style guide. Plants and treetops are flat drawings instead, see forest/paint.ts.
import * as THREE from 'three';
import type { Deck } from '../../rules/decks';
import { gently } from './ahead';
import { sendShown } from './copies';
import { keepSmall } from './kept';
import { spared } from './later';
import type { Bare, Wanted } from './crop-worker';
import { MORE } from './forest/answers';
import { HEIGHTS, HEIGHTS_GLSL } from './mountain/ground';
import { INK, LIGHT } from './palette';
import { ANY, FREE, LARGEST, SMALLEST, coarse, isWorth, seenFrom, some, turnOf } from './sides';
import { GRAIN_GLSL, SKY, SKY_GLSL } from './sky';

/** The width of an ink line, in points of the screen. It stays the same however far you zoom. */
export const INK_LINE = 0.875;
/** The color of the ink line around something: its own color, darkened toward ink. */
export const LINE_GLSL = /* glsl */`vec3 lineOf(vec3 ink, vec3 color) { return mix(ink, color*.29, .67); }`;

const sunny = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
sunny.needsUpdate = true;
const dryLand = new THREE.DataTexture(new Uint8Array([255, 255, 0, 255]), 1, 1);
dryLand.needsUpdate = true;
const unlit = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
unlit.needsUpdate = true;

/** Shared by everything that is drawn. uMap says where the sun reaches the ground, see forest.ts. */
export const INK_VALUES = {
  ...SKY, ...HEIGHTS,
  uMap: { value: sunny as THREE.Texture }, uMapBox: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** Where the land ends in the sea, and how low the sea lies there, see `seaMap` in coast/line.ts. In uMapBox like uMap. */
  uSeaMap: { value: dryLand as THREE.Texture },
  /** The top of the rock where newcomers stand. The sun reaches it, though the ground below it lies in shade. The last number is 1 on land that has it. */
  uPerch: { value: new THREE.Vector3() },
  /** The light of the elements that go by just now, a map that repeats every 64 tiles (forest/kindle.ts), and how strongly solid things show it. */
  uKindle: { value: unlit as THREE.Texture }, uShines: { get value() { return MORE.shines; } },
  /** The bridges nearest to you: the middle, and the way each runs, shorter the longer it is. The sun reaches their floor, though the ground map has their own shade there, for the ground below. */
  uBridges: { value: [new THREE.Vector4(1e6, 1e6, 1, 0), new THREE.Vector4(1e6, 1e6, 1, 0)] },
  /** And how high each is in its middle. */
  uHumps: { value: new THREE.Vector2() },
  uLine: { value: 0.02 }, uInk: { value: new THREE.Color(INK) },
};
const none = { x: 1e6, z: 1e6, cos: 1, sin: 0, long: 1, high: 0 };
/** Call for each picture: which bridges are nearest to where you are. */
export function bridgesNear(decks: readonly Deck[] | undefined, x: number, z: number) {
  const far = (d: { x: number; z: number }) => (d.x - x) ** 2 + (d.z - z) ** 2;
  let first: typeof none = none, second: typeof none = none;
  for (const d of decks ?? []) if (d.long > 0) { if (far(d) < far(first)) { second = first; first = d; } else if (far(d) < far(second)) second = d; }
  INK_VALUES.uHumps.value.set(first.high, second.high);
  for (const [i, d] of [first, second].entries()) INK_VALUES.uBridges.value[i]!.set(d.x, d.z, d.cos / d.long, -d.sin / d.long);
}
/** Call when a land appears. Without a ground map the sun shines everywhere, and Three.js draws the shadows. */
export function lightFrom(map: { texture: THREE.Texture; box: THREE.Vector4; sea: THREE.Texture | null } | null, kindle: THREE.Texture | null = null) {
  INK_VALUES.uKindle.value = kindle ?? unlit;
  INK_VALUES.uMap.value = map?.texture ?? sunny; INK_VALUES.uSeaMap.value = map?.sea ?? dryLand;
  if (map) INK_VALUES.uMapBox.value.copy(map.box); else INK_VALUES.uMapBox.value.set(0, 0, 0, 0);
  shadow.visible = shadows.visible = risingShadows.visible = map !== null;
}
/** Where walls and doors are open around you and around Wim, and the gate of a camp over a fight: the middle of each hole, and how wide it is (through-walls.ts). uFrom is the way to the camera, and uFoot how high the ground is there. Their stones below stay. */
export const WALL_HOLES = { uHoles: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uFrom: { value: new THREE.Vector3(0, 1, 0) }, uFoot: { value: 0 } };
/** How far inside the rim of a hole a point is, in tiles, for what stands in front of its middle. */
const HOLED = /* glsl */`uniform vec4 uHoles[3]; uniform vec3 uFrom; uniform float uFoot;
float holed(vec3 at) { float most = -1.; if (at.y - uFoot < .38) return most; for (int i = 0; i < 3; i++) if (uHoles[i].w > 0.) { vec3 d = at - uHoles[i].xyz; if (dot(d.xz, uFrom.xz) > 0.) most = max(most, uHoles[i].w - length(d - uFrom*dot(d, uFrom))); } return most; }`;
/** Call for each picture: how many tiles one point of the screen covers. */
export const setLine = (tilesPerPoint: number) => { INK_VALUES.uLine.value = tilesPerPoint * INK_LINE; };

/** Marks left on each point of the picture. A person's mark keeps their see-through version off themselves. */
export const PERSON = 1, SOLID = 4;
/** Treetops, trunks, bushes and rocks of the forest, which are painted by forest/paint.ts. */
export const TREE = 16;
/** The soil heaped up around a trunk. Shadows leave it out: they lie flat and can't climb a trunk, so they would come out below it as a dark step. */
export const HEAP = 128;
const SHADED = 2;
/** Where Brightbeard is: his body, and his hair of light, which hides people without having any depth. */
export const MAN = 64;
/** For what shows only where something hides it, but not on people and creatures. */
export const BEHIND = { depthFunc: THREE.GreaterDepth, stencilWrite: true, stencilWriteMask: 0, stencilRef: PERSON, stencilFuncMask: PERSON, stencilFunc: THREE.NotEqualStencilFunc } as const;
/** `forceSinglePass` belongs to every see-through paint in one color with two sides: without it Three.js draws each side by itself, and looks up its shader twice in every picture. */
export const marks = (what: number) => ({ stencilWrite: true, stencilRef: what, stencilWriteMask: what, stencilZPass: THREE.ReplaceStencilOp }) as const;
/** For flat marks that lie on the ground: over the grass, but never over people, trees or anything else solid. Draw them after those. */
export const ON_GROUND = { depthWrite: false, depthTest: false, stencilWrite: true, stencilRef: 0, stencilFuncMask: SOLID | TREE, stencilWriteMask: 0, stencilFunc: THREE.EqualStencilFunc } as const;

const START = /* glsl */`precision highp float; uniform sampler2D uMap; uniform vec4 uMapBox; uniform vec3 uToSun, uSun, uShade, uInk; uniform float uLine;${SKY_GLSL}
uniform vec3 uPerch; uniform vec4 uBridges[2];
float onBridge(vec2 p) { float most = 0.; for (int i = 0; i < 2; i++) { vec2 d = p - uBridges[i].xy, way = uBridges[i].zw; most = max(most, (1. - smoothstep(.97, 1.05, abs(dot(d, way))))*(1. - smoothstep(1., 1.15, abs(d.x*way.y - d.y*way.x)/length(way)))); } return most; }
/** The map ends a little way out. Past it lies only the open mountain, where the sun always reaches. Without this, a third of it took its light from whatever stands at the map's edge, and people there had no shadow. */
float sunAt(vec2 p) { vec2 at = (p - uMapBox.xy)*uMapBox.zw; if (any(greaterThan(abs(at - .5), vec2(.5)))) return 1.; return max(max(sunOn(at, texture(uMap, at).r, 0., .36, .5), onBridge(p)), uPerch.z*(1. - smoothstep(.7, 1.1, distance(p, uPerch.xy)))); }
vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)) + GRAIN; }`;
const VERTEX = /* glsl */`${START}
#ifdef PARTS
in float aPart; uniform mat4 uParts[PARTS];
#define PLACE uParts[int(aPart + .5)]
#elif defined(USE_INSTANCING)
#define PLACE (modelMatrix*instanceMatrix)
#else
#define PLACE modelMatrix
#endif
`;
/** Every paint once more, for the figures in fused.ts that draw many parts at once. Three.js draws in the order in which paints were made, and what shows through trees goes by that,
 * so each is made together with its own. It costs nothing until something uses it. */
const forParts = new WeakMap<THREE.ShaderMaterial, THREE.ShaderMaterial>();
/** The most parts in one call. All of their places have to fit into what every graphics chip can hold. */
export const MOST_PARTS = 40;
const make = (vertex: string, fragment: string, extra: THREE.ShaderMaterialParameters = {}) => {
  const paint = (more: Record<string, unknown> = {}) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: INK_VALUES, vertexShader: VERTEX + vertex, fragmentShader: `${GRAIN_GLSL}${START}out vec4 o;${fragment}`, ...extra, defines: { ...extra.defines, ...more } }), one = paint();
  // Only a paint that uses PLACE can tell the parts apart.
  if (vertex.includes('PLACE')) forParts.set(one, paint({ PARTS: MOST_PARTS }));
  return one;
};
/** The same paint for many parts at once, or null for one that doesn't come from here. It follows the light, the time of day and whether lines show, as the paint does. */
export function paintForParts(paint: THREE.Material) {
  if (paint instanceof THREE.MeshBasicMaterial) return flashes.get(paint) ?? null;
  if (!(paint instanceof THREE.ShaderMaterial)) return null;
  const own = forParts.get(paint);
  if (!own) return null;
  if (!own.uniforms.uParts) { own.uniforms = { ...paint.uniforms, uParts: { value: null } }; Object.defineProperty(own, 'visible', { get: () => paint.visible }); }
  return own;
}

/** What every paint for many parts needs: where each part is. */
export const PARTS = { define: { PARTS: MOST_PARTS }, uniform: () => ({ uParts: { value: new Float32Array(MOST_PARTS * 16) } }), place: /* glsl */`in float aPart; uniform mat4 uParts[PARTS];
#define PLACE uParts[int(aPart + .5)]` } as const;
const flashes = new WeakMap<THREE.MeshBasicMaterial, THREE.ShaderMaterial>();
/** Lets a flash in one color cover many parts at once. The figure goes on changing the color, the strength and whether it shows on its own material. */
export function flashParts(flash: THREE.MeshBasicMaterial) {
  const { polygonOffset, polygonOffsetFactor, polygonOffsetUnits } = flash, uniforms = { uColor: { value: flash.color }, uFlash: { get value() { return flash.opacity; } }, ...PARTS.uniform() };
  const all = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset, polygonOffsetFactor, polygonOffsetUnits, defines: { ...PARTS.define }, uniforms,
    vertexShader: `${PARTS.place}
void main() { gl_Position = projectionMatrix*viewMatrix*PLACE*vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uFlash; out vec4 o; void main() { o = linearToOutputTexel(vec4(uColor, uFlash)); }` });
  Object.defineProperty(all, 'visible', { get: () => flash.visible });
  flash.addEventListener('dispose', () => all.dispose());
  flashes.set(flash, all);
  return flash;
}

const FILL = /* glsl */`in vec3 color, aDeep, aPale; out vec3 vColor, vDeep, vPale, vNormal, vAt, vShone; out float vSun; uniform sampler2D uKindle; uniform float uShines;
#ifdef HOLES
in vec4 aGrain; out vec4 vGrain;
#endif
void main() { mat4 place = PLACE; vColor = color;
#ifdef HOLES
  vGrain = aGrain; vGrain.yz += fract(dot(place[3].xyz, vec3(.37, .23, .61)))*vec2(23., 41.);
#endif
  vDeep = aDeep; vPale = aPale; vNormal = mat3(place)*normal; vec4 w = place*vec4(position, 1.); vAt = w.xyz; vShone = texture(uKindle, w.xz/64.).rgb; vShone *= vShone*uShines*smoothstep(2.8, .5, w.y); vSun = sunAt(place[3].xz); if (aPale.r > 1.5) vSun = mix(.2, 1., sunAt(w.xz - uToSun.xz/uToSun.y*w.y*.5)); gl_Position = projectionMatrix*viewMatrix*w; }`;
/** What the light by day is for solid things, whatever the time is. */
const per = (a: readonly number[], day: readonly number[]) => `vec3(${a.map((n, i) => (n / day[i]!).toFixed(5)).join(', ')})`;
// The Hollow's plants add 2 to the red of their light tone (hollow-things.ts). Then they keep their form in the shade, and trees throw shade across them.
// 4 also gives them cleaner steps, for large round parts: Becca found those too realistic when they were smooth.
// 6 gives them the uneven steps of light that boulders have, and 10 on top of the blue then marks what is part of the ground, as a bank of sand, which throws no shadow: `settled` in hideaway-shapes.ts.
// 2 on top of the green of their light tone is for what stands right at a lamp, see `calm` in soft.ts.
/** For parts from soft.ts, whose own tones blend into each other. A part without them has zeros there, also where its shape doesn't have the attribute at all. */
const SOFT = /* glsl */`in vec3 vDeep, vPale, vAt;
float cut(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719)))*43758.5453); }
float cuts(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(mix(cut(i), cut(i + vec3(1,0,0)), f.x), mix(cut(i + vec3(0,1,0)), cut(i + vec3(1,1,0)), f.x), f.y), mix(mix(cut(i + vec3(0,0,1)), cut(i + vec3(1,0,1)), f.x), mix(cut(i + vec3(0,1,1)), cut(i + vec3(1,1,1)), f.x), f.y), f.z); }
#define PALE (vPale - vec3(vPale.r > 5.5 ? 6. : vPale.r > 3.5 ? 4. : vPale.r > 1.5 ? 2. : 0., vPale.g > 1.5 ? 2. : 0., 0.))
vec3 toned(float t) { if (vPale.r > 5.5) { vec3 q = mod(vAt, 64.); if (vPale.b > 9.) return mix(vDeep, vColor, smoothstep(-.34, -.26, t - uToSun.y + .12*cuts(q*3.1)))*(1. - .035*smoothstep(.5, .56, cuts(q*vec3(1.6, 1., 3.)))); float a = cuts(q*3.1), b = cuts(q*8.3 + 5.); t += (a*.65 + b*.35 - .5)*.62; vec3 k = mix(mix(mix(vDeep, vColor, .22), vColor, smoothstep(.0, .07, t)), PALE, smoothstep(.62, .7, t)*.85); return k*(1. - .09*smoothstep(.56, .61, cuts(q*4.7 + 17.))); }
  if (vPale.r > 3.5) return mix(mix(mix(vDeep, vColor, .3), vColor, smoothstep(-.05, .1, t)), PALE, smoothstep(.55, .68, t)); return mix(mix(mix(vDeep, mix(vDeep, vColor, .42), smoothstep(-.5, -.1, t)), vColor, smoothstep(-.06, .3, t)), PALE, smoothstep(.55, .9, t)); }`;
/** Two clean steps of light: turned to the sun, and facing it. */
const STEPS = /* glsl */`in vec3 vColor, vNormal, vShone; in float vSun; ${SOFT}
/** The light of a burning blade beside it, on its own color. */
vec3 shone(vec3 c) { return (c*1.1 + .03)*vShone; }
vec3 stepped(vec3 n) { if (vDeep.r > 0.) { float t = dot(n, uToSun); t = mix(min(t, vPale.r > 1.5 ? .62*t - .02 : .12*t - .08), t, vSun);
    vec3 k = lightOn(vAt); if (vPale.g > 1.5) k *= min(1., 1.12/max(k.r, max(k.g, k.b)));
    return inLight(toned(t)*mix(uShade*${per([1, 1, 1], LIGHT.shade)}, uSun*${per([1, 1, 1], LIGHT.sun)}, smoothstep(-.2, .4, t)), k) + shone(vColor); }
  float d = dot(n, uToSun), b = (.12 + .55*smoothstep(-.02, .06, d) + .33*smoothstep(.5, .6, d))*vSun;
  return inLight(vColor*mix(uShade*${per([0.46, 0.5, 0.68], LIGHT.shade)}*(.85 + .35*n.y), uSun*${per([1.2, 1.1, 0.92], LIGHT.sun)}, b), lightOn(vAt)) + shone(vColor); }`;
export const inkFill = (extra?: THREE.ShaderMaterialParameters, vertex = FILL) => make(vertex, /* glsl */`${STEPS}
#ifdef HOLES
${HOLED}
in vec4 vGrain;
/** The grain of posts and beams: a few soft lines along the wood, where a stretched noise crosses its middle, so that they swell, fade and now and then close around a knot. */
float grained() { vec3 q = vGrain.xyz; q.yz += (cuts(vec3(q.x*2.3, q.yz*4.)) - .5)*.07;
  float a = cuts(vec3(q.x*.85, q.yz*17.)), wide = fwidth(a), line = (1. - smoothstep(.02, .07 + wide, abs(a - .5)))*min(1., .2/(wide + .001)), strong = smoothstep(.15, .6, cuts(vec3(q.x*1.7 + 9., q.yz*8.)));
  float broad = smoothstep(.35, .75, cuts(vec3(q.x*.6 + 5., q.yz*11. + 3.)));
  return 1. - smoothstep(0., .1, min(vGrain.x, vGrain.w - vGrain.x))*(.27*line*strong + .06*broad); }
#endif
void main() {
  float grain = 1.;
#ifdef HOLES
  if (holed(vAt) > 0.) discard;
  if (vGrain.w > 0.) grain = grained();
#endif
  o = vec4(screen(inMist(stepped(normalize(vNormal))*grain, mistOn(vAt))), 1.); }`, extra);
/** In seconds, for `inkDream`. */
export const DREAM_TIME = { value: 0 };
/** Dark wood with light that flows up through it in thin veins, from teal over blue and violet to pink. What is pale of it, such as strings, is all light. Its shape is in the units of a held item, `size` tiles each. */
export const inkDream = (size: number, extra?: THREE.ShaderMaterialParameters) => make(FILL.replace('out vec3 vColor', 'out vec3 vIn, vColor').replace('vColor = color;', 'vIn = position; vColor = color;'), /* glsl */`in vec3 vIn; uniform float uTime; ${STEPS}
vec3 hue(float h) { h = fract(h)*4.; vec3 a = vec3(.05, .75, .72), b = vec3(.13, .36, 1.), c = vec3(.46, .2, 1.), d = vec3(1., .28, .72); return h < 1. ? mix(a, b, h) : h < 2. ? mix(b, c, h - 1.) : h < 3. ? mix(c, d, h - 2.) : mix(d, a, h - 3.); }
void main() { vec3 p = vIn*${size.toFixed(4)}; float pale = smoothstep(.42, .55, vColor.g), w = cuts(p*vec3(5., 2.6, 5.) + vec3(40., 40. - uTime*.35, 40.)), off = abs(w - .5);
  // Broad color that flows up the wood, lit like everything else at its edges, and one bright vein that wanders through it.
  vec3 light = hue(p.y*.62 - uTime*.13 + w*.3), n = normalize(vNormal); float turned = .5 + .5*smoothstep(-.1, .1, dot(n, uToSun));
  vec3 c = stepped(n)*.45 + light*mix(.16, .62, smoothstep(.34, .6, w))*turned; c = mix(c, mix(light, vec3(1.), .6), 1. - smoothstep(.035, .06, off));
  c = mix(c, mix(light, vec3(1.), .55 + .25*sin(uTime*2.6 - p.y*7. + p.x*20.)), pale);
  o = vec4(screen(c), 1.); }`, { ...extra, uniforms: { ...INK_VALUES, uTime: DREAM_TIME } });
/** For gems and flames: as bright in the shade as in the sun. */
export const inkGlow = (extra?: THREE.ShaderMaterialParameters) => make(FILL, /* glsl */`in vec3 vColor, vNormal; in float vSun; ${SOFT}
void main() { float d = dot(normalize(vNormal), uToSun); if (vDeep.r > 0.) { o = vec4(screen(toned(max(d, d*.4))), 1.); return; } o = vec4(screen(vColor*(.8 + .25*step(.0, d) + .3*step(.55, d)) + .07*step(.55, d)), 1.); }`, extra);
/** Solid by day, and shining by itself at night. */
const nightGlow = make(FILL, /* glsl */`${STEPS}
void main() { o = vec4(screen(inMist(mix(stepped(normalize(vNormal)), vColor*1.1, uDark*uDark), mistOn(vAt))), 1.); }`, marks(SOLID));
/** Colors that have their light painted on already, and `uShow` fades them in and out. For flat marks that lie on something solid. */
export const inkFade = () => {
  const paint = make(FILL, /* glsl */`in vec3 vColor, vAt; uniform float uShow; void main() { o = vec4(screen(inMist(inLight(vColor, lightOn(vAt)), mistOn(vAt))), uShow); }`, { transparent: true, depthWrite: false });
  paint.uniforms = { ...INK_VALUES, uShow: { value: 0 } };
  return paint;
};
/** The same for a clear picture with such marks on it. */
export const inkFadePicture = () => {
  const paint = make(/* glsl */`out vec3 vAt; out vec2 vUv; void main() { vec4 w = PLACE*vec4(position, 1.); vAt = w.xyz; vUv = uv; gl_Position = projectionMatrix*viewMatrix*w; }`,
  /* glsl */`in vec3 vAt; in vec2 vUv; uniform float uShow; uniform sampler2D uPicture; void main() { vec4 c = texture(uPicture, vUv); if (c.a < .004) discard; o = vec4(screen(inMist(inLight(c.rgb, lightOn(vAt)), mistOn(vAt))), c.a*uShow); }`, { transparent: true, depthWrite: false });
  paint.uniforms = { ...INK_VALUES, uShow: { value: 0 }, uPicture: { value: null as THREE.Texture | null } };
  return paint;
};
/** Solid things painted ahead, just as the camera sees them. The picture lies across the whole view: `right` and `up` are those of the screen, `middle` is the point of the world that they are measured from, and `frame` says how far the picture reaches from there: left, bottom, right and top. The shape under it may be a little wider. With NEAR defined it may also be a flat card: then a second picture says how near each point is, from -NEAR to NEAR tiles. With FADES defined, `uShow` fades it in and out. */
export const inkPicture = ({ right, up, middle, frame }: { right: THREE.Vector3; up: THREE.Vector3; middle: THREE.Vector3; frame: readonly [number, number, number, number] }, extra?: THREE.ShaderMaterialParameters) => {
  const paint = make(/* glsl */`uniform vec3 uRight, uUp, uMiddle; uniform vec4 uFrame; out vec3 vAt; out vec2 vUv, vDepth;
void main() { vec4 w = PLACE*vec4(position, 1.); vAt = w.xyz; vec3 d = vAt - uMiddle; vUv = (vec2(dot(d, uRight), dot(d, uUp)) - uFrame.xy)/(uFrame.zw - uFrame.xy); gl_Position = projectionMatrix*viewMatrix*w; vDepth = vec2(gl_Position.z, projectionMatrix[2][2]); }`,
  /* glsl */`in vec3 vAt; in vec2 vUv; uniform sampler2D uPicture;
#ifdef FADES
uniform float uShow;
#endif
#ifdef NEAR
uniform sampler2D uNear; uniform vec3 uFrom; in vec2 vDepth;
#endif
#ifdef WATER
uniform sampler2D uWater; uniform vec4 uFrame; uniform float uTime;
#endif
void main() {
#ifdef WATER
  // How far this is from the water's edge, which keeps still. Only the picture of what the water mirrors sways, and a little light drifts over it.
  float wet = texture(uWater, vUv).r; vec2 wide = uFrame.zw - uFrame.xy, spot = vUv*wide*vec2(1., 1.55);
  vec2 sway = vec2(sin(spot.y*9. + uTime*.9 + sin(spot.x*3. + uTime*.35)), .5*sin(spot.x*6. - uTime*.7 + spot.y*4.));
  vec4 c = texture(uPicture, vUv + wet*.03*sway/wide);
  vec2 drift = spot + .16*vec2(sin(spot.y*3.1 + uTime*.31), sin(spot.x*2.7 - uTime*.27));
  float glint = sin(drift.y*13. + 1.6*sin(drift.x*2.3 + uTime*.22))*(.5 + .5*sin(drift.x*3.7 - drift.y*2. + uTime*.38));
  c.rgb *= 1. + wet*.3*smoothstep(.3, 1., glint);
#else
  vec4 c = texture(uPicture, vUv);
#endif
  if (c.a < .5) discard; vec3 at = vAt;
#ifdef NEAR
  float near = (dot(texture(uNear, vUv).rgb, vec3(1./3.)) - .5)*2.*float(NEAR); at += uFrom*near; gl_FragDepth = (vDepth.x + (near + .12)*vDepth.y)*.5 + .5;
#endif
  o = vec4(screen(inMist(inLight(c.rgb/pow(c.a, 2.2), lightOn(at)), mistOn(at))), 1.);
#ifdef FADES
  o.a = uShow;
#endif
}`, extra);
  paint.uniforms = { ...INK_VALUES, uRight: { value: right }, uUp: { value: up }, uMiddle: { value: middle }, uFrame: { value: new THREE.Vector4(...frame) }, uPicture: { value: null } };
  return paint;
};
/** A paint of your own in the light of the time of day. Its shaders have everything above: `screen`, `inLight`, `lightOn`. */
export const custom = (vertex: string, fragment: string, uniforms: Record<string, THREE.IUniform>, extra?: THREE.ShaderMaterialParameters) => { const paint = make(vertex, fragment, extra); paint.uniforms = { ...INK_VALUES, ...uniforms }; return paint; };
const lines: THREE.Material[] = [];
/** Leaves out every ink line, for the speed test. */
export const showLines = (shown: boolean) => { for (const paint of lines) paint.visible = shown; };
/** The back of each part, a little bigger, in its own color darkened toward ink. `fine` in shapes.ts makes it finer and paler.
 * Parts with tones of their own (soft.ts) get a line between their deep tone and their main one.
 * `soft` is the line of all creatures: finer than the world's, and only a shade darker than the part itself, except where `dark` marked it. */
export const inkLine = (extra?: THREE.ShaderMaterialParameters, soft = false, colored = (vertex: string) => vertex) => {
  const paint = make(colored(/* glsl */`in vec3 color, aOut, aDeep; out vec3 vColor, vEdge, vAt; out float vFine, vDark;
void main() { mat4 place = PLACE; vec3 n = mat3(place)*aOut; float wide = min(1., length(aOut)); vFine = 1. - smoothstep(.6, .95, wide); vDark = step(1.5, length(aOut)); vColor = color; vEdge = aDeep.r > 0. ? mix(aDeep, color, mix(.12, .45, smoothstep(-.2, .7, dot(normalize(n + 1e-5), uToSun)))) : vec3(0.); if (aDeep.r > 0.) wide *= .8; vec4 w = place*vec4(position, 1.); w.xyz += n/max(length(n), 1e-4)*uLine*wide${soft ? '*mix(.62, 1.15, vDark)' : ''}; vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`),
  /* glsl */`in vec3 vColor, vEdge, vAt; in float vFine, vDark; ${LINE_GLSL}
#ifdef HOLES
${HOLED}
#endif
void main() {
#ifdef HOLES
  if (holed(vAt) > uLine) discard;
#endif
  if (vEdge.r > 0.) { o = vec4(screen(vEdge*uTint), 1.); return; } o = vec4(screen(${soft ? 'vColor*mix(.66, .34, vDark)' : 'mix(lineOf(uInk, vColor), vColor*.42, vFine)'}*uTint), 1.); }`, { side: THREE.BackSide, ...extra });
  lines.push(paint);
  return paint;
};
/** How much larger a copy is for each step of its color. Nobody can see that. */
const COLOR_STEP = 0.002;
/** For many copies of one small creature in several pairs of colors, drawn in one call instead of one for each pair. Pure red in the shape stands for the first color of a pair, pure green for the second.
 * size: how large every copy is. A copy says by a slightly larger size (`sizeOf`) which pair it has. */
export function inkPairs(pairs: readonly (readonly [number, number])[], size: number) {
  const list = pairs.flat().map(c => { const { r, g, b } = new THREE.Color(c); return `vec3(${[r, g, b].map(n => n.toFixed(6)).join(', ')})`; }).join(', ');
  const colored = (vertex: string) => `const vec3 PAIRS[${pairs.length * 2}] = vec3[](${list});\n${vertex.replace('vColor = color;', `int pair = 2*clamp(int((length(place[0].xyz)/${size.toFixed(6)} - 1.)/${COLOR_STEP} + .5), 0, ${pairs.length - 1}); vColor = PAIRS[pair]*color.r + PAIRS[pair + 1]*color.g;`)}`;
  return { fill: inkFill(solid, colored(FILL)), line: inkLine(solid, false, colored), sizeOf: (pair: number) => size * (1 + pair * COLOR_STEP) };
}
/** For a dark part of a creature in front of another dark one: its soft line gets darker and a little wider. */
export function dark(shape: THREE.BufferGeometry) { const out = shape.getAttribute('aOut').array as Float32Array; for (let i = 0; i < out.length; i++) out[i]! *= 2; return shape; }
/** A pale shape for what is hidden. Not for feet, which are always a little hidden by grass. own: how much of it is in the figure's own colors, so that people find themselves behind a trunk as well as behind a white birch. */
export const inkGhost = (color: number, extra: THREE.ShaderMaterialParameters, from = 0.3, own = 0) => {
  const paint = make(/* glsl */`${own ? 'in vec3 color; out vec3 vOwn; ' : ''}out float vUp; void main() { vec4 w = PLACE*vec4(position, 1.); vUp = w.y; ${own ? 'vOwn = color; ' : ''}gl_Position = projectionMatrix*viewMatrix*w; }`,
    /* glsl */`in float vUp; ${own ? 'in vec3 vOwn; ' : ''}uniform vec3 uColor; uniform float uFrom; void main() { if (vUp < uFrom) discard; o = vec4(screen(${own ? `mix(uColor, vOwn, ${own.toFixed(2)})` : 'uColor'}), ${own ? '.62' : '.35'}); }`, { transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, ...extra });
  paint.uniforms = { ...INK_VALUES, uColor: { value: new THREE.Color(color) }, uFrom: { value: from } };
  return paint;
};
/** Only what is this far in front of it hides it, in tiles. */
const LYING_CLEAR = '.2';
/** What lies on the ground, in its own colors through the leaves and ferns that hide it, for whoever is close: from `reach.from` tiles away it grows clearer until `reach.to`. What is right at its foot, such as grass, doesn't count, and it never shows over people, creatures or things. */
export const inkLying = (reach: { from: number; to: number }) => {
  const paint = make(/* glsl */`in vec3 color; uniform vec2 uYou; out vec3 vOwn; out float vClose; void main() { vec4 w = PLACE*vec4(position, 1.); vOwn = color; vClose = smoothstep(${reach.from.toFixed(1)}, ${reach.to.toFixed(1)}, distance(w.xz, uYou)); gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z += projectionMatrix[2][2]*${LYING_CLEAR}; }`,
    /* glsl */`in vec3 vOwn; in float vClose; void main() { if (vClose < .01) discard; o = vec4(screen(mix(vOwn, vec3(1.), .12)), .88*vClose); }`, { transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.EqualStencilFunc, stencilFuncMask: SOLID | PERSON | SHAPE, stencilWriteMask: 0 });
  paint.uniforms = { ...INK_VALUES, uYou: { value: new THREE.Vector2(1e6, 1e6) } };
  return paint;
};
/** Around a figure in one color, but only where something hides it, because out in the open creatures have only their soft line. Draw it after `inkGhost` with `HIDDEN`, which marks the inside. from: nothing shows below this height, because grass always hides a little there. */
export const HIDDEN = 8;
/** Marks the whole shape of a figure, hidden or not, for a halo that shows through other creatures too. Shared with forest/unseen.ts, which is done by then. */
export const SHAPE = 32;
export const inkShape = () => make(/* glsl */`void main() { gl_Position = projectionMatrix*viewMatrix*(PLACE*vec4(position, 1.)); }`, /* glsl */`void main() { o = vec4(0.); }`, { transparent: true, colorWrite: false, depthWrite: false, depthTest: false, ...marks(SHAPE) });
/** nearer: in tiles, what hides it must be at least so far in front. */
export const inkHalo = (color: number, wide: number, from = 0.1) => {
  const paint = make(/* glsl */`in vec3 aOut; uniform float uWide, uNearer; out float vUp;
void main() { mat4 place = PLACE; vec3 n = mat3(place)*aOut; vec4 w = place*vec4(position, 1.); w.xyz += n/max(length(n), 1e-4)*uLine*uWide*step(.1, dot(aOut, aOut)); vUp = w.y; vec4 v = viewMatrix*w; gl_Position = projectionMatrix*v; if (uNearer > 0.) { v.z += uNearer; v = projectionMatrix*v; gl_Position.z = v.z/v.w*gl_Position.w; } }`,
    /* glsl */`in float vUp; uniform vec3 uColor; uniform float uFrom; void main() { if (vUp < uFrom) discard; o = vec4(screen(uColor), uFrom > .2 ? min(1., (vUp - uFrom)*3.) : 1.); }`, { side: THREE.BackSide, transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth,
      stencilWrite: true, stencilRef: 0, stencilFuncMask: SOLID | PERSON | HIDDEN, stencilWriteMask: 0, stencilFunc: THREE.EqualStencilFunc });
  paint.uniforms = { ...INK_VALUES, uColor: { value: new THREE.Color(color) }, uWide: { value: wide }, uNearer: { value: 0 }, uFrom: { value: from } };
  return paint;
};
/** One clear color over a whole figure for a moment, when it is hit. Each figure has its own, and sets `opacity` in uFlash. It is drawn just in front of the figure itself. */
export const inkFlash = (color: number) => {
  // uVeil: somebody is hidden, and only their rims and a tinge of them show.
  // uGone: how much of it has dissolved, in soft flakes that go from the feet up. The rims of what is left shine.
  const paint = make(/* glsl */`out vec3 vAt, vSeen; void main() { mat4 place = PLACE; vec4 w = place*vec4(position, 1.); vAt = w.xyz; vSeen = mat3(viewMatrix)*(mat3(place)*normal); gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z -= .0004*gl_Position.w; }`,
    /* glsl */`in vec3 vAt, vSeen; uniform vec3 uColor, uRim; uniform float uFlash, uGone, uFoot, uVeil;
float h(vec3 p) { p = fract(p*vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float flakes(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() { vec3 c = uColor; if (uGone > 0.) { vec3 q = vec3(mod(vAt.x, 64.), vAt.y - uFoot, mod(vAt.z, 64.)); float left = flakes(q*9.)*.45 + clamp(q.y/1.5, 0., 1.)*.55 + .12 - uGone*1.2; if (left < 0.) discard; c = mix(uRim, c, smoothstep(.02, .09, left)); } float much = uFlash; if (uVeil > 0.) { float rim = step(.5, 1. - abs(normalize(vSeen).z)); c = mix(c, vec3(.93, .91, 1.), rim); much = mix(1., mix(.3, .85, rim), uVeil); } o = vec4(screen(c), much); }`, { transparent: true, depthWrite: false });
  paint.uniforms = { ...INK_VALUES, uVeil: { value: 0 }, uColor: { value: new THREE.Color(color) }, uFlash: { value: 0 }, uGone: { value: 0 }, uFoot: { value: 0 }, uRim: { value: new THREE.Color(1, 1, 1) } };
  return paint;
};
/** Light on somebody's own body, for what makes them stronger (body-light.ts). It stays inside their shape, and only the light of protection goes around it (aura.ts). Two kinds can be there at once:
 * `uPower` is energy out of the pendant: it runs out from there over the whole body up to `uFront`, streams outward while they draw it in (`uDraw`), and then climbs up them slowly. `uGuard` is protection: a light tinge, after a line has gone down over them (`uCovers`), and around them the light of aura.ts. Flat steps, as everywhere. */
export const inkBody = () => {
  const paint = make(/* glsl */`out vec3 vAt, vSeen; void main() { mat4 place = PLACE; vec4 w = place*vec4(position, 1.); vAt = w.xyz; vSeen = mat3(viewMatrix)*(mat3(place)*normal); gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z -= .0003*gl_Position.w; }`,
    /* glsl */`in vec3 vAt, vSeen; uniform vec3 uFrom, uFace, uPowers[3], uGuards[3]; uniform float uFoot, uPower, uFront, uDraw, uFlow, uGuard, uCovers, uTime;
float cut(vec3 p) { p = fract(p*vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
float cuts(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(mix(cut(i), cut(i + vec3(1,0,0)), f.x), mix(cut(i + vec3(0,1,0)), cut(i + vec3(1,1,0)), f.x), f.y), mix(mix(cut(i + vec3(0,0,1)), cut(i + vec3(1,0,1)), f.x), mix(cut(i + vec3(0,1,1)), cut(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec4 all = vec4(0.);
void lay(vec3 c, float a) { all = vec4(mix(all.rgb, c, a/max(.001, a + all.a*(1. - a))), a + all.a*(1. - a)); }
void main() {
  float edge = 1. - abs(normalize(vSeen).z), up = vAt.y - uFoot; vec3 q = vAt - vec3(uFrom.x, uFoot, uFrom.z);
  bool face = distance(vAt, uFace) < .215; // it stays clear, except while the light runs over it
  if (uPower > .01) {
    float far = distance(vAt, uFrom), past = uFront - far;
    if (past > 0. && (!face || uDraw > .75)) {
      lay(uPowers[1], .2*min(1., uPower));
      // Its streams: long ones that run away from the pendant, or tongues that climb.
      float out1 = cuts(vec3(normalize(vAt - uFrom + .001)*4.5) + vec3(0., 0., far*1.3 - uFlow*2.4)), rise = cuts(vec3(q.x*6.5, q.y*2.6 - uFlow*1.5, q.z*6.5)), run = mix(rise, out1, uDraw), least = mix(.8, .72, uDraw) - .17*uPower;
      if (run > least) lay(run > least + .13 ? uPowers[2] : uPowers[1], run > least + .13 ? .95 : .8);
      float rim = edge - (1. - .56*min(1.2, uPower)); if (rim > 0.) lay(rim > .2 ? uPowers[2] : uPowers[1], .95);
      if (past < .13 && uDraw > .02) lay(past < .08 ? uPowers[2] : uPowers[1], uDraw);
    }
  }
  if (uGuard > .01) {
    // A light tinge of its color lies on them, stronger toward their edges, as through glass. The shell around them is in aura.ts.
    float over = up - (1.5 - uCovers);
    if (over > 0.) { lay(uGuards[1], (face ? .1 : .18 + .45*smoothstep(.25, .95, edge))*uGuard); if (over < .1 && uCovers < 1.6) lay(uGuards[2], .95); }
  }
  if (all.a < .01) discard;
  o = vec4(screen(all.rgb), all.a); }`, { transparent: true, depthWrite: false });
  const flat = () => [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  paint.uniforms = { ...INK_VALUES, uFrom: { value: new THREE.Vector3() }, uFace: { value: new THREE.Vector3() }, uPowers: { value: flat() }, uGuards: { value: flat() }, ...Object.fromEntries(['uFoot', 'uPower', 'uFront', 'uDraw', 'uFlow', 'uGuard', 'uCovers', 'uTime'].map(name => [name, { value: 0 }])) };
  return paint;
};
/** The mountain is painted, and the shade of its trees keeps this tone at any time of day. In the evening light the meadow's shade is a strong blue, which looked stuck onto the rosy snow. */
const HILL_SHADE = 'vec3(.7, .76, .9)';
/** On a bridge a shadow lies on its floor and bends over its hump. Without this it fell on the cliff or the water far below, beside the bridge, and looked like a dark spot that belongs to nobody.
 * from: where the thing stands, by which it is on the bridge or beside it. What would reach past a side ends there. */
const ON_BRIDGE = /* glsl */`uniform vec2 uHumps;
bool layOnBridge(vec3 from, inout vec4 w) { for (int i = 0; i < 2; i++) { float hump = i == 0 ? uHumps.x : uHumps.y; vec2 way = uBridges[i].zw, d = from.xz - uBridges[i].xy; float apiece = length(way), t = dot(d, way), high = hump*(1. - t*t);
    if (hump <= 0. || abs(t) >= 1. || abs(d.x*way.y - d.y*way.x)/apiece > 1.5 || from.y < high*.5) continue;
    vec2 slant = uToSun.xz/uToSun.y, at = w.xz; float low = high;
    for (int k = 0; k < 4; k++) { at = w.xz - slant*max(w.y - low, 0.); t = dot(at - uBridges[i].xy, way); low = hump*max(0., 1. - t*t); }
    vec2 along = way/apiece, side = vec2(-along.y, along.x); d = at - uBridges[i].xy; at += side*(clamp(dot(d, side), -1., 1.) - dot(d, side)); w = vec4(at.x, low + .012, at.y, 1.); return true; }
  return false; }`;
/** The shape pressed flat onto the ground, away from the sun. It only darkens what the sun reaches, and never twice.
 * It also falls on grass that stands in it, but not on other solid things, trunks and rocks included. */
export const pressed = (onto = SOLID, rises = false, spares = HEAP) => make(/* glsl */`${rises ? '#define RISES\nout float vUp;' : ''} ${HEIGHTS_GLSL} ${ON_BRIDGE} ${onto === SOLID ? '' : 'uniform float uHigh;'} in vec3 aPale; out vec2 vAt; flat out float vHill;
void main() { if (aPale.b > 9.) { gl_Position = vec4(2., 2., 2., 1.); return; } mat4 place = PLACE; vHill = onHill(place[3].xz) ? 1. : 0.; vec4 w = place*vec4(position, 1.);
  if (!layOnBridge(place[3].xyz, w)) { float low = standsOn(place[3].xz)${onto === SOLID ? '' : ' + uHigh'}; ${onto === SOLID ? '' : 'if (length(w.xz - uToSun.xz/uToSun.y*max(w.y - low, 0.) - uPerch.xy) > .62) low = 0.;'} w.xz -= uToSun.xz/uToSun.y*max(w.y - low, 0.);
#ifdef RISES
  vUp = w.y - low;
#endif
  w.y = low + .012; }
#ifdef RISES
  else vUp = 1.;
#endif
  vAt = w.xz; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z += projectionMatrix[2][2]*.45; }`,
/* glsl */`${rises ? 'in float vUp;' : ''} in vec2 vAt; flat in float vHill; void main() { ${rises ? 'if (vUp < 0.) discard;' : ''} vec3 k = pow(uShade/uSun, vec3(.4545));
  k = mix(k, vec3(dot(k, vec3(.3, .6, .1))), smoothstep(0., .5, uDark)*.6); // or it turns pale stone into blue glass in the evening
  if (vHill > .5) k = mix(vec3(1.), ${HILL_SHADE}, smoothstep(0., .25, 1. - k.r)); o = vec4(mix(vec3(1.), k, sunAt(vAt)), 1.); }`, {
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  stencilWrite: true, stencilRef: 0, stencilFuncMask: onto | SHADED | TREE | spares, stencilWriteMask: SHADED, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.InvertStencilOp });
export const shadow = pressed();
/** The same for someone who stands on the rock by the waterfall: it lies on its top, and past its edge on the ground below. */
export const shadowOnRock = pressed(PERSON);
shadowOnRock.uniforms = { ...INK_VALUES, uHigh: { value: 0 } };
/** And for someone on a bridge, whose painted floor is marked like the soil around trunks. */
export const shadowOnBridge = pressed(SOLID, false, 0);
/** The same for a Batch. Three.js looks up its shader again each time that one paint goes from a single shape to many copies or back, which takes longer than drawing it. */
const shadows = pressed();
/** And for one that comes out of the ground or goes down into it: what is still under the ground throws no shadow. */
const risingShadows = pressed(SOLID, true);
/** For a flat shape on the ground right below something high up: dark in the sun and in the shade, so you can tell that it is off the ground. */
export const underneath = make(/* glsl */`void main() { gl_Position = projectionMatrix*viewMatrix*(PLACE*vec4(position, 1.) + vec4(0., .012, 0., 0.)); gl_Position.z += projectionMatrix[2][2]*.45; }`,
/* glsl */`void main() { o = vec4(.6, .59, .8, 1.); }`, {
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  stencilWrite: true, stencilRef: 0, stencilFuncMask: SOLID | SHADED, stencilWriteMask: SHADED, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.InvertStencilOp });
const solid = marks(SOLID);
/** For anything solid. */
export const fill = inkFill(solid);
export const line = inkLine(solid); const glow = inkGlow(solid);
/** The same two for the walls and doors of a house, which open around whoever they hide. */
const opening = <M extends THREE.ShaderMaterial>(paint: M) => { paint.uniforms = { ...INK_VALUES, ...WALL_HOLES }; return paint; };
const wallFill = opening(inkFill({ ...solid, defines: { HOLES: '' } })), wallLine = opening(inkLine({ ...solid, defines: { HOLES: '' } }));

/** What one picture shows, for leaving out copies that are off it. See `cullBatches`. */
interface Frame { /** From a place in the world to the picture, whose edges are at -1 and 1. */ readonly toScreen: THREE.Matrix4; /** How many tiles it reaches from its middle, across and up. */ readonly across: number; readonly up: number; /** How far shadows fall for each tile of height. */ readonly shadeX: number; readonly shadeZ: number }
const SPARE = 0.15; // tiles past a shape where its ink line and its shadow's edge still show

/** Toward the camera, which every picture sees the world from. */
const TO_CAMERA = new THREE.Vector3(), AWAY = new THREE.Vector3();
const bare = (shape: THREE.BufferGeometry): Bare => { const list = (name: string) => shape.getAttribute(name)?.array as Float32Array; return { at: list('position'), out: list('aOut'), pale: list('aPale'), index: shape.index && shape.index.array as Uint16Array }; };
/** What can show of each shape, by its turns, and its shadow. They are made once the loading screen is gone, and until then the whole shape is drawn, which looks the same. */
class Lean {
  private readonly made = new Map<string, THREE.BufferGeometry | null>();
  constructor(private readonly shape: THREE.BufferGeometry) { shape.addEventListener('dispose', () => { for (const g of this.made.values()) g?.dispose(); this.made.clear(); }); }
  /** In the worker it is made from the shape's bare lists. Where there is none, this page does it bit by bit. */
  private get<T>(key: string, wanted: () => Wanted, from: (made: T) => THREE.BufferGeometry, make: () => THREE.BufferGeometry) {
    const had = this.made.get(key);
    if (had === undefined) {
      const keep = (g: THREE.BufferGeometry) => { this.made.set(key, g); leaner++; };
      this.made.set(key, null);
      if (typeof Worker === 'undefined') gently((function* () { return make(); })(), keep, () => false);
      else spared<T>(wanted, made => { if (made !== undefined) keep(from(made)); else gently((function* () { return make(); })(), keep, () => false); });
    }
    return had ?? this.shape;
  }
  side(turns: number, line: boolean) {
    const known = turns & ANY ? ANY : turns, { shape } = this;
    return this.get<Uint32Array>(`${line ? 'line' : 'fill'}${known}`, () => ({ seen: bare(shape), turns: known, from: TO_CAMERA.toArray(), line }), index => some(shape, index), () => seenFrom(shape, known, TO_CAMERA, line));
  }
  shadow() { const { shape } = this; return this.get<THREE.BufferGeometry>('shadow', () => ({ shade: bare(shape) }), g => g, () => coarse(shape)); }
}
const leans = new WeakMap<THREE.BufferGeometry, Lean>();
const leanOf = (shape: THREE.BufferGeometry) => { let lean = leans.get(shape); if (!lean) { leans.set(shape, lean = new Lean(shape)); keepSmall(shape); } return lean; };
/** Goes up when another one is made. */
let leaner = 0;

/** Some shapes are nothing at all, such as the glow of a rock without any. Each would cost three calls like any other. */
const hasTriangles = ({ index, attributes: { position } }: THREE.BufferGeometry) => (index?.count ?? position?.count ?? 0) > 2;

/** The group that a Batch draws in. */
class Copies extends THREE.Group { constructor(readonly batch: Batch) { super(); this.visible = false; } }

/** Many copies of one shape, each with its line and shadow. Only the copies that show in the picture are drawn. */
export class Batch {
  /** Hidden while it has no copies, because every picture goes through all that isn't, and hundreds wait for something that isn't there now. Who hides it for another reason does so after `place`. */
  readonly group: THREE.Group = new Copies(this);
  private meshes: THREE.InstancedMesh[] = [];
  /** The place of every copy, also of those that are off the picture now. */
  private all = new Float32Array(0);
  private count = 0;
  /** Which copies were drawn last, by their number. */
  private shown: number[] = [];
  /** For the next picture, so that not every batch needs a new list each time. */
  private next: number[] = [];
  private moved = false;
  /** Of every copy: the middle of its shape in the world, and how far it reaches from there. They hold for as long as the group is where `at` says. */
  private spots = new Float64Array(0);
  private readonly at = new THREE.Matrix4();
  private measured = false;
  /** How its copies are turned, see sides.ts, and with which of the shapes there are its meshes were last set. */
  private turns = FREE;
  private lean = -1;
  /** Which thing each copy is, if they are things. */
  private ids: readonly number[] = [];
  constructor(readonly shape: THREE.BufferGeometry, /** 'night' shines only when it is dark. A paint of its own is for something solid that `fill` can't draw, such as bark. */ private readonly bright: boolean | 'night' | THREE.Material = false, /** Its ink line, for one with a line of its own. */ private readonly outline: THREE.Material = line, /** Whether it comes out of the ground or goes down into it. */ private readonly rises = false, /** Whether it opens around whoever it hides, as walls do. */ private readonly opens = false) {}

  /** ids: the numbers of the things that these are, in the same order, so that the one you can use gets its white line. */
  place(places: readonly THREE.Matrix4[], ids: readonly number[] = []) {
    this.ids = ids;
    if (!places.length && !this.count) return;
    if (this.all.length < places.length * 16) this.grow(Math.max(16, places.length * 2));
    places.forEach((m, i) => m.toArray(this.all, i * 16));
    if (!places.length !== !this.count) this.group.visible = places.length > 0;
    this.count = places.length;
    this.moved = true; this.measured = false;
  }
  /** Where the copy that is this thing stands, or null. It is only good until the next call. */
  placeOf(thing: number): THREE.Matrix4 | null {
    const i = this.ids.indexOf(thing);
    return i < 0 ? null : OWN.fromArray(this.all, i * 16).premultiply(this.group.matrixWorld);
  }
  private grow(room: number) {
    for (const mesh of this.meshes) { this.group.remove(mesh); mesh.dispose(); }
    this.all = new Float32Array(room * 16); this.spots = new Float64Array(room * 4);
    const own = this.bright instanceof THREE.Material ? this.bright : null;
    this.meshes = [own ?? (this.bright === 'night' ? nightGlow : this.bright ? glow : this.opens ? wallFill : fill), this.opens ? wallLine : this.outline, this.rises ? risingShadows : shadows].map(paint => {
      const mesh = new THREE.InstancedMesh(this.shape, paint, room);
      mesh.frustumCulled = false; mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    });
    for (const mesh of this.meshes) mesh.instanceMatrix = this.meshes[0]!.instanceMatrix;
    this.lean = -1;
    this.meshes[0]!.castShadow = !this.bright || !!own;
  }

  private measure() {
    if (!this.shape.boundingSphere) this.shape.computeBoundingSphere();
    const { center, radius } = this.shape.boundingSphere!;
    let turns = 0;
    for (let i = 0; i < this.count; i++) {
      const place = PLACE.fromArray(this.all, i * 16).premultiply(this.group.matrixWorld), { x, y, z } = SPOT.copy(center).applyMatrix4(place), size = place.getMaxScaleOnAxis();
      turns |= size < SMALLEST || size > LARGEST ? FREE : turnOf(place);
      this.spots[i * 4] = x; this.spots[i * 4 + 1] = y; this.spots[i * 4 + 2] = z; this.spots[i * 4 + 3] = radius * size;
    }
    if (turns !== this.turns) { this.turns = turns; this.lean = -1; }
    this.at.copy(this.group.matrixWorld); this.measured = true;
  }
  /** Leaves out of its shape what can't show as its copies are turned now. */
  private trim() {
    this.lean = leaner;
    const [solid, edge, shade] = this.meshes, { shape, turns } = this, paint = solid!.material as THREE.Material;
    // Land without a picture of its heights has shadows that come from the sides that face the sun.
    const whole = turns & FREE || !turns || !shadows.visible || !isWorth(shape), lean = whole ? null : leanOf(shape);
    solid!.geometry = lean && paint.side === THREE.FrontSide && !(this.bright instanceof THREE.Material) ? lean.side(turns, false) : shape;
    edge!.geometry = lean && lines.includes(this.outline) ? lean.side(turns, true) : shape;
    shade!.geometry = lean?.shadow() ?? shape;
  }
  /** Puts the copies that this picture shows, or whose shadow it shows, at the front of what is drawn. */
  cull({ toScreen, across, up, shadeX, shadeZ }: Frame) {
    const [first] = this.meshes;
    if (!first) return;
    if (!this.measured || !this.at.equals(this.group.matrixWorld)) this.measure();
    if (this.lean !== leaner) this.trim();
    // The camera sees everything from the same side, so a place needs no division.
    const { spots } = this, m = toScreen.elements, spread = 1 + Math.hypot(shadeX, shadeZ), shown = this.next, before = this.shown;
    let same = !this.moved, many = 0;
    const seen = (x: number, y: number, z: number, r: number) => Math.abs(m[0]! * x + m[4]! * y + m[8]! * z + m[12]!) < 1 + (r + SPARE) / across && Math.abs(m[1]! * x + m[5]! * y + m[9]! * z + m[13]!) < 1 + (r + SPARE) / up;
    for (let i = 0; i < this.count; i++) {
      const x = spots[i * 4]!, y = spots[i * 4 + 1]!, z = spots[i * 4 + 2]!, wide = spots[i * 4 + 3]!;
      if (seen(x, y, z, wide) || seen(x - shadeX * y, 0, z - shadeZ * y, wide * spread)) { same &&= before[many] === i; shown[many++] = i; }
    }
    if (same && many === before.length) return;
    shown.length = many;
    this.moved = false; this.shown = shown; this.next = before;
    const { instanceMatrix } = first;
    const { all } = this, into = instanceMatrix.array as Float32Array;
    for (let i = 0; i < many; i++) for (let from = shown[i]! * 16, to = i * 16, k = 0; k < 16; k++) into[to + k] = all[from + k]!;
    instanceMatrix.clearUpdateRanges(); instanceMatrix.addUpdateRange(0, shown.length * 16);
    instanceMatrix.needsUpdate = shown.length > 0;
    for (const mesh of this.meshes) { mesh.count = shown.length; mesh.visible = shown.length > 0 && hasTriangles(mesh.geometry); }
  }
}
const PLACE = new THREE.Matrix4(), OWN = new THREE.Matrix4(), SPOT = new THREE.Vector3(), TO_SCREEN = new THREE.Matrix4();
/** Call before each picture, once everything is in its place. `each` gets every batch that isn't hidden. */
export function cullBatches(scene: THREE.Scene, camera: THREE.OrthographicCamera, each: (batch: Batch) => void, /** Gets everything that shows, for whoever would otherwise go through the scene again. */ shows: THREE.Object3D[] = []) {
  const { x, y, z } = SKY.uToSun.value;
  const frame: Frame = { toScreen: TO_SCREEN.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), across: (camera.right - camera.left) / 2, up: (camera.top - camera.bottom) / 2, shadeX: x / y, shadeZ: z / y };
  TO_CAMERA.copy(camera.getWorldDirection(AWAY)).negate();
  const many: THREE.InstancedMesh[] = [];
  scene.traverseVisible(o => { shows.push(o); if (o instanceof Copies) { o.batch.cull(frame); each(o.batch); } else if (o instanceof THREE.InstancedMesh) many.push(o); });
  sendShown(many);
}
/** Measures every shape that has copies somewhere, one at a time. Otherwise the first picture does all of them at once. */
export function* measureShapes(scene: THREE.Object3D): Generator<void> {
  const shapes = new Set<THREE.BufferGeometry>();
  scene.traverse(o => { if (o instanceof Copies) shapes.add(o.batch.shape); });
  for (const shape of shapes) if (!shape.boundingSphere) { shape.computeBoundingSphere(); yield; }
}
/** The two stages of `inkFill`, for a paint of one's own that adds to them. Take both, because what the second reads comes from the first. */
export { FILL, STEPS };

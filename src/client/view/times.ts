// Concept art only: the Hollow at four times of day.
import * as THREE from 'three';
import { FAMILY_SPOTS, spotAt, VINE, along } from '../../rules/hollow';

type C = readonly [number, number, number];
interface Time { from: C; sun: C; shade: C; tint: C; dark: number; glow: number; mist: number; fly: number; sky: C; skyAmount: number; moon: number; top: C }
// Screen right is (.743, -.669) along the ground, up the screen is (-.669, -.743).
const dir = (right: number, up: number, high: number): C => [right * .743 - up * .669, high, -right * .669 - up * .743];
export const TIMES: Record<string, Time> = {
  day: { from: [-0.6, 0.86, 0.42], sun: [1.16, 1.09, .93], shade: [.42, .6, .735], tint: [1, 1, 1], dark: 0, glow: 1, mist: 0, fly: 1, sky: [.7, .95, .95], skyAmount: 0, moon: 0, top: [1, 1, 1] },
  // Not in the walk test: between its night and its day, but pink and cool where dusk is amber and warm.
  dawn: { from: dir(-.95, -.1, .68), sun: [1.8, 1.42, 1.12], shade: [.46, .66, 1.0], tint: [1, .84, .9], dark: .3, glow: 1.05, mist: 1, fly: .5, sky: [1, .62, .62], skyAmount: .5, moon: 0, top: [1.62, 1.26, .82] },
  // The walk test's own tints for dusk and night.
  dusk: { from: dir(.95, .12, .66), sun: [1.72, 1.12, .98], shade: [.5, .56, 1.0], tint: [.86, .50, .47], dark: .62, glow: 1.1, mist: 0, fly: 1.1, sky: [1, .42, .2], skyAmount: .6, moon: 0, top: [2.1, 1.12, .55] },
  night: { from: dir(-.45, .5, .9), sun: [1.5, 1.6, 1.6], shade: [.55, .68, .85], tint: [.165, .165, .36], dark: 1, glow: 1.15, mist: 0, fly: 1.3, sky: [.5, .75, 1], skyAmount: .0, moon: 1, top: [1.1, 1.15, 1.1] },
};
const name = new URLSearchParams(location.search).get('time') ?? 'day';
// The forest is green, so it takes the walk test's night as it was, and a pinker, mistier dawn.
const IN_FOREST: Record<string, Partial<Time>> = {
  dawn: { sun: [1.75, 1.22, 1.12], shade: [.56, .62, 1.02], tint: [1.02, .82, .86], top: [1.75, 1.22, .92], mist: 1.45 },
  night: { tint: [.115, .175, .34], top: [1, 1.05, 1.1], shade: [.5, .7, .9] },
};
export const TIME: Time = { ...TIMES[name]!, ...(new URLSearchParams(location.search).get('place') === 'forest' ? IN_FOREST[name] : {}) };

const lamps: { at: C; r: number; color: C }[] = [];
const lamp = (right: number, up: number, y: number, r: number, color: C) => { const { x, z } = spotAt(right, up); lamps.push({ at: [x, y, z], r, color }); };
const BLUE: C = [.42, .85, 1.35], GOLD: C = [1.45, .86, .38], MINT: C = [.4, 1.25, .95], PINK: C = [1.35, .5, .9], ROSE: C = [1.25, .55, .62], VIOLET: C = [.95, .5, 1.4];
lamp(-3.2, -.9, 1.6, 3.1, BLUE); lamp(-9, 13.5, 1.6, 3, BLUE); lamp(2.6, -.6, 1.2, 2.9, GOLD); lamp(8.4, -1, 1, 2.8, GOLD); lamp(3.2, -4.6, .5, 2.4, PINK); lamp(-13.5, -12.5, .5, 2.2, PINK);
lamp(-14, -2.5, 1.7, 2.8, MINT); lamp(5.5, 13, 1.7, 2.8, MINT); lamp(.4, 3.6, .6, 2.4, VIOLET); lamp(-11.2, 6.3, 1.6, 2.6, MINT); lamp(7.2, 3, 2.4, 2.6, MINT);
for (const [r, u, w] of [[3.4, 8, 1.6], [-8.9, 2.5, 1.2], [16.8, 8, 1.15]] as const) lamp(r, u - .3, .5, 1.6 + w * 1.05, ROSE);
for (const [r, u, , size] of FAMILY_SPOTS) lamp(r, u, .3, 1.1 + size * 1.9, ROSE);
export const FOREST = new URLSearchParams(location.search).get('place') === 'forest';
/** Lanterns for the forest picture, as people can place them: whole tiles. */
export const LANTERNS: readonly (readonly [number, number])[] = [[52, 62], [63, 60], [67, 48]];
const POOL = FOREST ? { x: 54.1, z: 69.1 } : spotAt(-8.6, -2);
if (FOREST) {
  lamps.length = 0;
  for (const [x, z] of LANTERNS) lamps.push({ at: [x + .5, 1.1, z + .5], r: 4, color: GOLD });
}
export const MOST = 28;

export class Mood {
  private readonly target = new THREE.WebGLRenderTarget(4, 4, { samples: 4, stencilBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type) });
  private readonly paint; private readonly scene = new THREE.Scene(); private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  constructor(map: THREE.Texture, box: THREE.Vector4) {
    this.target.depthTexture!.format = THREE.DepthStencilFormat;
    const pad = <T,>(list: T[], one: () => T) => { while (list.length < MOST) list.push(one()); return list; };
    this.paint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: true, depthFunc: THREE.AlwaysDepth,
      uniforms: { uPic: { value: this.target.texture }, uDepth: { value: this.target.depthTexture }, uBack: { value: new THREE.Matrix4() }, uMap: { value: map }, uBox: { value: box },
        uTint: { value: new THREE.Vector3(...TIME.tint) }, uDark: { value: TIME.dark }, uGlowUp: { value: TIME.glow }, uMist: { value: TIME.mist }, uSky: { value: new THREE.Vector3(...TIME.sky) }, uSkyAmount: { value: TIME.skyAmount }, uMoon: { value: TIME.moon }, uTop: { value: new THREE.Vector3(...TIME.top) },
        uMe: { value: new THREE.Vector3() }, uPool: { value: new THREE.Vector2(POOL.x, POOL.z) },
        uLamp: { value: pad(lamps.map(l => new THREE.Vector4(...l.at, l.r)), () => new THREE.Vector4()) }, uGlow: { value: pad(lamps.map(l => new THREE.Vector3(...l.color)), () => new THREE.Vector3()) } },
      vertexShader: 'out vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */`precision highp float; in vec2 v; out vec4 o; uniform sampler2D uPic, uDepth, uMap; uniform vec4 uBox, uLamp[${MOST}]; uniform vec3 uTop, uTint, uSky, uMe, uGlow[${MOST}]; uniform mat4 uBack; uniform float uDark, uGlowUp, uMist, uSkyAmount, uMoon; uniform vec2 uPool;
const vec2 R = vec2(.743, -.669), U = vec2(-.669, -.743);
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 lin(vec3 c) { return mix(c/12.92, pow((c + .055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 srgb(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }
// The walk test's lantern light: flat steps, and a tint over everything else.
vec3 pool(vec3 P, vec4 l, vec3 g) { float f = 1. - length((P - l.xyz)*vec3(1., .75, 1.))/l.w; return g*(smoothstep(0., .03, f)*.16 + smoothstep(.27, .3, f)*.24 + smoothstep(.54, .57, f)*.32 + step(3.9, l.w)*smoothstep(.87, .89, f)*1.2); }
void main() { vec4 t = texture(uPic, v); float d = texture(uDepth, v).r; gl_FragDepth = d; vec4 w = uBack*vec4(vec3(v, d)*2. - 1., 1.); vec3 P = w.xyz/w.w; vec3 c = lin(t.rgb);
  float shining = smoothstep(.8, .6, t.a);
  vec4 g = texture(uMap, (P.xz - uBox.xy)*uBox.zw); float shore = g.a*8. - 4.; bool wet = shore < -.2 && P.y < .03 && c.b > c.g*.7 && c.r < c.g; vec2 q = vec2(dot(P.xz, R), dot(P.xz, U));
  vec3 k = uTint*mix(vec3(1.), uTop, smoothstep(1.8, 1.83, P.y)*.4 + smoothstep(3.4, 3.43, P.y)*.6); vec3 lampy = vec3(0.); if (uDark > .01) { for (int i = 0; i < ${MOST}; i++) if (uLamp[i].w > 0.) lampy += pool(P, uLamp[i], uGlow[i]); lampy += pool(P, vec4(uMe + vec3(0., .5, 0.), 2.6), vec3(.95, .62, .36)); }
  k += lampy*uDark*uDark;
  float grey = dot(c, vec3(.3, .6, .1)); vec3 m = mix(c, vec3(grey)*vec3(.85, 1., 1.2), uDark*.28*clamp(1.2 - k.r, 0., 1.))*k;
  if (wet) { // the sky in the pools, in flat streaks
    float n = ns(vec2(q.x*.55, q.y*3.6) + 3.), s = smoothstep(.6, .615, n)*.55 + smoothstep(.72, .735, n)*.45; m = mix(m, uSky, s*uSkyAmount);
    if (uMoon > .5) { vec2 e = q - vec2(dot(uPool, R), dot(uPool, U)) - vec2(1.35, -1.35); e.x += (ns(vec2(1., q.y*9.)) - .5)*.12; float l = length(e*vec2(1., 1.45)), cut = step(.26, ns(vec2(q.x*.8 + 5., q.y*7.)));
      m = mix(m, vec3(.22, .5, .6), smoothstep(1.25, 1.22, l)*.4*cut); m = mix(m, vec3(.86, .93, .95), smoothstep(.62, .6, l)*cut);
      vec2 cell = floor(q*1.5), at = (cell + .1 + .8*vec2(hash(cell), hash(cell + 9.)))/1.5; float star = length(q - at); if (hash(cell + 31.) < .22 && l > 1.4) m = mix(m, vec3(.75, .9, 1.), smoothstep(.055, .045, star*(.8 + hash(cell + 3.)))); } }
  m = mix(m, c*uGlowUp + uDark*.05*c, shining*max(uDark, .4)*step(.01, uDark));
  if (uMist > 0.) { // low mist in flat layers, thickest over the water and between the trees
    float near = smoothstep(3.2, -1., shore), n = ns(vec2(q.x*.16, q.y*.42) + 4.)*.62 + ns(vec2(q.x*.5, q.y*1.3) + 8.)*.28 + ns(vec2(q.x*1.6, q.y*3.4))*.1;
    float f = n + (uMist - 1.)*.16 + near*.10 - max(P.y, 0.)*.26, a = smoothstep(.6, .612, f)*.17 + smoothstep(.68, .692, f)*.16 + smoothstep(.76, .772, f)*.14; m = mix(m, vec3(.88, .7, .92), a*min(uMist, 1.15)*(1. - shining*.5)); }
  o = vec4(srgb(m), 1.); }` });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.paint); mesh.frustumCulled = false; this.scene.add(mesh);
  }
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, over: THREE.Object3D, me: THREE.Vector3) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()); this.target.setSize(size.x, size.y);
    this.paint.uniforms.uBack!.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); this.paint.uniforms.uMe!.value.copy(me);
    over.visible = false; renderer.setRenderTarget(this.target); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
    renderer.render(this.scene, this.flat);
    over.visible = true; renderer.autoClear = false; const parent = over.parent!, bg = scene.background; const only = new THREE.Scene(); only.add(over); renderer.render(only, camera); parent.add(over); scene.background = bg; renderer.autoClear = true;
  }
}
void VINE; void along;

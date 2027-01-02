// What makes Brightbeard a spirit: weapons and limbs of see-through light, a light that rises off all of him and what he holds, and a gleam on what is still a man.
// The light around him is the one of an empowered player (aura.ts), worked out in the same way from how far each point is from him, but for somebody large, and stronger in each stage.
import * as THREE from 'three';
import { heldOnly, uLow } from './flowing';
import { custom, MAN, paintForParts, PERSON } from './ink';
import { drawsWithin } from './shaders';

const uT = { value: 0 }, uLook = { value: new THREE.Vector3(0, 0, 1) }, /** How strongly what is still a man gleams. */ uHow = { value: 0.4 };
export const gleamsBy = (how: number) => { uHow.value = how; };
/** How much light he has gathered for a blow, from 0 to 1: all that is light on him and in his hands gets hotter. */
export const chargesBy = (how: number) => { uCharge.value = how; };
const uCharge = { value: 0 };
const VERTEX = 'in vec3 color; out vec3 vColor, vN, vAt; void main() { mat4 place = PLACE; vec4 w = place*vec4(position, 1.); vAt = w.xyz; vN = normalize(mat3(place)*normal); vColor = color; gl_Position = projectionMatrix*viewMatrix*w; }';
const FLAT = 'void main() { gl_Position = projectionMatrix*viewMatrix*(PLACE*vec4(position, 1.)); }';
const PUFFS = /* glsl */`float cutAt(vec2 p) { p = fract(p*vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.); }
float puffs(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(cutAt(i), cutAt(i + vec2(1,0)), f.x), mix(cutAt(i + vec2(0,1)), cutAt(i + vec2(1,1)), f.x), f.y); }`;
/** Only how deep it is, so that of what is clear one sees the nearest side and not everything inside. */
const DEPTH = custom(FLAT, 'void main() { o = vec4(0.); }', {}, { colorWrite: false, transparent: true, side: THREE.DoubleSide });
/** Marks where his body is, so that the light around him stays behind it. */
const MARKS = custom(FLAT, 'void main() { o = vec4(0.); }', {}, { colorWrite: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, stencilWrite: true, stencilWriteMask: MAN, stencilRef: MAN, stencilZPass: THREE.ReplaceStencilOp });
/** For the picture of his outline alone, which nobody sees: on a layer of its own. */
const LAYER = 5, OUTLINE = custom(VERTEX, 'in vec3 vAt; uniform float uLow; void main() { if (vAt.y < uLow) discard; o = vec4(1.); }', { uLow }, { side: THREE.DoubleSide });
/** The colors of his hair where it is light: nearly white inside, warm at the edges, and always moving. */
const LIGHT = custom(VERTEX, /* glsl */`in vec3 vColor, vN, vAt; uniform float uT, uCharge; uniform vec3 uLook; ${PUFFS}
void main() {
  float ahead = abs(dot(normalize(vN), uLook)), day = smoothstep(-.5, .8, dot(normalize(vN), uToSun)), pale = smoothstep(.12, .62, vColor.g) + .8*smoothstep(.2, .6, vColor.b);
  vec3 at = mod(vAt, 64.); vec2 q = vec2(at.x - at.z, at.y*1.3 - uT*.55); float n = puffs(q*2.3)*.65 + puffs(q*5.1 + 3.)*.35, flow = smoothstep(.3, .75, n);
  vec3 tone = mix(vec3(.96, .29, .01), vec3(1., .47, .04), smoothstep(0., .5, pale)); tone = mix(tone, vec3(1., .82, .38), smoothstep(.5, 1., pale)); tone = mix(tone, vec3(1., .95, .74), smoothstep(1., 1.7, pale));
  tone = mix(tone, vec3(1., .93, .64), (flow*.5 + .2*day)*mix(.45, 1., smoothstep(.3, 1., pale))); tone = mix(tone, vec3(1., .68, .16), (1. - smoothstep(.0, .5, ahead))*.6);
  float a = mix(.66, .95, smoothstep(.0, .5, ahead)) - .24*(1. - flow)*smoothstep(.4, 1., pale);
  tone = min(vec3(1.), tone + uCharge*vec3(.04, .17, .04)); a = mix(a, 1., uCharge*.7);
  o = vec4(screen(tone), a); }`, { uT, uLook, uCharge }, { transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, side: THREE.DoubleSide });
const GLEAM = custom(VERTEX, /* glsl */`in vec3 vColor, vN, vAt; uniform float uT, uHow; uniform vec3 uLook; ${PUFFS}
void main() {
  vec3 at = mod(vAt, 64.); float rim = pow(1. - abs(dot(normalize(vN), uLook)), 1.6), n = puffs(vec2((at.x - at.z)*2.6, at.y*2.2 - uT*1.1));
  float a = uHow*(rim*.75 + .42*smoothstep(.45, .8, n)); if (a < .01) discard; o = vec4(screen(mix(vec3(1., .62, .10), vec3(1., .9, .5), n)), a); }`, { uT, uLook, uHow }, { transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
const mesh = (shape: THREE.BufferGeometry, paint: THREE.Material, order: number) => { const m = new THREE.Mesh(shape, paint); m.frustumCulled = false; m.renderOrder = order; return m; };
const outline = (shape: THREE.BufferGeometry) => mesh(shape, OUTLINE, 0);
/** What to add for a part of light. */
export const ofLight = (shape: THREE.BufferGeometry) => [mesh(shape, DEPTH, 3), mesh(shape, LIGHT, 3.1), outline(shape)];
/** What to add to a part that is still a man. gleams: not for his face. */
export const ofMan = (shape: THREE.BufferGeometry, gleams = true) => [mesh(shape, MARKS, 2), ...(gleams ? [mesh(shape, GLEAM, 2.65)] : []), outline(shape)];

const FAR = 176, SHAPE = 352, /** How much of the picture he can fill with a weapon in his hands, and how far from him the light goes at most, in tiles. */ WIDE = 8.6, MOST = 0.95, STEPS = Math.ceil(MOST / WIDE * FAR);
const QUAD = 'out vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const plain = (body: string) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: `precision highp float; in vec2 vAt; out vec4 o; uniform sampler2D uOf; ${body}`, uniforms: { uOf: { value: null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

/** The light that rises off everything in `around`. Make it once all parts are there and fused. */
export class Rising {
  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly uMiddle = { value: new THREE.Vector3() }; private readonly uFloor = uLow; private readonly uReach = { value: 0.5 }; private readonly uStrong = { value: 0 };
  private busy = false;
  /** hair: what counts too, though it isn't made by `ofLight` or `ofMan`. */
  constructor(around: THREE.Object3D, hair: readonly THREE.Object3D[]) {
    const outlines = [OUTLINE, paintForParts(OUTLINE)]; around.traverse(o => { if (o instanceof THREE.Mesh && o.layers.mask && outlines.includes(o.material)) o.layers.set(LAYER); });
    for (const h of hair) h.traverse(o => o.layers.enable(LAYER));
    const across = plain(`void main() { float best = 1.; for (int i = -${STEPS}; i <= ${STEPS}; i++) { float c = smoothstep(.12, .5, texture(uOf, vAt + vec2(float(i)/${FAR}., 0.)).a); if (c > .03) best = min(best, max(0., abs(float(i)) + .5 - c)/${STEPS}.); } o = vec4(best, 0., 0., 1.); }`);
    const upward = plain(`void main() { float best = 1.; for (int i = -${STEPS}; i <= ${STEPS}; i++) { float h = texture(uOf, vAt + vec2(0., float(i)/${FAR}.)).r, v = float(i)/${STEPS}.; if (h < .995) best = min(best, h*h + v*v); } o = vec4(sqrt(best), 0., 0., 1.); }`);
    const target = (size: number, depthBuffer = false) => new THREE.WebGLRenderTarget(size, size, { depthBuffer }), shape = target(SHAPE, true), half = target(FAR), far = target(FAR), page = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const sheet = new THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>(new THREE.PlaneGeometry(2, 2), across), sheets = [across, upward].map(p => new THREE.Mesh(sheet.geometry, p)); sheet.frustumCulled = false; page.add(sheet);
    const eye = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, WIDE / 2, -WIDE / 2, 0.1, 40); eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false; eye.layers.set(LAYER);
    const { uMiddle, uFloor, uReach, uStrong } = this, W = WIDE.toFixed(2), paint = custom(`out vec2 vAt; uniform vec3 uMiddle; uniform float uFloor; /* Its lower half comes toward you as far as it has to, so that the ground doesn't cut it off. */ void main() { vAt = uv; vec4 v = viewMatrix*vec4(uMiddle, 1.); v.xy += position.xy*${W}; gl_Position = projectionMatrix*v; float low = uFloor + .06 - uMiddle.y - viewMatrix[1][1]*position.y*${W}; v.z += position.y < 0. ? max(0., low/viewMatrix[1][2]) : -.3; vec4 near = projectionMatrix*v; gl_Position.z = near.z/near.w*gl_Position.w; }`, /* glsl */`in vec2 vAt; uniform sampler2D uOf; uniform float uT, uReach, uStrong; ${PUFFS}
float dist(vec2 at) { return texture(uOf, at).r*${MOST.toFixed(3)}; }
void main() {
  float R = uReach, d = dist(vAt); if (d > R) discard; vec2 p = (vAt - .5)*${W};
  // Tongues climb: each point asks what is below it, and the noise that says how far moves up.
  float n = puffs(vec2(p.x*3.4, p.y*1.8 - uT*1.5) + 90.)*.65 + puffs(vec2(p.x*6.6 + 5., p.y*3.2 - uT*2.4) + 90.)*.35, lift = R*.95*smoothstep(.28, .85, n);
  float low = dist(vAt - vec2(0., lift*.8/${W})) + lift*.18, k = clamp(.5 + (d - low)/.18, 0., 1.), e = max(0., mix(d, low, k) - .09*k*(1. - k));
  float core = exp(-d*d/.006), coat = 1. - smoothstep(.02, R*.42, e), haze = pow(1. - smoothstep(0., R*.92, e), 2.);
  float a = max(core*.72, coat*.62 + haze*.36)*(1. - smoothstep(R*.84, R*.98, d))*uStrong;
  if (a < .004) discard; o = vec4(screen(mix(vec3(1., .42, .02), vec3(1., .70, .18), core*.6 + coat*.4)), a); }`, { uOf: { value: null }, uMiddle, uFloor, uReach, uStrong, uT }, { transparent: true, depthWrite: false, stencilWrite: true, stencilWriteMask: 0, stencilRef: 0, stencilFuncMask: PERSON | MAN, stencilFunc: THREE.EqualStencilFunc });
    const m = this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 2), paint); m.frustumCulled = false; m.renderOrder = 2.6; around.add(m);
    const own: THREE.Object3D[] = []; around.traverse(o => { if (o instanceof THREE.Mesh && o.layers.test(eye.layers)) own.push(o); });
    drawsWithin(m, () => [{ things: own.filter(o => o.visible), scene: page, target: shape, whole: false }, { things: sheets, scene: page, target: half, whole: true }]);
    m.onBeforeRender = (renderer, _s, camera) => { if (this.busy) return; this.busy = true;
      uT.value = performance.now() / 1000 % 600; camera.getWorldDirection(uLook.value);
      eye.matrixWorld.copy(camera.matrixWorld).setPosition(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2).multiplyScalar(20).add(uMiddle.value)); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      const was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate, moves = around.matrixWorldAutoUpdate;
      renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; renderer.setClearColor(0, 0); around.matrixWorldAutoUpdate = false;
      heldOnly(true); renderer.setRenderTarget(shape); renderer.render(around as unknown as THREE.Scene, eye); heldOnly(false); around.matrixWorldAutoUpdate = moves;
      for (const [p, from, to] of [[across, shape, half], [upward, half, far]] as const) { sheet.material = p; p.uniforms.uOf!.value = from.texture; renderer.setRenderTarget(to); renderer.render(page, flat); }
      renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows; paint.uniforms.uOf!.value = far.texture; this.busy = false; };
  }
  /** strong: 0 for none, up to 1. reach: how far it goes, in tiles. middle: the middle of him and his weapon, in the world. floor: how high the ground is. */
  frame(strong: number, reach: number, middle: THREE.Vector3, floor: number) { this.uFloor.value = floor; this.mesh.visible = strong > 0.01; this.uStrong.value = strong; this.uReach.value = Math.min(MOST, reach); this.uMiddle.value.copy(middle); }
}

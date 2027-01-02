// The light around somebody, which hugs their whole body. For whoever has a stronger hit ready it is soft and rises off them like power. For whoever is protected it is a shell: a coat with a firm, clear edge close to the body, and nothing that rises.
// It is worked out from how far each point is from the body as it is seen now, so it is as smooth and as wide from every side. Copies of the body with their edges pushed out, as it was before, have steps and corners.
// docs/guide/effects.md says why it looks like this.
import * as THREE from 'three';
import { custom, PERSON } from './ink';
import { drawsWithin } from './shaders';

/** How large a part of the picture one of them can fill, and how far from the body it reaches at most, in tiles. */
const WIDE = 3.4, REACH = 0.62;
/** How high its middle is over their feet, in tiles. */
const MIDDLE = 0.95;
/** Points of the body's shape, and of the distances from it. The first has more, which keeps slanted edges smooth. */
const SHAPE = 256, FAR = 128;
const MOST = Math.ceil(REACH / WIDE * FAR);

const QUAD = 'out vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const plain = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: `precision highp float; in vec2 vAt; out vec4 o; uniform sampler2D uOf; ${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
/** How far the body is along the picture, and then all in all. 1 is out of reach. */
const across = plain(`void main() { float best = 1.; for (int i = -${MOST}; i <= ${MOST}; i++) { float c = texture(uOf, vAt + vec2(float(i)/${FAR}., 0.)).r; if (c > .03) best = min(best, max(0., abs(float(i)) + .5 - c)/${MOST}.); } o = vec4(best, 0., 0., 1.); }`, { uOf: { value: null } });
const upward = plain(`void main() { float best = 1.; for (int i = -${MOST}; i <= ${MOST}; i++) { float h = texture(uOf, vAt + vec2(0., float(i)/${FAR}.)).r, v = float(i)/${MOST}.; if (h < .995) best = min(best, h*h + v*v); } o = vec4(sqrt(best), 0., 0., 1.); }`, { uOf: { value: null } });
const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), across), page = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sheet.frustumCulled = false; page.add(sheet);
/** Both paints of `sheet` at once, for `drawsWithin`. */
const sheets = [across, upward].map(paint => new THREE.Mesh(sheet.geometry, paint));
const eye = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, WIDE / 2, -WIDE / 2, 0.1, 40); eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false;
const target = (size: number) => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false });
/** For everybody, one after the other. */
let halfway: THREE.WebGLRenderTarget | null = null, shape: THREE.WebGLRenderTarget | null = null;

/** How one looks now. shown: how much of it, up to 1. covers: how far down it has come, in tiles from the top. shell: 1 for the firm one and 0 for the soft one. */
export interface Glow { colors: readonly string[]; shown: number; covers: number; shell: number; /** How far it reaches, where 1 is as usual. */ size?: number }
type Shared = Record<'uFoot' | 'uCovers' | 'uGuard' | 'uGuards' | 'uShell' | 'uSize', THREE.IUniform>;
/** The body alone, in one color, as far down as the light has come. */
const covered = ({ uFoot, uCovers }: Shared) => {
  return custom('out float vUp; void main() { vec4 w = PLACE*vec4(position, 1.); vUp = w.y; gl_Position = projectionMatrix*viewMatrix*w; }',
    'in float vUp; uniform float uFoot, uCovers; void main() { if (vUp - uFoot < 1.5 - uCovers) discard; o = vec4(1.); }', { uFoot, uCovers }, { side: THREE.DoubleSide, depthTest: false, depthWrite: false });
};
/** Their own ink line, turned into the innermost part of the light. As ink it would stand between them and the light, and where it is thinner than a point it breaks into dots. */
const melted = ({ uFoot, uCovers, uGuard, uGuards, uShell }: Shared) => { // Lines inside the body, such as the eyes, stay ink: a little further out there is still body.
  return custom(`in vec3 aOut; uniform vec3 uMiddle; out float vUp; out vec2 vAt; void main() { mat4 place = PLACE; vec3 n = mat3(place)*aOut; vec4 w = place*vec4(position, 1.); w.xyz += n/max(length(n), 1e-4)*uLine*min(1., length(aOut)); vUp = w.y; vAt = (mat3(viewMatrix)*(w.xyz + n/max(length(n), 1e-4)*uLine*1.6 - uMiddle)).xy/${WIDE.toFixed(2)} + .5; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z -= .0003*gl_Position.w; }`,
    'in float vUp; in vec2 vAt; uniform sampler2D uOf; uniform vec3 uGuards[3]; uniform float uFoot, uCovers, uGuard, uShell; void main() { float over = vUp - uFoot - 1.5 + uCovers; if (over < 0.) discard; o = vec4(screen(mix(uGuards[1], uGuards[2], .5*(1. - uShell))), mix(.88, .7, uShell)*min(1., uGuard*1.15)*smoothstep(0., .1, over)*smoothstep(.0, .02, texture(uOf, vAt).r)); }',
    { uOf: { value: null }, uMiddle: { value: new THREE.Vector3() }, uFoot, uCovers, uGuard, uGuards, uShell }, { side: THREE.BackSide, transparent: true, depthWrite: false });
};
/** Over everything that isn't a person. It lies a little nearer than they do, so that the ground doesn't cut off its lower edge. */
const light = ({ uGuard, uGuards, uShell, uSize }: Shared) => {
  return custom(`out vec2 vAt; uniform vec3 uMiddle; void main() { vAt = uv; vec4 v = viewMatrix*vec4(uMiddle, 1.); v.xy += position.xy*${WIDE.toFixed(2)}; v.z += .8; gl_Position = projectionMatrix*v; }`,
    /* glsl */`in vec2 vAt; uniform sampler2D uOf; uniform vec3 uGuards[3]; uniform float uGuard, uTime, uSeed, uShell, uSize;
float cut(vec2 p) { p = fract(p*vec2(.1031, .1137)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*7.); }
float puffs(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(cut(i), cut(i + vec2(1,0)), f.x), mix(cut(i + vec2(0,1)), cut(i + vec2(1,1)), f.x), f.y); }
float far(vec2 at) { return texture(uOf, at).r*${REACH.toFixed(2)}; }
void main() {
  float d = far(vAt); vec2 p = (vAt - .5)*${WIDE.toFixed(2)} + uSeed*7.;
  // Tongues of it climb: each point asks what is below it, and the noise that says how far moves up.
  float n = puffs(vec2(p.x*4.2, p.y*2.2 - uTime*1.5))*.65 + puffs(vec2(p.x*8. + 5., p.y*4. - uTime*2.4))*.35;
  float lift = .42*smoothstep(.3, .85, n), low = far(vAt - vec2(0., lift*.8/${WIDE.toFixed(2)})) + lift*.2, k = clamp(.5 + (d - low)/.16, 0., 1.), e = max(0., mix(d, low, k) - .08*k*(1. - k));
  e /= uSize; float core = exp(-d*d/.0042), coat = 1. - smoothstep(.02, .2, e), haze = pow(1. - smoothstep(0., ${(REACH - 0.06).toFixed(2)}, e), 2.);
  float a = max(core*.92, coat*.62 + haze*(.3 + .35*max(0., uSize - 1.)))*(1. - smoothstep(${(REACH - 0.1).toFixed(2)}, ${(REACH - 0.01).toFixed(2)}, d))*min(1., uGuard*1.15);
  vec3 tone = mix(uGuards[1], uGuards[2], core*.6 + coat*.15);
  if (uShell > .5) {
    // The shell: a thin pane of light, and around it its edge, which is the brightest of all. A gleam goes slowly around it, as on glass.
    float line = 1. - smoothstep(.008, .026, abs(d - .085)), pane = 1. - smoothstep(.08, .1, d), past = pow(1. - smoothstep(.085, .34, d), 1.6)*step(.085, d);
    vec2 to = normalize(p - uSeed*7. + .0001); float gleam = min(1., pow(max(0., dot(to, vec2(cos(uTime*.9), sin(uTime*.9)))), 6.) + .7*pow(max(0., dot(to, vec2(-.6, .8))), 8.));
    a = max(max(line*(.8 + .2*gleam), pane*.62), past*.5)*min(1., uGuard*1.15); tone = mix(uGuards[1], uGuards[2], line*(.35 + .65*gleam));
  }
  if (a < .004) discard;
  o = vec4(screen(tone), a); }`,
    { uOf: { value: null }, uMiddle: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSeed: { value: 0 }, uGuard, uGuards, uShell, uSize },
    { transparent: true, depthWrite: false, stencilWrite: true, stencilWriteMask: 0, stencilRef: 0, stencilFuncMask: PERSON, stencilFunc: THREE.EqualStencilFunc });
};

const SQUARE = new THREE.PlaneGeometry(1, 1);
/** One for each person. Add `mesh` to the scene, not to the figure: it always faces the camera. */
export class Aura {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  /** The paint for whatever counts as their body. Hand those meshes to `around`. */
  readonly paint: THREE.ShaderMaterial;
  /** The paint for a copy of those meshes on the figure itself, where they have an ink line. Hand those to `edge`. */
  readonly line: THREE.ShaderMaterial;
  private readonly body = new THREE.Scene(); private readonly edges: THREE.Mesh[] = []; private readonly follows: { mesh: THREE.Mesh; joint: THREE.Object3D | null }[] = [];
  private far: THREE.WebGLRenderTarget | null = null; private readonly own: Shared;
  /** of: the `inkBody` of the same person, which it follows. */
  constructor(of: THREE.ShaderMaterial, seed: number) {
    this.own = { uFoot: of.uniforms.uFoot!, uCovers: { value: 0 }, uGuard: { value: 0 }, uGuards: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] }, uShell: { value: 0 }, uSize: { value: 1 } };
    this.paint = covered(this.own); this.mesh = new THREE.Mesh(SQUARE, light(this.own)); this.line = melted(this.own); this.line.uniforms.uMiddle = this.mesh.material.uniforms.uMiddle!; this.line.uniforms.uOf = this.mesh.material.uniforms.uOf!; this.body.matrixWorldAutoUpdate = false;
    this.mesh.material.uniforms.uSeed!.value = seed % 17; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2.6;
    this.mesh.onBeforeRender = (renderer, _, camera) => this.look(renderer, camera as THREE.OrthographicCamera);
    drawsWithin(this.mesh, () => { shape ??= target(SHAPE); return [{ things: this.body.children, scene: this.body, target: shape, whole: true }, { things: sheets, scene: page, target: shape, whole: true }]; });
  }
  /** joint: what the mesh moves with, unless its paint knows by itself. */
  around(mesh: THREE.Mesh, joint: THREE.Object3D | null) { mesh.frustumCulled = mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; this.body.add(mesh); this.follows.push({ mesh, joint }); }
  edge(mesh: THREE.Mesh) { mesh.renderOrder = 2.7; mesh.visible = this.mesh.visible; this.edges.push(mesh); return mesh; }
  /** glow: null for none. */
  frame(glow: Glow | null, at: THREE.Vector3, seconds: number) {
    const shows = !!glow; this.mesh.visible = shows; if (glow) { const { uGuard, uCovers, uShell, uGuards, uSize } = this.own; uSize.value = glow.size ?? 1; uGuard.value = glow.shown; uCovers.value = glow.covers; uShell.value = glow.shell; (uGuards.value as THREE.Color[]).forEach((c, i) => c.set(glow.colors[i]!)); }
    for (const mesh of this.edges) mesh.visible = shows; if (!shows) return;
    const u = this.mesh.material.uniforms; (u.uMiddle!.value as THREE.Vector3).copy(at).y += MIDDLE; u.uTime!.value = seconds % 1000;
  }
  private look(renderer: THREE.WebGLRenderer, camera: THREE.OrthographicCamera) {
    const u = this.mesh.material.uniforms; shape ??= target(SHAPE); halfway ??= target(FAR); this.far ??= target(FAR);
    for (const { mesh, joint } of this.follows) if (joint) { mesh.matrixWorld.copy(joint.matrixWorld); mesh.visible = joint.visible; }
    // The same direction as the camera, from a little way off.
    eye.matrixWorld.copy(camera.matrixWorld).setPosition(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2).multiplyScalar(20).add(u.uMiddle!.value as THREE.Vector3)); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    const was = renderer.getRenderTarget(), color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; renderer.setClearColor(0, 0);
    renderer.setRenderTarget(shape); renderer.render(this.body, eye);
    for (const [paint, from, to] of [[across, shape, halfway], [upward, halfway, this.far]] as const) { sheet.material = paint; paint.uniforms.uOf!.value = from.texture; renderer.setRenderTarget(to); renderer.render(page, flat); }
    renderer.setRenderTarget(was); renderer.setClearColor(color, alpha); renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows;
    u.uOf!.value = this.far.texture;
  }
  dispose() { this.far?.dispose(); this.paint.dispose(); this.line.dispose(); this.mesh.material.dispose(); }
}


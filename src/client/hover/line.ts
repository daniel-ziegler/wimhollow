// The outline around whatever the mouse points at. It is drawn over the finished picture, so it shows through whatever stands in front:
// first the target alone as a mask, then how far each point is from it, then a line of any shape at a given distance.
import * as THREE from 'three';
import { INK_VALUES, type Batch } from '../view/ink';
import { LOOKS, type Look, type Side } from './kinds';

/** What to draw it around: a thing by its number, a figure, or a few soft shapes with paint of their own, such as Wim's flame. */
export type Shape = { thing: number } | { figure: THREE.Object3D } | { soft: readonly THREE.Mesh[] };
export interface Lined { key: string; shape: Shape; side: Side; /** Out of reach, so it is fainter. */ far: boolean; /** When it was picked, and when a spell was last sent at it, by the page's clock. */ since: number; sent: number; /** From 1 to 0 while it goes. */ stays: number }

/** The furthest that anything is drawn from the target, in points of the screen. */
const REACH = 17;
/** The largest box around a target, in points of the graphics chip. */
const MOST = 1400;

const MASK_VERTEX = /* glsl */`precision highp float; in vec3 aOut; uniform float uLine;
void main() { vec2 n = (mat3(viewMatrix)*(mat3(modelMatrix)*aOut)).xy; vec4 v = viewMatrix*(modelMatrix*vec4(position, 1.)); v.xy += n/max(length(n), 1e-4)*uLine*step(.1, dot(aOut, aOut)); gl_Position = projectionMatrix*v; }`;
const QUAD = 'out vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** How far the nearest covered point is, along one direction. Half covered points count as half a step, which keeps slanted edges smooth. */
const ACROSS = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uMost, uSoft;
void main() { float best = uMost;
  for (float i = -uMost; i <= uMost; i++) { vec4 t = texture(uFrom, vAt + uStep*i); float c = mix(smoothstep(.02, .9, t.a), smoothstep(.45, .75, max(t.r, max(t.g, t.b))), uSoft); if (c > .04) best = min(best, max(0., abs(i) + .5 - c)); }
  o = vec4(best/uMost, 0., 0., 1.); }`;
const LINE = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; uniform sampler2D uFrom; uniform vec2 uStep, uSize, uHalf, uMiddle; uniform float uMost, uPx, uTime, uCome, uGo, uSent, uFar, uDark; uniform int uSide, uLook; uniform vec3 uC, uPale, uDeep;
const vec3 INK = vec3(.114, .094, .188), CREAM = vec3(1., .965, .86);
float band(float d, float a, float b) { float w = .6; return smoothstep(a - w, a + w, d)*(1. - smoothstep(b - w, b + w, d)); }
void main() {
  float best = 1e6;
  for (float i = -uMost; i <= uMost; i++) { float h = texture(uFrom, vAt + uStep*i).r*uMost; if (h < uMost - .01) best = min(best, h*h + i*i); }
  float d = sqrt(best)/uPx;
  if (d > ${REACH.toFixed(1)} || d < .05) discard;
  float edge0 = smoothstep(.05, .75, d);
  vec2 p = (vAt*uSize - uMiddle)/uPx; float around = max(18., (uHalf.x + uHalf.y)*3.14159*.5), turn = atan(p.y/uHalf.y, p.x/uHalf.x)/6.28318 + .5;
  // It closes in as it comes, and opens again when a spell goes out.
  float come = 1. - pow(1. - uCome, 3.), wave = uSent < 1. ? sin(uSent*3.14159)*(1. - uSent) : 0.;
  d -= (1. - come)*7. + wave*(uLook == 4 ? 2.5 : 5.);
  // Enemies have thorns that lean, friends round leaves, things on the ground stitches.
  float many = floor(around/(uSide == 0 ? 15. : 13.)), k = fract(turn*many + uTime*(uSide == 0 ? .10 : .05)*many/18.), more = 0., stitch = 1.;
  if (uSide == 0) more = pow(k < .72 ? k/.72 : (1. - k)/.28, 1.7);
  if (uSide == 1) more = pow(abs(sin(k*3.14159)), .8);
  if (uSide == 3) { float n = max(6., floor(around/11.)), s = fract(turn*n + uTime*.22); stitch = smoothstep(.0, .09, s)*(1. - smoothstep(.62, .71, s)); }
  vec3 c = uC; float a = 0.;
  if (uLook == 0) { // a fine line that glows
    float l = band(d, .9, 2.5 + more*(uSide == 0 ? 6. : 2.1))*mix(1., stitch, .999), g = exp(-max(d - 1.5, 0.)/(3.6 + more*1.5))*.62*(1. - .3*uDark)*step(0., d);
    c = mix(uC, uPale, l*(uSide == 0 ? .35 : .6)); a = max(l, g*(1. - smoothstep(11., 16., d)));
  } else if (uLook == 1) { // a sticker: paper, cut out around it, with a colored edge
    float paper = uSide == 3 ? 4.6 : 2.6, edge = paper + (uSide == 3 ? 0. : 2.2 + more*(uSide == 0 ? 5.6 : 2.4));
    float inkIn = band(d, edge - .1, edge + 1.35), color = band(d, paper, edge), cut = band(d, .15, paper);
    c = cut*CREAM + color*uC*(1. - cut); a = max(cut, color); c = a > 0. ? c/max(cut + color*(1. - cut), 1e-3) : c;
    if (uSide == 3) c = mix(c, uDeep, band(d, 1.9, 3.2)*stitch);
    c = mix(c, INK, inkIn); a = max(a, inkIn);
  } else if (uLook == 2) { // hardly more than a hair, because the ring on the ground says the rest
    float l = band(d, .7, 2.1), g = band(d, .1, 3.1)*.4; c = mix(INK, uPale, l); a = max(l, g);
  } else if (uLook == 4) { // the same fine line for everyone, in a soft light
    float l = band(d, .7, 2.1), g = band(d, .1, 2.9)*.3, light = exp(-max(d - 2., 0.)/3.8)*.5*(1. - .3*uDark)*step(0., d)*(1. - smoothstep(9., 14., d));
    c = mix(mix(uC, INK, g*(1. - l)), uPale, l); a = max(l*.95, max(g, light));
  } else { // embroidered
    float n = max(8., floor(around/9.)), s = fract(turn*n), thread = uSide == 3 ? stitch : smoothstep(0., .1, s)*(1. - smoothstep(.74, .84, s));
    float cloth = band(d, .4, 5.4 + more*(uSide == 0 ? 6. : 2.6)), l = band(d, 1.7, 3.9)*thread, tip = uSide == 0 ? band(d, 5., 4.4 + more*5.) : uSide == 1 ? band(d, 4.9, 4.2 + more*2.4) : 0.;
    c = mix(INK, uC, max(l, tip)); a = max(cloth*.8, max(l, tip));
  }
  a *= edge0*come*uGo*mix(1., .5, uFar);
  c = mix(c, vec3(1.), wave*.5);
  if (a < .004) discard;
  o = vec4(c, a);
}`;

const quad = new THREE.PlaneGeometry(2, 2), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const paint = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false, transparent: true, blending });
const target = () => new THREE.WebGLRenderTarget(64, 64, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });

export class Lines {
  look: Look = 'sticker';
  /** What to draw around now. */
  all: Lined[] = [];
  private readonly mask = target(); private readonly half = target();
  private readonly solid = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: MASK_VERTEX, fragmentShader: 'precision highp float; out vec4 o; void main() { o = vec4(1.); }', uniforms: { ...INK_VALUES }, side: THREE.DoubleSide, depthTest: false, depthWrite: false });
  private readonly across = paint(ACROSS, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uMost: { value: 1 }, uSoft: { value: 0 } });
  private readonly line = paint(LINE, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() }, uHalf: { value: new THREE.Vector2() }, uMiddle: { value: new THREE.Vector2() }, uMost: { value: 1 }, uPx: { value: 1 }, uTime: { value: 0 }, uCome: { value: 0 }, uGo: { value: 1 }, uSent: { value: 1 }, uFar: { value: 0 }, uDark: INK_VALUES.uDark ?? { value: 0 }, uSide: { value: 0 }, uLook: { value: 0 }, uC: { value: new THREE.Color() }, uPale: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() } }, THREE.NormalBlending);
  private readonly parts = new THREE.Scene(); private readonly pool: THREE.Mesh[] = [];
  private readonly page = new THREE.Scene(); private readonly sheet = new THREE.Mesh(quad, this.across);
  private readonly eye = new THREE.OrthographicCamera();
  private readonly found = new Map<number, { shape: THREE.BufferGeometry; place: THREE.Matrix4 }[]>();

  constructor() { this.parts.matrixWorldAutoUpdate = false; this.sheet.frustumCulled = false; this.page.add(this.sheet); this.eye.matrixWorldAutoUpdate = this.eye.matrixAutoUpdate = false; }

  /** Call at the start of each picture. */
  begin() { this.found.clear(); }
  see(batch: Batch) {
    for (const { shape } of this.all) {
      if (!('thing' in shape)) continue;
      const place = batch.placeOf(shape.thing);
      if (place) this.found.set(shape.thing, [...(this.found.get(shape.thing) ?? []), { shape: batch.shape, place: place.clone() }]);
    }
  }
  /** What shape a thing has, once it was drawn while it was picked. */
  shapeOf(thing: number) { return this.found.get(thing) ?? null; }

  private put(shape: Shape): THREE.Mesh[] {
    const used: THREE.Mesh[] = [];
    const add = (geometry: THREE.BufferGeometry, place: THREE.Matrix4, own: THREE.Material | null = null) => {
      let mesh = this.pool[used.length];
      if (!mesh) { mesh = this.pool[used.length] = new THREE.Mesh(); mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = mesh.frustumCulled = false; this.parts.add(mesh); }
      mesh.geometry = geometry; mesh.material = own ?? this.solid; mesh.matrixWorld.copy(place); used.push(mesh);
    };
    if ('thing' in shape) for (const p of this.found.get(shape.thing) ?? []) add(p.shape, p.place);
    else if ('soft' in shape) for (const m of shape.soft) add(m.geometry, m.matrixWorld, m.material as THREE.Material);
    else shape.figure.traverseVisible(o => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o.material.side === THREE.BackSide && !o.geometry.hasAttribute('aPart')) add(o.geometry, o.matrixWorld); });
    this.pool.forEach((mesh, i) => { mesh.visible = i < used.length; });
    return used;
  }

  draw(renderer: THREE.WebGLRenderer, camera: THREE.OrthographicCamera, width: number, height: number, now: number) {
    if (!this.all.length) return;
    const px = renderer.getPixelRatio(), { shadowMap, info } = renderer, shadows = shadowMap.autoUpdate, clear = renderer.autoClear, color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    shadowMap.autoUpdate = info.autoReset = false; renderer.setClearColor(0x000000, 0);
    for (const one of this.all) this.around(renderer, camera, width * px, height * px, px, now, one);
    renderer.setRenderTarget(null); renderer.setViewport(0, 0, width, height); renderer.setScissorTest(false); renderer.setClearColor(color, alpha);
    shadowMap.autoUpdate = shadows; renderer.autoClear = clear; info.autoReset = true;
  }

  private around(renderer: THREE.WebGLRenderer, camera: THREE.OrthographicCamera, wide: number, tall: number, px: number, now: number, one: Lined) {
    const used = this.put(one.shape);
    if (!used.length) return;
    // The box on the screen that all its parts are in.
    const at = new THREE.Vector3(), perTile = tall / (camera.top - camera.bottom); let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
    for (const { geometry, matrixWorld } of used) {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      for (let i = 0; i < 8; i++) {
        at.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(matrixWorld).project(camera);
        const x = (at.x + 1) / 2 * wide, y = (1 - at.y) / 2 * tall; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
      }
    }
    if (!Number.isFinite(l + r + t + b) || perTile <= 0) return;
    const room = Math.ceil((REACH + 3) * px), left = Math.floor(l) - room, top = Math.floor(t) - room, w = Math.min(MOST, Math.ceil(r - l) + 2 * room), h = Math.min(MOST, Math.ceil(b - t) + 2 * room);
    if (left > wide || top > tall || left + w < 0 || top + h < 0) return;
    for (const buffer of [this.mask, this.half]) if (buffer.width < w || buffer.height < h) buffer.setSize(Math.max(buffer.width, Math.ceil(w / 64) * 64), Math.max(buffer.height, Math.ceil(h / 64) * 64));
    const full = { x: this.mask.width, y: this.mask.height };
    this.eye.copy(camera, false); this.eye.matrixWorld.copy(camera.matrixWorld); this.eye.matrixWorldInverse.copy(camera.matrixWorldInverse);
    this.eye.setViewOffset(wide, tall, left, top, full.x, full.y);
    renderer.autoClear = true; renderer.setRenderTarget(this.mask); renderer.render(this.parts, this.eye);
    const most = Math.ceil(REACH * px), step = (u: Record<string, THREE.IUniform>, x: number, y: number) => { (u.uStep!.value as THREE.Vector2).set(x, y); u.uMost!.value = most; };
    this.sheet.material = this.across; step(this.across.uniforms, 1 / full.x, 0); this.across.uniforms.uFrom!.value = this.mask.texture; this.across.uniforms.uSoft!.value = Number('soft' in one.shape);
    renderer.setRenderTarget(this.half); renderer.render(this.page, flat);
    const u = this.line.uniforms, { side, far, since, sent, stays } = one, { color, pale, deep } = { ...LOOKS.sides[side], ...(this.look === 'calm' ? LOOKS.calm[side] : null) };
    step(u, 0, 1 / full.y); u.uFrom!.value = this.half.texture; u.uSize!.value.set(full.x, full.y); u.uPx!.value = px;
    u.uHalf!.value.set(Math.max(6, (r - l) / 2 / px), Math.max(6, (b - t) / 2 / px));
    u.uTime!.value = now / 1000 % 1000; u.uCome!.value = Math.min(1, (now - since) / 170); u.uGo!.value = stays; u.uSent!.value = Math.min(1, (now - sent) / 340); u.uFar!.value += (Number(far) - u.uFar!.value) * 0.2;
    u.uSide!.value = LOOKS.order.indexOf(side); u.uLook!.value = LOOKS.looks.indexOf(this.look);
    // Written as the screen shows them, like the ink.
    for (const [name, hex] of [['uC', color], ['uPale', pale], ['uDeep', deep]] as const) (u[name]!.value as THREE.Color).setHex(hex, THREE.LinearSRGBColorSpace);
    // The middle of the pattern is the middle of the target, not of the sheet, which may be larger.
    this.sheet.material = this.line; this.middle.set((l + r) / 2 - left, full.y - ((t + b) / 2 - top)); u.uMiddle!.value = this.middle;
    renderer.autoClear = false; renderer.setRenderTarget(null);
    renderer.setViewport(left / px, (tall - top - full.y) / px, full.x / px, full.y / px); renderer.render(this.page, flat);
  }
  private readonly middle = new THREE.Vector2();
}

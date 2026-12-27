// The outline around whatever the mouse points at. It is drawn over the finished picture, so it shows through whatever stands in front:
// first the target alone as a mask, then how far each point is from it, then a line at a given distance.
import * as THREE from 'three';
import { linesOf, type Bend } from '../view/fused';
import { INK_VALUES, type Batch } from '../view/ink';
import type { Shaders } from '../view/shaders';
import type { Side } from './info';

/** What to draw it around: a thing by its number, a figure, or a few soft shapes with paint of their own, such as Wim's flame. */
export type Shape = { thing: number } | { figure: THREE.Object3D } | { soft: readonly THREE.Mesh[] };
export interface Lined { shape: Shape; side: Side; /** When it was picked, by the page's clock. */ since: number; /** From 1 to 0 while it goes. */ stays: number }

/** The same soft light for everyone, with only a hint of color for what it is. */
const COLORS = { foe: { light: 0xee9a80, line: 0xffe9dc }, friend: { light: 0x9adfc2, line: 0xeefff2 }, folk: { light: 0xf6cd72, line: 0xfff6d6 }, item: { light: 0xfbe6ac, line: 0xfffaea } } as const satisfies Record<Side, { light: number; line: number }>;

/** The furthest that anything is drawn from the target, in points of the screen. */
const REACH = 14;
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
const LINE = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uMost, uPx, uCome, uGo, uDark; uniform vec3 uLight, uPale;
const vec3 INK = vec3(.114, .094, .188);
float band(float d, float a, float b) { float w = .6; return smoothstep(a - w, a + w, d)*(1. - smoothstep(b - w, b + w, d)); }
void main() {
  float best = 1e6;
  for (float i = -uMost; i <= uMost; i++) { float h = texture(uFrom, vAt + uStep*i).r*uMost; if (h < uMost - .01) best = min(best, h*h + i*i); }
  float d = sqrt(best)/uPx;
  if (d > ${REACH.toFixed(1)} || d < .05) discard;
  // It closes in as it comes.
  float edge = smoothstep(.05, .75, d), come = 1. - pow(1. - uCome, 3.);
  d -= (1. - come)*7.;
  float line = band(d, .7, 2.1), under = band(d, .1, 2.9)*.3, light = exp(-max(d - 2., 0.)/3.8)*.5*(1. - .3*uDark)*step(0., d)*(1. - smoothstep(9., 14., d));
  float a = max(line*.95, max(under, light))*edge*come*uGo;
  if (a < .004) discard;
  o = vec4(mix(mix(uLight, INK, under*(1. - line)), uPale, line), a);
}`;

const quad = new THREE.PlaneGeometry(2, 2), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const paint = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false, transparent: true, blending });
const target = () => new THREE.WebGLRenderTarget(64, 64, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });

/** Covers a part of the target in the mask. */
const covers = () => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: MASK_VERTEX, fragmentShader: 'precision highp float; out vec4 o; void main() { o = vec4(1.); }', uniforms: { ...INK_VALUES }, side: THREE.DoubleSide, depthTest: false, depthWrite: false });

export class Lines {
  /** What to draw around now. */
  all: Lined[] = [];
  private readonly mask = target(); private readonly half = target();
  private readonly solid = covers(); private readonly bent = new Map<Bend, THREE.ShaderMaterial>();
  private readonly across = paint(ACROSS, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uMost: { value: 1 }, uSoft: { value: 0 } });
  private readonly line = paint(LINE, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uMost: { value: 1 }, uPx: { value: 1 }, uCome: { value: 0 }, uGo: { value: 1 }, uDark: INK_VALUES.uDark ?? { value: 0 }, uLight: { value: new THREE.Color() }, uPale: { value: new THREE.Color() } }, THREE.NormalBlending);
  private readonly parts = new THREE.Scene(); private readonly pool: THREE.Mesh[] = [];
  private readonly page = new THREE.Scene(); private readonly sheet = new THREE.Mesh(quad, this.across);
  private readonly eye = new THREE.OrthographicCamera();
  private readonly found = new Map<number, { shape: THREE.BufferGeometry; place: THREE.Matrix4 }[]>();

  constructor(private readonly shaders: Shaders) { this.parts.matrixWorldAutoUpdate = false; this.sheet.frustumCulled = false; this.page.add(this.sheet); this.eye.matrixWorldAutoUpdate = this.eye.matrixAutoUpdate = false; }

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

  /** Draws a line once around nothing much, while something covers the picture, so that the first real one has all its paints ready. */
  warm(renderer: THREE.WebGLRenderer, camera: THREE.OrthographicCamera) {
    const { all } = this, speck = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), this.solid), size = renderer.getSize(new THREE.Vector2());
    speck.position.set(0, 0, -10); speck.position.applyMatrix4(camera.matrixWorld); speck.updateMatrixWorld();
    this.all = [{ shape: { soft: [speck] }, side: 'item', since: 0, stays: 0.01 }];
    this.draw(renderer, camera, size.x, size.y, 1e4);
    this.all = all; speck.geometry.dispose();
  }

  private put(shape: Shape): THREE.Mesh[] {
    const used: THREE.Mesh[] = [];
    const add = (geometry: THREE.BufferGeometry, place: THREE.Matrix4, own: THREE.Material | null = null) => {
      let mesh = this.pool[used.length];
      if (!mesh) { mesh = this.pool[used.length] = new THREE.Mesh(); mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = mesh.frustumCulled = false; this.parts.add(mesh); }
      mesh.geometry = geometry; mesh.material = own ?? this.solid; mesh.matrixWorld.copy(place); used.push(mesh);
    };
    if ('thing' in shape) for (const p of this.found.get(shape.thing) ?? []) add(p.shape, p.place);
    else if ('soft' in shape) for (const m of shape.soft) add(m.geometry, m.matrixWorld, m.material as THREE.Material);
    else linesOf(shape.figure, (part, place, bend) => {
      if (bend && !this.bent.has(bend)) this.bent.set(bend, bend(covers()));
      add(part, place, bend && this.bent.get(bend));
    });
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
    if (!used.length || this.shaders.missing('line', used, this.eye, this.parts, this.mask).size) return;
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
    const u = this.line.uniforms, { side, since, stays } = one, { light, line } = COLORS[side];
    step(u, 0, 1 / full.y); u.uFrom!.value = this.half.texture; u.uPx!.value = px; u.uCome!.value = Math.min(1, (now - since) / 170); u.uGo!.value = stays;
    // Written as the screen shows them, like the ink.
    (u.uLight!.value as THREE.Color).setHex(light, THREE.LinearSRGBColorSpace); (u.uPale!.value as THREE.Color).setHex(line, THREE.LinearSRGBColorSpace);
    this.sheet.material = this.line;
    renderer.autoClear = false; renderer.setRenderTarget(null);
    renderer.setViewport(left / px, (tall - top - full.y) / px, full.x / px, full.y / px); renderer.render(this.page, flat);
  }
}

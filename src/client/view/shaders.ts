// Keeps a new effect from stopping the picture. Before the graphics chip can draw with a new kind of paint, the browser builds a program for it, a shader.
// On Windows that can take more than a second, and the chip's own driver may take as long again the first time something is drawn with it, which no code sees.
// Whatever is drawn into a picture of its own, such as the backdrop, needs other programs than the same thing on the page (`can`).
// So as much as possible is built and drawn once behind the loading screen (`rehearse`), what comes later is left out of the picture until it is ready (`wait`), and nothing built is thrown away.
import * as THREE from 'three';
import { INK_VALUES } from './ink';
import { pieceMs } from '../calm';

interface Program { usedTimes: number; isReady(): boolean; /** The first time, this asks the graphics chip for everything that the program knows, and waits for the answer. */ getUniforms(): unknown }
type Drawn = THREE.Object3D & { material: THREE.Material; geometry: THREE.BufferGeometry };
const drawn = (o: THREE.Object3D): o is Drawn => ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints || (o as THREE.Line).isLine) && !Array.isArray((o as THREE.Mesh).material);
/** After this long something shows even if the browser never says that it is ready, in milliseconds. */
const PATIENCE = 4000;
/** How many are drawn for the first time before the loading screen moves again. */
const AT_ONCE = 6;

/** What something draws into a picture of its own right before it is drawn itself. That takes programs too, which `wait` and `rehearse` can't see by themselves, so whoever does it says so with `drawsWithin`. */
export interface Within { things: readonly THREE.Object3D[]; scene: THREE.Scene; /** Any picture will do: what counts is that it isn't the page. */ target: THREE.WebGLRenderTarget; /** Without all of these the whole thing makes no sense. Otherwise only those that aren't ready stay out. */ whole: boolean }
const within = new WeakMap<THREE.Object3D, () => readonly Within[]>();
export function drawsWithin(o: THREE.Object3D, what: () => readonly Within[]) { within.set(o, what); }

export class Shaders {
  /** Paints whose programs are known to be there. */
  private ready = new WeakSet<THREE.Material>();
  private readonly waiting = new Map<THREE.Material, number>();
  private readonly hidden: { o: THREE.Object3D; mask: number }[] = [];
  private seen = new WeakSet<Program>();
  /** The same for what is drawn into pictures of their own, by the name of the place. */
  private readonly elsewhere = new Map<string, { ready: WeakSet<THREE.Material>; waiting: Map<THREE.Material, number> }>();
  /** For whoever measures: how many programs were first drawn in play, and how many things were left out of the last picture. */
  firsts = 0; late = 0;
  /** The last paints that were new in play, newest last: when, and the names of their own values, which tell whose they are. For the report of a lost picture. */
  readonly lately: { at: number; paint: string }[] = [];

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    // Three.js throws a program away together with the last paint that uses it, and the next effect of that kind would have to wait for it again. So that last paint stays.
    const { dispose } = THREE.Material.prototype, last = (paint: THREE.Material) => this.programs(paint).some(p => p.usedTimes === 1);
    THREE.Material.prototype.dispose = function (this: THREE.Material) { if (!last(this)) dispose.call(this); };
  }
  /** The graphics chip lost everything. */
  renew() { this.ready = new WeakSet(); this.seen = new WeakSet(); this.waiting.clear(); this.elsewhere.clear(); }

  /** Some paints have more than one, such as for the back and the front. */
  private programs(paint: THREE.Material): Program[] {
    const { properties } = this.renderer;
    return properties.has(paint) ? [...((properties.get(paint) as { programs?: Map<string, Program> }).programs?.values() ?? [])] : [];
  }

  /** Has the browser build whatever these need, beside the game. scene: where they will be drawn, for its lights. target: the picture they are drawn into, or null for the page. */
  private build(things: readonly THREE.Object3D[], camera: THREE.Camera, scene: THREE.Scene, target: THREE.WebGLRenderTarget | null) {
    const { renderer } = this, was = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.compile({ traverse: (each: (o: THREE.Object3D) => void) => things.forEach(each), traverseVisible: () => {} } as unknown as THREE.Object3D, camera, scene);
    renderer.setRenderTarget(was);
  }
  /** Which of these can't be drawn there yet without a wait. The browser builds what they need meanwhile, so ask again with the next picture. */
  missing(place: string, things: Iterable<THREE.Object3D>, camera: THREE.Camera, scene: THREE.Scene, target: THREE.WebGLRenderTarget | null, now = performance.now()): ReadonlySet<THREE.Object3D> {
    let known = this.elsewhere.get(place);
    if (!known) this.elsewhere.set(place, known = { ready: new WeakSet(), waiting: new Map() });
    const { ready, waiting } = known, late = new Set<THREE.Object3D>(), fresh: Drawn[] = [];
    for (const o of things) if (drawn(o) && !ready.has(o.material)) { late.add(o); if (!waiting.has(o.material)) { waiting.set(o.material, now); fresh.push(o); } }
    if (fresh.length) this.build(fresh, camera, scene, target);
    for (const o of late) {
      const { material } = o as Drawn;
      if (ready.has(material) || this.programs(material).every(p => p.isReady()) || now - (waiting.get(material) ?? 0) > PATIENCE) { late.delete(o); if (!ready.has(material)) { ready.add(material); waiting.delete(material); this.count(material); } }
    }
    return late;
  }
  private count(material: THREE.Material) {
    for (const p of this.programs(material)) if (!this.seen.has(p)) {
      this.seen.add(p); this.firsts++;
      const { uniforms } = material as THREE.ShaderMaterial, own = uniforms ? Object.keys(uniforms).filter(name => !(name in INK_VALUES)).slice(0, 5).join('+') : '';
      this.lately.push({ at: performance.now(), paint: own || material.name || material.type });
      if (this.lately.length > 6) this.lately.shift();
    }
  }
  /** Done once all of these can be drawn there. */
  async whenReady(place: string, things: readonly THREE.Object3D[], camera: THREE.Camera, scene: THREE.Scene, target: THREE.WebGLRenderTarget | null) {
    while (this.missing(place, things, camera, scene, target).size) await new Promise(done => setTimeout(done, 10));
  }

  /** Call before the scene is drawn. Whatever has a paint whose program isn't there yet stays out of this picture, and the browser builds it beside the game. Call `show` afterwards. */
  wait(scene: THREE.Scene, camera: THREE.Camera, now: number, /** Everything in it that shows, as `cullBatches` found it. */ shows: readonly THREE.Object3D[]) {
    const fresh: Drawn[] = [], late: Drawn[] = [];
    for (const o of shows) {
      const inside = within.get(o);
      if (inside) for (const { things, scene: inner, target, whole } of inside()) for (const missing of this.missing('within', things, camera, inner, target, now)) this.hide(whole ? o : missing);
      if (!drawn(o) || !o.material.visible || this.ready.has(o.material)) continue;
      late.push(o); if (!this.waiting.has(o.material)) { this.waiting.set(o.material, now); fresh.push(o); }
    }
    if (fresh.length) this.build(fresh, camera, scene, null);
    // Reading what the browser built takes some 10 ms for each on a slow computer, so while people play only one new program joins in a picture.
    let room = late.length && !document.getElementById('loading') ? 1 : Infinity;
    for (const o of late) {
      const { material } = o;
      if (this.ready.has(material)) continue;
      const programs = this.programs(material), isNew = programs.some(p => !this.seen.has(p));
      if ((programs.every(p => p.isReady()) && (!isNew || room > 0)) || now - this.waiting.get(material)! > PATIENCE) {
        if (isNew) room--;
        this.ready.add(material); this.waiting.delete(material);
        this.count(material);
      }
      else this.hide(o);
    }
    if (this.waiting.size > 50) for (const [paint, since] of this.waiting) if (now - since > PATIENCE) this.waiting.delete(paint); // gone before they were ready
  }
  private hide(o: THREE.Object3D) { if (o.layers.mask) { this.hidden.push({ o, mask: o.layers.mask }); o.layers.mask = 0; } }
  show() { this.late = this.hidden.length; for (const { o, mask } of this.hidden) o.layers.mask = mask; this.hidden.length = 0; }

  /** Has everything built that came into the scene since the browser was last asked, such as the person themselves, also what is hidden. */
  async catchUp(scene: THREE.Scene, camera: THREE.Camera, until: number) {
    const fresh: Drawn[] = [], inner: Within[] = [];
    scene.traverse(o => { if (drawn(o) && !this.programs(o.material).length) fresh.push(o); inner.push(...within.get(o)?.() ?? []); });
    if (fresh.length) this.build(fresh, camera, scene, null);
    while (performance.now() < until && (inner.filter(w => this.missing('within', w.things, camera, w.scene, w.target).size).length || !fresh.every(o => this.programs(o.material).every(p => p.isReady())))) await new Promise(done => setTimeout(done, 10));
  }
  /** Asks for everything that each program in the scene knows, also of what is hidden. That takes a few milliseconds for each, and the first picture with all of them would stand still until the last one has answered. `pause` lets the loading screen go on in between. */
  async meet(scene: THREE.Scene, pause: (share: number) => Promise<unknown>, until: number) {
    const all = new Set<Program>(); let from = performance.now(), met = 0;
    scene.traverse(o => { if (drawn(o)) for (const p of this.programs(o.material)) all.add(p); });
    for (const p of all) { p.getUniforms(); met++; if (performance.now() > until) return; if (performance.now() - from > pieceMs()) { await pause(met / all.size); from = performance.now(); } }
  }
  /** Hands the graphics chip the pictures that the next drawing needs, one at a time. */
  async lay(scene: THREE.Scene, camera: THREE.Camera, pause: () => Promise<unknown>, until: number) {
    const all = new Set<THREE.Texture>(), eye = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); let from = performance.now();
    scene.traverseVisible(o => {
      if (!drawn(o) || (o.frustumCulled && !(o as unknown as THREE.Sprite).isSprite && !eye.intersectsObject(o))) return;
      const { uniforms, map } = o.material as THREE.ShaderMaterial & { map?: THREE.Texture | null };
      for (const value of [map, ...Object.values(uniforms ?? {}).map(u => u?.value as unknown)]) { const t = value as THREE.Texture | null | undefined; if (t?.isTexture && !t.isRenderTargetTexture && t.version > 0) all.add(t); }
    });
    for (const t of all) { this.renderer.initTexture(t); if (performance.now() > until) return; if (performance.now() - from > pieceMs()) { await pause(); from = performance.now(); } }
  }
  /** Draws once with every program that anything in the scene has so far, also what is hidden, in a corner of the picture. Only for while something covers it. `pause` lets the loading screen go on. target: a small picture to draw into instead, for what isn't drawn right on the page. */
  async rehearse(scene: THREE.Scene, camera: THREE.Camera, pause: (share: number) => Promise<unknown>, until: number, target: THREE.WebGLRenderTarget | null = null) {
    const known = new Set<Program>(), samples: THREE.Object3D[] = [], spare: THREE.Material[] = [], programsOf = new Map<THREE.Object3D, Program[]>(), full: [THREE.InstancedBufferGeometry, number][] = [];
    scene.traverse(o => {
      if (!drawn(o)) return;
      const programs = this.programs(o.material);
      if (programs.every(p => known.has(p))) return;
      let { material } = o;
      if (!material.visible) { material = material.clone(); material.visible = true; spare.push(material); }
      const sample = this.sampleOf(o, material);
      if (!sample) return;
      if (o.geometry instanceof THREE.InstancedBufferGeometry && o.geometry.instanceCount === 0) { full.push([o.geometry, 0]); o.geometry.instanceCount = 1; }
      for (const p of programs) known.add(p);
      samples.push(sample); programsOf.set(sample, programs);
    });
    const { renderer } = this, gl = renderer.getContext(), size = renderer.getSize(new THREE.Vector2()), stage = new THREE.Group(), seen: [THREE.Object3D, number][] = [], shadows = renderer.shadowMap.autoUpdate;
    scene.traverse(o => { if (drawn(o)) seen.push([o, o.layers.mask]); }); // but not the lights, which are part of what makes a program
    for (let i = 0; i < samples.length && performance.now() < until; i += AT_ONCE) {
      stage.clear(); stage.add(...samples.slice(i, i + AT_ONCE)); for (const p of samples.slice(i, i + AT_ONCE).flatMap(o => programsOf.get(o)!)) this.seen.add(p); scene.add(stage); stage.updateMatrixWorld(true);
      for (const [o] of seen) o.layers.mask = 0;
      renderer.shadowMap.autoUpdate = false; renderer.setViewport(0, 0, 8, 8);
      renderer.setRenderTarget(target);
      try { renderer.render(scene, camera); } finally {
        renderer.setViewport(0, 0, size.x, size.y); renderer.shadowMap.autoUpdate = shadows;
        for (const [o, was] of seen) o.layers.mask = was;
        scene.remove(stage);
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // waits until the chip has done it
      renderer.setRenderTarget(null);
      await pause(Math.min(1, (i + AT_ONCE) / samples.length));
    }
    for (const [shape, count] of full) shape.instanceCount = count;
    for (const paint of spare) paint.dispose();
  }
  /** Something with the same shape and paint, which needs the same program. */
  private sampleOf(o: Drawn, material: THREE.Material): THREE.Object3D | null {
    if ((o as unknown as THREE.Sprite).isSprite) { const sprite = new THREE.Sprite(material as THREE.SpriteMaterial); sprite.frustumCulled = false; return sprite; }
    if (!(o as unknown as THREE.Mesh).isMesh || !o.geometry.getAttribute('position')) return null;
    const many = o as unknown as THREE.InstancedMesh;
    let mesh: THREE.Mesh;
    if (many.isInstancedMesh) { const one = mesh = new THREE.InstancedMesh(o.geometry, material, 1); if (many.instanceColor) one.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); } else mesh = new THREE.Mesh(o.geometry, material);
    mesh.frustumCulled = false; mesh.receiveShadow = o.receiveShadow; mesh.onBeforeRender = o.onBeforeRender;
    return mesh;
  }
}

// Keeps a new effect from stopping the picture. Before the graphics chip can draw with a new kind of paint, the browser builds a program for it, a shader.
// On Windows that can take more than a second, and the chip's own driver may take as long again the first time something is drawn with it, which no code sees.
// So as much as possible is built and drawn once behind the loading screen (`rehearse`), what comes later is left out of the picture until it is ready (`wait`), and nothing built is thrown away.
import * as THREE from 'three';

interface Program { usedTimes: number; isReady(): boolean }
type Drawn = THREE.Object3D & { material: THREE.Material; geometry: THREE.BufferGeometry };
const drawn = (o: THREE.Object3D): o is Drawn => ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints || (o as THREE.Line).isLine) && !Array.isArray((o as THREE.Mesh).material);
/** After this long something shows even if the browser never says that it is ready, in milliseconds. */
const PATIENCE = 4000;
/** How many are drawn for the first time before the loading screen moves again. */
const AT_ONCE = 6;

export class Shaders {
  /** Paints whose programs are known to be there. */
  private ready = new WeakSet<THREE.Material>();
  private readonly waiting = new Map<THREE.Material, number>();
  private readonly hidden: { o: THREE.Object3D; mask: number }[] = [];
  private seen = new WeakSet<Program>();
  /** For whoever measures: how many programs were first drawn in play, and how many things were left out of the last picture. */
  firsts = 0; late = 0;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    // Three.js throws a program away together with the last paint that uses it, and the next effect of that kind would have to wait for it again. So that last paint stays.
    const { dispose } = THREE.Material.prototype, last = (paint: THREE.Material) => this.programs(paint).some(p => p.usedTimes === 1);
    THREE.Material.prototype.dispose = function (this: THREE.Material) { if (!last(this)) dispose.call(this); };
  }
  /** The graphics chip lost everything. */
  renew() { this.ready = new WeakSet(); this.seen = new WeakSet(); this.waiting.clear(); }

  /** Some paints have more than one, such as for the back and the front. */
  private programs(paint: THREE.Material): Program[] {
    const { properties } = this.renderer;
    return properties.has(paint) ? [...((properties.get(paint) as { programs?: Map<string, Program> }).programs?.values() ?? [])] : [];
  }

  /** Call before the scene is drawn. Whatever has a paint whose program isn't there yet stays out of this picture, and the browser builds it beside the game. Call `show` afterwards. */
  wait(scene: THREE.Scene, camera: THREE.Camera, now: number) {
    const fresh: Drawn[] = [], late: Drawn[] = [];
    scene.traverseVisible(o => {
      if (!drawn(o) || !o.material.visible || this.ready.has(o.material)) return;
      late.push(o); if (!this.waiting.has(o.material)) { this.waiting.set(o.material, now); fresh.push(o); }
    });
    if (fresh.length) this.renderer.compile({ traverse: (each: (o: THREE.Object3D) => void) => fresh.forEach(each), traverseVisible: () => {} } as unknown as THREE.Object3D, camera, scene);
    for (const o of late) {
      const { material } = o;
      if (this.ready.has(material)) continue;
      if (this.programs(material).every(p => p.isReady()) || now - this.waiting.get(material)! > PATIENCE) {
        this.ready.add(material); this.waiting.delete(material);
        for (const p of this.programs(material)) if (!this.seen.has(p)) { this.seen.add(p); this.firsts++; }
      }
      else { this.hidden.push({ o, mask: o.layers.mask }); o.layers.mask = 0; }
    }
    if (this.waiting.size > 50) for (const [paint, since] of this.waiting) if (now - since > PATIENCE) this.waiting.delete(paint); // gone before they were ready
  }
  show() { this.late = this.hidden.length; for (const { o, mask } of this.hidden) o.layers.mask = mask; this.hidden.length = 0; }

  /** Draws once with every program that anything in the scene has so far, also what is hidden, in a corner of the picture. Only for while something covers it. `pause` lets the loading screen go on. */
  async rehearse(scene: THREE.Scene, camera: THREE.Camera, pause: (share: number) => Promise<unknown>, until: number) {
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
      try { renderer.render(scene, camera); } finally {
        renderer.setViewport(0, 0, size.x, size.y); renderer.shadowMap.autoUpdate = shadows;
        for (const [o, was] of seen) o.layers.mask = was;
        scene.remove(stage);
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // waits until the chip has done it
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

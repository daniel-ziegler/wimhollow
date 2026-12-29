// Draws a person in one call for each paint. Unlike the figures in fused.ts, their clothes move and change color, so the one shape follows those of the parts.
import * as THREE from 'three';
import { partsOf } from './fused';
import { MOST_PARTS, paintForParts } from './ink';

export interface Piece { /** Where it is. It shows while this and whatever it hangs on do. */ joint: THREE.Object3D; shape: THREE.BufferGeometry }

/** An arm hangs one step deeper than the other parts, and hiding a parent has to hide it too: all of it is one shape, so nothing else would. */
const shows = (joint: THREE.Object3D) => joint.visible && joint.parent?.visible !== false;

export class Joined {
  private readonly shape = new THREE.BufferGeometry();
  private readonly places = new Float32Array(MOST_PARTS * 16);
  private readonly follows: { from: THREE.BufferAttribute; to: THREE.BufferAttribute; at: number; version: number }[] = [];
  private readonly paints: THREE.Material[] = [];

  /** around: how far it all reaches from the middle of the figure, in its own units, with its shadow. */
  constructor(private readonly pieces: readonly Piece[], around: THREE.Sphere) {
    const counts = pieces.map(p => p.shape.getAttribute('position').count), count = counts.reduce((a, b) => a + b, 0), starts = counts.map((_, i) => counts.slice(0, i).reduce((a, b) => a + b, 0));
    for (const name of new Set(pieces.flatMap(p => Object.keys(p.shape.attributes)))) {
      const size = pieces.find(p => p.shape.hasAttribute(name))!.shape.getAttribute(name).itemSize, to = new THREE.BufferAttribute(new Float32Array(count * size), size);
      pieces.forEach((p, i) => { const from = p.shape.getAttribute(name) as THREE.BufferAttribute | undefined; if (from) this.follows.push({ from, to, at: starts[i]! * size, version: -1 }); });
      this.shape.setAttribute(name, to);
    }
    this.shape.setAttribute('aPart', new THREE.BufferAttribute(Float32Array.from(pieces.flatMap((_, i) => new Array<number>(counts[i]!).fill(i))), 1));
    this.shape.setIndex(pieces.flatMap((p, i) => { const { index } = p.shape; return Array.from({ length: index?.count ?? counts[i]! }, (_, k) => (index ? index.getX(k) : k) + starts[i]!); }));
    this.shape.boundingSphere = around;
    this.follow();
  }
  /** Call after the clothes moved. Only what changed is copied, and sent to the graphics chip: that is a small part of a person, and it changes in every picture. */
  follow() {
    for (const { from, to, at, version } of this.follows) if (version !== from.version) {
      (to.array as Float32Array).set(from.array as Float32Array, at); to.needsUpdate = true;
      // While nobody sees them nothing is sent, so the same piece may still wait from before.
      if (!to.updateRanges.some(r => r.start === at)) to.addUpdateRange(at, from.array.length);
    }
    for (const f of this.follows) f.version = f.from.version;
  }
  /** Call once all joints are in their places. A hidden part has no size. */
  private place() { this.pieces.forEach(({ joint }, i) => { if (shows(joint)) this.places.set(joint.matrixWorld.elements, i * 16); else this.places.fill(0, i * 16, i * 16 + 16); }); }
  /** One paint over all of it. Add these to the figure after all its joints. */
  mesh(paint: THREE.ShaderMaterial, order: number, own = false): THREE.Mesh {
    const all = paintForParts(paint)!, mesh = new THREE.Mesh(this.shape, all), usual = mesh.updateMatrixWorld;
    if (own) this.paints.push(all);
    mesh.renderOrder = order;
    partsOf.set(mesh, add => { for (const { joint, shape } of this.pieces) if (shows(joint)) add(shape, joint.matrixWorld); });
    if (order === 1) mesh.updateMatrixWorld = force => { usual.call(mesh, force); this.place(); };
    // Its paint can change later, as the shadow's does on the rock at the waterfall.
    mesh.onBeforeRender = () => { const now = mesh.material as THREE.ShaderMaterial; now.uniforms.uParts!.value = this.places; now.uniformsNeedUpdate = true; };
    return mesh;
  }
  dispose() { this.shape.dispose(); for (const paint of this.paints) paint.dispose(); }
}

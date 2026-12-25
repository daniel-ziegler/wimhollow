import * as THREE from 'three';
import type { Person } from '../game';
import { COLORS } from './palette';
import { join, painted, part } from './shapes';

interface Figure { group: THREE.Group; body: THREE.Mesh; feet: THREE.Mesh[]; label: HTMLElement; stride: number; sway: number }

/** Small cloaked figures with a name above. A placeholder until there are real characters. */
export class PeopleView {
  readonly group = new THREE.Group();
  private readonly figures = new Map<number, Figure>();
  private readonly paint = Object.assign(painted(), { stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp });
  /** Drawn only where something else stands in front, so you can see people behind trees. */
  private readonly hidden = new THREE.MeshBasicMaterial({ color: 0xfff3c0, transparent: true, opacity: 0.35, depthFunc: THREE.GreaterDepth, depthWrite: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
  private readonly foot = part(new THREE.BoxGeometry(0.13, 0.12, 0.2), COLORS.boots, 0, 0.06, 0.02);
  private readonly bodies = new Map<number, THREE.BufferGeometry>();
  private readonly at = new THREE.Vector3();

  constructor(private readonly labels: HTMLElement) {}

  private body(look: number) {
    const cloak = COLORS.cloaks[look % COLORS.cloaks.length]!;
    let shape = this.bodies.get(look);
    if (!shape) this.bodies.set(look, shape = join([
      part(new THREE.ConeGeometry(0.32, 0.75, 9), cloak, 0, 0.47),
      part(new THREE.SphereGeometry(0.23, 10, 8), cloak, 0, 0.88, -0.02),
      part(new THREE.ConeGeometry(0.13, 0.26, 7).rotateX(-0.7), cloak, 0, 1.08, -0.13),
      part(new THREE.SphereGeometry(0.17, 10, 8), COLORS.skin, 0, 0.87, 0.09),
      part(new THREE.SphereGeometry(0.028, 6, 5), COLORS.iron, -0.065, 0.89, 0.25),
      part(new THREE.SphereGeometry(0.028, 6, 5), COLORS.iron, 0.065, 0.89, 0.25),
      part(new THREE.TorusGeometry(0.17, 0.035, 5, 10).rotateX(Math.PI / 2), COLORS.stone, 0, 0.72),
    ]));
    return shape;
  }

  private create(person: Person): Figure {
    const group = new THREE.Group(), body = new THREE.Mesh(this.body(person.look), this.paint), ghost = new THREE.Mesh(body.geometry, this.hidden);
    body.castShadow = true;
    // People are drawn after everything that can hide them, and the see-through version last.
    body.renderOrder = 1; ghost.renderOrder = 2;
    body.add(ghost); group.add(body);
    const feet = [-0.1, 0.1].map(x => { const f = new THREE.Mesh(this.foot, this.paint); f.position.x = x; f.renderOrder = 1; group.add(f); return f; });
    const label = document.createElement('span');
    label.textContent = person.name;
    this.labels.append(label); this.group.add(group);
    return { group, body, feet, label, stride: 0, sway: 0 };
  }

  update(people: Map<number, Person>, you: number, seconds: number, camera: THREE.Camera, width: number, height: number) {
    for (const [id, figure] of this.figures) if (!people.has(id)) {
      figure.label.remove(); this.group.remove(figure.group); this.figures.delete(id);
    }
    for (const person of people.values()) {
      let figure = this.figures.get(person.id);
      if (!figure) this.figures.set(person.id, figure = this.create(person));
      const { x, z, facing } = person.shown;
      figure.group.position.set(x, 0, z);
      const { turn = facing, lean = 0, lie = 0 } = person.pose ?? {};
      figure.group.rotation.set(-1.4 * lie, turn, 0, 'YXZ');
      figure.sway += ((person.walking ? 1 : 0) - figure.sway) * Math.min(1, seconds * 12);
      figure.stride += seconds * 13 * figure.sway;
      const swing = Math.sin(figure.stride) * figure.sway;
      figure.body.position.y = Math.abs(Math.cos(figure.stride)) * 0.06 * figure.sway;
      figure.body.rotation.set(0.1 * figure.sway + lean, 0, swing * 0.05);
      figure.feet.forEach((foot, i) => {
        foot.position.z = swing * (i ? -0.16 : 0.16);
        foot.position.y = Math.max(0, Math.cos(figure!.stride) * (i ? -1 : 1)) * 0.08 * figure!.sway;
      });
      this.at.set(x, 1.45, z).project(camera);
      const seen = Math.abs(this.at.x) < 1.1 && Math.abs(this.at.y) < 1.1;
      figure.label.hidden = !seen;
      figure.label.classList.toggle('you', person.id === you);
      if (seen) figure.label.style.transform = `translate(-50%, -100%) translate(${((this.at.x + 1) / 2 * width).toFixed(1)}px, ${((1 - this.at.y) / 2 * height).toFixed(1)}px)`;
    }
  }
}

// An enemy that can't get to whoever shoots it gives up (rules/features/out-of-reach.ts): it shakes its head, an arrow that turns back shows over it, and it goes home.
import * as THREE from 'three';
import type { SeenImp } from '../../fight';

/** In milliseconds: how long it shakes its head, and how long the arrow shows. turns: how far it turns, in radians. size: of the arrow, in tiles. aside: how far left of the middle it sits, so that the green numbers beside it stay easy to read. */
const LEAVES = { shakes: 750, shows: 1900, turns: 0.42, size: 0.58, aside: 0.42 };
/** In a field of 32 by 32, with an ink outline like the sign of who is after you (client/aggro-sign.ts), but in a calm color. */
const ARROW = { lines: ['M11 4.5L4 11.5L11 18.5', 'M5 11.5H19.5Q28 11.5 28 19.5Q28 27.5 19.5 27.5H13'], wide: 4.6, color: '#dfe9ff', ink: { color: '#1d1830', wide: 4 } };

const PLANE = new THREE.PlaneGeometry(1, 1), PIXELS = 128;
let map: THREE.CanvasTexture | undefined;
function arrow(): THREE.CanvasTexture {
  if (map) return map;
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!; canvas.width = canvas.height = PIXELS;
  c.scale(PIXELS / 40, PIXELS / 40); c.translate(4, 4); c.lineCap = c.lineJoin = 'round';
  for (const [stroke, wide] of [[ARROW.ink.color, ARROW.wide + ARROW.ink.wide], [ARROW.color, ARROW.wide]] as const) { c.strokeStyle = stroke; c.lineWidth = wide; for (const line of ARROW.lines) c.stroke(new Path2D(line)); }
  map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return map;
}

/** How far it is turned aside just now, as it shakes its head. */
export function shakeOf(imp: SeenImp, now: number): number {
  const q = (now - (imp.leavesAt ?? -1e9)) / LEAVES.shakes;
  return q >= 0 && q < 1 && imp.state !== 'dead' ? LEAVES.turns * Math.sin(q * Math.PI * 5) * (1 - q * 0.5) * Math.min(1, q * 6) : 0;
}

export class LeaveSign {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  constructor(private readonly group: THREE.Group) {}
  /** high: where it sits over the bar. */
  show(imp: SeenImp, now: number, high: number) {
    const age = now - (imp.leavesAt ?? -1e9), shows = age >= 0 && age < LEAVES.shows;
    if (!shows) { if (this.mesh) this.mesh.visible = false; return; }
    if (!this.mesh) {
      this.mesh = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: arrow(), transparent: true, depthTest: false, depthWrite: false }));
      this.mesh.renderOrder = 6.95; this.group.add(this.mesh);
    }
    this.mesh.visible = true; this.mesh.position.set(-LEAVES.aside, high + LEAVES.size / 2, 0);
    this.mesh.scale.setScalar(LEAVES.size * (1 + 0.6 * Math.exp(-age / 90)) * Math.min(1, age / 60 + 0.3));
    this.mesh.material.opacity = Math.min(1, (LEAVES.shows - age) / 300);
  }
  dispose() { this.mesh?.material.dispose(); }
}

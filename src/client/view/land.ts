import type { Fighter } from './clearing';
import * as THREE from 'three';
import { seeded, tileAt, type Scenery, type SceneryKind, type WorldMap } from '../../rules/map';
import type { Land } from '../../rules/land';
import type { Spot } from '../game';
import { COLORS } from './palette';
import { join, painted, part } from './shapes';

/** Someone lying on the ground: their middle, and how flat they lie, from 0 to 1. */
export interface Bed { x: number; z: number; lie: number }
/** Anyone who walks through the plants, and how wide their body is there: the middle, and how far it reaches from it. */
export interface Walker { x: number; z: number; r: number; /** Plants never hide a person's face. */ person?: boolean }
/** What a land may use to draw one frame. Sizes are in tiles across the screen. */
export interface Look { focus: Spot; wide: number; tall: number; me: Spot | null; /** How high you stand, when that is on the root of a giant tree. */ high?: number; /** The middle of Wim, for whom a smaller opening shows. */ wim: { x: number; y: number; z: number } | null; /** In a fight, the opening around you is wider, and enemies near you that something hides open it too: `foe` is one of them, another in each picture. */ fighting?: boolean; foe?: Spot | null; /** Everyone in your fight, whom trees make way for (clearing.ts). Empty outside of one. */ fighters?: readonly Fighter[]; /** afloat: they sit in a boat or on a mount, so their feet touch no water. */ people: readonly (Spot & { afloat?: boolean })[]; beds: readonly Bed[]; /** People and all other creatures. */ walkers: readonly Walker[]; seconds: number; elapsed: number }
/** A way to draw one kind of land. */
export interface LandView {
  readonly group: THREE.Group;
  /** Which way to the camera. */
  readonly lookFrom: THREE.Vector3;
  /** Whether it uses the shadows that Three.js works out for each frame. */
  readonly shadows: boolean;
  /** The same land, but its changes may differ. */
  reset(land: Land): void;
  frame(look: Look): void;
  /** Samples of what comes near only later, see `Scene.first` in features/scene.ts. */
  first?(): THREE.Object3D[];
  dispose(): void;
}

const EDGE = 14; // tiles of scenery past the edge of the world, so you never see it end
const WATER_LEVEL = -0.16;

const SHAPES: Partial<Record<SceneryKind, () => THREE.BufferGeometry>> = {
  pine: () => join([
    part(new THREE.CylinderGeometry(0.13, 0.18, 0.7, 6), COLORS.bark, 0, 0.35),
    part(new THREE.ConeGeometry(0.95, 1.3, 8), COLORS.pine[2], 0, 1.2),
    part(new THREE.ConeGeometry(0.75, 1.15, 8), COLORS.pine[0], 0, 1.85, 0, 0.4),
    part(new THREE.ConeGeometry(0.5, 1, 8), COLORS.pine[1], 0, 2.5, 0, 0.8),
  ]),
  oak: () => join([
    part(new THREE.CylinderGeometry(0.14, 0.22, 1.2, 6), COLORS.bark, 0, 0.6),
    part(new THREE.IcosahedronGeometry(0.85, 1), COLORS.oak[1], 0, 1.75),
    part(new THREE.IcosahedronGeometry(0.58, 1), COLORS.oak[0], 0.5, 2.05, 0.2),
    part(new THREE.IcosahedronGeometry(0.5, 1), COLORS.oak[2], -0.2, 2.4, -0.15),
  ]),
  rock: () => join([
    part(new THREE.IcosahedronGeometry(0.55, 0).scale(1, 0.8, 0.9), COLORS.rock[0], 0, 0.25),
    part(new THREE.IcosahedronGeometry(0.28, 0), COLORS.rock[1], 0.42, 0.1, 0.25),
  ]),
  well: () => join([
    part(new THREE.CylinderGeometry(0.72, 0.78, 0.6, 12, 1, true), COLORS.stone, 0, 0.3),
    part(new THREE.TorusGeometry(0.72, 0.09, 6, 12).rotateX(Math.PI / 2), COLORS.rock[0], 0, 0.6),
    part(new THREE.CircleGeometry(0.7, 12).rotateX(-Math.PI / 2), COLORS.water, 0, 0.42),
    part(new THREE.BoxGeometry(0.1, 1.5, 0.1), COLORS.woodDark, -0.68, 0.85),
    part(new THREE.BoxGeometry(0.1, 1.5, 0.1), COLORS.woodDark, 0.68, 0.85),
    part(new THREE.ConeGeometry(1.15, 0.65, 4), COLORS.roof, 0, 1.85, 0, Math.PI / 4),
  ]),
};

/** Many copies of one shape, drawn in one go. */
function copies(shape: THREE.BufferGeometry, places: { x: number; z: number; size: number; turn: number }[], shadow: boolean) {
  shape.computeVertexNormals(); // every face flat
  const mesh = new THREE.InstancedMesh(shape, painted(), places.length);
  const helper = new THREE.Object3D();
  places.forEach((p, i) => {
    helper.position.set(p.x, 0, p.z); helper.rotation.y = p.turn; helper.scale.setScalar(p.size);
    helper.updateMatrix(); mesh.setMatrixAt(i, helper.matrix);
  });
  mesh.castShadow = shadow; mesh.receiveShadow = shadow;
  mesh.computeBoundingSphere();
  return mesh;
}

/** The placeholder valley: drawn once, and nothing in it changes. */
export class ValleyView implements LandView {
  readonly group: THREE.Group;
  readonly lookFrom = new THREE.Vector3(1, 0.95, 1).normalize(); // the corner-on view from above
  readonly shadows = true;
  constructor(map: WorldMap) { this.group = drawLand(map); }
  reset() {}
  frame() {}
  dispose() { this.group.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } }); }
}

function drawLand(map: WorldMap): THREE.Group {
  const group = new THREE.Group(), random = seeded(7);
  const color = new THREE.Color(), wide = map.size + EDGE * 2, per = 2;

  const ground = new THREE.PlaneGeometry(wide, wide, wide * per, wide * per).rotateX(-Math.PI / 2).translate(map.size / 2, 0, map.size / 2).toNonIndexed();
  const spots = ground.getAttribute('position'), colors = new Float32Array(spots.count * 3);
  const wet = (x: number, z: number) => tileAt(map, x, z) === 'water' || tileAt(map, x, z) === 'bridge';
  for (let i = 0; i < spots.count; i++) {
    const x = spots.getX(i), z = spots.getZ(i);
    // A corner sinks only when every tile around it is water, which gives the banks a slope.
    if ([[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]].every(([dx, dz]) => wet(x + dx!, z + dz!))) spots.setY(i, -0.55);
  }
  for (let i = 0; i < spots.count; i += 3) {
    const x = (spots.getX(i) + spots.getX(i + 1) + spots.getX(i + 2)) / 3, z = (spots.getZ(i) + spots.getZ(i + 1) + spots.getZ(i + 2)) / 3;
    const tile = tileAt(map, x, z) ?? 'grass', roll = random();
    const pick = tile === 'path' ? COLORS.path[roll < 0.6 ? 0 : 1] : tile === 'grass' ? COLORS.grass[roll < 0.5 ? 0 : roll < 0.8 ? 1 : 2]! : COLORS.bank;
    color.set(pick).multiplyScalar(0.96 + random() * 0.08);
    for (let j = 0; j < 3; j++) color.toArray(colors, (i + j) * 3);
  }
  ground.deleteAttribute('uv');
  ground.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  ground.computeVertexNormals();
  const land = new THREE.Mesh(ground, painted());
  land.receiveShadow = true;
  group.add(land);

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(map.size, map.size).rotateX(-Math.PI / 2).translate(map.size / 2, WATER_LEVEL, map.size / 2),
    new THREE.MeshLambertMaterial({ color: COLORS.water, transparent: true, opacity: 0.86 }));
  water.receiveShadow = true;
  group.add(water);

  const planks: THREE.BufferGeometry[] = [];
  map.tiles.forEach((tile, i) => {
    if (tile !== 'bridge') return;
    const x = i % map.size, z = Math.floor(i / map.size);
    for (let n = 0; n < 3; n++) planks.push(part(new THREE.BoxGeometry(0.3, 0.08, 1), n % 2 ? COLORS.bridge : COLORS.woodDark, x + 0.17 + n / 3, 0, z + 0.5));
  });
  if (planks.length) {
    const bridge = new THREE.Mesh(join(planks), painted());
    bridge.receiveShadow = true;
    group.add(bridge);
  }

  // Trees past the edge are only for looks.
  const all: Scenery[] = [...map.scenery];
  for (let i = 0; i < 420; i++) {
    const x = random() * wide - EDGE, z = random() * wide - EDGE, kind = random() < 0.6 ? 'pine' : 'oak';
    if (x > -0.8 && z > -0.8 && x < map.size + 0.8 && z < map.size + 0.8) continue;
    all.push({ id: -1, kind, x, z, radius: 0, size: 0.9 + random() * 0.5 });
  }
  for (const [kind, shape] of Object.entries(SHAPES)) {
    const places = all.filter(s => s.kind === kind).map(s => ({ x: s.x, z: s.z, size: s.size, turn: kind === 'well' ? 0 : random() * 6.3 }));
    if (places.length) group.add(copies(shape(), places, true));
  }

  const tuft = join([-0.07, 0, 0.07].map((x, i) => part(new THREE.ConeGeometry(0.035, 0.2 + i * 0.03, 3), COLORS.oak[i % 2]!, x, 0.1, (i % 2) * 0.06)));
  const bloom = (petals: number) => join([
    part(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 3), COLORS.leaf, 0, 0.1), part(new THREE.IcosahedronGeometry(0.06, 0), petals, 0, 0.22)]);
  const meadow = (count: number) => {
    const places = [];
    while (places.length < count) {
      const x = random() * map.size, z = random() * map.size;
      if (tileAt(map, x, z) === 'grass') places.push({ x, z, size: 0.8 + random() * 0.7, turn: random() * 6.3 });
    }
    return places;
  };
  group.add(copies(tuft, meadow(900), false));
  for (const petals of [COLORS.petals[0], COLORS.petals[1], COLORS.petals[3]]) group.add(copies(bloom(petals), meadow(70), false));
  return group;
}

// Small things that fly off when something is hit: petals, leaves, chips of wood, tufts of wool. Each sort flies and falls in its own way, so that you see what was hit. The sorts are PIECES in client/makings/matter.ts.
import * as THREE from 'three';
import type { Ground } from '../forest/forest';
import { PIECES, type Piece, type PieceSort, type Range } from '../../makings/matter';
import { fewer, small } from '../../others';
import { WINE } from './midnight';

type Sort = Omit<Piece, 'many' | 'fast'>;
export type BitSort = PieceSort;

interface Bit { sort: Sort; x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; spin: number; color: THREE.Color; /** What becomes of it on its way. */ turns?: Turning; begins?: number }
/** It takes on these colors one after the other, from a share of its life that differs from piece to piece, and rises that fast meanwhile, as something that burns. */
export interface Turning { colors: readonly THREE.Color[]; begins: Range; lifts: number }
const MOST = 400;
/** What blows throw up instead of dust where the ground isn't dry earth. The number of pieces is the same or smaller. */
const INSTEAD: { readonly [G in Ground]?: { sort: PieceSort; share: number; colors: readonly number[] } } = {
  water: { sort: 'drop', share: 0.4, colors: [0xe2f6e8, 0xb9e4dc, 0x70c0ac] }, wet: { sort: 'drop', share: 0.5, colors: [0xcfe6ea, 0xa9cdd6] },
  snow: { sort: 'wool', share: 0.8, colors: [0xffffff, 0xe4ecf8] }, sand: { sort: 'dust', share: 1, colors: [0xf0deb0, 0xe6cd98, 0xf8ecca] },
};
/** Dust that begins higher than this comes off something that stands there, not off the ground. */
const LOW = 0.25;
/** Says what lies on the ground. The land that is drawn sets it (combat.ts). */
export const under: { at: ((x: number, z: number) => Ground) | null; /** Throws up what grows there instead (`mow` in forest.ts), and says whether anything does. */ mow: ((x: number, z: number, many: number, dir: number, spread: number, speed: number, wide?: number, soil?: readonly number[]) => boolean) | null; /** Lets leaves burst out of something (`bursts` in forest.ts). */ bursts: ((x: number, z: number, leaves: number, colors: readonly number[], ground: number, speed: number, wide: number) => void) | null } = { at: null, mow: null, bursts: null };
/** So many pieces of plants for each piece of dust. */
const MOWN = 0.75;
/** They are lighter than earth and fly further. */
const FURTHER = 1.45;
/** Dust as dark as this is earth. */
const isSoil = (colors: readonly number[]) => colors[0]! >> 16 < 0xa0;
const TURNED = new THREE.Color();
const within = ([least, most]: Range) => least + Math.random() * (most - least);

/** Earth from a landing, sparks of a fire, light, thread and petals. Solid stones aren't here, because they have edges and a shadow. */
export const SCATTERS = {
  dust: { sort: 'dust', colors: [0xe6d9ba, 0xf0e6cc, 0xc9bda6], large: 1.35 }, ember: { sort: 'spore', colors: [0xffc94f, 0xffe28a], large: 1 }, fire: { sort: 'spore', colors: [0xf0634a, 0xff9a4d, 0xffd06a], large: 1.1 },
  wool: { sort: 'wool', colors: [0xf0e6f5, 0xcbb0d8, 0xb593c6], large: 1.5 }, silk: { sort: 'wool', colors: [0xfff8ee, 0xf8e6d6], large: 1.1 }, petal: { sort: 'petal', colors: [0xf2adc4, 0xf8d3da, 0xe898b6], large: 1.2 },
  // What flies off the Midnight Seamantis: scraps of Shadow, in the colors of a player's own.
  gloom: { sort: 'wool', colors: [WINE.night, WINE.dark, WINE.main, WINE.rose], large: 1.25 },
} satisfies Record<string, { sort: PieceSort; colors: readonly number[]; large: number }>;

export class Bits {
  readonly mesh: THREE.InstancedMesh;
  private readonly list: Bit[] = [];
  private readonly spot = new THREE.Object3D();
  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), MOST);
    this.mesh.setColorAt(0, new THREE.Color()); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 1;
  }
  /** dir and spread: which way they fly, in radians. y: how high they start. wide: how far around the place they start. */
  throw(sort: BitSort, count: number, x: number, z: number, dir: number, spread: number, speed: number, colors: readonly number[], y = sort === 'dust' ? 0.08 : 0.6, wide = 0) {
    const low = sort === 'dust' && y <= LOW, ground = low && under.at?.(x, z), other = ground ? INSTEAD[ground] : undefined;
    // Rain on grass gives both.
    if (low && (ground === 'land' || ground === 'wet') && under.mow?.(x, z, Math.ceil(count * MOWN * (ground === 'wet' ? 0.6 : 1)), dir, spread, speed * FURTHER, Math.max(0.4, wide), isSoil(colors) ? colors : undefined) && ground === 'land') return;
    if (other) { sort = other.sort; colors = other.colors; count = Math.ceil(count * other.share); }
    this.fling(PIECES[sort], count, x, z, dir, spread, speed, colors, y, wide);
  }
  /** The same for pieces that an element has changed (client/makings/mix.ts). */
  fling(own: Sort, count: number, x: number, z: number, dir: number, spread: number, speed: number, colors: readonly number[], y = 0.6, wide = 0, turns?: Turning) {
    count = fewer(count); const much = small();
    for (let i = 0; i < count; i++) {
      const a = dir + (Math.random() * 2 - 1) * spread, v = speed * (0.45 + Math.random() * 0.7), off = wide * Math.sqrt(Math.random()), around = Math.random() * 7;
      if (this.list.length >= MOST) this.list.shift();
      this.list.push({
        sort: own, x: x + Math.sin(around) * off, y, z: z + Math.cos(around) * off, vx: Math.sin(a) * v, vy: within(own.up), vz: Math.cos(a) * v,
        age: 0, life: within(own.life), size: within(own.size) * much, spin: 7 + Math.random() * 9, color: new THREE.Color(colors[Math.floor(Math.random() * colors.length)]), ...(turns && { turns, begins: within(turns.begins) }),
      });
    }
  }
  /** What something big throws up all around it. size: 1 for as large as from a blow. */
  scatter(what: keyof typeof SCATTERS, x: number, y: number, z: number, count: number, fast: number, size = 1) {
    const { sort, colors, large } = SCATTERS[what], own = PIECES[sort], k = size * large;
    this.fling({ ...own, size: [own.size[0] * k, own.size[1] * k], life: [own.life[0] * 1.3, own.life[1] * 1.3] }, count, x, z, 0, Math.PI, fast * 1.3, colors, y, 0.2 * size);
  }
  frame(seconds: number) {
    for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i]!.age += seconds) > this.list[i]!.life) this.list.splice(i, 1);
    this.list.forEach((b, i) => {
      const { falls, drag, shape, sways, puffs } = b.sort, slows = Math.exp(-seconds * drag);
      b.vy -= falls * seconds; b.vx *= slows; b.vz *= slows;
      // What drifts is held up by the air.
      if (sways) b.vy = Math.max(b.vy, -1.1);
      let color = b.color;
      if (b.turns) {
        const { colors, lifts } = b.turns, u = (b.age / b.life - b.begins!) / Math.max(0.1, 0.92 - b.begins!) * colors.length;
        if (u > 0) { const k = Math.min(colors.length - 1, Math.floor(u)); b.vy += (falls + lifts) * seconds; color = TURNED.lerpColors(k ? colors[k - 1]! : b.color, colors[k]!, Math.min(1, (u - k) * 1.6)); }
      }
      const drift = sways * Math.sin(b.age * 5 + b.spin * 3) * seconds;
      b.x += b.vx * seconds + drift; b.z += b.vz * seconds - drift; b.y = Math.max(0.04, b.y + b.vy * seconds);
      const left = 1 - b.age / b.life, size = b.size * (puffs ? Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * (1 - left))) : Math.min(1, left * 2.2)), turn = b.age * b.spin * (sways ? 0.5 : 1);
      this.spot.position.set(b.x, b.y, b.z); this.spot.rotation.set(turn, turn * 0.6, 0); this.spot.scale.set(size * shape[0], size * shape[1], size * shape[2]);
      this.spot.updateMatrix(); this.mesh.setMatrixAt(i, this.spot.matrix); this.mesh.setColorAt(i, color);
    });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}

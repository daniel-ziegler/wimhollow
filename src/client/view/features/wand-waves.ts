// The two blasts of the Silver Wand (rules/features/cloud-staff.ts). Each is the wind of the swing itself: whatever the wand draws through the air lets go of it at the hit, piece after piece as it passes,
// flies on and opens into a front (`Opens` in view/wind/wind.ts). So it begins on the wand's tip, and its streaks run the way it was swung. What is in the wand burns, runs or grows along that same air (pack/flying-slash.ts).
// It is one blow, so it is one body of air: nothing flies behind it that could be taken for another. Here is what goes with it: when it leaves, what it carries along, and what it does to the ground. tiers.ts keeps the wand itself.
import * as THREE from 'three';
import { braked, clamp } from '../../../rules/numbers';
import { wideAt } from '../../../rules/features/cloud-staff';
import { moveIn } from '../../../rules/features/combat';
import { LIGHT_GOES, lightTakes, WAVES_OF_LIGHT } from '../../../rules/features/healing';
import { elementsOf } from '../../elements';
import type { Swing } from '../../fight';
import type { Game } from '../../game';
import type { Effects } from '../../pack/fx';
import type { Element } from '../../pack/look';
import { tuned } from '../../tune';
import { inkFill, inkLine, marks, SOLID } from '../ink';
import { aboveYou } from '../mountain/ground';
import { join, part, put } from '../shapes';
import { petal, soft, TONES, veined, type Tones } from '../soft';
import { tintOf, type Tint } from '../wind/looks';
import { touchOf } from '../touch';
import { airOf, flown, rush, type Blade, type Flight } from '../wind/wind';
import { fewer, hush, isQuiet } from '../../others';

export const WAND = tuned('cloud_staff', 'Blast', { wide: 1, deep: 1, tall: 1, big: 1.35, bow: 1, leaves: 1, plants: 1 }, { wide: ['Width', 0.3, 3], deep: ['Thickness', 0.2, 3], tall: ['Height', 0.2, 3], big: ['Second blast: how much taller and thicker', 0.5, 3], bow: ['How far it bends back at its sides', 0, 2], leaves: ['Leaves and dust it carries', 0, 3], plants: ['Life: how many plants', 0, 3] });

/** One on its way. on: how far its front has come from the wand. sown: how far plants have been set along its way. turns: whether it was swung to the left (1) or to the right (-1). */
interface Wave { by: number; /** It isn't yours. */ quiet: boolean; nth: number; flight: Flight; x: number; z: number; dir: number; e: Element | null; big: number; size: number; seed: number; on: number; sown: number; /** How far it has let go of leaves. */ shed: number; turns: 1 | -1; told: boolean; sent: boolean }

/** How far from whoever swings the tip lets go of it. */
const TIP = LIGHT_GOES.from;
/** Air without an element has the colors of the wind around the boots (buckle.ts). What it carries: leaves and dust, and how many of them for each tile. */
const AIR: Tint = [new THREE.Color(0xf2fffb), new THREE.Color(0x8fd8cd)], LEAVES = [0x5f9c3c, 0x8cc152, 0xc9d46a], DUST = [0xe9dcc0, 0xd8c49c], CARRIES = 1.7;
const all = new WeakMap<Game, Map<Swing, Wave>>(), wavesOf = (game: Game) => { let own = all.get(game); if (!own) all.set(game, own = new Map()); return own; };

/** The wind of this swing, which leaves the wand at the hit. ms: how far into the swing it is. */
export function blastOf(game: Game, swing: Swing, ms: number, { x, z }: { x: number; z: number }, now: number, big: number, made: readonly Element[]): Pick<Blade, 'tint' | 'flies'> {
  const waves = wavesOf(game), nth = Math.min(swing.move, WAVES_OF_LIGHT.length - 1), at = now - (ms - moveIn('cloud_staff', swing.move, swing.finale).contact), element = made.includes('fire') ? 'fire' : made[0] ?? null; let w = waves.get(swing);
  if (!w) {
    const far = WAVES_OF_LIGHT[nth]!.reach * big, size = nth ? WAND.big : 1; w = { by: -1, quiet: isQuiet(), nth, x, z, dir: swing.dir, e: element, big, size, seed: Math.random(), on: 0, sown: 0.7, shed: 0, turns: nth ? -1 : 1, told: false, sent: false, flight: { at, dir: swing.dir, far: 1, speed: 1, thick: 1.25, loses: 0.45, shines: !element || element === 'radiance', element, also: made.filter(e => e !== element) } };
    const own = w; w.flight.opens = { x, z, wide: on => Math.max(1.1, wideAt(nth, on + TIP)) * own.big * WAND.wide, hangs: WAVES_OF_LIGHT[nth]!.hangs * WAND.bow, deep: (element === 'fire' ? 0.8 : 1.15) * size * WAND.deep, high: 0.5 * size * WAND.tall, flows: 3.4 * own.turns }; reaches(w, far); waves.set(swing, w);
  }
  // Until it leaves, it belongs to the hand, which may still move or be held up.
  if (now < w.flight.at) { w.flight.at = at; Object.assign(w, { x, z }); if (!w.told) w.dir = w.flight.dir = swing.dir; Object.assign(w.flight.opens!, { x, z }); }
  return { tint: w.e ? tintOf('cloud_staff', w.e) : AIR, flies: w.flight };
}
/** It is at its end when the server's light is, which sets off from the middle of whoever swings. */
function reaches(w: Wave, far: number) { const goes = Math.max(0.3, far - TIP); w.flight.far = goes; w.flight.speed = goes / lightTakes(far) * 1000; w.flight.brakes = LIGHT_GOES.brakes; }
/** How fast it is just now, in tiles a second. */
const speedOf = ({ flight }: Wave, ms: number) => { const { speed, brakes = 0 } = flight; return speed * (brakes ? brakes / (1 - Math.exp(-brakes)) : 1) * rush(flight, ms); };

// ---- Life: a meadow that springs up where the wave is, and sinks again behind it.
const PLANTS = 150, PETALS: readonly Tones[] = [[0xcf6f9a, 0xf6b3cf, 0xffe6f0], [0xcfb258, 0xfbe9a0, 0xfffbe0]];
const blade = (long: number, wide: number, lean: number, turn: number) => soft(put(petal({ long, wide, thick: 0.03, bend: 0.9, cup: 0.18, rows: 5 }).rotateX(lean), [0, 0, 0], [0, turn, 0]), TONES.leaf, veined);
/** About one tile tall. The first is a clump of broad leaves, and the others are flowers between leaves. */
const plants = [
  join([0, 1, 2, 3, 4].map(i => blade(0.95 - 0.12 * (i % 2), 0.34, 0.42 + 0.13 * (i % 3), i * 1.257 + 0.3))),
  ...PETALS.map((tones, k) => join([
    part(new THREE.CylinderGeometry(0.03, 0.05, 0.8, 5), 0x4d9a4a, 0, 0.4), ...[0.5, 2.6, 4.7].map(turn => blade(0.62, 0.27, 0.7, turn)),
    ...Array.from({ length: 5 + k }, (_, i) => soft(put(petal({ long: 0.36, wide: 0.3, thick: 0.03, bend: -0.25, cup: 0.14, tip: 0.9, rows: 4 }).rotateX(0.95), [0, 0.82, 0], [0, i / (5 + k) * Math.PI * 2, 0]), tones)),
    part(new THREE.IcosahedronGeometry(0.1, 1), 0xf2b93a, 0, 0.88),
  ])),
];
interface Plant { kind: number; x: number; z: number; tall: number; turn: number; lean: number; at: number; lasts: number }
const place = new THREE.Matrix4(), spin = new THREE.Quaternion(), tip = new THREE.Quaternion(), axis = new THREE.Vector3(), size3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

const v = new THREE.Vector3();

export class WandWaves {
  readonly group = new THREE.Group();
  private grown: Plant[] = [];
  private now = 0;
  private readonly meadow = plants.map(shape => [inkFill(marks(SOLID)), inkLine(marks(SOLID), true)].map(paint => { const m = new THREE.InstancedMesh(shape, paint, PLANTS); m.count = 0; m.visible = false; m.frustumCulled = false; this.group.add(m); return m; }));

  constructor(private readonly game: Game) {}
  first(): THREE.Object3D[] { return this.meadow.flat().map(m => { const one = new THREE.InstancedMesh(m.geometry, m.material, 1); one.setMatrixAt(0, place.identity()); return one; }); }
  clear() { wavesOf(this.game).clear(); this.grown = []; }

  /** Where a place on a blast is: u from -1 to 1 along its front, and so many tiles behind it. */
  private on({ x, z, dir, on, flight }: Wave, u: number, behind = 0) {
    const wide = flight.opens!.wide(on), ahead = TIP + on - behind - flight.opens!.hangs * wide * u * u, across = u * wide, sin = Math.sin(dir), cos = Math.cos(dir);
    return { x: x + sin * ahead + cos * across, z: z + cos * ahead - sin * across, wide };
  }
  /** The server says how far this one goes, and which way. */
  told(by: number, nth: number, dir: number, far: number, swing: Swing | undefined) { const w = swing && wavesOf(this.game).get(swing); if (!w || w.nth !== nth || w.told) return; w.told = true; w.by = by; reaches(w, far); w.dir = w.flight.dir = dir; this.meets(w); }
  /** Its hits show as the front that is drawn touches somebody. That one flies on between two pictures. */
  private meets({ by, nth, flight }: Wave) {
    const sin = Math.sin(flight.dir), cos = Math.cos(flight.dir);
    touchOf(this.game).flies(by, `wand ${nth}`, { dir: flight.dir, get ends() { return flight.at + flight.far / flight.speed * 1000; }, edge: now => {
      if (now < flight.at || !flight.drawn) return null;
      const on = flown(flight, now - flight.at) - flight.drawn.came; return flight.drawn.edge.map(({ x, z }) => ({ x: x + sin * on, z: z + cos * on }));
    } });
  }

  frame(now: number) {
    this.now = now;
    const waves = wavesOf(this.game); if (!waves.size && !this.grown.length && !this.meadow.some(([m]) => m!.visible)) return;
    for (const [swing, w] of waves) {
      const ms = now - w.flight.at, goes = w.flight.far / w.flight.speed * 1000; if (ms > goes + 260 || ms < -1500) { waves.delete(swing); continue; } if (ms < 0) continue;
      w.on = w.flight.far * braked(clamp(ms / goes), w.flight.brakes ?? 0); const over = clamp((ms - goes * 0.4) / (goes * 0.6 + 170));
      hush(w.quiet);
      if (!w.sent) { w.sent = true; const age = () => this.now - w.flight.at, front = () => (age() > goes ? null : { at: (u: number, behind?: number) => this.on(w, u, behind), dir: w.dir, speed: speedOf(w, age()), wide: this.on(w, 0).wide }), draw = (fx: Effects) => fx.surge(w.e, front, goes, { tall: w.size * WAND.tall, deep: w.size * WAND.deep }); elementsOf(this.game).drawn.push({ element: w.e ?? 'radiance', ms: goes, draw }); }
      if (!w.e) this.carries(w, over, speedOf(w, ms)); if (w.e === 'life' && over < 1 && ms < goes) this.sow(w, now);
    }
    hush(false);
    this.grow(now);
  }

  /** What lies in its way flies along inside it, and is left behind. */
  private carries(w: Wave, over: number, speed: number) {
    const { bits } = airOf(this.game), step = 1 / Math.max(0.05, CARRIES * WAND.leaves * w.flight.opens!.wide(w.on)); if (!bits || over > 0.6) return;
    for (; w.shed + step < w.on; w.shed += step) {
      const u = Math.random() * 1.7 - 0.85, { x, z } = this.on(w, u, 0.2 + 0.5 * Math.random()), leaf = Math.random() < 0.65;
      bits.throw(leaf ? 'leaf' : 'dust', 1, x, z, w.dir + 0.5 * w.turns, 0.4, speed * (leaf ? 0.5 : 0.25), leaf ? LEAVES : DUST, leaf ? 0.3 : 0.12, 0.2);
    }
  }

  private sow(w: Wave, now: number) {
    for (const step = 0.34; w.sown + step < w.on + 0.25; w.sown += step) {
      const { wide } = this.on(w, 0), many = fewer(Math.max(2, Math.round(wide * 1.3 * WAND.plants)));
      for (let i = 0; i < many; i++) {
        const u = ((i + 0.15 + 0.7 * Math.random()) / many * 2 - 1) * 0.95, { x, z } = this.on(w, u, w.on - w.sown + (Math.random() - 0.5) * step), flower = Math.random() < 0.3;
        this.grown.push({ kind: flower ? 1 + Number(Math.random() < 0.45) : 0, x, z, tall: (0.36 + 0.18 * Math.random()) * w.size * WAND.tall * (1 - 0.35 * u * u), turn: Math.random() * 6.283, lean: w.dir, at: now + Math.random() * 25, lasts: 330 + 170 * Math.random() + (flower ? 140 : 0) });
      }
    }
    if (this.grown.length > PLANTS * 2) this.grown.splice(0, this.grown.length - PLANTS * 2);
  }
  private grow(now: number) {
    this.grown = this.grown.filter(p => now < p.at + p.lasts); const n = plants.map(() => 0);
    for (const p of this.grown) {
      const age = now - p.at, k = n[p.kind]!; if (age < 0 || k >= PLANTS) continue; n[p.kind]!++;
      // It shoots up over its height, bows the way the wave went, swings back and sinks.
      const up = clamp(age / 95), over = up < 1 ? 1.18 * (1 - (1 - up) ** 2) : 1 + 0.18 * Math.exp(-(age - 95) / 60), gone = clamp((age - p.lasts + 190) / 190), high = Math.max(0.01, over * (1 - gone * gone)) * p.tall, wide = Math.max(0.01, Math.min(1, 0.3 + up) * (1 - gone ** 3)) * p.tall, lean = 0.62 * Math.exp(-age / 130) * Math.cos(age / 75) + 0.1;
      axis.set(Math.cos(p.lean), 0, -Math.sin(p.lean)); tip.setFromAxisAngle(axis, lean).multiply(spin.setFromAxisAngle(UP, p.turn));
      place.compose(v.set(p.x, aboveYou(p.x, p.z), p.z), tip, size3.set(wide, high, wide)); for (const m of this.meadow[p.kind]!) m.setMatrixAt(k, place);
    }
    this.meadow.forEach((both, kind) => { for (const m of both) { m.count = n[kind]!; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } });
  }
}

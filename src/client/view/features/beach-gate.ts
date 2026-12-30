// The gate of driftwood in the cliff at Ondalo's beach. Once somebody lifts its bar, it falls outward and lies there as a floor of logs. The rules are in rules/features/beach-gate.ts.
import * as THREE from 'three';
import { chance } from '../../../rules/forest';
import { clamp } from '../../../rules/numbers';
import { inWest } from '../../../rules/moved';
import { BEACH_GATE } from '../../../rules/trader-beach';
import { beachGateOf } from '../../beach-gate';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { join, put } from '../shapes';
import { soft, times, tube, type Three, type Tones } from '../soft';
import type { FeatureView, Near, Scene } from './scene';

const { half } = BEACH_GATE, LOGS = 11, REACH = 6;
/** Wood that the sea has bleached, and rope. */
const DRIFT: Tones = [0x9a8b7d, 0xd6c6ab, 0xf3e8d0], DARKER: Tones = [0x7f6f64, 0xb7a187, 0xdccbab], ROPE: Tones = [0x7a5a3c, 0xc79a62, 0xecc98f], SHELL: Tones = [0xb77f7c, 0xf2cdbb, 0xfff0e2];
/** Milliseconds: how long the bar takes to fall off, and then the gate. */
const BAR = 380, FALLS = 1050;
/** How far it turns until it lies on the ground, and how high its foot is then. */
const DOWN = Math.PI / 2 - 0.02;

const log = (points: readonly Three[], wide: number, tones: Tones, n: number) => soft(tube(points, t => wide * (1 - 0.16 * t + 0.07 * Math.sin(t * 9 + n * 2)), 12, 8), tones, c => { const grain = Math.sin(c.p.z * 46 + c.p.y * 3 + n) * Math.sin(c.p.x * 40 + n); times(c, 0.95 + 0.09 * grain); });
/** Logs side by side with uneven tops, two beams across, and rope around them. It stands across x, with the beach at -x. */
function gate() {
  const parts: THREE.BufferGeometry[] = [], each = half * 2 / LOGS;
  for (let i = 0; i < LOGS; i++) {
    const z = -half + (i + 0.5) * each, tall = 2.05 + 0.6 * chance(i, 1, 971), bend = 0.07 * (chance(i, 2, 971) - 0.5);
    parts.push(log([[0, -0.1, z], [0.03 * Math.sin(i * 2), tall * 0.45, z + bend], [0, tall, z - bend * 0.5]], each * (0.55 + 0.08 * chance(i, 3, 971)), chance(i, 4, 971) > 0.6 ? DARKER : DRIFT, i));
  }
  for (const y of [0.55, 1.55]) {
    for (const x of [-0.2, 0.2]) parts.push(log([[x, y - 0.05, -half + 0.05], [x, y + 0.03, 0], [x, y - 0.02, half - 0.05]], 0.085, DARKER, y * 7 + x));
    for (let i = 1; i < LOGS; i += 3) for (const k of [-0.05, 0.05]) parts.push(soft(put(new THREE.TorusGeometry(0.3, 0.026, 6, 18), [0, y, -half + (i + 0.5) * each + k], [0, 0, 0], [1, 0.5, 1]), ROPE));
  }
  // A string of shells on the side that the forest sees.
  for (let i = 0; i <= 8; i++) { const z = (i / 8 - 0.5) * 2.4, y = 1.28 - 0.22 * (1 - (z / 1.2) ** 2); parts.push(soft(put(new THREE.SphereGeometry(i % 2 ? 0.075 : 0.05, 10, 8), [0.3, y, z], [0, 0, 0], [0.5, 1, 1]), i % 2 ? SHELL : ROPE)); }
  return join(parts);
}
/** The thick log that bars it, and two that hold the gate at its sides. */
const bar = () => join([log([[0, 0, -half + 0.12], [0.04, 0.05, 0], [0, 0, half - 0.12]], 0.13, DRIFT, 3)]);
const posts = () => join([-1, 1].map(s => log([[-0.1, -0.1, s * (half + 0.12)], [0, 1.2, s * (half + 0.2)], [-0.05, 2.5, s * (half + 0.1)]], 0.23, DARKER, s * 4)));

class BeachGateScene implements Scene {
  readonly group = new THREE.Group();
  readonly grounded = true;
  readonly nudge = { x: 0, z: 0 };
  private batches: { gate: Batch; bar: Batch; posts: Batch } | null = null;
  /** When it was opened, if you saw that, and whether it was shut when you last looked. */
  private opened: number | null = null;
  private shut = false;
  private drawn = NaN;
  constructor(private readonly game: Game) {}
  welcome() { this.opened = null; this.shut = false; }
  frame(now: number, _elapsedMs: number, near?: Near) {
    const { nudge, group } = this, spot = inWest(this.game.land.map, BEACH_GATE), at = beachGateOf(this.game), shows = at !== null && (near?.(spot.x, spot.z, REACH) ?? true);
    nudge.x = nudge.z = 0; group.visible = shows;
    if (!at) return;
    const open = at.state.open === true;
    if (!open) { this.shut = true; this.opened = null; } else if (this.shut) { this.shut = false; this.opened = now; }
    if (!shows) return;
    if (!this.batches) { this.batches = { gate: new Batch(gate()), bar: new Batch(bar()), posts: new Batch(posts()) }; for (const b of Object.values(this.batches)) group.add(b.group); }
    const ms = !open ? 0 : this.opened === null ? Infinity : now - this.opened, off = clamp(ms / BAR), t = clamp((ms - BAR * 0.7) / FALLS), after = ms - BAR * 0.7 - FALLS;
    // It tips slowly, comes down hard, and bounces once.
    const bounce = after > 0 && after < 260 ? 0.05 * Math.sin(after / 260 * Math.PI) : 0, turn = DOWN * t ** 2.6 - bounce;
    if (after > 0 && after < 220) { const k = 0.05 * (1 - after / 220); nudge.x = Math.sin(now / 15) * k; nudge.z = Math.cos(now / 19) * k; }
    if (this.drawn === ms || (this.drawn > 1e5 && ms > 1e5)) return;
    this.drawn = ms;
    const { x, z } = spot, place = (dx: number, y: number, rz: number, dz = 0, ry = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')).setPosition(x + dx, y, z + dz);
    this.batches.gate.place([place(0, -0.03 * t, -turn)]);
    // The bar rolls off to the beach and stays there.
    this.batches.bar.place([place(-0.42 - 0.75 * off, 1.05 + (0.1 - 1.05) * off * off, 0, 0.5 * off, 0.35 * off)]);
    this.batches.posts.place([place(0, 0, 0)]);
  }
}
/** Its posts aren't drawn one by one: the gate is one piece. */
export const beachGate = { shapes: { beach_gate: { look: () => null, draw: () => ({}) } }, live: game => new BeachGateScene(game) } satisfies FeatureView;

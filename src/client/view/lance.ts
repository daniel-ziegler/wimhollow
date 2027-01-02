// A thrust that goes on by itself as light: a slim drop with a bright heart (stream.ts) that tears the air open behind it (ether.ts). Where it ends it runs out into its own point. The Silver Sword's last stab sends one (features/tiers.ts).
import * as THREE from 'three';
import { clamp, mix } from '../../rules/numbers';
import { Ether, GUST_LASTS } from './ether';
import { aboveYou } from './mountain/ground';
import { FACING } from './features/combat';
import { Stream, STREAM_STEPS } from './stream';

/** from, far: how far from x, z its head is when it sets off at `at`, and when it ends at `ends`. */
export interface LanceOf { x: number; z: number; dir: number; from: number; far: number; at: number; ends: number; /** Half of its width, in tiles. */ wide: number; seed: number; /** From its bright heart to its rim, as '#rrggbb'. */ colors: readonly [string, string, string] }
/** long: how long the drop is, in tiles. air: how wide the air tears open. fades: how long it takes to run out at its end, in milliseconds. */
export interface LanceLook { long: number; high: number; strong: number; air: number; fades: number }
/** So much further does its point still slide while it runs out, in tiles. */
const SLIDES = 0.35;
/** So far behind its point the air tears open. */
const BEHIND = 0.6;
const eye = new THREE.Vector3(), back = new THREE.Vector3(), front = new THREE.Vector3();
/** Those that nobody uses at the moment. */
const spare: { drop: Stream; air: Ether }[] = [];

/** How long one can be seen after it ended, in milliseconds. */
export const lanceLasts = ({ fades }: LanceLook) => Math.max(fades, GUST_LASTS * 1000);

export class Lance {
  private readonly parts = spare.pop() ?? Lance.fresh();
  constructor(private readonly group: THREE.Group) { group.add(this.parts.air.mesh, this.parts.drop.mesh); }
  private static fresh() { const drop = new Stream(false, true); drop.mesh.material.depthTest = true; return { drop, air: new Ether('gust', 8) }; }
  /** One picture of it. */
  show({ x, z, dir, from, far, at, ends, wide, seed, colors }: LanceOf, { long, high, strong, air, fades }: LanceLook, now: number) {
    const { drop, air: torn } = this.parts, sin = Math.sin(dir), cos = Math.cos(dir), time = Math.max(1, ends - at), speed = (far - from) / time * 1000, over = clamp((now - ends) / fades);
    const place = (out: THREE.Vector3, on: number) => { const px = x + sin * on, pz = z + cos * on; return out.set(px, aboveYou(px, pz) + high, pz); };
    eye.set(0, 0, -1).applyQuaternion(FACING);
    // At its end the tail runs into the point, which slides on a little and thins out.
    const head = mix(from, far, clamp((now - at) / time)) + SLIDES * (1 - (1 - over) ** 2), tail = mix(Math.max(from - 0.35, head - long), head, over ** 0.7);
    for (let i = 0; i < STREAM_STEPS; i++) place(drop.way[i]!, mix(head, tail, i / (STREAM_STEPS - 1)));
    drop.show(wide * (1 - 0.75 * over), eye, now, strong * (1 - over ** 3), colors);
    // The air stays where it was torn and comes apart there, so it goes by the time alone.
    torn.show(place(back, from - 0.5), place(front, far + SLIDES - 0.1), wide * air, eye, { much: strong, seed, now, on: 0.5 - BEHIND + speed * (now - at) / 1000, speed, glow: colors[1], core: colors[0] });
  }
  end() { const { drop, air } = this.parts; drop.mesh.visible = false; air.mesh.visible = false; this.group.remove(drop.mesh, air.mesh); spare.push(this.parts); }
}

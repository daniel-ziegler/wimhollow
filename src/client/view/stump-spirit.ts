// The old spirit on its hollow stump: its parts, made ahead by concept/stump-spirit/ (`npm run stump-spirit`), and how they move: it sleeps, startles, grumbles, drinks and looks at you.
import * as THREE from 'three';
import { known } from './settle';
import type { Mood } from '../stump-spirit';
import { inkFill, inkLine, marks, PERSON, shadow, SOLID } from './ink';
import { unpack, type Layer } from './packed';
import url from './stump-spirit.bin?url';

const { sin, cos, min, max, PI } = Math, clamp = (v: number) => min(1, max(0, v)), ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const HANGS = ['hang0', 'hang1', 'hang2', 'hang3', 'hang4', 'hang5'] as const, EYES = ['shut', 'half', 'wide'] as const;
type Part = 'stump' | 'boughs' | 'shelves' | 'body' | 'head' | 'brows' | 'rests' | 'lifts' | 'bowl' | 'soup' | 'pour' | 'mouth' | 'z' | (typeof HANGS)[number] | (typeof EYES)[number];
/** How tall it is with its stump, and how wide the stump is from its middle. */
export const SPIRIT = { tall: 2.5, wide: 1.6 } as const;
/** How long it jumps when it is woken, and how long it takes to drink, in milliseconds. */
export const STARTLES_MS = 1150, DRINKS_MS = 5200;
const Z = 3;
/** Its startled jump: when it leaves the stump, when it is back on it, and when the small second hop ends, in milliseconds, and how high both go. */
const JUMP = { from: 90, lands: 620, ends: 860, high: 0.85, again: 0.16 } as const;
/** How it drinks, in milliseconds: the bowl goes up from its lap, its lip meets the mouth, three gulps tilt it further each time, and the empty bowl comes down again. */
const DRINK = { lifts: 420, meets: 1250, gulps: [1550, 2350, 3150], ends: 4000, down: 4750 } as const;
/** Its mouth, and its lower lip, from where its head turns. The edge of the bowl that meets the lip, from the middle of its foot. How far in front of the shoulders the hands hold it, and how far down it is in its lap, as a turn of the arms. */
const MOUTH = [0, -0.015, 0.425] as const, LIP = [0, -0.05, 0.475] as const, EDGE = [0, 0.165, -0.205] as const, GRIP = 0.64, LAP = 0.5, HELD = 0.09;
const lip = new THREE.Vector3(), low = new THREE.Vector3(), edge = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
const arcOf = (ms: number, from: number, to: number) => { const t = (ms - from) / (to - from); return t > 0 && t < 1 ? 4 * t * (1 - t) : 0; };

let paints: readonly (readonly [THREE.ShaderMaterial, number])[] | null = null;
function meshes(shape: THREE.BufferGeometry, falls: boolean) {
  const what = marks(PERSON | SOLID);
  paints ??= [[shadow, 0], [inkFill(what), 1], [inkLine(what, true), 1]];
  return (falls ? paints : paints.slice(1)).map(([paint, order]) => { const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = order; mesh.frustumCulled = false; return mesh; });
}
/** Swings back to where it hangs, or springs to what it is pulled to. */
class Swing { x = 0; v = 0; constructor(readonly firm: number, readonly calm: number) {} go(to: number, dt: number) { this.v += ((to - this.x) * this.firm ** 2 - 2 * this.calm * this.firm * this.v) * dt; return this.x += this.v * dt; } }

export class StumpSpirit {
  readonly group = known(new THREE.Group(), 'Burlwick');
  private readonly at = {} as Record<Part, THREE.Group>; private readonly zs: THREE.Group[] = [];
  private asked = false; whole = false;
  private readonly nod = new Swing(6, 0.75); private readonly turn = new Swing(7, 0.7); private readonly side = new Swing(6, 0.8); private readonly brow = new Swing(16, 0.6); private readonly hop = new Swing(15, 0.42); private readonly arms = new Swing(9, 0.9);
  private readonly sways = HANGS.map((_, i) => new Swing(5.2 + i * 0.5, 0.09)); private last = 0;
  /** How high the head and the arms are when nothing moves. */
  private high = { head: 0, arms: 0, body: 0 };

  async load() {
    if (this.asked) return;
    this.asked = true;
    try {
      const answer = await fetch(url);
      if (!answer.ok) throw new Error(String(answer.status));
      const file = await answer.arrayBuffer(), long = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) as Record<Part, { at: [number, number, number]; solid: Layer }>;
      const put = (part: Part, to: THREE.Object3D) => { const { at, solid } = head[part], g = this.at[part] = new THREE.Group(), from = to === this.group ? [0, 0, 0] : head.head.at; g.position.set(at[0] - from[0]!, at[1] - from[1]!, at[2] - from[2]!); g.add(...meshes(unpack(file, 4 + long, solid), !['shut', 'half', 'wide', 'brows', 'soup', 'pour', 'mouth', 'z'].includes(part))); to.add(g); return g; };
      for (const part of ['stump', 'boughs', 'shelves', 'body', 'head', 'rests', 'lifts'] as const) put(part, this.group);
      const { head: on } = this.at;
      for (const part of [...EYES, 'brows', 'mouth', ...HANGS] as const) put(part, on);
      const bowl = put('bowl', this.group); this.at.mouth.position.set(...MOUTH); this.at.mouth.visible = false;
      for (const part of ['soup', 'pour'] as const) bowl.add(put(part, this.group));
      this.at.pour.position.set(EDGE[0], EDGE[1] + 0.012, EDGE[2]);
      const z = put('z', this.group); this.zs.push(z); for (let i = 1; i < Z; i++) { const more = z.clone(); this.zs.push(more); this.group.add(more); }
      this.high = { head: on.position.y, arms: this.at.lifts.position.y, body: this.at.body.position.y };
      this.whole = true;
    } catch { setTimeout(() => { this.asked = false; }, 5000); }
  }
  /** ms: for how long it has been in this mood. */
  frame(now: number, mood: Mood, ms: number) {
    const s = now / 1000, dt = min(0.04, max(0.001, (now - this.last) / 1000)), { at, high } = this, sleeps = mood === 'asleep', { body, head, brows, rests, lifts, bowl } = at; this.last = now;
    // Asleep, its head hangs down on its chest and slowly rises and sinks with its breath.
    const breath = sin(s * (sleeps ? 1.15 : 1.9)), shock = mood === 'startles' ? 1 - ease(ms / STARTLES_MS) : 0, grumbles = mood === 'angry' ? 1 : 0;
    // near: how close the bowl is to its mouth, from 0 in its lap. tilt: how far the bowl is tipped. gulps: 1 at the height of each gulp.
    const t = mood === 'drinks' ? ms : 0, near = ease((t - DRINK.lifts) / (DRINK.meets - DRINK.lifts)) * (1 - ease((t - DRINK.ends - 150) / (DRINK.down - DRINK.ends - 150))), drunk = clamp((t - DRINK.gulps[0]) / (DRINK.ends - DRINK.gulps[0]));
    const sips = ease((t - DRINK.meets + 150) / 300) * (1 - ease((t - DRINK.ends + 100) / 300)), tilt = (0.16 * near + 0.24 * DRINK.gulps.reduce((sum, at) => sum + ease((t - at + 250) / 420), 0)) * (1 - ease((t - DRINK.ends + 50) / 400)), gulp = max(...DRINK.gulps.map(at => arcOf(t, at + 200, at + 620)));
    // It ducks, flies up with its arms, and lands with a bump and one more hop.
    const leaps = mood === 'startles' ? JUMP.high * arcOf(ms, JUMP.from, JUMP.lands) + JUMP.again * arcOf(ms, JUMP.lands, JUMP.ends) : 0, flung = mood === 'startles' ? arcOf(ms, JUMP.from, JUMP.lands + 120) ** 0.6 : 0;
    if (mood === 'startles' && (ms < 60 || (ms > JUMP.lands && ms < JUMP.lands + 40))) this.hop.v = -2.4;
    const nod = this.nod.go(sleeps ? 0.3 + 0.045 * breath : mood === 'startles' ? -0.16 : mood === 'looks' ? 0.2 : mood === 'calls' ? -0.1 : grumbles ? 0.1 : 0.03 + 0.1 * near * (1 - sips) - (0.1 + 0.3 * drunk) * sips + 0.05 * gulp, dt);
    const turn = this.turn.go(mood === 'angry' ? 0.2 * sin(ms / 170) * clamp(1.6 - ms / 1500) : mood === 'calls' ? 0.38 : 0, dt), side = this.side.go(sleeps ? 0.16 : mood === 'looks' ? 0.13 : 0, dt), hop = this.hop.go(0, dt);
    const lifted = this.arms.go(t > 200 && t < DRINK.down + 80 ? 1 : 0, dt), up = max(0, hop) * 0.95 + leaps, tall = 1 + 0.016 * breath * (sleeps ? 1.5 : 1) - min(0, hop) * -0.25;
    body.scale.set(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall)); body.position.y = high.body + up;
    head.position.y = high.head + up + (tall - 1) * 0.5; head.rotation.set(nod, turn, side + shock * 0.05 * sin(ms / 28), 'YXZ');
    at.shut.visible = sleeps || sips > 0.5; at.wide.visible = !at.shut.visible && (mood === 'startles' || (mood === 'looks' && ms < 1100)); at.half.visible = !at.shut.visible && !at.wide.visible;
    // It blinks slowly now and then.
    if (at.half.visible && s % 4.7 < 0.14) { at.half.visible = false; at.shut.visible = true; }
    brows.position.y = this.brow.go(mood === 'startles' ? 0.055 : grumbles ? -0.04 : mood === 'looks' ? 0.03 : sips ? 0.02 : 0, dt);
    rests.visible = lifted < 0.5; lifts.visible = !rests.visible; bowl.visible = lifts.visible;
    // The one pair of arms goes up a little before the other takes over, so that it is one movement.
    rests.rotation.x = -0.55 * lifted - 1.15 * flung; rests.position.y = high.arms + up;
    const { soup, pour, mouth } = at, open = ease((t - DRINK.meets + 350) / 300) * (1 - ease((t - DRINK.ends - 50) / 250));
    mouth.visible = open > 0.02; mouth.scale.set(0.75 + 0.25 * open, max(0.05, open * (1 - 0.3 * gulp)), 1);
    if (bowl.visible) {
      // Its edge goes to the lower lip and stays there while the bowl tips. The hands go where the bowl is.
      lip.set(...LIP).applyEuler(head.rotation).add(head.position); edge.set(...EDGE).applyAxisAngle(X, -tilt); lip.sub(edge);
      low.set(0, high.arms - GRIP * sin(LAP) - HELD, rests.position.z + GRIP * cos(LAP));
      bowl.position.lerpVectors(low, lip, near); bowl.position.z += 0.1 * sin(PI * near); bowl.rotation.x = -tilt;
      const y = bowl.position.y + HELD * cos(tilt), z = bowl.position.z - HELD * sin(tilt), turned = Math.atan2(high.arms - y, z - rests.position.z);
      lifts.rotation.x = turned; lifts.position.set(0, y + GRIP * sin(turned), z - GRIP * cos(turned));
      // The soup sinks, stays closer to level than the bowl, and gathers at the edge that it runs over.
      const left = 1 - 0.95 * drunk, size = 0.1 + 0.078 * left;
      soup.visible = drunk < 0.97; soup.position.set(0, 0.052 + 0.075 * left, -0.05 * tilt); soup.rotation.x = 0.3 * tilt; soup.scale.set(size, 1, size);
      pour.visible = tilt > 0.3 && soup.visible; pour.scale.set(1.5 + 0.3 * gulp, 1, 1);
    }
    at.boughs.rotation.set(0.008 * sin(s * 0.9), 0, 0.014 * sin(s * 0.7 + 1));
    HANGS.forEach((name, i) => { const sway = this.sways[i]!; sway.v += (this.turn.v * 0.5 + this.hop.v * 0.35 * (i % 2 ? 1 : -1)) * dt * 9; const x = sway.go(0.025 * sin(s * 1.1 + i * 1.7), dt); at[name].rotation.set(-nod * 0.8 + x * 0.4, 0, -side + max(-0.7, min(0.7, x))); });
    // Letters of sleep rise over it, one after the other.
    this.zs.forEach((z, i) => { const t = (s * 0.27 + i / Z) % 1, size = 0.2 * sin(PI * t) ** 0.6 * (0.45 + 0.75 * t); z.visible = sleeps && size > 0.01; z.scale.setScalar(max(size, 1e-3)); z.position.set(0.55 + 0.5 * t + 0.08 * sin(t * 7 + i), 1.75 + 1.15 * t, 0.55); z.rotation.set(-0.5, 0, 0.18 * cos(t * 5 + i)); });
  }
}

// The Wooden Sickle's flight as it was until 30 December 2026: a spinning picture of it, apart from the one in the hand. Only for comparing it with the one in sickle-flight.ts (HURL in moves/hurl.ts), and to be taken out once that is decided.
import * as THREE from 'three';
import { SICKLES, type SickleId } from '../../rules/crops';
import type { Element } from '../../rules/features/build';
import { THROW, throwPace, type RightNews } from '../../rules/features/right-clicks';
import { fightOf } from '../fight';
import type { Game } from '../game';
import { harvestSickle } from './gear/worn';
import { Batch } from './ink';
import { FLIES } from './sickle-flight';
import { tintOf } from './wind/looks';
import { airOf, type RibbonPoint } from './wind/wind';

/** Its middle, which it spins around: the top of the blade and the end of the grip are just as far from there, so that both run along one circle. BLADE and GRIP: where on it they are. */
const MIDDLE = [0.12, 0.55] as const, REACH = 0.66, BLADE = 1.48, GRIP = -1.72;
/** It spins parallel to the ground, like everything that lies flat here, so its circle looks wider than high. */
const FLAT = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));
/** It is drawn a little behind where it is, by so many milliseconds, which rounds off its way. */
const SOFT = 28;
interface Flight { by: number; element: Element | null; dir: number; at: THREE.Vector3; /** Where it is drawn. */ shown: THREE.Vector3; since: number; /** When it turned around. */ home: number | null; left: number }


export class SicklesBefore {
  readonly group = new THREE.Group();
  private readonly flights = new Map<number, Flight>(); private was = 0;
  private readonly kinds = Object.keys(SICKLES) as SickleId[];
  private readonly spinning = new Map(this.kinds.map(kind => [kind, new Batch(harvestSickle(kind).solid!.translate(-MIDDLE[0], -MIDDLE[1], 0))]));
  constructor(private readonly game: Game) { this.group.add(...[...this.spinning.values()].map(b => b.group)); }
  /** Where the hand is that throws and catches it. */
  private handOf(id: number) { const person = this.game.people.get(id); return person ? new THREE.Vector3(person.shown.x + Math.sin(person.shown.facing) * 0.3, FLIES.high, person.shown.z + Math.cos(person.shown.facing) * 0.3) : null; }
  clear() { for (const id of [...this.flights.keys()]) this.end(id, false); }
  end(id: number, caught: boolean) {
    const person = this.game.people.get(id), flight = this.flights.get(id), fight = fightOf(this.game); if (!flight) return;
    this.flights.delete(id); fight.away.delete(id);
    if (person) person.empty = false;
    if (caught && person) fight.note({ t: 'caught', by: id, x: person.shown.x, z: person.shown.z });
  }
  out(m: RightNews & { t: 'out' }, now: number) {
    const hand = this.handOf(m.by) ?? new THREE.Vector3(m.x, FLIES.high, m.z);
    this.flights.set(m.by, { by: m.by, element: m.element, dir: m.dir, at: new THREE.Vector3(m.x, FLIES.high, m.z), shown: hand, since: now, home: null, left: THROW.far * fightOf(this.game).bigOf(m.by) });
  }
  home(by: number, now: number) { const flight = this.flights.get(by); if (flight) flight.home = now; }
  frame(now: number) {
    const { game, flights, kinds, spinning } = this, turn = new THREE.Quaternion(), spot = new THREE.Vector3();
    const seconds = Math.min(0.1, (now - this.was) / 1000), air = airOf(game), placed = new Map<SickleId, THREE.Matrix4[]>(kinds.map(kind => [kind, []])); this.was = now;
    for (const flight of [...flights.values()]) {
      const person = game.people.get(flight.by), hand = this.handOf(flight.by);
      if (!person || !hand) { this.end(flight.by, false); continue; }
      person.empty = true;
      const pace = throwPace(flight.left, flight.home === null ? null : now - flight.home) * seconds;
      if (flight.home === null) {
        const far = Math.min(flight.left, pace); flight.left -= far;
        if (!game.land.stopsShot(flight.at.x + Math.sin(flight.dir) * far, flight.at.z + Math.cos(flight.dir) * far, 0.05)) { flight.at.x += Math.sin(flight.dir) * far; flight.at.z += Math.cos(flight.dir) * far; }
      } else { const way = hand.clone().sub(flight.at), far = way.length(); if (far > 0.05) flight.at.addScaledVector(way, Math.min(1, pace / far)); }
      flight.at.y = FLIES.high;
      const { shown } = flight, spin = -(now - flight.since) / 1000 * FLIES.turns * Math.PI * 2, reach = REACH * FLIES.size;
      shown.lerp(flight.at, 1 - Math.exp(-seconds * 1000 / SOFT));
      placed.get(person.sharp ?? 'harvest_sickle')!.push(new THREE.Matrix4().compose(shown, turn.setFromAxisAngle(spot.set(0, 0, 1), spin).premultiply(FLAT), new THREE.Vector3().setScalar(FLIES.size)));
      // Its edge goes first. What the blade and the end of the grip draw behind them are parts of one circle around its middle, and go along with it.
      const arc = Math.min(FLIES.trail / 180 * Math.PI, -spin); if (arc < 0.2 || FLIES.strong <= 0) continue;
      for (const [end, wide, strong] of [[BLADE, 0.15, 1], [GRIP, 0.09, 0.7]] as const) {
        const points = Array.from({ length: 33 }, (_, i): RibbonPoint => { const k = i / 32, a = end + spin + arc * (1 - k); return { p: new THREE.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(reach).applyQuaternion(FLAT).add(shown), gone: arc * reach * k, age: (1 - k) * 0.45, wide: wide * FLIES.size * (0.25 + 0.75 * k) }; });
        air.ribbon(points, FLIES.strong * strong, 0.3, tintOf('harvest_sickle', flight.element));
      }
    }
    for (const [kind, batch] of spinning) batch.place(placed.get(kind)!);
  }
}

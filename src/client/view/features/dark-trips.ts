// Whoever dashes with a weapon of nightglass comes apart into the dark, a streak of it goes along their way, and they come out of it where they stop. The Nightglass Daggers and the Nightglass Shield have this, each with its own numbers.
import * as THREE from 'three';
import type { Game } from '../../game';
import { fightOf } from '../../fight';
import { NIGHT_RIM, NIGHT_SMOKE } from '../../makings/nightglass';
import { PIECES } from '../../makings/matter';
import { Bits } from './bits';
import { ribbon } from './dash';

/** goes: time to vanish. comes: when they come out again, and back: how long that takes. fade: how long the streak stays after that. All in milliseconds. wide: of the streak. smoke: puffs of dark. */
export interface TripLook { goes: number; comes: number; back: number; wide: number; fade: number; smoke: number }
interface Trip { ms: number; from: { x: number; z: number }; out: boolean; streak: THREE.Group; look: TripLook; comes: number }
/** One picture counts for so many milliseconds at most. The whole dash can fall into one that hangs, and its streak would be over before anybody saw it. */
const PICTURE = 50;
const SPLINTER = { ...PIECES.chip, up: [0.6, 2.6], falls: 9, drag: 3.2, life: [0.26, 0.42], size: [0.055, 0.1], shape: [0.45, 0.2, 3] } as const;

export class DarkTrips {
  readonly group = new THREE.Group();
  private readonly trips = new Map<number, Trip>();
  private readonly bits = new Bits();
  private last = 0;
  constructor(private readonly game: Game) { this.group.add(this.bits.mesh); }
  puff({ x, z }: { x: number; z: number }, many: number) { for (const [y, wide] of [[0.25, 0.3], [0.7, 0.25], [1.1, 0.15]] as const) this.bits.throw('dust', Math.ceil(many / 3), x, z, 0, Math.PI, 1.3, NIGHT_SMOKE, y + 0.05, wide); }
  /** Dark that is torn along this way. */
  drags({ x, z }: { x: number; z: number }, dir: number, many: number) { this.bits.throw('dust', many, x, z, dir, 0.5, 2.6, NIGHT_SMOKE, 0.55, 0.25); }
  /** Splinters of glass that fly on along a blow. */
  shards({ x, z }: { x: number; z: number }, dir: number, colors: readonly number[], high: number) { this.bits.fling(SPLINTER, 9, x, z, dir, 0.75, 6.5, colors, high, 0.15); }
  /** One tile long, with its front at its place, flat above the ground. Whoever asks for it moves it and drops it. */
  streak() { const streak = new THREE.Group(); streak.add(ribbon(0.34, NIGHT_SMOKE[0], 1), ribbon(0.13, NIGHT_RIM, 2)); streak.visible = false; this.group.add(streak); return streak; }
  drop(streak: THREE.Group) { this.group.remove(streak); for (const mesh of streak.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) { mesh.geometry.dispose(); mesh.material.dispose(); } }
  private end(who: number) { const trip = this.trips.get(who); if (trip) { this.drop(trip.streak); this.trips.delete(who); } }
  /** Call as their dash begins. lasts: how long it takes, if that isn't always the same. */
  begin(who: number, look: TripLook, lasts = look.comes) {
    const at = this.game.people.get(who)?.shown; if (!at) return;
    this.end(who);
    // Where it began, and not where they are in this picture, which may be the end of it already.
    const { x, z } = fightOf(this.game).leftFrom.get(who) ?? at; this.trips.set(who, { ms: 0, from: { x, z }, out: false, streak: this.streak(), look, comes: lasts }); this.puff({ x, z }, look.smoke);
  }
  frame(now: number) {
    const past = Math.min(PICTURE, now - this.last); this.last = now;
    for (const [who, trip] of this.trips) {
      const person = this.game.people.get(who), { look, ms, comes } = trip, over = Math.max(0, ms - comes) / look.fade;
      if (!person || over >= 1) { this.end(who); continue; }
      const { x, z } = person.shown, dx = x - trip.from.x, dz = z - trip.from.z, far = Math.hypot(dx, dz);
      trip.streak.visible = far > 0.3; trip.streak.position.set(x, 0.55, z); trip.streak.rotation.y = Math.atan2(dx, dz); trip.streak.scale.set((1 - over) ** 1.5 * look.wide, 1, far * (1 - over * 0.6));
      if (!trip.out && ms >= comes) { trip.out = true; this.puff({ x, z }, look.smoke); }
      const gone = ms < comes ? Math.min(1, ms / look.goes) : Math.max(0, 1 - (ms - comes) / look.back);
      if (gone > 0) person.pose = { ...person.pose, gone, goneTo: NIGHT_SMOKE[1] };
      trip.ms += past;
    }
    this.bits.frame(past / 1000);
  }
}

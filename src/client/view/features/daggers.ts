// Draws the right click of the Nightglass Daggers: they come apart into the dark, a streak of it goes through the enemy, and they come out of it behind.
import * as THREE from 'three';
import type { Game } from '../../game';
import { NIGHT_RIM, NIGHT_SMOKE } from '../../makings/nightglass';
import { DAGGERS } from '../../../rules/features/dagger-rounds';
import { WEAPONS } from '../../../rules/features/combat';
import { fightOf } from '../../fight';
import { tuned } from '../../tune';
import { Bits } from './bits';
import { ribbon } from './dash';
import type { FeatureView, Scene } from './scene';

const LOOK = tuned('nightglass_daggers', 'Vanishing', { goes: 40, comes: 120, back: 45, wide: 1, fade: 260, smoke: 9 }, { goes: ['Time to vanish, ms', 10, 200], comes: ['Comes out after, ms', 50, 300], back: ['Time to come out, ms', 10, 300], wide: ['Width of the streak', 0, 4], fade: ['The streak fades in, ms', 30, 1000], smoke: ['Puffs of dark', 0, 30] });
/** In the first round they came out a little later. */
const BEFORE = { ...LOOK, goes: 45, comes: 150, back: 90 };
const DARK = NIGHT_SMOKE;
interface Trip { at: number; from: { x: number; z: number }; out: boolean; streak: THREE.Group }

class DaggerScene implements Scene {
  readonly group = new THREE.Group();
  private readonly trips = new Map<number, Trip>();
  private readonly bits = new Bits();
  private last = 0;
  constructor(private readonly game: Game) { this.group.add(this.bits.mesh); }
  private end(who: number) {
    const trip = this.trips.get(who); if (!trip) return;
    this.group.remove(trip.streak); for (const mesh of trip.streak.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    this.trips.delete(who);
  }
  private puff({ x, z }: { x: number; z: number }, many: number) { for (const [y, wide] of [[0.25, 0.3], [0.7, 0.25], [1.1, 0.15]] as const) this.bits.throw('dust', Math.ceil(many / 3), x, z, 0, Math.PI, 1.3, DARK, y + 0.05, wide); }
  frame(now: number) {
    const look = DAGGERS.round === 1 ? BEFORE : LOOK;
    const { game } = this, seconds = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    for (const h of fightOf(game).happened) {
      if (h.t !== 'swing' || h.weapon !== 'nightglass_daggers' || h.move !== WEAPONS.nightglass_daggers.moves.length) continue;
      const person = game.people.get(h.who); if (!person) continue;
      this.end(h.who);
      const streak = new THREE.Group(); streak.add(ribbon(0.34, DARK[0]!, 1), ribbon(0.13, NIGHT_RIM, 2)); streak.visible = false; this.group.add(streak);
      const { x, z } = person.shown; this.trips.set(h.who, { at: now, from: { x, z }, out: false, streak }); this.puff({ x, z }, look.smoke);
    }
    for (const [who, trip] of this.trips) {
      const person = game.people.get(who), ms = now - trip.at, over = Math.max(0, ms - look.comes) / look.fade;
      if (!person || over >= 1) { this.end(who); continue; }
      const { x, z } = person.shown, dx = x - trip.from.x, dz = z - trip.from.z, far = Math.hypot(dx, dz);
      trip.streak.visible = far > 0.3; trip.streak.position.set(x, 0.55, z); trip.streak.rotation.y = Math.atan2(dx, dz); trip.streak.scale.set((1 - over) ** 1.5 * look.wide, 1, far * (1 - over * 0.6));
      if (!trip.out && ms >= look.comes) { trip.out = true; this.puff({ x, z }, look.smoke); }
      const gone = ms < look.comes ? Math.min(1, ms / look.goes) : Math.max(0, 1 - (ms - look.comes) / look.back);
      if (gone > 0) person.pose = { ...person.pose, gone, goneTo: DARK[1]! };
    }
    this.bits.frame(seconds);
  }
}
export const daggers = { live: game => new DaggerScene(game) } satisfies FeatureView;

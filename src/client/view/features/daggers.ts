// Draws the right click of the Nightglass Daggers. A figure of them stands there, which echoes.ts draws, with a puff of dark as it comes and goes. As they dash to it, they come apart into the dark, a streak of it goes through the enemy, and they come out of it where it stood.
import * as THREE from 'three';
import type { Game } from '../../game';
import { NIGHT_RIM, NIGHT_SMOKE } from '../../makings/nightglass';
import { FIGURE, TURNS, type DaggerNews } from '../../../rules/features/daggers';
import { goneAt, isThere, whereIs } from '../../../rules/features/sent';
import { fightOf } from '../../fight';
import { sentOf } from '../../sent';
import { tuned } from '../../tune';
import { Bits } from './bits';
import { ribbon } from './dash';
import type { FeatureView, Scene } from './scene';

const LOOK = tuned('nightglass_daggers', 'Vanishing', { goes: 40, comes: 120, back: 45, wide: 1, fade: 260, smoke: 9 }, { goes: ['Time to vanish, ms', 10, 200], comes: ['Comes out after, ms', 50, 300], back: ['Time to come out, ms', 10, 300], wide: ['Width of the streak', 0, 4], fade: ['The streak fades in, ms', 30, 1000], smoke: ['Puffs of dark', 0, 30] });
const DARK = NIGHT_SMOKE;
interface Trip { at: number; from: { x: number; z: number }; out: boolean; streak: THREE.Group }

class DaggerScene implements Scene {
  readonly group = new THREE.Group();
  private readonly trips = new Map<number, Trip>();
  private readonly bits = new Bits();
  /** Whose figure is out, where, and whether it stands. */
  private readonly figures = new Map<number, { x: number; z: number; stands: boolean; over: number }>();
  private last = 0;
  constructor(private readonly game: Game) { this.group.add(this.bits.mesh); }
  private end(who: number) {
    const trip = this.trips.get(who); if (!trip) return;
    this.group.remove(trip.streak); for (const mesh of trip.streak.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    this.trips.delete(who);
  }
  private puff({ x, z }: { x: number; z: number }, many: number) { for (const [y, wide] of [[0.25, 0.3], [0.7, 0.25], [1.1, 0.15]] as const) this.bits.throw('dust', Math.ceil(many / 3), x, z, 0, Math.PI, 1.3, DARK, y + 0.05, wide); }
  /** Your own goes at once, and your dash has begun. */
  news(heard: unknown) {
    const m = heard as DaggerNews, { game } = this, now = performance.now(), out = sentOf(game); if (m.by === game.you) return;
    if (m.t !== 'sends') out.delete(m.by);
    else { out.set(m.by, { item: 'nightglass_daggers', from: { x: m.x, z: m.z }, dir: m.dir, far: m.far, off: now, own: FIGURE }); fightOf(game).note({ t: 'sends', by: m.by, x: m.x, z: m.z, dir: m.dir, n: 0 }); }
  }
  private comeAndGo(now: number) {
    const { figures } = this, out = sentOf(this.game);
    for (const [who, sent] of out) {
      if (sent.item !== 'nightglass_daggers') continue;
      const at = whereIs(sent, now), had = figures.get(who), stands = isThere(sent, now);
      if (!had) this.puff(sent.from, LOOK.smoke / 2); if (stands && !had?.stands) this.puff(at, LOOK.smoke / 2);
      figures.set(who, { ...at, stands, over: goneAt(sent) });
    }
    for (const [who, at] of figures) if (out.get(who)?.item !== 'nightglass_daggers') { figures.delete(who); if (now >= at.over - 50) this.puff(at, LOOK.smoke); }
  }
  frame(now: number) {
    this.comeAndGo(now);
    const look = LOOK;
    const { game } = this, seconds = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    for (const h of fightOf(game).happened) {
      if (h.t !== 'swing' || h.weapon !== 'nightglass_daggers' || h.move !== TURNS[0]) continue;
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

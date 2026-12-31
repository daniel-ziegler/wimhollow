// Draws the right click of the Nightglass Daggers. A figure of them stands there, which echoes.ts draws, with a puff of dark as it comes and goes. As they dash to it, they come apart into the dark, a streak of it goes through the enemy, and they come out of it where it stood.
import type * as THREE from 'three';
import type { Game } from '../../game';
import { FIGURE, TURNS, type DaggerNews } from '../../../rules/features/daggers';
import { goneAt, isThere, whereIs } from '../../../rules/features/sent';
import { fightOf } from '../../fight';
import { sentOf } from '../../sent';
import { tuned } from '../../tune';
import { DarkTrips } from './dark-trips';
import type { FeatureView, Scene } from './scene';

const LOOK = tuned('nightglass_daggers', 'Vanishing', { goes: 40, comes: 120, back: 45, wide: 1, fade: 260, smoke: 9 }, { goes: ['Time to vanish, ms', 10, 200], comes: ['Comes out after, ms', 50, 300], back: ['Time to come out, ms', 10, 300], wide: ['Width of the streak', 0, 4], fade: ['The streak fades in, ms', 30, 1000], smoke: ['Puffs of dark', 0, 30] });

class DaggerScene implements Scene {
  private readonly trips: DarkTrips;
  readonly group: THREE.Group;
  /** Whose figure is out, where, and whether it stands. */
  private readonly figures = new Map<number, { x: number; z: number; stands: boolean; over: number }>();
  constructor(private readonly game: Game) { this.trips = new DarkTrips(game); this.group = this.trips.group; }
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
      if (!had) this.trips.puff(sent.from, LOOK.smoke / 2); if (stands && !had?.stands) this.trips.puff(at, LOOK.smoke / 2);
      figures.set(who, { ...at, stands, over: goneAt(sent) });
    }
    for (const [who, at] of figures) if (out.get(who)?.item !== 'nightglass_daggers') { figures.delete(who); if (now >= at.over - 50) this.trips.puff(at, LOOK.smoke); }
  }
  frame(now: number) {
    this.comeAndGo(now);
    for (const h of fightOf(this.game).happened) if (h.t === 'swing' && h.weapon === 'nightglass_daggers' && h.move === TURNS[0]) this.trips.begin(h.who, LOOK);
    this.trips.frame(now);
  }
}
export const daggers = { live: game => new DaggerScene(game) } satisfies FeatureView;

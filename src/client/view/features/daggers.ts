// Draws the right click of the Nightglass Daggers. A figure of them stands there, which echoes.ts draws, with a puff of dark as it comes and goes. As they switch places with it, both come apart into the dark, a streak of it goes from one to the other, and they come out of it where it stood.
import type * as THREE from 'three';
import type { Game } from '../../game';
import { FIGURE, SWITCHES, type DaggerNews } from '../../../rules/features/daggers';
import { goneAt, isThere, whereIs, type Sent } from '../../../rules/features/sent';
import { fightOf } from '../../fight';
import { sentOf } from '../../sent';
import { tuned } from '../../tune';
import { DarkTrips } from './dark-trips';
import type { FeatureView, Scene } from './scene';

const LOOK = tuned('nightglass_daggers', 'Vanishing', { goes: 20, comes: 30, back: 60, wide: 1, fade: 260, smoke: 9 }, { goes: ['Time to vanish, ms', 10, 200], comes: ['Comes out after, ms', 50, 300], back: ['Time to come out, ms', 10, 300], wide: ['Width of the streak', 0, 4], fade: ['The streak fades in, ms', 30, 1000], smoke: ['Puffs of dark', 0, 30] });

/** So long at most the news of a friend's steps comes after the news that they switched, in milliseconds. */
const SOON = 130;

class DaggerScene implements Scene {
  private readonly trips: DarkTrips;
  readonly group: THREE.Group;
  /** Whose figure is out, where, and whether it stands. */
  private readonly figures = new Map<number, { x: number; z: number; stands: boolean; over: number }>();
  private later: { at: number; who: number; next: Sent }[] = [];
  constructor(private readonly game: Game) { this.trips = new DarkTrips(game); this.group = this.trips.group; }
  /** Your own goes at once, and your dash has begun. */
  news(heard: unknown) {
    const m = heard as DaggerNews, { game } = this, now = performance.now(), out = sentOf(game), yours = m.by === game.you, had = out.get(m.by);
    if (m.t === 'switches') {
      const next = { item: 'nightglass_daggers', from: { x: m.x, z: m.z }, dir: had?.dir ?? 0, far: 0, off: now + m.ms - FIGURE.stays, own: FIGURE, story: m.story, switches: m.left } as const;
      // Yours has switched already, and only comes along if the server knows better. Friends are usually seen a moment late, but their turns begin with this, so both are where they belong as soon as their next step is here.
      if (!yours) { const friend = game.people.get(m.by); if (friend) friend.leaps = true; this.later.push({ at: now + SOON, who: m.by, next }); } else if (m.refused || (had?.switches === m.left && Math.hypot(had.from.x - m.x, had.from.z - m.z) > 0.3)) out.set(m.by, next);
      return;
    }
    // Your own goes by itself, unless the server never had it.
    if (yours) { if (m.t === 'fades') out.delete(m.by); return; }
    if (m.t !== 'sends') out.delete(m.by);
    else { out.set(m.by, { item: 'nightglass_daggers', from: { x: m.x, z: m.z }, dir: m.dir, far: m.far, off: now, own: FIGURE, switches: SWITCHES }); fightOf(game).note({ t: 'sends', by: m.by, x: m.x, z: m.z, dir: m.dir, n: 0 }); }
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
    const { game, later } = this, fight = fightOf(game), out = sentOf(game);
    if (later.length) {
      const isDue = ({ who, at }: typeof later[number]) => at <= now || !game.people.get(who)?.leaps;
      this.later = later.filter(l => !isDue(l));
      for (const { who, next } of later.filter(isDue)) { if (!out.has(who)) continue; out.set(who, next); fight.leftFrom.set(who, next.from); const at = game.people.get(who)?.shown ?? next.from; fight.note({ t: 'comes', by: who, x: at.x, z: at.z, dir: 0, n: 0 }); this.trips.begin(who, LOOK); }
    }
    this.comeAndGo(now);
    for (const h of fight.happened) if (h.t === 'comes' && h.by === game.you && out.get(h.by)?.item === 'nightglass_daggers') this.trips.begin(h.by, LOOK);
    this.trips.frame(now);
  }
}
export const daggers = { live: game => new DaggerScene(game) } satisfies FeatureView;

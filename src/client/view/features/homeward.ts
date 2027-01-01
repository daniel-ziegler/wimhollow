// Someone goes home with the Homeward Button: they hold the stone up, spirit power gathers in it, lifts them and carries them away, and lets them down again at home. Tobias asked for it.
// Everyone nearby sees it. Whoever wants less motion sees none of it, only the bluish white of ui/features/homeward.css. The rules are in rules/features/homeward.ts.
import * as THREE from 'three';
import { HOMEWARD, type HomewardNews } from '../../../rules/features/homeward';
import { between as smooth } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game, Person } from '../../game';
import { isRidden, takenIn } from '../../steed/ride';
import { LAMPLIGHT, type Lamp } from '../sky';
import { WimBody } from '../wim-body';
import type { FeatureView, Scene } from './scene';
import { own, SIZES, WISPS } from './wim';

const { sin, cos, max, min } = Math;
/** All in seconds. lifts: when they raise the stone, once they have looked at it. floats: when their feet leave the ground. goes: when they are carried off, and ends when they are gone.
 * waits: how long after the news that they are home they come down there, so that the screen is open again. lands: how long that takes. fades: how long the rest takes after a hit or a step. */
const T = { lifts: 0.35, up: 0.8, floats: 1.25, goes: 2.35, ends: HOMEWARD.goes / 1000, waits: 0.25, lands: 1.1, fades: 0.45 } as const;
/** How much higher whoever rides sits. */
const SADDLE = 1;
/** The way they face to be seen from the front. */
const TO_CAMERA = 0.733;
const calm = matchMedia('(prefers-reduced-motion: reduce)'), wrap = (a: number) => Math.atan2(sin(a), cos(a));

/** How high they float, `s` seconds after they began. */
const liftAt = (s: number) => 0.34 * smooth(T.floats, T.floats + 0.8, s) + 0.05 * sin((s - T.floats) * 3) * smooth(T.floats + 0.5, T.floats + 1, s) + 2.6 * max(0, (s - T.goes) / (T.ends - T.goes)) ** 2.2;
/** How high the middle of the stone is over their feet. */
const stoneAt = (s: number) => 0.42 + 1.24 * smooth(T.lifts, T.up, s);

class Power extends WimBody {
  private readonly gather = this.stuff(WISPS, '-.35', 11); private readonly wind = this.stuff(WISPS, '-.35', 6);
  private readonly shine = { value: 0 }; private readonly aura = this.glow(this.group, this.shine); private readonly star = { value: 0 }; private readonly heart = this.glow(this.group, this.star); private readonly under = this.onGround();

  /** s: seconds since they began. much: how much of it is there. lift: how high they float. */
  frame({ x, z }: { x: number; z: number }, s: number, now: number, much: number, lift: number) {
    const time = now / 1000, stone = new THREE.Vector3(x, stoneAt(s) + lift, z), body = new THREE.Vector3(x, 0.6 + lift, z), full = smooth(0.2, T.goes, s) * much;
    this.show(stone, time, 0);
    this.star.value = (0.35 + 0.65 * full) * smooth(0.1, 0.6, s) * much; this.heart.position.copy(stone); this.heart.scale.setScalar(0.42 + 0.5 * full + 0.03 * sin(time * 6));
    this.shine.value = 0.3 * smooth(T.floats - 0.4, T.floats + 0.6, s) * much; this.aura.position.copy(body); this.aura.scale.setScalar(1.1 + 0.06 * sin(time * 3)); this.aura.visible = this.shine.value > 0.01;
    this.under.position.set(x, 0.03, z); this.under.scale.setScalar(0.01 + 1.7 * full); this.under.visible = full > 0.01;
    // Wisps come from all around and bend into the stone, more and more of them.
    this.pieces(this.gather, 34, i => (s - 0.12 - i * 0.065 + 0.0005 * i * i) / 0.9, (i, k) => {
      const th = i * 2.4 + k * 2.6, r = (1.25 + 0.4 * own(i, 2)) * (1 - k) ** 1.3;
      return { x: r * cos(th), y: r * 0.72 * sin(th) - 0.25 * (1 - k) };
    }, (i, k) => ({ size: (0.6 + 0.5 * SIZES[i % SIZES.length]!) * smooth(0, 0.25, k) * (1 - 0.6 * smooth(0.7, 1, k)), clear: smooth(0, 0.2, k) * (1 - smooth(0.86, 1, k)) * much, long: 0.1, thick: 0.055 }), time);
    this.gather.mesh.position.copy(stone);
    // Then it winds around them from the ground up, and faster as it takes them along.
    this.pieces(this.wind, 40, i => (s - T.floats + 0.35 - i * 0.04) / 0.95, (i, k) => {
      const th = i * 2.4 + k * 4.6, r = 0.52 + 0.14 * own(i, 2);
      return { x: r * cos(th), y: r * 0.38 * sin(th) - 0.55 + 1.5 * k };
    }, (i, k) => ({ size: (0.6 + 0.45 * SIZES[(i + 4) % SIZES.length]!) * smooth(0, 0.2, k) * (1 - 0.6 * smooth(0.6, 1, k)), clear: smooth(0, 0.15, k) * (1 - smooth(0.7, 1, k)) * much, long: 0.1, thick: 0.052 }), time);
    this.wind.mesh.position.copy(body);
    const { lamp } = this; lamp.x = x; lamp.y = stone.y; lamp.z = z; lamp.wide = 1.4 + 1.6 * full; LAMPLIGHT.blue.forEach((c, i) => { lamp.color[i] = c * 0.8 * max(full, 0.4 * much); });
  }
}

/** k: how much of the pose is there, from 0 to 1. */
function holdsUp(person: Person, s: number, lift: number, k: number) {
  const was = person.pose, up = smooth(T.lifts, T.up, s), floats = smooth(T.floats, T.floats + 0.6, s), facing = was?.turn ?? person.shown.facing, breath = sin(s * 2.4);
  person.pose = {
    turn: facing + wrap(TO_CAMERA - facing) * smooth(0, 0.3, s) * k, asleep: s > T.floats + 0.3 && k > 0.5, lean: (0.14 * (1 - up) - 0.05 * up) * k, bend: -0.12 * floats * k, lift: lift * k, hop: 0,
    both: { ahead: 12 - 8 * up, high: 9 + 38 * up + 0.8 * breath * up, tip: 0.2 - 0.25 * up, much: smooth(0, 0.25, s) * k }, glow: 0.1 * smooth(T.up, T.goes, s) * k,
  };
  person.shows = k > 0.35 ? 'homeward_button' : null; person.drawn = 0;
}
/** Home again: they come down softly, with the last of the light around them. s: seconds since they are there. */
function comesDown(person: Person, s: number) {
  const down = smooth(0, T.lands * 0.75, s), lands = Math.exp(-(((s - T.lands * 0.78) / 0.1) ** 2)), arm = { up: 0.4 * (1 - down), out: 0 }, facing = person.shown.facing;
  person.pose = { turn: facing + wrap(TO_CAMERA - facing) * (1 - smooth(T.lands * 0.7, T.lands, s)), asleep: s < T.lands * 0.6, lift: 1.1 * (1 - down), drop: 2 * lands, lean: 0.1 * lands, arms: [arm, arm], glow: 0.1 * (1 - down) };
  person.drawn = 0;
}

/** power: null once it went out. from: when they began. ended: since when it breaks off. home: since when they are there. at: where they stood. */
interface Trip { power: Power; from: number; ended: number | null; home: number | null; at: { x: number; z: number } }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), lamps: Lamp[] = [], taken = takenIn(game), trips = new Map<number, Trip>(), spare: Power[] = [], made = () => { const power = new Power(); power.group.visible = false; group.add(power.group); return power; };
  spare.push(made());
  const done = (who: number) => { const trip = trips.get(who); if (!trip) return; taken.delete(who); trip.power.group.visible = false; spare.push(trip.power); trips.delete(who); const person = game.people.get(who); if (person) person.shows = null; };
  return {
    group, lamps, early: true,
    welcome() { for (const who of [...trips.keys()]) done(who); },
    news(news) {
      const { who, goes, stopped, home } = news as HomewardNews, now = performance.now(), trip = who === undefined ? undefined : trips.get(who);
      if (who === undefined || calm.matches) return;
      if (goes) { done(who); trips.set(who, { power: spare.pop() ?? made(), from: now, ended: null, home: null, at: { x: 0, z: 0 } }); }
      if (trip && stopped && trip.home === null) trip.ended ??= now;
      // A friend is shown there a little later, and on a bad connection only after the light would bring them down.
      if (trip && home) trip.home = now + (who === game.you ? 0 : Math.max(0, game.showsLate - T.waits * 800));
    },
    frame(now) {
      lamps.length = 0;
      for (const [who, trip] of trips) {
        const person = game.people.get(who), { power, at } = trip;
        if (!person || (trip.home === null && now - trip.from > HOMEWARD.goes + 3000)) { done(who); continue; }
        const busy = fight.busy(who, now) || fight.down.has(who), there = trip.home === null ? -1 : (now - trip.home) / 1000 - T.waits;
        power.group.visible = true;
        // A mount comes along, and its drawing (steed.ts) moves both.
        const rides = isRidden(game, who), saddle = rides ? SADDLE : 0; if (!rides) taken.delete(who);
        if (there >= 0) {
          person.shows = null;
          if (there > T.lands) { done(who); continue; }
          const high = 1.1 * (1 - smooth(0, T.lands * 0.75, there));
          if (rides) taken.set(who, { gone: 0, lift: high, leaves: false }); else if (!busy && !person.walking) comesDown(person, there);
          power.frame(person.shown, T.goes, now, 0.8 * (1 - smooth(0, T.lands, there)), rides ? high + saddle : person.pose?.lift ?? 0);
        } else {
          const over = trip.ended === null ? 0 : (now - trip.ended) / 1000, k = 1 - smooth(0, T.fades, over), s = min(T.ends, ((trip.ended ?? now) - trip.from) / 1000), lift = liftAt(s) * k;
          if (over > T.fades) { done(who); continue; }
          if (trip.home === null) { at.x = person.shown.x; at.z = person.shown.z; }
          if (rides) { person.shows = null; taken.set(who, { gone: 0, lift: trip.home !== null && Math.hypot(person.shown.x - at.x, person.shown.z - at.z) > 0.5 ? 1.1 : lift, leaves: trip.ended === null }); }
          // Already at home, but the light is still where they were.
          else if (trip.home !== null && Math.hypot(person.shown.x - at.x, person.shown.z - at.z) > 0.5) { person.shows = null; comesDown(person, 0); }
          else if (busy || person.walking && over) person.shows = null; else holdsUp(person, s, lift, k);
          // What is on its way goes on as it fades.
          power.frame(at, s + over, now, k, lift + saddle);
        }
        lamps.push(power.lamp);
      }
    },
  };
}

export const homeward = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;

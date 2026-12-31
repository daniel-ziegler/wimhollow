// The new Healer imp: a lanky camomile on roots for legs. It never hits anyone, and mends its friends nearly all the time, so whoever leaves it for last fights everyone twice.
// A straight beam flows from its staff to whoever is hurt the most, for as long as nobody hits it. When several are hurt, it twirls its staff overhead and slams it down: camomiles fly out,
// and a green blast runs after them and mends each friend as it passes. Any hit stops the beam or the twirl for a moment, and then nobody is mended. Only once the staff is down it's too late. It hardly mends itself, no other healer, and after `most` in one fight a friend gets very little, so no fight goes on forever.
import { far } from '../../numbers';
import { beats, ends, slams, warns } from '../healer';
import type { Imp } from '../imps';
import { fullHealth, kindOf } from './index';
import type { Kind, KindStep } from './kind';
import { MENDER_KIND } from './mender';

/** Distances are in tiles, times in milliseconds. `gives` is always a part of the whole health of whoever is mended. They can change while people play, in the combat lab. */
export const SAP = {
  hp: 24, speed: 2.4,
  /** Its beam. It raises its staff for `raises`, for a friend this near (`reach`) who has at most `hurt` of its health left. Then it `gives` with every beat, for `lasts` at most, and lets go when the friend is further away than `holds`. */
  raises: 150, reach: 8, hurt: 0.995, holds: 10, every: 500, gives: 0.3, lasts: 6000, rests: 250,
  /** Its blast: when at least `many` have at most `low` of their health left within `wide` of it, or with their edge, for the large ones. It twirls its staff for `warns`, which is the time to stop it.
   * The flowers take `waits` to land, and then the blast goes `races` tiles a second and gives `all`. It stands still for `stands` after the blow. own: what it gives itself. */
  many: 2, low: 0.8, wide: 7, warns: 1700, waits: 350, races: 8.5, stands: 500, all: 0.75, own: 0.1, again: 4600,
  /** So long after a hit stopped it until it begins again. That comes on top of the moment in which the hit still shakes it. */
  stopped: 450,
  /** After so many times its whole health in one fight, a friend only gets `spent` with every beat. So the imp never stands beside someone who is low and does nothing, and still no fight goes on forever. */
  most: 4.5, spent: 0.03,
  /** While the beam flows it walks after a friend who is further away than `beside`, this fast. */
  strolls: 2, beside: 3.6,
  /** It keeps between `near` and `far` from whoever it goes for. When they come closer, it runs for `runs` at most and then catches its breath for `breath`. It never runs while it mends, so it is easy to catch. */
  near: 2.6, far: 6.5, runs: 700, breath: 1600,
};
const isOver = (o: Imp) => o.state === 'dead' || o.state === 'sprout';

/** Gives a friend back a part of its health. Returns how much that was. */
function gives({ adventure }: KindStep, on: Imp, part: number): number {
  const full = fullHealth(kindOf(on), on, adventure.gear), given = Math.max(0, Math.min(full - on.hp, full * Math.min(part, Math.max(SAP.spent, SAP.most - (on.mended ?? 0)))));
  on.hp = Math.min(full, Math.round((on.hp + given) * 10) / 10); on.mended = (on.mended ?? 0) + given / full;
  return given;
}

export const NEW_MENDER: Kind = Object.defineProperties({
  ...MENDER_KIND,
  think(imp, step) {
    const { adventure, t, who, set, slow, turn, go, to, far: gapTo, sees, others, haste } = step, { memory } = imp, { now, land, gear } = adventure;
    const left = (o: Imp) => o.hp / fullHealth(kindOf(o), o, gear);
    const needs = (o: Imp, within: number, most: number) => o.kind !== 'mender' && !isOver(o) && !kindOf(o).covered?.(o) && gapTo(o) - kindOf(o).radius < within && left(o) <= most;
    const worst = (most = SAP.hurt) => [...others].filter(o => needs(o, SAP.reach, most) && sees(o)).sort((a, b) => left(a) - left(b))[0];
    // Those who already got their share don't make it swing the staff again.
    const inRing = () => [...others].filter(o => needs(o, SAP.wide, SAP.low) && (o.mended ?? 0) < SAP.most);
    const rests = () => { memory.busy = 0; set('tired'); };
    /** One step away from someone, around what is in the way. */
    const away = (from: { x: number; z: number }) => { const a = to(from) + Math.PI, clear = (b: number) => [0.6, 1.2, 1.8].every(d => land.isFree(imp.x + Math.sin(b) * d, imp.z + Math.cos(b) * d)); return [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map(b => a + b).find(clear) ?? a; };
    switch (imp.state) {
      // It hasn't noticed anybody, but a friend beside it fights and is low.
      case 'idle': { const friend = imp.returning ? undefined : [...others].find(o => o.target !== null && needs(o, SAP.reach, SAP.low) && sees(o)); if (friend) { imp.target = friend.target; set('chase'); return true; } return false; }
      case 'chase': {
        // A hit stopped it in the middle.
        if (memory.busy) { memory.busy = 0; memory.ready = now + SAP.stopped; ends(adventure, imp); }
        if (now >= (memory.ready ?? 0)) {
          if (now >= (memory.ring ?? 0) && (inRing().length >= SAP.many || (who && left(imp) <= SAP.low && !worst()))) {
            memory.ring = now + SAP.again / haste; memory.busy = 1; warns(adventure, imp, SAP.warns / haste); set('tumble');
            return true;
          }
          const friend = worst();
          if (friend) { memory.for = friend.id; memory.busy = 1; set('swell'); return true; }
        }
        // Friends come first, also while the one it goes for is far away.
        if (!who) return false;
        const gap = gapTo(who);
        if (gap < SAP.near) {
          memory.ran = (memory.ran ?? 0) + 50;
          if (memory.ran >= SAP.runs) { memory.ran = 0; memory.pants = 1; set('tired'); return true; }
          const way = away(who);
          turn(way, 14); go(SAP.speed, way);
          return true;
        }
        memory.ran = Math.max(0, (memory.ran ?? 0) - 25);
        if (gap > SAP.far || !sees(who)) return false;
        turn(to(who), 8); slow(10);
        return true;
      }
      case 'swell': {
        slow(12);
        const friend = [...others].find(o => o.id === memory.for);
        if (!friend || isOver(friend)) { memory.busy = 0; set('chase'); return true; }
        turn(to(friend), 12);
        if (t * haste >= SAP.raises) { memory.beat = now; beats(adventure, imp, friend, 0); set('toot'); }
        return true;
      }
      case 'tumble': {
        slow(12);
        if (t * haste < SAP.warns) return true;
        const own = Math.min(step.full - imp.hp, step.full * SAP.own); imp.hp = Math.round((imp.hp + own) * 10) / 10;
        slams(adventure, imp, SAP.wide, SAP.waits, SAP.races, o => (o.kind === 'mender' || isOver(o) || kindOf(o).covered?.(o) ? 0 : gives(step, o, SAP.all)));
        memory.busy = 0; set('plug');
        return true;
      }
      case 'plug': slow(12); if (t >= SAP.stands) rests(); return true;
      case 'toot': {
        let friend = [...others].find(o => o.id === memory.for);
        // It goes over to the next one without a pause. Several who are hurt at once are better helped by its ring.
        if (!friend || !needs(friend, SAP.holds, 0.999)) {
          friend = t < SAP.lasts ? worst() : undefined;
          if (!friend) { ends(adventure, imp); rests(); return true; }
          memory.for = friend.id; memory.beat = now; beats(adventure, imp, friend, 0);
        }
        if (t >= SAP.lasts || (now >= (memory.ring ?? 0) && inRing().length >= SAP.many && t > 900)) { ends(adventure, imp); if (t >= SAP.lasts) rests(); else { memory.busy = 0; set('chase'); } return true; }
        turn(to(friend), 10);
        if (now - memory.beat! >= SAP.every) { memory.beat = now; beats(adventure, imp, friend, gives(step, friend, SAP.gives)); }
        const gap = far(friend, imp);
        if (gap > SAP.beside) go(SAP.strolls, to(friend)); else slow(8);
        return true;
      }
      // It doesn't catch its breath while somebody is low.
      case 'tired': slow(9); if (t >= (memory.pants && !worst(SAP.low) ? SAP.breath : SAP.rests)) { memory.pants = 0; set('chase'); } return true;
      default: return false;
    }
  },
} satisfies Kind, { hp: { get: () => SAP.hp, enumerable: true }, speed: { get: () => SAP.speed, enumerable: true } });

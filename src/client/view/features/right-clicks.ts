// What the right clicks in rules/features/right-clicks.ts look like: the Wooden Sickle on its way out and back, and the light on what is held to charge it.
// How people stand and swing for them is in combat.ts and bow-pose.ts, and the heavy arrow in bow.ts.
import * as THREE from 'three';
import { HEAVY, heldFor, isHeld, SLAM, type RightNews } from '../../../rules/features/right-clicks';
import { BOW } from '../../../rules/features/bow';
import { WEAPONS } from '../../../rules/features/combat';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { tuned } from '../../tune';
import { HURL } from '../moves/hurl';
import { SicklesBefore } from '../sickle-before';
import { SickleFlights } from '../sickle-flight';
import { tintOf } from '../wind/looks';
import { airOf } from '../wind/wind';
import type { FeatureView, Scene } from './scene';

const SLAMS = tuned('bellringer', 'Jump slam', { far: SLAM.far, damage: WEAPONS.bellringer.special.damage, wide: SLAM.wide, ring: SLAM.ring, stuns: SLAM.stuns, full: SLAM.full, more: SLAM.more.damage, moreRing: SLAM.more.ring, further: SLAM.further }, {
  far: ['How far you jump, in tiles', 0, 8], damage: ['Damage', 5, 120], wide: ['How wide it hits, in tiles', 0.5, 5], ring: ['How far the ring goes, in tiles', 1, 10], stuns: ['Stun, ms', 0, 4000],
  full: ['Time to a full charge, ms', 200, 3000], more: ['Full charge: damage, × a tap', 1, 3], moreRing: ['Full charge: ring, × a tap', 1, 2.5], further: ['Full charge: tiles further', 0, 4],
}, () => { const { damage, more, moreRing, ...rest } = SLAMS; Object.assign(SLAM, rest, { more: { damage: more, ring: moreRing } }); (WEAPONS.bellringer.special as { damage: number }).damage = damage; });
const SHOTS = tuned('willow_bow', 'Heavy shot', { full: HEAVY.full, tap: HEAVY.damage[0], most: HEAVY.damage[1], pushTap: HEAVY.push[0], pushMost: HEAVY.push[1], farTap: HEAVY.reach[0], farMost: HEAVY.reach[1], speed: BOW.heavy.speed, wide: BOW.heavy.wide }, {
  full: ['Time to a full draw, ms', 200, 3000], tap: ['Damage of a tap, × the hit', 0.1, 2], most: ['Damage of a full draw, × the hit', 0.5, 4], pushTap: ['Push of a tap', 0, 10], pushMost: ['Push of a full draw', 0, 20], farTap: ['Range of a tap, in tiles', 2, 20], farMost: ['Range of a full draw, in tiles', 4, 26], speed: ['Speed, in tiles for each second', 15, 120], wide: ['How far beside it still hits, in tiles', 0.1, 1.5],
}, () => { const s = SHOTS; Object.assign(HEAVY, { full: s.full, damage: [s.tap, s.most], push: [s.pushTap, s.pushMost], reach: [s.farTap, s.farMost] }); Object.assign(BOW.heavy, { speed: s.speed, wide: s.wide }); });

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), full = new Set<number>(), flights = new SickleFlights(game), before = new SicklesBefore(game);
  group.add(before.group);
  return {
    group, early: true,
    welcome() { flights.clear(); before.clear(); full.clear(); },
    news(news) {
      const m = news as RightNews, now = performance.now();
      if (m.t === 'out') { fight.away.add(m.by); if (HURL.on) flights.out(m.by, m.dir, now); else before.out(m, now); }
      else if (m.t === 'home') { flights.home(m.by); before.home(m.by, now); }
      else if (m.t === 'caught') { fight.away.delete(m.by); flights.caught(m.by, now); before.end(m.by, true); }
      else if (m.by !== game.you) { if (m.on) fight.charging.set(m.by, now); else fight.charging.delete(m.by); }
    },
    frame(now) {
      const air = airOf(game);
      if (HURL.on) flights.frame(now); else flights.clear();
      before.frame(now);
      // Once it is charged all the way, it sounds and a ring of air runs off the weapon's end.
      for (const [who, since] of fight.charging) {
        const person = game.people.get(who), weapon = person?.holds ?? null;
        if (!person || !isHeld(weapon) || heldFor(weapon, now - since) < 1) { full.delete(who); continue; }
        if (full.has(who)) continue;
        full.add(who); fight.note({ t: 'charged', by: who, x: person.shown.x, z: person.shown.z, dir: 0, n: 6 });
        const at = person.shown;
        air.ring({ x: at.x, z: at.z, far: 0.9, from: 0.2, at: now, ends: now + 180, tint: tintOf(weapon, elementsOf(game).edges.get(who)) });
      }
      for (const who of full) if (!fight.charging.has(who)) full.delete(who);
    },
  };
}
export const rightClicks = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;

// What the right clicks in rules/features/right-clicks.ts look like: the Wooden Sickle on its way out and back, and the light on what is held to charge it.
// How people stand and swing for them is in combat.ts.
import * as THREE from 'three';
import { heldFor, isHeld, SLAM, type RightNews } from '../../../rules/features/right-clicks';
import { BOW } from '../../../rules/features/bow';
import { WEAPONS } from '../../../rules/features/combat';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { tuned } from '../../tune';
import { SickleFlights } from '../sickle-flight';
import { tintOf } from '../wind/looks';
import { airOf } from '../wind/wind';
import type { FeatureView, Scene } from './scene';
import { actor } from '../../others';

const SLAMS = tuned('bellringer', 'Jump slam', { far: SLAM.far, damage: WEAPONS.bellringer.special.damage, wide: SLAM.wide, ring: SLAM.ring, stuns: SLAM.stuns, full: SLAM.full, more: SLAM.more.damage, moreRing: SLAM.more.ring, further: SLAM.further }, {
  far: ['How far you jump, in tiles', 0, 8], damage: ['Damage', 5, 120], wide: ['How wide it hits, in tiles', 0.5, 5], ring: ['How far the ring goes, in tiles', 1, 10], stuns: ['Stun, ms', 0, 4000],
  full: ['Time to a full charge, ms', 200, 3000], more: ['Full charge: damage, × a tap', 1, 3], moreRing: ['Full charge: ring, × a tap', 1, 2.5], further: ['Full charge: tiles further', 0, 4],
}, () => { const { damage, more, moreRing, ...rest } = SLAMS; Object.assign(SLAM, rest, { more: { damage: more, ring: moreRing } }); (WEAPONS.bellringer.special as { damage: number }).damage = damage; });
const LAST = WEAPONS.willow_bow.moves[2] as { damage: number; push: number; reach: number };
const SHOTS = tuned('willow_bow', 'Last shot', { damage: LAST.damage, push: LAST.push, far: LAST.reach, speed: BOW.heavy.speed, wide: BOW.heavy.wide }, {
  damage: ['Damage', 5, 60], push: ['Push', 0, 20], far: ['Range, in tiles', 4, 26], speed: ['Speed, in tiles for each second', 15, 120], wide: ['How far beside it still hits, in tiles', 0.1, 1.5],
}, () => { const s = SHOTS; Object.assign(LAST, { damage: s.damage, push: s.push, reach: s.far }); Object.assign(BOW.heavy, { speed: s.speed, wide: s.wide }); });
const THREES = tuned('willow_bow', 'Right click: three times three', { damage: WEAPONS.willow_bow.special.damage, every: WEAPONS.willow_bow.special.time, fan: BOW.fan[2], again: BOW.again }, {
  damage: ['Damage of each arrow', 1, 30], every: ['From one volley to the next, ms', 160, 600], fan: ['How wide they spread', 0, 0.6], again: ['Each further arrow in the same enemy, × the damage', 0, 1],
}, () => { const s = THREES, [a, b] = WEAPONS.willow_bow.then; for (const v of [WEAPONS.willow_bow.special, a, b] as { damage: number; time: number }[]) { v.damage = s.damage; if (v !== b as unknown) v.time = Math.max(s.every, WEAPONS.willow_bow.special.contact + 10); } Object.assign(BOW, { fan: [-s.fan, 0, s.fan], again: s.again }); });

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), full = new Set<number>(), flights = new SickleFlights(game);
  return {
    group, early: true,
    welcome() { flights.clear(); full.clear(); },
    news(news) {
      const m = news as RightNews, now = performance.now();
      if (m.t === 'out') { fight.away.add(m.by); flights.out(m.by, m.dir, now); }
      else if (m.t === 'home') flights.home(m.by);
      else if (m.t === 'cut') flights.cut(m, now);
      else if (m.t === 'caught') { fight.away.delete(m.by); flights.caught(m.by, now); }
      else if (m.by !== game.you) { if (m.on) fight.charging.set(m.by, now); else fight.charging.delete(m.by); }
    },
    frame(now) {
      const air = airOf(game);
      flights.frame(now);
      // Once it is charged all the way, it sounds and a ring of air runs off the weapon's end.
      for (const [who, since] of fight.charging) {
        const person = game.people.get(who), weapon = person?.holds ?? null;
        if (!person || !isHeld(weapon) || heldFor(weapon, now - since) < 1) { full.delete(who); continue; }
        if (full.has(who)) continue;
        full.add(who); actor(who); fight.note({ t: 'charged', by: who, x: person.shown.x, z: person.shown.z, dir: 0, n: 6 });
        const at = person.shown;
        air.ring({ x: at.x, z: at.z, far: 0.9, from: 0.2, at: now, ends: now + 180, tint: tintOf(weapon, elementsOf(game).edges.get(who)) });
      }
      actor(null);
      for (const who of full) if (!fight.charging.has(who)) full.delete(who);
    },
  };
}
export const rightClicks = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;

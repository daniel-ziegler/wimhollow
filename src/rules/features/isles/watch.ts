import { far } from '../../numbers';
import type { Camp, Stage } from './stage';
import { impsIn } from '../combat';

/** Milliseconds a sentry needs at the horn, how near somebody has to come before a sentry sees them, and how near a fight or a dash wakes a sleeper, in tiles. */
const HORN = { blows: 1500, hits: 3 }, SEES = 6.5, NOISE = { fight: 3.6, dash: 3.2 }, /** The first blow on somebody asleep takes this much more of their health. */ AMBUSH = 1.5;

export const watch: Camp = {
  name: 'The Sleeping Watch', people: 'One or more',
  line: 'The camp sleeps, and two sentries walk about. One that sees you runs for the horn. Stop it, break the horn first, or slip in at the left. Whoever still sleeps when the fight at the big fire begins joins it.',
  gives: { blue_silk: 1, golden_acorn: 2, gem_seed: 3, thistle_tuft: 4 },
  build(s: Stage) {
    s.fence([-6, -10.5], [-1.8, -8.6]); s.fence([1.8, -8.6], [10.4, -8]); s.fence([-6.9, -8], [-6.9, -2.4]); s.fence([-6.9, 1.4], [-6.9, 5]);
    s.put('banner', -2.4, -9.6); s.put('banner', 2.4, -9.6);
    s.put('fire', 0, 9.6); for (const [r, u, turn] of [[-8.6, 9.2, 0], [8.4, 9, 1], [-4.6, 14.2, 1], [4.8, 14.4, 0], [7.4, -2.8, 0], [-3.6, -4.6, 1]] as const) s.put('tent', r, u, turn);
    const horn = s.put('horn', 6.4, 2.6);
    const boss = s.squad([['imp', 'master', 0, 12], ['netter', 'veteran', -2.6, 11], ['imp', 'veteran', 2.8, 11.2]], { near: 6.2 });
    const beds = s.squad([['imp', 'veteran', -3.4, -2.6], ['imp', 'scrapper', -5, -1.6], ['imp', 'veteran', 7.4, -0.8], ['imp', 'scrapper', 5.4, -3.8], ['imp', 'veteran', -7.2, 6.8], ['imp', 'scrapper', 7.4, 6.8]], { sleeps: true });
    const watchers = s.squad([], { near: 0 }), rounds = [[[-1.2, -5.8], [2.6, 0.6]], [[-3.6, 3], [4.4, 5]]] as const;
    const sentries = rounds.map(([a, b]) => { const goal = s.at(a[0], a[1]), imp = s.foe(watchers, ['imp', 'scrapper', a[0], a[1]], { goal }); return { goal, imp, a: s.at(a[0], a[1]), b: s.at(b[0], b[1]), turn: 0, runs: false, there: 0 }; });
    let blown = false, broken = false, hits = 0;
    const woken = new Set<number>();
    const off = s.target(horn, 0.7, () => { if (++hits < HORN.hits) return; broken = true; off(); s.change(horn, 'horndown'); s.news({ t: 'sound', what: 'break' }); });
    s.chest(0, 16.6, { opened: () => s.finish() });
    s.each(() => {
      const { now } = s;
      for (const w of sentries) {
        const { imp } = w;
        if (!imp || imp.hp <= 0) continue;
        if (!w.runs) {
          if (now >= w.turn) { Object.assign(w.goal, far(w.goal, w.a) < 0.1 ? w.b : w.a); w.turn = now + 4600; imp.slowed = 0.4; }
          const who = s.nearest(imp, SEES);
          if (who && (imp.target !== null || s.adventure.land.canShoot(imp, who, 0.1))) { w.runs = true; imp.slowed = 1; if (!broken && !blown) { Object.assign(w.goal, { x: horn.x - 0.3, z: horn.z + 0.8 }); s.says = 'A sentry has seen you and runs for the horn!'; } }
          continue;
        }
        // Without a horn it fights.
        if (broken || blown) { const who = s.nearest(imp); if (who && imp.target === null) imp.target = who.id; continue; }
        if (far(imp, horn) > 1.5 || imp.target !== null) { w.there = 0; continue; }
        w.there ||= now;
        if (now - w.there > HORN.blows) { blown = true; s.says = 'The horn has woken the whole camp!'; s.news({ t: 'sound', what: 'horn' }); s.news({ t: 'burst', x: horn.x, z: horn.z, radius: 7, look: 'wind' }); s.send(beds); s.send(boss); }
      }
      if (beds.sleeps) {
        for (const bed of beds.foes) {
          if (!bed.rests) continue;
          if (bed.hp <= 0) { bed.rests = false; continue; }
          const hit = bed.hitBy.size > 0;
          if (hit && !woken.has(bed.id)) { woken.add(bed.id); s.hurt(bed, AMBUSH); }
          const noise = [...impsIn(s.adventure).values()].some(o => o !== bed && o.hp > 0 && o.target !== null && !o.rests && far(o, bed) < NOISE.fight) || s.able.some(p => p.dodge && far(p, bed) < NOISE.dash);
          if (hit || noise) s.wake(beds, [bed]);
        }
        if (boss.fights && !blown) { const left = beds.foes.filter(f => f.rests && f.hp > 0).length; s.says = left ? `The leader has called the ${left === 1 ? 'last sleeper' : `${left} who still slept`}.` : 'Nobody is left to help the leader.'; s.send(beds); }
      }
      if (!s.says) s.says = 'They sleep. A dash or a fight close by wakes them.';
    });
  },
};

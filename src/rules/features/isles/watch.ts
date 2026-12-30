import { far } from '../../numbers';
import { FRONT, type Camp, type Stage } from './stage';
import { impsIn } from '../combat';

/** Milliseconds a sentry needs at the horn, how near somebody has to come before a sentry sees them, and how near a fight or a dash wakes a sleeper, in tiles. */
const HORN = { blows: 1500, hits: 3 }, SEES = 5.5, NOISE = { fight: 3.6, dash: 3.2 }, /** The first blow on somebody asleep takes this much more of their health. */ AMBUSH = 1.5;

export const watch: Camp = {
  idea: 'They sleep. Wake as few at once as you can.',
  name: 'The Sleeping Watch', people: 'Two to four', size: 'medium', group: 4, level: 5, kind: 'struggle',
  line: 'Imps have built a small village on top of a cliff, and most of it sleeps. Climb to the ledge and on to the gate. The guard there runs for the horn by the stairs if it sees you. Go up group by group: the kitchen, the sleepers, then the chief. Whoever still sleeps when the chief fights comes to help.',
  gives: { blue_silk: 1, golden_acorn: 2, gem_seed: 3, thistle_tuft: 4 },
  build(s: Stage) {
    // The way up the cliff: a totem at its foot, a ledge with a rail and a hoist for whatever is too heavy to carry, and a palisade along the top.
    s.put('totem', -4, -31.6, FRONT); s.put('totem', -11.2, -30.4, FRONT + 0.2); s.put('crates', 4, -32.6, FRONT); s.put('cliffcloth', 1.6, -32.4, FRONT); s.put('cliffcloth', 4.8, -22.9, FRONT); s.put('cliffcloth', -4.8, -22.9, FRONT);
    s.put('hoist', 8.4, -22.2, FRONT); s.put('crates', 10.9, -21.4, FRONT + 0.3); for (const [r, u, turn] of [[-2.6, -25.7, -0.04], [0.4, -25.8, 0], [3.4, -25.7, 0.03], [6.4, -25.3, 0.08]] as const) s.put('roperail', r, u, FRONT + turn);
    s.palisade([-8, -15.2], [-4, -16.3], [-1.6, -16.4]); s.palisade([1.6, -16.4], [4, -16.3], [8, -15.2]); s.put('gatearch', 0, -16.3, FRONT);
    // The kitchen, with the lookout over the gate.
    s.put('lookout', 5, -12.2, FRONT); s.put('cookpot', -4.8, -9.4, FRONT); s.put('logseat', -7, -9.8, FRONT + 1); s.put('logseat', -4.6, -7.2, FRONT); s.put('crates', -8, -6.9, FRONT); s.put('crates', 8.6, -9.4, FRONT + 0.3);
    const horn = s.put('horn', 8, -6.4, FRONT);
    // Where they sleep, around a small fire.
    s.put('fire', 1.4, 3); s.put('hutpatched', -8, 3, FRONT - 0.15); s.put('hut', 7.6, 4.2, FRONT + 0.15); s.put('hutthistle', 2.8, 6.4, FRONT); s.put('laundry', 7, 7.2, FRONT); s.put('bunting', -1.4, 7, FRONT); s.put('bunting', -4.6, 0.6, FRONT + 0.12);
    const places = [['veteran', -6, 0.8], ['scrapper', -6.8, 4.6], ['scrapper', 4.6, 3.6], ['scrapper', 1, 5.4]] as const;
    for (const [, r, u] of places) s.put('bedroll', r, u, FRONT);
    // The chief's den, with everything they have carried up there.
    s.put('chieftent', 0, 21, FRONT); s.put('banner', -3.2, 18.6, 0); s.put('banner', 3.2, 18.6, 0); s.put('loot', 4.6, 19.4, FRONT); s.put('loot', -4.8, 19.8, FRONT + 0.5); s.put('warrug', 0, 15.4, FRONT); s.put('drum', -6, 16.8, FRONT + 0.2); s.put('rack', 6.4, 17.4, FRONT - 0.3); s.put('crates', 6.8, 12.8, FRONT); s.put('logseat', 5.8, 14.2, FRONT + 0.8); s.put('logseat', -6.4, 14.2, FRONT - 0.8); s.put('bunting', -5.2, 16.2, FRONT - 0.1); s.put('bunting', 5.2, 16.2, FRONT + 0.1); s.put('fire', 3.6, 12.6);
    const boss = s.squad([['imp', 'master', 0, 15.6], ['netter', 'scrapper', -3.4, 14.8], ['imp', 'veteran', 3.4, 15]], { near: 6 });
    const kitchen = s.squad([['imp', 'veteran', -3.2, -10.6], ['imp', 'scrapper', -6.2, -8.4], ['imp', 'scrapper', -3, -8]], { near: 5 });
    const beds = s.squad(places.map(([tier, r, u]) => ['imp', tier, r, u] as const), { sleeps: true });
    const watchers = s.squad([], { near: 0 }), rounds = [[[-1.4, -12.8], [2.4, -12.4]], [[-3, 1.8], [1.6, 0.6]]] as const;
    // The one at the gate runs for the horn. The other watches over the sleepers, and a fight with it wakes whoever lies close by.
    const sentries = rounds.map(([a, b], n) => { const goal = s.at(a[0], a[1]), imp = s.foe(watchers, ['imp', 'scrapper', a[0], a[1]], { goal }); return { runner: n === 0, goal, imp, a: s.at(a[0], a[1]), b: s.at(b[0], b[1]), turn: 0, runs: false, there: 0 }; });
    let blown = false, broken = false, hits = 0;
    const woken = new Set<number>();
    const off = s.target(horn, 0.7, () => { if (++hits < HORN.hits) return; broken = true; off(); s.change(horn, 'horndown'); s.news({ t: 'sound', what: 'break' }); });
    s.noise([kitchen, boss], [['imp', 'elite', -3, 11, 0.5], ['imp', 'elite', 3, 11, 0.5]], 'Two groups at once! The noise brings the chief\'s guards.');
    s.lastChest(0, 17.4);
    s.each(() => {
      const { now } = s;
      for (const w of sentries) {
        const { imp } = w;
        if (!imp || imp.hp <= 0) continue;
        if (!w.runs) {
          if (now >= w.turn) { Object.assign(w.goal, far(w.goal, w.a) < 0.1 ? w.b : w.a); w.turn = now + 4600; imp.slowed = 0.4; }
          const who = s.nearest(imp, SEES);
          if (who && (imp.target !== null || s.adventure.land.canShoot(imp, who, 0.1))) { w.runs = true; imp.slowed = 1; if (w.runner && !broken && !blown) { Object.assign(w.goal, { x: horn.x - 0.3, z: horn.z + 0.8 }); s.says = 'The guard has seen you and runs for the horn!'; } }
          continue;
        }
        // Without a horn it fights.
        if (!w.runner || broken || blown) { const who = s.nearest(imp); if (who && imp.target === null) imp.target = who.id; continue; }
        if (far(imp, horn) > 1.5 || imp.target !== null) { w.there = 0; continue; }
        w.there ||= now;
        if (now - w.there > HORN.blows) { blown = true; s.says = 'The horn has woken every sleeper!'; s.news({ t: 'sound', what: 'horn' }); s.news({ t: 'burst', x: horn.x, z: horn.z, radius: 7 }); s.send(beds); }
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
        if (boss.fights && !blown) { const left = beds.foes.filter(f => f.rests && f.hp > 0).length; s.says = left ? `The chief has called the ${left === 1 ? 'last sleeper' : `${left} who still slept`}.` : 'Nobody is left to help the chief.'; s.send(beds); }
      }
      if (!s.says) s.says = 'They sleep. A dash or a fight close by wakes them.';
    });
  },
};

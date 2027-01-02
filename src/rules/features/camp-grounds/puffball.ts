import type { At } from '../../isles-land';
import { far } from '../../numbers';
import type { Imp } from '../imps';
import { FRONT, type Camp, type OnStage, type Who } from './stage';

/** The way the puffball takes, from where it lies to the gate. */
const ROAD: readonly At[] = [[0, -20], [-3.6, -17], [-7, -13], [-7.4, -9.6], [-5.4, -6.6], [0, -3.8], [5, -1.4], [7.8, 1.6], [7.6, 5], [4.6, 8], [1.4, 10], [0, 13], [0, 16.4]];
/** How thick it is, and from how far people push it and enemies push back, in tiles from its middle. */
const THICK = 1.5, REACH = 3.1;
/** Tiles in a second, by how many people push. Each enemy that fights there takes some of it away, and enough of them roll it back, but never faster than BACK. */
const SPEEDS = [0, 0.5, 0.8, 1, 1.15] as const, HOLDS = 0.35, BACK = 0.5;
/** Whoever stands in front of it as it rolls is run over, at most once in so many milliseconds. */
const RUNS_OVER = 2500, SLOWEST = 0.3;
/** So often the browsers hear where it is, in milliseconds. */
const TELLS = 100;

export const puffball: Camp = {
  idea: 'Roll the giant puffball up to the gate. More of you push faster, and enemies push back.',
  name: 'The Rolling Puffball', people: 'Three or four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'A palisade closes the only way, and no weapon gets through its gate. But a giant puffball lies at the bottom of the road. Stand next to it and it rolls uphill, faster with each of you. Enemies that fight beside it push it back, so some of you push while the others keep them away. Whoever stands in its way is run over. At the gate it bursts, and its dust stuns everyone behind it.',
  gives: { blue_silk: 4, golden_acorn: 1, moon_moss: 2 },
  build(s: OnStage) {
    const lengths = ROAD.slice(1).map(([r, u], i) => Math.hypot(r - ROAD[i]![0], u - ROAD[i]![1])), long = lengths.reduce((a, b) => a + b, 0);
    /** The spot so many tiles along the road. */
    const along = (gone: number) => { let left = gone, i = 0; while (i < lengths.length - 1 && left > lengths[i]!) left -= lengths[i++]!; const [a, b] = ROAD[i]!, [r, u] = ROAD[i + 1]!, t = Math.min(1, left / lengths[i]!); return s.at(a + (r - a) * t, b + (u - b) * t); };
    const gate = s.gate([-3, 18.2], [3, 18.2]);
    s.put('totem', -3.9, 17.8, FRONT); s.put('totem', 3.9, 17.8, FRONT);
    s.put('logseat', 4.6, -21.6, FRONT + 0.3); s.put('crates', -5, -18.4, FRONT); s.put('hutpatched', -11.6, -13, FRONT); s.put('cookpot', 11.6, 1, FRONT); s.put('hut', 12.6, 6.6, FRONT); s.put('lookout', -3.4, 8.6, FRONT); s.put('bunting', 3.4, 23, FRONT); s.put('bunting', -3.4, 23, FRONT);
    s.put('chieftent', 0, 33.6, FRONT); s.put('fire', -4.6, 27); s.put('drum', 5, 29.4, FRONT + 0.2); s.put('rack', -5.4, 30, FRONT - 0.2);
    s.squad([['imp', 'veteran', -2.4, -17.6], ['imp', 'scrapper', 2.6, -18]], { near: 6 });
    const last = s.squad([['imp', 'champion', 0, 27, 0.7], ['totter', 'elite', -4, 25.4], ['mender', 'veteran', 2.6, 29], ['netter', 'veteran', 4, 25.4]], { near: 9 });
    /** Who comes, once it has rolled this part of the way. */
    const waves: readonly { at: number; says: string; who: readonly Who[] }[] = [
      { at: 0.1, says: 'They want it back! Keep them off the puffball while others push.', who: [['imp', 'elite', -10.6, -9], ['imp', 'veteran', -11, -11], ['netter', 'scrapper', -9, -7.6]] },
      { at: 0.38, says: 'More of them from the right!', who: [['totter', 'elite', 11, 1.8], ['imp', 'veteran', 10, 0], ['whirl', 'veteran', 11.6, 4]] },
      { at: 0.64, says: 'From the front and from behind!', who: [['imp', 'elite', 1, 11.6], ['netter', 'veteran', -1.4, 10.4], ['imp', 'elite', -4.6, -4.6, 0.7]] },
      { at: 0.86, says: 'Nearly there. The last ones hold the gate!', who: [['totter', 'elite', 0, 14.6, 0.7], ['imp', 'elite', 4, 11]] },
    ];
    s.says = 'The gate won’t open for any weapon. Beat the guards and roll the puffball up the road.';
    s.lastChest(0, 31);
    let gone = 0, next = 0, was = s.now, told = 0, state = '', over = false;
    const ran = new Map<Imp, number>();
    if (s.wasBeaten(last)) { gate.fall(); return; }
    s.rolls({ ...along(0), radius: THICK, pushed: 0 });
    s.each(() => {
      const ms = s.now - was; was = s.now;
      if (over) return;
      const at = along(gone), pushers = s.able.filter(p => far(p, at) < REACH).length, holders = s.foesHere.filter(f => f.hp > 0 && f.target !== null && far(f, at) < REACH).length;
      const push = SPEEDS[Math.min(pushers, SPEEDS.length - 1)]!, speed = Math.max(-BACK, push - holders * HOLDS / s.slower), before = gone;
      gone = Math.max(0, Math.min(long, gone + speed * ms / 1000));
      const now = along(gone);
      // Whoever it rolls over is hurt and lies there for a moment.
      if (speed >= SLOWEST) for (const f of s.foesHere) {
        const ahead = (f.x - at.x) * (now.x - at.x) + (f.z - at.z) * (now.z - at.z) > 0;
        if (!ahead || far(f, now) > THICK + 0.5 || s.now < (ran.get(f) ?? 0)) continue;
        ran.set(f, s.now + RUNS_OVER); s.hurt(f, 0.6, 1400); s.news({ t: 'burst', x: f.x, z: f.z, radius: 1 });
      }
      if (gone !== before || s.now - told >= 1000) { if (s.now - told >= TELLS) { told = s.now; s.rolls({ ...now, radius: THICK, pushed: gone > before ? pushers : 0 }); } }
      const wave = waves[next];
      if (wave && gone >= wave.at * long) { next++; state = ''; s.come(wave.who, wave.says); }
      const does = pushers && holders && speed <= 0 ? 'held' : gone > 1 && speed < 0 ? 'back' : '';
      if (does !== state && does) s.says = does === 'held' ? 'Enemies hold the puffball. Get them away from it!' : 'It rolls back down! Somebody has to push.';
      if (does) state = does;
      if (gone < long) return;
      over = true;
      // It bursts: the gate falls, and the dust reaches everyone behind it.
      s.rolls(null); gate.fall();
      s.news({ t: 'sound', what: 'break' });
      const { x, z } = now; for (const [r, u, radius] of [[0, 17, 2.6], [-2, 20, 2], [2, 21, 2], [0, 24, 2.6], [-3.4, 26, 2.2], [3.4, 26, 2.2]] as const) s.news({ t: 'burst', ...s.at(r, u), radius });
      for (const f of last.foes) if (f.hp > 0) s.hurt(f, 1, 4500);
      for (const f of s.foesHere) if (!last.foes.includes(f) && far(f, { x, z }) < 5) s.hurt(f, 1, 3000);
      s.says = 'It burst! Everyone behind the gate is stunned. Go!';
      s.send(last);
    });
  },
};

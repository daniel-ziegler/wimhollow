import { STEP_MS } from '../../config';
import { far } from '../../numbers';
import { fullHealth, kindOf } from '../kinds';
import type { At } from '../../isles-land';
import type { Camp, Stage } from './stage';

const FULL = 10, /** It loses a piece each time so many milliseconds pass while it runs or waits. */ LOSES = 9000, FRIGHT = 3.4, /** Tiles a second. */ RUNS = 5.4;
/** Where it waits, and the corners on its way to the next place. */
const WAITS: readonly At[] = [[-7.4, -13.4], [11.6, -3.6], [-10.4, 13], [9, 22.6]], WAYS: readonly (readonly At[])[] = [[[-5.6, -11], [0.6, -8]], [[7.6, 1.2], [1.6, 6.4]], [[-1.4, 14], [4, 18]]];

export const sack: Camp = {
  name: 'The Runaway Sack', people: 'One or more',
  line: 'A thief carries off the treasure of the camp, and runs to the next yard whenever you get close, until it has nowhere left to go. Things fall out all the time. Fight every guard, or run past them after the thief, but then they all follow you.',
  gives: { golden_acorn: 1, thistle_tuft: 2 },
  bonus: 'What is still in the sack: up to 4 Blue silk, 3 Golden acorns and 5 Gem seeds, and a Violet silk with 7 or more things left',
  build(s: Stage) {
    for (const [r, u] of [[-13, -20], [11, -11], [-13, 6]] as const) s.put('tent', r, u, 1);
    s.put('fire', 8.4, -7); s.put('fire', -7, 9.4); s.put('banner', -8.6, -10.6); s.put('banner', 5.6, 16.6);
    s.fence([2.6, -11.6], [4.4, -13]); s.fence([-3, 5.6], [-1.6, 3.6]);
    s.squad([['imp', 'veteran', -10.6, -14], ['imp', 'scrapper', -7, -16.4]], { near: 6 });
    s.squad([['imp', 'veteran', 7, -4], ['netter', 'veteran', 10.4, -6], ['cub', 'veteran', 5.4, -7.4]], { near: 6 });
    s.squad([['netter', 'veteran', -7, 12.6], ['imp', 'elite', -5, 8], ['imp', 'veteran', -9.6, 7]], { near: 6 });
    const run = s.squad([], { near: 0 }), goal = s.at(...WAITS[0]!), thief = s.foe(run, ['imp', 'master', ...WAITS[0]!], { goal, lasts: 1.6 });
    // Its friends at the end of the way.
    s.squad([['netter', 'elite', 6.6, 21.6], ['imp', 'veteran', 11, 19]], { near: 6 });
    let yard = 0, way: At[] = [], left = FULL, loses = s.now + LOSES, started = false, over = false;
    const carries = () => s.news({ t: 'sack', id: over ? null : thief?.id ?? null, left });
    carries();
    s.each(() => {
      if (!thief) return;
      if (thief.hp <= 0) {
        if (over) return;
        over = true; carries();
        s.extra = { blue_silk: Math.ceil(left / 3), golden_acorn: Math.floor(left / 3), gem_seed: Math.ceil(left / 2), ...(left >= 7 && { violet_silk: 1 }) };
        s.finish(`You have the sack, with ${left} of ${FULL} things still in it.`);
        return;
      }
      const cornered = yard === WAITS.length - 1 && !way.length, full = fullHealth(kindOf(thief), thief, true);
      // Nobody beats it before it has nowhere left to run. Until then blows only drive it on.
      if (!cornered) thief.hp = Math.max(thief.hp, full * (0.85 - yard * 0.15));
      const who = s.nearest(thief, FRIGHT);
      if (started && s.now >= loses && left > 1 && !cornered) { left--; loses = s.now + LOSES; carries(); s.news({ t: 'burst', x: thief.x, z: thief.z, radius: 0.7, look: 'dust' }); }
      if (way.length) {
        // It minds nobody while it runs, and no blow stops it: it is moved from here, a little faster than somebody who walks.
        thief.target = null; thief.mad = false; thief.slowed = 0; thief.stun.over = 0; thief.state = 'chase';
        const gap = far(thief, goal), step = Math.min(gap, RUNS * STEP_MS / 1000) / Math.max(gap, 0.01), x = thief.x + (goal.x - thief.x) * step, z = thief.z + (goal.z - thief.z) * step;
        thief.facing = Math.atan2(goal.x - thief.x, goal.z - thief.z); thief.x = x; thief.z = z;
        if (far(thief, goal) < 0.9) { way.shift(); const next = way[0]; if (next) Object.assign(goal, s.at(...next)); else thief.slowed = 1; }
      } else if (!cornered && (who || thief.hitBy.size && thief.target !== null || thief.hp < full * (0.95 - yard * 0.15))) {
        started = true; way = [...WAYS[yard]!, WAITS[++yard]!]; Object.assign(goal, s.at(...way[0]!)); thief.target = null;
        s.news({ t: 'sound', what: 'coin' });
      } else if (cornered && who && thief.target === null) thief.target = who.id;
      s.says = cornered ? `The thief can’t get away any more. ${left} of ${FULL} things are left.` : started ? `After the thief! ${left} of ${FULL} things are still in the sack.` : 'There is the thief with the sack.';
    });
  },
};

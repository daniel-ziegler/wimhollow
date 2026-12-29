import { far } from '../../numbers';
import { wayOf } from '../../isles-land';
import type { Camp, Stage } from './stage';

const LANES = [-3.4, 0, 3.4] as const, ROLL = { from: 12.6, long: 39, speed: 8.4, wide: 1.25, damage: 20, warns: 1100, every: 3300 };
/** Which lanes a ball comes down, wave after wave. One is always free. */
const WAVES = [[0], [1], [2], [0, 2], [1], [0, 1], [2], [1, 2]] as const;

export const hill: Camp = {
  name: 'Rolling Hill', people: 'One or two',
  line: 'Cubs roll huge thistle balls down the way up. Step into the next lane or a niche, and let the balls hit the enemies on the way. They stop once the two at the top have fallen.',
  gives: { blue_silk: 2, golden_acorn: 2, soft_fur: 4, thistle_tuft: 6 },
  build(s: Stage) {
    for (const [r, u] of [[-5.1, -19], [5.1, -17], [5, 6], [-5, -4]] as const) s.put('thistles', r, u);
    s.put('banner', -5.6, 13.4); s.put('banner', 5.6, 13.4);
    for (const r of LANES) s.put('rack', r, 14.4);
    s.squad([['cub', 'scrapper', -6.8, -12], ['cub', 'scrapper', 1.4, -11]], { near: 6 });
    s.squad([['cub', 'veteran', 6.8, -4], ['imp', 'veteran', -1, -2.6]], { near: 6 });
    s.squad([['cub', 'veteran', -6.8, 4], ['cub', 'scrapper', 1.6, 5]], { near: 6 });
    const pushers = s.squad([['cub', 'veteran', -2, 16.4], ['cub', 'veteran', 2, 16.4]], { near: 5 }), boss = s.squad([['cub', 'elite', 0, 20.6], ['imp', 'scrapper', -4, 19.4], ['imp', 'scrapper', 4, 19.4]], { near: 5 });
    s.chest(0, 24.4, { opened: () => s.finish() });
    let next = s.now + 2500, wave = 0;
    const way = wayOf(0, -1);
    s.each(() => {
      if (!pushers.left) { if (!s.done) s.says = boss.left ? 'No more balls. Only the big one and its friends are left.' : 'Open the chest.'; return; }
      s.says = 'Stay out of the red lanes.';
      // Nobody rolls anything while they fight, or while nobody is on the hill.
      if (s.now < next || pushers.fights || !s.able.length) return;
      next = s.now + ROLL.every;
      for (const lane of WAVES[wave++ % WAVES.length]!) {
        const from = s.at(LANES[lane], ROLL.from);
        s.warn({ shape: 'lane', ...from, way, long: ROLL.long, wide: ROLL.wide }, ROLL.warns, () => { if (pushers.foes.some(f => f.hp > 0 && far(f, from) < 12)) s.roll(from, way, ROLL.long, ROLL.speed, ROLL.wide, ROLL.damage); });
      }
    });
  },
};

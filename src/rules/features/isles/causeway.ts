import { inLane, type Mark } from '../bosses/marks';
import { wayOf, type At } from '../../isles-land';
import type { Camp, Stage } from './stage';

const HORN = { /** The first horn leaves more time than the last. */ every: [5600, 4800, 4000], warns: 1300, damage: 8, push: 7, hits: 5 };
/** Rocks on the causeways, see isles-land.ts. Whoever stands behind one, seen from the horn, feels nothing. */
const STONES: readonly At[] = [[-2.9, -13.7], [2.3, -13.6], [2.6, -3.1], [-2.8, 3.6], [-2.2, 12.1], [0.4, 16.7]];
const HORNS: readonly { at: At; to: At }[] = [{ at: [8.6, -8.6], to: [-9.4, -18.9] }, { at: [-9.4, 6.8], to: [7.2, -4.6] }, { at: [5.6, 19.4], to: [-7.4, 10.4] }];

export const causeway: Camp = {
  name: 'Hornblowers’ Causeway', people: 'Two or more',
  line: 'Three narrow causeways, each with a great horn at its end that blows you back. Run from rock to rock between two blasts. A blast throws enemies about too, and a few blows silence a horn.',
  gives: { violet_silk: 1, blue_silk: 1, golden_acorn: 3, horn_chip: 5, iron_nugget: 5 },
  build(s: Stage) {
    const stones = STONES.map(at => s.at(...at));
    // No Moletains: beside a narrow way they dig into a nook of the shore, see nobody from there and never come up again.
    const crews = [
      s.squad([['imp', 'veteran', 6.4, -8], ['cub', 'veteran', 10.6, -6.6], ['imp', 'veteran', 9.6, -11.6]], { near: 6 }),
      s.squad([['oompaw', 'veteran', -11.4, 9], ['imp', 'elite', -9, 4], ['imp', 'veteran', -12.4, 5]], { near: 6 }),
      s.squad([['cub', 'elite', 8.6, 21.6], ['oompaw', 'elite', 3.4, 23], ['imp', 'veteran', 8.4, 17]], { near: 6 }),
    ];
    HORNS.forEach(({ at, to }, i) => {
      const thing = s.put('greathorn', ...at, i === 1 ? 1 : 0), dr = to[0] - at[0], du = to[1] - at[1], far = Math.hypot(dr, du), way = wayOf(dr, du), from = s.at(at[0] + dr / far * 1.4, at[1] + du / far * 1.4), mark: Mark = { shape: 'lane', ...from, way, long: far - 1, wide: 1.9 };
      let hits = 0, next = 0, quiet = false;
      const off = s.target(thing, 0.85, () => { if (++hits < HORN.hits) return; quiet = true; off(); s.change(thing, 'greathorndown'); s.news({ t: 'sound', what: 'break' }); });
      // Behind a rock: it lies between the horn and them, and they are close to it.
      const sheltered = (p: { x: number; z: number }) => { const own = inLane(from, way, p); return stones.some(stone => { const rock = inLane(from, way, stone); return own.along > rock.along && own.along - rock.along < 2.6 && Math.abs(own.aside - rock.aside) < 0.95; }); };
      const behind = stones.filter(stone => { const rock = inLane(from, way, stone); return rock.along > 0 && rock.along < far && Math.abs(rock.aside) < 2.4; }).map(stone => ({ x: stone.x + Math.sin(way) * 1.45, z: stone.z + Math.cos(way) * 1.45 }));
      s.each(() => {
        // Only while somebody is on its causeway.
        if (quiet || s.now < next || !s.able.some(p => { const { along, aside } = inLane(from, way, p); return along > -1 && along < far + 3 && Math.abs(aside) < 4; })) return;
        next = s.now + HORN.every[i]!;
        s.warn(mark, HORN.warns, () => {
          if (quiet) return;
          s.news({ t: 'sound', what: 'horn' }); s.news({ t: 'burst', ...from, radius: far, look: 'wind', way });
          s.strike(mark, { damage: HORN.damage, push: HORN.push, way, foes: 0.4, stuns: 900, spares: sheltered });
        }, behind);
      });
    });
    s.lastChest(8, 24.4);
    s.each(() => { if (!s.done) s.says = crews[2]!.left ? 'Stand behind a rock when a horn blows.' : 'Open the chest.'; });
  },
};

import type { ItemId, Items } from '../../items';
import { isDown } from '../combat';
import type { Camp, Gate, Stage, Who } from './stage';

const ROOMS: readonly { who: readonly Who[]; chest: readonly [number, number]; gives: Items }[] = [
  { who: [['imp', 'veteran', -3, -11], ['totter', 'veteran', 3, -12], ['imp', 'scrapper', 0, -9.6]], chest: [0, -8], gives: { blue_silk: 1, golden_acorn: 1 } },
  { who: [['imp', 'elite', 0, 5], ['whirl', 'elite', -4, 3], ['totter', 'veteran', 4, 3], ['imp', 'veteran', 2, 0.6]], chest: [0, 8], gives: { blue_silk: 2, golden_acorn: 2, gem_seed: 3 } },
  { who: [['bellstilt', 'master', 0, 20], ['imp', 'master', -4, 18], ['whirl', 'elite', 4, 18], ['imp', 'elite', -3, 14.6], ['imp', 'elite', 3.4, 14.6]], chest: [0, 24], gives: { violet_silk: 3, golden_acorn: 4 } },
];
const NAMES: { readonly [I in ItemId]?: string } = { blue_silk: 'Blue silk', violet_silk: 'Violet silk', golden_acorn: 'Golden acorns', gem_seed: 'Gem seeds' };

export const burrow: Camp = {
  name: 'The Greedy Burrow', people: 'One for the first room, four for the last',
  line: 'Three rooms, each much harder than the last and worth much more. What you find is only yours once you ring the bell of a room and go home. If everyone falls first, half of it is gone.',
  gives: {}, rare: true,
  bonus: 'First room 1 Blue silk and 1 Golden acorn, second 2 Blue silk, 2 Golden acorns and 3 Gem seeds, last 3 Violet silk, 4 Golden acorns and a rare find',
  build(s: Stage) {
    const pot: Partial<Record<ItemId, number>> = {}, gates: Gate[] = [];
    let ends = false, lost = false, room = 0;
    const says = () => (Object.entries(pot) as [ItemId, number][]).filter(([, n]) => n).map(([item, n]) => `${n} ${NAMES[item] ?? item}`).join(', ') || 'nothing yet';
    // Each room is shut behind the one before.
    for (const u of [-17.6, -4.9, 11.2]) { const wide = u === -17.6 ? 5.4 : u < 0 ? 5 : 5; s.fence([-wide - 1.2, u], [-1.6, u]); s.fence([1.6, u], [wide + 1.2, u]); }
    for (const u of [-4.9, 11.2]) gates.push(s.gate([-0.8, u], [0.8, u]));
    for (const [r, u] of [[-5, -14.6], [5, -15], [-6, 0], [6, 0.4], [-6.6, 15], [6.8, 16]] as const) s.put('caps', r, u);
    ROOMS.forEach(({ who, chest, gives }, i) => {
      s.squad(who, { near: i ? 7.5 : 6 });
      const bell = s.put('bell', chest[0] + 3, chest[1] - 0.6);
      s.chest(...chest, {
        gives: {}, near: 7.5, shut: () => (ends ? 'You have rung the bell. The burrow is shut until tomorrow night.' : null),
        opened: () => {
          room = i + 1;
          for (const [item, n] of Object.entries(gives) as [ItemId, number][]) pot[item] = (pot[item] ?? 0) + n;
          s.news({ t: 'sound', what: 'coin' });
          s.later(900, () => gates[i]?.fall());
          s.target(bell, 0.7, () => {
            if (ends) return;
            ends = true; s.news({ t: 'sound', what: 'horn' });
            s.extra = { ...pot };
            const what = says();
            // Only the last room has something rare.
            if (room < ROOMS.length) { s.done = true; s.says = `Yours: ${what}.`; s.give(pot); } else s.finish(`You cleared all of it: ${what}.`);
          });
        },
      });
    });
    s.each(() => {
      if (ends) return;
      const down = s.here.length > 0 && s.here.every(p => isDown(s.adventure, p));
      if (down && !lost && room) { lost = true; for (const item of Object.keys(pot) as ItemId[]) pot[item] = Math.floor(pot[item]! / 2); }
      if (!down) lost = false;
      s.says = !room ? 'Clear the room and open its chest.' : `So far: ${says()}. ${room < ROOMS.length ? 'Hit the bell to keep it, or go on.' : 'Hit the bell to keep it.'}`;
    });
  },
};

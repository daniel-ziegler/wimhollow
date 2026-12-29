import { FRONT, type Camp, type Stage } from './stage';

export const terraces: Camp = {
  name: 'The Honey Terraces', people: 'Two to four',
  line: 'Grumblehives have dug their hill into steps and planted each with flowers for their honey. The stairs go up from side to side, and whoever stands above throws honey down. Thistlurks sleep in the beds. The queen lives at the top, by the honey tree.',
  gives: { beeswax: 6, blue_silk: 2, golden_acorn: 4, gem_seed: 3 },
  build(s: Stage) {
    const bed = (from: number, to: number, u: number) => { for (let r = from; r <= to; r += 1.7) s.put('flowerbed', r, u, FRONT); };
    // The lowest step, with the gate of flowers.
    s.put('flowerarch', 0, -19, FRONT); s.put('honeysign', 3.2, -17.8, FRONT); bed(-8, -4.6, -12); bed(-7.4, -4, -14.4); s.put('skep', 8, -13); s.put('honeypot', 6.8, -14.6, FRONT);
    s.squad([['hive', 'scrapper', -1.4, -11.6], ['thistlurk', 'veteran', -3, -13.4]], { near: 6 });
    // Skeps in a row, where the way goes to the left.
    for (const r of [-1.6, 0.8, 3.2]) s.put('skep', r, -2.4); bed(-2, 2, -6.4); s.put('honeypot', 5, -2.2, FRONT); s.put('flowerarch', -6.6, -4.6, FRONT);
    s.squad([['hive', 'veteran', 1.4, -4.4], ['thistlurk', 'veteran', -3.6, -5], ['thistlurk', 'veteran', -3.4, -3]], { near: 6 });
    // The press, where combs become honey, and the way back to the right.
    s.put('honeypress', -1.2, 7, FRONT); s.put('honeypot', 0.8, 6.8, FRONT); s.put('honeypot', 1.6, 7.6, FRONT); bed(-9, -5.6, 6.4); bed(2.4, 5.8, 2.6); s.put('skep', 8.8, 4.4);
    s.squad([['hive', 'elite', 0.4, 4.6], ['thistlurk', 'elite', 3, 4.8], ['hive', 'scrapper', 5.6, 5.4]], { near: 6.5 });
    // The honey tree.
    s.put('honeytree', 0, 24, FRONT); for (const [r, u] of [[-4.6, 23], [4.8, 22.8], [-6.4, 20.6], [6.6, 20.4]] as const) s.put('honeypot', r, u, FRONT); bed(-7.4, -4, 13.4); bed(-7.6, -5.8, 17.6); bed(5.8, 7.6, 17.6);
    s.squad([['hive', 'master', 0, 20.4], ['thistlurk', 'elite', -3.4, 18.4], ['thistlurk', 'elite', 3.4, 18.4]], { near: 6.5 });
    s.says = 'They throw honey down from the step above.';
    s.lastChest(2.8, 21.6);
  },
};

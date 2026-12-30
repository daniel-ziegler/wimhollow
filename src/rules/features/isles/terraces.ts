import { FRONT, type Camp, type Stage } from './stage';

export const terraces: Camp = {
  idea: 'Climb while honey rains down, from step to step.',
  name: 'The Honey Terraces', people: 'Two to four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'Grumblehives have dug their hill into steps and planted each with flowers for their honey. The stairs go up from side to side, and whoever stands above throws honey down. Thistlurks sleep in the beds. The queen lives at the top, by the honey tree.',
  gives: { violet_silk: 2, beeswax: 6, blue_silk: 2, golden_acorn: 4, gem_seed: 3 },
  build(s: Stage) {
    // The lowest step, with the gate of flowers.
    s.put('flowerarch', 3, -19, FRONT); s.put('honeysign', 6, -17.4, FRONT); s.put('roundbed', -3, -12.4, FRONT + 0.3); s.put('bentbed', 7, -15.6, FRONT - 0.35); s.put('flowerbed', -0.6, -15.8, FRONT + 0.15); s.put('skep', 9.8, -11.4); s.put('skep', 8.6, -10.2); s.put('honeypot', 10, -13.4, FRONT);
    const gate = s.squad([['hive', 'scrapper', 2.4, -12.8], ['thistlurk', 'veteran', -0.6, -14], ['thistlurk', 'elite', 5.4, -12, 0.35]], { near: 6 });
    // Skeps on the step that reaches out to the left, where people look back down at the gate.
    s.put('skep', -11.6, -5.6); s.put('skep', -12.2, -3.4); s.put('skep', -10.4, -0.8); s.put('bentbed', -7, -6.4, FRONT + 0.1); s.put('roundbed', 1.6, -4.4, FRONT); s.put('honeypot', -12, -7, FRONT); s.put('flowerarch', -3, -5.8, FRONT - 0.12); s.put('flowerbed', -5.8, -0.6, FRONT - 0.2);
    const skeps = s.squad([['hive', 'elite', -8, -3.4, 0.6], ['thistlurk', 'elite', -4, -2.8, 0.45], ['thistlurk', 'veteran', -9.6, -5.2]], { near: 6 });
    // The press, where combs become honey, on the step that reaches out to the right.
    s.put('honeypress', 11.2, 6, FRONT - 0.3); s.put('honeypot', 9.4, 6.8, FRONT); s.put('honeypot', 12, 4.2, FRONT); s.put('bentbed', 7.4, 2.4, FRONT + 0.15); s.put('roundbed', -1.4, 5.4, FRONT + 0.4); s.put('skep', 13, 5.4);
    const press = s.squad([['hive', 'elite', 5.4, 4], ['thistlurk', 'elite', 8, 4, 0.45], ['hive', 'veteran', 2.4, 4.6]], { near: 6.5 });
    // The honey tree.
    s.put('honeytree', -1, 23, FRONT); for (const [r, u] of [[-5.2, 22], [3.4, 21.8], [-7, 18.4], [5.2, 18.8]] as const) s.put('honeypot', r, u, FRONT); s.put('bentbed', -5.8, 14.2, FRONT + 0.4); s.put('roundbed', 4.6, 14.4, FRONT); s.put('flowerbed', -7.2, 16.6, FRONT + 0.3); s.put('skep', 5.8, 17);
    const queen = s.squad([['hive', 'master', -1, 19.4], ['thistlurk', 'elite', -4.4, 17.6, 0.45], ['thistlurk', 'veteran', 2.4, 17.6]], { near: 6.5 });
    s.below(queen, 0.55, () => s.come([['thistlurk', 'veteran', -5.4, 14.6], ['hive', 'scrapper', 3.6, 14.4]], 'The queen hums, and the hill answers: more of them behind you!'));
    s.noise([gate, skeps, press], [['thistlurk', 'elite', -3, 8], ['thistlurk', 'elite', 1, 8], ['hive', 'veteran', -1, 9]], 'Two steps at once! The noise wakes more Thistlurks in the beds.');
    s.says = 'They throw honey down from the step above.';
    s.lastChest(1.8, 20.6);
  },
};

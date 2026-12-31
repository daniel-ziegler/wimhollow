import { FRONT, type Camp, type Stage } from './stage';

export const den: Camp = {
  idea: 'Choose a side. Whoever you pass by comes when their mother calls.',
  name: 'The Bramble Den', people: 'Two to four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'A family of thistle cubs lives between these rocks. The small ones play at the waterhole. From there one way goes up to the ledge at the left, where the others lie in the sun, and one through the dry grass at the right, where not every thistle is one. Both end below the cave, and their mother is at home. When she is hurt she calls the family, so whoever you left behind you comes too, and her strongest with them. Beat them group by group, and hardly anybody is left to call.',
  gives: { violet_silk: 2, golden_acorn: 5, blue_silk: 2, gem_seed: 4, moon_moss: 2 },
  build(s: Stage) {
    // The waterhole, where the small ones play.
    s.put('deadwood', 7.2, -12.8, FRONT - 0.2); for (const [r, u] of [[-3.8, -8], [3.4, -9.6], [-7.6, -7.6], [8.6, -9.4], [-8.4, -13]] as const) s.put('drygrass', r, u, r);
    const small = s.squad([['cub', 'veteran', -3.6, -12.4], ['cub', 'veteran', 3.4, -11.6], ['cub', 'scrapper', 5.2, -9.8]], { near: 6 });
    // The ledge in the sun.
    s.put('deadwood', -8.6, 7.6, FRONT + 0.3); for (const [r, u] of [[-5, 3], [-14.6, 3.4], [-6, -1.6]] as const) s.put('drygrass', r, u, r);
    const ledge = s.squad([['cub', 'elite', -9.4, 3, 0.65], ['cub', 'elite', -7.6, 4.2, 0.45], ['cub', 'scrapper', -11, 1.9]], { near: 6 });
    // The dry grass, with thistles in it.
    for (const [r, u, look] of [[8, 1.4, 'thistles'], [11.8, 3.8, 'thistles'], [6.6, 5.4, 'thistle'], [12.6, 0.8, 'thistle'], [9.4, 6.2, 'thistles'], [10.2, -0.6, 'thistle'], [6.4, 6.9, 'thistle']] as const) s.put(look, r, u);
    for (const [r, u] of [[7, 0.2], [9.2, 1], [12.2, 2.4], [8.2, 5.2], [10.8, 7.2], [13.4, 4.8], [5.4, 3.4]] as const) s.put('drygrass', r, u, r);
    const grass = s.squad([['thistlurk', 'elite', 9.6, 3, 0.6], ['thistlurk', 'veteran', 7.4, 3.6], ['thistlurk', 'scrapper', 11, 5.8]], { near: 5.5 });
    // The cave.
    s.put('denmouth', 0, 22.6, FRONT); s.put('deadwood', 6.4, 16.2, FRONT + 0.5); for (const [r, u] of [[-3.4, 20.6], [3.8, 20.4], [-7.6, 14.2], [7.6, 13.6]] as const) s.put('drygrass', r, u, r);
    const mother = s.squad([['cub', 'master', 0, 17.6], ['cub', 'veteran', -3.4, 16.6], ['cub', 'scrapper', 3.4, 16.8]], { near: 6 });
    // Whoever people passed by on the way comes when she calls, and the last ones come out of the cave.
    s.below(mother, 0.6, () => { const passed = ledge.left + grass.left; s.come(passed ? [['cub', 'elite', -2, 20.4], ['cub', 'elite', 2, 20.4]] : [['cub', 'veteran', -2, 20.4], ['cub', 'scrapper', 2, 20.4]], passed ? 'She calls the whole family, also those that you passed by!' : 'She calls, and two more come out of the cave!'); s.send(ledge); s.send(grass); });
    s.noise([small, ledge, grass], [['cub', 'elite', -3, 10], ['cub', 'elite', 3, 10], ['thistlurk', 'elite', 0, 10]], 'Two groups at once! The noise brings more cubs out from between the rocks.');
    s.says = 'Two ways lead up to the cave.';
    s.lastChest(2.6, 19.4, true);
  },
};

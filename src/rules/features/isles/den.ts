import { FRONT, type Camp, type Stage } from './stage';

export const den: Camp = {
  name: 'The Bramble Den', people: 'One to four',
  line: 'A family of thistle cubs lives in these rocks. The small ones play by the pool. From there one way goes up past the nests at the left and one through the thistles at the right, where not every thistle is one. Both end below the den, and their mother is at home.',
  gives: { golden_acorn: 5, blue_silk: 2, gem_seed: 4, moon_moss: 2 },
  build(s: Stage) {
    // The pool, where the small ones play.
    s.put('clawlog', 6.2, -12.6, FRONT - 0.2); s.put('berries', -6.2, -12.4, FRONT); s.put('berries', 5.4, -7.6, FRONT);
    s.squad([['cub', 'scrapper', -3.6, -12.4], ['cub', 'scrapper', 3.4, -11.4], ['cub', 'scrapper', 4.6, -9.4]], { near: 6 });
    // The nests on the left ledge.
    s.put('nest', -11.4, 4, FRONT); s.put('nest', -8.2, 6.2, FRONT + 0.3); s.put('nest', -12.6, 0.6, FRONT); s.put('berries', -6.2, 2.4, FRONT); s.put('clawlog', -9.8, 8.4, FRONT);
    s.squad([['cub', 'veteran', -9.4, 3], ['cub', 'veteran', -7.6, 4.2], ['cub', 'scrapper', -11, 1.6]], { near: 6 });
    // The thistles on the right one.
    for (const [r, u, look] of [[8, 1.4, 'thistles'], [11.8, 3.8, 'thistles'], [6.6, 5.4, 'thistle'], [12.6, 0.8, 'thistle'], [9.4, 6.2, 'thistles'], [10.2, -0.6, 'thistle'], [6.4, 6.9, 'thistle']] as const) s.put(look, r, u);
    s.squad([['thistlurk', 'elite', 9.6, 3], ['thistlurk', 'veteran', 7.4, 3.6], ['thistlurk', 'veteran', 11, 5.8]], { near: 5.5 });
    // The den.
    s.put('denmouth', 0, 22, FRONT); s.put('nest', -4.8, 19.6, FRONT); s.put('nest', 5, 19.2, FRONT); s.put('berries', -2.6, 19.4, FRONT); s.put('clawlog', 6.2, 15.6, FRONT + 0.4); s.put('thistles', -7, 16);
    s.squad([['cub', 'master', 0, 17.6], ['cub', 'veteran', -3.4, 16.6], ['cub', 'veteran', 3.4, 16.8]], { near: 6 });
    s.says = 'Two ways lead up to the den.';
    s.lastChest(2.8, 19.6);
  },
};

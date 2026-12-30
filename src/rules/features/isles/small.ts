// Small camps: one group in an enclosure of its own, on the way to somewhere else. Small doesn't mean easy.
import { FRONT, type Camp, type Stage } from './stage';

export const supper: Camp = {
  name: 'Supper under the Rock', people: 'One or two', size: 'small',
  line: 'Four imps have found a nook under a rock face, out of the wind, and cook there. One group, one fight, one small chest.',
  gives: { golden_acorn: 1, thistle_tuft: 3, gem_seed: 1 },
  build(s: Stage) {
    s.palisade([-6, -6.4], [-2, -7.2]); s.palisade([2, -7.2], [6, -6.4]); s.put('banner', -1.8, -7.6); s.put('banner', 1.8, -7.6);
    s.put('cookpot', 0.6, 0.6, FRONT); s.put('logseat', -1.8, 0.4, FRONT + 1); s.put('logseat', 3, 0.4, FRONT + 1); s.put('hutpatched', -6, 3.4, FRONT - 0.2); s.put('laundry', 6, 3.8, FRONT); s.put('bedroll', -3.2, 3.8, FRONT + 0.1); s.put('crates', 7.6, 0.2, FRONT); s.put('bunting', 1.2, 5.4, FRONT);
    s.squad([['imp', 'veteran', -1.4, -1.4], ['imp', 'scrapper', 2.6, -1.4], ['imp', 'scrapper', 0.6, 2.4], ['netter', 'scrapper', -3.4, 1.6]], { near: 6 });
    s.says = 'Something smells good.';
    s.lastChest(3.4, 3.4);
  },
};

export const pier: Camp = {
  name: 'The Lone Pier', people: 'One or two', size: 'small',
  line: 'A crew of Snare imps fishes from a pier that they have to themselves. Boards are narrow, so come off them before the nets fly.',
  gives: { blue_silk: 1, pale_silk: 2, gem_seed: 1 },
  build(s: Stage) {
    s.put('boat', -8.6, -13.4, FRONT + 0.3); s.put('netrack', -5, -14, FRONT); s.put('pierlamp', 2, -13, FRONT); s.put('fishbarrel', -1.8, -14.2, FRONT);
    s.put('fishstall', 0, -1.6, FRONT); s.put('fishbarrel', 6, -5.6, FRONT); s.put('pierlamp', -2.2, -5.6, FRONT); s.put('pierlamp', 6.4, -1.4, FRONT); s.put('boat', 8.6, -4, FRONT + 0.8);
    s.put('smokehut', 4, 9, FRONT); s.put('netrack', 7.6, 4.6, FRONT - 0.2); s.put('loot', 0, 7.4, FRONT);
    s.squad([['netter', 'veteran', 3, 5.4], ['netter', 'scrapper', 0, -3.4], ['imp', 'veteran', 4.4, -3.4]], { near: 6 });
    s.says = 'They fish here, and not only for fish.';
    s.lastChest(1.6, 6.4);
  },
};

export const ring: Camp = {
  name: 'The Fairy Ring', people: 'Two or three', size: 'small',
  line: 'Old mushrooms stand in a ring, and three friends turn in it. Whoever steps inside is asked to dance.',
  gives: { glowcap: 5, violet_silk: 1, golden_acorn: 1 },
  build(s: Stage) {
    s.put('dancering', 0, -0.6, FRONT); s.put('caplamp', -2.8, -7.8, FRONT); s.put('caplamp', 2.8, -7.8, FRONT); s.put('feasttable', -4.4, 7.2, FRONT); s.put('toadseat', -6, 5.8, FRONT); s.put('toadseat', -2.8, 6, FRONT); s.put('caplamp', 5, 6.2, FRONT); s.put('bellflower', 7.4, -1.4); s.put('bellflower', -7.4, -0.8);
    s.squad([['whirl', 'veteran', -2.6, 0.6], ['whirl', 'scrapper', 2.6, 0.4], ['totter', 'veteran', 0, 2.8]], { near: 5.4 });
    s.says = 'They have left room for one more.';
    s.lastChest(1.6, 7.4);
  },
};

export const lair: Camp = {
  name: 'The Old Mother’s Rock', people: 'Two to four, and hard', size: 'small',
  line: 'One beast on one rock. She is old, she has seen people before, and in the dry grass below lie two who keep her company. A small camp, but no easy one.',
  gives: { golden_acorn: 3, blue_silk: 2, moon_moss: 2 }, rare: true,
  build(s: Stage) {
    for (const [r, u] of [[3.4, -6.4], [6, -5], [-6.6, -7.4], [5, -8.4], [1.8, -4.6], [-7, -3.6], [7.6, -7.4], [-3.4, 8.8]] as const) s.put('drygrass', r, u, r);
    for (const [r, u] of [[4.4, -4.4], [-6.2, -5.4], [7, -3.6]] as const) s.put('thistles', r, u);
    s.put('deadwood', -6.4, 4.4, FRONT + 0.2);
    s.squad([['thistlurk', 'veteran', 4.6, -6.6], ['thistlurk', 'veteran', -5, -6.4]], { near: 5 });
    s.squad([['cub', 'elite', 0, 7]], { near: 6.5 });
    s.says = 'Someone watches you from up there.';
    s.lastChest(2.4, 9.2, true);
  },
};

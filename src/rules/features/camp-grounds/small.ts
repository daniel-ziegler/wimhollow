// Small camps: one group in an enclosure of its own, on the way to somewhere else. Small doesn't mean easy.
import { FRONT, type Camp, type OnStage, type Squad, type Who } from './stage';

export const supper: Camp = {
  idea: 'Four at the fire, and two more on their way home.',
  name: 'Supper under the Rock', people: 'One or two', size: 'small', group: 2, level: 5, kind: 'struggle',
  line: 'Four imps have found a nook under a rock face, out of the wind, and cook there. Two more are out for firewood, and they are never gone for long.',
  gives: { golden_acorn: 1, thistle_tuft: 3, gem_seed: 1 },
  build(s: OnStage) {
    s.palisade([-6, -6.4], [-2, -7.2]); s.palisade([2, -7.2], [6, -6.4]); s.put('banner', -1.8, -7.6); s.put('banner', 1.8, -7.6);
    s.put('cookpot', 0.6, 0.6, FRONT); s.put('logseat', -1.8, 0.4, FRONT + 1); s.put('logseat', 3, 0.4, FRONT + 1); s.put('hutpatched', -6, 3.4, FRONT - 0.2); s.put('laundry', 6, 3.8, FRONT); s.put('bedroll', -3.2, 3.8, FRONT + 0.1); s.put('crates', 7.6, 0.2, FRONT); s.put('bunting', 1.2, 5.4, FRONT);
    let others: Squad | null = null;
    const cooks = s.squad([['imp', 'veteran', -1.4, -1.4], ['imp', 'scrapper', 2.6, -1.4], ['imp', 'scrapper', 0.6, 2.4], ['netter', 'scrapper', -3.4, 1.6]], { near: 6 });
    let home = false, over = false;
    s.each(() => {
      if (!home && cooks.left <= 1) { home = true; s.come([['imp', 'elite', 0, -8.4, 0.26], ['imp', 'scrapper', -1.4, -9.2]], 'Two who were out for firewood come home!', squad => { others = squad; }); }
      if (!over && others && !cooks.left && !others.left) { over = true; s.says = 'Supper is yours. Open the chest.'; }
    });
    s.says = 'Something smells good.';
    s.chest(3.4, 3.4, { shut: () => (over ? null : 'Somebody is still guarding this chest.'), opened: () => s.finish() });
  },
};

export const pier: Camp = {
  idea: 'Get off the boards before the nets fly.',
  name: 'The Lone Pier', people: 'One or two', size: 'small', group: 2, level: 5, kind: 'struggle',
  line: 'A crew of Snare imps fishes from a pier that they have to themselves. Boards are narrow, so come off them before the nets fly.',
  gives: { blue_silk: 1, pale_silk: 2, gem_seed: 1 },
  build(s: OnStage) {
    s.put('boat', -8.6, -13.4, FRONT + 0.3); s.put('netrack', -5, -14, FRONT); s.put('pierlamp', 2, -13, FRONT); s.put('fishbarrel', -1.8, -14.2, FRONT);
    s.put('fishstall', 0, -1.6, FRONT); s.put('fishbarrel', 6, -5.6, FRONT); s.put('pierlamp', -2.2, -5.6, FRONT); s.put('pierlamp', 6.4, -1.4, FRONT); s.put('boat', 8.6, -4, FRONT + 0.8);
    s.put('smokehut', 4, 9, FRONT); s.put('netrack', 7.6, 4.6, FRONT - 0.2); s.put('loot', 0, 7.4, FRONT);
    s.squad([['netter', 'elite', 3, 5.4, 0.32], ['netter', 'scrapper', 0, -3.4], ['imp', 'grunt', 4.4, -3.4]], { near: 6 });
    s.says = 'They fish here, and not only for fish.';
    s.lastChest(1.6, 6.4);
  },
};

/** The dances of the Fairy Ring. From the second on they come in between the mushrooms. alone: who dances with somebody who has come without friends. The Ring lies close to the start, so it isn't to be a wall for them. */
const DANCES: readonly { says: string; who: readonly Who[]; alone: readonly Who[] }[] = [
  { says: 'They have left room for one more.', who: [['whirl', 'veteran', -2.6, 0.6], ['whirl', 'scrapper', 2.6, 0.4], ['totter', 'veteran', 0, 2.8]], alone: [['whirl', 'scrapper', -2.6, 0.6], ['totter', 'grunt', 0, 2.8]] },
  { says: 'The second dance! More of them step into the ring.', who: [['whirl', 'elite', -5.6, 2.4, 0.75], ['whirl', 'grunt', 5.6, 2.4], ['whirl', 'grunt', 0, -5]], alone: [['whirl', 'scrapper', -5.6, 2.4], ['whirl', 'grunt', 5.6, 2.4]] },
  { says: 'The last dance! The oldest of them join in.', who: [['whirl', 'scrapper', 0, 5], ['totter', 'elite', -5.4, -1, 0.36], ['whirl', 'grunt', 5.4, -1]], alone: [['whirl', 'grunt', 0, 5], ['totter', 'scrapper', -5.4, -1]] },
];

export const ring: Camp = {
  idea: 'Three dances, one after another. Save your strength for the last.',
  name: 'The Fairy Ring', people: 'One to three', size: 'small', group: 3, level: 7, kind: 'struggle',
  line: 'Old mushrooms stand in a ring, and three friends turn in it. Whoever steps inside is asked to dance, and there are three dances. Each brings more dancers than the one before.',
  xp: 450,
  gives: { glowcap: 3, blue_silk: 1, golden_acorn: 1 },
  build(s: OnStage) {
    s.put('dancering', 0, -0.6, FRONT); s.put('caplamp', -2.8, -7.8, FRONT); s.put('caplamp', 2.8, -7.8, FRONT); s.put('feasttable', -4.4, 7.2, FRONT); s.put('toadseat', -6, 5.8, FRONT); s.put('toadseat', -2.8, 6, FRONT); s.put('caplamp', 5, 6.2, FRONT); s.put('bellflower', 7.4, -1.4); s.put('bellflower', -7.4, -0.8);
    const [first] = DANCES;
    let few = s.alone, dance = s.squad(few ? first!.alone : first!.who, { near: 5.4 }), n = 1, waits = false, over = false;
    s.says = first!.says;
    s.chest(1.6, 7.4, { shut: () => (over ? null : 'The dance isn’t over yet.'), opened: () => s.finish() });
    s.each(() => {
      // A friend who comes before the first dance has begun brings the third partner in.
      if (few && (dance.fights || !dance.left)) few = false;
      else if (few && !s.alone) { few = false; s.foe(dance, first!.who[1]!); }
      if (over || waits || dance.left) return;
      const next = DANCES[n++];
      if (!next) { over = true; s.says = 'The dance is over. Open the chest.'; return; }
      waits = true;
      s.later(1600, () => s.come(s.alone ? next.alone : next.who, next.says, squad => { dance = squad; waits = false; }));
    });
  },
};

export const lair: Camp = {
  idea: 'She calls her cubs when she is hurt. Keep some strength for them.',
  name: 'The Old Mother’s Rock', people: 'Two to four, and hard', size: 'small', group: 3, level: 7, kind: 'hard',
  line: 'One beast on one rock. She is old, she has seen people before, and in the dry grass below lie two who keep her company. Hurt her, and her grown cubs come out from behind the rock. A small camp, but no easy one.',
  gives: { blue_silk: 2, golden_acorn: 1, moon_moss: 2 }, rare: true,
  build(s: OnStage) {
    for (const [r, u] of [[3.4, -6.4], [6, -5], [-6.6, -7.4], [5, -8.4], [1.8, -4.6], [-7, -3.6], [7.6, -7.4], [-3.4, 8.8]] as const) s.put('drygrass', r, u, r);
    for (const [r, u] of [[4.4, -4.4], [-6.2, -5.4], [7, -3.6]] as const) s.put('thistles', r, u);
    s.put('deadwood', -6.4, 4.4, FRONT + 0.2);
    s.squad([['thistlurk', 'elite', 4.6, -6.6], ['thistlurk', 'veteran', -5, -6.4]], { near: 5 });
    const mother = s.squad([['cub', 'master', 0, 7]], { near: 6.5 });
    s.below(mother, 0.6, () => s.come([['cub', 'elite', -5.4, 7, 0.34], ['cub', 'veteran', 5.6, 3]], 'She roars, and her grown cubs come!'));
    s.says = 'Someone watches you from up there.';
    s.lastChest(2.4, 9.2, true);
  },
};

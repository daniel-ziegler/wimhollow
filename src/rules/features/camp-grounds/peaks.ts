// Four camps on the mountain, each in front of a puzzle that teaches a weapon. None has a rule of its own: they are hard because of who stands there and how many, so that people come with friends.
// Nobody of them stands where it could notice somebody at the puzzle itself (tests/camps-world.test.ts).
import { FRONT, type Camp, type OnStage } from './stage';

export const band: Camp = {
  idea: 'Blarebells who play together, so that blasts come from more than one side.',
  name: 'The Brass Band', people: 'Three or four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'Blarebells practise here all day, and nobody down in the valley can sleep. Two of them warm up in front, and behind them the whole band plays at once. Spread out, so that one blast never gets all of you.',
  gives: { blue_silk: 4, golden_acorn: 1, stone: 6 }, rare: true,
  build(s: OnStage) {
    s.put('drum', 7.6, -7.4, FRONT - 0.4); s.put('logseat', -5.4, -5.6, FRONT + 0.5); s.put('banner', -2.4, -11.4); s.put('banner', 5, -11);
    s.squad([['oompaw', 'veteran', 2, -5.4], ['oompaw', 'veteran', -1.6, -5]], { near: 6 });
    s.put('drum', -8.4, 8.6, FRONT + 0.3); s.put('totem', 6.4, 7.6, FRONT);
    s.squad([['oompaw', 'elite', -3, 7.4], ['oompaw', 'veteran', -6, 5.4], ['oompaw', 'veteran', 0.4, 5.6]], { near: 6 });
    s.says = 'They are practising. Beat the first two before the whole band joins in.';
    s.lastChest(-3.6, 11);
  },
};

export const flock: Camp = {
  idea: 'Woolgathers in twos and threes, who leap at you together.',
  name: 'The Big Flock', people: 'Three or four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'Woolgathers never sleep alone up here. Two watch the way in, and three more lie between old fallen trees. They leap one after the other, so keep an eye on all of them and turn when they jump.',
  gives: { blue_silk: 4, golden_acorn: 1, thistle_tuft: 6 }, rare: true,
  build(s: OnStage) {
    s.put('deadwood', 10.6, -20.6, FRONT); s.put('deadwood', 3.4, -12.4, FRONT + 0.8);
    s.squad([['fleecer', 'elite', 8.6, -15.6], ['fleecer', 'elite', 6, -17.4]], { near: 6 });
    s.put('deadwood', -11.4, 1.4, FRONT + 0.4); s.put('deadwood', -1, 10, FRONT - 0.5);
    s.squad([['fleecer', 'master', -2.5, 1], ['fleecer', 'elite', -5, 0], ['fleecer', 'elite', 0, 1], ['fleecer', 'veteran', -1.5, 3.8]], { near: 6 });
    s.says = 'A whole flock lives here. Two of them watch the way in.';
    s.lastChest(-8, 8.4);
  },
};

export const pass: Camp = {
  idea: 'Three groups in a narrow pass, and no way around them.',
  name: 'The Narrow Pass', people: 'Three or four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'Only one way leads up to the lake, and it is barely wide enough for a cart. The imps noticed that too. Their guards wait on the meadow in front of it, their friends at its mouth, and a Grumpeak in the middle. There is little room to step aside, so let the sturdiest of you go first.',
  gives: { blue_silk: 4, golden_acorn: 1, dawnsilver: 2 }, rare: true,
  build(s: OnStage) {
    s.put('fire', -9.6, 4.4); s.put('logseat', -12.4, 3.4, FRONT + 0.9); s.put('crates', -7, 7.4, FRONT); s.put('banner', -14, -4);
    s.squad([['imp', 'elite', -6.4, 1], ['imp', 'veteran', -8.6, -1], ['netter', 'veteran', -4.4, 3.4]], { near: 6.5 });
    s.put('banner', 13.4, 5.6); s.put('banner', 16.4, -0.6);
    s.squad([['fleecer', 'elite', 14, 2], ['imp', 'elite', 16, 3.4]], { near: 6 });
    s.squad([['moletain', 'elite', 24.4, 8.8], ['oompaw', 'veteran', 27, 10.6]], { near: 6 });
    s.says = 'The only way up goes through here. Take one group after the other.';
    s.lastChest(31, 13.6);
  },
};

export const quarry: Camp = {
  idea: 'Two Grumpeaks of a high rank at the same time, with helpers.',
  name: 'The Grumbling Quarry', people: 'Four', size: 'medium', group: 4, level: 9, kind: 'hard',
  line: 'Two Grumpeaks have dug for crystals here for so long that nobody else dares to come near. Their helpers carry the baskets. Once the two come out of the ground, both do so at the same time, so half of you should keep one busy while the others fight.',
  gives: { golden_acorn: 2, blue_silk: 5, dawnsilver: 4 }, rare: true,
  build(s: OnStage) {
    s.put('crates', -12.4, 1.4, FRONT + 0.3); s.put('hoist', -4.4, -6.4, FRONT); s.put('crates', -14, -5.6, FRONT - 0.4);
    s.squad([['moletain', 'veteran', -8.4, -2], ['imp', 'elite', -10.4, 0.4], ['imp', 'elite', -6.4, 0.4]], { near: 6.5 });
    s.put('rack', 10, 2.4, FRONT - 0.6); s.put('crates', -2.4, 10, FRONT + 0.4); s.put('banner', 7.4, 11.4);
    s.squad([['moletain', 'master', -1, 7.5], ['moletain', 'elite', 1.5, 9], ['mender', 'veteran', 2, 12]], { near: 7 });
    s.says = 'It rumbles under your feet. Beat the helpers first.';
    s.lastChest(6.4, 9.8);
  },
};

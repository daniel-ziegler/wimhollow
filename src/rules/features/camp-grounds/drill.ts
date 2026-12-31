import { FRONT, type Camp, type OnStage } from './stage';

/** No rule of its own, like The Totterstacks: three yards of imps, each in a tight group and stronger than the one before. */
export const drill: Camp = {
  idea: 'Three yards where imps train, each group stronger than the one before.',
  name: 'The Boot Camp', people: 'Three or four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'Imps train here from morning to night. The new ones practise in the first yard, the good ones in the second, and up the steps the drill master has the best of them around. They stay close together, so keep them busy, stop the one who heals and take one yard at a time.',
  gives: { blue_silk: 4, golden_acorn: 1, stone: 6 }, rare: true,
  build(s: OnStage) {
    s.put('banner', -6.8, -26.6); s.put('banner', 0.8, -26.4); s.put('crates', -6.4, -30.6, FRONT + 0.3);
    // The first yard: stakes to practise on.
    s.put('rack', 11.6, -14, FRONT - 0.3); s.put('stakes', 9.6, -11.2); s.put('stakes', 7.6, -10.6); s.put('logseat', 12.4, -18.4, FRONT - 0.9);
    const first = s.squad([['imp', 'elite', 6.6, -16], ['imp', 'veteran', 4.6, -15], ['imp', 'veteran', 8.8, -15.2]], { near: 6 });
    // The second.
    s.put('rack', -12.4, -1.4, FRONT + 0.5); s.put('fire', -9.6, -7.4); s.put('logseat', -12.2, -7.6, FRONT + 0.9); s.put('hutpatched', -9.6, 2, FRONT); s.put('laundry', -4.4, 2.2, FRONT);
    const second = s.squad([['imp', 'elite', -7.4, -3], ['imp', 'elite', -5, -2.4], ['mender', 'veteran', -7, -0.6]], { near: 6 });
    s.noise([first, second], [['imp', 'elite', 0, 4.4], ['imp', 'veteran', 2, 5]], 'So much noise! Two more come down from the upper yard.');
    // The last one, with the drill master.
    s.put('chieftent', 0, 26.6, FRONT); s.put('drum', -7, 20.4, FRONT + 0.3); s.put('rack', 7.4, 20, FRONT - 0.3); s.put('banner', -5.4, 13); s.put('banner', 5.4, 13); s.put('stakes', 8.8, 14.6); s.put('stakes', -8.8, 15);
    s.squad([['imp', 'master', 0, 18], ['imp', 'elite', -3, 16.6], ['imp', 'veteran', 3, 16.6], ['mender', 'veteran', 0, 20.6]], { near: 6.5 });
    s.says = 'Imps train here. Take one yard after the other.';
    s.lastChest(3.6, 23.4);
  },
};

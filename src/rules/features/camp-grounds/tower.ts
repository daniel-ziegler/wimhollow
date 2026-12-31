import { FRONT, type Camp, type OnStage } from './stage';

/** No rule of its own: it is hard because of who stands there. Tobias wants no small boss fights in front of the weapon puzzles. */
export const tower: Camp = {
  idea: 'Totterstacks in every group, and two big ones together at the end.',
  name: 'The Totterstacks', people: 'Three or four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'A clearing full of Totterstacks. Each group has one, and at the end two big ones slam at the same time, with a Snare imp behind them. Mushrooms that you knock off climb back on, so finish them while they are down.',
  gives: { blue_silk: 4, golden_acorn: 1, glowcap: 4 }, rare: true,
  build(s: OnStage) {
    s.put('capsign', 2.8, -24.4, FRONT); s.put('logseat', -4.4, -18.4, FRONT + 0.2); s.put('caps', 4.6, -17); s.put('capgate', 0, -2.4, FRONT);
    s.put('deadwood', -11.4, -10.4, FRONT + 0.3); s.put('drygrass', 11.6, -10.6); s.put('toadseat', -3, 23.4, FRONT); s.put('toadseat', 3, 23.6, FRONT);
    s.put('dancering', -7.8, 16.4, FRONT); s.put('dancering', 8, 16, FRONT + 0.3);
    s.squad([['totter', 'scrapper', -1.8, -18.4], ['whirl', 'veteran', 2, -17.6]], { near: 6 });
    const left = s.squad([['totter', 'veteran', -8.4, -8], ['imp', 'scrapper', -6, -9.4]], { near: 5.5 }), right = s.squad([['totter', 'veteran', 8.4, -8], ['netter', 'scrapper', 6, -9.4]], { near: 5.5 });
    s.noise([left, right], [['totter', 'scrapper', -3, 0], ['whirl', 'scrapper', 3, 0]], 'So much noise! More of them come from the clearing.');
    s.squad([['totter', 'elite', -3, 10.4], ['totter', 'veteran', 3, 10.4, 1.4], ['netter', 'veteran', 0, 13.4]], { near: 7.5 });
    s.says = 'Totterstacks everywhere, and the two biggest ones stand in the clearing. Take one group after the other.';
    s.lastChest(0, 25);
  },
};

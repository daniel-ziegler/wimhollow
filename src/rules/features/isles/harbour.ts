import { FRONT, type Camp, type Stage } from './stage';

export const harbour: Camp = {
  idea: 'Nets reach across the water. Never stand still.',
  name: 'The Netmakers’ Harbour', people: 'Two to four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'Snare imps live out on the water, where they knot their nets and smoke their fish. Boardwalks join their yards: over the market and the smokehouse, or straight over the small island at the right. Their nets reach across the water, so don’t stand still on the boards. The harbour master lives under the old ship, and whistles for help when it gets hurt.',
  gives: { violet_silk: 1, blue_silk: 3, golden_acorn: 3, pale_silk: 4, gem_seed: 2 },
  build(s: Stage) {
    // The beach, where their boats lie.
    s.put('boat', -11, -20.4, FRONT + 0.25); s.put('boat', 3.4, -23.6, FRONT - 0.4); s.put('netrack', -4.6, -18.4, FRONT); s.put('fishbarrel', -1.8, -18.2, FRONT); s.put('pierlamp', 1.9, -18.6, FRONT);
    // The yard where the nets hang to dry.
    s.put('netrack', 7.6, -1.6, FRONT); s.put('netrack', 11, -2.8, FRONT - 0.2); s.put('crates', 12.6, -6, FRONT); s.put('logseat', 9.4, -9, FRONT); s.put('fire', 9.6, -6.6); s.put('pierlamp', 4, -10, FRONT);
    s.squad([['netter', 'elite', 9.6, -4], ['imp', 'veteran', 6.6, -7.4], ['imp', 'scrapper', 7, -4.2]], { near: 6.5 });
    // The fish market on its poles.
    s.put('fishstall', -10.8, 2.2, FRONT); s.put('fishbarrel', -13.2, 1.4, FRONT); s.put('fishbarrel', -13.4, -3.4, FRONT); s.put('crates', -7.2, 2.2, FRONT); s.put('pierlamp', -5.9, -4.6, FRONT); s.put('pierlamp', -14, -0.9, FRONT); s.put('boat', -16.4, -2, FRONT + 0.9);
    s.squad([['netter', 'veteran', -11.6, -0.6], ['imp', 'veteran', -8.4, -2.4], ['imp', 'scrapper', -10.4, -3.4]], { near: 6 });
    // The smokehouse, and where they sleep.
    s.put('smokehut', -6.4, 15.6, FRONT); s.put('hut', -1.4, 16.2, FRONT); s.put('bedroll', -0.8, 13.4, FRONT); s.put('fishbarrel', -8.8, 13.6, FRONT); s.put('bunting', -3.8, 9.2, FRONT);
    s.squad([['imp', 'elite', -4.6, 12.6], ['netter', 'veteran', -2.2, 14.2], ['imp', 'scrapper', -6.8, 11.8]], { near: 6 });
    s.put('pierlamp', 13.4, 4.6, FRONT); s.put('netrack', 11, 5.2, FRONT + 0.1);
    s.squad([['imp', 'veteran', 12, 4]], { near: 5.5 });
    // The harbour master, under a ship that lies upside down.
    s.put('shiphouse', 14, 20.4, FRONT); s.put('loot', 18, 18.4, FRONT); s.put('loot', 9.8, 18.6, FRONT + 0.4); s.put('banner', 11.4, 18.4); s.put('banner', 16.8, 18); s.put('netrack', 18.2, 13.8, FRONT - 0.3); s.put('pierlamp', 8.6, 14.8, FRONT); s.put('boat', 21.8, 13, FRONT + 0.7);
    const master = s.squad([['netter', 'master', 14, 16.8], ['imp', 'elite', 11.6, 15.4], ['imp', 'veteran', 16.4, 15], ['netter', 'scrapper', 14.6, 13]], { near: 6.5 });
    s.below(master, 0.6, () => s.come([['imp', 'veteran', 9.4, 14.6], ['netter', 'veteran', 18.6, 16.4]], 'The harbour master whistles, and two more jump out of the boats!'));
    s.says = 'Nets reach across the water. Keep moving on the boards.';
    s.lastChest(14, 17.4);
  },
};

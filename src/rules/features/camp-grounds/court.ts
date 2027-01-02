import { far } from '../../numbers';
import { FRONT, type Camp, type OnStage } from './stage';

/** The middle of the dance floor, how wide the round is, and how far the dancers go in a second, in radians. */
const FLOOR = { at: [0, -1] as const, wide: 4.4, turns: 0.34 };

/** Who dances. Only one of them whirls: Whirligills are there to get in the way, and never the heart of a fight. */
const DANCERS = [['totter', 'elite'], ['whirl', 'veteran'], ['imp', 'veteran']] as const;

export const court: Camp = {
  idea: 'Do not wake the dance, the guests and the host at the same time.',
  name: 'The Mushroom Court', people: 'Three or four', size: 'medium', group: 4, level: 10, kind: 'deadly',
  line: 'A feast in the Hollow, and nobody has invited you. Two Totterstacks keep the door, the oldest of them dances in the great ring with an imp and a Whirligill, and the guests sit in the bowers at both sides. Up at the high table a Bellstilt holds court, and claps for one more dance when you think that you have won.',
  gives: { violet_silk: 1, golden_acorn: 1, glowcap: 4 }, rare: true,
  build(s: OnStage) {
    // The door, under two old mushrooms.
    s.put('capgate', 0, -15.4, FRONT); s.put('caplamp', -4.4, -17.2, FRONT); s.put('caplamp', 4.4, -17.2, FRONT);
    // Four guests on a board: it is a feast for a group.
    s.put('capsign', 3, -20.6, FRONT - 0.12);
    const door = s.squad([['totter', 'scrapper', -2.2, -17.6], ['totter', 'veteran', 2.2, -17.6]], { near: 6 });
    // The ring, with lights around it.
    const [r0, u0] = FLOOR.at;
    s.put('dancering', r0, u0, FRONT);
    for (const [r, u] of [[-6.6, -6], [6.4, -6.6], [-8.4, 1.6], [8.2, 0.8], [-5.2, 6.6], [5.8, 6]] as const) s.put('caplamp', r, u, FRONT + r * 0.06);
    const dance = s.squad([], { near: 5.6 });
    const who = s.comers(DANCERS.map(([kind, tier]) => [kind, tier, 0, 0]), true), dancers = [0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2, goal = s.at(r0 + Math.sin(a) * FLOOR.wide, u0 + Math.cos(a) * FLOOR.wide), at = [r0 + Math.sin(a) * FLOOR.wide, u0 + Math.cos(a) * FLOOR.wide] as const; return { a, goal, imp: s.foe(dance, [who[i]![0], who[i]![1], ...at], { goal }) }; });
    // The guests, in a bower at each side.
    s.put('feasttable', -16.6, 5.6, FRONT); s.put('toadseat', -18.6, 4, FRONT); s.put('toadseat', -14.6, 4, FRONT); s.put('toadseat', -18.4, 7.4, FRONT); s.put('caplamp', -20.4, 6.4, FRONT); s.put('caps', -12.8, 8.4);
    const left = s.squad([['totter', 'veteran', -15.4, 3], ['imp', 'scrapper', -13.6, 5.6]], { near: 5.5 });
    s.put('feasttable', 16.6, 5.6, FRONT); s.put('toadseat', 18.6, 4, FRONT); s.put('toadseat', 14.6, 4, FRONT); s.put('toadseat', 18.4, 7.4, FRONT); s.put('caplamp', 20.4, 6.4, FRONT); s.put('caps', 12.8, 8.4);
    // The Blarebell has come down from the mountain to play the music, the only one here who doesn't live in the Hollow.
    const right = s.squad([['imp', 'scrapper', 15.4, 3], ['imp', 'scrapper', 18, 2.6], ['oompaw', 'veteran', 13.6, 5.6]], { near: 5.5 });
    // The high table.
    s.put('petalthrone', 0, 22.4, FRONT); s.put('feasttable', -4.8, 20.4, FRONT); s.put('feasttable', 4.8, 20.4, FRONT); for (const r of [-7, 7]) { s.put('caplamp', r, 17.6, FRONT); s.put('bellflower', r * 1.05, 14.4); }
    const host = s.squad([['bellstilt', 'master', 0, 18.6, 0.8], ['totter', 'veteran', -3.8, 16.6], ['mender', 'veteran', 3.8, 17.4]], { near: 6.5 });
    s.below(host, 0.65, () => s.come([['whirl', 'veteran', -5, 14.4], ['totter', 'veteran', 5, 14.4]], 'The host claps for the last dance!'));
    s.noise([door, dance, left, right, host], [['imp', 'elite', -5, 12], ['imp', 'elite', 5, 12], ['totter', 'elite', 0, 12]], 'Two groups at once! The noise brings the host\'s guards.');
    s.says = 'The dance goes on until somebody disturbs it.';
    s.lastChest(2.6, 20);
    s.each(() => {
      const near = s.nearest(s.at(r0, u0), 8.4), hit = dancers.some(d => d.imp && (d.imp.target !== null || d.imp.hitBy.size));
      for (const d of dancers) {
        if (!d.imp || d.imp.hp <= 0) continue;
        if (near && (hit || far(near, d.imp) < 4.4)) { for (const { imp } of dancers) if (imp && imp.hp > 0 && imp.target === null) imp.target = near.id; }
        if (d.imp.target === null) { d.a += FLOOR.turns / 20; Object.assign(d.goal, s.at(r0 + Math.sin(d.a) * FLOOR.wide, u0 + Math.cos(d.a) * FLOOR.wide)); }
      }
    });
  },
};

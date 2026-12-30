import { far } from '../../numbers';
import { FRONT, type Camp, type Stage } from './stage';

/** The middle of the dance floor, how wide the round is, and how far the dancers go in a second, in radians. */
const FLOOR = { at: [0, -1] as const, wide: 4.4, turns: 0.34 };

export const court: Camp = {
  name: 'The Mushroom Court', people: 'Three or four', size: 'medium',
  line: 'A feast in the Hollow, and nobody has invited you. Two Totterstacks keep the door, Whirligills dance in the great ring, and the guests sit in the bowers at both sides. Up at the high table a Bellstilt holds court.',
  gives: { violet_silk: 5, golden_acorn: 4, glowcap: 8 }, rare: true,
  build(s: Stage) {
    // The door, under two old mushrooms.
    s.put('capgate', 0, -15.4, FRONT); s.put('caplamp', -4.4, -17.2, FRONT); s.put('caplamp', 4.4, -17.2, FRONT);
    // Four guests on a board: it is a feast for a group.
    s.put('capsign', 3, -20.6, FRONT - 0.12);
    s.squad([['totter', 'veteran', -2.2, -17.6], ['totter', 'scrapper', 2.2, -17.6]], { near: 6 });
    // The ring, with lights around it.
    const [r0, u0] = FLOOR.at;
    s.put('dancering', r0, u0, FRONT);
    for (const [r, u] of [[-6.6, -6], [6.4, -6.6], [-8.4, 1.6], [8.2, 0.8], [-5.2, 6.6], [5.8, 6]] as const) s.put('caplamp', r, u, FRONT + r * 0.06);
    const dance = s.squad([], { near: 5.6 });
    const dancers = [0, 1, 2].map(i => { const a = i / 3 * Math.PI * 2, goal = s.at(r0 + Math.sin(a) * FLOOR.wide, u0 + Math.cos(a) * FLOOR.wide), at = [r0 + Math.sin(a) * FLOOR.wide, u0 + Math.cos(a) * FLOOR.wide] as const; return { a, goal, imp: s.foe(dance, ['whirl', i ? 'veteran' : 'elite', ...at], { goal }) }; });
    // The guests, in a bower at each side.
    s.put('feasttable', -16.6, 5.6, FRONT); s.put('toadseat', -18.6, 4, FRONT); s.put('toadseat', -14.6, 4, FRONT); s.put('toadseat', -18.4, 7.4, FRONT); s.put('caplamp', -20.4, 6.4, FRONT); s.put('caps', -12.8, 8.4);
    s.squad([['totter', 'elite', -15.4, 3], ['imp', 'veteran', -13.6, 5.6]], { near: 5.5 });
    s.put('feasttable', 16.6, 5.6, FRONT); s.put('toadseat', 18.6, 4, FRONT); s.put('toadseat', 14.6, 4, FRONT); s.put('toadseat', 18.4, 7.4, FRONT); s.put('caplamp', 20.4, 6.4, FRONT); s.put('caps', 12.8, 8.4);
    s.squad([['imp', 'veteran', 15.4, 3], ['imp', 'veteran', 18, 2.6], ['whirl', 'veteran', 13.6, 5.6]], { near: 5.5 });
    // The high table.
    s.put('petalthrone', 0, 22.4, FRONT); s.put('feasttable', -4.8, 20.4, FRONT); s.put('feasttable', 4.8, 20.4, FRONT); for (const r of [-7, 7]) { s.put('caplamp', r, 17.6, FRONT); s.put('bellflower', r * 1.05, 14.4); }
    s.squad([['bellstilt', 'elite', 0, 18.6], ['totter', 'scrapper', -3.8, 16.6], ['whirl', 'veteran', 3.8, 16.6]], { near: 6.5 });
    s.says = 'The dance goes on until somebody disturbs it. Three or four guests are best.';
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

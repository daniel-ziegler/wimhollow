import { far } from '../../numbers';
import type { Thing } from '../../things';
import { fullHealth, kindOf } from '../kinds';
import { impsIn } from '../combat';
import { FRONT, type Camp, type StoneLook, type OnStage, type Who } from './stage';

/** What each stone does for the leader. Red: fire falls on everyone who fights it. Gold: a shell lets only `through` of every blow in. Green: every so often a wave of light gives back `heals` of all its health. HITS: how many blows break a stone. HELD: with an enemy that fights this `near` to it, in tiles, a blow counts only this `part`. */
const RED = { every: 2300, warns: 1000, radius: 2.1, damage: 26 }, GOLD = { through: 0.4 }, TEAL = { every: 2600, heals: 0.09 }, HITS = 5, HELD = { near: 9, part: 0.25 };
const LAMPS: readonly { look: StoneLook; at: readonly [number, number]; crew: readonly Who[]; says: string }[] = [
  // Those who live in the Hollow, on the ledge at the left.
  { look: 'stonered', at: [-17, 1.6], says: 'The red stone is broken: no more fire falls.', crew: [['totter', 'veteran', -14.6, -1.4], ['whirl', 'grunt', -17, -2.6], ['imp', 'scrapper', -12.6, -0.6]] },
  // Imps in an outpost on the ledge at the right.
  { look: 'stonegold', at: [17, 1.6], says: 'The gold stone is broken: the shell is gone.', crew: [['netter', 'elite', 15.4, -0.4], ['imp', 'scrapper', 12.8, -1.6], ['imp', 'scrapper', 17.2, -2.4]] },
  // Those of the dark in the hollow. No Bellstilt, although they live all around: from here its petals and clouds made the camp much harder.
  { look: 'stoneteal', at: [-14.4, 13.4], says: 'The green stone is broken: nothing heals the leader any more.', crew: [['totter', 'veteran', -13.6, 11.4], ['imp', 'scrapper', -16, 10], ['imp', 'scrapper', -11.8, 10.2]] },
];
/** Where the leader waits. */
const SEAT = [0, 0.6] as const;

export const lamps: Camp = {
  idea: 'Three glowing stones hold their leader up. Your way there leads past them, so break them.',
  name: 'Three Glowing Stones', people: 'Three or four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'Three streams of light hold up the leader on the hill. Red makes fire fall on you, gold puts a shell around it that stops more than half of every blow, and green heals it again and again. A wall keeps you from walking up to it, so go around over the stairs at the left or at the right. Each way leads past a glowing stone. Hit it until it breaks. While enemies fight close to it, they hold it together and a blow counts only a quarter, so beat its guards first, one group at a time.',
  gives: { violet_silk: 1, golden_acorn: 1, thistle_tuft: 3 }, rare: true,
  build(s: OnStage) {
    // A small guard below the wall, where the two ways part. Behind them the palisade on the rock says that nobody gets up there.
    s.put('crates', 4.6, -8.6, FRONT); s.put('logseat', -4.4, -8.8, FRONT + 0.2); s.put('banner', -2.6, -8); s.put('banner', 2.6, -8);
    s.squad([['imp', 'veteran', -1.4, -9.6], ['imp', 'scrapper', 1.6, -9.2]], { near: 5 });
    s.palisade([-6.8, -4.2], [-3.6, -4.7], [3.6, -4.7], [6.8, -4.2]);
    // The ledge of the Totterstack, and the outpost.
    s.put('deadwood', -11.8, 1.2, FRONT + 0.3); s.put('drygrass', -18.4, -3.8); s.put('drygrass', -12, -4, 1); s.put('loot', -19, 0.2, FRONT);
    s.put('lookout', 18.8, -2.2, FRONT); s.put('hut', 15.4, 4.6, FRONT); s.put('cookpot', 15, -3.6, FRONT); s.put('crates', 12.2, -4.6, FRONT); s.put('bunting', 18.2, 3.8, FRONT + 0.1);
    for (const [r, u] of [[-17.8, 12], [-10.4, 12.6], [-12, 8.4]] as const) s.put('caps', r, u);
    // The leader's seat on the hill.
    s.put('throne', 0, 6.6, FRONT); s.put('banner', -3, 6.8); s.put('banner', 3, 6.8); s.put('bunting', -5, 9, FRONT - 0.15); s.put('bunting', 5, 9, FRONT + 0.15); s.put('fire', -4.6, -1.6); s.put('fire', 4.6, -1.6); s.put('warrug', ...SEAT, FRONT); s.put('drum', -4.8, 5.2, FRONT + 0.25); s.put('rack', 4.8, 5.4, FRONT - 0.25);
    const lit = new Set<StoneLook>(), boss = s.squad([['imp', 'champion', ...SEAT, 0.8], ['netter', 'scrapper', -3, 2.2], ['imp', 'scrapper', 3, 2.2]], { near: 5.8 }), leader = boss.foes[0];
    const link = () => s.news({ t: 'links', links: leader && leader.hp > 0 ? LAMPS.flatMap(({ look, at }) => (lit.has(look) ? [[...Object.values(s.at(...at)) as [number, number], look, leader.id, Object.values(s.at(...SEAT)) as [number, number]] as const] : [])) : [] });
    const burn: { look: StoneLook; lamp: Thing; left: number; held: boolean }[] = [], show = () => s.news({ t: 'lamps', lamps: burn.map(({ look, lamp, left, held }) => [lamp.id, lamp.x, lamp.z, look, left / HITS, held] as const) });
    for (const { look, at, crew, says } of LAMPS) {
      lit.add(look); s.squad(crew, { near: 6 });
      const lamp = s.put(look, ...at), one = { look, lamp, left: HITS, held: false }; burn.push(one);
      const off = s.target(lamp, 0.7, () => {
        one.left -= one.held ? HELD.part : 1;
        if (one.left > 0) { s.adventure.change(lamp, { worn: Math.min(HITS - 1, Math.floor(HITS - one.left)) }); if (one.held) s.says = 'Enemies hold the stone together: a blow counts only a quarter. Beat them first.'; show(); return; }
        off(); lit.delete(look); burn.splice(burn.indexOf(one), 1); s.change(lamp, 'stoneout'); s.says = says; s.news({ t: 'sound', what: 'out' }); link(); show();
      });
    }
    link(); show();
    s.says = 'Three beams hold the leader up. Follow them to the glowing stones and break them.';
    let fire = 0, heal = 0, ends = false, had = leader?.hp ?? 0;
    s.lastChest(0, 4.4);
    s.each(() => {
      const fighting = [...impsIn(s.adventure).values()].filter(f => f.hp > 0 && f.target !== null), now = burn.map(({ lamp }) => fighting.some(f => far(f, lamp) < HELD.near));
      if (burn.some((one, i) => one.held !== now[i])) { burn.forEach((one, i) => { one.held = now[i]!; }); show(); }
      if (!leader) return;
      if (leader.hp <= 0) {
        if (ends) return;
        ends = true; link(); s.says = 'The leader fell. Open the chest.';
        return;
      }
      const full = fullHealth(kindOf(leader), leader, true);
      if (lit.has('stonegold') && leader.hp < had) leader.hp = had - (had - leader.hp) * GOLD.through;
      if (leader.target === null) { fire = s.now + 2000; heal = s.now + TEAL.every; had = leader.hp; return; }
      if (lit.has('stoneteal') && s.now >= heal) { heal = s.now + TEAL.every; if (leader.hp < full) { leader.hp = Math.min(full, leader.hp + full * TEAL.heals); s.news({ t: 'heals', id: leader.id }); } }
      had = leader.hp;
      if (lit.has('stonered') && s.now >= fire) {
        fire = s.now + RED.every;
        for (const p of s.able.filter(p => far(p, leader) < 14)) { const mark = { shape: 'spot', x: p.x, z: p.z, radius: RED.radius } as const; s.warn(mark, RED.warns, () => { s.news({ t: 'burst', x: mark.x, z: mark.z, radius: RED.radius }); s.strike(mark, { damage: RED.damage, foes: 0 }); }); }
      }
    });
  },
};

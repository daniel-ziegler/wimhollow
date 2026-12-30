import { far } from '../../numbers';
import { fullHealth, kindOf } from '../kinds';
import { FRONT, type Camp, type LampLook, type Stage, type Who } from './stage';

/** What each lamp does for the leader. Red: fire falls on everyone who fights it. Gold: a shell lets only `through` of every blow in. Green: every so often a wave of light gives back `heals` of all its health. HITS: how many blows put a lamp out. */
const RED = { every: 2300, warns: 1000, radius: 2.1, damage: 26 }, GOLD = { through: 0.4 }, TEAL = { every: 2600, heals: 0.09 }, HITS = 5;
const LAMPS: readonly { look: LampLook; at: readonly [number, number]; crew: readonly Who[]; says: string }[] = [
  // Wild beasts in their den on the ledge.
  { look: 'lampred', at: [-18.8, 1.4], says: 'The red lamp is out: no more fire falls.', crew: [['cub', 'elite', -17.6, -1], ['cub', 'scrapper', -13.6, -2.4], ['cub', 'scrapper', -19.6, -4]] },
  // Imps in an outpost on the island.
  { look: 'lampgold', at: [21.6, -4.4], says: 'The gold lamp is out: its shell is gone.', crew: [['netter', 'elite', 20.4, -6.6], ['imp', 'scrapper', 16.8, -7.6], ['imp', 'scrapper', 20.6, -10.4]] },
  // Those of the dark in the hollow.
  { look: 'lampteal', at: [-14.4, 17.6], says: 'The green lamp is out: nothing heals the leader any more.', crew: [['hive', 'elite', -13.4, 14.8, 0.75], ['imp', 'veteran', -16.6, 12.8], ['imp', 'scrapper', -10.8, 13.4]] },
];

export const lamps: Camp = {
  idea: 'Three lamps hold their leader up. Put them out, or be very strong.',
  name: 'Three Lamps', people: 'Three or four', size: 'medium', group: 4, level: 7, kind: 'hard',
  line: 'Three beams of light hold up the leader on the hill. Red makes fire fall on you, gold puts a shell around it that stops more than half of every blow, and green heals it again and again. Follow a beam to its lamp and put it out. A strong group can also go straight for the leader. The chest is the same either way.',
  gives: { violet_silk: 4, golden_acorn: 4, thistle_tuft: 8 }, rare: true,
  build(s: Stage) {
    // A small guard where the three ways part.
    s.put('crates', 4.4, -9.6, FRONT); s.put('logseat', -3.4, -9, FRONT + 0.2); s.squad([['imp', 'veteran', -1.4, -9.4], ['imp', 'scrapper', 1.6, -8.8]], { near: 5 });
    s.put('fire', -15.4, -5.4); s.put('banner', -21, -5.6); s.put('loot', -22, 0.4, FRONT);
    // The outpost: a palisade at each end of the island, with the way open between its posts.
    s.palisade([14, -14.2], [14.6, -11.8]); s.palisade([14.4, -8.8], [14, -5.6]); s.put('lookout', 22.6, -9.6, FRONT); s.put('hut', 18.8, -3, FRONT); s.put('cookpot', 18.4, -9.8, FRONT); s.put('crates', 23.6, -6.6, FRONT); s.put('bunting', 18.6, -12.6, FRONT);
    for (const [r, u] of [[-18, 14.8], [-10.6, 15.6], [-15.4, 10.6]] as const) s.put('caps', r, u);
    // The leader's seat on the hill.
    s.put('throne', 0, 12.6, FRONT); s.put('banner', -3, 12.8); s.put('banner', 3, 12.8); s.put('bunting', -5.6, 13, FRONT - 0.15); s.put('bunting', 5.6, 13, FRONT + 0.15); s.put('fire', -4.6, 4.4); s.put('fire', 4.8, 4.4); s.put('warrug', 0, 7.4, FRONT); s.put('drum', -4.6, 9.2, FRONT + 0.25); s.put('rack', 4.8, 9.4, FRONT - 0.25); s.put('logseat', 6.2, 2, FRONT + 0.7);
    const lit = new Set<LampLook>(), boss = s.squad([['imp', 'champion', 0, 7.6, 0.8], ['netter', 'scrapper', -3, 6.4], ['imp', 'scrapper', 3, 6.4]], { near: 7 }), leader = boss.foes[0];
    const link = () => s.news({ t: 'links', links: leader && leader.hp > 0 ? LAMPS.flatMap(({ look, at }) => (lit.has(look) ? [[...Object.values(s.at(...at)) as [number, number], look, leader.id, Object.values(s.at(0, 7.6)) as [number, number]] as const] : [])) : [] });
    for (const { look, at, crew, says } of LAMPS) {
      lit.add(look); s.squad(crew, { near: 6 });
      const lamp = s.put(look, ...at);
      let hits = 0;
      const off = s.target(lamp, 0.7, () => { if (++hits < HITS) return; off(); lit.delete(look); s.change(lamp, 'lampout'); s.says = says; s.news({ t: 'sound', what: 'out' }); link(); });
    }
    link();
    s.says = 'Three beams hold the leader up. Follow them to the lamps.';
    let fire = 0, heal = 0, ends = false, had = leader?.hp ?? 0;
    s.lastChest(0, 10);
    s.each(() => {
      if (!leader) return;
      if (leader.hp <= 0) {
        if (ends) return;
        ends = true; link(); s.says = 'The leader fell. Open the chest.';
        return;
      }
      const full = fullHealth(kindOf(leader), leader, true);
      if (lit.has('lampgold') && leader.hp < had) leader.hp = had - (had - leader.hp) * GOLD.through;
      if (leader.target === null) { fire = s.now + 2000; heal = s.now + TEAL.every; had = leader.hp; return; }
      if (lit.has('lampteal') && s.now >= heal) { heal = s.now + TEAL.every; if (leader.hp < full) { leader.hp = Math.min(full, leader.hp + full * TEAL.heals); s.news({ t: 'heals', id: leader.id }); } }
      had = leader.hp;
      if (lit.has('lampred') && s.now >= fire) {
        fire = s.now + RED.every;
        for (const p of s.able.filter(p => far(p, leader) < 14)) { const mark = { shape: 'spot', x: p.x, z: p.z, radius: RED.radius } as const; s.warn(mark, RED.warns, () => { s.news({ t: 'burst', x: mark.x, z: mark.z, radius: RED.radius }); s.strike(mark, { damage: RED.damage, foes: 0 }); }); }
      }
    });
  },
};

import { far } from '../../numbers';
import { fullHealth, kindOf } from '../kinds';
import type { Camp, LampLook, Stage, Who } from './stage';

/** What each lamp does for the leader. heals: this part of its health each second. */
const RED = { every: 3600, warns: 1100, radius: 1.9, damage: 18 }, GOLD = { every: 15_000, most: 3 }, TEAL = { heals: 0.02 }, HITS = 5;
/** What the chest has for each lamp that still burns when the leader falls. */
const BRAVE = { violet_silk: 1 };
const LAMPS: readonly { look: LampLook; at: readonly [number, number]; crew: readonly Who[]; says: string }[] = [
  { look: 'lampred', at: [-19, -3], says: 'The red lamp is out: no more fire from the sky.', crew: [['cub', 'elite', -17, -1.6], ['imp', 'veteran', -15.6, -5], ['cub', 'veteran', -14.6, 0]] },
  { look: 'lampgold', at: [19, -3], says: 'The gold lamp is out: nobody comes to help any more.', crew: [['netter', 'elite', 17, -1.6], ['imp', 'veteran', 15.6, -5], ['imp', 'veteran', 14.6, 0]] },
  { look: 'lampteal', at: [0, 20], says: 'The green lamp is out: the leader no longer heals.', crew: [['hive', 'elite', 0, 17], ['imp', 'veteran', -3.4, 16], ['imp', 'veteran', 3.4, 16]] },
];

export const lamps: Camp = {
  name: 'Three Lamps', people: 'Three or four',
  line: 'Three lamps make the leader in the middle stronger. Red brings fire from the sky, gold calls helpers, green heals it. Put them out in any order, or be bold: each one that still burns when it falls adds a Violet silk.',
  gives: { violet_silk: 2, golden_acorn: 4, thistle_tuft: 8 }, rare: true, bonus: 'One more Violet silk for each lamp that still burns when the leader falls',
  build(s: Stage) {
    for (const r of [-1, 1]) { s.fence([r * 11, 3.6], [r * 8.4, 8.6]); s.fence([r * 4.6, -11], [r * 9.6, -7]); s.put('banner', r * 9.8, -0.4); }
    s.put('banner', -3.4, 11); s.put('banner', 3.4, 11);
    const lit = new Set<LampLook>(), boss = s.squad([['imp', 'champion', 0, 1]], { near: 7.5 }), leader = boss.foes[0], extra = s.squad([], { near: 30 });
    const link = () => s.news({ t: 'links', links: leader && leader.hp > 0 ? LAMPS.flatMap(({ look, at }) => (lit.has(look) ? [[...Object.values(s.at(...at)) as [number, number], look, leader.id] as const] : [])) : [] });
    for (const { look, at, crew, says } of LAMPS) {
      lit.add(look); s.squad(crew, { near: 6.5 });
      const lamp = s.put(look, ...at);
      let hits = 0;
      const off = s.target(lamp, 0.7, () => { if (++hits < HITS) return; off(); lit.delete(look); s.change(lamp, 'lampout'); s.says = says; s.news({ t: 'sound', what: 'out' }); link(); });
    }
    link();
    s.says = 'Three lamps burn. The leader waits in the middle.';
    let fire = 0, call = 0, ends = false;
    s.chest(0, 6.4, { opened: () => s.finish() });
    s.each(() => {
      if (!leader) return;
      if (leader.hp <= 0) {
        if (ends) return;
        ends = true; link();
        if (lit.size) s.extra = { violet_silk: BRAVE.violet_silk * lit.size };
        s.says = lit.size ? `The leader fell with ${lit.size} of its lamps still burning. The chest has more for that.` : 'The leader fell. Open the chest.';
        return;
      }
      const full = fullHealth(kindOf(leader), leader, true);
      if (leader.target === null) { fire = s.now + 2500; call = s.now + 5000; return; }
      if (lit.has('lampteal')) leader.hp = Math.min(full, leader.hp + full * TEAL.heals / 20);
      if (lit.has('lampred') && s.now >= fire) {
        fire = s.now + RED.every;
        for (const p of s.able.filter(p => far(p, leader) < 14)) { const mark = { shape: 'spot', x: p.x, z: p.z, radius: RED.radius } as const; s.warn(mark, RED.warns, () => { s.news({ t: 'burst', x: mark.x, z: mark.z, radius: RED.radius, look: 'dust' }); s.strike(mark, { damage: RED.damage, foes: 0 }); }); }
      }
      if (lit.has('lampgold') && s.now >= call) { call = s.now + GOLD.every; for (const r of [-4, 4]) if (extra.left < GOLD.most) s.foe(extra, ['imp', 'scrapper', r, 5]); }
    });
  },
};

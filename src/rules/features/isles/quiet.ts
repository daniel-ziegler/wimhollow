import { far } from '../../numbers';
import type { Camp, Stage, Who } from './stage';

const TENTS: readonly { at: readonly [number, number]; name: string; who: readonly Who[] }[] = [
  { at: [-8.4, -3], name: 'left', who: [['imp', 'veteran', -6.4, -2.4], ['imp', 'veteran', -6.6, -4], ['imp', 'scrapper', -5.6, -1]] },
  { at: [8.4, -3], name: 'right', who: [['netter', 'veteran', 6.4, -2.4], ['imp', 'veteran', 6.6, -4], ['imp', 'scrapper', 5.6, -1]] },
  { at: [-8, 9], name: 'back left', who: [['hive', 'veteran', -6, 7.6], ['cub', 'veteran', -7.4, 6.4]] },
  { at: [8, 9], name: 'back right', who: [['cub', 'elite', 6, 7.6], ['cub', 'veteran', 7.4, 6.4]] },
];
/** This far from the middle of the camp somebody is outside its gate. */
const INSIDE = 13.8;
const HITS = 6, NEXT = 11_000;

export const quiet: Camp = {
  name: 'The Too-Quiet Camp', people: 'Two or more',
  line: 'A chest stands open to everyone, and nobody is there. Open it and the gate falls shut, and whoever hides in the tents comes out, tent after tent. Pull tents down first: those inside then stumble out dazed, and there is one wave fewer.',
  gives: { violet_silk: 1, blue_silk: 1, golden_acorn: 3, beeswax: 3, gem_seed: 3 },
  build(s: Stage) {
    s.fence([-5.2, -10.4], [-2, -11]); s.fence([2, -11], [5.2, -10.4]); s.put('banner', -2.6, -12); s.put('banner', 2.6, -12); s.put('fire', 3.6, -1);
    const middle = s.at(0, 2);
    let sprung = 0, shutAt: ReturnType<Stage['gate']> | null = null, next = 0, last = false, boss: ReturnType<Stage['squad']> | null = null;
    const all = TENTS.map(({ at, who }, i) => {
      const thing = s.put('tent', ...at, i % 2), one = { full: true, squad: null as ReturnType<Stage['squad']> | null, empty(stuns: boolean) { if (!one.full) return; one.full = false; const squad = one.squad = s.squad(who, { near: 40 }); if (stuns) s.later(700, () => { for (const imp of squad.foes) s.hurt(imp, 0.7, 2200); }); } };
      let hits = 0;
      const off = s.target(thing, 1.15, () => { if (++hits < HITS) return; off(); s.change(thing, 'tentdown'); s.news({ t: 'sound', what: 'break' }); s.news({ t: 'burst', x: thing.x, z: thing.z, radius: 1.6, look: 'dust' }); one.empty(true); });
      return one;
    });
    s.says = 'Nobody is here. Really?';
    s.chest(0, 3, { gives: { blue_silk: 1, golden_acorn: 1 }, opened: () => { sprung = s.now; next = s.now + 1200; shutAt = s.gate([-1.4, -11.2], [1.4, -11.2]); s.says = 'A trap! The gate is shut.'; s.news({ t: 'sound', what: 'horn' }); } });
    s.each(() => {
      if (!sprung || s.done) return;
      // Nobody stays shut out: not whoever comes back after falling, nor a friend who was late.
      if (!shutAt?.open && s.now > sprung + 3000 && s.here.length && (!s.able.length || s.able.some(p => far(p, middle) > INSIDE))) shutAt?.fall();
      const waits = all.filter(t => t.full), up = all.reduce((sum, t) => sum + (t.squad?.left ?? 0), 0);
      if (waits.length && s.now >= Math.min(next, up ? Infinity : next - NEXT + 2500)) { waits[0]!.empty(false); next = s.now + NEXT; s.says = waits.length > 1 ? `They come out of the tents! ${waits.length - 1} more ${waits.length === 2 ? 'is' : 'are'} full.` : 'That was the last tent.'; return; }
      if (waits.length || up) return;
      if (!last) { last = true; s.later(1500, () => { boss = s.squad([['imp', 'master', 0, 11], ['netter', 'elite', 3, 11]], { near: 40 }); s.says = 'Here comes whoever set the trap.'; }); return; }
      if (boss && !boss.left) { shutAt?.fall(); s.finish('You beat the trap. The gate is open again.'); }
    });
  },
};

import { upOf, type At } from '../../isles-land';
import type { LandmarkLook } from '../../things';
import { FRONT, type Camp, type Stage, type Who } from './stage';

const HUTS: readonly { at: At; look: LandmarkLook; who: readonly Who[] }[] = [
  { at: [-13, -2.4], look: 'hut', who: [['imp', 'veteran', -10.8, -4], ['imp', 'scrapper', -12.4, -5], ['imp', 'scrapper', -11, -2.4]] },
  { at: [13, -2.4], look: 'hutpatched', who: [['netter', 'veteran', 12.4, -5], ['imp', 'scrapper', 10.8, -4], ['imp', 'scrapper', 11, -2.4]] },
  { at: [-6, 10.6], look: 'hutpatched', who: [['imp', 'elite', -5.6, 8.2], ['imp', 'scrapper', -4, 9]] },
  { at: [6, 10.6], look: 'hut', who: [['netter', 'veteran', 5.6, 8.2], ['imp', 'scrapper', 4, 9]] },
];
/** Below this somebody is outside the gate. */
const GATE = -15.4;
const HITS = 6, NEXT = 12_000;

export const quiet: Camp = {
  idea: 'Nobody seems to be home. Be ready to stand together when they jump out.',
  name: 'The Too-Quiet Camp', people: 'Two or more', size: 'medium', group: 4, level: 5, kind: 'struggle',
  line: 'The soup is hot, the washing is out, a chest stands in the middle, and nobody is at home. Open it and the gate falls shut, and they come out, hut after hut. Pull a hut down first, and whoever hides in it stumbles out dazed. Each one that you find is one wave fewer.',
  gives: { violet_silk: 2, blue_silk: 1, golden_acorn: 3, beeswax: 3, gem_seed: 3 },
  build(s: Stage) {
    s.palisade([-8.6, -16.4], [-1.6, -15]); s.palisade([1.6, -15], [8.6, -16.4]); s.put('gatearch', 0, -15, FRONT);
    // Everything looks as if they had left a moment ago.
    s.put('cookpot', -4.6, -6.4, FRONT); s.put('logseat', -6.8, -6.8, FRONT + 1); s.put('logseat', -4.6, -4, FRONT); s.put('laundry', 5.4, 0.4, FRONT); s.put('crates', 7.4, -9.6, FRONT); s.put('bunting', -4.8, 0.8, FRONT); s.put('bedroll', -15, -5.4, FRONT + 0.2); s.put('loot', 15.4, -5, FRONT); s.put('fire', 5, -6.4); s.put('logseat', 7, -6, FRONT + 0.9);
    s.put('chieftent', 0, 16.8, FRONT); s.put('banner', -2.8, 14); s.put('banner', 2.8, 14); s.put('laundry', -7.6, 6.8, FRONT); s.put('warrug', 0, 13, FRONT); s.put('drum', -4.8, 14.8, FRONT + 0.2); s.put('rack', 5, 15, FRONT - 0.2); s.put('crates', 8.4, 7.6, FRONT);
    let sprung = 0, shutAt: ReturnType<Stage['gate']> | null = null, next = 0, last = false, boss: ReturnType<Stage['squad']> | null = null;
    const all = HUTS.map(({ at, look, who }) => {
      const thing = s.put(look, ...at, FRONT), one = { full: true, squad: null as ReturnType<Stage['squad']> | null, empty(stuns: boolean) { if (!one.full) return; one.full = false; const squad = one.squad = s.squad(who, { near: 40 }); if (stuns) s.later(700, () => { for (const imp of squad.foes) s.hurt(imp, 0.7, 2200); }); } };
      let hits = 0;
      const off = s.target(thing, 1.35, () => { if (++hits < HITS) return; off(); s.change(thing, 'hutdown'); s.news({ t: 'sound', what: 'break' }); s.news({ t: 'burst', x: thing.x, z: thing.z, radius: 1.6 }); one.empty(true); });
      return one;
    });
    s.says = 'Nobody is here. Really?';
    s.chest(0, -4, { gives: { blue_silk: 1, golden_acorn: 1 }, opened: () => { sprung = s.now; next = s.now + 1200; shutAt = s.gate([-1.2, -15], [1.2, -15]); s.says = 'A trap! The gate is shut.'; s.news({ t: 'sound', what: 'horn' }); } });
    s.each(() => {
      if (!sprung || s.done) return;
      // Nobody stays shut out: not whoever comes back after falling, nor a friend who was late.
      if (!shutAt?.open && s.now > sprung + 3000 && s.here.length && (!s.able.length || s.able.some(p => upOf(s.id, p) < GATE))) shutAt?.fall();
      const waits = all.filter(t => t.full), up = all.reduce((sum, t) => sum + (t.squad?.left ?? 0), 0);
      if (waits.length && s.now >= Math.min(next, up ? Infinity : next - NEXT + 2500)) { waits[0]!.empty(false); next = s.now + NEXT; s.says = waits.length > 1 ? `They come out of their huts! ${waits.length - 1} more ${waits.length === 2 ? 'is' : 'are'} full.` : 'That was the last hut.'; return; }
      if (waits.length || up) return;
      if (!last) { last = true; s.later(1500, () => { boss = s.squad([['imp', 'master', 0, 13.4], ['netter', 'veteran', 2.6, 13], ['imp', 'veteran', -2.6, 13]], { near: 40 }); s.says = 'Here comes the chief who thought of it.'; }); return; }
      if (boss && !boss.left) { shutAt?.fall(); s.finish('You beat the trap. The gate is open again.'); }
    });
  },
};

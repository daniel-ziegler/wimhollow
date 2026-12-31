import type { At } from '../../isles-land';
import type { LandmarkLook } from '../../things';
import { FRONT, type Camp, type Gate, type Stage, type Who } from './stage';

/** Where they come out, and the hut in front of which. */
const HUTS: readonly { at: At; look: LandmarkLook; out: At }[] = [
  { at: [-13, -2.4], look: 'hut', out: [-11, -4] },
  { at: [6, 10.6], look: 'hut', out: [5.4, 8.2] },
  { at: [13, -2.4], look: 'hutpatched', out: [11, -4] },
  { at: [-6, 10.6], look: 'hutpatched', out: [-5.4, 8.2] },
];
/** Below this somebody is outside the gate. */
const GATE = -15.4;
/** How long the alarm lasts. Meanwhile one after the other comes out, each so long after the last one, for one person, two, three and four. Nothing that people do changes that. */
const ALARM = 90_000, APART = [5000, 2900, 2400, 1700] as const;
/** No more than so many at once, so that a phone can still draw them. Whoever has this many around them has lost anyway. */
const MOST = 20;
/** Who comes out, over and over: many weak ones, now and then somebody to look out for. */
const HORDE = [['imp', 'scrapper'], ['imp', 'grunt'], ['imp', 'veteran'], ['netter', 'scrapper'], ['imp', 'scrapper'], ['imp', 'veteran'], ['imp', 'grunt'], ['netter', 'veteran'], ['imp', 'scrapper'], ['imp', 'elite', 0.35]] as const satisfies readonly (readonly [Who[0], Who[1], number?])[];

export const quiet: Camp = {
  idea: 'The alarm brings a horde. Beat them faster than they come.',
  name: 'The Too-Quiet Camp', people: 'Two or more', size: 'medium', group: 4, level: 5, kind: 'struggle',
  line: 'The soup is hot, the washing is out, a locked chest stands in the middle, and only one of them is up: the watchman, who has the key. Once he sees you he beats the drum, and the gate falls shut. For a minute and a half they come out of the huts one after the other, always equally fast, whatever you do. Beat them quickly and there are never many. Be slow, and they bury you.',
  gives: { violet_silk: 2, blue_silk: 2, golden_acorn: 4, beeswax: 3, gem_seed: 3 },
  build(s: Stage) {
    s.palisade([-8.6, -16.4], [-1.6, -15]); s.palisade([1.6, -15], [8.6, -16.4]); s.put('gatearch', 0, -15, FRONT);
    // Everything looks as if they had left a moment ago.
    s.put('cookpot', -4.6, -6.4, FRONT); s.put('logseat', -6.8, -6.8, FRONT + 1); s.put('logseat', -4.6, -4, FRONT); s.put('laundry', 5.4, 0.4, FRONT); s.put('crates', 7.4, -9.6, FRONT); s.put('bunting', -4.8, 0.8, FRONT); s.put('bedroll', -15, -5.4, FRONT + 0.2); s.put('loot', 15.4, -5, FRONT); s.put('fire', 5, -6.4); s.put('logseat', 7, -6, FRONT + 0.9);
    s.put('chieftent', 0, 16.8, FRONT); s.put('banner', -2.8, 14); s.put('banner', 2.8, 14); s.put('laundry', -7.6, 6.8, FRONT); s.put('warrug', 0, 13, FRONT); s.put('rack', 5, 15, FRONT - 0.2); s.put('crates', 8.4, 7.6, FRONT);
    // The watchman, with his drum beside the chest.
    const drum = s.put('drum', 2.6, -1.8, FRONT + 0.2), huts = HUTS.map(({ at, look }) => s.put(look, ...at, FRONT));
    const watch = s.squad([['imp', 'elite', 0.4, -1.6, 0.8]], { near: 7 }), horde = s.squad([], { near: 40 });
    let since = 0, sent = 0, apart: number = APART[0], shut: Gate | null = null, over = false, key = false;
    s.says = 'Nobody is here but the watchman. He has the key.';
    s.chest(0, -4, { shut: () => (!key ? 'It is locked. The watchman has the key.' : !over ? 'Not while the alarm goes on!' : horde.left ? 'Beat the last ones first.' : null), opened: () => s.finish('You held out against all of them. The camp is quiet again, and this time for real.') });
    s.each(() => {
      if (s.done) return;
      if (!key && !watch.left) { key = true; s.news({ t: 'sound', what: 'coin' }); if (over) s.says = 'You have the key.'; }
      if (!since) {
        // He sounds the alarm as soon as he sees somebody, or as he falls.
        if (watch.left ? !watch.fights : !s.here.length) return;
        since = s.now; apart = APART[Math.min(APART.length, Math.max(1, s.here.length)) - 1]!; shut = s.gate([-1.2, -15], [1.2, -15]);
        s.news({ t: 'sound', what: 'horn' }); s.news({ t: 'bump', id: drum.id });
      }
      // Nobody stays shut out: not whoever comes back after falling, nor a friend who was late. Going away doesn't stop the alarm.
      if (!shut?.open && s.now > since + 3000 && s.here.length && (!s.able.length || s.able.some(p => s.upOf(p) < GATE))) shut?.fall();
      const left = ALARM - (s.now - since);
      if (left > 0) {
        while (s.now >= since + 1500 + sent * apart) {
          const n = sent++, hut = n % HUTS.length, [kind, tier, part = 1] = HORDE[n % HORDE.length]!, { out } = HUTS[hut]!;
          if (horde.left >= MOST) continue;
          const imp = s.foe(horde, [kind, tier, ...out, part]);
          s.news({ t: 'bump', id: huts[hut]!.id }); if (imp) s.send(horde);
        }
        s.says = `Alarm! They keep coming for ${Math.ceil(left / 1000)} more seconds, however fast you are.${key ? ' You have the key.' : ' The watchman has the key.'}`;
        return;
      }
      if (!over) { over = true; shut?.fall(); s.news({ t: 'sound', what: 'out' }); }
      s.says = horde.left + watch.left ? 'The alarm is over, and nobody else comes. Beat the last ones.' : 'You held out! The key fits. Open the chest.';
    });
  },
};

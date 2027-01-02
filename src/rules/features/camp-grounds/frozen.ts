// The camp of the mountain, high up among the peaks: five fierce ones stand frozen in ice, and people choose who comes out, when, and how many at once.
import type { LandmarkLook } from '../../things';
import { far } from '../../numbers';
import { stun } from '../combat';
import { FRONT, type Camp, type Stage, type Who } from './stage';

/** A block of ice: how many blows open it, and how long it stays cracked without another one. Breaking ice blinds the enemies around it, except the one that comes out. */
const ICE = { hits: 5, large: 7, mends: 7000, near: 10, blinds: 2.6 } as const;
/** For a group all five are of the highest rank and four levels above it, because Tobias found Masters too easy. They hit as hard as that, with this part of the health: good groups of four then win about 6 of 10 (`npm run balance:league`, at level 9). With all of it, or a fifth level, hardly any do. */
const GROUP = { level: 5, lasts: 0.6, large: 0.7 } as const;
/** For three. At the strength for four they won 1 of 8 where four won 5 and two meet only Veterans, so the third friend made it harder. */
const THREE = { level: 3, lasts: 0.5, large: 0.6 } as const;
/** For three or more of whom nobody has a shield or heals: Masters, as they won 1 of 12 against those above. */
const FIGHTERS = { level: 1, lasts: 0.7, large: 0.8 } as const;
/** Who stands in which, and where. The last is the largest. None of them in the middle on the right, where a puzzle comes out of the ground. */
const FROZEN: readonly { readonly look: LandmarkLook; readonly who: Who; readonly large?: true }[] = [
  { look: 'icemole', who: ['moletain', 'elite', -5, -14] },
  { look: 'icewolf', who: ['fleecer', 'elite', -10, -3] },
  { look: 'icehorn', who: ['oompaw', 'elite', -13, 10] },
  { look: 'icebark', who: ['barkguard', 'elite', 8, 11] },
  { look: 'icelarge', who: ['fleecer', 'champion', -5, 9], large: true },
];
/** What everyone finds in the chest on top, by how many of them were out at the same time. */
const BRAVE = { 2: { blue_silk: 1 }, 3: { blue_silk: 2, mountain_heart: 1 } } as const;

export const frozen: Camp = {
  idea: 'Five enemies frozen in ice. You choose whom to free, and how many at once.',
  name: 'The Frozen Five', people: 'Four, or one with patience', size: 'medium', group: 4, level: 13, kind: 'struggle', eases: true,
  line: 'Five of the fiercest on the mountain froze here in the great storm. You see in the ice who they are. Break it and one of them comes out. The burst blinds every enemy around it, so the next block can also save you, but then you have one more to fight. The more of them are out at once, the more the chest gives.',
  gives: { blue_silk: 4 }, rare: true, bonus: 'More blue silk if two of the five are out at once, and one more Heart of the mountain if three are',
  build(s: Stage) {
    // Imps found them and would like to thaw them out. They stay far enough from the puzzle beside them not to notice somebody there.
    s.put('fire', 1.4, -16.6); s.put('crates', 5.4, -16.4, FRONT); s.put('logseat', -1.2, -15.2, FRONT + 0.3); s.put('banner', 14.6, -17.4);
    s.squad([['imp', 'veteran', 0, -18.6], ['imp', 'scrapper', 3, -19], ['netter', 'scrapper', -2, -17.6]], { near: 6.5 });
    s.says = 'Five fierce ones are frozen here. Break the ice of one, and it comes out.';
    let most = 0;
    const blocks = FROZEN.map(({ look, who, large }) => {
      // It stays empty until the ice breaks. One who fell stays beaten until the next night.
      const squad = s.squad([], { near: 40 }), [, , right, up] = who, over = s.done || s.wasBeaten(squad), thing = s.put(over ? 'icebroken' : look, right, up, FRONT), block = { squad, whole: !over };
      if (over) return block;
      if (Number(thing.state.worn)) s.adventure.change(thing, { worn: 0 });
      const needs = large ? ICE.large : ICE.hits;
      let hits = 0, last = 0;
      const off = s.target(thing, large ? 1.25 : 1, () => {
        last = s.now;
        if (++hits < needs) { s.adventure.change(thing, { worn: Math.ceil(hits / (needs - 1) * 4) }); return; }
        off(); block.whole = false; s.change(thing, 'icebroken'); s.adventure.change(thing, { worn: 0 });
        s.news({ t: 'sound', what: 'shatter' }); s.news({ t: 'burst', x: thing.x, z: thing.z, radius: large ? 3 : 2.2 });
        for (const foe of s.foesHere) if (far(foe, thing) < ICE.near) stun(s.adventure, foe, ICE.blinds);
        // Settled as it comes out, by how many people are there. Elites are as scary as anywhere in camps, except for somebody alone (`eases`), so two people get sturdy Veterans, and one alone weaker Elites.
        const [kind, tier] = who, only = s.fightersOnly, group = only ? FIGHTERS : s.here.length > 3 ? GROUP : THREE, [as, lasts, level] = s.here.length > 2 ? [only ? 'master' : 'champion', large ? group.large : group.lasts, group.level] as const : s.alone ? [large ? 'master' : kind === 'barkguard' ? 'veteran' : tier, 0.6, 1] as const : [large ? 'elite' : 'veteran', large ? 0.75 : 1.5, 1] as const;
        s.foe(squad, [kind, as, right, up, lasts, level]); s.send(squad);
        const out = blocks.reduce((sum, b) => sum + b.squad.left, 0);
        if (out > most) { most = out; if (most > 1) { s.extra = most > 2 ? BRAVE[3] : BRAVE[2]; s.says = most === 2 ? 'Two of them at once! The chest will give more.' : most === 3 ? 'Three at once! The chest gives the most now.' : `${most} at once! Hold on.`; return; } }
        s.says = 'It is out! Breaking another block blinds everyone around it.';
      });
      s.each(() => { if (block.whole && hits && s.now - last > ICE.mends) { hits = 0; s.adventure.change(thing, { worn: 0 }); } });
      return block;
    });
    const left = () => blocks.filter(b => b.whole || b.squad.left).length;
    s.lastChest(-1.4, 10.6, false, () => ({ left: left(), near: 12, says: left() === 1 ? 'One of the five is left.' : `${left()} of the five are left.` }));
    let told = left();
    s.each(() => { const now = left(); if (now === told) return; told = now; s.says = now ? `${now === 1 ? 'One is' : `${now} are`} left. Rest first, or break the next ice right away.` : 'All five are beaten. Open the chest.'; });
  },
};

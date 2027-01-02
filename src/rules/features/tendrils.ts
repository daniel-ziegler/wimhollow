// The Huffball's tentacles. One flies at everyone near and always comes to where they are, so walking off doesn't help: a dash at the right moment does.
// Whoever it holds is a little slower and hits a little less hard, and every sip makes that worse and the Huffball stronger. Nothing cuts it. It tears only when they get far enough away, and once it is tight it pulls the Huffball after them. So that takes a dash, or a stunned Huffball.
// How the Huffball behaves is in kinds/huffball.ts. None of this is saved.
import { STEP_MS } from '../config';
import type { Adventure, Note } from '../adventure';
import { far } from '../numbers';
import type { Player } from '../world';
import { drainPlayer, hurtPlayer, impsIn, isDown } from './combat';
import type { Feature } from './feature';
import { STUNNED } from './stopped';
import type { Imp } from './imps';
import { mend, showMended } from './tending';

/** Distances are in tiles, times in milliseconds. */
export const TENDRIL = {
  /** How near someone has to be, and how long it flies. A dash in the last `dodges` of that lets it miss. */
  from: 5.2, flies: 420, dodges: 240, damage: 4,
  /** It tears when they are this far away. But it is tight from `taut` on, and then pulls the Huffball along at `pulls` tiles a second, which is more than they can walk. So only a dash gets that far, or a stunned one is left behind. */
  long: 5.8, taut: 4.7, pulls: 5,
  /** Nobody is caught by the same one again for so long. */
  calm: 2600,
  /** From one sip to the next, and what each takes from someone's health. */
  beat: 1300, drains: 2,
};
/** What a sip does. least: how much of their pace someone keeps at first. each: how much less with every sip. weaker: the same for their blows. from: at most so many sips from one person count at once.
 * gives, hurries: how much harder the Huffball hits and how much faster it goes with each, up to `most` of them. mends: the part of its health that each brings back. */
export const WEAK = { pace: 0.88, each: 0.02, weaker: 0.04, from: 5, gives: 0.04, hurries: 0.012, most: 12, mends: 0.015 };

/** What the browser hears. `by` is the Huffball and `who` a person. */
export type TendrilNews =
  | { t: 'reach'; by: number; who: number; ms: number }
  | { t: 'miss'; by: number; who: number }
  /** It holds someone. Sent again with every sip. pace: how much of theirs they keep. */
  | { t: 'cling'; by: number; who: number; sips: number; pace: number; sip?: boolean }
  | { t: 'loose'; by: number; who: number; /** They got far enough away. */ torn: boolean };

interface Flying { by: Imp; who: Player; at: number; dodged: boolean }
interface Cling { by: Imp; who: Player; beat: number; sips: number }
interface All { flying: Flying[]; clings: Cling[]; calm: Map<string, number> }
const worlds = new WeakMap<Adventure, All>();
const allIn = (adventure: Adventure) => worlds.get(adventure) ?? worlds.set(adventure, { flying: [], clings: [], calm: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: TendrilNews, to?: Player) => adventure.news('tendrils', news as unknown as Note, to);
const isThere = (adventure: Adventure, imp: Imp) => impsIn(adventure).get(imp.id) === imp && imp.state !== 'dead';
const keyOf = (by: Imp, who: Player) => `${by.id} ${who.id}`;

export const mayCling = (adventure: Adventure, by: Imp, who: Player) => {
  const { flying, clings, calm } = allIn(adventure);
  return !isDown(adventure, who) && ![...flying, ...clings].some(c => c.by === by && c.who === who) && adventure.now >= (calm.get(keyOf(by, who)) ?? 0);
};
/** How much of their strength someone has left, for each of their blows. */
export function weakOf(adventure: Adventure, who: Player): number {
  const all = worlds.get(adventure);
  if (!all?.clings.length) return 1;
  return 1 - WEAK.weaker * Math.min(WEAK.from * 1.5, all.clings.reduce((sum, c) => sum + (c.who === who ? c.sips : 0), 0));
}
/** Whoever pulls the hardest at one that holds them, or null while none of its tentacles is tight. */
export function pullsAt(adventure: Adventure, by: Imp): Player | null {
  let best: Player | null = null, most = TENDRIL.taut;
  for (const c of worlds.get(adventure)?.clings ?? []) if (c.by === by && far(by, c.who) > most) { best = c.who; most = far(by, c.who); }
  return best;
}
export function reachOut(adventure: Adventure, by: Imp, who: Player) {
  allIn(adventure).flying.push({ by, who, at: adventure.now + TENDRIL.flies, dodged: false });
  tell(adventure, { t: 'reach', by: by.id, who: who.id, ms: TENDRIL.flies });
}
const paceOf = (c: Cling) => Math.round((WEAK.pace - WEAK.each * c.sips) * 100) / 100;
function say(adventure: Adventure, c: Cling, more: { sip?: true } = {}, to?: Player) { tell(adventure, { t: 'cling', by: c.by.id, who: c.who.id, sips: c.sips, pace: paceOf(c), ...more }, to); }
/** The slowest of all that hold them counts. */
function drag(adventure: Adventure, who: Player) {
  const mine = allIn(adventure).clings.filter(c => c.who === who);
  if (mine.length) adventure.land.clung.set(who, Math.min(...mine.map(paceOf))); else adventure.land.clung.delete(who);
}
function cling(adventure: Adventure, by: Imp, who: Player) {
  const all = allIn(adventure);
  const c: Cling = { by, who, beat: adventure.now + TENDRIL.beat, sips: 0 };
  all.clings.push(c); drag(adventure, who); say(adventure, c);
}
function letGo(adventure: Adventure, c: Cling, torn: boolean) {
  const all = allIn(adventure);
  all.clings = all.clings.filter(o => o !== c); drag(adventure, c.who);
  all.calm.set(keyOf(c.by, c.who), adventure.now + TENDRIL.calm);
  tell(adventure, { t: 'loose', by: c.by.id, who: c.who.id, torn });
}

// Those that are still on their way go back. One that holds somebody already keeps its hold.
STUNNED.push((adventure, imp) => {
  const all = worlds.get(adventure), off = all?.flying.filter(f => f.by === imp) ?? [];
  if (all && off.length) all.flying = all.flying.filter(f => f.by !== imp);
  for (const { who } of off) { all!.calm.set(keyOf(imp, who), adventure.now + TENDRIL.calm); tell(adventure, { t: 'miss', by: imp.id, who: who.id }); }
});

export const tendrils: Feature = {
  joined(adventure, player) { for (const c of allIn(adventure).clings) say(adventure, c, {}, player); },
  left(adventure, player) { const all = allIn(adventure); all.flying = all.flying.filter(f => f.who !== player); for (const c of [...all.clings]) if (c.who === player) letGo(adventure, c, false); },
  step(adventure) {
    const all = allIn(adventure), { now } = adventure;
    if (!all.flying.length && !all.clings.length) { if (all.calm.size) for (const [key, at] of all.calm) if (now >= at) all.calm.delete(key); return; }
    for (const f of [...all.flying]) {
      if (f.who.dash && now >= f.at - TENDRIL.dodges) f.dodged = true;
      if (now < f.at && isThere(adventure, f.by)) continue;
      all.flying = all.flying.filter(o => o !== f);
      const caught = now >= f.at - STEP_MS && isThere(adventure, f.by) && !f.dodged && far(f.by, f.who) < TENDRIL.long && adventure.players.has(f.who.id) && !isDown(adventure, f.who)
        && hurtPlayer(adventure, f.who, TENDRIL.damage, Math.atan2(f.who.x - f.by.x, f.who.z - f.by.z), 0, f.by.id);
      if (caught) cling(adventure, f.by, f.who); else { all.calm.set(keyOf(f.by, f.who), now + TENDRIL.calm); tell(adventure, { t: 'miss', by: f.by.id, who: f.who.id }); }
    }
    for (const c of [...all.clings]) {
      const { by, who } = c;
      if (!isThere(adventure, by) || by.state === 'idle' || by.returning || isDown(adventure, who)) { letGo(adventure, c, false); continue; }
      if (far(by, who) > TENDRIL.long) { letGo(adventure, c, true); continue; }
      if (now < c.beat) continue;
      c.beat = now + TENDRIL.beat;
      if (c.sips < WEAK.from) { c.sips++; drag(adventure, who); }
      by.memory.sips = Math.min(WEAK.most, (by.memory.sips ?? 0) + 1);
      drainPlayer(adventure, who, TENDRIL.drains, false, by.id);
      if (mend(adventure, by, WEAK.mends)) showMended(adventure, [by]);
      say(adventure, c, { sip: true });
    }
  },
};
